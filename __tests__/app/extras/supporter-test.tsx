import SupporterScreen from '@/app/extras/supporter';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useSupporterStore } from '@/store/supporterStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@/services/billingService', () => ({}));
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
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});

const mockTheme = {
  bg: '#fff', card: '#eee', text: '#111', text2: '#222', textSecondary: '#555',
  primary: '#00f', secondary: '#0af', success: '#0a0', pink: '#f0a', divider2: '#ccc',
} as any;

const mockLoadProducts = jest.fn();
const mockBuy = jest.fn();
const mockSyncPurchases = jest.fn();

// Play answered with fresh prices — the normal "can buy" state
const READY_STATE = {
  isSupporter: false,
  supporterSince: null,
  unlockPending: false,
  giftPending: false,
  lastGiftAt: null,
  lastKnownPrices: { supporter_unlock: '€5.99', gift_small: '€1.99', gift_medium: '€4.99', gift_large: '€9.99' },
  playStatus: 'ready' as const,
  productsFresh: true,
  purchasingId: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  useThemeStore.setState({ theme: mockTheme });
  useLanguageStore.setState({ language: 'en', tr: { labels: { localeDate: 'en-GB' } } as any });
  useSupporterStore.setState({
    ...READY_STATE,
    loadProducts: mockLoadProducts,
    buy: mockBuy,
    syncPurchases: mockSyncPurchases,
  });
});

describe('SupporterScreen — on open', () => {
  it('fetches fresh product details on every visit', () => {
    render(<SupporterScreen />);
    expect(mockLoadProducts).toHaveBeenCalledTimes(1);
  });
});

describe('SupporterScreen — internet back', () => {
  const setInternet = (internetConnection: boolean) => act(() => useDeviceSettingsStore.setState({ internetConnection }));

  it('asks Play again when it could not be reached', () => {
    useDeviceSettingsStore.setState({ internetConnection: false });
    render(<SupporterScreen />);
    act(() => useSupporterStore.setState({ playStatus: 'unavailable', productsFresh: false }));
    mockLoadProducts.mockClear();

    setInternet(true);
    expect(mockLoadProducts).toHaveBeenCalledTimes(1);
  });

  it('leaves fresh prices alone (a purchase may be open)', () => {
    useDeviceSettingsStore.setState({ internetConnection: true });
    render(<SupporterScreen />);
    mockLoadProducts.mockClear();

    setInternet(false);
    setInternet(true);
    expect(mockLoadProducts).not.toHaveBeenCalled();
  });
});

describe('SupporterScreen — gifts', () => {
  it('buys a gift with its fresh price', () => {
    render(<SupporterScreen />);
    fireEvent.press(screen.getByText('Small'));
    expect(mockBuy).toHaveBeenCalledWith('gift_small');
  });

  it('shows last known prices but does not buy when Play is unreachable', () => {
    useSupporterStore.setState({ playStatus: 'unavailable', productsFresh: false });
    render(<SupporterScreen />);
    expect(screen.getByText('Last known prices — reconnect to give')).toBeTruthy();
    expect(screen.getByText('€4.99')).toBeTruthy();
    fireEvent.press(screen.getByText('Medium'));
    expect(mockBuy).not.toHaveBeenCalled();
  });

  it('does not mention last known prices when none were ever loaded', () => {
    useSupporterStore.setState({ playStatus: 'unavailable', productsFresh: false, lastKnownPrices: {} });
    render(<SupporterScreen />);
    expect(screen.queryByText('Last known prices — reconnect to give')).toBeNull();
  });

  it('blocks gifts while a gift payment is pending', () => {
    useSupporterStore.setState({ giftPending: true });
    render(<SupporterScreen />);
    expect(screen.getByText('Gift payment pending — waiting for Google Play')).toBeTruthy();
    fireEvent.press(screen.getByText('Large'));
    expect(mockBuy).not.toHaveBeenCalled();
  });
});
