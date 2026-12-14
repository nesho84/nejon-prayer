import { getUserLocation, hasLocationChanged } from '@/services/locationService';
import { getYearlyPrayerTimes } from '@/services/prayersService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useLanguageStore } from '@/store/languageStore';
import { useLocationStore } from '@/store/locationStore';
import { mmkvStorage } from '@/store/storage';
import { Cords } from '@/types/location.types';
import { PrayerTimes, YearlyPrayerTimes } from '@/types/prayer.types';
import { toDateKey } from '@/utils/datetime';
import * as Sentry from '@sentry/react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface PrayersState {
  prayerTimes: PrayerTimes | null;
  prayerTimesDate: string | null;
  prayersError: string | null;
  prayersOutdated: boolean;
  showOutdatedWarning: boolean;    // last fetch over 30 days ago — Settings shows its outdated warning
  lastFetchedDate: string | null;  // display text, en-GB
  lastFetchedAt: number | null;    // ms epoch of the last API fetch
  isLoading: boolean;
  isReady: boolean;
  yearlyPrayerTimes: YearlyPrayerTimes | null;
  fetchedYear: number | null;
  fetchedCountry: string | null;  // country code the saved year was downloaded for (it picks the calculation method)
  fetchedLocation: Cords | null;  // position the saved year was downloaded for
  loadPrayerTimes: (forceDownload?: boolean) => Promise<void>;
  reloadPrayerTimes: () => Promise<void>;
  retryPrayerTimes: () => Promise<void>;
}

// Offline/timeout or the API server down (5xx): expected, not a bug
const EXPECTED_FETCH_ERROR = /fetch failed:|HTTP error! status: 5\d\d/;

// Last fetch older than this → Settings asks to reload (the API sometimes corrects its times)
const OUTDATED_WARNING_MS = 30 * 24 * 60 * 60 * 1000;

export const usePrayersStore = create<PrayersState>()(
  persist(
    (set, get) => ({
      prayerTimes: null,
      prayerTimesDate: null,
      prayersError: null,
      prayersOutdated: false,
      showOutdatedWarning: false,
      lastFetchedDate: null,
      lastFetchedAt: null,
      isLoading: false,
      isReady: false,
      yearlyPrayerTimes: null,
      fetchedYear: null,
      fetchedCountry: null,
      fetchedLocation: null,

      // Load prayer times (uses existing location). forceDownload skips this year's saved times
      loadPrayerTimes: async (forceDownload = false) => {
        set({ prayersError: null, prayersOutdated: false, showOutdatedWarning: false });
        const location = useLocationStore.getState().location;

        try {
          const internetConnection = useDeviceSettingsStore.getState().internetConnection;
          const tr = useLanguageStore.getState().tr;

          // Validate location first
          if (!location) {
            set({ prayerTimes: null, prayerTimesDate: null, prayersError: tr.labels.locationSet });
            return;
          }

          // A position found offline has no country yet: look it up before choosing the calculation method
          if (internetConnection && useLocationStore.getState().timeZone?.offline) {
            set({ isLoading: true });
            await useLocationStore.getState().refreshAddress();
          }
          // Still unknown (lookup failed): keep the saved year's country, not the general method
          const countryCode = useLocationStore.getState().timeZone?.countryCode || get().fetchedCountry || "";

          // Compute today's date key
          const now = new Date();
          const currentYear = now.getFullYear();
          const todayKey = toDateKey(now);

          const { yearlyPrayerTimes, fetchedYear, fetchedCountry, fetchedLocation, lastFetchedAt } = get();
          // False after Update Location offline: the saved year belongs to the old location
          const sameLocation = fetchedLocation?.latitude === location.latitude && fetchedLocation?.longitude === location.longitude;

          // Already have data for this year — derive today's times locally
          // @Edge Case (Dec 31): this early return never fetches next year, so "tomorrow" (Jan 1)
          // has no data and Jan 1 notifications use Dec 31 times until the first online reload.
          // A year downloaded for another country or place (or before they were known) is downloaded again
          if (!forceDownload && yearlyPrayerTimes && fetchedYear === currentYear && fetchedCountry === countryCode && sameLocation) {
            const todaysTimes = yearlyPrayerTimes[todayKey] ?? null;
            if (todaysTimes) {
              set({
                prayerTimes: todaysTimes,
                prayerTimesDate: todayKey,
                prayersOutdated: false,
                showOutdatedWarning: lastFetchedAt === null || Date.now() - lastFetchedAt > OUTDATED_WARNING_MS,
              });
              console.log('💾 [prayersStore] Prayer times loaded from storage');
              return;
            }
          }

          // Slow path: need a network fetch — show loading indicator
          set({ isLoading: true });

          // ONLINE: Need to fetch — first time, new year, or cache miss
          if (internetConnection) {
            try {
              const yearly = await getYearlyPrayerTimes(location, currentYear, countryCode);

              // The location changed during the download (Settings refresh): the newer load writes instead
              if (useLocationStore.getState().location !== location) {
                return;
              }

              set({
                yearlyPrayerTimes: yearly,
                fetchedYear: currentYear,
                fetchedCountry: countryCode,
                fetchedLocation: location,
                prayerTimes: yearly[todayKey] ?? null,
                prayerTimesDate: todayKey,
                lastFetchedDate: new Date().toLocaleString('en-GB'),
                lastFetchedAt: Date.now(),
                prayersOutdated: false,
              });

              console.log('🌐 [prayersStore] Yearly prayer times fetched&loaded from API');
              return;
            } catch (err) {
              console.warn("⚠️ Failed to fetch yearly prayer times:", err);
              if (!EXPECTED_FETCH_ERROR.test(String(err))) {
                Sentry.captureException(err);
              }
              // Same as above: saved data must not overwrite what a load for the new location wrote
              if (useLocationStore.getState().location !== location) {
                return;
              }
            }
          }

          // OFFLINE: Fallback to saved data if fetch failed. Data from an older year has no
          // entry for today, so use the same day of that year (times move only a minute or two)
          if (yearlyPrayerTimes) {
            const savedDayKey = toDateKey(new Date(fetchedYear ?? currentYear, now.getMonth(), now.getDate()));
            set({
              prayerTimes: yearlyPrayerTimes[todayKey] ?? yearlyPrayerTimes[savedDayKey] ?? null,
              prayerTimesDate: todayKey,
              // Another place's times also get the warning; a year saved before the place was stored does not
              prayersOutdated: fetchedYear !== currentYear || (fetchedLocation !== null && !sameLocation),
            });
            console.log('💾 [prayersStore] Offline — using storage yearly data');
            return;
          }

          // No data at all
          set({
            prayerTimes: null,
            prayerTimesDate: null,
            prayersError: !internetConnection ? tr.labels.noInternet : tr.labels.prayersError,
          });

        } catch (err: unknown) {
          console.warn("⚠️ Failed to load prayer times:", err);
          Sentry.captureException(err);
          set({ prayersError: err instanceof Error ? err.message : "An unexpected error occurred." });
        } finally {
          // A load dropped for an old location leaves the spinner to the newer load
          if (useLocationStore.getState().location === location) {
            set({ isLoading: false });
          }
        }
      },

      // Reload prayer times (requests location first, then fetches fresh yearly data)
      reloadPrayerTimes: async () => {
        set({ isLoading: true });

        const tr = useLanguageStore.getState().tr;

        try {
          const newLocation = await getUserLocation(tr);

          if (!newLocation) {
            console.log("📍 [prayersStore] Location denied or unavailable, cannot load prayer times");
            return;
          }

          if (!hasLocationChanged(useLocationStore.getState(), newLocation)) {
            console.log('📍 [prayersStore] Location unchanged — skipping save');
          } else {
            useLocationStore.getState().setLocation(
              newLocation.location,
              newLocation.fullAddress,
              newLocation.timeZone
            );
            console.log("📍 [prayersStore] Location updated to:", newLocation.location);
          }
          // The saved location is current now, so the "you have moved" warning is stale
          useLocationStore.getState().resetLocationCheck();

          await get().loadPrayerTimes(true);

        } catch (err) {
          console.error('❌ [prayersStore] Location error:', err);
          Sentry.captureException(err);
          set({ prayersError: tr.labels.locationError });
        } finally {
          set({ isLoading: false });
        }
      },

      // Retry from the no-data UI — no location: ask for GPS first (reload would
      // overwrite a manually set location otherwise); else load (storage → API)
      retryPrayerTimes: async () => {
        if (useLocationStore.getState().location) {
          await get().loadPrayerTimes();
          return;
        }
        await get().reloadPrayerTimes();
      },

    }),
    {
      name: 'prayers-storage-v4',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        prayerTimes: state.prayerTimes,
        prayerTimesDate: state.prayerTimesDate,
        lastFetchedDate: state.lastFetchedDate,
        lastFetchedAt: state.lastFetchedAt,
        yearlyPrayerTimes: state.yearlyPrayerTimes,
        fetchedYear: state.fetchedYear,
        fetchedCountry: state.fetchedCountry,
        fetchedLocation: state.fetchedLocation,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isReady = true;
        }
      },
    }
  )
);
