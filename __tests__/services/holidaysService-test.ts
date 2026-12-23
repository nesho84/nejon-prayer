import { getHolidayDate, getNextHoliday, getRamadanLastDays, getRamadanStatus, getYearlyHolidays } from '@/services/holidaysService';
import { HOLIDAY_CONFIG, HolidayName, YearlyHolidays } from '@/types/holiday.types';

// Helper — build a YearlyHolidays map from partial entries
function makeHolidays(entries: Partial<Record<HolidayName, string[]>>): YearlyHolidays {
  return entries;
}

// getHolidayDate — next occurrence on or after `today`
describe('getHolidayDate', () => {
  it('returns the next date on or after today, ignoring past dates', () => {
    const holidays = makeHolidays({ eid_fitr: ['2026-01-01', '2026-03-20', '2027-03-10'] });
    expect(getHolidayDate(holidays, 'eid_fitr', '2026-02-01')).toBe('2026-03-20');
  });

  it('includes a date that equals today (boundary, >=)', () => {
    const holidays = makeHolidays({ eid_fitr: ['2026-03-20'] });
    expect(getHolidayDate(holidays, 'eid_fitr', '2026-03-20')).toBe('2026-03-20');
  });

  it('returns the earliest upcoming when several future dates exist', () => {
    const holidays = makeHolidays({ ramadan_start: ['2027-01-28', '2026-02-08'] });
    expect(getHolidayDate(holidays, 'ramadan_start', '2025-12-01')).toBe('2026-02-08');
  });

  it('returns null when all dates are in the past', () => {
    const holidays = makeHolidays({ eid_adha: ['2025-06-06'] });
    expect(getHolidayDate(holidays, 'eid_adha', '2026-01-01')).toBeNull();
  });

  it('returns null when the holiday has no dates', () => {
    expect(getHolidayDate({}, 'laylat_qadr', '2026-01-01')).toBeNull();
  });
});

// getNextHoliday — nearest holiday within its showFromDays window
// (daysUntil is always >= 1; the holiday's own day is hidden)
describe('getNextHoliday', () => {
  it('returns null when there are no holidays', () => {
    expect(getNextHoliday({}, '2026-03-01')).toBeNull();
  });

  it('returns a holiday inside its window', () => {
    // ramadan_start window = 7 days; date is 5 days away
    const holidays = makeHolidays({ ramadan_start: ['2026-03-06'] });
    expect(getNextHoliday(holidays, '2026-03-01')).toEqual({
      name: 'ramadan_start',
      gregorianDate: '2026-03-06',
      daysUntil: 5,
    });
  });

  it('includes a holiday exactly showFromDays away (boundary)', () => {
    expect(HOLIDAY_CONFIG.ramadan_start.showFromDays).toBe(7); // guard the assumption
    const holidays = makeHolidays({ ramadan_start: ['2026-03-08'] }); // 7 days away
    expect(getNextHoliday(holidays, '2026-03-01')?.daysUntil).toBe(7);
  });

  it('excludes a holiday one day beyond its window', () => {
    const holidays = makeHolidays({ ramadan_start: ['2026-03-09'] }); // 8 days away
    expect(getNextHoliday(holidays, '2026-03-01')).toBeNull();
  });

  it('hides the holiday on the day itself (daysUntil === 0)', () => {
    const holidays = makeHolidays({ eid_fitr: ['2026-03-01'] });
    expect(getNextHoliday(holidays, '2026-03-01')).toBeNull();
  });

  it('ignores holidays already in the past', () => {
    const holidays = makeHolidays({ eid_fitr: ['2026-02-25'] });
    expect(getNextHoliday(holidays, '2026-03-01')).toBeNull();
  });

  it('returns the closest holiday when several are in-window (collision)', () => {
    // laylat_qadr 2 days away (window 3) vs eid_fitr 5 days away (window 7)
    const holidays = makeHolidays({
      laylat_qadr: ['2026-03-03'],
      eid_fitr: ['2026-03-06'],
    });
    const result = getNextHoliday(holidays, '2026-03-01');
    expect(result?.name).toBe('laylat_qadr');
    expect(result?.daysUntil).toBe(2);
  });

  it("respects each holiday's own (narrower) window", () => {
    // laylat_qadr window = 3; date 5 days away → excluded, even though a 7-day window would include it
    expect(HOLIDAY_CONFIG.laylat_qadr.showFromDays).toBe(3);
    const holidays = makeHolidays({ laylat_qadr: ['2026-03-06'] });
    expect(getNextHoliday(holidays, '2026-03-01')).toBeNull();
  });

  it('skips Eid al-Fitr during Ramadan (the Ramadan card counts down to it)', () => {
    // Ramadan Feb 18 – Mar 19, Eid 3 days away
    const holidays = makeHolidays({ ramadan_start: ['2026-02-18'], laylat_qadr: ['2026-03-16'], eid_fitr: ['2026-03-20'] });
    expect(getNextHoliday(holidays, '2026-03-17')).toBeNull();
  });

  it('still shows Laylat al-Qadr during Ramadan', () => {
    const holidays = makeHolidays({ ramadan_start: ['2026-02-18'], laylat_qadr: ['2026-03-16'], eid_fitr: ['2026-03-20'] });
    expect(getNextHoliday(holidays, '2026-03-14')?.name).toBe('laylat_qadr');
  });

  it('crosses the Gregorian year boundary', () => {
    // today late Dec; ramadan 4 days away in early Jan of the next year (window 7)
    const holidays = makeHolidays({ ramadan_start: ['2027-01-03'] });
    const result = getNextHoliday(holidays, '2026-12-30');
    expect(result?.name).toBe('ramadan_start');
    expect(result?.daysUntil).toBe(4);
  });
});

// getRamadanStatus — countdown before Ramadan, day count during it
describe('getRamadanStatus', () => {
  const holidays = makeHolidays({
    ramadan_start: ['2027-02-08', '2028-01-28'],
    eid_fitr: ['2027-03-09', '2028-02-26'],
  });

  it('counts down to the next Ramadan', () => {
    expect(getRamadanStatus(holidays, '2026-12-04')).toEqual({ phase: 'before', startDate: '2027-02-08', eidDate: '2027-03-09', length: 29, daysUntil: 66 });
  });

  it('shows day 1 on the first day of Ramadan', () => {
    expect(getRamadanStatus(holidays, '2027-02-08')).toEqual({ phase: 'during', startDate: '2027-02-08', eidDate: '2027-03-09', length: 29, day: 1 });
  });

  it('shows the current day during Ramadan', () => {
    expect(getRamadanStatus(holidays, '2027-02-19')).toMatchObject({ phase: 'during', day: 12, length: 29 });
  });

  it('counts down to next year from Eid day', () => {
    expect(getRamadanStatus(holidays, '2027-03-09')).toMatchObject({ phase: 'before', startDate: '2028-01-28' });
  });

  it('returns null without a future Ramadan date', () => {
    expect(getRamadanStatus(makeHolidays({ ramadan_start: ['2026-02-18'] }), '2026-12-04')).toBeNull();
  });
});

// getRamadanLastDays — the last 10 nights, then the last 3 days
describe('getRamadanLastDays', () => {
  it('returns null before the last 10 nights', () => {
    expect(getRamadanLastDays(20, 30)).toBeNull();
  });

  it('returns 10 from day 21 of a 30-day month', () => {
    expect(getRamadanLastDays(21, 30)).toBe(10);
    expect(getRamadanLastDays(27, 30)).toBe(10);
  });

  it('returns 3 for the final 3 days', () => {
    expect(getRamadanLastDays(28, 30)).toBe(3);
    expect(getRamadanLastDays(30, 30)).toBe(3);
  });

  it('starts a day earlier in a 29-day month', () => {
    expect(getRamadanLastDays(20, 29)).toBe(10);
    expect(getRamadanLastDays(27, 29)).toBe(3);
  });
});

// Helpers — fetch responses + Aladhan "holiday day" factory
// NOTE: Gregorian dates below are synthetic fixtures chosen to exercise the year-filter
// and cross-fetch merge — not real astronomical dates.
function jsonResponse(data: unknown) {
  return Promise.resolve({ ok: true, json: async () => data });
}

function holidayDay(hijriMonth: number, hijriDay: number, gregorianDate: string) {
  return {
    hijri: { day: String(hijriDay), month: { number: hijriMonth }, holidays: ['holiday'] },
    gregorian: { date: gregorianDate }, // "DD-MM-YYYY"
  };
}

// Hijri 1446 (prev): one too-old date (dropped), one from last year (kept) + one that lands early in 2026 (kept)
const PREV = [
  holidayDay(1, 10, '16-07-2024'),  // ashura    → 2024  OUT (too old)
  holidayDay(12, 10, '08-06-2025'), // eid_adha  → 2025  IN (last year)
  holidayDay(1, 1, '02-01-2026'),   // hijri_new_year → 2026  IN (prev-year boundary catch)
];
// Hijri 1447 (this): the bulk + one non-matching day (ignored)
const THIS = [
  holidayDay(9, 1, '18-02-2026'),   // ramadan_start → 2026  IN
  holidayDay(10, 1, '20-03-2026'),  // eid_fitr      → 2026  IN
  holidayDay(12, 10, '28-05-2026'), // eid_adha      → 2026  IN
  holidayDay(5, 3, '01-01-2026'),   // no holiday at month 5 day 3 → IGNORED
];
// Hijri 1448 (next): a merge case + one too-far date (dropped)
const NEXT = [
  holidayDay(9, 1, '08-02-2027'),   // ramadan_start → 2027  IN (merges with THIS)
  holidayDay(12, 10, '16-05-2028'), // eid_adha      → 2028  OUT (too far)
];

// Hijri 1449 (after next): ends in 2027
const AFTER_NEXT = [
  holidayDay(1, 1, '06-06-2027'),   // hijri_new_year → 2027  IN
];

type YearOpts = { prev?: 'reject'; cur?: 'reject'; next?: 'reject'; afterNext?: 'reject' };

function mockFetchRouting(opts: YearOpts = {}) {
  (globalThis.fetch as jest.Mock).mockImplementation((url: string) => {
    if (url.includes('/gToH/')) return jsonResponse({ data: { hijri: { year: '1447' } } });
    if (url.includes('/islamicHolidaysByHijriYear/1446'))
      return opts.prev === 'reject' ? Promise.reject(new Error('prev fail')) : jsonResponse({ data: PREV });
    if (url.includes('/islamicHolidaysByHijriYear/1447'))
      return opts.cur === 'reject' ? Promise.reject(new Error('this fail')) : jsonResponse({ data: THIS });
    if (url.includes('/islamicHolidaysByHijriYear/1448'))
      return opts.next === 'reject' ? Promise.reject(new Error('next fail')) : jsonResponse({ data: NEXT });
    if (url.includes('/islamicHolidaysByHijriYear/1449'))
      return opts.afterNext === 'reject' ? Promise.reject(new Error('after next fail')) : jsonResponse({ data: AFTER_NEXT });
    return Promise.reject(new Error('unexpected url: ' + url));
  });
}

// getYearlyHolidays — fetch, normalize, filter to last + current + next Gregorian year
describe('getYearlyHolidays', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-16T12:00:00Z')); // currentGregorianYear = 2026
    globalThis.fetch = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('filters prev/this/next Hijri years to the last+current+next Gregorian year, merging dates', async () => {
    mockFetchRouting();
    const { holidays, complete } = await getYearlyHolidays();

    expect(complete).toBe(true);
    // early in the current Gregorian year (previous Hijri year) + late in the next one (after next)
    expect(holidays.hijri_new_year).toEqual(['2026-01-02', '2027-06-06']);
    // same holiday from this + next Hijri year merges into one chronological list
    expect(holidays.ramadan_start).toEqual(['2026-02-18', '2027-02-08']);
    expect(holidays.eid_fitr).toEqual(['2026-03-20']);
    // last year's eid_adha stays; 2028 (too far) is dropped
    expect(holidays.eid_adha).toEqual(['2025-06-08', '2026-05-28']);
    // 2024 (too old) is dropped
    expect(holidays.ashura).toBeUndefined();
  });

  it('keeps a Ramadan that runs past New Year', async () => {
    jest.setSystemTime(new Date('2031-01-10T12:00:00Z'));
    (globalThis.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('/gToH/')) return jsonResponse({ data: { hijri: { year: '1452' } } });
      if (url.includes('/1452')) return jsonResponse({ data: [holidayDay(9, 1, '26-12-2030'), holidayDay(10, 1, '24-01-2031')] });
      return jsonResponse({ data: [] });
    });

    const { holidays } = await getYearlyHolidays();
    expect(getRamadanStatus(holidays, '2031-01-10')).toMatchObject({ phase: 'during', day: 16, length: 29 });
  });

  // Real dates: start of Rajab → Regaib
  it.each([
    ['10-12-2026', '2026-12-10'], // Thursday: same day
    ['29-11-2027', '2027-12-02'], // Monday
    ['18-11-2028', '2028-11-23'], // Saturday
    ['17-10-2031', '2031-10-16'], // Friday: the evening before
  ])('puts Regaib on the Thursday before the first Friday of Rajab (%s)', async (rajabStart, regaib) => {
    jest.setSystemTime(new Date(`${regaib}T12:00:00`));
    (globalThis.fetch as jest.Mock).mockImplementation((url: string) =>
      url.includes('/gToH/') ? jsonResponse({ data: { hijri: { year: '1447' } } }) : jsonResponse({ data: [holidayDay(7, 1, rajabStart)] })
    );

    const { holidays } = await getYearlyHolidays();
    expect(holidays.regaib).toEqual([regaib]);
  });

  it('keeps successful years when one Hijri-year fetch fails (allSettled)', async () => {
    mockFetchRouting({ next: 'reject' });
    const { holidays, complete } = await getYearlyHolidays();

    expect(complete).toBe(false);
    // next-year Ramadan (2027) is lost, but this-year (2026) survives
    expect(holidays.ramadan_start).toEqual(['2026-02-18']);
    expect(holidays.eid_fitr).toEqual(['2026-03-20']);
    // prev-year data still merged in
    expect(holidays.hijri_new_year).toEqual(['2026-01-02', '2027-06-06']);
  });

  // The real error lets the store skip Sentry for a dropped connection
  it('throws the real error when every Hijri-year fetch fails', async () => {
    mockFetchRouting({ prev: 'reject', cur: 'reject', next: 'reject', afterNext: 'reject' });
    await expect(getYearlyHolidays()).rejects.toThrow('prev fail');
  });

  it('dedupes the same holiday date returned by overlapping Hijri-year fetches', async () => {
    // ramadan_start on 2026-02-18 is returned by BOTH the current and next Hijri-year fetches
    (globalThis.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('/gToH/')) return jsonResponse({ data: { hijri: { year: '1447' } } });
      if (url.includes('/islamicHolidaysByHijriYear/1446')) return jsonResponse({ data: [] });
      if (url.includes('/islamicHolidaysByHijriYear/1447')) return jsonResponse({ data: [holidayDay(9, 1, '18-02-2026')] });
      if (url.includes('/islamicHolidaysByHijriYear/1448')) return jsonResponse({ data: [holidayDay(9, 1, '18-02-2026')] });
      return Promise.reject(new Error('unexpected url: ' + url));
    });

    const { holidays } = await getYearlyHolidays();
    expect(holidays.ramadan_start).toEqual(['2026-02-18']); // kept once, not duplicated
  });

  it('throws when the gToH lookup returns a non-OK response', async () => {
    (globalThis.fetch as jest.Mock).mockImplementation((url: string) =>
      url.includes('/gToH/') ? Promise.resolve({ ok: false, status: 500 }) : jsonResponse({ data: [] })
    );
    await expect(getYearlyHolidays()).rejects.toThrow('HTTP error! status: 500');
  });
});
