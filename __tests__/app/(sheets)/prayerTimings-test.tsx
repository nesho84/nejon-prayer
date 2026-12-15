import PrayerTimingsScreen from '@/app/(sheets)/prayerTimings';
import { showStoreReviewModal } from '@/components/StoreReviewModal';
import { canShowStoreReview } from '@/hooks/useAutoModalsSync';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { getYearlyPrayerTimes } from '@/services/prayersService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { usePrayersTrackingStore } from '@/store/prayersTrackingStore';
import { useThemeStore } from '@/store/themeStore';
import { toDateKey } from '@/utils/datetime';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator } from 'react-native';

jest.mock('@/components/StoreReviewModal', () => ({ showStoreReviewModal: jest.fn() }));
jest.mock('@/hooks/useAutoModalsSync', () => ({ canShowStoreReview: jest.fn(() => true) }));
jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));
jest.mock('react-native-notify-kit', () => ({
  default: { openNotificationSettings: jest.fn() },
  AndroidNotificationSetting: { ENABLED: 1 },
  AuthorizationStatus: { AUTHORIZED: 1, DENIED: 0 },
}));
jest.mock('@/services/locationService', () => ({
  getUserLocation: jest.fn(),
  hasLocationChanged: jest.fn(),
}));
jest.mock('@/services/prayersService', () => ({
  getYearlyPrayerTimes: jest.fn(),
}));
jest.mock('@/components/ModalSheet', () => {
  const React = require('react');
  const { View } = require('react-native');
  return React.forwardRef(({ children, footer }: any, _ref: any) =>
    React.createElement(View, null, children, footer)
  );
});
jest.mock('@/components/PrayerIcon', () => () => null);
jest.mock('@/components/AppLoading', () => {
  const React = require('react');
  const { ActivityIndicator } = require('react-native');
  return ({ text }: any) => React.createElement(ActivityIndicator, { testID: `loading-${text}` });
});
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-community/datetimepicker', () => () => null);
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), ImpactFeedbackStyle: { Medium: 'medium' },
  notificationAsync: jest.fn(), NotificationFeedbackType: { Warning: 'warning' },
}));

const mockTheme = {
  bg: '#fff', bg2: '#f5f5f5', text: '#111', text2: '#555', textMuted: '#888',
  textSecondary: '#666', accent: '#007AFF', card: '#f5f5f5', accent2: '#34C759',
  primary: '#007AFF', divider: '#eee', divider2: '#ddd', border: '#ccc',
  overlay: 'rgba(0,0,0,0.05)', overlayLight: 'rgba(0,0,0,0.02)',
  placeholder: '#aaa', handle: '#ccc',
} as any;

const mockTr = {
  prayers: { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha', Sunrise: 'Sunrise' },
  labels: {
    calendarTitle: 'Prayer Times',
    calendarSubtitle: 'Tap to track your prayers',
    loading: 'Loading...',
    localeDate: 'en-US',
    prayersError: 'Prayer times could not be loaded',
    locationUnknown: 'No location',
  },
  buttons: { cancel: 'Cancel', today: 'Today', retry: 'Retry' },
} as any;

const mockPrayerTimes = {
  Fajr: '05:30', Sunrise: '07:00', Dhuhr: '13:00',
  Asr: '16:45', Maghrib: '19:30', Isha: '21:00',
};

// Every date the tests open: today and the fixed dates of the fake-timer tests
const mockYearlyTimes = () =>
  Object.fromEntries(
    [toDateKey(), '2026-05-27', '2026-05-28'].map((key) => [key, mockPrayerTimes])
  ) as any;

const mockLocation = { lat: 51.5, lng: -0.1, city: 'London' } as any;

// Real actions captured before any test spies on them — those spies outlive their tests
const realMarkPrayed = usePrayersTrackingStore.getState().markPrayed;
const realUnmarkPrayed = usePrayersTrackingStore.getState().unmarkPrayed;
const realRetryPrayerTimes = usePrayersStore.getState().retryPrayerTimes;

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useLocationStore.setState({ location: mockLocation, timeZone: { location: 'London', zoneName: 'Europe/London', offset: '+00:00' } as any });
  usePrayersTrackingStore.setState({ tracking: {} } as any);
  usePrayersStore.setState({ yearlyPrayerTimes: mockYearlyTimes() } as any);
  jest.clearAllMocks();
});

describe('PrayerTimingsScreen', () => {
  it('renders the header title', async () => {
    render(<PrayerTimingsScreen />);
    await waitFor(() => {
      expect(screen.getByText('Prayer Times')).toBeTruthy();
      expect(screen.getByText('Tap to track your prayers')).toBeTruthy();
    });
  });

  it('renders Cancel and Today footer buttons', async () => {
    render(<PrayerTimingsScreen />);
    await waitFor(() => {
      expect(screen.getByText('Cancel')).toBeTruthy();
      expect(screen.getByText('Today')).toBeTruthy();
    });
  });

  it('displays prayer names and times after loading', async () => {
    render(<PrayerTimingsScreen />);
    await waitFor(() => {
      expect(screen.getByText('Fajr')).toBeTruthy();
      expect(screen.getByText('05:30')).toBeTruthy();
      expect(screen.getByText('Dhuhr')).toBeTruthy();
      expect(screen.getByText('13:00')).toBeTruthy();
    });
  });

  it('shows timezone info', async () => {
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('London')).toBeTruthy());
    expect(screen.getByText('Europe/London • +00:00')).toBeTruthy();
  });

  // Yesterday's date key — navigating back one day makes every trackable prayer "past" (no time-of-day flakiness)
  const yesterdayKey = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  it('marking a past-day prayer calls markPrayed (calendar source) and fires a Medium haptic', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(new Date('2026-05-28T12:00:00')); // fixed day, so yesterday is always in the same year
    const markPrayed = jest.spyOn(usePrayersTrackingStore.getState(), 'markPrayed').mockResolvedValue(false as any);

    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Fajr')).toBeTruthy());
    await act(async () => { fireEvent.press(screen.getByTestId('icon-chevron-back')); });
    await waitFor(() => expect(screen.getByText('Fajr')).toBeTruthy());

    await act(async () => { fireEvent.press(screen.getByText('Fajr')); });

    expect(markPrayed).toHaveBeenCalledWith('Fajr', yesterdayKey(), 'calendar');
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    jest.useRealTimers();
  });

  it('tapping an already-prayed past-day prayer calls unmarkPrayed', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(new Date('2026-05-28T12:00:00')); // fixed day, so yesterday is always in the same year
    usePrayersTrackingStore.setState({ tracking: { [yesterdayKey()]: { Fajr: { status: 'prayed' } } } } as any);
    const unmarkPrayed = jest.spyOn(usePrayersTrackingStore.getState(), 'unmarkPrayed').mockImplementation(() => {});

    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Fajr')).toBeTruthy());
    await act(async () => { fireEvent.press(screen.getByTestId('icon-chevron-back')); });
    await waitFor(() => expect(screen.getByText('Fajr')).toBeTruthy());

    await act(async () => { fireEvent.press(screen.getByText('Fajr')); });

    expect(unmarkPrayed).toHaveBeenCalledWith('Fajr', yesterdayKey(), 'calendar');
    jest.useRealTimers();
  });

  it('tapping a future prayer today warns instead of marking', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(new Date('2026-05-28T12:00:00')); // Isha 21:00 is future
    const markPrayed = jest.spyOn(usePrayersTrackingStore.getState(), 'markPrayed').mockResolvedValue(false as any);

    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Isha')).toBeTruthy());
    await act(async () => { fireEvent.press(screen.getByText('Isha')); });

    expect(markPrayed).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('warning');
    jest.useRealTimers();
  });

  it('tapping an already-prayed future prayer today calls unmarkPrayed', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(new Date('2026-05-28T12:00:00')); // Isha 21:00 is future
    const today = '2026-05-28';
    usePrayersTrackingStore.setState({ tracking: { [today]: { Isha: { status: 'prayed' } } } } as any);
    const unmarkPrayed = jest.spyOn(usePrayersTrackingStore.getState(), 'unmarkPrayed').mockImplementation(() => {});

    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Isha')).toBeTruthy());
    await act(async () => { fireEvent.press(screen.getByText('Isha')); });

    expect(unmarkPrayed).toHaveBeenCalledWith('Isha', today, 'calendar');
    jest.useRealTimers();
  });
});

describe('PrayerTimingsScreen — store review trigger', () => {
  const yesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toDateKey(d);
  };

  // Opens on yesterday so every prayer is past and tappable, then presses `next`
  // with `prayed` already marked that day
  const pressWith = async (prayed: string[], next: string) => {
    usePrayersTrackingStore.setState({
      tracking: { [yesterday()]: Object.fromEntries(prayed.map((p) => [p, { status: 'prayed' }])) },
    } as any);
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Fajr')).toBeTruthy());
    await act(async () => { fireEvent.press(screen.getByTestId('icon-chevron-back')); });
    await waitFor(() => expect(screen.getByText('Fajr')).toBeTruthy());

    await act(async () => { fireEvent.press(screen.getByText(next)); });
  };

  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(new Date('2026-05-28T12:00:00')); // fixed day, so yesterday is always in the same year
    (showStoreReviewModal as jest.Mock).mockClear();
    usePrayersTrackingStore.setState({ markPrayed: realMarkPrayed, unmarkPrayed: realUnmarkPrayed } as any);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("opens the modal on a past day's 3rd prayer", async () => {
    await pressWith(['Fajr', 'Dhuhr'], 'Asr');

    expect(showStoreReviewModal).toHaveBeenCalledTimes(1);
  });

  it('does not open the modal on the 3rd prayer when Store review is not due', async () => {
    (canShowStoreReview as jest.Mock).mockReturnValueOnce(false);
    await pressWith(['Fajr', 'Dhuhr'], 'Asr');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('does not open the modal on the 1st prayer', async () => {
    await pressWith([], 'Fajr');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('does not open the modal on the 2nd prayer', async () => {
    await pressWith(['Fajr'], 'Dhuhr');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('does not open the modal on the 4th prayer', async () => {
    await pressWith(['Fajr', 'Dhuhr', 'Asr'], 'Maghrib');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('does not open the modal when unmarking a prayer (4 marked → 3 left)', async () => {
    await pressWith(['Fajr', 'Dhuhr', 'Asr', 'Maghrib'], 'Fajr');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });
});

describe('PrayerTimingsScreen — no prayer times', () => {
  it('shows the real error from the store, "No location", and no timezone line without a location', async () => {
    useLocationStore.setState({ location: null, fullAddress: null, timeZone: null } as any);
    usePrayersStore.setState({ prayersError: 'Please set your location' } as any);
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Please set your location')).toBeTruthy());
    expect(screen.getByText('No location')).toBeTruthy();
    expect(screen.queryByText(/•/)).toBeNull();
  });

  it('falls back to the generic error when the store has none', async () => {
    usePrayersStore.setState({ prayersError: null, yearlyPrayerTimes: null } as any);
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Prayer times could not be loaded')).toBeTruthy());
  });

  it('Retry runs retryPrayerTimes', async () => {
    usePrayersStore.setState({ prayersError: 'No internet', yearlyPrayerTimes: null } as any);
    const retryPrayerTimes = jest.spyOn(usePrayersStore.getState(), 'retryPrayerTimes').mockResolvedValue();
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Retry')).toBeTruthy());

    fireEvent.press(screen.getByText('Retry'));

    await waitFor(() => expect(retryPrayerTimes).toHaveBeenCalledTimes(1));
  });

  it('Retry downloads only once, however often it is tapped', async () => {
    let failDownload = () => {};
    (getYearlyPrayerTimes as jest.Mock).mockReturnValue(new Promise((_, reject) => {
      failDownload = () => reject(new Error('Network request failed'));
    }));
    useDeviceSettingsStore.setState({ internetConnection: true } as any);
    usePrayersStore.setState({ yearlyPrayerTimes: null, retryPrayerTimes: realRetryPrayerTimes } as any);
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Retry')).toBeTruthy());

    fireEvent.press(screen.getByText('Retry'));
    // Locked: the spinner replaces the text, taps on it do nothing
    const spinner = screen.UNSAFE_getByType(ActivityIndicator);
    for (let i = 0; i < 4; i++) fireEvent.press(spinner);
    expect(getYearlyPrayerTimes).toHaveBeenCalledTimes(1);

    // Failed: the button works again
    await act(async () => { failDownload(); });
    fireEvent.press(screen.getByText('Retry'));
    expect(getYearlyPrayerTimes).toHaveBeenCalledTimes(2);
    await act(async () => { failDownload(); });
  });
});

describe('PrayerTimingsScreen — times belong to the selected date', () => {
  const times = {
    '2026-10-23': { ...mockPrayerTimes, Maghrib: '17:58' },
    '2026-10-24': { ...mockPrayerTimes, Maghrib: '17:56' },
    '2026-10-25': { ...mockPrayerTimes, Maghrib: '16:54' },
  } as any;

  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(new Date('2026-10-25T12:00:00'));
    usePrayersStore.setState({ yearlyPrayerTimes: times, prayersError: null } as any);
  });
  afterEach(() => jest.useRealTimers());

  it('shows each date\'s own times right after every tap on the arrows', async () => {
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('16:54')).toBeTruthy());

    for (const [icon, maghrib] of [['back', '17:56'], ['back', '17:58'], ['forward', '17:56'], ['forward', '16:54']]) {
      fireEvent.press(screen.getByTestId(`icon-chevron-${icon}`));
      expect(screen.getByText(maghrib)).toBeTruthy();
    }
  });

  it('does not carry a locked row\'s red lock over to another date', async () => {
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Isha')).toBeTruthy());

    fireEvent.press(screen.getByText('Isha'));
    expect(screen.getByTestId('icon-lock-outline')).toBeTruthy();
    fireEvent.press(screen.getByTestId('icon-chevron-back'));

    expect(screen.queryByTestId('icon-lock-outline')).toBeNull();
  });

  it('shows the date selected during a Retry download, not the one it started on', async () => {
    let finishDownload = () => {};
    usePrayersStore.setState({ yearlyPrayerTimes: null } as any);
    jest.spyOn(usePrayersStore.getState(), 'retryPrayerTimes').mockImplementation(() => new Promise((resolve) => {
      finishDownload = () => {
        usePrayersStore.setState({ yearlyPrayerTimes: times } as any);
        resolve();
      };
    }));
    render(<PrayerTimingsScreen />);
    await waitFor(() => expect(screen.getByText('Retry')).toBeTruthy());

    fireEvent.press(screen.getByText('Retry'));
    fireEvent.press(screen.getByTestId('icon-chevron-back'));
    await act(async () => { jest.advanceTimersByTime(1000); });
    await act(async () => { finishDownload(); });
    await act(async () => { jest.advanceTimersByTime(1000); });

    expect(screen.getByText('17:56')).toBeTruthy();
  });
});
