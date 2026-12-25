import AppCard from "@/components/AppCard";
import AppError from "@/components/AppError";
import AppLayout from "@/components/AppLayout";
import AppLoading from "@/components/AppLoading";
import CustomPicker from "@/components/CustomPicker";
import StatusBadge from "@/components/StatusBadge";
import { showStoreUpdateModal } from "@/components/StoreUpdateModal";
import { globalStyles, HIT_SLOP_8, LINE_1PX } from "@/constants/styles";
import { useDebugStore } from "@/debug/debugStore";
import { useAppNotice } from "@/hooks/useAppNotice";
import { restoreDefaults } from "@/services/resetAppService";
import { checkForStoreUpdate } from "@/services/storeUpdateService";
import { useAdsStore } from "@/store/adsStore";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useLanguageStore } from "@/store/languageStore";
import { useLocationStore } from "@/store/locationStore";
import { useNotificationsStore } from "@/store/notificationsStore";
import { usePrayersStore } from "@/store/prayersStore";
import { useThemeStore } from "@/store/themeStore";
import { Language, LANGUAGES } from "@/types/language.types";
import { SpecialType } from "@/types/notification.types";
import { SURFACE_THEMES, SurfaceId, Theme, THEMES } from "@/types/theme.types";
import { formatDateAndTime } from "@/utils/datetime";
import { openAlarmPermissionSettings, openBatteryOptimizationSettings, openNotificationSettings } from "@/utils/system";
import Slider from '@react-native-community/slider';
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { MaterialIcons } from "@react-native-vector-icons/material-icons/static";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import notifee, { AuthorizationStatus } from "react-native-notify-kit";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// What Update Location and Refresh did last
type UpdateStatus =
    | "idle" | "searching"
    | "locationSet" | "locationUpdated" | "locationFailed" | "locationOffline"
    | "timesDownloaded" | "timesFailed" | "timesOffline";

// The store check for a new app version
type StoreUpdateStatus = "idle" | "checking" | "upToDate" | "error";

export default function SettingsScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const themeMode = useThemeStore((state) => state.themeMode);
    const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
    const surface = useThemeStore((state) => state.surface);
    const language = useLanguageStore((state) => state.language);
    const tr = useLanguageStore((state) => state.tr);
    const locationServices = useDeviceSettingsStore((state) => state.locationServices);
    const internetConnection = useDeviceSettingsStore((state) => state.internetConnection);
    const notificationPermission = useDeviceSettingsStore((state) => state.notificationPermission);
    const batteryOptimization = useDeviceSettingsStore((state) => state.batteryOptimization);
    const alarmPermission = useDeviceSettingsStore((state) => state.alarmPermission);
    const deviceSettingsReady = useDeviceSettingsStore((state) => state.isReady);
    const deviceSettingsError = useDeviceSettingsStore((state) => state.deviceSettingsError);
    const location = useLocationStore((state) => state.location);
    const fullAddress = useLocationStore((state) => state.fullAddress);
    const locationReady = useLocationStore((state) => state.isReady);
    const prayerTimes = usePrayersStore((state) => state.prayerTimes);
    const prayersError = usePrayersStore((state) => state.prayersError);
    const lastFetchedAt = usePrayersStore((state) => state.lastFetchedAt);
    const prayersLoading = usePrayersStore((state) => state.isLoading);
    const notifSettings = useNotificationsStore((state) => state.notifSettings);
    const notifReady = useNotificationsStore((state) => state.isReady);
    const specials = useNotificationsStore((state) => state.specials);
    const privacyOptionsRequired = useAdsStore((state) => state.privacyOptionsRequired);

    // DEBUG: force-show why there are no prayer times (Debug Panel toggles)
    const forceNoPrayerTimes = useDebugStore((state) => state.forceNoPrayerTimes);
    // DEBUG: force-show the settings error or the failed results (Debug Panel toggles)
    const forceError = useDebugStore((state) => state.forceError);
    // DEBUG: force-show the store check's result (Debug Panel toggles)
    const forceStoreUpdate = useDebugStore((state) => state.debugModeEnabled ? state.forceStoreUpdate : null);

    // Local state
    const [localLoading, setLocalLoading] = useState(false);
    const [updateStatus, setUpdateStatus] = useState<UpdateStatus>("idle");
    const [storeUpdateStatus, setStoreUpdateStatus] = useState<StoreUpdateStatus>("idle");
    const [tempVolume, setTempVolume] = useState(Number(notifSettings?.volume ?? 1.0));

    // Refs
    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    // The one problem to show
    const notice = useAppNotice();

    // A red status replaces the notice
    const updateFailed = updateStatus === "locationFailed" || updateStatus === "timesFailed"
        || updateStatus === "locationOffline" || updateStatus === "timesOffline"
        || forceError === "locationFailed" || forceError === "locationOffline"
        || forceError === "timesFailed" || forceError === "timesOffline";

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = insets.top + 4;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Internet back: "no internet" is over, also when it drops again
    // ------------------------------------------------------------
    useEffect(() => {
        if (internetConnection) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setUpdateStatus((status) => (status === "locationOffline" || status === "timesOffline" ? "idle" : status));
        }
    }, [internetConnection]);

    // ------------------------------------------------------------
    // The results belong to this visit: another screen can change the place meanwhile
    // ------------------------------------------------------------
    useFocusEffect(
        useCallback(() => {
            return () => {
                setUpdateStatus((status) => (status === "searching" ? status : "idle"));
                setStoreUpdateStatus((status) => (status === "checking" ? status : "idle"));
            };
        }, [])
    );

    // ------------------------------------------------------------
    // Change theme
    // ------------------------------------------------------------
    const handleTheme = async (value: Theme) => {
        if (themeMode === value) return; // no change

        setLocalLoading(true);
        try {
            // Update themeStore
            useThemeStore.getState().setTheme(value);

            console.log("✅ Theme changed to:", value);
        } catch (err) {
            console.error("Theme change error:", err);
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Change Language
    // ------------------------------------------------------------
    const handleLanguage = async (value: Language) => {
        if (language === value) return; // no change

        setLocalLoading(true);
        try {
            // Update languageStore
            useLanguageStore.getState().setLanguage(value);
            console.log("🌐 Language changed to:", value);
        } catch (err) {
            console.error("Language change error:", err);
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Update Location
    // ------------------------------------------------------------
    const updateLocation = async () => {
        // A saved place is replaced only online: offline the new one would have no name and no times
        if (location && !internetConnection) {
            setUpdateStatus("locationOffline");
            return;
        }
        setUpdateStatus("searching");
        setLocalLoading(true);
        try {
            const updated = await usePrayersStore.getState().reloadPrayerTimes();
            if (updated) {
                setUpdateStatus(location ? "locationUpdated" : "locationSet");
            } else {
                // Denied, "No thanks" or no fix
                setUpdateStatus("locationFailed");
            }
        } catch (err) {
            console.warn("Prayers refresh failed:", err);
            setUpdateStatus("locationFailed");
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Handle prayers refresh
    // ------------------------------------------------------------
    const handlePrayersRefresh = async () => {
        // Offline nothing can download: no GPS search and no reload of the saved times
        if (!internetConnection) {
            setUpdateStatus("timesOffline");
            return;
        }
        setUpdateStatus("idle");
        setLocalLoading(true);
        try {
            const fetchedBefore = usePrayersStore.getState().lastFetchedAt;
            if (location) {
                // Saved place: download its times, no GPS. Only Update Location asks for a new position
                await usePrayersStore.getState().loadPrayerTimes(true);
            } else {
                await usePrayersStore.getState().retryPrayerTimes();
            }
            // A new download time means the times came in
            setUpdateStatus(usePrayersStore.getState().lastFetchedAt !== fetchedBefore ? "timesDownloaded" : "timesFailed");
        } catch (err) {
            console.warn("Prayers refresh failed:", err);
            setUpdateStatus("timesFailed");
        } finally {
            setLocalLoading(false);
        }
    }

    // ------------------------------------------------------------
    // Handle Notifications
    // ------------------------------------------------------------
    async function handleNotifications() {
        setLocalLoading(true);
        try {
            if (!notificationPermission) {
                const settings = await notifee.requestPermission();
                if (settings.authorizationStatus === AuthorizationStatus.DENIED) {
                    // Not allowed → open system settings
                    Alert.alert(
                        tr.labels.notificationsDisabled,
                        tr.labels.notificationsDisabledMessage,
                        [
                            { text: tr.buttons.cancel, style: "cancel" },
                            {
                                text: tr.buttons.openSettings,
                                onPress: openNotificationSettings,
                            }
                        ]
                    );
                }
            }
            else {
                // Already allowed → open system settings
                await openNotificationSettings();
            }
        } catch (err) {
            console.error('Error checking notifications permission:', err);
            Alert.alert(tr.labels.error, tr.labels.notificationError);
        } finally {
            setLocalLoading(false);
        }
    }

    // ------------------------------------------------------------
    // Change Notification Sound Volume
    // ------------------------------------------------------------
    const handleVolume = async (value: number) => {
        if (notifSettings?.volume === Number(value.toFixed(2))) { // no change
            // Back to the saved value: drop the save still waiting
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
                saveTimeout.current = null;
                setLocalLoading(false);
            }
            return;
        }

        setLocalLoading(true);

        // Clear any pending save
        if (saveTimeout.current) clearTimeout(saveTimeout.current);

        // Schedule save after debounce
        saveTimeout.current = setTimeout(async () => {
            saveTimeout.current = null;
            try {
                // Save notifSettings
                useNotificationsStore.getState().setSettings({ volume: Number(value.toFixed(1)) });

                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                console.log("🌐 Sound Volume changed to:", Number(value.toFixed(1)));
            } catch (err) {
                console.error("Sound volume change error:", err);
            } finally {
                setLocalLoading(false);
            }
        }, 500);
    };

    // ------------------------------------------------------------
    // Toggle Notification Vibration
    // ------------------------------------------------------------
    const handleVibration = async (value: string) => {
        if (notifSettings?.vibration === value) return; // no change
        setLocalLoading(true);
        try {
            // Save notifSettings
            useNotificationsStore.getState().setSettings({ vibration: value });

            console.log("📳 Vibration pattern changed to:", value);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch (err) {
            console.error("Vibration change error:", err);
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Change Notification snooze timeout
    // ------------------------------------------------------------
    const handleSnooze = async (value: number) => {
        if (notifSettings?.snooze === value) return; // no change

        setLocalLoading(true);
        try {
            // Save notifSettings
            useNotificationsStore.getState().setSettings({ snooze: value });

            console.log(`⏳ Snooze timeout changed to: ${value}min`);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch (err) {
            console.error("Snooze timeout change error:", err);
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Toggle Special Notification (Friday, Holidays, DailyQuote, etc.)
    // ------------------------------------------------------------
    const handleSpecialNotification = async (type: SpecialType, value: boolean) => {
        setLocalLoading(true);
        try {
            // Save special notification settings
            useNotificationsStore.getState().setSpecial(type, { enabled: value });

            console.log(`📳 ${type} Reminder changed to: ${value ? 'enabled' : 'disabled'}`);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch (err) {
            console.error("Friday Reminder change error:", err);
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Check the store for a new app version
    // ------------------------------------------------------------
    const handleStoreUpdateCheck = async () => {
        setStoreUpdateStatus("checking");
        try {
            const result = await checkForStoreUpdate();
            if (result === "available") {
                showStoreUpdateModal(true);
                setStoreUpdateStatus("idle");
            } else {
                setStoreUpdateStatus(result === "offline" ? "error" : "upToDate");
            }
        } catch (err) {
            // Always fails on dev builds: Play only checks apps it installed
            console.warn("Store update check failed:", err);
            setStoreUpdateStatus("error");
        }
    };

    // ------------------------------------------------------------
    // Ad privacy — reopens Google's consent form
    // ------------------------------------------------------------
    const handleAdPrivacy = async () => {
        setLocalLoading(true);
        try {
            await useAdsStore.getState().openPrivacyOptions();
        } catch (err) {
            console.error("Ad privacy options error:", err);
            Alert.alert(tr.labels.error, tr.labels.adPrivacyError);
        } finally {
            setLocalLoading(false);
        }
    };

    // ------------------------------------------------------------
    // Reset App — wipes all data and relaunches into onboarding
    // ------------------------------------------------------------
    const handleResetApp = () => {
        Alert.alert(
            tr.labels.resetAppTitle,
            tr.labels.resetAppMessage,
            [
                { text: tr.buttons.cancel, style: "cancel" },
                {
                    text: tr.labels.resetApp,
                    style: "destructive",
                    onPress: async () => {
                        setLocalLoading(true);
                        try {
                            const result = await restoreDefaults();

                            if (result.status === "failed") {
                                Alert.alert(tr.labels.error, tr.labels.resetAppErrorMessage);
                                return;
                            }

                            if (result.status === "wiped-no-reload") {
                                Alert.alert(tr.labels.resetAppDoneTitle, tr.labels.resetAppDoneMessage);
                            }
                            // "reloaded": app is already relaunching — nothing to show
                        } finally {
                            setLocalLoading(false);
                        }
                    },
                },
            ]
        );
    };

    // Loading state
    if (!deviceSettingsReady || !locationReady || !notifReady) {
        // prayersLoading is not used, because it covers the entire screen!
        return <AppLoading text={tr.labels.loadingSettings} />
    }

    // Error state
    if (deviceSettingsError || forceError === "settingsNotRead") {
        return (
            <AppError
                icon={<Ionicons name="settings-outline" size={40} color={theme.primary} />}
                iconColor={theme.primary}
                message={tr.labels.deviceSettingsError}
                buttonText={tr.buttons.retry}
                buttonColor={theme.primary}
                buttonIcon={<Ionicons name="refresh" size={18} color={theme.primary} />}
                onPress={() => useDeviceSettingsStore.getState().syncDeviceSettings()}
            />
        );
    }

    // Main Component
    return (
        <AppLayout>
            {/* Inline Loading */}
            {localLoading && <AppLoading inline={true} text={tr.labels.updatingSettings} />}

            <ScrollView
                style={[globalStyles.scrollContainer, { backgroundColor: theme.bg }]}
                contentContainerStyle={[
                    globalStyles.scrollContent,
                    { paddingTop: topInset, paddingBottom: bottomInset }
                ]}
                showsVerticalScrollIndicator={false}
            >

                {/* ------ Theme Setting ------ */}
                <AppCard style={styles.settingCard}>
                    <Text style={[styles.settingTitle, { color: theme.text }]}>
                        {tr.labels.theme}
                    </Text>
                    <CustomPicker
                        style={styles.selectPicker}
                        items={THEMES}
                        selectedValue={themeMode}
                        onValueChange={(value) => handleTheme(value as Theme)}
                        enabled={!localLoading}
                        textColor={theme.text}
                        selectedColor={theme.text}
                        backgroundColor={theme.overlay}
                        modalBackgroundColor={theme.card}
                        borderColor={theme.divider2}
                    />

                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

                    {/* ------ Surface Color ------ */}
                    <View style={[styles.statusRow, { marginTop: 2, marginHorizontal: 2 }]}>
                        <Text style={[styles.statusText, styles.surfaceLabel, { color: theme.text2, opacity: 0.8 }]}>
                            {tr.labels.surfaceColor}:
                        </Text>
                        <View style={styles.surfaces}>
                            {(Object.keys(SURFACE_THEMES[resolvedTheme]) as SurfaceId[]).map((id) => (
                                <TouchableOpacity
                                    key={id}
                                    style={[
                                        styles.surfaceBtn,
                                        {
                                            backgroundColor: SURFACE_THEMES[resolvedTheme][id].card,
                                            borderColor: surface === id ? theme.accent2 : theme.border,
                                            borderWidth: surface === id ? 1.1 : 1,
                                        }
                                    ]}
                                    onPress={() => useThemeStore.getState().setSurface(id)}
                                    disabled={localLoading}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: surface === id }}
                                    accessibilityLabel={id}
                                />
                            ))}
                        </View>
                    </View>
                </AppCard>

                {/* ------ Language Setting ------ */}
                <AppCard style={styles.settingCard}>
                    <Text style={[styles.settingTitle, { color: theme.text }]}>
                        {tr.labels.language}
                    </Text>
                    <CustomPicker
                        style={styles.selectPicker}
                        items={LANGUAGES}
                        selectedValue={language}
                        onValueChange={(value) => handleLanguage(value as Language)}
                        enabled={!localLoading}
                        textColor={theme.text}
                        selectedColor={theme.text}
                        backgroundColor={theme.overlay}
                        modalBackgroundColor={theme.card}
                        borderColor={theme.divider2}
                    />
                </AppCard>

                {/* ------ Location Setting ------ */}
                <AppCard style={styles.settingCard}>
                    <View style={styles.statusRow}>
                        <Text style={[styles.settingTitle, { color: theme.text }]}>
                            {tr.labels.location}
                        </Text>
                        <MaterialIcons
                            name={locationServices ? "location-on" : "location-off"}
                            size={24}
                            style={{ marginVertical: -2 }} // keeps the title row as tall as a plain title
                            color={locationServices ? theme.accent : theme.border} />
                    </View>

                    {/* Divider */}
                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

                    {/* Update Location Button */}
                    <TouchableOpacity
                        style={[styles.wideButton, { backgroundColor: theme.overlay }]}
                        onPress={updateLocation}
                        disabled={localLoading}
                        activeOpacity={0.6}
                    >
                        <Ionicons name="navigate-circle-outline" size={18} color={theme.accent} />
                        <Text style={[styles.wideButtonText, { color: theme.accent }]}>
                            {location ? (tr.labels.locationButtonText1) : (tr.labels.locationButtonText2)}
                        </Text>
                    </TouchableOpacity>

                    {/* fullAddress */}
                    {fullAddress && (
                        <Text style={[styles.infoText, { color: theme.placeholder, marginHorizontal: 2 }]}>
                            {fullAddress || (tr.labels.loading)}
                        </Text>
                    )}

                    {/* Update Location status */}
                    {(updateStatus === "locationSet" || (forceError === "locationDone" && !location)) && (
                        <StatusBadge type="success" message={tr.labels.locationSetDone} />
                    )}
                    {(updateStatus === "locationUpdated" || (forceError === "locationDone" && location)) && (
                        <StatusBadge type="success" message={tr.labels.locationUpdated} />
                    )}
                    {(updateStatus === "locationFailed" || forceError === "locationFailed") && (
                        <StatusBadge type="error" message={location ? tr.labels.locationUpdateError : tr.labels.locationSetError} />
                    )}
                    {(updateStatus === "locationOffline" || forceError === "locationOffline") && (
                        <StatusBadge type="error" message={tr.labels.locationUpdateOffline} />
                    )}

                    {/* Hint while searching without internet */}
                    {updateStatus === "searching" && !internetConnection && (
                        <Text style={[styles.hintText, { color: theme.placeholder }]}>
                            {tr.labels.locatingOffline}
                        </Text>
                    )}

                    {/* locationChanged */}
                    {notice === "moved" && !updateFailed &&
                        <>
                            {/* Divider */}
                            <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                            <Text style={[styles.statusSubText, { color: theme.text2, marginBottom: 0 }]}>
                                {tr.labels.locationChanged}
                            </Text>
                        </>
                    }

                    {/* Place name missing */}
                    {notice === "noAddress" && !updateFailed &&
                        <>
                            {/* Divider */}
                            <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                            <Text style={[styles.statusSubText, { color: theme.text2, marginBottom: 0 }]}>
                                ⚠️ {tr.labels.locationNameNotFound}
                            </Text>
                        </>
                    }
                </AppCard>

                {/* ------ Prayer Times Status ------ */}
                <AppCard style={styles.settingCard}>
                    <Text style={[styles.settingTitle, { color: theme.text }]}>
                        {tr.labels.prayerTimesStatus}
                    </Text>

                    {/* Divider */}
                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

                    <View style={styles.statusRow}>
                        {/* Prayers Status. Red only without any times; old times get the notice below */}
                        <Text style={[styles.statusText, { color: theme.text2 }]}>
                            {prayerTimes && !forceNoPrayerTimes ? (tr.labels.loaded) : (tr.labels.notLoaded)}
                        </Text>
                        {/* Last download */}
                        {lastFetchedAt !== null && (
                            <Text style={[styles.fetchedDateText, { color: theme.placeholder }]}>
                                {formatDateAndTime(lastFetchedAt)}
                            </Text>
                        )}
                        {/* Prayers loading icon */}
                        {(prayersLoading || localLoading)
                            ? (<ActivityIndicator size="small" color={theme.accent} style={[globalStyles.iconButton, { padding: 4, margin: -4 }]} />)
                            : (<Pressable
                                // 32px pressed circle, clear of the divider above; negative margin keeps the row height
                                style={({ pressed }) => [globalStyles.iconButton, { padding: 4, margin: -4 }, pressed && { backgroundColor: theme.pressed }]}
                                hitSlop={HIT_SLOP_8}
                                onPress={handlePrayersRefresh}
                                accessibilityRole="button"
                                accessibilityLabel={tr.labels.a11yRefresh}
                            >
                                <Ionicons name="refresh" size={24} color={theme.accent} />
                            </Pressable>)}
                    </View>

                    {/* Refresh status */}
                    {(updateStatus === "timesDownloaded" || forceError === "timesDone") && (
                        <StatusBadge type="success" message={tr.labels.prayersDownloaded} />
                    )}
                    {(updateStatus === "timesFailed" || forceError === "timesFailed") && (
                        <StatusBadge type="error" message={tr.labels.prayersDownloadError} />
                    )}
                    {(updateStatus === "timesOffline" || forceError === "timesOffline") && (
                        <StatusBadge type="error" message={tr.labels.prayersDownloadOffline} />
                    )}

                    {/* prayersError */}
                    {notice === "noTimes" && !updateFailed &&
                        <>
                            {/* Divider */}
                            <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                            <Text style={[styles.statusSubText, { color: theme.text2, marginBottom: 0 }]}>
                                ⚠️ {tr.labels[forceNoPrayerTimes ?? prayersError ?? "prayersLoadError"]}
                            </Text>
                        </>
                    }

                    {/* Last year's times, or the old place's */}
                    {notice === "outdated" && !updateFailed &&
                        <>
                            {/* Divider */}
                            <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                            <Text style={[styles.statusSubText, { color: theme.text2, marginBottom: 0 }]}>
                                ⚠️ {tr.labels.prayerTimesOutdated}
                            </Text>
                        </>
                    }

                    {/* Fetched over 30 days ago */}
                    {notice === "monthOld" && !updateFailed &&
                        <>
                            {/* Divider */}
                            <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                            <Text style={[styles.statusSubText, { color: theme.text2, marginBottom: 0 }]}>
                                {tr.labels.prayerTimesReloadHint}
                            </Text>
                        </>
                    }
                </AppCard>

                {/* ------ Notifications Settings ------ */}
                <AppCard style={styles.settingCard}>
                    <View style={styles.statusRow}>
                        <Text style={[styles.settingTitle, { color: theme.text }]}>
                            {tr.labels.notifications}
                        </Text>
                        <Switch
                            value={notificationPermission}
                            style={{ marginVertical: -2 }} // keeps the title row as tall as a plain title
                            onValueChange={handleNotifications}
                            disabled={localLoading}
                            trackColor={{ false: theme.overlay, true: theme.accent }}
                            thumbColor={notificationPermission ? theme.border : theme.border}
                        />
                    </View>

                    {/* Divider */}
                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

                    {/* ------ Notifications (contents dimmed and not touchable when notificationPermission=false) ------ */}
                    <View style={styles.subSections} pointerEvents={notificationPermission ? 'auto' : 'none'}>

                        {/* ------ Sound Volume ------ */}
                        <View style={[styles.subGroup, { backgroundColor: theme.overlayLight, borderColor: theme.border }]}>
                            <View style={!notificationPermission && styles.dimmed}>
                                <View style={styles.statusRow}>
                                    <Text style={[styles.statusText, { color: theme.text }]}>
                                        {tr.labels.volume}
                                    </Text>
                                    <Text style={{ color: theme.text2, opacity: 0.7 }}>
                                        {tempVolume === 0 ? "off" : `${Math.round((tempVolume) * 100)}%`}
                                    </Text>
                                </View>
                                <Slider
                                    style={{ flex: 1, marginTop: 8, marginBottom: 3, marginHorizontal: -8 }}
                                    minimumValue={0}
                                    maximumValue={1}
                                    step={0.1}
                                    value={tempVolume}
                                    onValueChange={setTempVolume}
                                    onSlidingComplete={handleVolume}
                                    minimumTrackTintColor={theme.primary}
                                    maximumTrackTintColor={theme.gray}
                                    thumbTintColor={theme.accent}
                                />
                            </View>
                        </View>

                        {/* ------ Vibration ------ */}
                        <View style={[styles.subGroup, { backgroundColor: theme.overlayLight, borderColor: theme.border }]}>
                            <View style={!notificationPermission && styles.dimmed}>
                                <View style={styles.statusRow}>
                                    <Text style={[styles.statusText, { color: theme.text }]}>
                                        {tr.labels.vibration}
                                    </Text>
                                    <Text style={{ color: theme.text2, opacity: 0.7 }}>
                                        {notifSettings?.vibration ?? 'short'}
                                    </Text>
                                </View>
                                <View style={styles.presets}>
                                    {(['off', 'short', 'medium', 'long'] as const).map((pattern) => {
                                        const label = pattern === 'off' ? 'off'
                                            : pattern === 'short' ? tr.labels.vibrationShort
                                                : pattern === 'medium' ? tr.labels.vibrationMedium
                                                    : tr.labels.vibrationLong;
                                        return (
                                            <TouchableOpacity
                                                key={pattern}
                                                style={[
                                                    styles.presetBtnWide,
                                                    {
                                                        backgroundColor: notifSettings?.vibration === pattern ? theme.primary + '20' : theme.card,
                                                        borderColor: notifSettings?.vibration === pattern ? theme.primary : 'transparent',
                                                        marginTop: 4,
                                                        marginBottom: 2,
                                                    }
                                                ]}
                                                onPress={() => handleVibration(pattern)}
                                                disabled={localLoading}
                                            >
                                                <Text style={[
                                                    styles.presetText,
                                                    { color: notifSettings?.vibration === pattern ? theme.primary : theme.text2 }
                                                ]}>
                                                    {label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                                {/* Divider */}
                                <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                                {/* Note left, link right */}
                                <View style={[styles.statusRow, styles.noteRow]}>
                                    <Text style={[styles.statusSubText, styles.noteText, { color: theme.text2 }]}>
                                        {tr.labels.vibrationNote}
                                    </Text>
                                    <Pressable style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]} onPress={openNotificationSettings} disabled={localLoading}>
                                        <Text style={{ color: theme.primary }}>{tr.buttons.openSettings}</Text>
                                    </Pressable>
                                </View>
                            </View>
                        </View>

                        {/* ------ Snooze/Reminder Timeout ------ */}
                        <View style={[styles.subGroup, { backgroundColor: theme.overlayLight, borderColor: theme.border }]}>
                            <View style={!notificationPermission && styles.dimmed}>
                                <View style={styles.statusRow}>
                                    <Text style={[styles.statusText, { color: theme.text }]}>
                                        {tr.labels.remindLater}
                                    </Text>
                                    <Text style={{ color: theme.text2, opacity: 0.7 }}>
                                        {notifSettings?.snooze ?? 5}min
                                    </Text>
                                </View>
                                <View style={styles.presets}>
                                    {[1, 5, 10, 15, 20, 30, 60].map((st) => (
                                        <TouchableOpacity
                                            key={st}
                                            style={[
                                                styles.presetBtn,
                                                {
                                                    backgroundColor: notifSettings?.snooze === st ? theme.primary + '20' : theme.card,
                                                    borderColor: notifSettings?.snooze === st ? theme.primary : 'transparent',
                                                    marginTop: 4,
                                                    marginBottom: 2
                                                }
                                            ]}
                                            onPress={() => handleSnooze(st)}
                                        >
                                            <Text style={[
                                                styles.presetText,
                                                { color: notifSettings?.snooze === st ? theme.primary : theme.text2 }
                                            ]}>
                                                {st}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        </View>

                        {/* ------ Friday Reminder + Daily Quote Reminder ------ */}
                        <View style={[styles.subGroup, { backgroundColor: theme.overlayLight, borderColor: theme.border }]}>
                            <View style={!notificationPermission && styles.dimmed}>
                                {/* Friday Reminder */}
                                <View style={styles.statusRow}>
                                    <Text style={[styles.statusText, { color: theme.text }]}>
                                        {tr.labels.fridayReminder}
                                    </Text>
                                    <Switch
                                        value={specials.Friday?.enabled}
                                        onValueChange={(value) => handleSpecialNotification('Friday', value)}
                                        disabled={localLoading}
                                        trackColor={{ false: theme.card, true: theme.primary }}
                                        thumbColor={specials.Friday?.enabled ? theme.border : theme.border}
                                    />
                                </View>

                                {/* Divider */}
                                <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

                                {/* Daily Quote Reminder */}
                                <View style={styles.statusRow}>
                                    <Text style={[styles.statusText, { color: theme.text }]}>
                                        {tr.labels.dailyReminders}
                                    </Text>
                                    <Switch
                                        value={specials.DailyQuote?.enabled}
                                        onValueChange={(value) => handleSpecialNotification('DailyQuote', value)}
                                        disabled={localLoading}
                                        trackColor={{ false: theme.card, true: theme.primary }}
                                        thumbColor={specials.DailyQuote?.enabled ? theme.border : theme.border}
                                    />
                                </View>

                                {/* Divider */}
                                <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

                                {/* Islamic Holidays Reminder */}
                                <View style={styles.statusRow}>
                                    <Text style={[styles.statusText, { color: theme.text }]}>
                                        {tr.labels.holidayReminders}
                                    </Text>
                                    <Switch
                                        value={specials.Holidays?.enabled}
                                        onValueChange={(value) => handleSpecialNotification('Holidays', value)}
                                        disabled={localLoading}
                                        trackColor={{ false: theme.card, true: theme.primary }}
                                        thumbColor={specials.Holidays?.enabled ? theme.border : theme.border}
                                    />
                                </View>
                            </View>
                        </View>

                        {/* ------ Battery & Alarms (Android only) ------ */}
                        {Platform.OS === 'android' &&
                            <View style={[styles.subGroup, { backgroundColor: theme.overlayLight, borderColor: theme.border }]}>
                                <View style={!notificationPermission && styles.dimmed}>
                                    {/* Battery Optimization */}
                                    <View style={styles.statusRow}>
                                        <Text style={[styles.statusText, { color: theme.text }]}>
                                            {tr.labels.batteryOptTitle} {batteryOptimization ? "" : " ✅"}
                                        </Text>
                                        <Pressable style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]} onPress={openBatteryOptimizationSettings} disabled={localLoading}>
                                            <Text style={{ color: theme.primary }}>{tr.buttons.openSettings}</Text>
                                        </Pressable>
                                    </View>
                                    {batteryOptimization &&
                                        <Text style={[styles.statusSubText, { color: theme.text2, marginTop: 8, marginBottom: 0 }]}>
                                            {tr.labels.batteryOptBody}
                                        </Text>
                                    }
                                    {/* Divider */}
                                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                                    {/* Alarm & reminders */}
                                    <View style={styles.statusRow}>
                                        <Text style={[styles.statusText, { color: theme.text }]}>
                                            {tr.labels.alarmAccessTitle} {!alarmPermission ? "" : " ✅"}
                                        </Text>
                                        <Pressable style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1 }]} onPress={openAlarmPermissionSettings} disabled={localLoading}>
                                            <Text style={{ color: theme.primary }}>{tr.buttons.openSettings}</Text>
                                        </Pressable>
                                    </View>
                                    {!alarmPermission &&
                                        <Text style={[styles.statusSubText, { color: theme.text2, marginTop: 8, marginBottom: 0 }]}>
                                            {tr.labels.alarmAccessBody}
                                        </Text>
                                    }
                                </View>
                            </View>
                        }
                    </View>
                </AppCard>

                {/* ------ Check for Update ------ */}
                <AppCard style={styles.settingCard}>
                    <Text style={[styles.settingTitle, { color: theme.text2 }]}>
                        {tr.labels.checkUpdateRow}
                    </Text>
                    {/* Divider */}
                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                    {/* Check for Update Button */}
                    <TouchableOpacity
                        style={[styles.wideButton, { backgroundColor: theme.primary + '20' }]}
                        onPress={handleStoreUpdateCheck}
                        disabled={storeUpdateStatus === "checking"}
                        activeOpacity={0.6}
                    >
                        {storeUpdateStatus === "checking"
                            ? (<ActivityIndicator size="small" color={theme.textSecondary} />)
                            : (<>
                                <MaterialDesignIcons name="update" size={18} color={theme.gray} />
                                <Text style={[styles.wideButtonText, { color: theme.gray }]}>
                                    {tr.labels.checkUpdateButton}
                                </Text>
                            </>)}
                    </TouchableOpacity>

                    {/* App version */}
                    <Text style={[styles.versionText, { color: theme.placeholder }]}>
                        Version {Constants?.expoConfig?.version}
                    </Text>

                    {/* Hint before and during the check */}
                    {(storeUpdateStatus === "idle" || storeUpdateStatus === "checking") && !forceStoreUpdate && (
                        <Text style={[styles.hintText, { color: theme.placeholder, marginTop: 4 }]}>
                            {tr.labels.checkUpdateInfo}
                        </Text>
                    )}

                    {/* Store check status */}
                    {(storeUpdateStatus === "upToDate" || forceStoreUpdate === "upToDate") && (
                        <StatusBadge type="success" message={tr.labels.upToDateMessage} style={{ marginTop: 6 }} />
                    )}
                    {(storeUpdateStatus === "error" || forceStoreUpdate === "error") && (
                        <StatusBadge type="error" message={tr.labels.updateCheckError} style={{ marginTop: 6 }} />
                    )}
                </AppCard>

                {/* ------ Ad Privacy (only where Google requires it, e.g. EEA/UK) ------ */}
                {privacyOptionsRequired && (
                    <AppCard style={styles.settingCard}>
                        <Text style={[styles.settingTitle, { color: theme.text2 }]}>
                            {tr.labels.adPrivacyRow}
                        </Text>
                        {/* Divider */}
                        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                        <TouchableOpacity
                            style={[styles.wideButton, { backgroundColor: theme.info + '20' }]}
                            onPress={handleAdPrivacy}
                            disabled={localLoading}
                            activeOpacity={0.6}
                        >
                            <MaterialDesignIcons name="shield-account-outline" size={18} color={theme.info} />
                            <Text style={[styles.wideButtonText, { color: theme.info }]}>
                                {tr.labels.adPrivacyButton}
                            </Text>
                        </TouchableOpacity>
                        <Text style={[styles.infoText, { color: theme.placeholder, fontSize: 12.5, textAlign: 'center' }]}>
                            {tr.labels.adPrivacyInfo}
                        </Text>
                    </AppCard>
                )}

                {/* ------ Reset App ------ */}
                <AppCard style={styles.settingCard}>
                    <Text style={[styles.settingTitle, { color: theme.text2 }]}>
                        {tr.labels.resetAppRow}
                    </Text>
                    {/* Divider */}
                    <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
                    <TouchableOpacity
                        style={[styles.wideButton, { backgroundColor: theme.danger + '20' }]}
                        onPress={handleResetApp}
                        disabled={localLoading}
                        activeOpacity={0.6}
                    >
                        <MaterialDesignIcons name="delete-restore" size={17} color={theme.danger + '90'} />
                        <Text style={[styles.wideButtonText, { color: theme.danger + '90' }]}>
                            {tr.labels.resetAppButton}
                        </Text>
                    </TouchableOpacity>
                    <Text style={[styles.infoText, { color: theme.placeholder, fontSize: 12.5, textAlign: 'center' }]}>
                        {tr.labels.resetAppMessage}
                    </Text>
                </AppCard>

            </ScrollView>
        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Settings Card
    settingCard: {
        padding: 14,
    },
    settingTitle: {
        fontSize: 17.5,
        fontWeight: '600',
        letterSpacing: 0.5,
        marginLeft: 1,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    statusText: {
        fontSize: 16,

    },
    statusSubText: {
        fontSize: 14,
        marginBottom: 20,
    },
    noteRow: {
        alignItems: 'flex-start',
        gap: 12,
    },
    noteText: {
        flex: 1,
        marginBottom: 0,
    },
    selectPicker: {
        width: '100%',
        marginTop: 8,
    },

    divider: {
        height: LINE_1PX,
        marginVertical: 8,
    },

    // Settings Card sub-groups
    subSections: {
        marginTop: 5,
        gap: 8,
    },
    subGroup: {
        padding: 12,
        borderWidth: 1,
        borderRadius: 12,
    },
    // Notifications off: fade the contents, keep the sub-groups solid
    dimmed: {
        opacity: 0.3,
    },

    wideButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 10,
        marginTop: 5,
        borderRadius: 8,
        gap: 6,
    },
    wideButtonText: {
        fontSize: 16,
        fontWeight: '600',
        includeFontPadding: false,
    },
    infoText: {
        marginTop: 8,
        marginBottom: 1,
    },
    hintText: {
        fontSize: 13,
        textAlign: 'center',
        marginTop: 8,
        marginBottom: 1,
    },
    versionText: {
        fontSize: 12,
        textAlign: 'center',
        marginVertical: 6,
        opacity: 0.8,
    },
    fetchedDateText: {
        fontSize: 12,
    },

    // Surface picker
    surfaceLabel: {
        flexShrink: 1,
        marginRight: 10,
    },
    surfaces: {
        flexDirection: 'row',
        gap: 10,
    },
    surfaceBtn: {
        width: 30,
        height: 30,
        borderRadius: 8,
        borderWidth: 1,
    },

    // Presets
    presets: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-evenly',
        marginVertical: 6,
        gap: 6,
    },
    presetBtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
    },
    presetBtnWide: {
        width: 'auto',
        paddingHorizontal: 14,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        borderColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
    },
    presetText: {
        fontSize: 16,
        fontWeight: '600',
        opacity: 0.8,
    },
});
