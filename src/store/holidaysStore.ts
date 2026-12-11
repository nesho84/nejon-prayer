import { getYearlyHolidays } from '@/services/holidaysService';
import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { mmkvStorage } from '@/store/storage';
import { ALL_HOLIDAYS, HolidayName, YearlyHolidays } from '@/types/holiday.types';
import * as Sentry from '@sentry/react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface HolidaysState {
  yearlyHolidays: YearlyHolidays | null;
  originalDates: Partial<Record<HolidayName, Record<string, string>>>; // per holiday: changed date → calendar date
  fetchedYear: number | null;
  isLoading: boolean;
  isReady: boolean;
  loadHolidays: () => Promise<void>;
  setHolidayDate: (name: HolidayName, oldDate: string, newDate: string) => void;
}

// Offline/timeout or the API server down (5xx): expected, not a bug
const EXPECTED_FETCH_ERROR = /fetch failed:|HTTP error! status: 5\d\d/;

export const useHolidaysStore = create<HolidaysState>()(
  persist(
    (set, get) => ({
      yearlyHolidays: null,
      originalDates: {},
      fetchedYear: null,
      isLoading: false,
      isReady: false,

      // Load all known holidays — once per year
      loadHolidays: async () => {
        // Already downloading — skip
        if (get().isLoading) return;

        try {
          const internetConnection = useDeviceSettingsStore.getState().internetConnection;

          // Compute current year
          const now = new Date();
          const currentYear = now.getFullYear();

          const { yearlyHolidays, fetchedYear } = get();

          // Already fetched for this year — skip
          if (yearlyHolidays && fetchedYear === currentYear) {
            console.log('💾 [holidaysStore] Holidays loaded from storage');
            return;
          }

          // OFFLINE: No internet connection — use cached data if available
          if (!internetConnection) {
            console.log('💾 [holidaysStore] Offline — using storage holidays');
            return;
          }

          // Slow path: need a network fetch — show loading indicator
          set({ isLoading: true });

          // ONLINE: Need to fetch — first time, new year, or cache miss
          try {
            const { holidays, complete } = await getYearlyHolidays();

            // Incomplete download: keep the saved dates, try again later
            if (!complete && yearlyHolidays) {
              return;
            }

            // Put the user's changed dates back
            const { originalDates } = get();
            for (const name of ALL_HOLIDAYS) {
              for (const [newDate, calendarDate] of Object.entries(originalDates[name] ?? {})) {
                holidays[name] = holidays[name]?.map((date) => (date === calendarDate ? newDate : date));
              }
            }

            set({
              yearlyHolidays: holidays,
              // Only lock the year on a complete fetch; partial results stay
              // visible but trigger a refetch on the next launch
              fetchedYear: complete ? currentYear : null,
            });

            console.log('🌐 [holidaysStore] Yearly holidays fetched & stored');
          } catch (err) {
            console.warn('⚠️ [holidaysStore] Failed to fetch yearly holidays:', err);
            if (!EXPECTED_FETCH_ERROR.test(String(err))) {
              Sentry.captureException(err);
            }
          }

        } catch (err: unknown) {
          console.warn('❌ [holidaysStore] Failed to load holidays:', err);
          Sentry.captureException(err);
        } finally {
          set({ isLoading: false });
        }
      },

      // Change the date of one holiday
      setHolidayDate: (name, oldDate, newDate) => set((state) => {
        // Only the latest change of a date stays saved
        const { [oldDate]: calendarDate = oldDate, ...otherDates } = state.originalDates[name] ?? {};

        return {
          yearlyHolidays: {
            ...state.yearlyHolidays,
            [name]: state.yearlyHolidays?.[name]?.map((date) => (date === oldDate ? newDate : date)),
          },
          originalDates: { ...state.originalDates, [name]: { ...otherDates, [newDate]: calendarDate } },
        };
      }),
    }),
    {
      name: 'holidays-storage-v2',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        yearlyHolidays: state.yearlyHolidays,
        originalDates: state.originalDates,
        fetchedYear: state.fetchedYear,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isReady = true;
        }
      },
    }
  )
);
