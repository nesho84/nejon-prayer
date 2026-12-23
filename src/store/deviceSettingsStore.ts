import NetInfo from "@react-native-community/netinfo";
import * as Location from "expo-location";
import notifee, { AndroidNotificationSetting, AuthorizationStatus } from 'react-native-notify-kit';
import { create } from "zustand";

interface DeviceSettingsState {
  internetConnection: boolean;
  locationServices: boolean; // the phone's location switch
  locationPermission: boolean; // the app may use location
  notificationPermission: boolean;
  batteryOptimization: boolean;
  alarmPermission: boolean;
  isReady: boolean;
  deviceSettingsError: string | null;
  syncDeviceSettings: () => Promise<void>;
}

export const useDeviceSettingsStore = create<DeviceSettingsState>((set, get) => ({
  locationServices: false,
  locationPermission: false,
  internetConnection: false,
  notificationPermission: false,
  alarmPermission: false,
  batteryOptimization: true,

  deviceSettingsError: null,
  isReady: false,

  // Sync device settings (Android-only checks resolve to safe defaults on iOS)
  syncDeviceSettings: async () => {
    try {
      // Fetch all device settings in parallel
      const [
        locationEnabled,
        locationAccess,
        netInfo,
        notifeeSettings,
        batteryOptimizationEnabled
      ] = await Promise.all([
        Location.hasServicesEnabledAsync(), // locationEnabled
        Location.getForegroundPermissionsAsync(), // locationAccess
        NetInfo.fetch(), // netInfo (object with isConnected and isInternetReachable)
        notifee.getNotificationSettings(), // notifeeSettings
        notifee.isBatteryOptimizationEnabled(), // batteryOptimizationEnabled (always false on iOS)
      ]);

      // Derive individual settings from results
      const internetEnabled = !!(netInfo.isConnected && netInfo.isInternetReachable);
      const notificationsEnabled = notifeeSettings.authorizationStatus === AuthorizationStatus.AUTHORIZED;
      const alarmEnabled = notifeeSettings.android?.alarm === AndroidNotificationSetting.ENABLED;


      // Create a new settings object (a success also clears an earlier failure)
      const newSettings = {
        locationServices: locationEnabled,
        locationPermission: locationAccess.status === "granted",
        internetConnection: internetEnabled,
        notificationPermission: notificationsEnabled,
        alarmPermission: alarmEnabled,
        batteryOptimization: batteryOptimizationEnabled,
        deviceSettingsError: null,
      };

      // Only update if something changed
      const currentSettings = get();
      const hasChanged =
        currentSettings.locationServices !== newSettings.locationServices ||
        currentSettings.locationPermission !== newSettings.locationPermission ||
        currentSettings.internetConnection !== newSettings.internetConnection ||
        currentSettings.notificationPermission !== newSettings.notificationPermission ||
        currentSettings.alarmPermission !== newSettings.alarmPermission ||
        currentSettings.batteryOptimization !== newSettings.batteryOptimization ||
        currentSettings.deviceSettingsError !== newSettings.deviceSettingsError;

      if (hasChanged) {
        set(newSettings);
        // console.log('📱 Device settings synced:', JSON.stringify(newSettings, null, 2));
      }
    } catch (err: unknown) {
      console.warn('❌ Failed to sync device settings:', err);
      set({ deviceSettingsError: err instanceof Error ? err.message : 'Failed to sync device settings' });
    } finally {
      set({ isReady: true });
    }
  },
}));
