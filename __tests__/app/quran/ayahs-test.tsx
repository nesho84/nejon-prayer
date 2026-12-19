import AyahsScreen from '@/app/quran/ayahs';
import { showStoreReviewModal } from '@/components/StoreReviewModal';
import { useLanguageStore } from '@/store/languageStore';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useModalStore } from '@/store/modalStore';
import { useQuranStore } from '@/store/quranStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ActivityIndicator } from 'react-native';

jest.mock('@/components/StoreReviewModal', () => ({ showStoreReviewModal: jest.fn() }));
jest.mock('@/hooks/useAutoModalsSync', () => ({ canShowStoreReview: jest.fn(() => true) }));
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
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-navigation-bar', () => ({
  NavigationBar: { setStyle: jest.fn() },
}));
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), replace: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(() => ({ surahId: '2', surahName: 'Al-Baqarah', readingMode: 'reading' })),
}));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: any) => React.createElement('View', { testID: `icon-${name}` }) };
});
// Latest FlashList props, so a test can drive the scroll callbacks
let mockFlashListProps: any;
jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    FlashList: React.forwardRef((props: any, _ref: any) => {
      mockFlashListProps = props;
      const { data, renderItem, ListFooterComponent } = props;
      return React.createElement(
        View,
        null,
        data?.map((item: any, i: number) => React.createElement(View, { key: i }, renderItem({ item }))),
        ListFooterComponent ? React.createElement(ListFooterComponent) : null,
      );
    }),
  };
});
jest.mock('@/components/QuranAyahRow', () => {
  const React = require('react');
  const { View } = require('react-native');
  return ({ verse }: any) => React.createElement(View, { testID: `ayah-${verse.id}` });
});
jest.mock('@/components/AppLoading', () => {
  const React = require('react');
  const { ActivityIndicator } = require('react-native');
  return ({ text }: any) => React.createElement(ActivityIndicator, { testID: `loading-${text}` });
});
jest.mock('@/utils/system', () => ({
  shareText: jest.fn(() => Promise.resolve(true)),
}));

const mockTheme = {
  bg: '#fff', text: '#111', text2: '#555', textMuted: '#888',
  accent: '#007AFF', gold: '#FFD700', border: '#ccc',
  overlayLight: 'rgba(0,0,0,0.02)', accentLight: '#e0f0ff',
  divider2: '#ddd',
} as any;

const mockTr = {
  labels: {
    loading: 'Loading',
    quranAyahsError: 'Failed to load ayahs',
    nextSurah: 'Next Surah',
    khatamFinish: 'Complete Khatam',
    khatamCompleteTitle: 'Khatam Complete!',
    khatamCompleteMessage: 'Congratulations',
    khatamShareTitle: 'Khatam Complete! 📖',
    khatamShareMessage: 'I have completed a Khatam.',
    khatamShareMessageCount: 'I have completed the Quran {count} times.',
    khatamShareVia: 'Completed using Nejon Prayer:',
    khatamHadith: 'The best among you',
    khatamHadithSource: '(Bukhari)',
    khatam: 'Khatam',
    surahs: 'Surahs',
    ayahs: 'Ayahs',
  },
  buttons: { retry: 'Retry' },
} as any;

const mockSurah = {
  id: 2,
  name: 'البقرة',
  transliteration: 'Al-Baqarah',
  verses: [
    { id: 1, text: 'بِسْمِ اللَّهِ', transliteration: 'Bismillah' },
    { id: 2, text: 'الْحَمْدُ لِلَّهِ', transliteration: 'Alhamdu lillah' },
  ],
};

const mockNextSurah = {
  id: 3,
  name: 'آل عمران',
  transliteration: 'Ali Imran',
  verses: [{ id: 1, text: 'بِسْمِ اللَّهِ', transliteration: 'Bismillah' }],
};

const mockLastSurah = {
  id: 114,
  name: 'الناس',
  transliteration: 'An-Nas',
  verses: [{ id: 1, text: 'قُلْ أَعُوذُ', transliteration: 'Qul a\'udhu' }],
};

beforeEach(() => {
  jest.clearAllMocks();
  const { useLocalSearchParams } = require('expo-router');
  useLocalSearchParams.mockImplementation(() => ({ surahId: '2', surahName: 'Al-Baqarah', readingMode: 'reading' }));
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useModalStore.setState({ show: jest.fn() } as any);
  useQuranStore.setState({
    surahs: [mockSurah, mockNextSurah],
    isLoadingAyahs: false,
    isQuranReady: false,
    ayahsError: null,
    ayahs: null,
    lastReadSurahId: null,
    lastReadAyahId: null,
    lastKhatamSurahId: null,
    lastKhatamAyahId: null,
    arabicFontSize: 24,
    translationFontSize: 16,
    selectedEditions: {},
    favoriteAyahs: [],
    fetchAyahs: jest.fn(),
    setLastRead: jest.fn(),
    setLastKhatam: jest.fn(),
    completeKhatam: jest.fn(),
    toggleAyahFavorite: jest.fn(),
    isAyahFavorite: jest.fn(() => false),
    // Override getSurahById after clearAllMocks so the plain function is never reset
    getSurahById: (id: number) => {
      if (id === 2) return mockSurah;
      if (id === 3) return mockNextSurah;
      if (id === 114) return mockLastSurah;
      return null;
    },
  } as any);
});

describe('AyahsScreen khatam completion', () => {
  beforeEach(() => {
    const { useLocalSearchParams } = require('expo-router');
    useLocalSearchParams.mockImplementation(() => ({ surahId: '114', surahName: 'An-Nas', readingMode: 'khatam' }));
    // completeKhatam is mocked: this stands for the count after it
    useQuranStore.setState({ khatamCount: 1 } as any);
  });

  it('counts the Khatam only once, however often it is tapped', () => {
    render(<AyahsScreen />);
    for (let i = 0; i < 3; i++) fireEvent.press(screen.getByText('Complete Khatam'));

    expect(useQuranStore.getState().completeKhatam).toHaveBeenCalledTimes(1);
    expect(useModalStore.getState().show).toHaveBeenCalledTimes(1);
  });

});

describe('AyahsScreen — store review trigger', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    (showStoreReviewModal as jest.Mock).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // Makes ayah `id` the first visible one, past the 200ms debounce. Touches the list first unless told not to.
  const scrollTo = (id: number, touched = true) => {
    act(() => {
      if (touched) {
        mockFlashListProps.onScrollBeginDrag();
      }
      mockFlashListProps.onViewableItemsChanged({ viewableItems: [{ item: { id } }] });
      jest.advanceTimersByTime(200);
    });
  };

  it('does not open the modal once reading is already past ayah 20', () => {
    useQuranStore.setState({ lastReadAyahId: 30 } as any);
    render(<AyahsScreen />);

    scrollTo(40);

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('uses the khatam position in khatam mode', () => {
    const { useLocalSearchParams } = require('expo-router');
    useLocalSearchParams.mockImplementation(() => ({ surahId: '2', surahName: 'Al-Baqarah', readingMode: 'khatam' }));
    useQuranStore.setState({ lastKhatamAyahId: 19, lastReadAyahId: 30 } as any);
    render(<AyahsScreen />);

    scrollTo(20);

    expect(showStoreReviewModal).toHaveBeenCalledTimes(1);
  });

  it('does nothing before the user touches the list', () => {
    useQuranStore.setState({ lastReadAyahId: 19 } as any);
    render(<AyahsScreen />);

    scrollTo(20, false);

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });
});

describe('AyahsScreen — translation Retry', () => {
  it('keeps the page and downloads only once, however often Retry is tapped', async () => {
    let finishDownload = () => {};
    // Like the store: loading starts and the old error is cleared, then the download fails again
    const fetchAyahs = jest.fn(() => {
      useQuranStore.setState({ isLoadingAyahs: true, ayahsError: null } as any);
      return new Promise<void>((resolve) => {
        finishDownload = () => {
          useQuranStore.setState({ isLoadingAyahs: false, ayahsError: 'offline' } as any);
          resolve();
        };
      });
    });
    useQuranStore.setState({ ayahsError: 'offline', fetchAyahs } as any);
    render(<AyahsScreen />);

    fireEvent.press(screen.getByText('Retry'));
    // Locked: the spinner replaces the text, taps on it do nothing; the page stays
    const spinner = screen.UNSAFE_getByType(ActivityIndicator);
    for (let i = 0; i < 4; i++) fireEvent.press(spinner);
    expect(fetchAyahs).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('loading-Loading')).toBeNull();
    expect(screen.getByTestId('ayah-1')).toBeTruthy();

    // Failed: the button works again
    await act(async () => { finishDownload(); });
    fireEvent.press(screen.getByText('Retry'));
    expect(fetchAyahs).toHaveBeenCalledTimes(2);
    await act(async () => { finishDownload(); });
  });
  it('loads again by itself when the internet comes back while the notice shows', () => {
    const fetchAyahs = jest.fn(() => Promise.resolve());
    useDeviceSettingsStore.setState({ internetConnection: false } as any);
    useQuranStore.setState({ isQuranReady: true, ayahsError: 'offline', fetchAyahs } as any);
    render(<AyahsScreen />);
    expect(fetchAyahs).toHaveBeenCalledTimes(1); // the open

    act(() => { useDeviceSettingsStore.setState({ internetConnection: true } as any); });
    expect(fetchAyahs).toHaveBeenCalledTimes(2);
  });

  it('downloads only once on a fresh open, even with an old error left', () => {
    // Like the store: a fetch clears the old error before it waits
    const fetchAyahs = jest.fn(() => {
      useQuranStore.setState({ ayahsError: null } as any);
      return Promise.resolve();
    });
    useDeviceSettingsStore.setState({ internetConnection: true } as any);
    useQuranStore.setState({ isQuranReady: true, ayahsError: 'offline', fetchAyahs } as any);
    render(<AyahsScreen />);
    expect(fetchAyahs).toHaveBeenCalledTimes(1);
  });
});
