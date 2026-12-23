import HomeScreen from '@/app/(tabs)/index';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import { act, render } from '@testing-library/react-native';
import { RefreshControl } from 'react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));
jest.mock('react-native-notify-kit', () => ({
  default: { openNotificationSettings: jest.fn() },
  AndroidNotificationSetting: { ENABLED: 1 },
  AuthorizationStatus: { AUTHORIZED: 1, DENIED: 0 },
}));
jest.mock('react-native-sound', () => {
  function MockSound(_file: any, _bundle: any, _cb: any) { }
  MockSound.MAIN_BUNDLE = 'MAIN_BUNDLE';
  return { __esModule: true, default: MockSound };
});
jest.mock('@/services/soundService', () => ({ startSound: jest.fn(), stopSound: jest.fn() }));
jest.mock('@/services/notificationsService', () => ({ scheduleNotificationsService: jest.fn() }));
jest.mock('@/services/locationService', () => ({ getUserLocation: jest.fn(), differsFromSavedLocation: jest.fn() }));
jest.mock('@/services/prayersService', () => ({ getYearlyPrayerTimes: jest.fn(), getCountryForTimeZone: jest.fn(() => '') }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, null, children);
  },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-navigation-bar', () => ({ NavigationBar: { setStyle: jest.fn() } }));
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-icons/static', () => {
  const React = require('react');
  return { MaterialIcons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@/hooks/useNextPrayer', () => ({
  useNextPrayer: jest.fn(() => ({
    prevPrayer: null,
    currentPrayerName: 'Fajr',
    nextPrayerName: 'Dhuhr',
    afterNextPrayer: 'Asr',
    prayerCountdown: { hours: '01', minutes: '30', seconds: '00' },
    remainingSeconds: 5400,
    totalSeconds: 7200,
  })),
}));
jest.mock('@/components/PrayerCountdownCard', () => () => null);
jest.mock('@/components/PrayerProgressCard', () => () => null);
jest.mock('@/components/PrayersList', () => () => null);
jest.mock('@/components/QuotesCarouselCard', () => () => null);
jest.mock('@/components/HolidaysCard', () => () => null);
jest.mock('@/components/QuranPlaying', () => () => null);
jest.mock('@/components/AppLoading', () => {
  const React = require('react');
  const { ActivityIndicator } = require('react-native');
  return ({ text }: any) => React.createElement(ActivityIndicator, { testID: `loading-${text}` });
});
jest.mock('@/components/HomePlaceholder', () => {
  const React = require('react');
  const { View } = require('react-native');
  return () => React.createElement(View, { testID: 'home-placeholder' });
});

const mockTheme = {
  bg: '#fff', text: '#111', text2: '#555', accent: '#007AFF',
  border: '#ccc', divider2: '#ddd', danger: '#FF3B30', warning: '#facc15',
  overlay: 'rgba(0,0,0,0.05)', overlayLight: 'rgba(0,0,0,0.02)',
} as any;

const mockTr = {
  labels: {
    loading: 'Loading',
    locationSet: 'Please set your location',
    goToSettings: 'Go to Settings',
    prayersError: 'Failed to load prayer times',
    prayerTimesOutdated: 'Prayer times are outdated',
    locationChangedShort: 'You seem to have moved',
    localeDate: 'en-US',
  },
  buttons: { retry: 'Retry' },
} as any;

const mockPrayerTimes = {
  Fajr: '05:00', Sunrise: '06:30', Dhuhr: '12:00',
  Asr: '15:30', Maghrib: '18:00', Isha: '20:00',
};

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useDeviceSettingsStore.setState({
    isReady: true,
    internetConnection: true,
    locationServices: true,
    locationPermission: true,
    notificationPermission: true,
  } as any);
  useLocationStore.setState({
    isReady: true,
    location: { latitude: 35, longitude: 51 },
    fullAddress: 'Lat: 35.0000, Lon: 51.0000',
    timeZone: { location: 'Tehran' },
    locationChanged: false,
  } as any);
  usePrayersStore.setState({
    isLoading: false,
    prayerTimes: mockPrayerTimes,
    prayerTimesDate: '2024-01-01',
    prayersError: null,
    prayersOutdated: false,
    loadPrayerTimes: jest.fn(),
  } as any);
  useNotificationsStore.setState({ isReady: true } as any);
  jest.clearAllMocks();
});

describe('HomeScreen', () => {

  it('loads the prayer times again when the internet comes back', () => {
    const loadPrayerTimes = jest.fn();
    usePrayersStore.setState({ prayerTimes: null, loadPrayerTimes } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);
    render(<HomeScreen />);
    expect(loadPrayerTimes).toHaveBeenCalledTimes(1);

    act(() => useDeviceSettingsStore.setState({ internetConnection: true } as any));
    expect(loadPrayerTimes).toHaveBeenCalledTimes(2);
  });

  it('shows the pull spinner only for its own pull, not for a load started elsewhere', async () => {
    let finishLoad = () => { };
    const loadPrayerTimes = jest.fn(() => new Promise<void>((resolve) => { finishLoad = resolve; }));
    usePrayersStore.setState({ loadPrayerTimes } as any);
    const { UNSAFE_getByType } = render(<HomeScreen />);
    const spinner = () => UNSAFE_getByType(RefreshControl).props.refreshing;

    // Settings (Update Location, Refresh) loads while Home already has times
    act(() => usePrayersStore.setState({ isLoading: true } as any));
    expect(spinner()).toBe(false);
    act(() => usePrayersStore.setState({ isLoading: false } as any));

    // Home's own pull: on while it loads, off when it is done
    act(() => { UNSAFE_getByType(RefreshControl).props.onRefresh(); });
    expect(spinner()).toBe(true);
    await act(async () => finishLoad());
    expect(spinner()).toBe(false);
  });
});
