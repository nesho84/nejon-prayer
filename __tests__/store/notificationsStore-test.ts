import { scheduleNotificationsService } from '@/services/notificationsService';
import { useLanguageStore } from '@/store/languageStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { PrayerTimes } from '@/types/prayer.types';
import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';
import notifee from 'react-native-notify-kit';

jest.mock('@/store/storage', () => ({
  mmkvStorage: {
    getItem: jest.fn(() => null),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  init: jest.fn(),
}));

jest.mock('@/services/notificationsService', () => ({
  scheduleNotificationsService: jest.fn(),
}));

jest.mock('@/store/prayersStore', () => ({
  usePrayersStore: { getState: jest.fn() },
}));

jest.mock('@/store/languageStore', () => ({
  useLanguageStore: { getState: jest.fn() },
}));

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    getNotificationSettings: jest.fn(() => Promise.resolve({ authorizationStatus: 'authorized' })),
  },
  AuthorizationStatus: { AUTHORIZED: 'authorized' },
}));

const mockSchedule = scheduleNotificationsService as jest.Mock;
const mockPrayersGetState = (usePrayersStore as any).getState as jest.Mock;
const mockLanguageGetState = (useLanguageStore as any).getState as jest.Mock;
const mockGetNotifSettings = (notifee as any).getNotificationSettings as jest.Mock;

const PRAYER_TIMES: PrayerTimes = {
  Imsak: '04:30', Fajr: '04:50', Sunrise: '06:20',
  Dhuhr: '12:30', Asr: '15:45', Maghrib: '18:20', Isha: '19:45',
};

const TR_MOCK = {};

beforeEach(() => {
  jest.clearAllMocks();
  useNotificationsStore.setState({
    lastScheduledHash: null, lastBackgroundSync: null,
    isLoading: false, isReady: false,
  });
  mockLanguageGetState.mockReturnValue({ language: 'en', tr: TR_MOCK });
  mockPrayersGetState.mockReturnValue({ prayerTimes: PRAYER_TIMES, yearlyPrayerTimes: null, loadPrayerTimes: jest.fn() });
  mockGetNotifSettings.mockResolvedValue({ authorizationStatus: 'authorized' });
});

describe('notificationsStore — setters', () => {
  it('setSettings updates notifSettings', () => {
    useNotificationsStore.getState().setSettings({ volume: 0.8, vibration: 'long' });
    const { notifSettings } = useNotificationsStore.getState();
    expect(notifSettings.volume).toBe(0.8);
    expect(notifSettings.vibration).toBe('long');
  });

  it('setPrayer updates a specific prayer setting', () => {
    useNotificationsStore.getState().setPrayer('Fajr', { enabled: false, offset: -10 });
    expect(useNotificationsStore.getState().prayers.Fajr.enabled).toBe(false);
    expect(useNotificationsStore.getState().prayers.Fajr.offset).toBe(-10);
  });

  it('setEvent updates a specific event setting', () => {
    useNotificationsStore.getState().setEvent('Imsak', { enabled: true, offset: 5 });
    expect(useNotificationsStore.getState().events.Imsak.enabled).toBe(true);
    expect(useNotificationsStore.getState().events.Imsak.offset).toBe(5);
  });

  it('setSpecial updates a specific special setting', () => {
    useNotificationsStore.getState().setSpecial('Friday', { enabled: false });
    expect(useNotificationsStore.getState().specials.Friday.enabled).toBe(false);
  });
});

describe('notificationsStore — syncNotifications', () => {
  it('skips scheduling when notification permission is denied (read live from notifee)', async () => {
    mockGetNotifSettings.mockResolvedValue({ authorizationStatus: 'denied' });
    await useNotificationsStore.getState().syncNotifications();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('skips scheduling when prayerTimes is null', async () => {
    mockPrayersGetState.mockReturnValue({ prayerTimes: null, yearlyPrayerTimes: null });
    await useNotificationsStore.getState().syncNotifications();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('calls scheduleNotificationsService when conditions are met', async () => {
    mockSchedule.mockResolvedValue(undefined);
    await useNotificationsStore.getState().syncNotifications();
    expect(mockSchedule).toHaveBeenCalledTimes(1);
    expect(useNotificationsStore.getState().lastScheduledHash).not.toBeNull();
  });

  it('skips scheduling when hash is unchanged', async () => {
    mockSchedule.mockResolvedValue(undefined);
    await useNotificationsStore.getState().syncNotifications();
    await useNotificationsStore.getState().syncNotifications();
    expect(mockSchedule).toHaveBeenCalledTimes(1);
  });

  // Language changed, the run stopped halfway, language changed back: the old hash would match again
  it('plans again after a run that stopped halfway, also with the old settings back', async () => {
    mockSchedule.mockResolvedValue(undefined);
    await useNotificationsStore.getState().syncNotifications();

    mockLanguageGetState.mockReturnValue({ language: 'mk', tr: TR_MOCK });
    mockSchedule.mockRejectedValueOnce(new Error('stopped'));
    await useNotificationsStore.getState().syncNotifications();

    mockLanguageGetState.mockReturnValue({ language: 'en', tr: TR_MOCK });
    await useNotificationsStore.getState().syncNotifications();
    expect(mockSchedule).toHaveBeenCalledTimes(3);
  });

  it('reschedules after an Android upgrade although nothing else changed', async () => {
    mockSchedule.mockResolvedValue(undefined);
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(35);
    await useNotificationsStore.getState().syncNotifications();
    version.mockReturnValue(36);
    await useNotificationsStore.getState().syncNotifications();
    expect(mockSchedule).toHaveBeenCalledTimes(2);
    version.mockRestore();
  });

  it('sets isLoading to false after completion', async () => {
    mockSchedule.mockResolvedValue(undefined);
    await useNotificationsStore.getState().syncNotifications();
    expect(useNotificationsStore.getState().isLoading).toBe(false);
  });
});

describe('notificationsStore — syncNotificationsInBackground', () => {
  it('reschedules in headless context where the store flag would be empty (permission read live)', async () => {
    mockSchedule.mockResolvedValue(undefined);
    await useNotificationsStore.getState().syncNotificationsInBackground();
    expect(mockSchedule).toHaveBeenCalledTimes(1);
  });

  it('marks lastBackgroundSync done when the reschedule succeeds', async () => {
    mockSchedule.mockResolvedValue(undefined);
    await useNotificationsStore.getState().syncNotificationsInBackground();
    expect(useNotificationsStore.getState().lastBackgroundSync).not.toBeNull();
  });

  it('does NOT mark lastBackgroundSync on failure, so the next delivery can retry', async () => {
    mockGetNotifSettings.mockResolvedValue({ authorizationStatus: 'denied' }); // → syncNotifications returns 'failed'
    await useNotificationsStore.getState().syncNotificationsInBackground();
    expect(useNotificationsStore.getState().lastBackgroundSync).toBeNull();
  });
});

describe('notificationsStore — syncNotifications concurrency', () => {
  it('coalesces concurrent calls into one shared promise', async () => {
    mockSchedule.mockResolvedValue(undefined);
    const p1 = useNotificationsStore.getState().syncNotifications();
    const p2 = useNotificationsStore.getState().syncNotifications();
    expect(p2).toBe(p1);                           // second caller gets the same promise
    await p1;
    expect(mockSchedule).toHaveBeenCalledTimes(1); // queued re-run hash-skips — no double reschedule
  });

  it('a call landing mid-sync queues one re-run that reads fresh state', async () => {
    // First schedule call blocks until released, so a settings change can land mid-run
    let releaseFirst!: () => void;
    let markStarted!: () => void;
    const firstStarted = new Promise<void>((res) => { markStarted = res; });
    mockSchedule
      .mockImplementationOnce(() => { markStarted(); return new Promise<void>((r) => { releaseFirst = r; }); })
      .mockResolvedValue(undefined);

    const p = useNotificationsStore.getState().syncNotifications();
    await firstStarted; // run 1 has captured its (old) state snapshot

    const flipped = !useNotificationsStore.getState().prayers.Fajr.enabled;
    useNotificationsStore.getState().setPrayer('Fajr', { enabled: flipped }); // queues re-run
    releaseFirst();
    await p;

    expect(mockSchedule).toHaveBeenCalledTimes(2); // stale run + fresh re-run
    expect(mockSchedule.mock.calls[1][0].config.prayers.Fajr.enabled).toBe(flipped);
  });

  it("resolves 'failed' (never rejects) when a pre-schedule call rejects", async () => {
    mockGetNotifSettings.mockRejectedValue(new Error('notifee unavailable'));
    await expect(useNotificationsStore.getState().syncNotifications()).resolves.toBe('failed');
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(Sentry.captureException).toHaveBeenCalled();
  });
});

// A fresh app start on an Android version, with the hash of the last planning saved
const startApp = (version: number, savedHash: string | null) => {
  let store = useNotificationsStore;
  let schedule = mockSchedule;
  jest.isolateModules(() => {
    const { Platform: FreshPlatform } = require('react-native');
    Object.defineProperty(FreshPlatform, 'OS', { value: 'android', configurable: true });
    Object.defineProperty(FreshPlatform, 'Version', { value: version, configurable: true });
    require('@/store/prayersStore').usePrayersStore.getState.mockReturnValue({ prayerTimes: PRAYER_TIMES, yearlyPrayerTimes: null });
    require('@/store/languageStore').useLanguageStore.getState.mockReturnValue({ language: 'en', tr: TR_MOCK });
    schedule = require('@/services/notificationsService').scheduleNotificationsService;
    schedule.mockClear();
    schedule.mockResolvedValue(undefined);
    store = require('@/store/notificationsStore').useNotificationsStore;
  });
  store.setState({ lastScheduledHash: savedHash });
  return { store, schedule };
};

describe('notificationsStore — plan once per app start (force-stop)', () => {
  it('Android 14: plans again after a fresh start although nothing changed', async () => {
    const first = startApp(34, null);
    await first.store.getState().syncNotifications();
    const again = startApp(34, first.store.getState().lastScheduledHash);
    await again.store.getState().syncNotifications();
    await again.store.getState().syncNotifications();
    expect(again.schedule).toHaveBeenCalledTimes(1);
  });

  it('Android 15: skips after a fresh start when nothing changed', async () => {
    const first = startApp(35, null);
    await first.store.getState().syncNotifications();
    const again = startApp(35, first.store.getState().lastScheduledHash);
    await again.store.getState().syncNotifications();
    expect(again.schedule).not.toHaveBeenCalled();
  });
});
