import SettingsScreen from '@/app/(tabs)/settings';
import { restoreDefaults } from '@/services/resetAppService';
import { useAdsStore } from '@/store/adsStore';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Switch } from 'react-native';
import notifee from 'react-native-notify-kit';
import { openNotificationSettings } from '@/utils/system';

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
jest.mock('@/services/locationService', () => ({ getUserLocation: jest.fn(), hasLocationChanged: jest.fn() }));
jest.mock('@/services/prayersService', () => ({ getYearlyPrayerTimes: jest.fn() }));
jest.mock('expo-updates', () => ({ isEnabled: false, reloadAsync: jest.fn() }));
jest.mock('expo-in-app-updates', () => ({ checkForUpdate: jest.fn() }));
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
    error: 'Error',
    notificationsDisabled: 'Disabled',
    notificationsDisabledMessage: 'Please enable',
    notificationError: 'Error',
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
  buttons: { cancel: 'Cancel', openSettings: 'Open Settings', retry: 'Retry' },
} as any;

const readyDeviceSettings = {
  isReady: true,
  deviceSettingsError: null,
  locationServices: true,
  locationPermission: true,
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
  lastFetchedDate: null,
  prayersOutdated: false,
};
const readyNotifications = {
  isReady: true,
  notifSettings: { volume: 1.0, vibration: 'short', snooze: 5 },
  specials: { Friday: { enabled: false }, DailyQuote: { enabled: false } },
};

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme, themeMode: 'light' as any, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useDeviceSettingsStore.setState(readyDeviceSettings as any);
  useLocationStore.setState(readyLocation as any);
  usePrayersStore.setState(readyPrayers as any);
  useNotificationsStore.setState(readyNotifications as any);
  useAdsStore.setState({ privacyOptionsRequired: false });
  jest.clearAllMocks();
});

describe('SettingsScreen', () => {
  it('shows loading indicator when device settings are not ready', () => {
    useDeviceSettingsStore.setState({ isReady: false } as any);
    render(<SettingsScreen />);
    expect(screen.getByTestId('loading-Loading Settings')).toBeTruthy();
  });

  it('shows loading indicator when notifications are not ready', () => {
    useNotificationsStore.setState({ isReady: false } as any);
    render(<SettingsScreen />);
    expect(screen.getByTestId('loading-Loading Settings')).toBeTruthy();
  });

  it('shows error message when deviceSettingsError is set', () => {
    useDeviceSettingsStore.setState({ ...readyDeviceSettings, deviceSettingsError: 'Some error' } as any);
    render(<SettingsScreen />);
    expect(screen.getByText('Settings Error')).toBeTruthy();
  });

  it('reads the device settings again on Retry', () => {
    const syncDeviceSettings = jest.fn();
    useDeviceSettingsStore.setState({ ...readyDeviceSettings, deviceSettingsError: 'Some error', syncDeviceSettings } as any);
    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Retry'));
    expect(syncDeviceSettings).toHaveBeenCalledTimes(1);
  });

  it('shows the saved theme and language in their pickers', () => {
    render(<SettingsScreen />);
    expect(screen.getByText('Theme')).toBeTruthy();
    expect(screen.getByText('Language')).toBeTruthy();
    const [themePicker, languagePicker] = screen.getAllByTestId('custom-picker');
    expect(themePicker.props.selectedValue).toBe('light');
    expect(languagePicker.props.selectedValue).toBe('en');
  });

  it('shows the Notifications switch as the permission stands', () => {
    render(<SettingsScreen />);
    expect(screen.getByText('Notifications')).toBeTruthy();
    // The section's own switch comes first
    expect(screen.UNSAFE_getAllByType(Switch)[0].props.value).toBe(true);
  });

  it('shows the Notifications switch off without permission', () => {
    useDeviceSettingsStore.setState({ ...readyDeviceSettings, notificationPermission: false } as any);
    render(<SettingsScreen />);
    expect(screen.UNSAFE_getAllByType(Switch)[0].props.value).toBe(false);
  });

  it('shows the Location section with the saved address', () => {
    render(<SettingsScreen />);
    expect(screen.getByText('Location')).toBeTruthy();
    expect(screen.getByText('Tehran, Iran')).toBeTruthy();
  });

  it('hides the location changed warning when the saved location still matches', () => {
    render(<SettingsScreen />);
    expect(screen.queryByText('You seem to have moved')).toBeNull();
  });

  it('shows the location changed warning when locationChanged is set', () => {
    useLocationStore.setState({ locationChanged: true } as any);
    render(<SettingsScreen />);
    expect(screen.getByText('You seem to have moved')).toBeTruthy();
  });

  // The store clears the warning once the new location is known (prayersStore-test)
  it('reloads the location from Update Location and from the refresh icon', async () => {
    const mockReload = jest.fn();
    usePrayersStore.setState({ reloadPrayerTimes: mockReload } as any);

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Refresh Location'));
    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));

    fireEvent.press(screen.getByTestId('icon-refresh'));
    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(2));
  });
});

describe('SettingsScreen — refresh with location off', () => {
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
  it('hides the Ad privacy card when Google does not require it', () => {
    render(<SettingsScreen />);
    expect(screen.queryByText('Ad privacy')).toBeNull();
  });

  it('shows the Ad privacy card when required and opens the consent form on press', async () => {
    const mockOpen = jest.fn(() => Promise.resolve());
    useAdsStore.setState({ privacyOptionsRequired: true, openPrivacyOptions: mockOpen });

    render(<SettingsScreen />);
    expect(screen.getByText('Ad privacy')).toBeTruthy();
    fireEvent.press(screen.getByText('Manage ad consent'));

    await waitFor(() => expect(mockOpen).toHaveBeenCalledTimes(1));
  });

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

  it('alerts when the consent form cannot be opened', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    useAdsStore.setState({
      privacyOptionsRequired: true,
      openPrivacyOptions: jest.fn(() => Promise.reject(new Error('no form'))),
    });

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Manage ad consent'));

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Error', 'Ad privacy error'));
    alertSpy.mockRestore();
    errorSpy.mockRestore();
  });
});

describe('SettingsScreen — notifications switch', () => {
  const pressSwitch = () => fireEvent(screen.UNSAFE_getAllByType(Switch)[0], 'valueChange', true);

  it('without permission, asks for it and offers the phone settings when refused', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    useDeviceSettingsStore.setState({ notificationPermission: false });
    (notifee.requestPermission as jest.Mock).mockResolvedValueOnce({ authorizationStatus: 0 });

    render(<SettingsScreen />);
    pressSwitch();

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Disabled', 'Please enable', expect.any(Array)));
    alertSpy.mock.calls[0][2]![1].onPress!();
    expect(openNotificationSettings).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  it('without permission, shows nothing more once it is allowed', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    useDeviceSettingsStore.setState({ notificationPermission: false });

    render(<SettingsScreen />);
    pressSwitch();

    await waitFor(() => expect(notifee.requestPermission).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId('loading-Updating Settings')).toBeNull());
    expect(alertSpy).not.toHaveBeenCalled();
    expect(openNotificationSettings).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it('with permission, opens the phone settings without asking again', async () => {
    render(<SettingsScreen />);
    pressSwitch();

    await waitFor(() => expect(openNotificationSettings).toHaveBeenCalledTimes(1));
    expect(notifee.requestPermission).not.toHaveBeenCalled();
  });
});

describe('SettingsScreen — reset app', () => {
  it.each([
    ['failed', ['Error', 'Reset failed']],
    ['wiped-no-reload', ['Done', 'Open the app again']],
    ['reloaded', null],
  ] as const)('asks first, then resets; result "%s"', async (status, message) => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    (restoreDefaults as jest.Mock).mockResolvedValueOnce({ status });

    render(<SettingsScreen />);
    fireEvent.press(screen.getByText('Reset app'));

    expect(alertSpy).toHaveBeenCalledWith('Reset app?', 'All data is deleted', expect.any(Array));
    expect(restoreDefaults).not.toHaveBeenCalled();

    await act(async () => { await alertSpy.mock.calls[0][2]![1].onPress!(); });
    expect(restoreDefaults).toHaveBeenCalledTimes(1);
    if (message) {
      expect(alertSpy).toHaveBeenLastCalledWith(...message);
    } else {
      expect(alertSpy).toHaveBeenCalledTimes(1);
    }
    alertSpy.mockRestore();
  });
});
