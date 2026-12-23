import { useNotificationsSync } from '@/hooks/useNotificationsSync';
import { cancelAllNotifications, handleNotificationEvent } from '@/services/notificationsService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { usePrayersTrackingStore } from '@/store/prayersTrackingStore';
import { toDateKey } from '@/utils/datetime';
import { renderHook } from '@testing-library/react-native';
import notifee from 'react-native-notify-kit';

jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));
jest.mock('@/services/notificationsService', () => ({
  cancelAllNotifications: jest.fn(() => Promise.resolve()),
  createNotificationsChannels: jest.fn(() => Promise.resolve()),
  createNotificationCategories: jest.fn(() => Promise.resolve()),
  handleNotificationEvent: jest.fn(() => Promise.resolve()),
}));
jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: { onForegroundEvent: jest.fn(() => jest.fn()) },
  EventType: { ACTION_PRESS: 2 },
}));
jest.mock('@/store/deviceSettingsStore', () => ({ useDeviceSettingsStore: jest.fn() }));
jest.mock('@/store/notificationsStore', () => ({ useNotificationsStore: jest.fn() }));
jest.mock('@/store/prayersStore', () => ({ usePrayersStore: jest.fn() }));
jest.mock('@/store/prayersTrackingStore', () => ({ usePrayersTrackingStore: jest.fn() }));
jest.mock('@/store/holidaysStore', () => ({ useHolidaysStore: jest.fn() }));
jest.mock('@/store/languageStore', () => ({ useLanguageStore: jest.fn() }));

let deviceReady: boolean;
let notificationsReady: boolean;
let notificationPermission: boolean;
let deviceSettingsError: string | null;
let mockSyncNotifications: jest.Mock;
let mockSetState: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  deviceReady = true;
  notificationsReady = true;
  notificationPermission = true;
  deviceSettingsError = null;
  mockSyncNotifications = jest.fn();
  mockSetState = jest.fn();

  (useDeviceSettingsStore as unknown as jest.Mock).mockImplementation((selector: Function) =>
    selector({ isReady: deviceReady, notificationPermission, deviceSettingsError })
  );
  (useNotificationsStore as unknown as jest.Mock).mockImplementation((selector: Function) =>
    selector({ isReady: notificationsReady })
  );
  (useNotificationsStore as unknown as { getState: jest.Mock }).getState = jest.fn(() => ({
    syncNotifications: mockSyncNotifications,
    notifSettings: {},
  }));
  (useNotificationsStore as unknown as { setState: jest.Mock }).setState = mockSetState;
  (usePrayersStore as unknown as jest.Mock).mockImplementation((selector: Function) =>
    selector({ prayerTimes: { Fajr: '04:32' } })
  );
  (useHolidaysStore as unknown as jest.Mock).mockImplementation((selector: Function) =>
    selector({ yearlyHolidays: null })
  );
  (useLanguageStore as unknown as jest.Mock).mockImplementation((selector: Function) =>
    selector({ language: 'en', tr: {} })
  );
});

describe('useNotificationsSync', () => {
  it('syncs and leaves the hash alone while notifications are permitted', () => {
    renderHook(() => useNotificationsSync());
    expect(mockSyncNotifications).toHaveBeenCalledTimes(1);
    expect(mockSetState).not.toHaveBeenCalled();
    expect(cancelAllNotifications).not.toHaveBeenCalled();
  });

  // Without the clear, re-enabling on the same day matches the stale hash and skips,
  // leaving the pre-disable DAILY triggers in place
  it('clears lastScheduledHash when notifications are denied', () => {
    notificationPermission = false;
    renderHook(() => useNotificationsSync());
    expect(mockSetState).toHaveBeenCalledWith({ lastScheduledHash: null });
    expect(mockSyncNotifications).not.toHaveBeenCalled();
  });

  it('cancels the leftover scheduled notifications when notifications are denied', () => {
    notificationPermission = false;
    renderHook(() => useNotificationsSync());
    expect(cancelAllNotifications).toHaveBeenCalledTimes(1);
  });

  it('does not cancel again once the hash is already cleared', () => {
    notificationPermission = false;
    (useNotificationsStore as unknown as { getState: jest.Mock }).getState = jest.fn(() => ({
      syncNotifications: mockSyncNotifications,
      notifSettings: {},
      lastScheduledHash: null,
    }));
    renderHook(() => useNotificationsSync());
    expect(cancelAllNotifications).not.toHaveBeenCalled();
    expect(mockSetState).toHaveBeenCalledWith({ lastScheduledHash: null });
  });

  // A failed read leaves notificationPermission at its default false: unknown, not denied
  it('does not cancel or clear the hash when the settings read failed', () => {
    notificationPermission = false;
    deviceSettingsError = 'Notification settings unavailable';
    renderHook(() => useNotificationsSync());
    expect(cancelAllNotifications).not.toHaveBeenCalled();
    expect(mockSetState).not.toHaveBeenCalled();
    expect(mockSyncNotifications).not.toHaveBeenCalled();
  });

  it('does not clear the hash before the device settings are read', () => {
    notificationPermission = false;
    deviceReady = false;
    renderHook(() => useNotificationsSync());
    expect(mockSetState).not.toHaveBeenCalled();
    expect(cancelAllNotifications).not.toHaveBeenCalled();
  });

  it('does not clear the hash before the notifications store has rehydrated', () => {
    notificationPermission = false;
    notificationsReady = false;
    renderHook(() => useNotificationsSync());
    expect(mockSetState).not.toHaveBeenCalled();
  });

});

describe('useNotificationsSync — foreground events', () => {
  let mockMarkPrayed: jest.Mock;
  // The handler the hook registered with notifee
  const foregroundHandler = () => (notifee.onForegroundEvent as jest.Mock).mock.calls[0][0];

  beforeEach(() => {
    mockMarkPrayed = jest.fn(() => Promise.resolve());
    (usePrayersTrackingStore as unknown as { getState: jest.Mock }).getState = jest.fn(() => ({ markPrayed: mockMarkPrayed }));
    (usePrayersStore as unknown as { getState: jest.Mock }).getState = jest.fn(() => ({ yearlyPrayerTimes: null }));
  });

  it('marks the prayer as prayed when "Prayed" is pressed while the app is open', async () => {
    renderHook(() => useNotificationsSync());
    const notification = { data: { prayerName: 'Dhuhr' } };
    await foregroundHandler()({ type: 2, detail: { notification, pressAction: { id: 'done' } } });

    expect(mockMarkPrayed).toHaveBeenCalledWith('Dhuhr', toDateKey(), 'notif-fg');
    expect(handleNotificationEvent).toHaveBeenCalledWith(2, notification, { id: 'done' }, 'foreground', {});
  });

  it('passes other events on without marking anything', async () => {
    renderHook(() => useNotificationsSync());
    const notification = { data: { prayerName: 'Dhuhr' } };
    await foregroundHandler()({ type: 1, detail: { notification } });

    expect(mockMarkPrayed).not.toHaveBeenCalled();
    expect(handleNotificationEvent).toHaveBeenCalledWith(1, notification, undefined, 'foreground', {});
  });

  it('ignores an event without a notification', async () => {
    renderHook(() => useNotificationsSync());
    await foregroundHandler()({ type: 2, detail: { pressAction: { id: 'done' } } });

    expect(mockMarkPrayed).not.toHaveBeenCalled();
    expect(handleNotificationEvent).not.toHaveBeenCalled();
  });
});
