import { MAIN_PRAYERS, PrayerName } from '@/types/prayer.types';
import { keyToDate, toDateKey } from '@/utils/datetime';

// This counter only needs each prayer's status
type PrayerStatus = { status: 'prayed' | null };

// The store's saved part of a deleted run: its length and newest deleted day
type DeletedDays = { days: number; lastKey: string };

// ------------------------------------------------------------
// Date to track a prayer against on the "Prayed" action tap. Uses the tap
// moment + prayer identity, not the notification's frozen date (stale across
// DAILY repeats). Exception: Isha tapped before today's Fajr → previous day.
// ------------------------------------------------------------
export function resolveTrackingDate(prayerName: PrayerName, fajrTime: string | undefined): string {
  const now = new Date();
  const today = toDateKey(now);

  // Before Fajr, the only Isha that can have been prayed is last night's.
  if (prayerName === 'Isha' && fajrTime) {
    const [fh, fm] = fajrTime.split(':').map(Number);
    const beforeFajr = now.getHours() * 60 + now.getMinutes() < fh * 60 + fm;
    if (beforeFajr) {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      return toDateKey(yesterday);
    }
  }

  return today;
}

// ------------------------------------------------------------
// Returns how many trackable prayers were prayed on a given day
// ------------------------------------------------------------
export const getDayPrayedCount = (
  tracking: Record<string, Partial<Record<string, PrayerStatus>>>,
  dateKey: string,
): number => {
  const day = tracking[dateKey];
  if (!day) return 0;
  return MAIN_PRAYERS.filter((p) => day[p]?.status === 'prayed').length;
};

// ------------------------------------------------------------
// Complete days in a row ending exactly on endKey. When the run
// reaches the deleted days, their saved part is added.
// ------------------------------------------------------------
export const countCompleteDaysTo = (
  tracking: Record<string, Partial<Record<string, PrayerStatus>>>,
  endKey: string,
  deletedDays?: DeletedDays | null,
): number => {
  const day = keyToDate(endKey);
  let count = 0;
  while (getDayPrayedCount(tracking, toDateKey(day)) === MAIN_PRAYERS.length) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  if (deletedDays && toDateKey(day) === deletedDays.lastKey) {
    count += deletedDays.days;
  }
  return count;
};

// ------------------------------------------------------------
// Complete days (all 5 prayed) in a row up to today. An unfinished
// today doesn't break the run: counting starts from yesterday then.
// ------------------------------------------------------------
export const getCompleteDaysInRow = (
  tracking: Record<string, Partial<Record<string, PrayerStatus>>>,
  todayKey: string,
  deletedDays?: DeletedDays | null,
): number => {
  const day = keyToDate(todayKey);
  if (getDayPrayedCount(tracking, todayKey) < MAIN_PRAYERS.length) {
    day.setDate(day.getDate() - 1);
  }
  return countCompleteDaysTo(tracking, toDateKey(day), deletedDays);
};
