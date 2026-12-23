import PrayerRow from '@/components/PrayerRow';
import { showStoreReviewModal } from '@/components/StoreReviewModal';
import { globalStyles } from '@/constants/styles';
import { PRAYER_CELEBRATIONS_TR } from '@/constants/translations/celebrations.tr';
import { useDebugStore } from '@/debug/debugStore';
import { canShowStoreReview } from '@/hooks/useAutoModalsSync';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useModalStore } from '@/store/modalStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersTrackingStore } from '@/store/prayersTrackingStore';
import { useThemeStore } from '@/store/themeStore';
import { PrayerEventType, PrayerType } from '@/types/notification.types';
import { MAIN_PRAYERS, PrayerName, PrayerTimeEntry, PrayerTimes } from '@/types/prayer.types';
import { isTimePast, keyToDate, toDateKey } from '@/utils/datetime';
import { getCompleteDaysInRow, getDayPrayedCount } from '@/utils/tracking';
import { Ionicons } from '@react-native-vector-icons/ionicons/static';
import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons/static';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface Props {
  prayerTimes: PrayerTimes;
  prayerTimesDate: string | null;
  currentPrayerName: PrayerName | null;
}

// Fewest complete days in a row that show the badge (1 day isn't a run yet)
const DAYS_IN_ROW_MIN = 2;
// Days in a row that also show the consistency hadith in the celebration modal (and every full year after)
const DAYS_IN_ROW_MILESTONES = [3, 7, 14, 21, 30, 40, 100, 200, 300, 365];

const PrayersList = React.memo(({ prayerTimes, prayerTimesDate, currentPrayerName }: Props) => {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const language = useLanguageStore((state) => state.language);
  const tr = useLanguageStore((state) => state.tr);
  const prayers = useNotificationsStore((state) => state.prayers);
  const events = useNotificationsStore((state) => state.events);
  const notificationPermission = useDeviceSettingsStore((state) => state.notificationPermission);
  // Prayers Tracking store
  const tracking = usePrayersTrackingStore((state) => state.tracking);
  const markPrayed = usePrayersTrackingStore((state) => state.markPrayed);
  const unmarkPrayed = usePrayersTrackingStore((state) => state.unmarkPrayed);
  const celebratedDate = usePrayersTrackingStore((state) => state.celebratedDate);
  const setCelebrated = usePrayersTrackingStore((state) => state.setCelebrated);

  // DEBUG: force-show the Friday "Xhumaja" badge on any day (Debug Panel toggle)
  const forceFriday = useDebugStore((state) => state.forceFriday);

  // ------------------------------------------------------------
  // Handle marking/unmarking prayers as prayed and show celebration modal
  // (future prayers never get here — their row flashes red instead)
  // ------------------------------------------------------------
  const handleMark = useCallback(async (prayerName: PrayerName, isPrayed: boolean) => {
    // Tactile feedback on a valid mark/unmark tap
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // If already marked as prayed, unmark it
    if (isPrayed) {
      unmarkPrayed(prayerName, undefined, 'home');
      return;
    }
    // Mark as prayed and check if all prayers are done for today
    const prayersComplete = await markPrayed(prayerName, undefined, 'home');

    const today = toDateKey();

    // 3rd prayer of today — ask for a store review (never the 5th, which shows the celebration)
    if (getDayPrayedCount(usePrayersTrackingStore.getState().tracking, today) === 3 && canShowStoreReview()) {
      showStoreReviewModal();
    }

    const alreadyCelebrated = celebratedDate === today;
    const shouldCelebrate = prayersComplete && (!alreadyCelebrated || prayerName === 'Isha');

    if (shouldCelebrate) {
      // Prevent multiple celebrations in a day
      if (!alreadyCelebrated) setCelebrated(today);
      // Haptic feedback for celebration
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Get a random celebration message variant for the current language
      const variants = PRAYER_CELEBRATIONS_TR[language] ?? PRAYER_CELEBRATIONS_TR['en'];
      const variant = variants[Math.floor(Math.random() * variants.length)];
      // Complete days in a row, today included (it's complete here)
      const trackingState = usePrayersTrackingStore.getState();
      const daysInRow = getCompleteDaysInRow(trackingState.tracking, today, trackingState.deletedDaysInRow);

      // Show celebration modal
      useModalStore.getState().show({
        type: 'alert',
        celebrationAnimation: true,
        component: (
          <View style={globalStyles.bannerContainer}>
            <View style={[styles.modalIconCircle, { backgroundColor: theme.gold + '20' }]}>
              <Text style={styles.modalIconEmoji}>{variant.emoji}</Text>
            </View>
            <Text style={[globalStyles.bannerTitle, { color: theme.text, marginBottom: 1 }]}>{variant.title}</Text>
            <Text style={[globalStyles.bannerMessage, { color: theme.textMuted }]}>{variant.message}</Text>
            {daysInRow >= DAYS_IN_ROW_MIN && (
              <View style={[globalStyles.countBadge, { borderColor: theme.borderGold }]}>
                <View style={[globalStyles.countBadgeCircle, { backgroundColor: theme.gold + '25' }]}>
                  <Text style={[globalStyles.countBadgeNumber, { color: theme.accent }]}>{daysInRow}</Text>
                </View>
                <Text style={[globalStyles.countBadgeLabel, { color: theme.textSecondary }]}>{tr.labels.daysInRow}</Text>
                <View style={[globalStyles.countBadgeIcon, { borderColor: theme.text + '12' }]}>
                  <MaterialDesignIcons name="check" size={18} color={theme.green} />
                </View>
              </View>
            )}
            {(DAYS_IN_ROW_MILESTONES.includes(daysInRow) || daysInRow % 365 === 0) && (
              <View style={globalStyles.quoteBlock}>
                <View style={globalStyles.iconDivider}>
                  <View style={[globalStyles.iconDividerLine, { backgroundColor: theme.accent }]} />
                  <Ionicons name="book-outline" size={17} color={theme.accent} />
                  <View style={[globalStyles.iconDividerLine, { backgroundColor: theme.accent }]} />
                </View>
                <Text style={[globalStyles.quoteText, { color: theme.text2 }]}>{tr.labels.daysInRowHadith}</Text>
                <Text style={[globalStyles.quoteSource, { color: theme.textMuted }]}>{tr.labels.daysInRowHadithSource}</Text>
              </View>
            )}
          </View>
        ),
        buttons: [{
          label: 'OK',
          action: 'ok',
          buttonStyle: { backgroundColor: theme.accentLight, borderWidth: 1, borderColor: theme.borderGold },
          labelStyle: { fontSize: 16, fontWeight: '600', color: theme.accent },
        }],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markPrayed, unmarkPrayed, celebratedDate, setCelebrated, theme, tr]);

  // ------------------------------------------------------------
  // Notification bell state per prayer (settings → off / on / custom-offset)
  // ------------------------------------------------------------
  const getNotifState = (name: string): 'off' | 'on' | 'custom' => {
    // Use prayer settings if available, fall back to event settings (Imsak, Sunrise)
    const settings = prayers?.[name as PrayerType] || events?.[name as PrayerEventType];
    if (!notificationPermission || !settings?.enabled) return 'off';
    return settings.offset === 0 ? 'on' : 'custom';
  };

  // Main Component
  return (
    <View style={styles.container}>

      {(Object.entries(prayerTimes) as PrayerTimeEntry[]).map(([prayerName, prayerTime]) => {
        const isTrackable = MAIN_PRAYERS.includes(prayerName as PrayerName);
        const isToday = prayerTimesDate === toDateKey();
        const isPast = isTrackable && isToday && isTimePast(prayerTime);
        const isCurrent = isToday && currentPrayerName === prayerName;
        const isFriday = forceFriday || (prayerTimesDate != null && keyToDate(prayerTimesDate).getDay() === 5); // 0=Sun, 1=Mon, ..., 5=Fri
        const isPrayed = isTrackable && tracking[toDateKey()]?.[prayerName]?.status === 'prayed';
        // Future prayers can't be marked, but a wrong mark (e.g. from yesterday's notification) can always be undone
        const isLocked = isTrackable && !isPast && !isCurrent && !isPrayed;

        return (
          <PrayerRow
            key={prayerName}
            prayerName={prayerName}
            prayerTime={prayerTime}
            isTrackable={isTrackable}
            isPrayed={isPrayed}
            isCurrent={isCurrent}
            isFriday={isFriday}
            variant="card"
            notifState={getNotifState(prayerName)}
            isLocked={isLocked}
            onTrackingPress={() => {
              handleMark(prayerName as PrayerName, isPrayed);
            }}
            onNotifIconPress={() => {
              router.navigate(`/(sheets)/prayerNotification?prayer=${prayerName}`);
            }}
          />
        );
      })}

    </View>
  );
});

PrayersList.displayName = 'PrayersList';

export default PrayersList;

const styles = StyleSheet.create({
  // Container
  container: {
    paddingTop: 10,
    paddingBottom: 15,
    paddingHorizontal: 7,
    gap: 7,
  },
  // Celebration modal
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalIconEmoji: {
    fontSize: 30,
    lineHeight: 36,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
