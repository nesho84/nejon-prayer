import SupporterBanner from '@/components/SupporterBanner';
import { useAdsStore } from '@/store/adsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useSupporterStore } from '@/store/supporterStore';
import { useThemeStore } from '@/store/themeStore';
import { act, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@/services/billingService', () => ({}));
jest.mock('@/services/adsService', () => ({}));
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});

const mockTheme = { bg: '#fff', border: '#ddd', text: '#111', text2: '#222', textSecondary: '#555', pink: '#f0a' } as any;

beforeEach(() => {
  jest.clearAllMocks();
  (Platform as { OS: string }).OS = 'android';
  useThemeStore.setState({ theme: mockTheme });
  useLanguageStore.setState({ language: 'en' as any });
  useAdsStore.setState({ bannerDismissed: false });
  useSupporterStore.setState({ isSupporter: false, bannerVisible: false });
});

describe('SupporterBanner', () => {

  it('goes away once the user becomes a supporter', () => {
    render(<SupporterBanner variant="banner" />);
    act(() => useSupporterStore.getState().showBanner());
    act(() => useSupporterStore.setState({ isSupporter: true }));
    expect(screen.queryByText('Support the app')).toBeNull();
  });

  it('stays closed when it mounts again — onboarding and Fast Refresh remount it', () => {
    useAdsStore.setState({ bannerDismissed: true });
    const { unmount } = render(<SupporterBanner variant="banner" />);
    unmount();
    render(<SupporterBanner variant="banner" />);
    expect(screen.queryByText('Support the app')).toBeNull();
  });

  it('never shows on iOS for now', () => {
    (Platform as { OS: string }).OS = 'ios';
    render(<SupporterBanner variant="banner" />);
    act(() => useSupporterStore.getState().showBanner());
    expect(screen.queryByText('Support the app')).toBeNull();
  });

  describe('card', () => {
  });
});
