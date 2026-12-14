import AyahsScreen from '@/app/quran/ayahs';
import { showStoreReviewModal } from '@/components/StoreReviewModal';
import { canShowStoreReview } from '@/hooks/useAutoModalsSync';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { APPLE_STORE_URL, GOOGLE_PLAY_URL } from '@/constants/links';
import { useLanguageStore } from '@/store/languageStore';
import { useModalStore } from '@/store/modalStore';
import { useQuranStore } from '@/store/quranStore';
import { useThemeStore } from '@/store/themeStore';
import { shareText } from '@/utils/system';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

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
    chipOnline: 'Online',
    chipOffline: 'Offline',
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

describe('AyahsScreen', () => {
  it('shows loading indicator when ayahs are loading', () => {
    useQuranStore.setState({ isLoadingAyahs: true } as any);
    render(<AyahsScreen />);
    expect(screen.getByTestId('loading-Loading')).toBeTruthy();
  });

  it('keeps the Arabic text and shows a notice when the translation fails', () => {
    useQuranStore.setState({ ayahsError: 'Failed to load ayahs' } as any);
    useDeviceSettingsStore.setState({ internetConnection: false } as any);
    render(<AyahsScreen />);
    expect(screen.getByText('Failed to load ayahs')).toBeTruthy();
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(screen.getByTestId('ayah-1')).toBeTruthy();
    expect(screen.getByTestId('ayah-2')).toBeTruthy();
  });

  it('loads the translation again on Retry', () => {
    useQuranStore.setState({ ayahsError: 'Failed to load ayahs' } as any);
    render(<AyahsScreen />);
    fireEvent.press(screen.getByText('Retry'));
    expect(useQuranStore.getState().fetchAyahs).toHaveBeenCalledWith(2);
  });

  it('shows no notice when the translation loaded', () => {
    render(<AyahsScreen />);
    expect(screen.queryByText('Failed to load ayahs')).toBeNull();
  });

  it('renders ayah rows from the surah', () => {
    render(<AyahsScreen />);
    expect(screen.getByTestId('ayah-1')).toBeTruthy();
    expect(screen.getByTestId('ayah-2')).toBeTruthy();
  });

  it('renders "Next Surah" footer for non-last surahs', () => {
    render(<AyahsScreen />);
    expect(screen.getByText('Next Surah')).toBeTruthy();
  });

  it('asks the store in Arabic too, so an old error is cleared', () => {
    useLanguageStore.setState({ language: 'ar' as any });
    useQuranStore.setState({ isQuranReady: true } as any);
    render(<AyahsScreen />);
    expect(useQuranStore.getState().fetchAyahs).toHaveBeenCalledTimes(1);
  });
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

  it('shows celebration modal with Share and OK buttons on Complete Khatam', () => {
    render(<AyahsScreen />);
    fireEvent.press(screen.getByText('Complete Khatam'));

    expect(useQuranStore.getState().completeKhatam).toHaveBeenCalled();
    const show = useModalStore.getState().show as jest.Mock;
    expect(show).toHaveBeenCalledTimes(1);

    const options = show.mock.calls[0][0];
    expect(options.celebrationAnimation).toBe(true);
    // Tapping outside or Back would leave the user on Surah 114 with "Complete Khatam"
    expect(options.dismissable).toBe(false);
    expect(options.buttons).toHaveLength(2);
    expect(options.buttons[0].action).toBe('ok');
    expect(options.buttons[1].action).toBe('share');
  });

  it('shows the khatam count, Quran totals and the hadith in the modal', () => {
    useQuranStore.setState({ khatamCount: 3 } as any);
    render(<AyahsScreen />);
    fireEvent.press(screen.getByText('Complete Khatam'));

    const show = useModalStore.getState().show as jest.Mock;
    render(show.mock.calls[0][0].component);

    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Khatam')).toBeTruthy();
    expect(screen.getByText('114')).toBeTruthy();
    expect(screen.getByText('Surahs')).toBeTruthy();
    expect(screen.getByText('6236')).toBeTruthy();
    expect(screen.getByText('Ayahs')).toBeTruthy();
    expect(screen.getByText('The best among you')).toBeTruthy();
    expect(screen.getByText('(Bukhari)')).toBeTruthy();
  });

  // Presses Complete Khatam, then Share; returns the shared text
  const shareAfterKhatam = async () => {
    render(<AyahsScreen />);
    fireEvent.press(screen.getByText('Complete Khatam'));
    const show = useModalStore.getState().show as jest.Mock;
    const shareButton = show.mock.calls[0][0].buttons.find((b: any) => b.action === 'share');
    await shareButton.onPress();
    return (shareText as jest.Mock).mock.calls[0];
  };

  it('shares the first khatam without a count, with the hadith and store link, and navigates back', async () => {
    const [title, text] = await shareAfterKhatam();

    const storeUrl = Platform.OS === 'ios' ? APPLE_STORE_URL : GOOGLE_PLAY_URL;
    expect(title).toBe(mockTr.labels.khatamShareTitle);
    expect(text).toBe(`I have completed a Khatam.\n\n“The best among you” (Bukhari)\n\nCompleted using Nejon Prayer:\n${storeUrl}`);
    expect(require('expo-router').router.back).toHaveBeenCalled();
  });

  it('shares the count from the 2nd khatam on', async () => {
    useQuranStore.setState({ khatamCount: 2 } as any);
    const [, text] = await shareAfterKhatam();

    expect(text.startsWith('I have completed the Quran 2 times.\n\n')).toBe(true);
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

  it('opens the modal when reading reaches ayah 20', () => {
    useQuranStore.setState({ lastReadAyahId: 19 } as any);
    render(<AyahsScreen />);

    scrollTo(20);

    expect(showStoreReviewModal).toHaveBeenCalledTimes(1);
  });

  it('does not open the modal at ayah 20 when Store review is not due', () => {
    (canShowStoreReview as jest.Mock).mockReturnValueOnce(false);
    useQuranStore.setState({ lastReadAyahId: 19 } as any);
    render(<AyahsScreen />);

    scrollTo(20);

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

  it('does not open the modal below ayah 20', () => {
    useQuranStore.setState({ lastReadAyahId: 10 } as any);
    render(<AyahsScreen />);

    scrollTo(19);

    expect(showStoreReviewModal).not.toHaveBeenCalled();
  });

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
