import OnboardingScreen from '@/app/(onboarding)/onboarding';
import { GLOBAL_TR } from '@/constants/translations/global.tr';
import { ONBOARDING_TR } from '@/constants/translations/onboarding.tr';
import { getUserLocation } from '@/services/locationService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import notifee from 'react-native-notify-kit';

jest.mock('@/store/storage', () => ({
  mmkvStorage: { getItem: jest.fn(() => null), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn(), init: jest.fn() }));
jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: { requestPermission: jest.fn() },
  AuthorizationStatus: { AUTHORIZED: 1, DENIED: 0 },
  AndroidNotificationSetting: { ENABLED: 1 },
}));
jest.mock('@/services/locationService', () => ({ getUserLocation: jest.fn() }));
jest.mock('@/components/CustomPicker', () => () => null);
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const { labels, buttons } = GLOBAL_TR.en;

describe('OnboardingScreen — offline', () => {
  it('shows the location search text only while the location is searched', async () => {
    useDeviceSettingsStore.setState({
      internetConnection: false, locationServices: true, locationPermission: true, notificationPermission: false,
    } as any);
    let foundLocation = (_: any) => { };
    jest.mocked(getUserLocation).mockReturnValue(new Promise((resolve) => { foundLocation = resolve; }));
    jest.mocked(notifee.requestPermission).mockReturnValue(new Promise(() => { })); // Android's dialog stays open

    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText(ONBOARDING_TR.en.next));
    fireEvent.press(screen.getByText(buttons.continue));
    expect(screen.getByText(labels.locatingOffline)).toBeTruthy();

    await act(async () => foundLocation({ location: {}, fullAddress: null, timeZone: null }));
    fireEvent.press(screen.getByText(labels.notifications));
    expect(screen.getByText(labels.loading)).toBeTruthy();
    expect(screen.queryByText(labels.locatingOffline)).toBeNull();
  });
});
