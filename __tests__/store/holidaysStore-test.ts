import { getYearlyHolidays } from '@/services/holidaysService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useHolidaysStore } from '@/store/holidaysStore';
import * as Sentry from '@sentry/react-native';
import { YearlyHolidays } from '@/types/holiday.types';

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

jest.mock('@/services/holidaysService', () => ({
  ...jest.requireActual('@/services/holidaysService'),
  getYearlyHolidays: jest.fn(),
}));

jest.mock('@/store/deviceSettingsStore', () => ({
  useDeviceSettingsStore: { getState: jest.fn() },
}));

const mockGetYearlyHolidays = getYearlyHolidays as jest.Mock;
const mockDeviceGetState = (useDeviceSettingsStore as any).getState as jest.Mock;

const CURRENT_YEAR = new Date().getFullYear();
const CACHED: YearlyHolidays = { ramadan_start: ['2026-02-18'] };
const FETCHED: YearlyHolidays = { eid_fitr: ['2026-03-20'] };

beforeEach(() => {
  jest.clearAllMocks();
  useHolidaysStore.setState({ yearlyHolidays: null, originalDates: {}, fetchedYear: null, isLoading: false });
  mockDeviceGetState.mockReturnValue({ internetConnection: true });
});

describe('holidaysStore — loadHolidays', () => {
  it('skips fetching when holidays were already fetched this year', async () => {
    useHolidaysStore.setState({ yearlyHolidays: CACHED, fetchedYear: CURRENT_YEAR });
    await useHolidaysStore.getState().loadHolidays();

    expect(mockGetYearlyHolidays).not.toHaveBeenCalled();
    expect(useHolidaysStore.getState().yearlyHolidays).toBe(CACHED);
  });

  it('offline with cached data: uses the cache and does not fetch', async () => {
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    useHolidaysStore.setState({ yearlyHolidays: CACHED, fetchedYear: null });
    await useHolidaysStore.getState().loadHolidays();

    expect(mockGetYearlyHolidays).not.toHaveBeenCalled();
    expect(useHolidaysStore.getState().yearlyHolidays).toBe(CACHED);
  });

  it('offline with no cache: degrades gracefully (no crash, stays null)', async () => {
    mockDeviceGetState.mockReturnValue({ internetConnection: false });
    await expect(useHolidaysStore.getState().loadHolidays()).resolves.toBeUndefined();

    expect(mockGetYearlyHolidays).not.toHaveBeenCalled();
    expect(useHolidaysStore.getState().yearlyHolidays).toBeNull();
  });

  it('online complete fetch: stores holidays and locks fetchedYear to the current year', async () => {
    mockGetYearlyHolidays.mockResolvedValue({ holidays: FETCHED, complete: true });
    await useHolidaysStore.getState().loadHolidays();

    expect(mockGetYearlyHolidays).toHaveBeenCalledTimes(1);
    expect(useHolidaysStore.getState().yearlyHolidays).toBe(FETCHED);
    expect(useHolidaysStore.getState().fetchedYear).toBe(CURRENT_YEAR);
  });

  it('online partial fetch: stores holidays but leaves fetchedYear null to retry next launch', async () => {
    mockGetYearlyHolidays.mockResolvedValue({ holidays: FETCHED, complete: false });
    await useHolidaysStore.getState().loadHolidays();

    expect(useHolidaysStore.getState().yearlyHolidays).toBe(FETCHED);
    expect(useHolidaysStore.getState().fetchedYear).toBeNull();
  });

  it('does not fetch again while a download is running', async () => {
    useHolidaysStore.setState({ isLoading: true });
    await useHolidaysStore.getState().loadHolidays();

    expect(mockGetYearlyHolidays).not.toHaveBeenCalled();
    expect(useHolidaysStore.getState().isLoading).toBe(true);
  });

  it('fetch failure: does not crash, leaves data null and resets isLoading', async () => {
    mockGetYearlyHolidays.mockRejectedValue(new Error('network down'));
    await expect(useHolidaysStore.getState().loadHolidays()).resolves.toBeUndefined();

    expect(useHolidaysStore.getState().yearlyHolidays).toBeNull();
    expect(useHolidaysStore.getState().fetchedYear).toBeNull();
    expect(useHolidaysStore.getState().isLoading).toBe(false);
  });

  it.each([
    ['offline/timeout', 'fetch failed: timeout', false],
    ['the API server down (5xx)', 'HTTP error! status: 504', false],
    ['a bad request (4xx)', 'HTTP error! status: 400', true],
    ['an unexpected error', 'network down', true],
  ])('fetch failure from %s is reported to Sentry only when unexpected', async (_, message, reported) => {
    mockGetYearlyHolidays.mockRejectedValue(new Error(message));
    await useHolidaysStore.getState().loadHolidays();

    expect((Sentry.captureException as jest.Mock).mock.calls.length > 0).toBe(reported);
  });
});

describe("holidaysStore — keeps the user's dates after a download", () => {
  const calendar = (): YearlyHolidays => ({
    ramadan_start: ['2027-02-08', '2028-01-28'],
    laylat_qadr: ['2027-03-06'],
    eid_fitr: ['2027-03-09', '2028-02-26'],
    eid_adha: ['2027-05-16'],
  });

  // Ramadan a day later
  beforeEach(() => {
    useHolidaysStore.setState({ yearlyHolidays: calendar(), fetchedYear: CURRENT_YEAR - 1 });
    const { setHolidayDate } = useHolidaysStore.getState();
    setHolidayDate('ramadan_start', '2027-02-08', '2027-02-09');
    setHolidayDate('eid_fitr', '2027-03-09', '2027-03-10');
    setHolidayDate('laylat_qadr', '2027-03-06', '2027-03-07');
  });

  const MOVED: YearlyHolidays = {
    ramadan_start: ['2027-02-09', '2028-01-28'],
    laylat_qadr: ['2027-03-07'],
    eid_fitr: ['2027-03-10', '2028-02-26'],
    eid_adha: ['2027-05-16'],
  };

  const download = async (holidays: YearlyHolidays, complete: boolean) => {
    mockGetYearlyHolidays.mockResolvedValue({ holidays, complete });
    await useHolidaysStore.getState().loadHolidays();
  };

  it('in a new year', async () => {
    await download(calendar(), true);

    expect(useHolidaysStore.getState().yearlyHolidays).toEqual(MOVED);
    expect(useHolidaysStore.getState().fetchedYear).toBe(CURRENT_YEAR);
  });

  it('also when the next download comes a year later', async () => {
    await download(calendar(), true);
    useHolidaysStore.setState({ fetchedYear: CURRENT_YEAR - 1 });
    await download(calendar(), true);

    expect(useHolidaysStore.getState().yearlyHolidays).toEqual(MOVED);
  });

  it('after an incomplete download', async () => {
    await download({ eid_adha: ['2027-05-16'] }, false);
    expect(useHolidaysStore.getState().yearlyHolidays).toEqual(MOVED);
    expect(useHolidaysStore.getState().fetchedYear).toBe(CURRENT_YEAR - 1);
    expect(useHolidaysStore.getState().isLoading).toBe(false);

    await download(calendar(), true);
    expect(useHolidaysStore.getState().yearlyHolidays).toEqual(MOVED);
  });

  it('with the latest change when a date was changed twice', async () => {
    useHolidaysStore.getState().setHolidayDate('ramadan_start', '2027-02-09', '2027-02-07');
    await download(calendar(), true);

    expect(useHolidaysStore.getState().yearlyHolidays?.ramadan_start).toEqual(['2027-02-07', '2028-01-28']);
  });

  it('after a jump from 2 days later to 1 day earlier', async () => {
    const { setHolidayDate } = useHolidaysStore.getState();
    const move = (start: string[], eid: string[], qadr: string[]) => {
      setHolidayDate('ramadan_start', start[0], start[1]);
      setHolidayDate('eid_fitr', eid[0], eid[1]);
      setHolidayDate('laylat_qadr', qadr[0], qadr[1]);
    };
    move(['2027-02-09', '2027-02-10'], ['2027-03-10', '2027-03-11'], ['2027-03-07', '2027-03-08']);
    move(['2027-02-10', '2027-02-07'], ['2027-03-11', '2027-03-08'], ['2027-03-08', '2027-03-05']);
    await download(calendar(), true);

    expect(useHolidaysStore.getState().yearlyHolidays).toEqual({
      ...calendar(),
      ramadan_start: ['2027-02-07', '2028-01-28'],
      laylat_qadr: ['2027-03-05'],
      eid_fitr: ['2027-03-08', '2028-02-26'],
    });
  });

  it('uses the calendar date again when the change was undone', async () => {
    useHolidaysStore.getState().setHolidayDate('ramadan_start', '2027-02-09', '2027-02-08');
    await download(calendar(), true);

    expect(useHolidaysStore.getState().yearlyHolidays?.ramadan_start).toEqual(['2027-02-08', '2028-01-28']);
  });

  it('uses the new calendar date when the calendar itself changed', async () => {
    await download({ ...calendar(), ramadan_start: ['2027-02-07', '2028-01-28'] }, true);

    expect(useHolidaysStore.getState().yearlyHolidays?.ramadan_start).toEqual(['2027-02-07', '2028-01-28']);
  });
});

describe('holidaysStore — setHolidayDate', () => {
  it('changes one date of one holiday and keeps the others', () => {
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08', '2028-01-28'], eid_fitr: ['2027-03-09'] } });
    useHolidaysStore.getState().setHolidayDate('ramadan_start', '2027-02-08', '2027-02-09');

    expect(useHolidaysStore.getState().yearlyHolidays).toEqual({ ramadan_start: ['2027-02-09', '2028-01-28'], eid_fitr: ['2027-03-09'] });
  });

  it('remembers the calendar date through several changes', () => {
    useHolidaysStore.setState({ yearlyHolidays: { ramadan_start: ['2027-02-08'] } });
    const { setHolidayDate } = useHolidaysStore.getState();
    setHolidayDate('ramadan_start', '2027-02-08', '2027-02-09');
    setHolidayDate('ramadan_start', '2027-02-09', '2027-02-10');

    expect(useHolidaysStore.getState().yearlyHolidays).toEqual({ ramadan_start: ['2027-02-10'] });
    expect(useHolidaysStore.getState().originalDates).toEqual({ ramadan_start: { '2027-02-10': '2027-02-08' } });

    // Back to the calendar date, then past it
    setHolidayDate('ramadan_start', '2027-02-10', '2027-02-08');
    expect(useHolidaysStore.getState().originalDates.ramadan_start?.['2027-02-08']).toBe('2027-02-08');
    setHolidayDate('ramadan_start', '2027-02-08', '2027-02-07');
    expect(useHolidaysStore.getState().originalDates.ramadan_start?.['2027-02-07']).toBe('2027-02-08');
  });
});
