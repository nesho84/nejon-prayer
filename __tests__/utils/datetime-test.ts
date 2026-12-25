import { formatDate, formatDateAndTime, formatDateKeyLong, formatHoursMinutes, getMinutesUntil, isTimePast, keyToDate, parseTime, shiftDateKey, toDateKey } from '@/utils/datetime';

describe('toDateKey', () => {
  it('formats a date correctly', () => {
    const date = new Date(2024, 0, 5); // Jan 5 2024
    expect(toDateKey(date)).toBe('2024-01-05');
  });

  it('pads single digit month and day', () => {
    const date = new Date(2024, 2, 9); // Mar 9 2024
    expect(toDateKey(date)).toBe('2024-03-09');
  });

  it('returns today when no date is passed', () => {
    const today = new Date();
    const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    expect(toDateKey()).toBe(expected);
  });
});

describe('keyToDate', () => {
  it('parses a date key back to a local Date', () => {
    const date = keyToDate('2024-01-05');
    expect(date.getFullYear()).toBe(2024);
    expect(date.getMonth()).toBe(0); // January
    expect(date.getDate()).toBe(5);
  });
});

describe('parseTime', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('puts the time on today by default, with no seconds', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 26, 14, 30, 45));
    expect(parseTime('05:49')).toEqual(new Date(2026, 11, 26, 5, 49, 0, 0));
  });

  it('puts the time on the given day, without changing that day', () => {
    const day = new Date(2027, 0, 1, 23, 10);
    expect(parseTime('17:53', day)).toEqual(new Date(2027, 0, 1, 17, 53, 0, 0));
    expect(day).toEqual(new Date(2027, 0, 1, 23, 10));
  });
});

describe('shiftDateKey', () => {
  it('moves the date both ways, across months and years', () => {
    expect(shiftDateKey('2027-02-27', 3)).toBe('2027-03-02');
    expect(shiftDateKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftDateKey('2027-02-08', 0)).toBe('2027-02-08');
  });
});

describe('formatDateKeyLong', () => {
  it('adds the weekday and capitalizes the words', () => {
    expect(formatDateKeyLong('2027-02-08', 'en-GB')).toBe('Monday, 08 February 2027');
    expect(formatDateKeyLong('2027-02-08', 'sq-AL')).toBe('E Hënë, 08 Shkurt 2027');
    expect(formatDateKeyLong('2027-02-08', 'bs')).toBe('Ponedjeljak, 08. Februar 2027.');
  });

  it('leaves the Macedonian year mark lowercase', () => {
    expect(formatDateKeyLong('2027-02-08', 'mk-MK')).toBe('Понеделник, 08 Февруари 2027 г.');
  });
});

describe('formatDate', () => {
  it('formats a timestamp in the given locale', () => {
    const time = new Date(2026, 10, 23).getTime();
    expect(formatDate(time, 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })).toBe('23 November 2026');
  });

  it('formats month and year only', () => {
    const time = new Date(2026, 10, 23).getTime();
    expect(formatDate(time, 'en-GB', { month: 'long', year: 'numeric' })).toBe('November 2026');
  });
});

describe('formatDateAndTime', () => {
  it('formats a timestamp as date and time with dots', () => {
    const time = new Date(2026, 11, 7, 21, 28, 2).getTime();
    expect(formatDateAndTime(time)).toBe('07.12.2026, 21:28:02');
  });

  it('returns null for null', () => {
    expect(formatDateAndTime(null)).toBeNull();
  });
});

describe('isTimePast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2024, 0, 15, 12, 0, 0)); // Mon Jan 15 2024 12:00:00
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('returns true when time has passed', () => {
    expect(isTimePast('11:00')).toBe(true);
  });

  it('returns false when time has not passed', () => {
    expect(isTimePast('13:00')).toBe(false);
  });

  it('returns false when time is exactly now', () => {
    expect(isTimePast('12:00')).toBe(false);
  });

  it('returns true for one minute before now', () => {
    expect(isTimePast('11:59')).toBe(true);
  });

  it('returns false for one minute after now', () => {
    expect(isTimePast('12:01')).toBe(false);
  });
});

describe('isTimePast — midnight boundary', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('returns false at exactly midnight (00:00)', () => {
    jest.setSystemTime(new Date(2024, 0, 15, 0, 0, 0));
    expect(isTimePast('00:00')).toBe(false);
  });

  it('returns false for 23:59 when current time is 00:01 (still later today)', () => {
    jest.setSystemTime(new Date(2024, 0, 15, 0, 1, 0));
    expect(isTimePast('23:59')).toBe(false); // 23:59 is later today, not past
  });

  it('returns true for 00:00 when current time is 00:01', () => {
    jest.setSystemTime(new Date(2024, 0, 15, 0, 1, 0));
    expect(isTimePast('00:00')).toBe(true);
  });

  it('returns false for 23:59 when current time is 23:58', () => {
    jest.setSystemTime(new Date(2024, 0, 15, 23, 58, 0));
    expect(isTimePast('23:59')).toBe(false);
  });

  it('returns true for 23:58 when current time is 23:59', () => {
    jest.setSystemTime(new Date(2024, 0, 15, 23, 59, 0));
    expect(isTimePast('23:58')).toBe(true);
  });
});

describe('getMinutesUntil', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2024, 0, 15, 12, 0, 30)); // Mon Jan 15 2024 12:00:30
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('counts the minutes to a time later today, rounding up', () => {
    expect(getMinutesUntil('17:32')).toBe(332);
  });

  it('goes to 0 or below once the time has passed', () => {
    expect(getMinutesUntil('12:00')).toBeLessThanOrEqual(0);
    expect(getMinutesUntil('11:00')).toBe(-60);
  });
});

describe('formatHoursMinutes', () => {
  it('splits into hours and minutes', () => {
    expect(formatHoursMinutes(639)).toEqual({ hours: '10', minutes: '39' });
  });

  it('pads single digits', () => {
    expect(formatHoursMinutes(120)).toEqual({ hours: '02', minutes: '00' });
  });

  it('keeps 00 hours under an hour', () => {
    expect(formatHoursMinutes(45)).toEqual({ hours: '00', minutes: '45' });
  });
});
