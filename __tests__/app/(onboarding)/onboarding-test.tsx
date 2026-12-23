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
    fireEvent.press(screen.getByText(buttons.continue));
    fireEvent.press(screen.getByText(labels.notifications));
    expect(screen.getByText(labels.loading)).toBeTruthy();
    expect(screen.queryByText(labels.locatingOffline)).toBeNull();
  });
});

describe('OnboardingScreen — location not allowed or off', () => {
  it.each([
    ['not allowed', { locationServices: true, locationPermission: false }, labels.locationDeniedMessage],
    ['off', { locationServices: false, locationPermission: true }, ONBOARDING_TR.en.locationOff],
  ])('stays on the location step with its line and Skip when location is %s', async (_, settings, line) => {
    useDeviceSettingsStore.setState({
      internetConnection: true, notificationPermission: false, ...settings, syncDeviceSettings: jest.fn(),
    } as any);
    jest.mocked(getUserLocation).mockResolvedValue(null);

    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText(ONBOARDING_TR.en.next));
    await act(async () => fireEvent.press(screen.getByText(ONBOARDING_TR.en.allowLocation)));
    expect(screen.getByText(labels.locationAccessTitle)).toBeTruthy();
    expect(screen.queryByText(labels.locationError)).toBeNull();
    expect(screen.getByText(line)).toBeTruthy();

    fireEvent.press(screen.getByText(ONBOARDING_TR.en.skip));
    expect(screen.getByText(labels.notifReminderTitle)).toBeTruthy();
  });
});

describe('OnboardingScreen — position not found', () => {
  it('stays on the location step with the error, Retry and Skip when location is on and allowed', async () => {
    useDeviceSettingsStore.setState({
      internetConnection: true, locationServices: true, locationPermission: true, notificationPermission: false,
      syncDeviceSettings: jest.fn(),
    } as any);
    jest.mocked(getUserLocation).mockResolvedValue(null);

    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText(ONBOARDING_TR.en.next));
    await act(async () => fireEvent.press(screen.getByText(buttons.continue)));
    expect(screen.getByText(labels.locationError)).toBeTruthy();
    expect(screen.getByText(buttons.retry)).toBeTruthy();
    expect(screen.queryByText(labels.notifReminderTitle)).toBeNull();

    fireEvent.press(screen.getByText(ONBOARDING_TR.en.skip));
    expect(screen.getByText(labels.notifReminderTitle)).toBeTruthy();
  });
});

describe('OnboardingScreen — location found', () => {
  it('stays on the location step until Continue is pressed', async () => {
    useDeviceSettingsStore.setState({
      internetConnection: true, locationServices: false, locationPermission: false, notificationPermission: false,
    } as any);
    jest.mocked(getUserLocation).mockResolvedValue({ location: {}, fullAddress: null, timeZone: null } as any);

    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText(ONBOARDING_TR.en.next));
    await act(async () => fireEvent.press(screen.getByText(ONBOARDING_TR.en.allowLocation)));
    expect(screen.getByText(labels.locationSetDone)).toBeTruthy();
    expect(screen.queryByText(ONBOARDING_TR.en.skip)).toBeNull();
    expect(screen.queryByText(labels.notifReminderTitle)).toBeNull();

    fireEvent.press(screen.getByText(buttons.continue));
    expect(screen.getByText(labels.notifReminderTitle)).toBeTruthy();
  });
});
