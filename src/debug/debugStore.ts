import { mmkvStorage } from "@/store/storage";
import { HolidayName } from "@/types/holiday.types";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// ------------------------------------------------------------
// Debug-only store backing the Debug Panel toggles.
// forceStoreUpdateOnLaunch, adsEnabled and debugModeEnabled persist across reloads; the rest reset to OFF.
// ------------------------------------------------------------

export type StoreUpdatePreview = "idle" | "upToDate" | "error";
export type SupporterPreview = "idle" | "canBuy" | "pending" | "unreachable" | "giftPending" | "supporter";

interface DebugState {
  debugModeEnabled: boolean;
  forceHoliday: HolidayName | null;
  forceRamadanDay: number;  // 0 = off, else the previewed day
  forceFriday: boolean;
  forceQuranPlaying: boolean;
  forcePrayersOutdated: boolean;
  forceLocationChange: boolean;
  forceNoPrayerTimes: boolean;
  forceStoreUpdateOnLaunch: boolean;
  adsEnabled: boolean;
  storeUpdatePreview: StoreUpdatePreview;
  supporterPreview: SupporterPreview;
  forceSupporterGift: boolean;
  forceSupporterBanner: boolean;
  isReady: boolean;
  toggleHoliday: (name: HolidayName) => void;
  toggleRamadanDay: (day: number) => void;
  toggleFriday: () => void;
  toggleQuranPlaying: () => void;
  togglePrayersOutdated: () => void;
  toggleLocationChange: () => void;
  toggleNoPrayerTimes: () => void;
  toggleStoreUpdateOnLaunch: () => void;
  toggleAds: () => void;
  toggleDebugMode: () => void;
  setStoreUpdatePreview: (value: StoreUpdatePreview) => void;
  setSupporterPreview: (value: SupporterPreview) => void;
  toggleSupporterGift: () => void;
  toggleSupporterBanner: () => void;
}

export const useDebugStore = create<DebugState>()(
  persist(
    (set) => ({
      debugModeEnabled: false,
      forceHoliday: null,
      forceRamadanDay: 0,
      forceFriday: false,
      forceQuranPlaying: false,
      forcePrayersOutdated: false,
      forceLocationChange: false,
      forceNoPrayerTimes: false,
      forceStoreUpdateOnLaunch: false,
      adsEnabled: true,
      storeUpdatePreview: "idle",
      supporterPreview: "idle",
      forceSupporterGift: false,
      forceSupporterBanner: false,
      isReady: false,

      // Same holiday again turns it off; another one replaces it
      toggleHoliday: (name) => set((s) => ({ forceHoliday: s.forceHoliday === name ? null : name })),
      // Same day again turns it off; another day replaces it
      toggleRamadanDay: (day) => set((s) => ({ forceRamadanDay: s.forceRamadanDay === day ? 0 : day })),
      toggleFriday: () => set((s) => ({ forceFriday: !s.forceFriday })),
      toggleQuranPlaying: () => set((s) => ({ forceQuranPlaying: !s.forceQuranPlaying })),
      togglePrayersOutdated: () => set((s) => ({ forcePrayersOutdated: !s.forcePrayersOutdated })),
      toggleLocationChange: () => set((s) => ({ forceLocationChange: !s.forceLocationChange })),
      toggleNoPrayerTimes: () => set((s) => ({ forceNoPrayerTimes: !s.forceNoPrayerTimes })),
      toggleStoreUpdateOnLaunch: () => set((s) => ({ forceStoreUpdateOnLaunch: !s.forceStoreUpdateOnLaunch })),
      toggleAds: () => set((s) => ({ adsEnabled: !s.adsEnabled })),
      toggleDebugMode: () => set((s) => ({ debugModeEnabled: !s.debugModeEnabled })),
      setStoreUpdatePreview: (value) => set({ storeUpdatePreview: value }),
      setSupporterPreview: (value) => set({ supporterPreview: value }),
      toggleSupporterGift: () => set((s) => ({ forceSupporterGift: !s.forceSupporterGift })),
      toggleSupporterBanner: () => set((s) => ({ forceSupporterBanner: !s.forceSupporterBanner })),
    }),
    {
      name: "debug-storage",
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        debugModeEnabled: state.debugModeEnabled,
        forceStoreUpdateOnLaunch: state.forceStoreUpdateOnLaunch,
        adsEnabled: state.adsEnabled,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isReady = true;
        }
      },
    }
  )
);
