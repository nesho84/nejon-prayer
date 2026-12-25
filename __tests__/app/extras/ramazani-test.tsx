import RamadanScreen from '@/app/extras/ramazani';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import { act, render, screen } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, null, children);
  },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-notify-kit', () => ({ __esModule: true, default: {} }));
// holidaysStore → deviceSettingsStore → react-native-notify-kit (native, unavailable in jest).
jest.mock('@/store/deviceSettingsStore', () => {
  const getState = () => ({ internetConnection: true, notificationPermission: true });
  const useDeviceSettingsStore = (selector: (state: any) => any) => selector(getState());
  useDeviceSettingsStore.getState = getState;
  return { useDeviceSettingsStore };
});
// The reminder line loads notificationsStore → notificationsService → audio (native)
jest.mock('react-native-sound', () => ({ __esModule: true, default: function () { } }));
jest.mock('@/services/quranAudioService', () => ({ pausePlayback: jest.fn() }));
jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  init: jest.fn(),
}));
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-navigation-bar', () => ({
  NavigationBar: { setStyle: jest.fn() },
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@react-native-vector-icons/feather/static', () => {
  const React = require('react');
  return {
    Feather: ({ name }: { name: string }) =>
      React.createElement('View', { testID: `icon-${name}` }),
  };
});
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `mci-${name}` }) };
});

const mockTheme = {
  bg: '#fff', text: '#111', text2: '#555', placeholder: '#999',
  card: '#f5f5f5', card2: '#ececec', accent: '#007AFF',
  statusbar: '#fff', divider: '#eee', divider2: '#ddd', border: '#ccc',
  success: '#34c759',
} as any;

const mockTr = {
  buttons: { copy: 'Copy', share: 'Share' },
  labels: { localeDate: 'en-GB', days: 'days' },
} as any;

beforeEach(() => {
  jest.useFakeTimers();
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useHolidaysStore.setState({ yearlyHolidays: null });
  usePrayersStore.setState({ prayerTimesDate: null });
  useNotificationsStore.setState({ specials: { Friday: { enabled: true }, Holidays: { enabled: true }, DailyQuote: { enabled: true } } });
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('RamadanScreen', () => {

  it('updates the countdown when the day changes while open', () => {
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    usePrayersStore.setState({ prayerTimesDate: '2026-12-04' });
    render(<RamadanScreen />);
    expect(screen.getByText(/^66/)).toBeTruthy();
    act(() => usePrayersStore.setState({ prayerTimesDate: '2026-12-05' }));
    expect(screen.getByText(/^65/)).toBeTruthy();
  });

  it("shows Ramadan's reminder bell before Ramadan, with the check from 09:00 three days before", () => {
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    usePrayersStore.setState({ prayerTimesDate: '2027-02-05' });
    jest.setSystemTime(new Date(2027, 1, 5, 8, 59));
    const { unmount } = render(<RamadanScreen />);
    expect(screen.getByTestId('mci-bell-outline')).toBeTruthy();
    unmount();

    jest.setSystemTime(new Date(2027, 1, 5, 9, 0));
    render(<RamadanScreen />);
    expect(screen.getByTestId('mci-bell-check-outline')).toBeTruthy();
  });

  it("shows Eid al-Fitr's reminder bell during Ramadan", () => {
    // Eid 9 March, reminder 7 March 09:00
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    usePrayersStore.setState({ prayerTimesDate: '2027-03-07' });
    jest.setSystemTime(new Date(2027, 2, 7, 8, 59));
    const { unmount } = render(<RamadanScreen />);
    expect(screen.getByTestId('mci-bell-outline')).toBeTruthy();
    unmount();

    jest.setSystemTime(new Date(2027, 2, 7, 9, 0));
    render(<RamadanScreen />);
    expect(screen.getByTestId('mci-bell-check-outline')).toBeTruthy();
  });
});
