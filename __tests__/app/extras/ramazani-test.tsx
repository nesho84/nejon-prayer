import RamadanScreen from '@/app/extras/ramazani';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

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
jest.mock('@/store/deviceSettingsStore', () => ({
  useDeviceSettingsStore: { getState: jest.fn(() => ({ internetConnection: true })) },
}));
jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  init: jest.fn(),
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
  buttons: { copy: 'Copy', copied: 'Copied', share: 'Share' },
  labels: { localeDate: 'en-GB', days: 'days' },
} as any;

beforeEach(() => {
  jest.useFakeTimers();
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useHolidaysStore.setState({ yearlyHolidays: null });
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('RamadanScreen', () => {
  it('renders the tips card with its count and the countdown header', () => {
    render(<RamadanScreen />);
    expect(screen.getByText('Ramadan tips')).toBeTruthy();
    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.getByText('Pure Intentions')).toBeTruthy();
    expect(screen.getByText('Ramadan Guidance')).toBeTruthy();
  });

  it('renders the voluntary fasts card with its sources and note', () => {
    render(<RamadanScreen />);
    expect(screen.getByText('Voluntary fasts')).toBeTruthy();
    expect(screen.getByText('Three days each month')).toBeTruthy();
    expect(screen.getByText('(Bukhari, Muslim)')).toBeTruthy();
    expect(screen.getByText('Day of Ashura')).toBeTruthy();
    expect(screen.getAllByText('(Muslim)')).toHaveLength(3);
    expect(screen.getByText('Every Monday and Thursday')).toBeTruthy();
    expect(screen.getByText('No fasting on the first day of Eid al-Fitr or the first four days of Eid al-Adha (Muslim).')).toBeTruthy();
  });

  it('renders the countdown to Ramadan', () => {
    jest.setSystemTime(new Date(2026, 11, 4, 12));
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    render(<RamadanScreen />);
    expect(screen.getByText('Until Ramadan')).toBeTruthy();
    expect(screen.getByText(/^66/)).toBeTruthy();
    expect(screen.getByText(' days')).toBeTruthy();
    expect(screen.getByText('Starts Monday, 8 February 2027')).toBeTruthy();
  });

  it('renders the current day during Ramadan', () => {
    jest.setSystemTime(new Date(2027, 1, 19, 12));
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    render(<RamadanScreen />);
    expect(screen.getByText(/^Day 12/)).toBeTruthy();
    expect(screen.getByText(' / 29')).toBeTruthy();
    expect(screen.getByText('Eid al-Fitr: Tuesday, 9 March 2027')).toBeTruthy();
  });

  it('opens a tip on press and closes it on a second press', () => {
    render(<RamadanScreen />);
    expect(screen.queryByText('Copy')).toBeNull();
    fireEvent.press(screen.getByText('Pure Intentions'));
    expect(screen.getAllByText('Copy')).toHaveLength(1);
    expect(screen.getByTestId('icon-chevron-up')).toBeTruthy();
    fireEvent.press(screen.getByText('Pure Intentions'));
    expect(screen.queryByText('Copy')).toBeNull();
  });

  it('calls Clipboard.setStringAsync when copy is pressed', async () => {
    const Clipboard = require('expo-clipboard');
    render(<RamadanScreen />);
    fireEvent.press(screen.getByText('Pure Intentions'));
    await act(async () => {
      fireEvent.press(screen.getByText('Copy'));
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledTimes(1);
  });

  it('shares the item title and description when share is pressed', async () => {
    const { Share } = require('react-native');
    Share.share = jest.fn(() => Promise.resolve({ action: Share.sharedAction }));
    render(<RamadanScreen />);
    fireEvent.press(screen.getByText('Pure Intentions'));
    await act(async () => {
      fireEvent.press(screen.getByText('Share'));
    });
    expect(Share.share).toHaveBeenCalledTimes(1);
    expect(Share.share).toHaveBeenCalledWith(
      {
        title: 'Pure Intentions',
        message: 'Pure Intentions\n\nFast Ramadan with faith and determination to seek the reward of Allah Almighty, with the aim of forgiveness of past sins.',
      },
      { dialogTitle: 'Pure Intentions', subject: 'Pure Intentions' }
    );
  });
});
