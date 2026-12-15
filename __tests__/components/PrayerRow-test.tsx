import PrayerRow from '@/components/PrayerRow';
import { useLanguageStore } from '@/store/languageStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Warning: 'warning' } }));
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `ion-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `mci-${name}` }) };
});

const mockTheme = {
  text: '#222', text2: '#555', accent: '#007AFF', accentLight: '#e0f0ff', card: '#fff',
  borderCard: '#ddd', placeholder: '#999', green: '#0a0', white: '#fff',
  surfaceBg: '#f0f0f0', divider2: '#eee', islamicGreen: '#0b6',
};
const mockTr = {
  prayers: { Fajr: 'Fajr', Dhuhr: 'Dhuhr', Sunrise: 'Sunrise' },
  labels: { jummah: 'Xhumaja' },
};

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme as any });
  useLanguageStore.setState({ tr: mockTr as any });
});

describe('PrayerRow — locked (time not reached)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    (Haptics.notificationAsync as jest.Mock).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('goes back to normal after 1.1 seconds', () => {
    render(<PrayerRow prayerName="Fajr" prayerTime="04:50" isTrackable isPrayed={false} isLocked />);
    fireEvent.press(screen.getByText('Fajr'));

    act(() => { jest.advanceTimersByTime(1050); });
    expect(screen.getByTestId('mci-lock-outline')).toBeTruthy();
    act(() => { jest.advanceTimersByTime(50); });
    expect(screen.queryByTestId('mci-lock-outline')).toBeNull();
  });

  it('a repeat tap restarts the 1.1 seconds', () => {
    render(<PrayerRow prayerName="Fajr" prayerTime="04:50" isTrackable isPrayed={false} isLocked />);
    fireEvent.press(screen.getByText('Fajr'));
    act(() => { jest.advanceTimersByTime(600); });
    fireEvent.press(screen.getByText('Fajr'));
    act(() => { jest.advanceTimersByTime(600); });

    expect(screen.getByTestId('mci-lock-outline')).toBeTruthy();
  });
});
