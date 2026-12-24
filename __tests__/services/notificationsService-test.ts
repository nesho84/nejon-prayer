import { SOUNDS } from '@/constants/sounds';
import { cancelAllNotifications, getTriggerTime, getVibrationChannelId, handleNotificationEvent, scheduleNotificationsService } from '@/services/notificationsService';
import { pausePlayback } from '@/services/quranAudioService';
import { startSound, stopSound } from '@/services/soundService';
import notifee, { EventType } from 'react-native-notify-kit';

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  init: jest.fn(),
}));

jest.mock('@/services/soundService', () => ({
  startSound: jest.fn(),
  stopSound: jest.fn(),
}));

jest.mock('@/services/quranAudioService', () => ({
  pausePlayback: jest.fn(),
}));

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    getTriggerNotifications: jest.fn(() => Promise.resolve([])),
    getTriggerNotificationIds: jest.fn(() => Promise.resolve([])),
    cancelTriggerNotification: jest.fn(() => Promise.resolve()),
    getNotificationSettings: jest.fn(() => Promise.resolve({ android: { alarm: 'enabled' } })),
    createTriggerNotification: jest.fn((notification) => Promise.resolve(notification.id)),
    cancelDisplayedNotification: jest.fn(() => Promise.resolve()),
    isChannelBlocked: jest.fn(() => Promise.resolve(false)),
  },
  AndroidCategory: {},
  AndroidColor: { GREEN: 'green' },
  AndroidImportance: {},
  AndroidStyle: { INBOX: 'inbox' },
  AndroidVisibility: {},
  AndroidNotificationSetting: { ENABLED: 'enabled' },
  AuthorizationStatus: {},
  EventType: { DELIVERED: 'delivered', ACTION_PRESS: 'action_press', PRESS: 'press', DISMISSED: 'dismissed' },
  RepeatFrequency: { WEEKLY: 'weekly' },
  TriggerType: { TIMESTAMP: 'timestamp' },
}));

const mockCreateTrigger = notifee.createTriggerNotification as jest.Mock;
const mockCancelDisplayed = notifee.cancelDisplayedNotification as jest.Mock;
const mockIsChannelBlocked = notifee.isChannelBlocked as jest.Mock;
const mockGetTriggerIds = notifee.getTriggerNotificationIds as jest.Mock;
const mockCancelTrigger = notifee.cancelTriggerNotification as jest.Mock;

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('getTriggerTime', () => {
  // System time fixed at 2026-05-22 12:00:00 local
  const NOW = new Date(2026, 4, 22, 12, 0, 0);

  beforeEach(() => {
    jest.setSystemTime(NOW);
  });

  describe('invalid input', () => {
    it('returns null for an empty string', () => {
      expect(getTriggerTime('')).toBeNull();
    });

    it('returns null for a non-time string', () => {
      expect(getTriggerTime('invalid')).toBeNull();
    });

    it('returns null for a time with seconds (HH:mm:ss)', () => {
      expect(getTriggerTime('13:00:00')).toBeNull();
    });
  });

  describe('future time today (no advance)', () => {
    it('returns today at 13:00 when time has not passed', () => {
      const result = getTriggerTime('13:00');
      expect(result).not.toBeNull();
      expect(result!.getFullYear()).toBe(2026);
      expect(result!.getMonth()).toBe(4); // May
      expect(result!.getDate()).toBe(22);
      expect(result!.getHours()).toBe(13);
      expect(result!.getMinutes()).toBe(0);
    });

    it('handles a single-digit hour like "5:30"', () => {
      const result = getTriggerTime('5:30');
      // 5:30 has already passed at noon, so it schedules for tomorrow
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(5);
      expect(result!.getMinutes()).toBe(30);
    });

    it('applies a positive offset to a future time', () => {
      // 13:00 + 15 min = 13:15, still future
      const result = getTriggerTime('13:00', 15);
      expect(result!.getDate()).toBe(22);
      expect(result!.getHours()).toBe(13);
      expect(result!.getMinutes()).toBe(15);
    });

    it('applies a negative offset that keeps the time in the future', () => {
      // 13:30 - 15 min = 13:15, still future
      const result = getTriggerTime('13:30', -15);
      expect(result!.getDate()).toBe(22);
      expect(result!.getHours()).toBe(13);
      expect(result!.getMinutes()).toBe(15);
    });
  });

  describe('past time — advances to tomorrow', () => {
    it('schedules for tomorrow at the same time when no tomorrow time given', () => {
      // 11:00 has already passed at noon
      const result = getTriggerTime('11:00');
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(11);
      expect(result!.getMinutes()).toBe(0);
    });

    it('uses tomorrow time string when provided', () => {
      // 11:00 passed → use tomorrow's "11:30"
      const result = getTriggerTime('11:00', 0, '11:30');
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(11);
      expect(result!.getMinutes()).toBe(30);
    });

    it('falls back to today time when tomorrow time string is invalid', () => {
      // 11:00 passed → tomorrowTime "bad" is invalid → use today's 11:00 + next day
      const result = getTriggerTime('11:00', 0, 'bad');
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(11);
      expect(result!.getMinutes()).toBe(0);
    });

    it('applies offset to tomorrow time when provided', () => {
      // 11:00 passed → tomorrow "11:30" - 15 = 11:15 + advance 1 day
      const result = getTriggerTime('11:00', -15, '11:30');
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(11);
      expect(result!.getMinutes()).toBe(15);
    });
  });

  describe('time less than 2 min away — advances to tomorrow', () => {
    it('rolls a time less than 2 min away to tomorrow', () => {
      // 12:01 is only 1 min away → tomorrow (prevents a prayer firing twice the same day)
      const result = getTriggerTime('12:01');
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(12);
      expect(result!.getMinutes()).toBe(1);
    });

    it('uses tomorrow time string when rolling over', () => {
      const result = getTriggerTime('12:01', 0, '12:02');
      expect(result!.getDate()).toBe(23);
      expect(result!.getHours()).toBe(12);
      expect(result!.getMinutes()).toBe(2);
    });

    it('keeps a time more than 2 min away today', () => {
      // 12:05 is 5 min away → stays today
      const result = getTriggerTime('12:05');
      expect(result!.getDate()).toBe(22);
      expect(result!.getHours()).toBe(12);
      expect(result!.getMinutes()).toBe(5);
    });
  });

  describe('non-breaking space normalization', () => {
    it('normalizes a non-breaking space in the time string', () => {
      // "\u00A0" is a non-breaking space — should be treated like a regular space
      const result = getTriggerTime('13\u00A0:\u00A000');
      // After normalization "13 : 00" doesn't match /^(\d{1,2}):(\d{2})$/ → null
      expect(result).toBeNull();
    });

    it('parses correctly when non-breaking space is only around the colon separator', () => {
      // The format "13:00" with non-breaking space prefix/suffix gets trimmed → valid
      const result = getTriggerTime('\u00A013:00\u00A0');
      expect(result).not.toBeNull();
      expect(result!.getHours()).toBe(13);
    });
  });
});

// Helpers for scheduleNotificationsService holiday tests
const PRAYER_TIMES = {
  Imsak: '04:30', Fajr: '04:50', Sunrise: '06:20',
  Dhuhr: '12:30', Asr: '15:45', Maghrib: '18:20', Isha: '19:45',
} as any;

function buildParams(overrides: { holidaysEnabled?: boolean; yearlyHolidays?: any } = {}) {
  const { holidaysEnabled = true, yearlyHolidays } = overrides;
  return {
    prayerTimes: PRAYER_TIMES,
    tomorrowPrayerTimes: null,
    yearlyHolidays:
      yearlyHolidays === undefined
        ? {
          ramadan_start: ['2026-06-25'], // reminder 3d before → 06-22 (future) → scheduled
          laylat_qadr: ['2026-07-10'],   // reminder 1d before → 07-09 (future) → scheduled
          eid_fitr: ['2026-06-17'],      // reminder 2d before → 06-15 (passed) → skipped
          eid_adha: ['2025-06-06'],      // no upcoming date → skipped
        }
        : yearlyHolidays,
    config: {
      notifSettings: { volume: 1, vibration: 'short', snooze: 5 },
      prayers: {}, // optional-chained → no prayer notifications
      events: {},  // optional-chained → no event notifications
      specials: { Holidays: { enabled: holidaysEnabled } },
    },
    language: 'en',
    tr: { labels: {} },
  } as any;
}

function holidayCalls() {
  return mockCreateTrigger.mock.calls.filter(
    (c) => typeof c[0]?.id === 'string' && c[0].data?.subType === 'islamic-holiday'
  );
}

describe('scheduleNotificationsService — Islamic holiday reminders', () => {
  // System time fixed at 2026-06-16 12:00 local → toDateKey() === "2026-06-16"
  const NOW = new Date(2026, 5, 16, 12, 0, 0);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.setSystemTime(NOW);
  });

  it('schedules a reminder for each upcoming holiday whose reminder date is still in the future', async () => {
    await scheduleNotificationsService(buildParams());

    const ids = holidayCalls().map((c) => c[0].id);
    expect(ids).toContain('special-ramadan_start');
    expect(ids).toContain('special-laylat_qadr');
  });

  it('skips a holiday whose reminder date has already passed', async () => {
    await scheduleNotificationsService(buildParams());

    const ids = holidayCalls().map((c) => c[0].id);
    // eid_fitr is upcoming (2026-06-17) but its 2-day-before reminder (06-15) is in the past
    expect(ids).not.toContain('special-eid_fitr');
  });

  it("skips a reminder due earlier today (09:00 has passed at 12:00)", async () => {
    // laylat_qadr tomorrow → reminder today at 09:00; the real notifee rejects a past timestamp
    await scheduleNotificationsService(buildParams({ yearlyHolidays: { laylat_qadr: ['2026-06-17'] } }));

    const ids = holidayCalls().map((c) => c[0].id);
    expect(ids).not.toContain('special-laylat_qadr');
  });

  it('schedules a reminder due later today (before 09:00)', async () => {
    jest.setSystemTime(new Date(2026, 5, 16, 8, 0, 0));
    await scheduleNotificationsService(buildParams({ yearlyHolidays: { laylat_qadr: ['2026-06-17'] } }));

    const ids = holidayCalls().map((c) => c[0].id);
    expect(ids).toContain('special-laylat_qadr');
  });

  it('skips a holiday that has no upcoming date', async () => {
    await scheduleNotificationsService(buildParams());

    const ids = holidayCalls().map((c) => c[0].id);
    expect(ids).not.toContain('special-eid_adha');
  });

  it('builds the reminder with stable id, timestamp trigger and holiday metadata', async () => {
    await scheduleNotificationsService(buildParams());

    const call = holidayCalls().find((c) => c[0].id === 'special-ramadan_start');
    expect(call).toBeDefined();

    const [notification, trigger] = call!;
    expect(notification.title).toBe('» Ramadan «');
    expect(notification.body).toBe('First day of Ramadan fasting · 25.06.2026');
    expect(notification.data).toMatchObject({
      type: 'special',
      subType: 'islamic-holiday',
      holidayType: 'ramadan_start',
    });
    // 3 days before 2026-06-25 at 09:00 local
    expect(trigger.type).toBe('timestamp');
    expect(trigger.timestamp).toBe(new Date(2026, 5, 22, 9, 0, 0, 0).getTime());
  });

  it('schedules no holiday reminders when the Holidays special is disabled', async () => {
    await scheduleNotificationsService(buildParams({ holidaysEnabled: false }));
    expect(holidayCalls()).toHaveLength(0);
  });

  it('schedules no holiday reminders when there are no holidays loaded', async () => {
    await scheduleNotificationsService(buildParams({ yearlyHolidays: null }));
    expect(holidayCalls()).toHaveLength(0);
  });
});

describe('scheduleNotificationsService — Friday reminder', () => {
  // Friday 11 Dec 2026, Dhuhr 12:30 → reminder at 11:30
  const FRIDAY_1130 = new Date(2026, 11, 11, 11, 30, 0, 0);

  beforeEach(() => {
    jest.clearAllMocks();
    // Like the real notify-kit: a time in the past is refused
    mockCreateTrigger.mockImplementation((notification: any, trigger: any) => (
      trigger.timestamp <= Date.now() ? Promise.reject(new Error('timestamp must be in the future')) : Promise.resolve(notification.id)
    ));
  });

  afterEach(() => {
    mockCreateTrigger.mockImplementation((notification: any) => Promise.resolve(notification.id));
  });

  function fridayParams() {
    const params = buildParams({ holidaysEnabled: false });
    params.config.specials = { Friday: { enabled: true }, DailyQuote: { enabled: true } };
    return params;
  }

  function fridayTrigger() {
    return mockCreateTrigger.mock.calls.find((c) => c[0]?.id === 'special-friday')?.[1];
  }

  function quoteCalls() {
    return mockCreateTrigger.mock.calls.filter((c) => c[0]?.data?.subType === 'daily-quote');
  }

  it('moves to next Friday half a minute after the reminder, and the quotes still get planned', async () => {
    jest.setSystemTime(new Date(2026, 11, 11, 11, 30, 30));
    await scheduleNotificationsService(fridayParams());

    expect(fridayTrigger().timestamp).toBe(new Date(2026, 11, 18, 11, 30, 0, 0).getTime());
    expect(quoteCalls().length).toBeGreaterThan(0);
  });

  it('moves to next Friday when the reminder is under 2 min away', async () => {
    jest.setSystemTime(new Date(2026, 11, 11, 11, 29, 0));
    await scheduleNotificationsService(fridayParams());

    expect(fridayTrigger().timestamp).toBe(new Date(2026, 11, 18, 11, 30, 0, 0).getTime());
  });

  it('keeps today when the reminder is still ahead', async () => {
    jest.setSystemTime(new Date(2026, 11, 11, 11, 0, 0));
    await scheduleNotificationsService(fridayParams());

    expect(fridayTrigger().timestamp).toBe(FRIDAY_1130.getTime());
  });

  it('plans this week\'s Friday on other days', async () => {
    jest.setSystemTime(new Date(2026, 11, 9, 20, 0, 0)); // Wednesday
    await scheduleNotificationsService(fridayParams());

    expect(fridayTrigger().timestamp).toBe(FRIDAY_1130.getTime());
  });
});

describe('scheduleNotificationsService — Daily quote', () => {
  // Saturday 12 Dec 2026, 15:30: 16, 18, 20 and 22 are still ahead today
  const NOW = new Date(2026, 11, 12, 15, 30, 0);
  const LATER_DAYS = ['quote-2026-12-13', 'quote-2026-12-14', 'quote-2026-12-18'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.setSystemTime(NOW);
  });

  function quoteParams() {
    const params = buildParams({ holidaysEnabled: false });
    params.config.specials = { DailyQuote: { enabled: true } };
    return params;
  }

  function quoteIds() {
    return mockCreateTrigger.mock.calls.filter((c) => c[0]?.data?.subType === 'daily-quote').map((c) => c[0].id);
  }

  it('plans today while today\'s quote is still waiting', async () => {
    mockGetTriggerIds.mockResolvedValueOnce(['quote-2026-12-12', ...LATER_DAYS]);
    await scheduleNotificationsService(quoteParams());

    expect(quoteIds()).toContain('quote-2026-12-12');
    expect(quoteIds()).toHaveLength(7);
  });

  // A shown one-time notification leaves the waiting list; a replan after it used to plan a second one
  it('skips today once today\'s quote has been shown', async () => {
    mockGetTriggerIds.mockResolvedValueOnce(LATER_DAYS);
    await scheduleNotificationsService(quoteParams());

    expect(quoteIds()).not.toContain('quote-2026-12-12');
    expect(quoteIds()[0]).toBe('quote-2026-12-13');
    expect(quoteIds()).toHaveLength(6);
  });

  it('plans today when quotes were not planned before (just turned on)', async () => {
    mockGetTriggerIds.mockResolvedValueOnce(['prayer-fajr', 'special-friday']);
    await scheduleNotificationsService(quoteParams());

    expect(quoteIds()).toContain('quote-2026-12-12');
  });
});

describe('scheduleNotificationsService — text time follows the alarm day', () => {
  // 16 June 2026, 19:00: Asr (15:45) and Sunrise (06:20) have passed, Isha (19:45) is still ahead
  const NOW = new Date(2026, 5, 16, 19, 0, 0);
  const TOMORROW = { ...PRAYER_TIMES, Sunrise: '06:21', Asr: '15:46', Isha: '19:46' };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.setSystemTime(NOW);
  });

  function callFor(id: string) {
    return mockCreateTrigger.mock.calls.find((c) => c[0]?.id === id)![0];
  }

  async function schedule() {
    const params = buildParams({ holidaysEnabled: false });
    params.tomorrowPrayerTimes = TOMORROW;
    params.tr = { labels: { prayerNotifBody: 'Time for prayer', eventNotifBody: 'Now' } };
    params.config.prayers = {
      Asr: { enabled: true, offset: 0, sound: 'azan.mp3' },
      Isha: { enabled: true, offset: -10, sound: 'azan.mp3' },
    };
    params.config.events = { Sunrise: { enabled: true, offset: 0, sound: 'alarm.mp3' } };
    await scheduleNotificationsService(params);
  }

  it('a passed prayer shows tomorrow\'s time in its text and data', async () => {
    await schedule();
    const asr = callFor('prayer-asr');
    expect(asr.body).toBe('Time for prayer (15:46)');
    expect(asr.data).toMatchObject({ prayerDate: '2026-06-17', prayerTime: '15:46', offset: 0 });
  });

  it('a prayer still ahead shows today\'s time, before its offset', async () => {
    await schedule();
    const isha = callFor('prayer-isha');
    expect(isha.body).toBe('Time for prayer (19:45)');
    expect(isha.data).toMatchObject({ prayerDate: '2026-06-16', prayerTime: '19:45', offset: -10 });
  });

  it('a passed event shows tomorrow\'s time in its text and data', async () => {
    await schedule();
    const sunrise = callFor('prayer-event-sunrise');
    expect(sunrise.body).toContain('(06:21)');
    expect(sunrise.data).toMatchObject({ eventName: 'Sunrise', eventDate: '2026-06-17', eventTime: '06:21', offset: 0 });
  });
});

describe('scheduleNotificationsService — replaces instead of cancelling first', () => {
  const OLD_PLAN = ['prayer-fajr', 'prayer-dhuhr', 'prayer-asr', 'prayer-reminder-for-Fajr-1765500000000'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.setSystemTime(new Date(2026, 5, 16, 5, 0, 0));
    mockGetTriggerIds.mockResolvedValue(OLD_PLAN);
  });

  afterEach(() => {
    mockGetTriggerIds.mockResolvedValue([]);
  });

  function prayerParams(asrEnabled: boolean) {
    const params = buildParams({ holidaysEnabled: false });
    params.config.prayers = {
      Fajr: { enabled: true, offset: 0 },
      Dhuhr: { enabled: true, offset: 0 },
      Asr: { enabled: asrEnabled, offset: 0 },
    };
    return params;
  }

  it('keeps the old alarms when the run stops halfway', async () => {
    mockCreateTrigger
      .mockImplementationOnce((notification: any) => Promise.resolve(notification.id))
      .mockImplementationOnce(() => Promise.reject(new Error('stopped')));

    await expect(scheduleNotificationsService(prayerParams(true))).rejects.toThrow('stopped');
    expect(mockCancelTrigger).not.toHaveBeenCalled();
  });

  it('cancels only what is no longer planned, after planning', async () => {
    await scheduleNotificationsService(prayerParams(false));

    expect(mockCreateTrigger.mock.calls.map((c) => c[0].id)).toEqual(['prayer-fajr', 'prayer-dhuhr']);
    expect(mockCancelTrigger.mock.calls.map((c) => c[0])).toEqual(['prayer-asr']);
    expect(mockCancelTrigger.mock.invocationCallOrder[0]).toBeGreaterThan(mockCreateTrigger.mock.invocationCallOrder[1]);
  });
});

describe('cancelAllNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('cancels the planned notifications by id and keeps snoozed reminders', async () => {
    mockGetTriggerIds.mockResolvedValueOnce([
      'prayer-fajr', 'prayer-event-imsak', 'special-friday', 'special-eid_fitr', 'quote-2026-12-12',
      'prayer-reminder-for-Fajr-1765500000000',
    ]);
    await cancelAllNotifications();
    expect(mockCancelTrigger.mock.calls.map((c) => c[0])).toEqual([
      'prayer-fajr', 'prayer-event-imsak', 'special-friday', 'special-eid_fitr', 'quote-2026-12-12',
    ]);
  });

  it('never reads the saved notifications (unreadable after an Android upgrade)', async () => {
    await cancelAllNotifications();
    expect(notifee.getTriggerNotifications).not.toHaveBeenCalled();
  });
});

describe('getVibrationChannelId', () => {
  it('maps short/medium to the versioned channel ids', () => {
    expect(getVibrationChannelId('short')).toBe('nejonprayer-vib-short-v2');
    expect(getVibrationChannelId('medium')).toBe('nejonprayer-vib-medium-v2');
  });

  it('leaves off/long unversioned', () => {
    expect(getVibrationChannelId('off')).toBe('nejonprayer-vib-off');
    expect(getVibrationChannelId('long')).toBe('nejonprayer-vib-long');
  });

  it('maps the legacy "on" setting to its own legacy channel', () => {
    expect(getVibrationChannelId('on')).toBe('nejonprayer-vib-on');
  });

  it('defaults to short when vibration is undefined or unrecognized', () => {
    expect(getVibrationChannelId(undefined)).toBe('nejonprayer-vib-short-v2');
    expect(getVibrationChannelId('bogus')).toBe('nejonprayer-vib-short-v2');
  });
});

describe('handleNotificationEvent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('on DELIVERED, plays the prayer sound', async () => {
    const notification = { id: 'prayer-dhuhr', data: { type: 'prayer', prayerName: 'Dhuhr', sound: 'azan_short.mp3', volume: 0.5 }, android: { channelId: 'nejonprayer-vib-short-v2' } };
    await handleNotificationEvent(EventType.DELIVERED, notification, undefined, 'background');

    expect(mockIsChannelBlocked).toHaveBeenCalledWith('nejonprayer-vib-short-v2');
    expect(startSound).toHaveBeenCalledWith('azan_short.mp3', 0.5);
  });

  it('on DELIVERED, skips the sound when the channel is blocked', async () => {
    mockIsChannelBlocked.mockResolvedValueOnce(true);
    const notification = { id: 'prayer-dhuhr', data: { type: 'prayer', prayerName: 'Dhuhr', sound: 'azan_short.mp3' }, android: { channelId: 'nejonprayer-vib-short-v2' } };
    await handleNotificationEvent(EventType.DELIVERED, notification, undefined, 'background');

    expect(startSound).not.toHaveBeenCalled();
  });

  it('on DELIVERED, a prayer pauses the Quran recitation', async () => {
    const notification = { id: 'prayer-dhuhr', data: { type: 'prayer', prayerName: 'Dhuhr', sound: 'azan_short.mp3', volume: 0.5 } };
    await handleNotificationEvent(EventType.DELIVERED, notification, undefined, 'background');

    expect(pausePlayback).toHaveBeenCalledTimes(1);
  });

  it('on DELIVERED, a snoozed reminder pauses the Quran recitation', async () => {
    const notification = { id: 'prayer-reminder-for-Dhuhr-1', data: { type: 'prayer-reminder', prayerName: 'Dhuhr', sound: 'alarm1.mp3', volume: 0.5 } };
    await handleNotificationEvent(EventType.DELIVERED, notification, undefined, 'background', { volume: 0.5, vibration: 'short', snooze: 5 });

    expect(pausePlayback).toHaveBeenCalledTimes(1);
  });

  it('on DELIVERED, an event pauses the Quran recitation', async () => {
    const notification = { id: 'prayer-event-sunrise', data: { type: 'prayer-event', sound: 'alarm1.mp3', volume: 0.5 } };
    await handleNotificationEvent(EventType.DELIVERED, notification, undefined, 'background');

    expect(pausePlayback).toHaveBeenCalledTimes(1);
  });

  it('on DELIVERED, a silent prayer (volume 0) does not pause the Quran recitation', async () => {
    const notification = { id: 'prayer-dhuhr', data: { type: 'prayer', prayerName: 'Dhuhr', sound: 'azan_short.mp3', volume: 0 } };
    await handleNotificationEvent(EventType.DELIVERED, notification, undefined, 'background');

    expect(pausePlayback).not.toHaveBeenCalled();
  });

  it('on DISMISSED, stops the sound but does not cancel any displayed notification', async () => {
    const notification = { id: 'prayer-maghrib', data: { type: 'prayer', prayerName: 'Maghrib' } };
    await handleNotificationEvent(EventType.DISMISSED, notification, undefined, 'foreground');

    expect(stopSound).toHaveBeenCalledTimes(1);
    expect(mockCancelDisplayed).not.toHaveBeenCalled();
  });

  it('on ACTION_PRESS "done", cancels the notification that was acted on', async () => {
    const notification = { id: 'prayer-fajr', data: { type: 'prayer', prayerName: 'Fajr' } };
    await handleNotificationEvent(EventType.ACTION_PRESS, notification, { id: 'done' }, 'foreground');

    expect(mockCancelDisplayed).toHaveBeenCalledWith('prayer-fajr');
  });

  it('on ACTION_PRESS "dismiss", cancels the notification that was acted on', async () => {
    const notification = { id: 'prayer-isha', data: { type: 'prayer', prayerName: 'Isha' } };
    await handleNotificationEvent(EventType.ACTION_PRESS, notification, { id: 'dismiss' }, 'foreground');

    expect(mockCancelDisplayed).toHaveBeenCalledWith('prayer-isha');
  });

  it('on ACTION_PRESS "snooze", plans a reminder after the chosen minutes and clears the prayer', async () => {
    const now = new Date(2026, 11, 14, 13, 0, 0).getTime();
    jest.setSystemTime(now);
    const notification = {
      id: 'prayer-dhuhr',
      data: { type: 'prayer', prayerName: 'Dhuhr', snooze: 10, vibration: 'medium', reminderTitle: 'Dhuhr', reminderBody: 'Time to pray' },
    };
    await handleNotificationEvent(EventType.ACTION_PRESS, notification, { id: 'snooze' }, 'background');

    const [reminder, trigger] = mockCreateTrigger.mock.calls[0];
    // The 'prayer-reminder-' id survives a reschedule; its type and sound make it ring on delivery
    expect(reminder.id).toBe(`prayer-reminder-for-Dhuhr-${now}`);
    expect(reminder.title).toBe('Dhuhr');
    expect(reminder.data).toEqual({ type: 'prayer-reminder', sound: SOUNDS.alarm1, vibration: 'medium' });
    expect(reminder.android.channelId).toBe('nejonprayer-vib-medium-v2');
    expect(trigger.timestamp).toBe(now + 10 * 60 * 1000);
    expect(trigger.alarmManager).toBe(true);
    expect(mockCancelDisplayed).toHaveBeenCalledWith('prayer-dhuhr');
    expect(stopSound).toHaveBeenCalledTimes(1);
  });

  it('on PRESS (body tapped), stops the sound and clears the notification', async () => {
    const notification = { id: 'prayer-asr', data: { type: 'prayer', prayerName: 'Asr' } };
    await handleNotificationEvent(EventType.PRESS, notification, undefined, 'foreground');

    expect(mockCancelDisplayed).toHaveBeenCalledWith('prayer-asr');
    expect(stopSound).toHaveBeenCalledTimes(1);
  });
});
