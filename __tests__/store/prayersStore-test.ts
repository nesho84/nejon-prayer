import { getUserLocation, differsFromSavedLocation } from '@/services/locationService';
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
  PRAYER_RULES_VERSION: 2,
  getYearlyPrayerTimes: jest.fn(),
  getCountryForTimeZone: jest.fn((timeZone?: string) => (timeZone === 'Europe/Vienna' ? 'AT' : '')),
}));

jest.mock('@/services/locationService', () => ({
  getUserLocation: jest.fn(),
  differsFromSavedLocation: jest.fn(() => false),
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

// Kept before any test replaces it with a mock through setState
const realLoadPrayerTimes = usePrayersStore.getState().loadPrayerTimes;
const realReloadPrayerTimes = usePrayersStore.getState().reloadPrayerTimes;

const TR_MOCK = { labels: {} };

beforeEach(() => {
  jest.clearAllMocks();
  usePrayersStore.setState({
    prayerTimes: null, prayerTimesDate: null, prayersError: null,
    prayersOutdated: false, showOutdatedWarning: false, lastFetchedDate: null, lastFetchedAt: null, isLoading: false,
    isReady: false, yearlyPrayerTimes: null, fetchedYear: null, fetchedCountry: null,
    // Saved times belong to the place most tests use, calculated with the current rules
    fetchedLocation: { latitude: 48.2, longitude: 16.3 }, fetchedRulesVersion: 2,
  });
  mockLanguageGetState.mockReturnValue({ tr: TR_MOCK, language: 'en' });
});

describe('prayersStore — loadPrayerTimes', () => {
  it('sets prayersError when location is null', async () => {
    mockLocationGetState.mockReturnValue({ location: null, timeZone: null });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().prayerTimes).toBeNull();
    expect(usePrayersStore.getState().prayersError).toBe('locationSet');
  });

  it('loads from cached yearly data when year matches', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT' });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
  });

  it('marks saved times stale for Settings when the last fetch is over 30 days old', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', lastFetchedAt: Date.now() - 31 * 24 * 60 * 60 * 1000 });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().showOutdatedWarning).toBe(true);
    // Home's flag stays untouched
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
  });

  it('keeps saved times fresh when the last fetch is recent', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', lastFetchedAt: Date.now() });
    await usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().showOutdatedWarning).toBe(false);
  });

  it('marks saved times stale when no fetch time is saved yet', async () => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', lastFetchedAt: null });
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
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { offline: true, countryCode: 'AT' }, refreshAddress });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT' });

    await usePrayersStore.getState().loadPrayerTimes();

    // Served from cache — no API call, but the address is still refreshed
    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(refreshAddress).toHaveBeenCalledTimes(1);
  });

  it('skips the address refresh on the cache path when offline', async () => {
    const refreshAddress = jest.fn();
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT' });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(refreshAddress).not.toHaveBeenCalled();
  });

  it('refreshes the address before a fetch', async () => {
    const refreshAddress = jest.fn();
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { offline: true, countryCode: 'AT' }, refreshAddress });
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
    expect(usePrayersStore.getState().prayersError).toBe('prayersDownloadOffline');
  });

  it('saves the key of a translated text, not the raw error, when something unexpected breaks', async () => {
    mockLocationGetState.mockReturnValue({
      location: { latitude: 48.2, longitude: 16.3 },
      timeZone: { offline: true },
      refreshAddress: jest.fn().mockRejectedValue(new Error('raw English message')),
    });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(usePrayersStore.getState().prayersError).toBe('prayersLoadError');
    expect(Sentry.captureException).toHaveBeenCalled();
    expect(usePrayersStore.getState().isLoading).toBe(false);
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
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockRejectedValue(new Error(message));
    await usePrayersStore.getState().loadPrayerTimes();
    expect((Sentry.captureException as jest.Mock).mock.calls.length > 0).toBe(reported);
  });
});

describe('prayersStore — calculation method follows the country', () => {
  const LOCATION = { latitude: 48.2, longitude: 16.3 };

  it('looks up the country of a position found offline before downloading', async () => {
    // GPS found the position without internet: no country yet, refreshAddress finds it
    const state: any = { location: LOCATION, timeZone: { offline: true, countryCode: '' } };
    state.refreshAddress = jest.fn(async () => {
      state.timeZone = { offline: false, countryCode: 'AT' };
    });
    mockLocationGetState.mockImplementation(() => state);
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledWith(LOCATION, YEAR, 'AT');
    expect(usePrayersStore.getState().fetchedCountry).toBe('AT');
  });

  // Seen on the phone: offline update, then online with the lookup failing → general method, Akshami 7 min early
  it('keeps the saved country when the country of a position found offline cannot be looked up', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { offline: true, countryCode: '' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT' });

    await usePrayersStore.getState().loadPrayerTimes();
    expect(mockGetYearly).not.toHaveBeenCalled();

    await usePrayersStore.getState().loadPrayerTimes(true);
    expect(mockGetYearly).toHaveBeenCalledWith(LOCATION, YEAR, 'AT');
    expect(usePrayersStore.getState().fetchedCountry).toBe('AT');
  });

  // Seen on the emulator: a fresh install whose lookup ran out downloaded the general method (Maghrib 16:01, not 16:07)
  it('takes the country from the time zone when the lookup fails on a fresh install', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { offline: true, countryCode: '', timezone: 'Europe/Vienna' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledWith(LOCATION, YEAR, 'AT');
  });

  it('prefers the time zone to the saved country after a move', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { offline: true, countryCode: '', timezone: 'Europe/Vienna' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'GB' });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledWith(LOCATION, YEAR, 'AT');
  });

  it('downloads again when the saved year was downloaded before the country was known', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: '' });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledWith(LOCATION, YEAR, 'AT');
    expect(usePrayersStore.getState().fetchedCountry).toBe('AT');
  });

  it('downloads once for a year saved before the country was stored (repairs wrong times)', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: undefined as any });

    await usePrayersStore.getState().loadPrayerTimes();
    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledTimes(1);
  });

  it('is already loading while it looks up the address (keeps Retry locked)', async () => {
    let loadingDuringLookup = false;
    const refreshAddress = jest.fn(async () => {
      loadingDuringLookup = usePrayersStore.getState().isLoading;
    });
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { offline: true, countryCode: '' }, refreshAddress });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);

    await usePrayersStore.getState().loadPrayerTimes();

    expect(loadingDuringLookup).toBe(true);
    expect(usePrayersStore.getState().isLoading).toBe(false);
  });

  it('still shows the saved times offline for a year saved before the country was stored', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: undefined as any });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
  });

  it('keeps the saved year while the country is still unknown (no download loop)', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { offline: true, countryCode: '' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: '' });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
  });

  // Seen on the emulator: Update Location offline Vienna → Graz, back online Home kept Vienna's times
  it('downloads again when the saved year belongs to another place in the same country', async () => {
    const GRAZ = { latitude: 47.07, longitude: 15.44 };
    mockLocationGetState.mockReturnValue({ location: GRAZ, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', fetchedLocation: LOCATION });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledWith(GRAZ, YEAR, 'AT');
    expect(usePrayersStore.getState().fetchedLocation).toEqual(GRAZ);
  });

  it('shows the outdated warning offline when the saved year belongs to another place', async () => {
    const GRAZ = { latitude: 47.07, longitude: 15.44 };
    mockLocationGetState.mockReturnValue({ location: GRAZ, timeZone: { offline: true, countryCode: '' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', fetchedLocation: LOCATION });

    await usePrayersStore.getState().loadPrayerTimes(true);

    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().prayersOutdated).toBe(true);
  });

  it('downloads once for a year saved before the place was stored', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', fetchedLocation: null });

    await usePrayersStore.getState().loadPrayerTimes();
    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledTimes(1);
  });

  it('shows no warning offline for a year saved before the place was stored', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', fetchedLocation: null });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
  });

  it('downloads once for a year saved with older rules (or before they were stored)', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', fetchedRulesVersion: undefined as any });

    await usePrayersStore.getState().loadPrayerTimes();
    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledTimes(1);
    expect(usePrayersStore.getState().fetchedRulesVersion).toBe(2);
  });

  it('keeps showing a year saved with older rules offline, without a warning', async () => {
    mockLocationGetState.mockReturnValue({ location: LOCATION, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT', fetchedRulesVersion: 1 });

    await usePrayersStore.getState().loadPrayerTimes();

    expect(mockGetYearly).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
    expect(usePrayersStore.getState().prayersError).toBeNull();
  });
});

describe('prayersStore — the outdated warnings while it downloads again', () => {
  const OLD_PLACE = { latitude: 47.07, longitude: 15.44 };

  beforeEach(() => {
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' } });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({
      loadPrayerTimes: realLoadPrayerTimes, yearlyPrayerTimes: YEARLY, prayerTimes: PRAYER_TIMES,
      fetchedYear: YEAR, fetchedCountry: 'AT', fetchedLocation: OLD_PLACE, prayersOutdated: true,
    });
  });

  it('stays outdated until the download worked', async () => {
    let endDownload!: (yearly: YearlyPrayerTimes) => void;
    mockGetYearly.mockReturnValue(new Promise((resolve) => { endDownload = resolve; }));

    const load = usePrayersStore.getState().loadPrayerTimes();
    expect(usePrayersStore.getState().prayersOutdated).toBe(true);

    endDownload(YEARLY);
    await load;
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
  });

  it('stays outdated when the download fails again', async () => {
    const seen: boolean[] = [];
    const unsubscribe = usePrayersStore.subscribe((state) => seen.push(state.prayersOutdated));
    mockGetYearly.mockRejectedValue(new Error('fetch failed: timeout'));

    await usePrayersStore.getState().loadPrayerTimes();
    unsubscribe();

    expect(seen).not.toContain(false);
  });

  it('keeps the older-than-a-month hint when the refresh fails', async () => {
    usePrayersStore.setState({ prayersOutdated: false, showOutdatedWarning: true, fetchedLocation: { latitude: 48.2, longitude: 16.3 } });
    mockGetYearly.mockRejectedValue(new Error('fetch failed: timeout'));

    await usePrayersStore.getState().loadPrayerTimes(true);

    expect(usePrayersStore.getState().showOutdatedWarning).toBe(true);
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
  });
});

describe('prayersStore — a location update during a download', () => {
  const OLD_PLACE = { latitude: 48.2, longitude: 16.3 };
  const NEW_PLACE = { latitude: 41.0, longitude: 28.9 };
  const OLD_YEAR = { [TODAY]: { ...PRAYER_TIMES, Maghrib: '16:07' } } as YearlyPrayerTimes;
  const NEW_YEAR = { [TODAY]: { ...PRAYER_TIMES, Maghrib: '16:40' } } as YearlyPrayerTimes;

  // A download that finishes when the test says so
  const pending = () => {
    let finish: (value: YearlyPrayerTimes) => void = () => {};
    let fail: (err: Error) => void = () => {};
    const promise = new Promise<YearlyPrayerTimes>((resolve, reject) => { finish = resolve; fail = reject; });
    return { promise, finish, fail };
  };

  it('drops a slower download for the old location', async () => {
    const state: any = { location: OLD_PLACE, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() };
    mockLocationGetState.mockImplementation(() => state);
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    const old = pending();
    mockGetYearly.mockReturnValueOnce(old.promise).mockResolvedValueOnce(NEW_YEAR);

    const first = usePrayersStore.getState().loadPrayerTimes();
    state.location = NEW_PLACE;
    state.timeZone = { countryCode: 'TR' };
    await usePrayersStore.getState().loadPrayerTimes();
    old.finish(OLD_YEAR);
    await first;

    expect(usePrayersStore.getState().prayerTimes?.Maghrib).toBe('16:40');
    expect(usePrayersStore.getState().fetchedCountry).toBe('TR');
  });

  it('does not put saved times back when the old location\'s download fails late', async () => {
    const state: any = { location: OLD_PLACE, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() };
    mockLocationGetState.mockImplementation(() => state);
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    usePrayersStore.setState({ yearlyPrayerTimes: OLD_YEAR, fetchedYear: YEAR - 1, fetchedCountry: 'AT' });
    const old = pending();
    mockGetYearly.mockReturnValueOnce(old.promise).mockResolvedValueOnce(NEW_YEAR);

    const first = usePrayersStore.getState().loadPrayerTimes();
    state.location = NEW_PLACE;
    state.timeZone = { countryCode: 'TR' };
    await usePrayersStore.getState().loadPrayerTimes();
    old.fail(new Error('fetch failed: timeout'));
    await first;

    expect(usePrayersStore.getState().prayerTimes?.Maghrib).toBe('16:40');
  });

  it('keeps the spinner while the newer load still downloads', async () => {
    const state: any = { location: OLD_PLACE, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() };
    mockLocationGetState.mockImplementation(() => state);
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    const old = pending();
    const newer = pending();
    mockGetYearly.mockReturnValueOnce(old.promise).mockReturnValueOnce(newer.promise);

    const first = usePrayersStore.getState().loadPrayerTimes();
    state.location = NEW_PLACE;
    state.timeZone = { countryCode: 'TR' };
    const second = usePrayersStore.getState().loadPrayerTimes();
    old.finish(OLD_YEAR);
    await first;
    expect(usePrayersStore.getState().isLoading).toBe(true);

    newer.finish(NEW_YEAR);
    await second;
    expect(usePrayersStore.getState().isLoading).toBe(false);
  });

  it('keeps a slower download for the same location (the internet dropped meanwhile)', async () => {
    mockLocationGetState.mockReturnValue({ location: OLD_PLACE, timeZone: { countryCode: 'AT' }, refreshAddress: jest.fn() });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    const slow = pending();
    mockGetYearly.mockReturnValueOnce(slow.promise);

    const first = usePrayersStore.getState().loadPrayerTimes();
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    await usePrayersStore.getState().loadPrayerTimes();
    slow.finish(OLD_YEAR);
    await first;

    expect(usePrayersStore.getState().prayerTimes?.Maghrib).toBe('16:07');
    expect(usePrayersStore.getState().fetchedYear).toBe(YEAR);
  });
});

describe('prayersStore — reloadPrayerTimes and the "you have moved" warning', () => {
  const NEW_LOCATION = { location: { latitude: 42, longitude: 21.4 }, fullAddress: 'Skopje', timeZone: { countryCode: 'MK' } };
  let setLocation: jest.Mock;
  let resetLocationCheck: jest.Mock;

  beforeEach(() => {
    setLocation = jest.fn();
    resetLocationCheck = jest.fn();
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, setLocation, resetLocationCheck });
    usePrayersStore.setState({ loadPrayerTimes: jest.fn() });
  });

  it('clears the warning once the new location is saved', async () => {
    (getUserLocation as jest.Mock).mockResolvedValue(NEW_LOCATION);
    (differsFromSavedLocation as jest.Mock).mockReturnValueOnce(true);

    await usePrayersStore.getState().reloadPrayerTimes();

    expect(setLocation).toHaveBeenCalledWith(NEW_LOCATION.location, 'Skopje', NEW_LOCATION.timeZone);
    expect(resetLocationCheck).toHaveBeenCalledTimes(1);
  });

  it('clears the warning when the phone is still at the saved place', async () => {
    (getUserLocation as jest.Mock).mockResolvedValue(NEW_LOCATION);

    await usePrayersStore.getState().reloadPrayerTimes();

    expect(setLocation).not.toHaveBeenCalled();
    expect(resetLocationCheck).toHaveBeenCalledTimes(1);
  });

  it('downloads again although this year is saved', async () => {
    (getUserLocation as jest.Mock).mockResolvedValue(NEW_LOCATION);
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, setLocation, resetLocationCheck });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    mockGetYearly.mockResolvedValue(YEARLY);
    usePrayersStore.setState({ loadPrayerTimes: realLoadPrayerTimes, yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT' });

    await usePrayersStore.getState().reloadPrayerTimes();

    expect(mockGetYearly).toHaveBeenCalledTimes(1);
  });

  it('keeps this year\'s saved times current when the download fails offline', async () => {
    (getUserLocation as jest.Mock).mockResolvedValue(NEW_LOCATION);
    mockLocationGetState.mockReturnValue({ location: { latitude: 48.2, longitude: 16.3 }, timeZone: { countryCode: 'AT' }, setLocation, resetLocationCheck });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    usePrayersStore.setState({ loadPrayerTimes: realLoadPrayerTimes, yearlyPrayerTimes: YEARLY, fetchedYear: YEAR, fetchedCountry: 'AT' });

    await usePrayersStore.getState().reloadPrayerTimes();

    expect(usePrayersStore.getState().prayerTimes).toEqual(PRAYER_TIMES);
    expect(usePrayersStore.getState().prayersOutdated).toBe(false);
    expect(usePrayersStore.getState().fetchedYear).toBe(YEAR);
  });

  it('keeps the warning when the location cannot be read', async () => {
    (getUserLocation as jest.Mock).mockResolvedValue(null);

    await usePrayersStore.getState().reloadPrayerTimes();

    expect(resetLocationCheck).not.toHaveBeenCalled();
  });
});

describe('prayersStore — retryPrayerTimes', () => {
  it('keeps the spinner when the internet changes while it searches for the first place', async () => {
    usePrayersStore.setState({ loadPrayerTimes: realLoadPrayerTimes, reloadPrayerTimes: realReloadPrayerTimes });
    mockLocationGetState.mockReturnValue({ location: null });
    mockDeviceGetState.mockReturnValue({ internetConnection: true });
    let endSearch!: (place: null) => void;
    (getUserLocation as jest.Mock).mockReturnValue(new Promise((resolve) => { endSearch = resolve; }));

    const retry = usePrayersStore.getState().retryPrayerTimes();
    await usePrayersStore.getState().loadPrayerTimes(); // what Home does when the internet comes or goes
    expect(usePrayersStore.getState().isLoading).toBe(true);

    endSearch(null);
    await retry;
    expect(usePrayersStore.getState().isLoading).toBe(false);
  });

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
    mockDeviceGetState.mockReturnValue({ internetConnection: true });

    await usePrayersStore.getState().retryPrayerTimes();

    expect(reloadPrayerTimes).toHaveBeenCalledTimes(1);
    expect(loadPrayerTimes).not.toHaveBeenCalled();
  });

  it('offline with no location: no GPS search, keeps the no-place text', async () => {
    const loadPrayerTimes = jest.fn();
    const reloadPrayerTimes = jest.fn();
    usePrayersStore.setState({ loadPrayerTimes, reloadPrayerTimes });
    mockLocationGetState.mockReturnValue({ location: null });
    mockDeviceGetState.mockReturnValue({ internetConnection: false });

    await usePrayersStore.getState().retryPrayerTimes();

    expect(reloadPrayerTimes).not.toHaveBeenCalled();
    expect(usePrayersStore.getState().prayersError).toBe('locationSet');
  });
});
