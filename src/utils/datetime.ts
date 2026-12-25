// ------------------------------------------------------------
// Returns a local date key in YYYY-MM-DD format for a given date (defaults to today)
// ------------------------------------------------------------
export const toDateKey = (date?: Date): string => {
  const d = date ?? new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ------------------------------------------------------------
// Parses a YYYY-MM-DD date key back into a local Date
// Note: new Date('YYYY-MM-DD') parses as UTC midnight and causes off-by-one day
// errors in non-UTC timezones — this constructor always uses local time
// ------------------------------------------------------------
export const keyToDate = (dateKey: string): Date => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// ------------------------------------------------------------
// Moves a YYYY-MM-DD date key by a number of days
// ------------------------------------------------------------
export const shiftDateKey = (dateKey: string, days: number): string => {
  const date = keyToDate(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
};

// ------------------------------------------------------------
// Reads a "HH:mm" time as a moment on the given day (defaults to today)
// ------------------------------------------------------------
export const parseTime = (time: string, day: Date = new Date()): Date => {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(day);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

// ------------------------------------------------------------
// Checks if a given prayer time (in "HH:mm" format) has already passed today
// ------------------------------------------------------------
export const isTimePast = (prayerTime: string): boolean => {
  return new Date() > parseTime(prayerTime);
};

// ------------------------------------------------------------
// Minutes until a "HH:mm" time today, rounded up; 0 or less once it has passed
// ------------------------------------------------------------
export const getMinutesUntil = (time: string): number => {
  return Math.ceil((parseTime(time).getTime() - Date.now()) / 60000);
};

// ------------------------------------------------------------
// Splits minutes into padded { hours, minutes } (e.g. 45 -> "00", "45")
// ------------------------------------------------------------
export const formatHoursMinutes = (totalMinutes: number) => ({
  hours: String(Math.floor(totalMinutes / 60)).padStart(2, '0'),
  minutes: String(totalMinutes % 60).padStart(2, '0'),
});

// ------------------------------------------------------------
// Formats a date or timestamp in the given locale (e.g. "23 November 2026"; no options: "23/11/2026" in en-GB)
// ------------------------------------------------------------
export const formatDate = (date: Date | number, locale: string, options?: Intl.DateTimeFormatOptions): string => {
  return new Date(date).toLocaleDateString(locale, options);
};

// ------------------------------------------------------------
// Formats a YYYY-MM-DD date key into a more human-friendly format like "DD.MM.YYYY"
// ------------------------------------------------------------
export const formatDateKey = (dateKey: string): string => {
  const [y, m, d] = dateKey.split('-');
  return `${d}.${m}.${y}`;
};

// ------------------------------------------------------------
// Formats a date key in full (e.g. "E Hënë, 08 Shkurt 2027")
// Words are capitalized, but not the Macedonian year mark ("2027 г.")
// ------------------------------------------------------------
export const formatDateKeyLong = (dateKey: string, locale: string): string => {
  return formatDate(keyToDate(dateKey), locale, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    .replace(/^\p{L}|\s\p{L}(?!\.)/gu, c => c.toUpperCase());
};

// ------------------------------------------------------------
// Formats a timestamp as date and time with dots, the same in every language (e.g. "07.12.2026, 21:28:02"); null stays null
// ------------------------------------------------------------
// Overloads (types only, one body): a number gives a string, only a null input gives null
export function formatDateAndTime(time: number): string;
export function formatDateAndTime(time: number | null): string | null;
export function formatDateAndTime(time: number | null): string | null {
  if (time === null) {
    return null;
  }
  // de-DE gives dots and 24 h
  return new Date(time).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
