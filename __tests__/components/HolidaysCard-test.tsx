import HolidaysCard from '@/components/HolidaysCard';
import { useDebugStore } from '@/debug/debugStore';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useModalStore } from '@/store/modalStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import { YearlyHolidays } from '@/types/holiday.types';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

// system.ts (shareText) imports react-native-notify-kit directly, which is native/unavailable in jest.
jest.mock('react-native-notify-kit', () => ({ __esModule: true, default: {} }));
jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
// holidaysStore → deviceSettingsStore → react-native-notify-kit (native, unavailable in jest)
jest.mock('@/store/deviceSettingsStore', () => ({
  useDeviceSettingsStore: { getState: jest.fn(() => ({ internetConnection: true })) },
}));
jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  init: jest.fn(),
}));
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

const mockTheme = {
  card: '#f5f5f5', divider2: '#ddd', textMuted: '#888', placeholder: '#999',
  islamicGreen: '#0a0', pink: '#f6a', accent: '#07a', accentLight: '#cef', text2: '#333',
} as any;

const mockTr = { labels: { days: 'days', a11yInfo: 'Info' }, buttons: { share: 'Share' } } as any;

function setHolidays(yearlyHolidays: YearlyHolidays | null) {
  useHolidaysStore.setState({ yearlyHolidays });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-06-16T12:00:00Z'));
  useThemeStore.setState({ theme: mockTheme });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useDebugStore.setState({ forceHoliday: null });
  usePrayersStore.setState({ prayerTimesDate: null } as any);
  useModalStore.setState({ visible: false, options: null, resolve: null });
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
  useDebugStore.setState({ forceHoliday: null });
});

describe('HolidaysCard', () => {

  describe('debug mode (forced fake holiday)', () => {
  });

  describe('real computation (toggle off)', () => {
    it('renders the nearest in-window holiday with name, date, days and icon', () => {
      // today = 2026-06-16; eid_adha 3 days away, within its 7-day window
      setHolidays({ eid_adha: ['2026-06-19'] });
      render(<HolidaysCard />);
      expect(screen.getByText('Eid al-Adha')).toBeTruthy();
      expect(screen.getByText('3')).toBeTruthy();
      expect(screen.getByText('19.06.2026')).toBeTruthy();
      expect(screen.getByTestId('mci-sheep')).toBeTruthy();
      // countdown replaces the action icons here
      expect(screen.queryByTestId('share-eid_adha')).toBeNull();
    });

    it('renders nothing when no holiday is within its window', () => {
      setHolidays({ eid_adha: ['2026-12-10'] }); // far beyond the 7-day window
      render(<HolidaysCard />);
      expect(screen.toJSON()).toBeNull();
    });

    it('updates when the prayer times move to a new day', () => {
      usePrayersStore.setState({ prayerTimesDate: '2026-06-01' } as any);
      setHolidays({ eid_adha: ['2026-06-19'] });
      render(<HolidaysCard />);
      expect(screen.toJSON()).toBeNull();

      act(() => {
        usePrayersStore.setState({ prayerTimesDate: '2026-06-16' } as any);
      });
      expect(screen.getByText('Eid al-Adha')).toBeTruthy();
    });
  });

  // Used as a list row by extras/holidays.tsx
  describe('given a holiday', () => {

    it('opens one share sheet on a fast double tap', async () => {
      // Past the share lock of the share test before
      jest.useFakeTimers({ now: Date.now() + 2000 });
      const { Share } = require('react-native');
      Share.share = jest.fn(() => Promise.resolve({ action: Share.sharedAction }));
      setHolidays({ eid_adha: ['2026-12-10'] });
      render(<HolidaysCard holiday={{ name: 'eid_fitr', gregorianDate: '2027-03-09' }} />);

      await act(async () => {
        fireEvent.press(screen.getByTestId('share-eid_fitr'));
        fireEvent.press(screen.getByTestId('share-eid_fitr'));
      });
      expect(Share.share).toHaveBeenCalledTimes(1);
    });
  });
});
