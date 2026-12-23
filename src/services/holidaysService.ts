import { HOLIDAYS_API_URL } from "@/constants/links";
import { ALL_HOLIDAYS, HOLIDAY_CONFIG, HOLIDAY_HIJRI_DATES, HolidayName, RamadanStatus, UPCOMING_HOLIDAYS, UpcomingHoliday, YearlyHolidays } from "@/types/holiday.types";
import { keyToDate, shiftDateKey } from "@/utils/datetime";

interface AladhanGToHResponse {
  data: { hijri: { year: string } };
}

interface AladhanHolidayDay {
  hijri: {
    day: string;
    month: { number: number };
    holidays: string[];
  };
  gregorian: { date: string }; // "DD-MM-YYYY"
}

interface AladhanHolidaysResponse {
  data?: AladhanHolidayDay[];
}

// ------------------------------------------------------------
// Fetch all Islamic holidays for a given Hijri year
// ------------------------------------------------------------
async function fetchHolidaysForHijriYear(hijriYear: number): Promise<AladhanHolidayDay[]> {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 15000);

    const response = await fetch(`${HOLIDAYS_API_URL}/islamicHolidaysByHijriYear/${hijriYear}`, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result: AladhanHolidaysResponse = await response.json();

    if (!result?.data) {
      throw new Error("Invalid API response structure");
    }

    return result.data;

  } catch (err) {
    console.warn(`❌ [holidaysService] Failed to fetch holidays for Hijri year ${hijriYear}:`, err);
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

// ------------------------------------------------------------
// Regaib: the Thursday before the first Friday of Rajab
// ------------------------------------------------------------
function getRegaibDate(rajabStart: string): string {
  const weekday = keyToDate(rajabStart).getDay(); // 5 = Friday
  const daysToFriday = (5 - weekday + 7) % 7;
  return shiftDateKey(rajabStart, daysToFriday - 1);
}

// ------------------------------------------------------------
// Fetch and normalize all known holidays of the last, current and next Gregorian year.
// Fetched once per year.
// Returns { ramadan_start: ["2027-02-08", "2028-01-28"], ... }
// ------------------------------------------------------------
export async function getYearlyHolidays(): Promise<{ holidays: YearlyHolidays; complete: boolean }> {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    // Get current Hijri year
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 10000);

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();

    const gToHRes = await fetch(`${HOLIDAYS_API_URL}/gToH/${dd}-${mm}-${yyyy}`, { signal: controller.signal });

    // gToH network call resolved — clear its 10s abort timer now so it can't
    // fire (a no-op) while the year fetches below run on their own timeouts.
    clearTimeout(timeout);

    if (!gToHRes.ok) {
      throw new Error(`HTTP error! status: ${gToHRes.status}`);
    }

    const gToHData: AladhanGToHResponse = await gToHRes.json();
    const hijriYear = parseInt(gToHData.data.hijri.year);

    // Hijri years are shorter: four of them cover the Gregorian years
    const results = await Promise.allSettled([
      fetchHolidaysForHijriYear(hijriYear - 1),
      fetchHolidaysForHijriYear(hijriYear),
      fetchHolidaysForHijriYear(hijriYear + 1),
      fetchHolidaysForHijriYear(hijriYear + 2),
    ]);

    // If every year failed, treat it as a hard failure — don't cache an empty map.
    // Pass on the real error, so the store can tell a dropped connection from a bug
    if (results.every((r) => r.status === "rejected")) {
      throw (results[0] as PromiseRejectedResult).reason;
    }

    const days = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));

    // Complete only when all Hijri years resolved — drives whether the
    // store locks in the year or retries on next launch
    const complete = results.every((r) => r.status === "fulfilled");

    // Normalize into a map keyed by HolidayName, matching by Hijri month/day
    const yearlyHolidays: YearlyHolidays = {};
    const currentGregorianYear = now.getFullYear();

    days.forEach((day) => {
      const hijriMonth = day.hijri.month.number;
      const hijriDay = Number(day.hijri.day);

      // Find which known holiday matches this Hijri date
      const match = ALL_HOLIDAYS.find((name) =>
        HOLIDAY_HIJRI_DATES[name].month === hijriMonth &&
        HOLIDAY_HIJRI_DATES[name].day === hijriDay
      );

      if (!match) return;

      // Convert "DD-MM-YYYY" → "YYYY-MM-DD"
      const [d, m, y] = day.gregorian.date.split("-");
      const dateKey = `${y}-${m}-${d}`;
      const gregorianDate = match === "regaib" ? getRegaibDate(dateKey) : dateKey;
      const gregYear = parseInt(y);

      // Keep last year's dates too: a Ramadan running past New Year needs its start
      if (gregYear < currentGregorianYear - 1 || gregYear > currentGregorianYear + 1) return;

      // Append to the holiday's date list (skip duplicates from the overlapping Hijri-year fetches)
      if (!yearlyHolidays[match]) {
        yearlyHolidays[match] = [];
      }
      const dates = yearlyHolidays[match];
      if (!dates.includes(gregorianDate)) {
        dates.push(gregorianDate);
      }
    });

    console.log(`✅ [holidaysService] Normalized holidays for Hijri ${hijriYear - 1}-${hijriYear + 2} (Gregorian ${currentGregorianYear - 1}-${currentGregorianYear + 1})`);

    return { holidays: yearlyHolidays, complete };

  } catch (err) {
    console.warn("❌ [holidaysService] Failed to fetch yearly holidays:", err);
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

// ------------------------------------------------------------
// Find a holiday's next occurrence on or after today
// ------------------------------------------------------------
export function getHolidayDate(yearlyHolidays: YearlyHolidays, name: HolidayName, today: string): string | null {
  const dates = yearlyHolidays[name] ?? [];
  return dates.filter((date) => date >= today).sort()[0] ?? null;
}

// ------------------------------------------------------------
// Find the next upcoming holiday within its showFromDays window
// ------------------------------------------------------------
export function getNextHoliday(yearlyHolidays: YearlyHolidays, today: string): UpcomingHoliday | null {
  let closest: UpcomingHoliday | null = null;
  const inRamadan = getRamadanStatus(yearlyHolidays, today)?.phase === "during";

  for (const name of UPCOMING_HOLIDAYS) {
    // During Ramadan the Ramadan card already counts down to Eid al-Fitr
    if (name === "eid_fitr" && inRamadan) continue;

    const config = HOLIDAY_CONFIG[name];
    const gregorianDate = getHolidayDate(yearlyHolidays, name, today);
    if (!gregorianDate) continue;

    const diffTime = new Date(gregorianDate).getTime() - new Date(today).getTime();
    const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (daysUntil >= 1 && daysUntil <= config.showFromDays) {
      if (!closest || daysUntil < closest.daysUntil) {
        closest = { name, gregorianDate, daysUntil };
      }
    }
  }

  return closest;
}

// ------------------------------------------------------------
// Ramadan countdown (before) or current day (during, up to Eid)
// ------------------------------------------------------------
export function getRamadanStatus(yearlyHolidays: YearlyHolidays, today: string): RamadanStatus | null {
  const starts = [...(yearlyHolidays.ramadan_start ?? [])].sort();
  const eidDate = getHolidayDate(yearlyHolidays, "eid_fitr", today);
  const currentStart = starts.filter((date) => date <= today).at(-1);

  // Local-midnight dates, rounded so DST days don't shift the count
  const daysBetween = (from: string, to: string) =>
    Math.round((keyToDate(to).getTime() - keyToDate(from).getTime()) / 86400000);

  // In Ramadan: started, Eid still ahead and within one month
  if (currentStart && eidDate && eidDate > today && daysBetween(currentStart, eidDate) <= 30) {
    return { phase: "during", startDate: currentStart, eidDate, length: daysBetween(currentStart, eidDate), day: daysBetween(currentStart, today) + 1 };
  }

  const startDate = starts.find((date) => date > today);
  const nextEid = startDate && getHolidayDate(yearlyHolidays, "eid_fitr", startDate);
  if (!startDate || !nextEid) {
    return null;
  }
  return { phase: "before", startDate, eidDate: nextEid, length: daysBetween(startDate, nextEid), daysUntil: daysBetween(today, startDate) };
}

// ------------------------------------------------------------
// Ramadan's last 10 nights, then its last 3 days; null before them
// ------------------------------------------------------------
export function getRamadanLastDays(day: number, length: number): 10 | 3 | null {
  const daysLeft = length - day + 1;
  if (daysLeft <= 3) {
    return 3;
  }
  if (daysLeft <= 10) {
    return 10;
  }
  return null;
}
