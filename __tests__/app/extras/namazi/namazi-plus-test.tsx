import NamaziPlusScreen from '@/app/extras/namazi/namazi-plus';
import { NAMAZI_PLUS_TR } from '@/constants/translations/namazi-plus.tr';
import { useLanguageStore } from '@/store/languageStore';
import { useThemeStore } from '@/store/themeStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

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
jest.mock('expo-navigation-bar', () => ({ NavigationBar: { setStyle: jest.fn() } }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@react-native-vector-icons/feather/static', () => {
  const React = require('react');
  return { Feather: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return { Ionicons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return { MaterialDesignIcons: ({ name }: { name: string }) => React.createElement('View', { testID: `icon-${name}` }) };
});
const mockTheme = {
  bg: '#fff', text: '#111', text2: '#555', textMuted: '#888', textSecondary: '#666',
  placeholder: '#999', card: '#f5f5f5', islamicGreen: '#1a8a00', accent2: '#FF6B00',
  statusbar: '#fff', divider2: '#ddd', border: '#ccc', overlayLight: 'rgba(0,0,0,0.05)',
} as any;

const mockTr = {
  buttons: { copy: 'Copy', copied: 'Copied', share: 'Share', shared: 'Shared' },
} as any;

beforeEach(() => {
  jest.useFakeTimers();
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ tr: mockTr, language: 'en' as any });
});

describe('NamaziPlusScreen', () => {
  const namaziPlusTr = NAMAZI_PLUS_TR.en;
  const prayerNames = Object.values(namaziPlusTr.prayers).map((p) => p.name);

  it('renders the header title and subtitle', () => {
    render(<NamaziPlusScreen />);
    expect(screen.getByText(namaziPlusTr.headerTitle)).toBeTruthy();
    expect(screen.getByText(namaziPlusTr.headerSubtitle)).toBeTruthy();
  });

  it('renders a row for every voluntary prayer', () => {
    render(<NamaziPlusScreen />);
    prayerNames.forEach((name) => expect(screen.getByText(name)).toBeTruthy());
  });

  it('expands a prayer to reveal its details on press', () => {
    render(<NamaziPlusScreen />);
    // All rows collapsed initially → no up-chevron yet
    expect(screen.queryByTestId('icon-chevron-up')).toBeNull();
    fireEvent.press(screen.getByText(prayerNames[0]));
    // The pressed prayer is now expanded → exactly one up-chevron
    expect(screen.getByTestId('icon-chevron-up')).toBeTruthy();
  });

  const first = Object.values(namaziPlusTr.prayers)[0];
  // Each filled field as "Label:" + value, blank line between
  const firstBody = [
    [namaziPlusTr.fieldDesc, first.description],
    [namaziPlusTr.fieldTime, first.time],
    [namaziPlusTr.fieldRakats, first.rakats],
    [namaziPlusTr.fieldMethod, first.method],
    [namaziPlusTr.fieldForm, first.form],
    [namaziPlusTr.fieldStatus, first.status],
    [namaziPlusTr.fieldNotes, first.notes],
  ].filter(([, value]) => value).map(([label, value]) => `${label}:\n${value}`).join('\n\n');

  it('copies the open prayer with its fields', async () => {
    const Clipboard = require('expo-clipboard');
    render(<NamaziPlusScreen />);
    expect(screen.queryByText('Copy')).toBeNull();
    fireEvent.press(screen.getByText(first.name));
    await act(async () => {
      fireEvent.press(screen.getByText('Copy'));
    });
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(`${first.name}\n\n${firstBody}`);
    expect(screen.getByText('Copied')).toBeTruthy();
  });

  it('keeps the second prayer Copied for its full 2 s when two are copied quickly', async () => {
    render(<NamaziPlusScreen />);
    fireEvent.press(screen.getByText(prayerNames[0]));
    await act(async () => {
      fireEvent.press(screen.getByText('Copy'));
    });
    act(() => jest.advanceTimersByTime(1500));
    fireEvent.press(screen.getByText(prayerNames[1]));
    await act(async () => {
      fireEvent.press(screen.getByText('Copy'));
    });
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('Copied')).toBeTruthy();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('shares the open prayer with its fields', async () => {
    const { Share } = require('react-native');
    Share.share = jest.fn(() => Promise.resolve({ action: Share.sharedAction }));
    render(<NamaziPlusScreen />);
    fireEvent.press(screen.getByText(first.name));
    await act(async () => {
      fireEvent.press(screen.getByText('Share'));
    });
    expect(Share.share).toHaveBeenCalledWith(
      { title: first.name, message: `${first.name}\n\n${firstBody}` },
      { dialogTitle: first.name, subject: first.name }
    );
  });
});
