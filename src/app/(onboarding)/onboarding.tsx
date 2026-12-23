import AppLayout from "@/components/AppLayout";
import AppLoading from "@/components/AppLoading";
import AppNotice from "@/components/AppNotice";
import CustomPicker from "@/components/CustomPicker";
import StatusBadge from "@/components/StatusBadge";
import { globalStyles, LINE_1PX } from "@/constants/styles";
import { ONBOARDING_TR } from "@/constants/translations/onboarding.tr";
import { useDebugStore } from "@/debug/debugStore";
import { getUserLocation } from "@/services/locationService";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useLanguageStore } from "@/store/languageStore";
import { useLocationStore } from "@/store/locationStore";
import { useOnboardingStore } from "@/store/onboardingStore";
import { useThemeStore } from "@/store/themeStore";
import { Language, LANGUAGES } from "@/types/language.types";
import { openAlarmPermissionSettings, openBatteryOptimizationSettings } from "@/utils/system";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { useRef, useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import notifee, { AuthorizationStatus } from "react-native-notify-kit";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// The last location try on step 2: the step shows it and only the user moves on
type LocationStatus = "found" | "refused" | "failed" | null;

export default function OnboardingScreen() {
  // Stores
  const setOnboarding = useOnboardingStore((state) => state.setOnboarding);
  const theme = useThemeStore((state) => state.theme);
  const language = useLanguageStore((state) => state.language);
  const tr = useLanguageStore((state) => state.tr);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const onboardingTr = ONBOARDING_TR[language] ?? ONBOARDING_TR.en;
  const location = useLocationStore((state) => state.location);
  const fullAddress = useLocationStore((state) => state.fullAddress);
  const timeZone = useLocationStore((state) => state.timeZone);
  const setLocation = useLocationStore((state) => state.setLocation);
  const locationServices = useDeviceSettingsStore((state) => state.locationServices);
  const locationPermission = useDeviceSettingsStore((state) => state.locationPermission);
  const internetConnection = useDeviceSettingsStore((state) => state.internetConnection);
  const notificationPermission = useDeviceSettingsStore((state) => state.notificationPermission);
  const batteryOptimization = useDeviceSettingsStore((state) => state.batteryOptimization);
  const alarmPermission = useDeviceSettingsStore((state) => state.alarmPermission);

  // Local state
  const [localLoading, setLocalLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>(null);

  // DEBUG: force-show the failed location step (Debug Panel toggle), also over a real "found"
  const forceLocationFailed = useDebugStore((state) => state.forceError === "onboardingLocation");
  const shownStatus = forceLocationFailed ? "failed" : locationStatus;

  // Refs for onboarding data
  const languageRef = useRef(language);
  const locationRef = useRef(location);
  const fullAddressRef = useRef(fullAddress);
  const timeZoneRef = useRef(timeZone);

  // Safe area insets
  const insets = useSafeAreaInsets();
  const topInset = insets.top + 4;
  const bottomInset = insets.bottom + 12;

  // ------------------------------------------------------------
  // Handle language
  // ------------------------------------------------------------
  async function handleLanguage(value?: string | number) {
    setLocalLoading(true);
    try {
      // If called with a language value (from picker), update language
      if (value && typeof value === 'string') {
        languageRef.current = value as Language;
        setLanguage(value as Language);
      } else {
        // If called from Next button, proceed to next step
        setStep(2);
      }
    } catch (err) {
      console.error("Language change error:", err);
    } finally {
      setLocalLoading(false);
    }
  }

  // ------------------------------------------------------------
  // Request location permission
  // ------------------------------------------------------------
  async function requestLocation() {
    setLocalLoading(true);
    try {
      // The step shows the offline and failure notices: a modal would stay open after the step moved on
      const newLocation = await getUserLocation(tr, false);

      if (!newLocation) {
        // Location on and allowed: the fix itself failed, so stay and offer a retry and Skip
        await useDeviceSettingsStore.getState().syncDeviceSettings();
        const { locationServices, locationPermission } = useDeviceSettingsStore.getState();
        if (locationServices && locationPermission) {
          setLocationStatus("failed");
          return;
        }
        // Not allowed: the permission modals say why. Off: the step's gold line says it
        console.log("📍 Location not allowed or off: staying, Skip shows");
        setLocationStatus("refused");
        return;
      }

      // Update Refs
      locationRef.current = newLocation.location;
      fullAddressRef.current = newLocation.fullAddress;
      timeZoneRef.current = newLocation.timeZone;

      setLocationStatus("found");
    } catch (err) {
      console.error("❌ Location access error:", err);
    } finally {
      setLocalLoading(false);
    }
  }

  // ------------------------------------------------------------
  // Request notification permission
  // ------------------------------------------------------------
  async function requestNotifications() {
    if (notificationPermission) return; // already granted, nothing to request

    setLocalLoading(true);
    try {
      const settings = await notifee.requestPermission();
      if (settings.authorizationStatus === AuthorizationStatus.DENIED) {
        Alert.alert(tr.labels.notificationsDisabled, tr.labels.notificationsDisabledMessage);
      }
    } catch (err) {
      console.error("❌ Notification access error:", err);
      Alert.alert(tr.labels.error, onboardingTr.notificationsError);
    } finally {
      setLocalLoading(false);
    }
  }

  // ------------------------------------------------------------
  // 🏁 (Finish) Save data and redirect to HomeScreen
  // ------------------------------------------------------------
  async function finishOnboarding() {
    setLocalLoading(true);
    try {
      // Update onboardingStore
      setOnboarding(true);

      // Update locationStore
      setLocation(
        locationRef.current,
        fullAddressRef.current,
        timeZoneRef.current
      );

      // Redirect to HomeScreen
      // Stack.Protected will auto-redirect to (tabs) when onboarding becomes true
    } catch (err) {
      console.error("❌ Onboarding error:", err);
    } finally {
      setLocalLoading(false);
    }
  }

  // ------------------------------------------------------------
  // The location button: Continue once found or allowed, Retry after a failure
  // ------------------------------------------------------------
  function locationButtonLabel() {
    if (shownStatus === "found") {
      return tr.buttons.continue;
    }
    if (shownStatus === "failed") {
      return tr.buttons.retry;
    }
    if (locationServices && locationPermission) {
      return tr.buttons.continue;
    }
    return onboardingTr.allowLocation;
  }

  // Loading state
  if (localLoading) {
    if (internetConnection || step !== 2) {
      return <AppLoading text={tr.labels.loading} />;
    }
    // Finding the location offline: a soft warning why it takes long
    return <AppLoading text={tr.labels.locatingOffline} textColor={theme.amber} style={styles.loading} />;
  }

  // Main Component
  return (
    <AppLayout>
      <ScrollView
        style={[globalStyles.scrollContainer, { backgroundColor: theme.bg }]}
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset, paddingBottom: bottomInset }
        ]}
        showsVerticalScrollIndicator={false}
      >

        {/* Step 1: Language */}
        {step === 1 && (
          <>
            <View style={styles.banner}>
              <Ionicons name="language" size={80} color={theme.primary} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{onboardingTr.languageTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {onboardingTr.languageSubtitle}
            </Text>
            <View style={styles.inputArea}>
              <CustomPicker
                items={LANGUAGES}
                selectedValue={language}
                onValueChange={handleLanguage}
                enabled={!localLoading}
                textColor={theme.text}
                selectedColor={theme.text}
                modalBackgroundColor={theme.card}
                borderColor={theme.divider2}
              />
            </View>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.primary }]}
              onPress={() => handleLanguage()}
            >
              <Text style={[styles.buttonText, { color: theme.white }]}>{onboardingTr.next}</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Step 2: Location */}
        {step === 2 && (
          <>
            <View style={styles.banner}>
              <Ionicons name="location-outline" size={80} color={theme.primary} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{tr.labels.locationAccessTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {onboardingTr.locationSubtitle}
            </Text>
            {shownStatus === "found" && (
              <StatusBadge type="success" message={tr.labels.locationSetDone} style={styles.locationBadge} />
            )}
            {/* Not allowed or off: the step keeps saying it after the modal is closed */}
            {shownStatus === "refused" && (!locationPermission || !locationServices) && (
              <AppNotice
                type="warning"
                variant="static"
                icon={<MaterialDesignIcons name="map-marker-off-outline" size={22} color={theme.accent} />}
                message={locationPermission ? onboardingTr.locationOff : tr.labels.locationDeniedMessage}
                style={styles.locationNotice}
              />
            )}
            {shownStatus === "failed" && (
              <StatusBadge type="error" message={tr.labels.locationError} style={styles.locationBadge} />
            )}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.primary }]}
              onPress={shownStatus === "found" ? () => setStep(3) : requestLocation}
            >
              <Text style={[styles.buttonText, { color: theme.white }]}>
                {locationButtonLabel()}
              </Text>
            </TouchableOpacity>
            {(shownStatus === "failed" || shownStatus === "refused") && (
              <TouchableOpacity
                style={[styles.button, styles.skipButton, { borderColor: theme.primary + '60' }]}
                onPress={() => setStep(3)}
              >
                <Text style={[styles.buttonText, { color: theme.primary }]}>{onboardingTr.skip}</Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {/* Step 3: Permissions */}
        {step === 3 && (
          <>
            <View style={styles.banner}>
              <Ionicons name="alarm-outline" size={80} color={theme.primary} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{tr.labels.notifReminderTitle}</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              {onboardingTr.permissionsSubtitle}
            </Text>

            <View style={[styles.permissionGroup, { backgroundColor: theme.overlayLight, borderColor: theme.border }]}>
              {/* Notifications */}
              <TouchableOpacity style={styles.permissionRow} onPress={requestNotifications} activeOpacity={0.7}>
                <View style={[styles.permissionIcon, { backgroundColor: (notificationPermission ? theme.primary : theme.warning) + '20' }]}>
                  <MaterialDesignIcons
                    name={notificationPermission ? "bell-check-outline" : "bell-alert-outline"}
                    size={20}
                    color={notificationPermission ? theme.primary : theme.warning}
                  />
                </View>
                <View style={styles.permissionText}>
                  <Text style={[styles.permissionTitle, { color: theme.text }]}>
                    {tr.labels.notifications}
                  </Text>
                  <Text style={[styles.permissionBody, { color: theme.text2 }]}>
                    {tr.labels.notifReminderPrayers}
                  </Text>
                </View>
                <Ionicons
                  name={notificationPermission ? "checkmark-circle" : "alert-circle-outline"}
                  size={22}
                  color={notificationPermission ? theme.success : theme.warning}
                />
              </TouchableOpacity>

              {Platform.OS === "android" && (
                <>
                  <View style={[styles.permissionDivider, { backgroundColor: theme.divider2 }]} />

                  {/* Battery optimization */}
                  <TouchableOpacity style={styles.permissionRow} onPress={openBatteryOptimizationSettings} activeOpacity={0.7}>
                    <View style={[styles.permissionIcon, { backgroundColor: (batteryOptimization ? theme.warning : theme.primary) + '20' }]}>
                      <MaterialDesignIcons
                        name={batteryOptimization ? "battery-alert-variant-outline" : "battery-check-outline"}
                        size={20}
                        color={batteryOptimization ? theme.warning : theme.success}
                      />
                    </View>
                    <View style={styles.permissionText}>
                      <Text style={[styles.permissionTitle, { color: theme.text }]}>
                        {tr.labels.batteryOptTitle}
                      </Text>
                      <Text style={[styles.permissionBody, { color: theme.text2 }]}>
                        {onboardingTr.batteryBody}
                      </Text>
                    </View>
                    <Ionicons
                      name={batteryOptimization ? "alert-circle-outline" : "checkmark-circle"}
                      size={22}
                      color={batteryOptimization ? theme.warning : theme.success}
                    />
                  </TouchableOpacity>

                  <View style={[styles.permissionDivider, { backgroundColor: theme.divider2 }]} />

                  {/* Alarms & reminders */}
                  <TouchableOpacity style={styles.permissionRow} onPress={openAlarmPermissionSettings} activeOpacity={0.7}>
                    <View style={[styles.permissionIcon, { backgroundColor: (alarmPermission ? theme.primary : theme.warning) + '20' }]}>
                      <MaterialDesignIcons
                        name="alarm"
                        size={20}
                        color={alarmPermission ? theme.primary : theme.warning}
                      />
                    </View>
                    <View style={styles.permissionText}>
                      <Text style={[styles.permissionTitle, { color: theme.text }]}>
                        {tr.labels.alarmAccessTitle}
                      </Text>
                      <Text style={[styles.permissionBody, { color: theme.text2 }]}>
                        {onboardingTr.alarmBody}
                      </Text>
                    </View>
                    <Ionicons
                      name={alarmPermission ? "checkmark-circle" : "alert-circle-outline"}
                      size={22}
                      color={alarmPermission ? theme.success : theme.warning}
                    />
                  </TouchableOpacity>
                </>
              )}
            </View>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: theme.primary, marginTop: 24 }]}
              onPress={finishOnboarding}
            >
              <Text style={[styles.buttonText, { color: theme.white }]}>{onboardingTr.finish}</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Step indicator */}
        <View style={styles.stepIndicator}>
          {[1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.stepDot,
                { backgroundColor: step === i ? theme.primary : theme.divider },
              ]}
            />
          ))}
        </View>

      </ScrollView>
    </AppLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  banner: {
    marginBottom: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 32,
  },
  inputArea: {
    width: "100%",
    marginBottom: 24,
  },
  locationNotice: {
    marginTop: 0,
    marginBottom: 24,
    marginHorizontal: 0,
    alignSelf: "stretch",
  },
  locationBadge: {
    marginTop: 0,
    marginBottom: 24,
  },
  permissionGroup: {
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  permissionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 4,
  },
  permissionIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionText: {
    flex: 1,
    gap: 2,
  },
  permissionTitle: {
    fontSize: 14,
    fontWeight: "600",
    includeFontPadding: false,
  },
  permissionBody: {
    fontSize: 12,
    lineHeight: 16,
    opacity: 0.85,
    includeFontPadding: false,
  },
  permissionDivider: {
    height: LINE_1PX,
    marginVertical: 8,
  },
  button: {
    paddingVertical: 14,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginBottom: 12,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  // More space between the spinner and the long text
  loading: {
    paddingHorizontal: 32,
    gap: 14,
  },
  skipButton: {
    borderWidth: 1,
  },
  stepIndicator: {
    flexDirection: "row",
    marginTop: 24,
    gap: 8,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
