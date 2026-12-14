import PrayersList from '@/components/PrayersList';
import { showStoreReviewModal } from '@/components/StoreReviewModal';
import { canShowStoreReview } from '@/hooks/useAutoModalsSync';
import { useLanguageStore } from '@/store/languageStore';
import { useModalStore } from '@/store/modalStore';
import { usePrayersTrackingStore } from '@/store/prayersTrackingStore';
import { useThemeStore } from '@/store/themeStore';
import { toDateKey } from '@/utils/datetime';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/components/StoreReviewModal', () => ({ showStoreReviewModal: jest.fn() }));
jest.mock('@/hooks/useAutoModalsSync', () => ({ canShowStoreReview: jest.fn(() => true) }));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), captureMessage: jest.fn(), init: jest.fn() }));
jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: { getNotificationSettings: jest.fn() },
  AndroidNotificationSetting: { ENABLED: 1 },
  AuthorizationStatus: { AUTHORIZED: 1 },
}));
jest.mock('react-native-sound', () => ({ __esModule: true, default: function () { } }));
jest.mock('@/services/quranAudioService', () => ({ pausePlayback: jest.fn() }));
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  fetch: jest.fn(() => Promise.resolve({ isConnected: true })),
}));
jest.mock('expo-location', () => ({
  hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)),
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
}));
jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: 'success', Warning: 'warning' }, impactAsync: jest.fn(), ImpactFeedbackStyle: { Medium: 'medium' } }));
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `ion-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `mci-${name}` }) };
});

const mockTheme = {
  text2: '#555', accent: '#007AFF', accent2: '#FF6B00', card: '#fff',
  borderCard: '#ddd', accentLight: '#e0f0ff', surfaceBg: '#f0f0f0',
  textMuted: '#999', accentLight2: '#f0f8ff', divider2: '#eee',
};
const mockTr = {
  prayers: { Imsak: 'Imsak', Fajr: 'Fajr', Sunrise: 'Sunrise', Dhuhr: 'Dhuhr', Asr: 'Asr', Maghrib: 'Maghrib', Isha: 'Isha' },
  labels: { jummah: 'Xhumaja', daysInRow: 'days in a row', daysInRowHadith: 'Consistent deeds', daysInRowHadithSource: '(Bukhari, Muslim)' },
};
const mockPrayerTimes = {
  Imsak: '04:30', Fajr: '04:50', Sunrise: '06:15',
  Dhuhr: '12:00', Asr: '15:30', Maghrib: '19:45', Isha: '21:15',
};

// Real action captured before any test replaces it with a mock — those mocks outlive their tests
const realMarkPrayed = usePrayersTrackingStore.getState().markPrayed;

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme as any });
  useLanguageStore.setState({ tr: mockTr as any, language: 'en' as any });
  usePrayersTrackingStore.setState({ tracking: {}, celebratedDate: null } as any);
});

describe('PrayersList', () => {
  it('renders all prayer rows with times', () => {
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={toDateKey()} currentPrayerName={null} />);
    expect(screen.getByText('Fajr')).toBeTruthy();
    expect(screen.getByText('Dhuhr')).toBeTruthy();
    expect(screen.getByText('Isha')).toBeTruthy();
    expect(screen.getByText('04:50')).toBeTruthy();
    expect(screen.getByText('21:15')).toBeTruthy();
  });

  it('marks a prayer as prayed on press', () => {
    const markPrayed = jest.fn(() => false);
    usePrayersTrackingStore.setState({ tracking: {}, celebratedDate: null, markPrayed } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={toDateKey()} currentPrayerName="Fajr" />);
    fireEvent.press(screen.getByText('Fajr'));
    expect(markPrayed).toHaveBeenCalledWith('Fajr', undefined, 'home');
  });

  it.each([
    ['2026-12-10', 0], // Thursday
    ['2026-12-11', 1], // Friday
    ['2026-12-12', 0], // Saturday
  ])('shows the Friday label only on Friday (%s)', (date, count) => {
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={date} currentPrayerName={null} />);
    expect(screen.queryAllByText('Xhumaja')).toHaveLength(count);
  });
});

describe('PrayersList — past / future / unmark logic', () => {
  // Pin time to noon so Fajr (04:50) is past and Isha (21:15) is future
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-28T12:00:00'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('pressing a past prayer calls markPrayed', () => {
    const markPrayed = jest.fn(() => false);
    usePrayersTrackingStore.setState({ tracking: {}, celebratedDate: null, markPrayed } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={toDateKey()} currentPrayerName={null} />);
    fireEvent.press(screen.getByText('Fajr')); // 04:50 — past at noon
    expect(markPrayed).toHaveBeenCalledWith('Fajr', undefined, 'home');
  });

  it('pressing a future prayer flashes the red lock instead of marking', () => {
    const markPrayed = jest.fn(() => false);
    usePrayersTrackingStore.setState({ tracking: {}, celebratedDate: null, markPrayed } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={toDateKey()} currentPrayerName={null} />);
    fireEvent.press(screen.getByText('Isha')); // 21:15 — future at noon
    expect(markPrayed).not.toHaveBeenCalled();
    expect(screen.getByTestId('mci-lock-outline')).toBeTruthy();
  });

  it('pressing an already-prayed prayer calls unmarkPrayed', () => {
    const unmarkPrayed = jest.fn();
    const today = toDateKey();
    usePrayersTrackingStore.setState({
      tracking: { [today]: { Fajr: { status: 'prayed' } } },
      celebratedDate: null,
      markPrayed: jest.fn(() => false),
      unmarkPrayed,
    } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={today} currentPrayerName={null} />);
    fireEvent.press(screen.getByText('Fajr')); // already prayed → unmark
    expect(unmarkPrayed).toHaveBeenCalledWith('Fajr', undefined, 'home');
  });

  it('pressing an already-prayed future prayer calls unmarkPrayed', () => {
    const unmarkPrayed = jest.fn();
    const today = toDateKey();
    usePrayersTrackingStore.setState({
      tracking: { [today]: { Isha: { status: 'prayed' } } },
      celebratedDate: null,
      markPrayed: jest.fn(() => false),
      unmarkPrayed,
    } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={today} currentPrayerName={null} />);
    fireEvent.press(screen.getByText('Isha')); // 21:15: future at noon, but marked → unmark
    expect(unmarkPrayed).toHaveBeenCalledWith('Isha', undefined, 'home');
  });
});

describe('PrayersList — store review trigger', () => {
  // 21:30 — every main prayer (last: Isha 21:15) is past, so every row is tappable
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-28T21:30:00'));
    (showStoreReviewModal as jest.Mock).mockClear();
    usePrayersTrackingStore.setState({ markPrayed: realMarkPrayed } as any);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Presses `next` with `prayed` already marked today
  const pressWith = async (prayed: string[], next: string) => {
    usePrayersTrackingStore.setState({
      tracking: { [toDateKey()]: Object.fromEntries(prayed.map((p) => [p, { status: 'prayed' }])) },
    } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={toDateKey()} currentPrayerName={null} />);
    fireEvent.press(screen.getByText(next));
    await act(async () => { });
  };

  it('opens the modal on the 3rd prayer of the day', async () => {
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

  it('does not open the modal on the 5th prayer — that one shows the celebration', async () => {
    await pressWith(['Fajr', 'Dhuhr', 'Asr', 'Maghrib'], 'Isha');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('does not open the modal when unmarking a prayer (4 marked → 3 left)', async () => {
    await pressWith(['Fajr', 'Dhuhr', 'Asr', 'Maghrib'], 'Fajr');

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });
});

describe('PrayersList — celebration modal', () => {
  const FULL_DAY = { Fajr: { status: 'prayed' }, Dhuhr: { status: 'prayed' }, Asr: { status: 'prayed' }, Maghrib: { status: 'prayed' }, Isha: { status: 'prayed' } };
  const show = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-05-28T21:30:00'));
    show.mockClear();
    useModalStore.setState({ show } as any);
    usePrayersTrackingStore.setState({ markPrayed: realMarkPrayed } as any);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Completes today with Isha after `fullDaysBefore` complete days, then renders the modal body
  const completeTodayAfter = async (fullDaysBefore: number) => {
    const tracking: Record<string, object> = { [toDateKey()]: { ...FULL_DAY, Isha: { status: null } } };
    for (let i = 1; i <= fullDaysBefore; i++) {
      const day = new Date();
      day.setDate(day.getDate() - i);
      tracking[toDateKey(day)] = FULL_DAY;
    }
    usePrayersTrackingStore.setState({ tracking, celebratedDate: null } as any);
    render(<PrayersList prayerTimes={mockPrayerTimes as any} prayerTimesDate={toDateKey()} currentPrayerName={null} />);
    fireEvent.press(screen.getByText('Isha'));
    await act(async () => { });
    expect(show).toHaveBeenCalledTimes(1);
    render(show.mock.calls[0][0].component);
  };

  it('shows no badge on the first complete day', async () => {
    await completeTodayAfter(0);

    expect(screen.queryByText('days in a row')).toBeNull();
    expect(screen.queryByText('Consistent deeds')).toBeNull();
  });

  it('shows the badge without the hadith on a regular day', async () => {
    await completeTodayAfter(3);

    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('days in a row')).toBeTruthy();
    expect(screen.getByTestId('mci-check')).toBeTruthy();
    expect(screen.queryByText('Consistent deeds')).toBeNull();
  });

  it('shows the badge and the hadith on a milestone day', async () => {
    await completeTodayAfter(6);

    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('Consistent deeds')).toBeTruthy();
    expect(screen.getByText('(Bukhari, Muslim)')).toBeTruthy();
  });

  it('shows the hadith on every full year after the first', async () => {
    await completeTodayAfter(729);

    expect(screen.getByText('730')).toBeTruthy();
    expect(screen.getByText('Consistent deeds')).toBeTruthy();
  });
});
