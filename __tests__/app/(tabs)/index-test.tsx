import HomeScreen from '@/app/(tabs)/index';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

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
jest.mock('@/services/locationService', () => ({ getUserLocation: jest.fn(), hasLocationChanged: jest.fn() }));
jest.mock('@/services/prayersService', () => ({ getYearlyPrayerTimes: jest.fn() }));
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
    prayerTimesOutdatedShort: 'Prayer times are outdated',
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
  it('shows loading when device settings not ready', () => {
    useDeviceSettingsStore.setState({ isReady: false } as any);
    render(<HomeScreen />);
    expect(screen.getByTestId('loading-Loading')).toBeTruthy();
  });

  it('loads the prayer times again when the internet comes back', () => {
    const loadPrayerTimes = jest.fn();
    usePrayersStore.setState({ prayerTimes: null, loadPrayerTimes } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);
    render(<HomeScreen />);
    expect(loadPrayerTimes).toHaveBeenCalledTimes(1);

    act(() => useDeviceSettingsStore.setState({ internetConnection: true } as any));
    expect(loadPrayerTimes).toHaveBeenCalledTimes(2);
  });

  it('shows loading when location not ready', () => {
    useLocationStore.setState({ isReady: false } as any);
    render(<HomeScreen />);
    expect(screen.getByTestId('loading-Loading')).toBeTruthy();
  });

  // loadPrayerTimes clears prayerTimes and sets locationSet when there is no location
  it('shows the placeholder when there is no location', () => {
    useDeviceSettingsStore.setState({ isReady: true, locationServices: false } as any);
    useLocationStore.setState({ isReady: true, location: null } as any);
    usePrayersStore.setState({ prayerTimes: null, prayersError: 'Please set your location' } as any);
    render(<HomeScreen />);
    expect(screen.getByTestId('home-placeholder')).toBeTruthy();
  });

  it('shows the placeholder when prayerTimes is null', () => {
    usePrayersStore.setState({ prayerTimes: null, prayersError: null } as any);
    render(<HomeScreen />);
    expect(screen.getByTestId('home-placeholder')).toBeTruthy();
  });

  it('shows the placeholder when prayersError is set', () => {
    usePrayersStore.setState({ prayerTimes: null, prayersError: 'Network error' } as any);
    render(<HomeScreen />);
    expect(screen.getByTestId('home-placeholder')).toBeTruthy();
  });

  it('renders main content (no loading or placeholder) when everything is ready', () => {
    render(<HomeScreen />);
    expect(screen.queryByTestId('loading-Loading')).toBeNull();
    expect(screen.queryByTestId('home-placeholder')).toBeNull();
  });

  it('hides the outdated warning when prayer times are current', () => {
    render(<HomeScreen />);
    expect(screen.queryByText('Prayer times are outdated')).toBeNull();
  });

  it('shows the outdated warning when prayersOutdated is set', () => {
    usePrayersStore.setState({ prayersOutdated: true } as any);
    render(<HomeScreen />);
    expect(screen.getByText('Prayer times are outdated')).toBeTruthy();
  });

  it('navigates to settings when the outdated warning is pressed', () => {
    usePrayersStore.setState({ prayersOutdated: true } as any);
    render(<HomeScreen />);
    fireEvent.press(screen.getByText('Prayer times are outdated'));
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)/settings');
  });

  it('hides the location changed warning when the saved location still matches', () => {
    render(<HomeScreen />);
    expect(screen.queryByText('You seem to have moved')).toBeNull();
  });

  it('shows the location changed warning when locationChanged is set', () => {
    useLocationStore.setState({ locationChanged: true } as any);
    render(<HomeScreen />);
    expect(screen.getByText('You seem to have moved')).toBeTruthy();
  });

  it('navigates to settings when the location changed warning is pressed', () => {
    useLocationStore.setState({ locationChanged: true } as any);
    render(<HomeScreen />);
    fireEvent.press(screen.getByText('You seem to have moved'));
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)/settings');
  });

  it('shows both warnings together when prayer times are outdated and the location changed', () => {
    usePrayersStore.setState({ prayersOutdated: true } as any);
    useLocationStore.setState({ locationChanged: true } as any);
    render(<HomeScreen />);
    expect(screen.getByText('Prayer times are outdated')).toBeTruthy();
    expect(screen.getByText('You seem to have moved')).toBeTruthy();
  });

  it('shows the city name in the prayers header when reverse geocoding succeeded', () => {
    render(<HomeScreen />);
    expect(screen.getByText('Tehran')).toBeTruthy();
  });

  it('falls back to the stored coordinates when there is no city name', () => {
    useLocationStore.setState({ timeZone: { location: '' } } as any);
    render(<HomeScreen />);
    expect(screen.getByText('Lat: 35.0000, Lon: 51.0000')).toBeTruthy();
  });
});
