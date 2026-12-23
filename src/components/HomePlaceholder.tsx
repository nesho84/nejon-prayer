import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import AppNotice from "@/components/AppNotice";
import HolidaysCard from "@/components/HolidaysCard";
import PrayerProgressCard from "@/components/PrayerProgressCard";
import PrayerRow from "@/components/PrayerRow";
import QuotesCarouselCard from "@/components/QuotesCarouselCard";
import QuranPlaying from "@/components/QuranPlaying";
import { globalStyles } from "@/constants/styles";
import { useDebugStore } from "@/debug/debugStore";
import { useLanguageStore } from "@/store/languageStore";
import { usePrayersStore } from "@/store/prayersStore";
import { useThemeStore } from "@/store/themeStore";
import { ALL_PRAYERS, MAIN_PRAYERS } from "@/types/prayer.types";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";

// Countdown ring
const RING_SIZE = 155;
const RING_STROKE = 6;
// Placeholder for every missing time (ring + rows)
const EMPTY_TIME = "--:--";

// HomeScreen stand-in while there are no prayer times (offline / no location) —
// same layout, prayer actions disabled
export default function HomePlaceholder() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const tr = useLanguageStore((state) => state.tr);
    const storedError = usePrayersStore((state) => state.prayersError);

    // DEBUG: force-show one of the reasons (Debug Panel toggles)
    const forceNoPrayerTimes = useDebugStore((state) => state.forceNoPrayerTimes);
    const prayersError = forceNoPrayerTimes ?? storedError ?? "prayersLoadError";

    // Red notice: really failed. No internet and no location stay gold
    const loadFailed = prayersError === "prayersError" || prayersError === "prayersLoadError" || prayersError === "locationError";

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = insets.top + 4;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Handle Retry: re-fetch the prayer times (AppLoading shows while loading)
    // ------------------------------------------------------------
    const handleRetry = () => usePrayersStore.getState().retryPrayerTimes();

    // ------------------------------------------------------------
    // The icon says why: no location, no internet, or a failure
    // ------------------------------------------------------------
    function getNoticeIcon() {
        const color = loadFailed ? theme.danger : theme.accent;
        if (prayersError === "locationSet" || prayersError === "locationError") {
            return <MaterialDesignIcons name="map-marker-off-outline" size={22} color={color} />;
        }
        if (prayersError === "prayersDownloadOffline") {
            return <Ionicons name="cloud-offline-outline" size={22} color={color} />;
        }
        return <Ionicons name="alert-circle-outline" size={22} color={color} />;
    }

    // Main Component
    return (
        <AppLayout>

            <ScrollView
                style={[globalStyles.scrollContainer, { backgroundColor: theme.bg }]}
                contentContainerStyle={[globalStyles.scrollContent, { paddingTop: topInset, paddingBottom: bottomInset }]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    // HomeScreen swaps to AppLoading while loading, so this never shows as refreshing
                    <RefreshControl refreshing={false} onRefresh={handleRetry} tintColor={theme.accent} colors={[theme.accent]} />
                }
            >

                {/* 1. Empty countdown ring */}
                <AppCard>
                    <View style={styles.ringRow}>
                        {/* Left: previous prayer */}
                        <View style={styles.sideColumn}>
                            <MaterialDesignIcons name="clock-outline" size={21} color={theme.accent} style={styles.sideIcon} />
                            <Text style={[styles.sideLabel, { color: theme.text2 }]}>—</Text>
                            <Text style={[styles.sideTime, { color: theme.text2 }]}>{EMPTY_TIME}</Text>
                        </View>

                        {/* Center: empty circle */}
                        <View style={[styles.circleWrapper, { width: RING_SIZE, height: RING_SIZE }]}>
                            <Svg width={RING_SIZE} height={RING_SIZE}>
                                <Circle
                                    stroke={theme.border}
                                    cx={RING_SIZE / 2}
                                    cy={RING_SIZE / 2}
                                    r={(RING_SIZE - RING_STROKE) / 2}
                                    strokeWidth={RING_STROKE}
                                    fill="transparent"
                                />
                            </Svg>
                            <View style={styles.ringIcon}>
                                <MaterialDesignIcons name="clock-outline" size={21} color={theme.accent} style={styles.ringIconOpacity} />
                            </View>
                            <View style={styles.ringInner}>
                                <Text style={[styles.ringName, { color: theme.textMuted }]}>» — «</Text>
                                <Text style={[styles.ringTime, { color: theme.placeholder }]}>{EMPTY_TIME}</Text>
                            </View>
                        </View>

                        {/* Right: after-next prayer */}
                        <View style={styles.sideColumn}>
                            <MaterialDesignIcons name="clock-outline" size={21} color={theme.accent} style={styles.sideIcon} />
                            <Text style={[styles.sideLabel, { color: theme.text2 }]}>—</Text>
                            <Text style={[styles.sideTime, { color: theme.text2 }]}>{EMPTY_TIME}</Text>
                        </View>
                    </View>
                </AppCard>

                {/* 2–4. Offline-capable cards */}
                <QuotesCarouselCard />
                <HolidaysCard />
                <QuranPlaying />

                {/* 5. Prayers card */}
                <AppCard style={styles.prayersListContainer}>
                    {/* Empty date header */}
                    <View style={[styles.prayersListHeader, { backgroundColor: theme.card }]}>
                        <View style={styles.headerSideIcon}>
                            <Ionicons name="calendar-outline" size={22} color={theme.text} style={styles.headerIconOpacity} />
                        </View>
                        <View style={styles.dateLocationColumn}>
                            <Text style={[styles.dateInfoText, { color: theme.text2 }]}>—, —</Text>
                            <Text style={[styles.locationInfoText, { color: theme.text2 }]}>—</Text>
                        </View>
                        <View style={styles.headerSideIcon}>
                            <Ionicons name="chevron-forward" size={22} color={theme.text} style={styles.headerIconOpacity} />
                        </View>
                    </View>

                    {/* Why there are no times, with Retry */}
                    <AppNotice
                        type={loadFailed ? "error" : "warning"}
                        variant="button"
                        icon={getNoticeIcon()}
                        message={tr.labels[prayersError]}
                        buttonText={tr.buttons.retry}
                        buttonIcon={<Ionicons name="refresh" size={18} color={loadFailed ? theme.danger : theme.accent} />}
                        onPress={handleRetry}
                    />

                    {/* Prayers — empty times, presses blocked */}
                    <View style={styles.prayersList} pointerEvents="none">
                        {ALL_PRAYERS.map((prayerName) => (
                            <PrayerRow
                                key={prayerName}
                                prayerName={prayerName}
                                prayerTime={EMPTY_TIME}
                                isTrackable={MAIN_PRAYERS.includes(prayerName)}
                                isPrayed={false}
                                notifState="off"
                                // Only renders the bell — the press is blocked above
                                onNotifIconPress={() => { }}
                            />
                        ))}
                    </View>
                </AppCard>

                {/* 6. Empty My Progress */}
                <AppCard>
                    <PrayerProgressCard empty />
                </AppCard>

            </ScrollView>
        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Countdown ring
    ringRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 8,
        gap: 10,
    },
    circleWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    ringIcon: {
        position: 'absolute',
        top: RING_STROKE + 15,
        alignSelf: 'center',
    },
    ringIconOpacity: {
        opacity: 0.4,
    },
    ringInner: {
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
    },
    ringName: {
        fontSize: 18,
        marginBottom: 2,
    },
    ringTime: {
        fontSize: 25,
        fontWeight: '400',
    },
    sideColumn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
    },
    sideIcon: {
        opacity: 0.35,
        marginBottom: 2,
    },
    sideLabel: {
        fontSize: 13,
        fontWeight: '600',
        opacity: 0.5,
    },
    sideTime: {
        fontSize: 21,
        fontWeight: '400',
        opacity: 0.4,
    },

    // Prayers card
    prayersListContainer: {
        overflow: 'hidden',
    },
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
    headerSideIcon: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerIconOpacity: {
        opacity: 0.35,
    },
    dateLocationColumn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dateInfoText: {
        fontSize: 14.4,
        fontWeight: '600',
        letterSpacing: 0.3,
        marginBottom: 7,
        includeFontPadding: false,
        opacity: 0.5,
    },
    locationInfoText: {
        fontSize: 13,
        letterSpacing: 0.3,
        includeFontPadding: false,
        opacity: 0.4,
    },
    prayersList: {
        paddingTop: 10,
        paddingBottom: 15,
        paddingHorizontal: 7,
        gap: 7,
    },
});
