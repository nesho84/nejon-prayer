import { mmkvStorage } from "@/store/storage";
import { HolidayName } from "@/types/holiday.types";
import { PrayersError } from "@/types/prayer.types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// ------------------------------------------------------------
// Debug-only store backing the Debug Panel toggles.
// forceStoreUpdateOnLaunch, adsEnabled, debugModeEnabled and openSections persist across reloads; the rest reset to OFF.
// Turning debug mode off turns every switch off, except Ads.
// ------------------------------------------------------------

// The debug sheet's sections, in order
const DEBUG_SECTIONS = [
  "App", "Onboarding", "Location", "Prayer Times", "Prayer Tracking", "Qibla", "Settings", "Quran", "Islamic Holidays", "Store Update", "Feedback",
  "Supporter (Play Billing)", "Auto Modals", "Notifications",
] as const;

export type DebugSectionTitle = typeof DEBUG_SECTIONS[number];
export type StoreUpdatePreview = "upToDate" | "error";
// One spot on Home/Settings, so one at a time. "month" is Settings only
export type OutdatedPreview = "outdated" | "month";
// Errors, warnings and results of the other screens, one at a time
export type ErrorPreview =
  | "noCompass" | "noQiblaLocation" | "holdFlat" | "calibrate" | "electronics"  // Qibla
  | "settingsNotRead"                                                            // Settings
  | "locationDone" | "locationFailed" | "locationOffline"                        // Location (Settings badges)
  | "timesDone" | "timesFailed" | "timesOffline"                                 // Prayer Times (Settings badges)
  | "noSurahs" | "noTranslation" | "audioFailed"                                 // Quran
  | "noHolidayDates"                                                             // Islamic Holidays
  | "onboardingLocation";                                                        // Onboarding
export type SupporterPreview = "canBuy" | "pending" | "unreachable" | "giftPending" | "supporter";

// Every switch off: the start, and what turning debug mode off goes back to.
// Ads and the open sections are not in it: they keep what you set
const SWITCHES_OFF = {
  forceHoliday: null,
  forceRamadanDay: 0,
  forceFriday: false,
  forceQuranPlaying: false,
  forceOutdated: null,
  forceLocationChange: false,
  forceNoPlaceName: false,
  forceNoPrayerTimes: null,
  forceSheetNoTimes: false,
  forceError: null,
  forceStoreUpdateOnLaunch: false,
  forceStoreUpdate: null,
  forceSupporter: null,
  forceSupporterGift: false,
  forceSupporterBanner: false,
} as const;

// Home and Settings show one notice, so its switches go one at a time
const NOTICES_OFF = {
  forceNoPrayerTimes: null,
  forceLocationChange: false,
  forceNoPlaceName: false,
  forceOutdated: null,
} as const;

interface DebugState {
  debugModeEnabled: boolean;
  forceHoliday: HolidayName | null;
  forceRamadanDay: number;  // 0 = off, else the previewed day
  forceFriday: boolean;
  forceQuranPlaying: boolean;
  forceOutdated: OutdatedPreview | null;
  forceLocationChange: boolean;
  forceNoPlaceName: boolean;
  forceNoPrayerTimes: PrayersError | null;
  forceSheetNoTimes: boolean;
  forceError: ErrorPreview | null;
  forceStoreUpdateOnLaunch: boolean;
  adsEnabled: boolean;
  forceStoreUpdate: StoreUpdatePreview | null;
  forceSupporter: SupporterPreview | null;
  forceSupporterGift: boolean;
  forceSupporterBanner: boolean;
  openSections: DebugSectionTitle[];  // Sections that are open in the debug sheet
  isReady: boolean;
  toggleHoliday: (name: HolidayName) => void;
  toggleRamadanDay: (day: number) => void;
  toggleFriday: () => void;
  toggleQuranPlaying: () => void;
  toggleOutdated: (value: OutdatedPreview) => void;
  toggleLocationChange: () => void;
  toggleNoPlaceName: () => void;
  toggleNoPrayerTimes: (value: PrayersError) => void;
  toggleSheetNoTimes: () => void;
  toggleError: (value: ErrorPreview) => void;
  toggleStoreUpdateOnLaunch: () => void;
  toggleAds: () => void;
  toggleDebugMode: () => void;
  toggleStoreUpdate: (value: StoreUpdatePreview) => void;
  toggleSupporter: (value: SupporterPreview) => void;
  toggleSupporterGift: () => void;
  toggleSupporterBanner: () => void;
  toggleSection: (title: DebugSectionTitle) => void;
  toggleAllSections: () => void;
}

export const useDebugStore = create<DebugState>()(
  persist(
    (set) => ({
      debugModeEnabled: false,
      ...SWITCHES_OFF,
      adsEnabled: true,
      openSections: [],
      isReady: false,

      // Same holiday again turns it off; another one replaces it
      toggleHoliday: (name) => set((s) => ({ forceHoliday: s.forceHoliday === name ? null : name })),
      // Same day again turns it off; another day replaces it. Home without times has no Ramadan card or Friday badge
      toggleRamadanDay: (day) => set((s) => ({ forceNoPrayerTimes: null, forceRamadanDay: s.forceRamadanDay === day ? 0 : day })),
      toggleFriday: () => set((s) => ({ forceNoPrayerTimes: null, forceFriday: !s.forceFriday })),
      toggleQuranPlaying: () => set((s) => ({ forceQuranPlaying: !s.forceQuranPlaying })),
      // Same message again turns it off; another one replaces it
      toggleOutdated: (value) => set((s) => ({ ...NOTICES_OFF, forceOutdated: s.forceOutdated === value ? null : value })),
      toggleLocationChange: () => set((s) => ({ ...NOTICES_OFF, forceLocationChange: !s.forceLocationChange })),
      toggleNoPlaceName: () => set((s) => ({ ...NOTICES_OFF, forceNoPlaceName: !s.forceNoPlaceName })),
      toggleNoPrayerTimes: (value) => set((s) => ({
        ...NOTICES_OFF,
        forceRamadanDay: 0,
        forceFriday: false,
        forceNoPrayerTimes: s.forceNoPrayerTimes === value ? null : value,
      })),
      toggleSheetNoTimes: () => set((s) => ({ forceSheetNoTimes: !s.forceSheetNoTimes })),
      toggleError: (value) => set((s) => ({ forceError: s.forceError === value ? null : value })),
      toggleStoreUpdateOnLaunch: () => set((s) => ({ forceStoreUpdateOnLaunch: !s.forceStoreUpdateOnLaunch })),
      toggleAds: () => set((s) => ({ adsEnabled: !s.adsEnabled })),
      // Off: every switch goes back off
      toggleDebugMode: () => set((s) => (s.debugModeEnabled
        ? { debugModeEnabled: false, ...SWITCHES_OFF }
        : { debugModeEnabled: true })),
      toggleStoreUpdate: (value) => set((s) => ({ forceStoreUpdate: s.forceStoreUpdate === value ? null : value })),
      toggleSupporter: (value) => set((s) => ({ forceSupporter: s.forceSupporter === value ? null : value })),
      toggleSupporterGift: () => set((s) => ({ forceSupporterGift: !s.forceSupporterGift })),
      toggleSupporterBanner: () => set((s) => ({ forceSupporterBanner: !s.forceSupporterBanner })),
      toggleSection: (title) => set((s) => ({
        openSections: s.openSections.includes(title)
          ? s.openSections.filter((open) => open !== title)
          : [...s.openSections, title],
      })),
      // Any section open: close them all. None open: open them all
      toggleAllSections: () => set((s) => ({ openSections: s.openSections.length > 0 ? [] : [...DEBUG_SECTIONS] })),
    }),
    {
      name: "debug-storage",
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        debugModeEnabled: state.debugModeEnabled,
        forceStoreUpdateOnLaunch: state.forceStoreUpdateOnLaunch,
        adsEnabled: state.adsEnabled,
        openSections: state.openSections,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isReady = true;
        }
      },
    }
  )
);
