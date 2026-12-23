import AppCard from "@/components/AppCard";
import AppLayout from "@/components/AppLayout";
import AppNotice from "@/components/AppNotice";
import HolidaysCard from "@/components/HolidaysCard";
import { globalStyles, HIT_SLOP_8 } from "@/constants/styles";
import { HOLIDAYS_TR } from "@/constants/translations/holidays.tr";
import { useDebugStore } from "@/debug/debugStore";
import { getRamadanStatus } from "@/services/holidaysService";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { ALL_HOLIDAYS, HolidayName } from "@/types/holiday.types";
import { toDateKey } from "@/utils/datetime";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface HolidayItem {
    key: string;
    name: HolidayName;
    gregorianDate: string;
    isPast: boolean;
}

export default function HolidaysScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const language = useLanguageStore((state) => state.language);
    const tr = useLanguageStore((state) => state.tr);
    const savedHolidays = useHolidaysStore((state) => state.yearlyHolidays);
    const isLoading = useHolidaysStore((state) => state.isLoading);
    const internetConnection = useDeviceSettingsStore((state) => state.internetConnection);
    const holidaysTr = HOLIDAYS_TR[language] ?? HOLIDAYS_TR.en;

    // DEBUG: show the screen without its dates (Debug Panel toggle)
    const forceNoDates = useDebugStore((state) => state.forceError === "noHolidayDates");
    const yearlyHolidays = forceNoDates ? null : savedHolidays;

    // Settings icon only with dates to change
    const ramadan = yearlyHolidays ? getRamadanStatus(yearlyHolidays, toDateKey()) : null;

    // Local state
    const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = 12;
    const bottomInset = insets.bottom + 12;

    // ------------------------------------------------------------
    // Every holiday's dates over the downloaded years, without duplicates, sorted
    // ------------------------------------------------------------
    const ALL_DATES = useMemo(() => {
        if (!yearlyHolidays) return {} as Record<HolidayName, string[]>;
        const result = {} as Record<HolidayName, string[]>;
        for (const name of ALL_HOLIDAYS) {
            result[name] = [...new Set(yearlyHolidays[name] ?? [])].sort();
        }
        return result;
    }, [yearlyHolidays]);

    // ------------------------------------------------------------
    // This year and next, when they have dates
    // ------------------------------------------------------------
    const AVAILABLE_YEARS = useMemo(() => {
        const currentYear = new Date().getFullYear();
        const allDates = Object.values(ALL_DATES).flat();
        return [...new Set(allDates.map(d => parseInt(d.substring(0, 4))))]
            .filter(y => y >= currentYear && y <= currentYear + 1)
            .sort();
    }, [ALL_DATES]);

    // ------------------------------------------------------------
    // Items — the selected year's dates (a holiday can fall twice in one year)
    // sorted chronologically, past ones flagged
    // ------------------------------------------------------------
    const ITEMS: HolidayItem[] = useMemo(() => {
        if (!yearlyHolidays) return [];
        const today = toDateKey();
        const items: HolidayItem[] = [];
        for (const name of ALL_HOLIDAYS) {
            const dates = ALL_DATES[name];
            if (!dates?.length) continue;
            // No date in the selected year: nearest upcoming, then last past
            const inYear = dates.filter(d => d.startsWith(String(selectedYear)));
            const upcoming = dates.find(d => d >= today);
            const shownDates = inYear.length > 0 ? inYear : [upcoming ?? dates[dates.length - 1]];
            for (const gregorianDate of shownDates) {
                items.push({ key: `${name}-${gregorianDate}`, name, gregorianDate, isPast: gregorianDate < today });
            }
        }
        return items.sort((a, b) => a.gregorianDate.localeCompare(b.gregorianDate));
    }, [ALL_DATES, selectedYear, yearlyHolidays]);

    // ------------------------------------------------------------
    // Swipe left → next year, right → previous. Clamped at both ends;
    // the year badges are the indication that the year changed.
    // ------------------------------------------------------------
    const yearSwipe = useMemo(() =>
        Gesture.Pan()
            .enabled(AVAILABLE_YEARS.length > 1)
            .activeOffsetX([-20, 20])
            .failOffsetY([-15, 15])
            // Plain state update, no UI-thread work
            .runOnJS(true)
            .onEnd((e) => {
                if (Math.abs(e.translationX) < 60 && Math.abs(e.velocityX) < 500) return;
                const dir = e.translationX < 0 ? 1 : -1;
                setSelectedYear((prev) => AVAILABLE_YEARS[AVAILABLE_YEARS.indexOf(prev) + dir] ?? prev);
            }),
        [AVAILABLE_YEARS]);

    // ------------------------------------------------------------
    // Retry the download
    // ------------------------------------------------------------
    const handleRetry = () => useHolidaysStore.getState().loadHolidays();

    // ------------------------------------------------------------
    // Render item — the card owns the info/share actions
    // ------------------------------------------------------------
    const renderItem = useCallback(({ item }: { item: HolidayItem }) => (
        <HolidaysCard
            testID={`holiday-${item.name}`}
            holiday={item}
            style={styles.itemCard}
            dimmed={item.isPast}
        />
    ), []);

    // Main Component
    return (
        <AppLayout>
            {/* Settings icon (only with dates) */}
            <Stack.Screen
                options={{
                    headerRight: ramadan ? () => (
                        <Pressable
                            style={({ pressed }) => [globalStyles.iconButton, { marginRight: -8 }, pressed && { backgroundColor: theme.pressed }]}
                            hitSlop={HIT_SLOP_8}
                            onPress={() => router.navigate('/(sheets)/holidaySettings')}
                            accessibilityRole="button"
                            accessibilityLabel={holidaysTr.settingsTitle}
                        >
                            <Ionicons name="settings-outline" size={24} color={theme.text2} />
                        </Pressable>
                    ) : undefined,
                }}
            />

            {/* ITEMS List — horizontal swipe switches the year */}
            <GestureDetector gesture={yearSwipe}>
                <View style={globalStyles.container}>
                    <FlashList
                        data={ITEMS}
                        keyExtractor={(item) => item.key}
                        overrideProps={{ estimatedItemSize: 130 }}
                        ListHeaderComponent={
                            // HEADER
                            <AppCard
                                style={[
                                    globalStyles.headerCard,
                                    AVAILABLE_YEARS.length > 1 ? styles.stackedHeader : {},
                                    { borderColor: theme.gray, backgroundImage: `linear-gradient(160deg, ${theme.gray}40 0%, ${theme.card} 70%)` },
                                ]}
                            >
                                <View style={globalStyles.headerRow}>
                                    <View style={globalStyles.headerText}>
                                        <Text style={[globalStyles.headerTitle, { color: theme.text }]}>{holidaysTr.headerTitle}</Text>
                                        <Text style={[globalStyles.headerSubtitle, { color: theme.textSecondary }]}>{holidaysTr.headerSubtitle}</Text>
                                    </View>
                                    <View style={[globalStyles.headerIcon, { backgroundColor: theme.gray + '25' }]}>
                                        <MaterialDesignIcons name="calendar-month-outline" size={26} color={theme.gray} />
                                    </View>
                                </View>
                                {/* Divider */}
                                {AVAILABLE_YEARS.length > 1 && (
                                    <View style={[globalStyles.headerDivider, styles.stackedDivider, { backgroundColor: theme.divider2 }]} />
                                )}
                                {/* Year badges */}
                                {AVAILABLE_YEARS.length > 1 && (
                                    <View style={styles.yearLinks}>
                                        {AVAILABLE_YEARS.map((year) => (
                                            <TouchableOpacity
                                                key={year}
                                                activeOpacity={0.7}
                                                onPress={() => setSelectedYear(year)}
                                                style={[
                                                    styles.yearBadge,
                                                    {
                                                        backgroundColor: selectedYear === year ? theme.gray + '20' : 'transparent',
                                                        borderColor: selectedYear === year ? theme.gray : theme.divider2,
                                                    },
                                                ]}
                                            >
                                                <Text style={[
                                                    styles.yearBadgeText,
                                                    { color: selectedYear === year ? theme.gray : theme.placeholder },
                                                ]}>
                                                    {year}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </AppCard>
                        }
                        renderItem={renderItem}
                        ListEmptyComponent={
                            // Dates not downloaded
                            <AppNotice
                                type={internetConnection ? "error" : "warning"}
                                variant="button"
                                icon={internetConnection
                                    ? <Ionicons name="alert-circle-outline" size={22} color={theme.danger} />
                                    : <Ionicons name="cloud-offline-outline" size={22} color={theme.accent} />}
                                message={holidaysTr.noDatesText}
                                buttonText={tr.buttons.retry}
                                buttonIcon={<Ionicons name="refresh" size={18} color={internetConnection ? theme.danger : theme.accent} />}
                                loading={isLoading}
                                onPress={handleRetry}
                                style={styles.notice}
                            />
                        }
                        ListFooterComponent={ITEMS.length > 0 ? (
                            // FOOTER
                            <AppCard style={[styles.footerCard, { backgroundColor: theme.card, borderLeftColor: theme.placeholder }]}>
                                <Text style={[styles.footerText, { color: theme.placeholder }]}>
                                    {holidaysTr.footerText}
                                </Text>
                            </AppCard>
                        ) : null}
                        contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomInset }}
                        showsVerticalScrollIndicator={false}
                    />
                </View>
            </GestureDetector>

        </AppLayout>
    );
}

const styles = StyleSheet.create({
    // Item cards
    itemCard: {
        padding: 16,
        marginHorizontal: 8,
        marginBottom: 10,
    },

    // Header with a second row: tighter padding
    stackedHeader: {
        paddingTop: 18,
        paddingBottom: 14,
    },
    stackedDivider: {
        marginTop: 20.5,
    },

    // Year badges (inside header)
    yearLinks: {
        flexDirection: "row",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: 14,
        marginTop: 4,
        marginBottom: 2,
    },
    yearBadge: {
        paddingHorizontal: 18,
        height: 34,
        borderRadius: 17,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    yearBadgeText: {
        fontSize: 15,
        fontWeight: "600",
    },

    // Empty-state notice: card spacing, not the Home strip spacing
    notice: {
        marginTop: 0,
        marginHorizontal: 8,
    },

    // Footer card
    footerCard: {
        padding: 22,
        borderLeftWidth: 4,
        marginHorizontal: 8,
        marginBottom: 10,
    },
    footerText: {
        fontSize: 14,
        lineHeight: 22,
        fontWeight: "400",
        fontStyle: "italic",
        textAlign: "justify",
    },
});
