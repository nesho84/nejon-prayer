import AppCard from "@/components/AppCard";
import ModalSheet, { ModalSheetRef } from "@/components/ModalSheet";
import { globalStyles, HIT_SLOP_8, LINE_1PX } from "@/constants/styles";
import { HOLIDAYS_TR } from "@/constants/translations/holidays.tr";
import { RAMAZANI_TR } from "@/constants/translations/ramazani.tr";
import { getHolidayDate, getRamadanStatus } from "@/services/holidaysService";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { formatDateKeyLong, shiftDateKey, toDateKey } from "@/utils/datetime";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const MAX_SHIFT_DAYS = 2; // from the calendar date

export default function HolidaySettingsScreen() {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);
  const language = useLanguageStore((state) => state.language);
  const yearlyHolidays = useHolidaysStore((state) => state.yearlyHolidays);
  const originalDates = useHolidaysStore((state) => state.originalDates);
  const setHolidayDate = useHolidaysStore((state) => state.setHolidayDate);
  const holidaysTr = HOLIDAYS_TR[language] ?? HOLIDAYS_TR.en;
  const ramazaniTr = RAMAZANI_TR[language] ?? RAMAZANI_TR.en;

  // The current or next Ramadan, until a week after its Eid (so a change can be undone)
  const weekAgo = shiftDateKey(toDateKey(), -7);
  const ramadan = yearlyHolidays ? getRamadanStatus(yearlyHolidays, weekAgo) : null;

  // Local state (preview before saving)
  const [tempDays, setTempDays] = useState(0);

  // Refs
  const modalSheetRef = useRef<ModalSheetRef>(null);

  // ------------------------------------------------------------
  // Save changes to store and dismiss the bottom sheet
  // ------------------------------------------------------------
  const handleSave = () => {
    if (yearlyHolidays && ramadan && tempDays !== 0) {
      const qadrDate = getHolidayDate(yearlyHolidays, 'laylat_qadr', ramadan.startDate);

      setHolidayDate('ramadan_start', ramadan.startDate, shiftDateKey(ramadan.startDate, tempDays));
      setHolidayDate('eid_fitr', ramadan.eidDate, shiftDateKey(ramadan.eidDate, tempDays));
      if (qadrDate) {
        setHolidayDate('laylat_qadr', qadrDate, shiftDateKey(qadrDate, tempDays));
      }
      setTempDays(0);
    }
    modalSheetRef.current?.close();
  };

  // ------------------------------------------------------------
  // Handle close
  // ------------------------------------------------------------
  const handleClose = () => {
    modalSheetRef.current?.close();
  };

  // ------------------------------------------------------------
  // Render − / + button
  // ------------------------------------------------------------
  const renderStepButton = (icon: "minus" | "plus", step: number) => {
    if (!ramadan) {
      return null;
    }
    const originalStart = originalDates.ramadan_start?.[ramadan.startDate] ?? ramadan.startDate;
    const newStart = shiftDateKey(ramadan.startDate, tempDays + step);
    const isDisabled = newStart < shiftDateKey(originalStart, -MAX_SHIFT_DAYS) || newStart > shiftDateKey(originalStart, MAX_SHIFT_DAYS);

    return (
      <Pressable
        testID={`ramadan-${icon}`}
        onPress={() => setTempDays(tempDays + step)}
        disabled={isDisabled}
        hitSlop={HIT_SLOP_8}
        accessibilityRole="button"
        accessibilityLabel={step < 0 ? tr.labels.a11yDecrease : tr.labels.a11yIncrease}
        style={({ pressed }) => [styles.stepButton, { backgroundColor: pressed ? theme.pressed : theme.accentLight, opacity: isDisabled ? 0.35 : 1 }]}
      >
        <MaterialDesignIcons name={icon} size={18} color={theme.accent} />
      </Pressable>
    );
  };

  // Fixed Footer with Cancel/Save buttons
  const fixedFooter = (
    <View style={[globalStyles.bottomSheetFooter, { backgroundColor: theme.card, borderTopColor: theme.divider2 }]}>
      {/* Cancel Button */}
      <TouchableOpacity style={[globalStyles.bottomSheetButton, { backgroundColor: theme.overlayLight, borderColor: theme.borderButton }]} onPress={handleClose} activeOpacity={0.6}>
        <Text style={[globalStyles.bottomSheetButtonText, { color: theme.text2 }]}>
          {tr.buttons.cancel}
        </Text>
      </TouchableOpacity>
      {/* Action Button */}
      <TouchableOpacity style={[globalStyles.bottomSheetButton, { backgroundColor: theme.overlay, borderColor: theme.borderButton }]} onPress={handleSave} activeOpacity={0.6}>
        <Text style={[globalStyles.bottomSheetButtonText, { color: theme.accent }]}>
          {tr.buttons.save}
        </Text>
      </TouchableOpacity>
    </View>
  );

  // Main Component
  return (
    <ModalSheet
      ref={modalSheetRef}
      size="lg"
      colors={{ sheetBackgroundColor: theme.bg2, handleColor: theme.handle }}
      footer={fixedFooter}
    >

      <View style={globalStyles.bottomSheetContainer}>
        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={[styles.headerTitle, { color: theme.accent }]} numberOfLines={1} adjustsFontSizeToFit>
            {holidaysTr.settingsTitle}
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>
            {holidaysTr.settingsSubtitle}
          </Text>
        </View>

        {/* ------ Ramadan and Eid dates ------ */}
        {ramadan && (
          <AppCard style={styles.settingCard}>
            <Text style={[styles.settingTitle, { color: theme.text2 }]}>
              {holidaysTr.settingsDates}:
            </Text>
            <View style={styles.stepRow}>
              {renderStepButton("minus", -1)}
              <Text style={[styles.startDate, { color: theme.text }]}>
                {formatDateKeyLong(shiftDateKey(ramadan.startDate, tempDays), tr.labels.localeDate)}
              </Text>
              {renderStepButton("plus", 1)}
            </View>
            <Text style={[styles.eidDate, { color: theme.textSecondary }]}>
              {`${ramadan.length} ${tr.labels.days}  ·  ${ramazaniTr.eidOn}: ${formatDateKeyLong(shiftDateKey(ramadan.eidDate, tempDays), tr.labels.localeDate)}`}
            </Text>

            {/* Divider */}
            <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />

            <Text style={[styles.note, { color: theme.textMuted }]}>
              {holidaysTr.settingsNote}
            </Text>
          </AppCard>
        )}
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

  // Settings Card
  settingCard: {
    padding: 16,
  },
  settingTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startDate: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  eidDate: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 2,
  },
  divider: {
    height: LINE_1PX,
    marginTop: 14,
    marginBottom: 10,
  },
  note: {
    fontSize: 14,
    lineHeight: 20,
  },
});
