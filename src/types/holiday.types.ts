// Holiday types
export type HolidayName =
  | "hijri_new_year"
  | "ashura"
  | "regaib"
  | "isra_miraj"
  | "laylat_baraat"
  | "ramadan_start"
  | "laylat_qadr"
  | "eid_fitr"
  | "arafah"
  | "eid_adha";

export type HijriDate = { month: number; day: number };

export type HolidayConfig = { showFromDays: number; reminderDaysBefore: number };

// Normalized once in the service: { ramadan_start: ["2027-02-08", "2028-01-28"], ... }
export type YearlyHolidays = Partial<Record<HolidayName, string[]>>;

export interface UpcomingHoliday {
  name: HolidayName;
  gregorianDate: string;
  daysUntil: number; // always >= 1, never 0
}

// Ramazani header: countdown before, day count during
export type RamadanStatus = { startDate: string; eidDate: string; length: number } & (
  | { phase: "before"; daysUntil: number }
  | { phase: "during"; day: number }
);

// Metadata for icons and colors
export type HolidayMeta = {
  icon: string;
  size: number;
  color: string;
};

// All known holidays with their Hijri dates a
export const ALL_HOLIDAYS: HolidayName[] = [
  "hijri_new_year",
  "ashura",
  "regaib",
  "isra_miraj",
  "laylat_baraat",
  "ramadan_start",
  "laylat_qadr",
  "eid_fitr",
  "arafah",
  "eid_adha",
];

// The 4 surfaced on the HomeScreen card + notifications
export const UPCOMING_HOLIDAYS: HolidayName[] = [
  "ramadan_start",
  "laylat_qadr",
  "eid_fitr",
  "eid_adha",
];

// Hijri date for each holiday
export const HOLIDAY_HIJRI_DATES: Record<HolidayName, HijriDate> = {
  hijri_new_year: { month: 1, day: 1 },
  ashura: { month: 1, day: 10 },
  regaib: { month: 7, day: 1 }, // start of Rajab, see getRegaibDate
  isra_miraj: { month: 7, day: 27 },
  laylat_baraat: { month: 8, day: 15 },
  ramadan_start: { month: 9, day: 1 },
  laylat_qadr: { month: 9, day: 27 },
  eid_fitr: { month: 10, day: 1 },
  arafah: { month: 12, day: 9 },
  eid_adha: { month: 12, day: 10 },
};

// Display & notification behavior for each holiday
export const HOLIDAY_CONFIG: Record<HolidayName, HolidayConfig> = {
  hijri_new_year: { showFromDays: 3, reminderDaysBefore: 1 },
  ashura: { showFromDays: 3, reminderDaysBefore: 1 },
  regaib: { showFromDays: 3, reminderDaysBefore: 1 },
  isra_miraj: { showFromDays: 3, reminderDaysBefore: 1 },
  laylat_baraat: { showFromDays: 3, reminderDaysBefore: 1 },
  ramadan_start: { showFromDays: 7, reminderDaysBefore: 3 },
  laylat_qadr: { showFromDays: 3, reminderDaysBefore: 1 },
  eid_fitr: { showFromDays: 7, reminderDaysBefore: 2 },
  arafah: { showFromDays: 3, reminderDaysBefore: 1 },
  eid_adha: { showFromDays: 7, reminderDaysBefore: 2 },
};

// Time of day for holiday reminders (reminderDaysBefore days before, at this time)
export const HOLIDAY_REMINDER_HOUR = 9;
export const HOLIDAY_REMINDER_MINUTE = 0;

// Icon, size and accent color per holiday
export const HOLIDAY_META: Record<HolidayName, HolidayMeta> = {
  hijri_new_year: { icon: 'calendar-star', size: 30, color: 'orange' },
  ashura: { icon: 'water-outline', size: 30, color: 'teal' },
  regaib: { icon: 'star-outline', size: 30, color: 'violet' },
  isra_miraj: { icon: 'shimmer', size: 30, color: 'indigo' },
  laylat_baraat: { icon: 'moon-new', size: 30, color: 'info' },
  ramadan_start: { icon: 'star-crescent', size: 30, color: 'islamicGreen' },
  laylat_qadr: { icon: 'book-outline', size: 30, color: 'gold' },
  eid_fitr: { icon: 'creation-outline', size: 30, color: 'secondary' },
  arafah: { icon: 'nature-people', size: 30, color: 'brown' },
  eid_adha: { icon: 'sheep', size: 30, color: 'accent' },
};
