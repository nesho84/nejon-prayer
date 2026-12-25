import { SOUNDS } from '@/constants/sounds';
import { scheduleNotificationsService } from '@/services/notificationsService';
import { useLanguageStore } from '@/store/languageStore';
import { usePrayersStore } from '@/store/prayersStore';
import { mmkvStorage } from '@/store/storage';
import {
  EventSettings,
  NotifSettings,
  PrayerEventType,
  PrayerSettings,
  PrayerType,
  SpecialSettings,
  SpecialType
} from '@/types/notification.types';
import { formatDateAndTime, toDateKey } from '@/utils/datetime';
import * as Sentry from '@sentry/react-native';
import { AppState, Platform } from 'react-native';
import notifee, { AuthorizationStatus } from 'react-native-notify-kit';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useHolidaysStore } from './holidaysStore';

type SyncResult = 'rescheduled' | 'skipped' | 'failed';

// Debug JSON only: when the last replan ran, where, and which parts of the plan changed
type LastReschedule = { at: string; appState: string; changed: string[] };

// Coalescing mutex — one sync at a time; calls during an active sync queue exactly one re-run
let syncInProgress: Promise<SyncResult> | null = null;
let syncQueued = false;
// Android 14 and older don't restore alarms after a force-stop: plan once per app start
let plannedThisStart = Platform.OS !== 'android' || Platform.Version >= 35;

// The hash parts that differ from the last plan (debug JSON only)
function getChangedParts(previousHash: string | null, currentHash: string): string[] {
  if (!previousHash) {
    return ['no previous plan'];
  }
  const previous = JSON.parse(previousHash);
  const current = JSON.parse(currentHash);
  const changed = Object.keys(current).filter((key) => JSON.stringify(previous[key]) !== JSON.stringify(current[key]));
  if (changed.length === 0) {
    return ['app start (Android 14 and older)'];
  }
  return changed;
}

interface NotificationsState {
  notifSettings: NotifSettings;
  prayers: Record<PrayerType, PrayerSettings>;
  events: Record<PrayerEventType, EventSettings>;
  specials: Record<SpecialType, SpecialSettings>;
  lastScheduledHash: string | null;
  lastBackgroundSync: string | null;
  lastReschedule: LastReschedule | null;
  isLoading: boolean;
  isReady: boolean;
  syncNotifications: () => Promise<SyncResult>;
  syncNotificationsInBackground: () => Promise<void>;
  setSettings: (updates: Partial<NotifSettings>) => void;
  setPrayer: (prayer: PrayerType, updates: Partial<PrayerSettings>) => void;
  setEvent: (event: PrayerEventType, updates: Partial<EventSettings>) => void;
  setSpecial: (special: SpecialType, updates: Partial<SpecialSettings>) => void;
}

const DEFAULT_NOTIFICATIONS_SETTINGS: NotifSettings = {
  volume: 0.1,
  vibration: 'short',
  snooze: 5,
};

const DEFAULT_PRAYER_SETTINGS: Record<PrayerType, PrayerSettings> = {
  Fajr: { enabled: true, offset: -10, sound: SOUNDS.azan2_fajr },
  Dhuhr: { enabled: true, offset: 0, sound: SOUNDS.azan1_short },
  Asr: { enabled: true, offset: 0, sound: SOUNDS.azan1_short },
  Maghrib: { enabled: true, offset: 0, sound: SOUNDS.azan1_short },
  Isha: { enabled: true, offset: 0, sound: SOUNDS.azan1_short },
};

const DEFAULT_EVENT_SETTINGS: Record<PrayerEventType, EventSettings> = {
  Imsak: { enabled: false, offset: 0, sound: SOUNDS.alarm1 },
  Sunrise: { enabled: false, offset: 0, sound: SOUNDS.alarm1 },
};

const DEFAULT_SPECIAL_SETTINGS: Record<SpecialType, SpecialSettings> = {
  Friday: { enabled: true },
  DailyQuote: { enabled: true },
  Holidays: { enabled: true },
};

export const useNotificationsStore = create<NotificationsState>()(
  persist(
    (set, get) => ({
      notifSettings: DEFAULT_NOTIFICATIONS_SETTINGS,
      prayers: DEFAULT_PRAYER_SETTINGS,
      events: DEFAULT_EVENT_SETTINGS,
      specials: DEFAULT_SPECIAL_SETTINGS,
      lastScheduledHash: null,
      lastBackgroundSync: null,
      lastReschedule: null,
      isLoading: false,
      isReady: false,

      // Main scheduling function in the store (called in useNotificationsSync)
      // Coalesced: concurrent calls share one run + at most one queued re-run on fresh state
      syncNotifications: () => {
        if (syncInProgress) {
          syncQueued = true;
          return syncInProgress;
        }

        // Single pass — never rejects, so fire-and-forget setters are safe
        const runOnce = async (): Promise<SyncResult> => {
          try {
            const prayerTimes = usePrayersStore.getState().prayerTimes;
            const yearlyPrayerTimes = usePrayersStore.getState().yearlyPrayerTimes;
            const yearlyHolidays = useHolidaysStore.getState().yearlyHolidays;
            const language = useLanguageStore.getState().language;
            const tr = useLanguageStore.getState().tr;

            // Read permission live: deviceSettingsStore's flag is empty in headless background (not persisted)
            const ns = await notifee.getNotificationSettings();
            const notificationPermission = ns.authorizationStatus === AuthorizationStatus.AUTHORIZED;

            // Extract current notification settings
            const { notifSettings, prayers, events, specials } = get();

            // Tomorrow's prayer times — used for correct scheduling of already-passed prayers
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const tomorrowPrayerTimes = yearlyPrayerTimes?.[toDateKey(tomorrow)] ?? null;

            // Check if prayerTimes are available
            if (!notificationPermission || !prayerTimes) {
              console.warn('⚠️  Cannot schedule notifications: Missing notification permission or prayer times');
              return 'failed';
            }

            // 1. Create a hash of current settings
            const currentHash = JSON.stringify({
              prayerTimes,
              prayers,
              events,
              specials,
              yearlyHolidays,
              language,
              volume: notifSettings.volume,
              vibration: notifSettings.vibration,
              snooze: notifSettings.snooze,
              // A new Android version can drop the planned notifications
              osVersion: Platform.Version
            });

            // 2. Compare with last scheduled hash to avoid unnecessary rescheduling
            if (plannedThisStart && get().lastScheduledHash === currentHash) {
              console.log('⏸️ [notificationsStore] Notification unchanged, skipping reschedule');
              return 'skipped';
            }

            // Debug JSON only: what changed since the last plan, read before it is forgotten below
            const changed = getChangedParts(get().lastScheduledHash, currentHash);

            // Forget the old plan: a run that stops halfway must not be skipped next time
            set({ isLoading: true, lastScheduledHash: null });

            try {
              // 3. Call service to schedule notifications with current settings and prayer times
              await scheduleNotificationsService({
                prayerTimes,
                tomorrowPrayerTimes,
                yearlyHolidays,
                config: { notifSettings, prayers, events, specials },
                language,
                tr
              });

              // 4. Save hash after successful scheduling
              set({
                lastScheduledHash: currentHash,
                lastReschedule: { at: formatDateAndTime(Date.now()), appState: AppState.currentState ?? 'unknown', changed: changed },
              });
              plannedThisStart = true;
              return 'rescheduled';
            } catch (err) {
              console.error('❌ Failed to schedule notifications:', err);
              Sentry.captureException(err);
              return 'failed';
            } finally {
              set({ isLoading: false });
            }
          } catch (err) {
            // Rejection before the schedule try (e.g. getNotificationSettings) must not escape
            console.error('❌ Notification sync failed:', err);
            Sentry.captureException(err);
            return 'failed';
          }
        };

        syncInProgress = (async () => {
          try {
            let result = await runOnce();
            while (syncQueued) {
              syncQueued = false;
              result = await runOnce(); // fresh state re-read; hash skips unchanged re-runs
            }
            return result;
          } finally {
            syncInProgress = null; // in-body finally — no gap for a queued sync to drop
          }
        })();
        return syncInProgress;
      },

      // Sync background notifications (called in root index.ts on background event)
      syncNotificationsInBackground: async () => {
        try {
          console.log('🔄 [notificationsStore:Background] Syncing Notifications...');

          // Check if we already updated today
          const today = toDateKey();
          const lastUpdate = get().lastBackgroundSync;

          if (lastUpdate === today) {
            console.log('⏸️ [notificationsStore:Background] Already updated today, skipping sync');
            return;
          }

          // Load today's prayer times from yearly cache
          await usePrayersStore.getState().loadPrayerTimes();

          // Sync notifications (hash prevents unnecessary reschedule)
          const result = await get().syncNotifications();

          // Mark update complete for today — but not on failure, so the next delivery can retry
          if (result !== 'failed') {
            set({ lastBackgroundSync: today });
          }

          // Log the actual result — console calls become breadcrumbs on real errors
          const prayerTimes = usePrayersStore.getState().prayerTimes;

          if (result === 'rescheduled') {
            console.log('✅ [notificationsStore:Background] Daily reschedule OK', { today, prayerTimes });
          } else if (result === 'skipped') {
            // Settings/times unchanged since last schedule — existing DAILY triggers re-fire
            console.log('⏸️ [notificationsStore:Background] Daily reschedule skipped (hash unchanged)', { today });
          } else {
            // Cause already warned or captured in syncNotifications
            console.warn('⚠️ [notificationsStore:Background] Daily reschedule failed, retrying on next delivery', { today, prayerTimes });
          }
        } catch (err) {
          console.error('❌ [notificationsStore:Background] Notifications sync failed:', err);
          Sentry.captureException(err);
        }
      },

      // Update notifications settings (volume, vibration, snooze)
      setSettings: (updates) => {
        set((state) => ({
          notifSettings: { ...state.notifSettings, ...updates },
        }));
        get().syncNotifications();
      },

      // Update prayers notification settings
      setPrayer: (prayer, updates) => {
        set((state) => ({
          prayers: {
            ...state.prayers,
            [prayer]: {
              ...state.prayers[prayer],
              ...updates,
            },
          },
        }));
        get().syncNotifications();
      },

      // Update events notification settings
      setEvent: (event, updates) => {
        set((state) => ({
          events: {
            ...state.events,
            [event]: {
              ...state.events[event],
              ...updates,
            },
          },
        }));
        get().syncNotifications();
      },

      // Update specials notification settings
      setSpecial: (special, updates) => {
        set((state) => ({
          specials: {
            ...state.specials,
            [special]: {
              ...state.specials[special],
              ...updates,
            },
          },
        }));
        get().syncNotifications();
      },
    }),
    {
      name: 'notifications-storage-v2',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        notifSettings: state.notifSettings,
        prayers: state.prayers,
        events: state.events,
        specials: state.specials,
        lastScheduledHash: state.lastScheduledHash,
        lastReschedule: state.lastReschedule,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isReady = true;
        }
      },
    }
  )
);
