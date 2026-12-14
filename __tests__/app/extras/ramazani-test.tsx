import RamadanScreen from '@/app/extras/ramazani';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { usePrayersStore } from '@/store/prayersStore';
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
let mockScreenOptions: any;
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
  Stack: { Screen: ({ options }: any) => { mockScreenOptions = options; return null; } },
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
  usePrayersStore.setState({ prayerTimesDate: null });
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

  it('renders the three iftar duas with their meaning and no source', () => {
    render(<RamadanScreen />);
    expect(screen.getByText('Iftar duas')).toBeTruthy();
    expect(screen.getByText(/^Allahumma laka sumtu wa bika amantu/)).toBeTruthy();
    expect(screen.getByText(/^O Allah, I fasted for You, I believe in You/)).toBeTruthy();
    expect(screen.getByText(/^Dhahaba az-zama'u/)).toBeTruthy();
    expect(screen.getByText(/^The thirst is gone/)).toBeTruthy();
    expect(screen.getByText(/^Allahumma inni as'aluka bi rahmatika/)).toBeTruthy();
    expect(screen.getByText(/^O Allah, I ask You by Your mercy/)).toBeTruthy();
    expect(screen.queryByText('(Abu Dawud)')).toBeNull();
  });

  it('shares a dua under the card title, with its transliteration and meaning', async () => {
    const { Share } = require('react-native');
    Share.share = jest.fn(() => Promise.resolve({ action: Share.sharedAction }));
    render(<RamadanScreen />);
    await act(async () => {
      fireEvent.press(screen.getAllByText('Share')[1]);
    });
    expect(Share.share).toHaveBeenCalledWith(
      {
        title: 'Iftar duas',
        message: expect.stringMatching(/^Iftar duas\n\nDhahaba az-zama'u.+\n\nThe thirst is gone/),
      },
      { dialogTitle: 'Iftar duas', subject: 'Iftar duas' }
    );
  });

  it('shows the duas in Arabic script, without a meaning, in Arabic', () => {
    useLanguageStore.setState({ language: 'ar' as any });
    render(<RamadanScreen />);
    expect(screen.getByText('أدعية الإفطار')).toBeTruthy();
    expect(screen.getByText(/^اللَّهُمَّ لَكَ صُمْتُ/)).toBeTruthy();
    expect(screen.getByText(/^ذَهَبَ الظَّمَأُ/)).toBeTruthy();
    expect(screen.getByText(/^اللَّهُمَّ إِنِّي أَسْأَلُكَ/)).toBeTruthy();
  });

  it('renders the title and subtitle when there are no dates', () => {
    render(<RamadanScreen />);
    expect(screen.getByText('Ramadan Guidance')).toBeTruthy();
    expect(screen.queryByText('Until Ramadan')).toBeNull();
    expect(mockScreenOptions.headerRight).toBeUndefined();
  });

  it('renders the countdown to Ramadan', () => {
    jest.setSystemTime(new Date(2026, 11, 4, 12));
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    render(<RamadanScreen />);
    expect(screen.getByText('Until Ramadan')).toBeTruthy();
    expect(mockScreenOptions.headerRight).toBeDefined();
    expect(screen.getByText(/^66/)).toBeTruthy();
    expect(screen.getByText(' days')).toBeTruthy();
    expect(screen.getByText('Starts: Monday, 08 February 2027')).toBeTruthy();
  });

  it('updates the countdown when the day changes while open', () => {
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    usePrayersStore.setState({ prayerTimesDate: '2026-12-04' });
    render(<RamadanScreen />);
    expect(screen.getByText(/^66/)).toBeTruthy();
    act(() => usePrayersStore.setState({ prayerTimesDate: '2026-12-05' }));
    expect(screen.getByText(/^65/)).toBeTruthy();
  });

  it('renders the current day during Ramadan', () => {
    jest.setSystemTime(new Date(2027, 1, 19, 12));
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-09'] } });
    render(<RamadanScreen />);
    expect(screen.getByText(/^Day 12/)).toBeTruthy();
    expect(screen.getByText(' / 29')).toBeTruthy();
    expect(screen.getByText('Eid al-Fitr: Tuesday, 09 March 2027')).toBeTruthy();
  });

  // The three duas' Copy/Share are always shown and come before the tips
  it('opens a tip on press and closes it on a second press', () => {
    render(<RamadanScreen />);
    expect(screen.getAllByText('Copy')).toHaveLength(3);
    fireEvent.press(screen.getByText('Pure Intentions'));
    expect(screen.getAllByText('Copy')).toHaveLength(4);
    expect(screen.getByTestId('icon-chevron-up')).toBeTruthy();
    fireEvent.press(screen.getByText('Pure Intentions'));
    expect(screen.getAllByText('Copy')).toHaveLength(3);
  });

  it('calls Clipboard.setStringAsync when copy is pressed', async () => {
    const Clipboard = require('expo-clipboard');
    render(<RamadanScreen />);
    fireEvent.press(screen.getByText('Pure Intentions'));
    await act(async () => {
      fireEvent.press(screen.getAllByText('Copy')[3]);
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledTimes(1);
  });

  it('keeps the second dua Copied for its full 2 s when two are copied quickly', async () => {
    render(<RamadanScreen />);
    await act(async () => {
      fireEvent.press(screen.getAllByText('Copy')[0]);
    });
    act(() => jest.advanceTimersByTime(1500));
    // Dua 1 shows Copied, so index 0 is now dua 2
    await act(async () => {
      fireEvent.press(screen.getAllByText('Copy')[0]);
    });
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('Copied')).toBeTruthy();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('shares a tip under the card title, with its title and description', async () => {
    // Past the share lock of the share test before
    jest.useFakeTimers({ now: Date.now() + 2000 });
    const { Share } = require('react-native');
    Share.share = jest.fn(() => Promise.resolve({ action: Share.sharedAction }));
    render(<RamadanScreen />);
    fireEvent.press(screen.getByText('Pure Intentions'));
    await act(async () => {
      fireEvent.press(screen.getAllByText('Share')[3]);
    });
    expect(Share.share).toHaveBeenCalledTimes(1);
    expect(Share.share).toHaveBeenCalledWith(
      {
        title: 'Ramadan tips',
        message: 'Ramadan tips\n\nPure Intentions\n\nFast Ramadan with faith and determination to seek the reward of Allah Almighty, with the aim of forgiveness of past sins.',
      },
      { dialogTitle: 'Ramadan tips', subject: 'Ramadan tips' }
    );
  });
});
