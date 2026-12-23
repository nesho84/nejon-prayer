import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import NetInfo from '@react-native-community/netinfo';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import notifee, { AndroidNotificationSetting, AuthorizationStatus } from 'react-native-notify-kit';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj.ios ?? obj.default, Version: 0 },
}));

jest.mock('expo-location', () => ({
  hasServicesEnabledAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
}));

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    getNotificationSettings: jest.fn(),
    isBatteryOptimizationEnabled: jest.fn(),
  },
  AuthorizationStatus: { AUTHORIZED: 1, DENIED: 0 },
  AndroidNotificationSetting: { ENABLED: 1, DISABLED: 0 },
}));

const mockHasServices = Location.hasServicesEnabledAsync as jest.Mock;
const mockPermission = Location.getForegroundPermissionsAsync as jest.Mock;
const mockNetInfo = NetInfo.fetch as jest.Mock;
const mockGetSettings = notifee.getNotificationSettings as jest.Mock;
const mockBatteryOpt = notifee.isBatteryOptimizationEnabled as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockPermission.mockResolvedValue({ status: 'granted' });
  useDeviceSettingsStore.setState({
    internetConnection: false,
    locationServices: false,
    locationPermission: false,
    notificationPermission: false,
    alarmPermission: false,
    batteryOptimization: true,
    deviceSettingsError: null,
    isReady: false,
  });
});

describe('deviceSettingsStore — initial state', () => {
  it('starts with all permissions false and isReady false', () => {
    const s = useDeviceSettingsStore.getState();
    expect(s.internetConnection).toBe(false);
    expect(s.locationServices).toBe(false);
    expect(s.locationPermission).toBe(false);
    expect(s.notificationPermission).toBe(false);
    expect(s.isReady).toBe(false);
  });
});

describe('deviceSettingsStore — syncDeviceSettings', () => {
  it('still syncs and sets isReady on iOS, with Android-only fields resolving to safe defaults', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', writable: true, configurable: true });
    mockHasServices.mockResolvedValue(true);
    mockNetInfo.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockGetSettings.mockResolvedValue({ authorizationStatus: AuthorizationStatus.AUTHORIZED });
    mockBatteryOpt.mockResolvedValue(false);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    const s = useDeviceSettingsStore.getState();

    expect(s.isReady).toBe(true);
    expect(s.locationServices).toBe(true);
    expect(s.locationPermission).toBe(true);
    expect(s.internetConnection).toBe(true);
    expect(s.notificationPermission).toBe(true);
    expect(s.alarmPermission).toBe(false); // no `android` field on iOS settings
    expect(s.batteryOptimization).toBe(false); // library resolves to false on iOS

    Object.defineProperty(Platform, 'OS', { value: 'android', writable: true, configurable: true });
  });

  it('sets all permissions and isReady after a successful sync', async () => {
    mockHasServices.mockResolvedValue(true);
    mockNetInfo.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockGetSettings.mockResolvedValue({
      authorizationStatus: AuthorizationStatus.AUTHORIZED,
      android: { alarm: AndroidNotificationSetting.ENABLED },
    });
    mockBatteryOpt.mockResolvedValue(false);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    const s = useDeviceSettingsStore.getState();

    expect(s.locationServices).toBe(true);
    expect(s.locationPermission).toBe(true);
    expect(s.internetConnection).toBe(true);
    expect(s.notificationPermission).toBe(true);
    expect(s.alarmPermission).toBe(true);
    expect(s.batteryOptimization).toBe(false);
    expect(s.isReady).toBe(true);
  });

  it('correctly reflects denied permissions', async () => {
    mockHasServices.mockResolvedValue(false);
    mockPermission.mockResolvedValue({ status: 'denied' });
    mockNetInfo.mockResolvedValue({ isConnected: false, isInternetReachable: false });
    mockGetSettings.mockResolvedValue({
      authorizationStatus: AuthorizationStatus.DENIED,
      android: { alarm: AndroidNotificationSetting.DISABLED },
    });
    mockBatteryOpt.mockResolvedValue(true);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    const s = useDeviceSettingsStore.getState();

    expect(s.locationServices).toBe(false);
    expect(s.locationPermission).toBe(false);
    expect(s.internetConnection).toBe(false);
    expect(s.notificationPermission).toBe(false);
    expect(s.alarmPermission).toBe(false);
    expect(s.isReady).toBe(true);
  });

  it('sets deviceSettingsError and isReady on failure', async () => {
    mockHasServices.mockImplementation(() => { throw new Error('location unavailable'); });
    mockNetInfo.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockGetSettings.mockResolvedValue({ authorizationStatus: AuthorizationStatus.AUTHORIZED, android: { alarm: AndroidNotificationSetting.ENABLED } });
    mockBatteryOpt.mockResolvedValue(false);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    const s = useDeviceSettingsStore.getState();

    expect(s.deviceSettingsError).toBe('location unavailable');
    expect(s.isReady).toBe(true);
  });

  it('clears an earlier failure on the next success', async () => {
    mockHasServices.mockImplementationOnce(() => { throw new Error('location unavailable'); });
    mockNetInfo.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockGetSettings.mockResolvedValue({ authorizationStatus: AuthorizationStatus.AUTHORIZED, android: { alarm: AndroidNotificationSetting.ENABLED } });
    mockBatteryOpt.mockResolvedValue(false);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    expect(useDeviceSettingsStore.getState().deviceSettingsError).toBe('location unavailable');

    mockHasServices.mockResolvedValue(true);
    await useDeviceSettingsStore.getState().syncDeviceSettings();
    expect(useDeviceSettingsStore.getState().deviceSettingsError).toBeNull();
    expect(useDeviceSettingsStore.getState().notificationPermission).toBe(true);
  });

  it('keeps the location switch and the app permission apart', async () => {
    mockHasServices.mockResolvedValue(true);
    mockPermission.mockResolvedValue({ status: 'undetermined' });
    mockNetInfo.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockGetSettings.mockResolvedValue({ authorizationStatus: AuthorizationStatus.AUTHORIZED, android: { alarm: AndroidNotificationSetting.ENABLED } });
    mockBatteryOpt.mockResolvedValue(false);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    const s = useDeviceSettingsStore.getState();

    expect(s.locationServices).toBe(true);
    expect(s.locationPermission).toBe(false);
  });

  it('updates when only the location permission changes', async () => {
    mockHasServices.mockResolvedValue(true);
    mockNetInfo.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockGetSettings.mockResolvedValue({ authorizationStatus: AuthorizationStatus.AUTHORIZED, android: { alarm: AndroidNotificationSetting.ENABLED } });
    mockBatteryOpt.mockResolvedValue(false);

    await useDeviceSettingsStore.getState().syncDeviceSettings();
    expect(useDeviceSettingsStore.getState().locationPermission).toBe(true);

    mockPermission.mockResolvedValue({ status: 'denied' });
    await useDeviceSettingsStore.getState().syncDeviceSettings();
    expect(useDeviceSettingsStore.getState().locationPermission).toBe(false);
  });
});
