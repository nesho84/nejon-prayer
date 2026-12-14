import OnboardingScreen from '@/app/(onboarding)/onboarding';
import { GLOBAL_TR } from '@/constants/translations/global.tr';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useThemeStore } from '@/store/themeStore';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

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
jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    requestPermission: jest.fn(() =>
      Promise.resolve({ authorizationStatus: 1 })
    ),
  },
  AuthorizationStatus: { AUTHORIZED: 1, DENIED: 0 },
}));
jest.mock('@/services/locationService', () => ({
  getUserLocation: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('@/components/CustomPicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  return () => React.createElement(View, { testID: 'language-picker' });
});
jest.mock('@react-native-vector-icons/ionicons/static', () => {
  const React = require('react');
  return {
    Ionicons: ({ name }: { name: string }) =>
      React.createElement('View', { testID: `icon-${name}` }),
  };
});
jest.mock('@react-native-vector-icons/material-design-icons/static', () => {
  const React = require('react');
  return {
    MaterialDesignIcons: ({ name }: { name: string }) =>
      React.createElement('View', { testID: `mci-${name}` }),
  };
});

const mockTheme = {
  bg: '#fff', text: '#111', text2: '#555', textMuted: '#999',
  primary: '#007AFF', danger: '#FF3B30', divider: '#eee', white: '#fff', card: '#f5f5f5',
} as any;

beforeEach(() => {
  useThemeStore.setState({ theme: mockTheme, resolvedTheme: 'light' as any });
  useLanguageStore.setState({ language: 'en' as any, tr: GLOBAL_TR.en });
  useOnboardingStore.setState({ onboardingComplete: false } as any);
  useDeviceSettingsStore.setState({ locationServices: false, locationPermission: false });
  jest.clearAllMocks();
});

describe('OnboardingScreen', () => {
  it('renders step 1 with language picker and Next button', () => {
    render(<OnboardingScreen />);
    expect(screen.getByText('Choose Your Language')).toBeTruthy();
    expect(screen.getByTestId('language-picker')).toBeTruthy();
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('shows the chosen language on every step', async () => {
    useLanguageStore.getState().setLanguage('sq');
    render(<OnboardingScreen />);
    expect(screen.getByText('Zgjidh gjuhën')).toBeTruthy();
    fireEvent.press(screen.getByText('Vazhdo'));
    await waitFor(() => {
      expect(screen.getByText('Aktivizo qasjen e lokacionit')).toBeTruthy();
    });
  });

  it('advances to step 2 when Next is pressed', async () => {
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText('Next'));
    await waitFor(() => {
      expect(screen.getByText('Enable Location Access')).toBeTruthy();
      expect(screen.getByText('Allow Location')).toBeTruthy();
    });
  });

  it.each([
    ['location on and the app allowed', true, true, true, 'Continue'],
    ['location on but the app not allowed yet', true, false, false, 'Allow Location'],
    ['location off but the app allowed', false, true, false, 'Allow Location'],
    ['location off and the app not allowed', false, false, false, 'Allow Location'],
  ])('step 2 with %s', async (_case, locationServices, locationPermission, showsBadge, button) => {
    useDeviceSettingsStore.setState({ locationServices, locationPermission });
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText('Next'));
    await waitFor(() => screen.getByText('Enable Location Access'));
    expect(screen.queryByText('Location on') !== null).toBe(showsBadge);
    expect(screen.getByText(button)).toBeTruthy();
  });

  it('advances to step 3 when Allow Location is pressed', async () => {
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText('Next'));
    await waitFor(() => screen.getByText('Allow Location'));
    fireEvent.press(screen.getByText('Allow Location'));
    await waitFor(() => {
      expect(screen.getByText('Never miss a reminder')).toBeTruthy();
      expect(screen.getByText('Notifications')).toBeTruthy();
      expect(screen.getByText('Finish')).toBeTruthy();
    });
  });

  it('calls setOnboarding(true) when Finish is pressed on step 3', async () => {
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText('Next'));
    await waitFor(() => screen.getByText('Allow Location'));
    fireEvent.press(screen.getByText('Allow Location'));
    await waitFor(() => screen.getByText('Finish'));
    fireEvent.press(screen.getByText('Finish'));
    await waitFor(() => {
      expect(useOnboardingStore.getState().onboardingComplete).toBe(true);
    });
  });

  it('calls notifee.requestPermission when the Notifications row is pressed', async () => {
    const notifee = require('react-native-notify-kit').default;
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText('Next'));
    await waitFor(() => screen.getByText('Allow Location'));
    fireEvent.press(screen.getByText('Allow Location'));
    await waitFor(() => screen.getByText('Notifications'));
    fireEvent.press(screen.getByText('Notifications'));
    await waitFor(() => {
      expect(notifee.requestPermission).toHaveBeenCalledTimes(1);
    });
  });
});
