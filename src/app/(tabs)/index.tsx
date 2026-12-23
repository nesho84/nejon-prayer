import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import AppLoading from "@/components/AppLoading";
import AppNotice from "@/components/AppNotice";
import HolidaysCard from "@/components/HolidaysCard";
import HomePlaceholder from "@/components/HomePlaceholder";
import PrayerCountdownCard from "@/components/PrayerCountdownCard";
import PrayerProgressCard from "@/components/PrayerProgressCard";
import PrayersList from "@/components/PrayersList";
import QuotesCarouselCard from "@/components/QuotesCarouselCard";
import QuranPlaying from "@/components/QuranPlaying";
import RamadanCard from "@/components/RamadanCard";
import { globalStyles } from "@/constants/styles";
import { useDebugStore } from "@/debug/debugStore";
import { useAppNotice } from "@/hooks/useAppNotice";
import { useNextPrayer } from "@/hooks/useNextPrayer";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useLanguageStore } from "@/store/languageStore";
import { useLocationStore } from "@/store/locationStore";
import { useNotificationsStore } from "@/store/notificationsStore";
import { usePrayersStore } from "@/store/prayersStore";
import { useThemeStore } from "@/store/themeStore";
import { PrayerCountdown } from "@/types/prayer.types";
import { formatDateKeyLong } from "@/utils/datetime";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function HomeScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const tr = useLanguageStore((state) => state.tr);
    const deviceSettingsReady = useDeviceSettingsStore((state) => state.isReady);
    const internetConnection = useDeviceSettingsStore((state) => state.internetConnection);
    const fullAddress = useLocationStore((state) => state.fullAddress);
    const timeZone = useLocationStore((state) => state.timeZone);
    const locationReady = useLocationStore((state) => state.isReady);
    const prayerTimes = usePrayersStore((state) => state.prayerTimes);
    const prayerTimesDate = usePrayersStore((state) => state.prayerTimesDate);
    const prayersError = usePrayersStore((state) => state.prayersError);
    const prayersLoading = usePrayersStore((state) => state.isLoading);
    const notifReady = useNotificationsStore((state) => state.isReady);

    // DEBUG: force-show the no-prayer-times placeholder (Debug Panel toggles)
    const forceNoPrayerTimes = useDebugStore((state) => state.forceNoPrayerTimes);

    // Local state
    const [refreshKey, setRefreshKey] = useState(0);
    // Only Home's own pull: other screens' loads must not reach this spinner
    const [refreshing, setRefreshing] = useState(false);

    // Prayers countdown state
    const {
        prevPrayer,
        currentPrayerName,
        nextPrayerName,
        afterNextPrayer,
        prayerCountdown,
        remainingSeconds,
        totalSeconds
    } = useNextPrayer(prayerTimes);

    // The one problem to show
    const notice = useAppNotice();

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = insets.top + 4;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Load prayer times on mount, or when the internet comes back
    // ------------------------------------------------------------
    useEffect(() => {
        if (!deviceSettingsReady || !locationReady) return;

        usePrayersStore.getState().loadPrayerTimes();

    }, [deviceSettingsReady, locationReady, internetConnection]);

    // ------------------------------------------------------------
    // Handle pull-to-refresh
    // ------------------------------------------------------------
    const handleOnRefresh = useCallback(async () => {
        // Trigger re-render for any child components using refreshKey
        setRefreshKey((prev) => prev + 1);

        // Reload prayer times
        setRefreshing(true);
        try {
            await usePrayersStore.getState().loadPrayerTimes();
        } catch (err) {
            console.warn("Prayer times refresh failed:", err);
        } finally {
            setRefreshing(false);
        }
    }, []);

    // ------------------------------------------------------------
    // Look the place name up again: loadPrayerTimes does it when online
    // ------------------------------------------------------------
    const handleLocationRetry = useCallback(async () => {
        try {
            await usePrayersStore.getState().loadPrayerTimes();
        } catch (err) {
            console.error("Location retry failed:", err);
        }
    }, []);

    // ------------------------------------------------------------
    // Formatted date string for the prayers List date header (e.g. "Monday, 12 June 2026")
    // ------------------------------------------------------------
    const formattedDateHeader = useMemo(() => {
        return prayerTimesDate && formatDateKeyLong(prayerTimesDate, tr.labels.localeDate);
    }, [tr, prayerTimesDate]);

    // Loading state
    if (!deviceSettingsReady || !locationReady || (prayersLoading && !prayerTimes) || !notifReady) {
        return <AppLoading text={tr.labels.loading} />;
    }

    // No prayer times (offline / no location) — explorable placeholder with a retry notice
    if (!prayerTimes || prayersError || forceNoPrayerTimes) {
        return <HomePlaceholder />;
    }

    // Main Component
    return (
        <AppLayout>

            <ScrollView
                style={[globalStyles.scrollContainer, { backgroundColor: theme.bg }]}
                contentContainerStyle={[
                    globalStyles.scrollContent,
                    { paddingTop: topInset, paddingBottom: bottomInset }
                ]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleOnRefresh}
                        tintColor={theme.accent}
                        colors={[theme.accent]}
                    />
                }
            >

                {/* 1. COUNTDOWN CARD */}
                <AppCard>
                    <PrayerCountdownCard
                        prevPrayer={prevPrayer}
                        nextPrayerName={nextPrayerName}
                        afterNextPrayer={afterNextPrayer}
                        prayerCountdown={prayerCountdown as PrayerCountdown}
                        remainingSeconds={remainingSeconds}
                        totalSeconds={totalSeconds}
                        size={155}
                        strokeWidth={6}
                        strokeColor={theme.border}
                        color={theme.accent}
                    />
                </AppCard>

                {/* 2. QUOTES Carousel CARD (Dynamic) */}
                <QuotesCarouselCard refreshKey={refreshKey} />
                {/* 3. RAMADAN Card (Dynamic) */}
                <RamadanCard />
                {/* 4. Islamic HOLIDAYS Card (Dynamic) */}
                <HolidaysCard />
                {/* 5. QURAN Playing... CARD (Dynamic) */}
                <QuranPlaying />

                {/* 6. PRAYERS TIMES/LIST CARD */}
                <AppCard style={styles.prayersListContainer}>
                    {/* Prayers Date Header */}
                    <TouchableOpacity
                        style={[styles.prayersListHeader, { backgroundColor: theme.card }]}
                        delayPressIn={0}
                        delayPressOut={0}
                        activeOpacity={0.3}
                        disabled={!prayerTimes}
                        onPress={() => router.navigate('/(sheets)/prayerTimings')}
                    >
                        {/* Left: Calendar icon */}
                        <View style={styles.calendarLeftIcon}>
                            <Ionicons name="calendar-outline" size={22} color={theme.text} style={{ opacity: 0.6 }} />
                        </View>
                        {/* Center: Date & Location/Timezone */}
                        <View style={styles.dateLocationRow}>
                            <Text style={[styles.dateInfoText, { color: theme.text2, opacity: 0.88 }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formattedDateHeader}
                            </Text>
                            <View style={styles.locationInfoRow}>
                                <Ionicons name="navigate-circle-outline" size={14} color={theme.accent} style={{ marginLeft: -4, marginTop: 0.8 }} />
                                <Text style={[styles.locationInfoText, { color: theme.text2 }]} numberOfLines={1} ellipsizeMode="tail">
                                    {timeZone?.location || fullAddress}
                                </Text>
                            </View>
                        </View>
                        {/* Right: Chevron icon */}
                        <View style={styles.chevronRightIcon}>
                            <Ionicons name="chevron-forward" size={22} color={theme.text} style={{ opacity: 0.5 }} />
                        </View>
                    </TouchableOpacity>

                    {/* Notice: last year's times, or the old place's */}
                    {notice === "outdated" && (
                        <AppNotice
                            type="warning"
                            variant="link"
                            icon={<Ionicons name="alert-circle-outline" size={22} color={theme.accent} />}
                            message={tr.labels.prayerTimesOutdated}
                            onPress={() => router.navigate("/(tabs)/settings")}
                        />
                    )}

                    {/* Notice: moved away from the saved place */}
                    {notice === "moved" && (
                        <AppNotice
                            type="warning"
                            variant="link"
                            icon={<MaterialDesignIcons name="map-marker-radius" size={22} color={theme.accent} />}
                            message={tr.labels.locationChangedShort}
                            onPress={() => router.navigate("/(tabs)/settings")}
                        />
                    )}

                    {/* Notice: place name missing (position found offline or the lookup failed) */}
                    {notice === "noAddress" && (
                        <AppNotice
                            type="warning"
                            variant="button"
                            icon={<MaterialDesignIcons name="map-marker-question-outline" size={22} color={theme.accent} />}
                            message={tr.labels.locationNameNotFound}
                            buttonText={tr.buttons.retry}
                            buttonIcon={<Ionicons name="refresh" size={18} color={theme.accent} />}
                            loading={prayersLoading}
                            onPress={handleLocationRetry}
                        />
                    )}

                    {/* Prayers List */}
                    <PrayersList
                        prayerTimes={prayerTimes}
                        prayerTimesDate={prayerTimesDate}
                        currentPrayerName={currentPrayerName}
                    />
                </AppCard>

                {/* 7. PRAYER PROGRESS CARD */}
                <AppCard>
                    <PrayerProgressCard />
                </AppCard>

            </ScrollView>
        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Prayers List Card
    prayersListContainer: {
        overflow: 'hidden',
    },
    // Prayer List - Header
    prayersListHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 13,
        paddingHorizontal: 12,
        // Soft shadow below instead of a divider
        zIndex: 1,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    calendarLeftIcon: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dateLocationRow: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dateInfoText: {
        fontSize: 14.4,
        fontWeight: '600',
        letterSpacing: 0.3,
        // textTransform: 'uppercase',
        marginBottom: 7,
        includeFontPadding: false,
    },
    locationInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        maxWidth: '100%',
        opacity: 0.6,
        gap: 5,
    },
    locationInfoText: {
        fontSize: 13,
        letterSpacing: 0.3,
        includeFontPadding: false,
    },
    chevronRightIcon: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
