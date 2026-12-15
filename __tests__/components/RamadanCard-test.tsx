import RamadanCard from '@/components/RamadanCard';
import { useDebugStore } from '@/debug/debugStore';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useLanguageStore } from '@/store/languageStore';
import { useNotificationsStore } from '@/store/notificationsStore';
import { usePrayersStore } from '@/store/prayersStore';
import { useThemeStore } from '@/store/themeStore';
import { act, render, screen } from '@testing-library/react-native';
import React from 'react';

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
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/feather/static', () => {
  const React = require('react');
  return { Feather: ({ name }: { name: string }) => React.createElement('View', { testID: `feather-${name}` }) };
});

const mockTheme = {
  card: '#fff', text: '#111', text2: '#333', textSecondary: '#555', textMuted: '#777',
  placeholder: '#999', divider2: '#ddd', islamicGreen2: '#0a0',
} as any;

const mockTr = { labels: { days: 'days' }, prayers: { Imsak: 'Imsak' } } as any;

// Ramadan 2027: Feb 8 to Mar 9, Eid on Mar 10 (30 days)
const yearlyHolidays = { ramadan_start: ['2027-02-08'], eid_fitr: ['2027-03-10'] };

function setNotifs(permission: boolean, imsak: { enabled: boolean; offset: number }, maghrib: { enabled: boolean; offset: number }) {
  useDeviceSettingsStore.setState({ notificationPermission: permission } as any);
  useNotificationsStore.setState({ events: { Imsak: imsak }, prayers: { Maghrib: maghrib } } as any);
}

function setPrayerDay(date: string) {
  usePrayersStore.setState({ prayerTimesDate: date, prayerTimes: { Imsak: '05:00', Maghrib: '17:32' } } as any);
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2027, 1, 19, 12, 0, 0)); // Feb 19 2027 12:00
  useThemeStore.setState({ theme: mockTheme });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
  useHolidaysStore.setState({ yearlyHolidays } as any);
  useDebugStore.setState({ forceRamadanDay: 0 });
  setPrayerDay('2027-02-19');
  setNotifs(false, { enabled: false, offset: 0 }, { enabled: false, offset: 0 });
  jest.clearAllMocks();
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe('RamadanCard', () => {

  it('counts down to iftar and updates', () => {
    render(<RamadanCard />);
    expect(screen.getByText('05h 32m')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(5 * 60 * 60 * 1000);
    });
    expect(screen.getByText('00h 32m')).toBeTruthy();
  });

  it('hides the countdown after iftar', () => {
    jest.setSystemTime(new Date(2027, 1, 19, 17, 32, 0));
    render(<RamadanCard />);
    expect(screen.getByText('17:32')).toBeTruthy();
    expect(screen.queryByTestId('icon-timer-outline')).toBeNull();
  });

  it('shows Tomorrow instead of 1 day on the last day', () => {
    setPrayerDay('2027-03-09');
    render(<RamadanCard />);
    expect(screen.getByText('Tomorrow')).toBeTruthy();
    expect(screen.queryByText('1 days')).toBeNull();
  });
});
