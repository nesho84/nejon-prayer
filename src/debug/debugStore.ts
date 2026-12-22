import { mmkvStorage } from "@/store/storage";
import { HolidayName } from "@/types/holiday.types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// ------------------------------------------------------------
// Debug-only store backing the Debug Panel toggles.
// forceStoreUpdateOnLaunch, adsEnabled, debugModeEnabled and openSections persist across reloads; the rest reset to OFF.
// Turning debug mode off turns every switch off, except Ads.
// ------------------------------------------------------------

// The debug sheet's sections, in order
const DEBUG_SECTIONS = [
  "App", "Onboarding", "Prayers", "Qibla", "Settings", "Quran", "Islamic Holidays", "Feedback",
  "Supporter (Play Billing)", "Auto Modals", "Notifications",
] as const;

export type DebugSectionTitle = typeof DEBUG_SECTIONS[number];
export type StoreUpdatePreview = "idle" | "upToDate" | "error";
// One spot on Home/Settings, so one at a time. "month" is Settings only
export type OutdatedPreview = "outdated" | "month";
// Why Home has no prayer times: the same keys as prayersError
export type NoTimesPreview = "locationSet" | "prayersDownloadOffline" | "locationError" | "prayersError" | "prayersLoadError";
// Errors, warnings and results of the other screens, one at a time
export type ErrorPreview =
  | "noCompass" | "noQiblaLocation" | "holdFlat" | "calibrate" | "electronics"  // Qibla
  | "settingsNotRead" | "updateDone" | "updateFailed" | "updateOffline"          // Settings
  | "noSurahs" | "noTranslation" | "audioFailed"                                 // Quran
  | "noHolidayDates"                                                             // Islamic Holidays
  | "onboardingLocation";                                                        // Onboarding
export type SupporterPreview = "idle" | "canBuy" | "pending" | "unreachable" | "giftPending" | "supporter";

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
  storeUpdatePreview: "idle",
  supporterPreview: "idle",
  forceSupporterGift: false,
  forceSupporterBanner: false,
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
  forceNoPrayerTimes: NoTimesPreview | null;
  forceSheetNoTimes: boolean;
  forceError: ErrorPreview | null;
  forceStoreUpdateOnLaunch: boolean;
  adsEnabled: boolean;
  storeUpdatePreview: StoreUpdatePreview;
  supporterPreview: SupporterPreview;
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
  toggleNoPrayerTimes: (value: NoTimesPreview) => void;
  toggleSheetNoTimes: () => void;
  toggleError: (value: ErrorPreview) => void;
  toggleStoreUpdateOnLaunch: () => void;
  toggleAds: () => void;
  toggleDebugMode: () => void;
  setStoreUpdatePreview: (value: StoreUpdatePreview) => void;
  setSupporterPreview: (value: SupporterPreview) => void;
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
      // Same day again turns it off; another day replaces it
      toggleRamadanDay: (day) => set((s) => ({ forceRamadanDay: s.forceRamadanDay === day ? 0 : day })),
      toggleFriday: () => set((s) => ({ forceFriday: !s.forceFriday })),
      toggleQuranPlaying: () => set((s) => ({ forceQuranPlaying: !s.forceQuranPlaying })),
      // Same message again turns it off; another one replaces it
      toggleOutdated: (value) => set((s) => ({ forceOutdated: s.forceOutdated === value ? null : value })),
      toggleLocationChange: () => set((s) => ({ forceLocationChange: !s.forceLocationChange })),
      toggleNoPlaceName: () => set((s) => ({ forceNoPlaceName: !s.forceNoPlaceName })),
      toggleNoPrayerTimes: (value) => set((s) => ({ forceNoPrayerTimes: s.forceNoPrayerTimes === value ? null : value })),
      toggleSheetNoTimes: () => set((s) => ({ forceSheetNoTimes: !s.forceSheetNoTimes })),
      toggleError: (value) => set((s) => ({ forceError: s.forceError === value ? null : value })),
      toggleStoreUpdateOnLaunch: () => set((s) => ({ forceStoreUpdateOnLaunch: !s.forceStoreUpdateOnLaunch })),
      toggleAds: () => set((s) => ({ adsEnabled: !s.adsEnabled })),
      // Off: every switch goes back off
      toggleDebugMode: () => set((s) => (s.debugModeEnabled
        ? { debugModeEnabled: false, ...SWITCHES_OFF }
        : { debugModeEnabled: true })),
      setStoreUpdatePreview: (value) => set({ storeUpdatePreview: value }),
      setSupporterPreview: (value) => set({ supporterPreview: value }),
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
