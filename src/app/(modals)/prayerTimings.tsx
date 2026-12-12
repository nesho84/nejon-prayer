import AppCard from "@/components/AppCard";
import ModalSheet, { ModalSheetRef } from "@/components/ModalSheet";
import PrayerRow from "@/components/PrayerRow";
import { showStoreReviewModal } from "@/components/StoreReviewModal";
import { globalStyles } from "@/constants/styles";
import { canShowStoreReview } from "@/hooks/useAutoModalsSync";
import { useLanguageStore } from "@/store/languageStore";
import { useLocationStore } from "@/store/locationStore";
import { usePrayersStore } from "@/store/prayersStore";
import { usePrayersTrackingStore } from "@/store/prayersTrackingStore";
import { useThemeStore } from "@/store/themeStore";
import { MAIN_PRAYERS, PrayerName, PrayerTimeEntry } from "@/types/prayer.types";
import { isTimePast, toDateKey } from "@/utils/datetime";
import { getDayPrayedCount } from "@/utils/tracking";
import DateTimePicker, { DateTimePickerChangeEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function PrayerTimingsScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const tr = useLanguageStore((state) => state.tr);
    const location = useLocationStore((state) => state.location);
    const fullAddress = useLocationStore((state) => state.fullAddress);
    const timeZone = useLocationStore((state) => state.timeZone);
    const yearlyPrayerTimes = usePrayersStore((state) => state.yearlyPrayerTimes);
    const prayersError = usePrayersStore((state) => state.prayersError);
    const prayersLoading = usePrayersStore((state) => state.isLoading);
    const retryPrayerTimes = usePrayersStore((state) => state.retryPrayerTimes);
    const tracking = usePrayersTrackingStore((state) => state.tracking);
    const markPrayed = usePrayersTrackingStore((state) => state.markPrayed);
    const unmarkPrayed = usePrayersTrackingStore((state) => state.unmarkPrayed);

    // Route params — optional date from calendar tap
    const { date: dateParam } = useLocalSearchParams<{ date?: string }>();

    // Local state
    const [selectedDate, setSelectedDate] = useState(() => {
        if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
            const [y, m, d] = dateParam.split('-').map(Number);
            return new Date(y, m - 1, d);
        }
        return new Date();
    });
    const [showDatePicker, setShowDatePicker] = useState(false);

    // Refs
    const modalSheetRef = useRef<ModalSheetRef>(null);

    // Derived date info
    const selectedDateKey = toDateKey(selectedDate);
    const todayKey = toDateKey();
    const isSelectedPastDay = selectedDateKey < todayKey;
    const isSelectedToday = selectedDateKey === todayKey;

    // Edge case checks for year boundaries (for better UX when navigating with arrows)
    const isFirstDayOfYear = selectedDate.getMonth() === 0 && selectedDate.getDate() === 1;
    const isLastDayOfYear = selectedDate.getMonth() === 11 && selectedDate.getDate() === 31;

    // ------------------------------------------------------------
    // Change date by offset
    // ------------------------------------------------------------
    const changeDate = (dayOffset: number) => {
        const newDate = new Date(selectedDate);
        newDate.setDate(newDate.getDate() + dayOffset);

        if (newDate.getFullYear() !== new Date().getFullYear()) return;

        setSelectedDate(newDate);
    };

    // ------------------------------------------------------------
    // Handle date picker change
    // ------------------------------------------------------------
    const onDateChange = (event: DateTimePickerChangeEvent, date?: Date) => {
        if (!date) return;

        // Android: always close the modal dialog immediately
        if (Platform.OS === 'android') setShowDatePicker(false);

        // Only update if the date actually changed
        if (
            date.getFullYear() !== selectedDate.getFullYear() ||
            date.getMonth() !== selectedDate.getMonth() ||
            date.getDate() !== selectedDate.getDate()
        ) {
            setSelectedDate(date);
        }

        // iOS: close only after a valid date is confirmed
        if (Platform.OS === 'ios') setShowDatePicker(false);
    };

    // ------------------------------------------------------------
    // Check if selected date is today
    // ------------------------------------------------------------
    const isToday = () => isSelectedToday;

    // ------------------------------------------------------------
    // Handle marking/unmarking prayers as prayed
    // (future prayers never get here — their row flashes red instead)
    // ------------------------------------------------------------
    const handleMark = useCallback(async (prayerName: PrayerName, isPrayed: boolean) => {
        // Tactile feedback on a valid mark/unmark tap
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        // Mark/unmark the prayer for the selected date
        // eslint-disable-next-line no-unused-expressions
        isPrayed
            ? unmarkPrayed(prayerName as PrayerName, selectedDateKey, 'calendar')
            : await markPrayed(prayerName as PrayerName, selectedDateKey, 'calendar');

        // 3rd prayer marked for this day (any day) — ask for a store review
        if (!isPrayed && getDayPrayedCount(usePrayersTrackingStore.getState().tracking, selectedDateKey) === 3 && canShowStoreReview()) {
            showStoreReviewModal();
        }
    }, [markPrayed, unmarkPrayed, selectedDateKey]);

    // ------------------------------------------------------------
    // Handle close
    // ------------------------------------------------------------
    const handleClose = () => {
        modalSheetRef.current?.close();
    }

    // ------------------------------------------------------------
    // Prayer times for the selected date, read from the saved year
    // ------------------------------------------------------------
    const selectedTimes = location ? yearlyPrayerTimes?.[selectedDateKey] : null;
    const prayerEntries = selectedTimes
        ? (Object.entries(selectedTimes) as PrayerTimeEntry[])
        : [];

    // Fixed Footer with Cancel/Today buttons — a plain element, not a component
    // declared in render (avoids re-creating a component type every render)
    const fixedFooter = (
        <View style={[globalStyles.modalFooter, { backgroundColor: theme.card, borderTopColor: theme.divider2 }]}>
            {/* Cancel Button */}
            <TouchableOpacity style={[globalStyles.modalButton, { backgroundColor: theme.overlayLight, borderColor: theme.borderButton }]} onPress={handleClose} activeOpacity={0.6}>
                <Text style={[globalStyles.modalButtonText, { color: theme.text2 }]}>
                    {tr.buttons.cancel}
                </Text>
            </TouchableOpacity>
            {/* Action Button */}
            <TouchableOpacity
                style={[
                    globalStyles.modalButton,
                    { backgroundColor: theme.overlay, borderColor: theme.borderButton, opacity: isToday() ? 0.4 : 1 }
                ]}
                onPress={() => setSelectedDate(new Date())}
                disabled={isToday()}
                activeOpacity={0.6}
            >
                <Ionicons name="today" size={16} color={theme.accent} />
                <Text style={[globalStyles.modalButtonText, { color: theme.accent }]}>
                    {tr.buttons.today}
                </Text>
            </TouchableOpacity>
        </View>
    );

    // Main Content
    return (
        <ModalSheet
            ref={modalSheetRef}
            size="xxl"
            colors={{ sheetBackgroundColor: theme.bg2, handleColor: theme.handle }}
            footer={fixedFooter}
        >

            <View style={globalStyles.modalContainer}>
                {/* Prayer Times Header */}
                <View style={styles.headerContainer}>
                    <Text style={[styles.headerTitle, { color: theme.accent }]}>
                        {tr.labels.calendarTitle}
                    </Text>
                    <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>
                        {tr.labels.calendarSubtitle}
                    </Text>
                </View>

                {/* DATE PICKER CARD */}
                <AppCard>
                    <View style={styles.datePickerContainer}>
                        {/* Left Arrow */}
                        <Pressable
                            onPress={() => changeDate(-1)}
                            accessibilityRole="button"
                            accessibilityLabel={tr.labels.a11yPrevious}
                            style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
                        >
                            <Ionicons name="chevron-back" size={28} style={styles.arrowBack} color={isFirstDayOfYear ? theme.placeholder : theme.accent} />
                        </Pressable>

                        {/* Date Input (tap for calendar picker) */}
                        <TouchableOpacity
                            activeOpacity={0.6}
                            onPress={() => setShowDatePicker(true)}
                            style={[styles.dateInput, {
                                backgroundColor: theme.overlayLight,
                                borderColor: theme.divider
                            }]}
                        >
                            <Ionicons name="calendar-outline" size={20} color={theme.accent} />
                            <Text style={[styles.dateInputText, { color: theme.text }]}>
                                {selectedDate.toLocaleDateString(tr.labels.localeDate, {
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                }).replace(/^\p{L}|\s\p{L}(?!\.)/gu, c => c.toUpperCase())}
                            </Text>
                            <Ionicons name="chevron-down" size={18} color={theme.text2} />
                        </TouchableOpacity>

                        {/* DATE PICKER */}
                        {showDatePicker && (
                            <DateTimePicker
                                value={selectedDate}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                minimumDate={new Date(new Date().getFullYear(), 0, 1)}
                                maximumDate={new Date(new Date().getFullYear(), 11, 31)}
                                onValueChange={onDateChange}
                                onDismiss={() => setShowDatePicker(false)}
                            />
                        )}

                        {/* Right Arrow */}
                        <Pressable
                            onPress={() => changeDate(1)}
                            accessibilityRole="button"
                            accessibilityLabel={tr.labels.a11yNext}
                            style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
                        >
                            <Ionicons name="chevron-forward" size={28} style={styles.arrowForward} color={isLastDayOfYear ? theme.placeholder : theme.accent} />
                        </Pressable>
                    </View>
                </AppCard>

                {/* PRAYER TIMES CARD */}
                <AppCard style={styles.prayersListContainer}>
                    {/* Location & Timezone */}
                    <View style={[styles.prayersListHeader, { backgroundColor: theme.card }]}>
                        <View style={styles.locationInfoRow}>
                            <Ionicons name="globe-outline" size={17} color={theme.accent} style={{ marginLeft: -10 }} />
                            <Text style={[styles.locationInfoText, { color: theme.text2 }]} numberOfLines={1} ellipsizeMode="tail">
                                {timeZone?.location || fullAddress || tr.labels.locationUnknown}
                            </Text>
                        </View>
                        {timeZone && (
                            <Text style={[styles.timezoneInfoText, { color: theme.text2 }]}>
                                {timeZone.zoneName || ""} • {timeZone.offset || ""}
                            </Text>
                        )}
                    </View>

                    {/* Prayers List */}
                    <View style={styles.prayersRowContainer}>
                        {prayerEntries.length > 0 ? (
                            prayerEntries.map(([prayerName, prayerTime], index) => {
                                const isLast = index === prayerEntries.length - 1;
                                const isTrackable = MAIN_PRAYERS.includes(prayerName as PrayerName);
                                const isPast = isTrackable && (isSelectedPastDay || (isSelectedToday && isTimePast(prayerTime)));
                                const isPrayed = isTrackable && tracking[selectedDateKey]?.[prayerName as PrayerName]?.status === 'prayed';
                                // Future prayers can't be marked, but a wrong mark can always be undone
                                const isLocked = isTrackable && !isPast && !isPrayed;

                                // Date in the key: a row's red flash must not carry over to the next date
                                return (
                                    <View key={`${selectedDateKey}-${prayerName}`}>
                                        <PrayerRow
                                            prayerName={prayerName}
                                            prayerTime={prayerTime}
                                            isTrackable={isTrackable}
                                            isPrayed={isPrayed}
                                            variant="plain"
                                            isLocked={isLocked}
                                            onTrackingPress={() => handleMark(prayerName as PrayerName, isPrayed)}
                                        />

                                        {/* Prayer Divider */}
                                        {!isLast && (
                                            <View style={[styles.prayerDivider, { backgroundColor: theme.borderCard }]} />
                                        )}
                                    </View>
                                );
                            })
                        ) : (
                            <View style={styles.noDataContainer}>
                                <Ionicons name="calendar-outline" size={48} color={theme.text2} />
                                <Text style={[styles.noDataText, { color: theme.text2 }]}>
                                    {prayersError || tr.labels.prayersError}
                                </Text>
                                <TouchableOpacity
                                    style={[globalStyles.modalButton, { backgroundColor: theme.overlay, borderColor: theme.borderButton, marginTop: 8 }, styles.retryButton]}
                                    onPress={retryPrayerTimes}
                                    disabled={prayersLoading}
                                    activeOpacity={0.6}
                                >
                                    {prayersLoading ? (
                                        <ActivityIndicator size="small" color={theme.text} />
                                    ) : (
                                        <>
                                            <Ionicons name="refresh" size={18} color={theme.text} />
                                            <Text style={[globalStyles.modalButtonText, { color: theme.text }]}>
                                                {tr.buttons.retry || "Retry"}
                                            </Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </AppCard>
            </View>

        </ModalSheet>
    );
}

const styles = StyleSheet.create({
    // Header styles
    headerContainer: {
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 6,
    },
    headerTitle: {
        fontSize: 26,
        fontWeight: '700',
        marginBottom: 4,
    },
    headerSubtitle: {
        fontSize: 15,
    },

    // Date Picker Card
    // Optical centring: chevrons nudged 1px toward their point
    arrowBack: {
        transform: [{ translateX: -1 }],
    },
    arrowForward: {
        transform: [{ translateX: 1 }],
    },
    datePickerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16,
        paddingHorizontal: 10,
    },
    dateInput: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 16,
        marginHorizontal: 8,
        borderRadius: 8,
        borderWidth: 1,
        gap: 8,
    },
    dateInputText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '500',
        textAlign: 'center',
    },

    // Prayers List Card
    prayersListContainer: {
        overflow: 'hidden',
    },
    // Prayer List - Header
    prayersListHeader: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 13,
        paddingHorizontal: 12,
        // Soft shadow below instead of a divider
        zIndex: 1,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    locationInfoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 6,
        gap: 8,
    },
    locationInfoText: {
        fontSize: 17,
        fontWeight: '500',
        includeFontPadding: false,
    },
    timezoneInfoText: {
        fontSize: 13,
        opacity: 0.7,
    },

    // Prayers List
    prayersRowContainer: {
        paddingTop: 7,
        paddingBottom: 14,
    },
    prayerDivider: {
        height: 1,
        marginHorizontal: 14,
    },

    // No Data State
    noDataContainer: {
        paddingVertical: 60,
        alignItems: 'center',
        gap: 16,
    },
    // Keeps the width while the spinner replaces the text
    retryButton: {
        minWidth: 120,
    },
    noDataText: {
        fontSize: 14,
        textAlign: 'center',
    },
});
