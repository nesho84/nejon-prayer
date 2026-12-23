import { useDeviceSettingsStore } from '@/store/deviceSettingsStore';
import { useHolidaysStore } from '@/store/holidaysStore';
import { useEffect } from 'react';

export function useHolidaysSync() {
  // Wait for device settings to finish their first sync, so internetConnection
  // is accurate before we attempt to fetch.
  const deviceSettingsReady = useDeviceSettingsStore((state) => state.isReady);
  const internetConnection = useDeviceSettingsStore((state) => state.internetConnection);
  const holidaysReady = useHolidaysStore((state) => state.isReady);

  // ------------------------------------------------------------
  // Fetch Islamic holiday dates once per year on app start,
  // or when the internet comes back
  // The fetchedYear guard in the store prevents unnecessary refetches
  // ------------------------------------------------------------
  useEffect(() => {
    if (!deviceSettingsReady || !holidaysReady) return;

    useHolidaysStore.getState().loadHolidays();

  }, [deviceSettingsReady, holidaysReady, internetConnection]);
}
