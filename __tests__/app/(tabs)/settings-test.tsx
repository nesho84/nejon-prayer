import SettingsScreen from '@/app/(tabs)/settings';
import { useDebugStore } from '@/debug/debugStore';
import { useAdsStore } from '@/store/adsStore';
import { useAutoModalsStore } from '@/store/autoModalsStore';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { useModalStore } from '@/store/modalStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import NetInfo from '@react-native-community/netinfo';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ExpoInAppUpdates from 'expo-in-app-updates';
import { Linking, Platform } from 'react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
  storage: { clearAll: jest.fn() },
}));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));
jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    requestPermission: jest.fn(() => Promise.resolve({ authorizationStatus: 1 })),
    openNotificationSettings: jest.fn(),
    openBatteryOptimizationSettings: jest.fn(),
    openAlarmPermissionSettings: jest.fn(),
  },
  AuthorizationStatus: { AUTHORIZED: 1, DENIED: 0 },
  AndroidNotificationSetting: { ENABLED: 1 },
}));
jest.mock('react-native-sound', () => {
  function MockSound(_file: any, _bundle: any, _cb: any) { }
  MockSound.MAIN_BUNDLE = 'MAIN_BUNDLE';
  return { __esModule: true, default: MockSound };
});
jest.mock('@/services/soundService', () => ({ startSound: jest.fn(), stopSound: jest.fn() }));
jest.mock('@/services/notificationsService', () => ({
  scheduleNotificationsService: jest.fn(),
  cancelAllNotifications: jest.fn(),
}));
jest.mock('@/services/locationService', () => ({ getUserLocation: jest.fn(), differsFromSavedLocation: jest.fn() }));
jest.mock('@/services/prayersService', () => ({ getYearlyPrayerTimes: jest.fn(), getCountryForTimeZone: jest.fn(() => '') }));
jest.mock('expo-updates', () => ({ isEnabled: false, reloadAsync: jest.fn() }));
jest.mock('expo-in-app-updates', () => ({ checkForUpdate: jest.fn() }));
jest.mock('@react-native-community/netinfo', () => ({ fetch: jest.fn() }));
jest.mock('@/services/quranAudioService', () => ({ stopPlayback: jest.fn() }));
jest.mock('@/services/resetAppService', () => ({ restoreDefaults: jest.fn() }));
jest.mock('@/utils/system', () => ({ ...jest.requireActual('@/utils/system'), openNotificationSettings: jest.fn() }));
jest.mock('@/services/adsService', () => ({ gatherConsentAndInitialize: jest.fn(), showPrivacyOptions: jest.fn() }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Medium: 'medium' },
}));
jest.mock('@react-native-community/slider', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ testID, onSlidingComplete }: any) => React.createElement(View, { testID: testID ?? 'slider', onSlidingComplete }),
  };
});
jest.mock('@/components/CustomPicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  return (props: any) => React.createElement(View, { testID: 'custom-picker', selectedValue: props.selectedValue });
});
jest.mock('@/components/AppLoading', () => {
  const React = require('react');
  const { ActivityIndicator } = require('react-native');
  return ({ text }: any) => React.createElement(ActivityIndicator, { testID: `loading-${text}` });
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, null, children);
  },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
// The returned cleanup runs when the screen loses focus: leaveScreen() calls it
const mockFocusCleanups: (() => void)[] = [];
const leaveScreen = () => act(() => mockFocusCleanups.forEach((cleanup) => cleanup()));
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: any) => {
    const React = require('react');
    React.useEffect(() => {
      const cleanup = cb();
      mockFocusCleanups.push(cleanup);
      return cleanup;
    }, [cb]);
  },
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-icons/static', () => {
  const React = require('react');
  return { MaterialIcons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});

const mockTheme = {
  bg: '#fff', bg2: '#f5f5f5', text: '#111', text2: '#555', textMuted: '#888',
  accent: '#007AFF', card: '#f5f5f5', primary: '#007AFF', divider: '#eee', divider2: '#ddd',
  border: '#ccc', overlay: 'rgba(0,0,0,0.05)', overlayLight: 'rgba(0,0,0,0.02)',
  placeholder: '#aaa', handle: '#ccc', danger: '#FF3B30',
} as any;

const mockTr = {
  labels: {
    loadingSettings: 'Loading Settings',
    locationUpdateError: 'Location not updated',
    locationUpdated: 'Location updated',
    locationSetError: 'Location not set',
    prayersDownloadError: 'Times not downloaded',
    locationUpdateOffline: 'No internet, location not updated',
    prayersDownloadOffline: 'No internet, times not downloaded',
    updatingSettings: 'Updating Settings',
    deviceSettingsError: 'Settings Error',
    theme: 'Theme',
    language: 'Language',
    location: 'Location',
    prayerTimesStatus: 'Prayer Times',
    notifications: 'Notifications',
    loading: 'Loading',
    loaded: 'Loaded',
    notLoaded: 'Not Loaded',
    volume: 'Volume',
    vibration: 'Vibration',
    vibrationShort: 'Short',
    vibrationMedium: 'Medium',
    vibrationLong: 'Long',
    vibrationNote: 'Note:',
    remindLater: 'Remind Later',
    fridayReminder: 'Friday Reminder',
    dailyReminders: 'Daily Reminders',
    locationButtonText1: 'Refresh Location',
    locationButtonText2: 'Set Location',
    locationChanged: 'You seem to have moved',
    prayerTimesOutdated: 'Times not up to date',
    locationNameNotFound: 'Address not found',
    prayerTimesReloadHint: 'Older than a month',
    error: 'Error',
    notificationsDisabled: 'Disabled',
    notificationsDisabledMessage: 'Please enable',
    notificationError: 'Error',
    checkUpdateButton: 'Check for Update',
    checkUpdateInfo: 'Check if a new version is available',
    updateAvailableTitle: 'Update available',
    updateAvailableMessage: 'A new version is ready to install',
    upToDateMessage: 'You are up to date',
    updateCheckError: 'Could not check for updates',
    adPrivacyRow: 'Ad privacy',
    adPrivacyButton: 'Manage ad consent',
    adPrivacyError: 'Ad privacy error',
    resetAppRow: 'Reset',
    resetAppButton: 'Reset app',
    resetAppTitle: 'Reset app?',
    resetAppMessage: 'All data is deleted',
    resetApp: 'Reset',
    resetAppErrorMessage: 'Reset failed',
    resetAppDoneTitle: 'Done',
    resetAppDoneMessage: 'Open the app again',
  },
  buttons: { cancel: 'Cancel', openSettings: 'Open Settings', retry: 'Retry', later: 'Later', openStore: 'Open Store' },
} as any;

const checkForUpdate = ExpoInAppUpdates.checkForUpdate as jest.Mock;
const netInfoFetch = NetInfo.fetch as jest.Mock;

const readyDeviceSettings = {
  isReady: true,
  deviceSettingsError: null,
  locationServices: true,
  locationPermission: true,
  internetConnection: true,
  notificationPermission: true,
  batteryOptimization: true,
  alarmPermission: true,
};
const readyLocation = {
  isReady: true,
  location: { latitude: 35, longitude: 51 },
  fullAddress: 'Tehran, Iran',
  timeZone: null,
  locationChanged: false,
};
const readyPrayers = {
  isLoading: false,
  prayerTimes: null,
  prayersError: null,
  lastFetchedAt: null,
  prayersOutdated: false,
};
const readyNotifications = {
  isReady: true,
  notifSettings: { volume: 1.0, vibration: 'short', snooze: 5 },
  specials: { Friday: { enabled: false }, DailyQuote: { enabled: false } },
};

beforeEach(() => {
  mockFocusCleanups.length = 0;
  useThemeStore.setState({ theme: mockTheme, themeMode: 'light' as any, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useDeviceSettingsStore.setState(readyDeviceSettings as any);
  useLocationStore.setState(readyLocation as any);
  usePrayersStore.setState(readyPrayers as any);
  useNotificationsStore.setState(readyNotifications as any);
  useAdsStore.setState({ privacyOptionsRequired: false });
  jest.clearAllMocks();
});

describe('SettingsScreen — refresh uses the saved place', () => {
  it('does not ask for the location when it is on', async () => {
    const mockReload = jest.fn();
    const mockLoad = jest.fn();
    usePrayersStore.setState({ reloadPrayerTimes: mockReload, loadPrayerTimes: mockLoad } as any);
    useDeviceSettingsStore.setState({ locationServices: true } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('icon-refresh'));

    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith(true));
    expect(mockReload).not.toHaveBeenCalled();
  });

  it('downloads the times for the saved place without asking for the location', async () => {
    const mockReload = jest.fn();
    const mockLoad = jest.fn();
    usePrayersStore.setState({ reloadPrayerTimes: mockReload, loadPrayerTimes: mockLoad } as any);
    useDeviceSettingsStore.setState({ locationServices: false } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('icon-refresh'));

    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith(true));
    expect(mockReload).not.toHaveBeenCalled();
  });

  it('still asks for the location from Update Location', async () => {
    const mockReload = jest.fn();
    usePrayersStore.setState({ reloadPrayerTimes: mockReload } as any);
    useDeviceSettingsStore.setState({ locationServices: false } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Refresh Location'));

    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
  });

  // Offline the new place would have no name and no times
  it('keeps the saved place offline: no GPS, says there is no internet', () => {
    const mockReload = jest.fn();
    usePrayersStore.setState({ reloadPrayerTimes: mockReload } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Refresh Location'));

    expect(mockReload).not.toHaveBeenCalled();
    expect(screen.getByText('No internet, location not updated')).toBeTruthy();
  });

  // "No thanks" in Google's location modal, a denied permission or no fix
  it('says the location was not updated when none was read', async () => {
    usePrayersStore.setState({ reloadPrayerTimes: jest.fn().mockResolvedValue(false) } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Refresh Location'));

    expect(await screen.findByText('Location not updated')).toBeTruthy();
  });

  it('refresh offline: no download, says there is no internet', () => {
    const mockLoad = jest.fn();
    usePrayersStore.setState({ loadPrayerTimes: mockLoad } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('icon-refresh'));

    expect(mockLoad).not.toHaveBeenCalled();
    expect(screen.getByText('No internet, times not downloaded')).toBeTruthy();
  });

  it("a tap clears the other button's result", () => {
    usePrayersStore.setState({ reloadPrayerTimes: jest.fn(), loadPrayerTimes: jest.fn() } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Refresh Location'));
    fireEvent.press(screen.getByTestId('icon-refresh'));

    expect(screen.queryByText('No internet, location not updated')).toBeNull();
    expect(screen.getByText('No internet, times not downloaded')).toBeTruthy();
  });
});

describe('SettingsScreen — no place saved yet', () => {
  beforeEach(() => useLocationStore.setState({ location: null, fullAddress: null } as any));

  it('Set Location says the location was not set when none was read', async () => {
    usePrayersStore.setState({ reloadPrayerTimes: jest.fn().mockResolvedValue(false) } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Set Location'));

    expect(await screen.findByText('Location not set')).toBeTruthy();
  });

  it('refresh offline: no GPS search, says there is no internet', () => {
    const mockRetry = jest.fn();
    usePrayersStore.setState({ retryPrayerTimes: mockRetry } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('icon-refresh'));

    expect(mockRetry).not.toHaveBeenCalled();
    expect(screen.getByText('No internet, times not downloaded')).toBeTruthy();
  });

  // "No thanks" in Google's location modal: still no place, so no times
  it('refresh says the times were not downloaded when no place was found', async () => {
    usePrayersStore.setState({ retryPrayerTimes: jest.fn().mockResolvedValue(undefined) } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByTestId('icon-refresh'));

    expect(await screen.findByText('Times not downloaded')).toBeTruthy();
  });
});

describe('SettingsScreen — volume slider', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('saves the last volume once the slider rests', () => {
    const setSettings = jest.fn();
    useNotificationsStore.setState({ setSettings } as any);

    render(<SettingsScreen />);
    fireEvent(screen.getByTestId('slider'), 'slidingComplete', 0.5);
    fireEvent(screen.getByTestId('slider'), 'slidingComplete', 0.3);
    act(() => jest.advanceTimersByTime(500));

    expect(setSettings).toHaveBeenCalledTimes(1);
    expect(setSettings).toHaveBeenCalledWith({ volume: 0.3 });
    expect(screen.queryByTestId('loading-Updating Settings')).toBeNull();
  });

  it('saves nothing when the slider goes back to the saved volume in time', () => {
    const setSettings = jest.fn();
    useNotificationsStore.setState({ setSettings } as any);

    render(<SettingsScreen />);
    fireEvent(screen.getByTestId('slider'), 'slidingComplete', 0.5);
    fireEvent(screen.getByTestId('slider'), 'slidingComplete', 1.0);
    act(() => jest.advanceTimersByTime(500));

    expect(setSettings).not.toHaveBeenCalled();
    expect(screen.queryByTestId('loading-Updating Settings')).toBeNull();
  });
});

describe('SettingsScreen — ad privacy', () => {

  it('opens the consent form only once, however often it is tapped', async () => {
    let closeForm = () => {};
    const mockOpen = jest.fn(() => new Promise<void>((resolve) => { closeForm = resolve; }));
    useAdsStore.setState({ privacyOptionsRequired: true, openPrivacyOptions: mockOpen });

    render(<SettingsScreen />);
    for (let i = 0; i < 3; i++) fireEvent.press(screen.getByText('Manage ad consent'));
    expect(mockOpen).toHaveBeenCalledTimes(1);

    // Closed: the button works again
    await act(async () => { closeForm(); });
    fireEvent.press(screen.getByText('Manage ad consent'));
    expect(mockOpen).toHaveBeenCalledTimes(2);
    await act(async () => { closeForm(); });
  });
});

describe('SettingsScreen — one problem at a time', () => {
  it('a failed result replaces the notice until the internet is back', () => {
    usePrayersStore.setState({ prayersOutdated: true } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);
    render(<SettingsScreen />);
    expect(screen.getByText('⚠️ Times not up to date')).toBeTruthy();

    fireEvent.press(screen.getByText('Refresh Location'));
    expect(screen.getByText('No internet, location not updated')).toBeTruthy();
    expect(screen.queryByText('⚠️ Times not up to date')).toBeNull();

    act(() => useDeviceSettingsStore.setState({ internetConnection: true } as any));
    expect(screen.queryByText('No internet, location not updated')).toBeNull();
    expect(screen.getByText('⚠️ Times not up to date')).toBeTruthy();

    // Dropping again without a tap doesn't bring it back
    act(() => useDeviceSettingsStore.setState({ internetConnection: false } as any));
    expect(screen.queryByText('No internet, location not updated')).toBeNull();
    expect(screen.getByText('⚠️ Times not up to date')).toBeTruthy();
  });

  // The place was updated, but the download of its times failed
  it('a green result keeps the notice', async () => {
    usePrayersStore.setState({ prayersOutdated: true, reloadPrayerTimes: jest.fn().mockResolvedValue(true) } as any);
    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Refresh Location'));

    expect(await screen.findByText('Location updated')).toBeTruthy();
    expect(screen.getByText('⚠️ Times not up to date')).toBeTruthy();
  });

  it('is "not downloaded" only without any times; outdated times keep their date', () => {
    usePrayersStore.setState({ prayerTimes: { Fajr: '05:00' }, lastFetchedAt: new Date(2026, 0, 1, 12, 0, 0).getTime() } as any);
    render(<SettingsScreen />);
    expect(screen.getByText('Loaded')).toBeTruthy();

    act(() => usePrayersStore.setState({ prayersOutdated: true }));
    expect(screen.getByText('Loaded')).toBeTruthy();
    expect(screen.getByText('01.01.2026, 12:00:00')).toBeTruthy();

    act(() => usePrayersStore.setState({ prayerTimes: null }));
    expect(screen.getByText('Not Loaded')).toBeTruthy();
  });
});

describe('SettingsScreen — store update check', () => {
  const defaultOS = Platform.OS;
  beforeEach(() => {
    (Platform as { OS: string }).OS = 'android';
    useDebugStore.setState({ forceStoreUpdate: null });
    useModalStore.setState({ visible: false, options: null, resolve: null });
    // Reset: a test whose check finds an update leaves its offline answer unused
    netInfoFetch.mockReset().mockResolvedValue({ isConnected: true });
  });
  afterEach(() => {
    (Platform as { OS: string }).OS = defaultOS;
  });

  it('opens the update-available modal and resets the inline status when an update exists', async () => {
    checkForUpdate.mockResolvedValueOnce({ updateAvailable: true });
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Check for Update'));

    await waitFor(() => {
      expect(useModalStore.getState().visible).toBe(true);
    });
    expect(screen.getByText('Check if a new version is available')).toBeTruthy();
  });

  it('does not count a manual open toward the startup check waits', async () => {
    useAutoModalsStore.setState({ storeUpdateShownCount: 0, storeUpdateNextShowAt: null, storeUpdateShownAt: null });
    checkForUpdate.mockResolvedValueOnce({ updateAvailable: true });
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Check for Update'));

    await waitFor(() => {
      expect(useModalStore.getState().visible).toBe(true);
    });
    expect(useAutoModalsStore.getState().storeUpdateShownCount).toBe(0);
    expect(useAutoModalsStore.getState().storeUpdateShownAt).toBeNull();
  });

  it('opens the native Play Store deep link when "Open Store" is pressed in the update modal', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    checkForUpdate.mockResolvedValueOnce({ updateAvailable: true });
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Check for Update'));

    await waitFor(() => {
      expect(useModalStore.getState().visible).toBe(true);
    });

    const openStoreButton = useModalStore.getState().options?.buttons?.find(
      (button) => button.action === 'openStore'
    );
    openStoreButton?.onPress?.();

    await waitFor(() => {
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('market://')
      );
    });
  });

  it('shows the error message, not "up to date", when Play says no update while offline', async () => {
    netInfoFetch.mockResolvedValueOnce({ isConnected: false });
    checkForUpdate.mockResolvedValueOnce({ updateAvailable: false });
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Check for Update'));

    await waitFor(() => {
      expect(screen.getByText('Could not check for updates')).toBeTruthy();
    });
    expect(screen.queryByText('You are up to date')).toBeNull();
  });

  it('opens the update modal offline when Play already knows of an update', async () => {
    netInfoFetch.mockResolvedValueOnce({ isConnected: false });
    checkForUpdate.mockResolvedValueOnce({ updateAvailable: true });
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Check for Update'));

    await waitFor(() => {
      expect(useModalStore.getState().visible).toBe(true);
    });
  });

  it('shows the error message when the check fails', async () => {
    checkForUpdate.mockRejectedValueOnce(new Error('network down'));
    render(<SettingsScreen />);

    fireEvent.press(screen.getByText('Check for Update'));

    await waitFor(() => {
      expect(screen.getByText('Could not check for updates')).toBeTruthy();
    });
  });

  it('clears the result on leaving Settings, but a running check still shows its result', async () => {
    checkForUpdate.mockRejectedValueOnce(new Error('network down'));
    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Check for Update'));
    expect(await screen.findByText('Could not check for updates')).toBeTruthy();

    leaveScreen();
    expect(screen.queryByText('Could not check for updates')).toBeNull();

    let finishCheck: (result: { updateAvailable: boolean }) => void = () => {};
    checkForUpdate.mockReturnValueOnce(new Promise((resolve) => { finishCheck = resolve; }));
    fireEvent.press(screen.getByText('Check for Update'));
    leaveScreen();
    await act(async () => finishCheck({ updateAvailable: false }));
    expect(screen.getByText('You are up to date')).toBeTruthy();
  });

  describe('debug preview override', () => {
    afterEach(() => {
      useDebugStore.setState({ debugModeEnabled: false });
    });

    it('ignores the preview when debug mode is off, even in a dev build', () => {
      useDebugStore.setState({ forceStoreUpdate: 'upToDate', debugModeEnabled: false });
      render(<SettingsScreen />);
      expect(screen.queryByText('You are up to date')).toBeNull();
    });
  });
});
