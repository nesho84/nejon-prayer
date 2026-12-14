import { globalStyles, HIT_SLOP_8 } from "@/constants/styles";
import { HOLIDAYS_TR } from "@/constants/translations/holidays.tr";
import { useDebugStore } from "@/debug/debugStore";
import { getNextHoliday } from "@/services/holidaysService";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { useModalStore } from "@/store/modalStore";
import { usePrayersStore } from "@/store/prayersStore";
import { useThemeStore } from "@/store/themeStore";
import { HOLIDAY_META, HolidayName, UpcomingHoliday } from "@/types/holiday.types";
import { ThemeColors } from "@/types/theme.types";
import { formatDateKey, toDateKey } from "@/utils/datetime";
import { shareText } from "@/utils/system";
import { Feather } from "@react-native-vector-icons/feather/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import React, { useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from "react-native";

type MCIcon = React.ComponentProps<typeof MaterialDesignIcons>['name'];
type ThemeKey = keyof ThemeColors;

interface Props {
  holiday?: Pick<UpcomingHoliday, 'name' | 'gregorianDate'>;  // omit → self-computed upcoming
  style?: ViewStyle | ViewStyle[];
  dimmed?: boolean;  // past holiday: fade the contents, keep the card solid
  testID?: string;
}

const HolidaysCard = React.memo(({ holiday, style, dimmed, testID }: Props) => {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);
  const language = useLanguageStore((state) => state.language);
  const yearlyHolidays = useHolidaysStore((state) => state.yearlyHolidays);
  const holidaysTr = HOLIDAYS_TR[language] ?? HOLIDAYS_TR.en;

  // Prayers store (keeps today in sync after midnight)
  const prayerTimesDate = usePrayersStore((state) => state.prayerTimesDate);

  // Local state — share confirmation
  const [isShared, setIsShared] = useState(false);
  // Pending label reset: a new tap cancels the old one
  const sharedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // DEBUG: force-show the holiday card on any day (Debug Panel toggles)
  const forceHoliday = useDebugStore((state) => state.forceHoliday);

  // ------------------------------------------------------------
  // Detect next upcoming holiday within its showFromDays window
  // ------------------------------------------------------------
  const upcoming = useMemo(() => {
    // A holiday was handed in — nothing to look up
    if (holiday) return null;
    if (!yearlyHolidays) return null;

    // DEBUG: force-show a fake upcoming holiday in 3 days (Debug Panel toggles)
    if (forceHoliday) {
      const fakeDates: Partial<Record<HolidayName, string>> = {
        ramadan_start: "2027-02-08",
        laylat_qadr: "2027-03-06",
        eid_fitr: "2027-03-10",
        eid_adha: "2027-05-16",
      };
      return { name: forceHoliday, gregorianDate: fakeDates[forceHoliday], daysUntil: 3 } as UpcomingHoliday;
    }

    // Compute real upcoming holiday based on dates
    return getNextHoliday(yearlyHolidays, prayerTimesDate ?? toDateKey());
  }, [holiday, yearlyHolidays, prayerTimesDate, forceHoliday]);

  const target = holiday ?? upcoming;

  // Nothing upcoming — render nothing
  if (!target) return null;

  // Metadata + translations — both complete records, clean access
  const meta = HOLIDAY_META[target.name];
  const holidayTr = holidaysTr.holidays[target.name];
  // Format date "2027-02-08" → "08.02.2027"
  const formattedDate = formatDateKey(target.gregorianDate);

  // ------------------------------------------------------------
  // Info modal — same design as the prayer celebration modal
  // ------------------------------------------------------------
  const showInfo = () => {
    useModalStore.getState().show({
      type: 'alert',
      component: (
        <View style={globalStyles.bannerContainer}>
          <View style={[styles.modalIconCircle, { backgroundColor: theme.accentLight }]}>
            <MaterialDesignIcons name="information-variant-circle" size={40} color={theme.accent} />
          </View>
          <Text style={[globalStyles.bannerTitle, { color: theme.text }]}>{holidayTr.name}</Text>
          <Text style={[globalStyles.bannerMessage, { color: theme.textMuted }]}>{holidayTr.info}</Text>
        </View>
      ),
      buttons: [{
        label: 'OK',
        action: 'ok',
        buttonStyle: { backgroundColor: theme.accentLight, borderWidth: 1, borderColor: theme.borderGold },
        labelStyle: { fontSize: 16, fontWeight: '600', color: theme.accent },
      }],
    });
  };

  // ------------------------------------------------------------
  // Share — name, description and date; icon confirms for 10s
  // ------------------------------------------------------------
  const handleShare = async () => {
    if (await shareText(holidayTr.name, `${holidayTr.description}\n\n${formattedDate}`)) {
      setIsShared(true);
      if (sharedTimer.current) {
        clearTimeout(sharedTimer.current);
      }
      sharedTimer.current = setTimeout(() => setIsShared(false), 10000);
    }
  };

  const content = (
    <View style={[styles.content, dimmed && styles.dimmed]}>
      {/* Left - Icon Box */}
      <View style={[styles.leftRow, { borderColor: theme.divider2 }]}>
        {<MaterialDesignIcons name={meta.icon as MCIcon} size={meta.size} color={theme[meta.color as ThemeKey]} />}
      </View>

      {/* Middle — name, desc. and date */}
      <View style={styles.middleRow}>
        <Text style={[styles.name, { color: theme[meta.color as ThemeKey] }]}>{holidayTr.name}</Text>
        <Text style={[styles.desc, { color: theme.textMuted }]}>{holidayTr.description}</Text>
        <Text style={[styles.date, { color: theme.placeholder, opacity: 0.8 }]}>
          {formattedDate}
        </Text>
      </View>

      {/* Right — actions on a list row, countdown on the self-computing card */}
      {holiday ? (
        <View style={styles.iconsRow}>
          <Pressable
            testID={`info-${target.name}`}
            style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
            hitSlop={HIT_SLOP_8}
            onPress={showInfo}
            accessibilityRole="button"
            accessibilityLabel={tr.labels.a11yInfo}
          >
            <Feather name="info" size={21} color={theme.placeholder} />
          </Pressable>
          <Pressable
            testID={`share-${target.name}`}
            style={({ pressed }) => [globalStyles.iconButton, pressed && { backgroundColor: theme.pressed }]}
            hitSlop={HIT_SLOP_8}
            onPress={handleShare}
            accessibilityRole="button"
            accessibilityLabel={isShared ? tr.buttons.shared : tr.buttons.share}
          >
            <Feather name={isShared ? "check" : "share-2"} size={18} color={isShared ? theme.success : theme.placeholder} />
          </Pressable>
        </View>
      ) : (
        // Self-computing card — shows countdown to the next holiday
        <View style={styles.daysRow}>
          <Text style={[styles.days, { color: theme[meta.color as ThemeKey] }]}>{upcoming?.daysUntil}</Text>
          <Text style={[styles.daysLabel, { color: theme.placeholder }]}>{tr.labels.days}</Text>
        </View>
      )}
    </View>
  );

  const containerStyle = [styles.container, !style && styles.containerPadding, { backgroundColor: theme.card }, style];

  // A list row carries its own info button — only the self-computing card is pressable
  if (holiday) {
    return <View testID={testID} style={containerStyle}>{content}</View>;
  }

  return (
    <TouchableOpacity testID={testID} activeOpacity={0.7} onPress={showInfo} style={containerStyle}>
      {content}
    </TouchableOpacity>
  );
});

HolidaysCard.displayName = 'HolidaysCard';

export default HolidaysCard;

const styles = StyleSheet.create({
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    // Card Shadow
    borderRadius: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  dimmed: {
    opacity: 0.3,
  },
  // Default only — pass `style` and you own the padding
  containerPadding: {
    paddingVertical: 9,
    paddingHorizontal: 12,
  },

  // Left - Icon Box
  leftRow: {
    width: 55,
    height: 55,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    borderWidth: 1.5,
    borderRadius: 8,
  },

  // Middle — name and date
  middleRow: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
    includeFontPadding: false,
  },
  desc: {
    fontSize: 12,
    includeFontPadding: false,
  },
  date: {
    fontSize: 11,
    includeFontPadding: false,
  },

  // Right — action icons (list row)
  iconsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  // Right — days and label (self-computing card)
  daysRow: {
    alignItems: "center",
  },
  days: {
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 26,
    includeFontPadding: false,
    marginRight: 9,
  },
  daysLabel: {
    fontSize: 12,
    marginRight: 10,
  },
});
