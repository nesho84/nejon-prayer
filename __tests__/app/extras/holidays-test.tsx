import HolidaysScreen from '@/app/extras/holidays';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useThemeStore } from '@/store/themeStore';
import { YearlyHolidays } from '@/types/holiday.types';
import { render, screen } from '@testing-library/react-native';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
// holidaysStore → deviceSettingsStore → react-native-notify-kit (native, unavailable in jest).
jest.mock('@/store/deviceSettingsStore', () => ({
  useDeviceSettingsStore: Object.assign(
    jest.fn((selector: any) => selector({ internetConnection: false })),
    { getState: jest.fn() }
  ),
}));
// system.ts (shareText) imports react-native-notify-kit directly, which is native/unavailable in jest.
jest.mock('react-native-notify-kit', () => ({ __esModule: true, default: {} }));
// HolidaysCard → notificationsStore → notificationsService → sound + Quran player (native, unavailable in jest)
jest.mock('react-native-sound', () => ({ __esModule: true, default: function () { } }));
jest.mock('@/services/quranAudioService', () => ({ pausePlayback: jest.fn() }));
jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  init: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => {
    const React = require('react');
    const { View } = require('react-native');
    return React.createElement(View, null, children);
  },
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
// Gesture.Pan() is built at render time — a chainable no-op is enough, the
// swipe itself can only be exercised on a device.
jest.mock('react-native-gesture-handler', () => {
  const chain: any = new Proxy({}, { get: () => () => chain });
  return {
    Gesture: { Pan: () => chain },
    GestureDetector: ({ children }: any) => children,
  };
});
jest.mock('expo-router', () => ({
  router: { navigate: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-navigation-bar', () => ({ NavigationBar: { setStyle: jest.fn() } }));
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { MaterialDesignIcons: ({ name }: any) => React.createElement(View, { testID: `mci-${name}` }) };
});
jest.mock('@react-native-vector-icons/feather/static', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { Feather: ({ name }: any) => React.createElement(View, { testID: `feather-${name}` }) };
});
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { Ionicons: ({ name }: any) => React.createElement(View, { testID: `icon-${name}` }) };
});
// Render header, items and footer
jest.mock('@shopify/flash-list', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    FlashList: React.forwardRef(
      ({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent }: any, _ref: any) =>
        React.createElement(
          View,
          null,
          ListHeaderComponent ? React.createElement(View, null, ListHeaderComponent) : null,
          data?.map((item: any, i: number) => React.createElement(View, { key: i }, renderItem({ item }))),
          !data?.length && ListEmptyComponent ? React.createElement(View, null, ListEmptyComponent) : null,
          ListFooterComponent ? React.createElement(View, null, ListFooterComponent) : null,
        )
    ),
  };
});

const mockTheme = {
  bg: '#fff', text: '#111', textMuted: '#888', placeholder: '#999',
  card: '#f5f5f5', gray: '#888', borderCard: '#eee', divider2: '#ddd',
  success: '#34c759', islamicGreen: '#0a0', gold: '#fc0', accent: '#07f',
  info: '#09f', violet: '#84f', secondary: '#666', pink: '#f6a',
} as any;

function setHolidays(yearlyHolidays: YearlyHolidays | null) {
  useHolidaysStore.setState({ yearlyHolidays });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-06-16T12:00:00Z')); // "today" → past/future deterministic
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ language: 'en' as any });
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('HolidaysScreen', () => {

  it('shows both dates of a holiday that falls twice in one year', () => {
    jest.setSystemTime(new Date('2030-01-01T12:00:00Z'));
    setHolidays({ ramadan_start: ['2030-01-05', '2030-12-26'] });
    render(<HolidaysScreen />);
    expect(screen.getByText('05.01.2030')).toBeTruthy();
    expect(screen.getByText('26.12.2030')).toBeTruthy();
  });
});
