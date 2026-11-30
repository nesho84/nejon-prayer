import { getYearlyPrayerTimes } from '@/services/prayersService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { usePrayersStore } from '@/store/prayersStore';
import * as Sentry from '@sentry/react-native';
import { PrayerTimes, YearlyPrayerTimes } from '@/types/prayer.types';
import { toDateKey } from '@/utils/datetime';

jest.mock('@/store/storage', () => ({
  mmkvStorage: {
    getItem: jest.fn(() => null),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  init: jest.fn(),
}));

jest.mock('@/services/prayersService', () => ({
  getYearlyPrayerTimes: jest.fn(),
}));

jest.mock('@/services/locationService', () => ({
  getUserLocation: jest.fn(),
  hasLocationChanged: jest.fn(() => false),
}));

jest.mock('@/store/locationStore', () => ({
  useLocationStore: { getState: jest.fn() },
}));

jest.mock('@/store/deviceSettingsStore', () => ({
  useDeviceSettingsStore: { getState: jest.fn() },
}));

jest.mock('@/store/languageStore', () => ({
  useLanguageStore: { getState: jest.fn() },
}));

const mockGetYearly = getYearlyPrayerTimes as jest.Mock;
const mockLocationGetState = (useLocationStore as any).getState as jest.Mock;
const mockDeviceGetState = (useDeviceSettingsStore as any).getState as jest.Mock;
const mockLanguageGetState = (useLanguageStore as any).getState as jest.Mock;

const TODAY = toDateKey();
const YEAR = new Date().getFullYear();

const PRAYER_TIMES: PrayerTimes = {
  Imsak: '04:30', Fajr: '04:50', Sunrise: '06:20',
  Dhuhr: '12:30', Asr: '15:45', Maghrib: '18:20', Isha: '19:45',
};

const YEARLY: YearlyPrayerTimes = { [TODAY]: PRAYER_TIMES };

const TR_MOCK = { labels: { locationSet: 'Set location', noInternet: 'No internet', prayersError: 'Error', locationError: 'Location error' } };

beforeEach(() => {
  jest.clearAllMocks();
  usePrayersStore.setState({
    prayerTimes: null, prayerTimesDate: null, prayersError: null,
    prayersOutdated: false, showOutdatedWarning: false, lastFetchedDate: null, lastFetchedAt: null, isLoading: false,
    isReady: false, yearlyPrayerTimes: null, fetchedYear: null,
  });
  mockLanguageGetState.mockReturnValue({ tr: TR_MOCK, language: 'en' });
});

describe('prayersStore — loadPrayerTimes', () => {
  it('sets prayersError when location is null', async () => {
    mockLocationGetState.mockReturnValue({ location: null, timeZone: null });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().prayerTimes).toBeNull();
    expect(usePrayersStore.getState().prayersError).toBe('Set location');
  });

  it('loads from cached yearly data when year matches', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
  });

  it('marks saved times stale for Settings when the last fetch is over 30 days old', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, lastFetchedAt: Date.now() - 31 * 24 * 60 * 60 * 1000 });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().showOutdatedWarning).toBe(true);
    // Home's flag stays untouched
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
  });

  it('keeps saved times fresh when the last fetch is recent', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, lastFetchedAt: Date.now() });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().showOutdatedWarning).toBe(false);
  });

  it('marks saved times stale when no fetch time is saved yet', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, lastFetchedAt: null });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().showOutdatedWarning).toBe(true);
  });

  it('saves the fetch time and clears stale after an API fetch', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ showOutdatedWarning: true });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().lastFetchedAt).toEqual(expect.any(Number));
    expect(usePrayersStore.getState().showOutdatedWarning).toBe(false);
  });

  it('fetches yearly data from API when online and no cache', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    await usePrayersStore.getState().loadPrayerTimes();
    expect(mockGetYearly).toHaveBeenCalledTimes(1);
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().fetchedYear).toBe(YEAR);
  });

  it('refreshes the address on the cache path when online', async () => {
    const refreshAddress = jest.fn();
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR });

    await usePrayersStore.getState().loadPrayerTimes();

    // Served from cache — no API call, but the address is still refreshed
    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(refreshAddress).toHaveBeenCalledTimes(1);
  });

  it('skips the address refresh on the cache path when offline', async () => {
    const refreshAddress = jest.fn();
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(refreshAddress).not.toHaveBeenCalled();
  });

  it('refreshes the address after a successful fetch', async () => {
    const refreshAddress = jest.fn();
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);

    await usePrayersStore.getState().loadPrayerTimes();

    expect(refreshAddress).toHaveBeenCalledTimes(1);
  });

  it('falls back to the same day of last year\'s data when offline', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' } });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    // Real shape: last year's data is keyed by last year's dates, so today's key isn't in it
    const now = new Date();
    const lastYearKey = toDateKey(new Date(YEAR - 1, now.getMonth(), now.getDate()));
    usePrayersStore.setState({ yearlyPrayerTimes: { [lastYearKey]: PRAYER_TIMES }, fetchedYear: YEAR - 1 });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().prayerTimesDate).toBe(TODAY);
    expect(usePrayersStore.getState().prayersOutdated).toBe(true);
  });

  it('sets prayersError when offline and no cached data', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' } });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().prayerTimes).toBeNull();
    expect(usePrayersStore.getState().prayersError).toBe('No internet');
  });

  it('sets isLoading to false after completion', async () => {
    mockLocationGetState.mockReturnValue({ location: null, timeZone: null });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().isLoading).toBe(false);
  });

  it.each([
    ['offline/timeout', 'fetch failed: timeout', false],
    ['the API server down (5xx)', 'HTTP error! status: 504', false],
    ['a bad request (4xx)', 'HTTP error! status: 400', true],
    ['an unexpected error', 'Unexpected token <', true],
  ])('fetch failure from %s is reported to Sentry only when unexpected', async (_, message, reported) => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' } });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockRejectedValue(new Error(message));
    await usePrayersStore.getState().loadPrayerTimes();
    expect((Sentry.captureException as jest.Mock).mock.calls.length > 0).toBe(reported);
  });
});

describe('prayersStore — getPrayerTimesForDate', () => {
  it('returns prayer times for a stored date key', async () => {
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY });
    const result = await usePrayersStore.getState().getPrayerTimesForDate(TODAY);
    expect(result).toEqual(PRAYER_TIMES);
  });

  it('returns null when date key is not in yearly data', async () => {
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY });
    const result = await usePrayersStore.getState().getPrayerTimesForDate('1900-01-01');
    expect(result).toBeNull();
  });

  it('returns null when yearlyPrayerTimes is null', async () => {
    usePrayersStore.setState({ yearlyPrayerTimes: null });
    const result = await usePrayersStore.getState().getPrayerTimesForDate(TODAY);
    expect(result).toBeNull();
  });
});
describe('prayersStore — retryPrayerTimes', () => {
  it('loads (storage → API) without asking for GPS when a location is set', async () => {
    const loadPrayerTimes = jest.fn();
    const reloadPrayerTimes = jest.fn();
    usePrayersStore.setState({ loadPrayerTimes, reloadPrayerTimes });
    mockLocationGetState.mockReturnValue({ location: { latitude: 1, longitude: 2 } });

    await usePrayersStore.getState().retryPrayerTimes();

    expect(loadPrayerTimes).toHaveBeenCalledTimes(1);
    expect(reloadPrayerTimes).not.toHaveBeenCalled();
  });

  it('asks for the location first (reload) when none is set', async () => {
    const loadPrayerTimes = jest.fn();
    const reloadPrayerTimes = jest.fn();
    usePrayersStore.setState({ loadPrayerTimes, reloadPrayerTimes });
    mockLocationGetState.mockReturnValue({ location: null });

    await usePrayersStore.getState().retryPrayerTimes();

    expect(reloadPrayerTimes).toHaveBeenCalledTimes(1);
    expect(loadPrayerTimes).not.toHaveBeenCalled();
  });
});
