import StatusBadge from '@/components/StatusBadge';
import { globalStyles, HIT_SLOP_8 } from '@/constants/styles';
import { useLanguageStore } from '@/store/languageStore';
import { usePrayersStore } from '@/store/prayersStore';
import { usePrayersTrackingStore } from '@/store/prayersTrackingStore';
import { useThemeStore } from '@/store/themeStore';
import { getMonthRows, getWeekDays } from '@/utils/calendar';
import { formatDate, keyToDate, toDateKey } from '@/utils/datetime';
import { getDayPrayedCount } from '@/utils/tracking';
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  empty?: boolean; // HomePlaceholder: "—" everywhere, nothing tappable
}

// Month view goes back this far (tracking keeps about 13 months)
const MAX_MONTHS_BACK = 12;

const PrayerProgressCard = React.memo(({ empty = false }: Props) => {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);

  // Prayers store (keeps today in sync after midnight)
  const prayerTimesDate = usePrayersStore((state) => state.prayerTimesDate);
  // Prayers Tracking store
  const tracking = usePrayersTrackingStore((state) => state.tracking);

  // Local state
  const [progressView, setProgressView] = useState<'week' | 'month'>('week');
  const [monthsBack, setMonthsBack] = useState(0);

  // Derived data for calendar rendering
  const today = prayerTimesDate ?? toDateKey();
  const todayDate = keyToDate(today);
  const weekDays = getWeekDays(todayDate);
  const viewedMonth = new Date(todayDate.getFullYear(), todayDate.getMonth() - monthsBack, 1);
  const monthRows = getMonthRows(viewedMonth);

  // ------------------------------------------------------------
  // Opens prayerTimings modal for the tapped date
  // ------------------------------------------------------------
  const openPrayerTimings = (dateKey: string) => () => {
    router.navigate(`/(sheets)/prayerTimings?date=${dateKey}`);
  };

  // ------------------------------------------------------------
  // Formatted month (e.g. "June 2026"), the viewed month in month view
  // ------------------------------------------------------------
  const formattedMonth = formatDate((progressView === 'month' ? viewedMonth : todayDate).getTime(), tr.labels.localeDate, { month: 'long', year: 'numeric' })
    .replace(/^\p{L}/gu, c => c.toUpperCase());

  // ------------------------------------------------------------
  // Returns the opacity for a cell based on whether it's in the future or outside the month
  // ------------------------------------------------------------
  const getCellOpacity = (isFuture: boolean, isOutsideMonth: boolean) => {
    if (isFuture) {
      return 0.25;
    }
    if (isOutsideMonth) {
      return 0.35;
    }
    return 0.8;
  };

  // ------------------------------------------------------------
  // Renders a single day cell
  // ------------------------------------------------------------
  const renderDayCell = (
    dateKey: string,
    dateNumber: number,
    options: { isOutsideMonth?: boolean } = {}
  ) => {
    const { isOutsideMonth = false } = options;
    const isFuture = empty || dateKey > today;
    const isToday = !empty && dateKey === today;
    const isPast = !isFuture;
    // Last year's days are view-only: the timings modal only has this year's prayer times
    const isLastYear = dateKey.slice(0, 4) !== today.slice(0, 4);
    const count = empty ? 0 : getDayPrayedCount(tracking, dateKey);

    const barColorByCount: Record<number, string> = {
      0: theme.placeholder,
      1: theme.danger,
      2: theme.brown,
      3: theme.gray,
      4: theme.pink,
      5: theme.green,
    };

    const barWidth = `${(count / 5) * 100}%` as const;
    const barColor = isPast ? barColorByCount[count] : theme.placeholder;
    const borderColor = isToday ? theme.accent2 : theme.borderCard;
    const fractionColor = isToday ? theme.accent2 : theme.text2;
    const cellOpacity = getCellOpacity(isFuture, isOutsideMonth);
    const dateNumColor = isToday ? theme.accent2 : theme.placeholder;

    const cellContent = (
      <>
        <View style={[styles.cellBox, { backgroundColor: theme.card, borderColor }]}>
          <Text style={[styles.fraction, { color: fractionColor, opacity: cellOpacity }]}>
            {isFuture ? '—' : `${count}/5`}
          </Text>
          <View style={[styles.barTrack, { opacity: cellOpacity, backgroundColor: theme.divider }]}>
            <View style={[styles.barFill, { width: barWidth, backgroundColor: barColor }]} />
          </View>
        </View>
        <Text style={[styles.dateNum, { color: dateNumColor, opacity: isOutsideMonth ? 0.4 : 1 }]}>
          {empty ? '—' : dateNumber}
        </Text>
      </>
    );

    if (isPast && !isLastYear) {
      return (
        <TouchableOpacity
          key={dateKey}
          style={styles.cellContainer}
          onPress={openPrayerTimings(dateKey)}
          activeOpacity={0.3}
          delayPressIn={0}
        >
          {cellContent}
        </TouchableOpacity>
      );
    }

    return (
      <View key={dateKey} style={styles.cellContainer}>
        {cellContent}
      </View>
    );
  };

  // Main Component
  return (
    <View style={styles.container} pointerEvents={empty ? 'none' : 'auto'}>

      {/* Header */}
      <View style={styles.header}>
        {/* Left: Title */}
        <View style={styles.titleLeftRow}>
          <MaterialDesignIcons name="progress-check" size={23} color={theme.accent} style={{ opacity: 0.8 }} />
          <Text style={[styles.title, { color: theme.text2 }]} numberOfLines={1} adjustsFontSizeToFit>{tr.labels.myProgress}</Text>
        </View>

        {/* Right: View toggle Buttons */}
        <View style={[styles.toggleRow, { backgroundColor: theme.surfaceBg, borderColor: theme.borderCard }]}>
          {(['week', 'month'] as const).map((v) => (
            <Pressable
              key={v}
              style={({ pressed }) => [
                styles.toggleBtn,
                v === progressView && { backgroundColor: theme.overlayLight },
                pressed && v !== progressView && { backgroundColor: theme.pressed },
              ]}
              onPress={() => {
                setProgressView(v);
                setMonthsBack(0);
              }}
            >
              <Text style={[styles.toggleBtnText, { color: v === progressView ? theme.text : theme.textSecondary }]}>
                {v === 'week' ? tr.labels.week : tr.labels.month}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Month view: as wide as the cells below, arrows centred over the first/last one */}
      {progressView === 'month' && (
        <View style={styles.monthNav}>
          <View style={[styles.monthNavRow, { backgroundColor: theme.surfaceBg + '40', borderColor: theme.text + '0D' }]}>
            <View style={styles.navCol}>
              <Pressable
                style={({ pressed }) => [globalStyles.iconButton, styles.monthArrow, pressed && { backgroundColor: theme.pressed }]}
                onPress={() => setMonthsBack((months) => Math.min(months + 1, MAX_MONTHS_BACK))}
                disabled={monthsBack === MAX_MONTHS_BACK}
                hitSlop={HIT_SLOP_8}
                accessibilityRole="button"
                accessibilityLabel={tr.labels.a11yPrevious}
              >
                <Ionicons name="chevron-back" size={22} style={styles.arrowBack} color={monthsBack === MAX_MONTHS_BACK ? theme.placeholder : theme.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.navMiddle}>
              <Ionicons name="calendar-outline" size={14} color={theme.textSecondary} style={styles.monthIcon} />
              <Text style={[styles.monthText, { color: theme.textSecondary }]}>{formattedMonth}</Text>
            </View>
            <View style={styles.navCol}>
              <Pressable
                style={({ pressed }) => [globalStyles.iconButton, styles.monthArrow, pressed && { backgroundColor: theme.pressed }]}
                onPress={() => setMonthsBack((months) => Math.max(months - 1, 0))}
                disabled={monthsBack === 0}
                hitSlop={HIT_SLOP_8}
                accessibilityRole="button"
                accessibilityLabel={tr.labels.a11yNext}
              >
                <Ionicons name="chevron-forward" size={22} style={styles.arrowForward} color={monthsBack === 0 ? theme.placeholder : theme.textSecondary} />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* Day names + grid */}
      <View style={styles.gridContainer}>
        {/* Day names header — shared by both views */}
        <View style={styles.dayNamesRow}>
          {tr.labels.dayNames.map((d) => (
            <Text key={d} style={[styles.dayNameText, { color: theme.placeholder }]}>{d}</Text>
          ))}
        </View>

        {/* Week view */}
        {progressView === 'week' && (
          <View style={styles.cellRow}>
            {weekDays.map((date) => {
              const dateKey = toDateKey(date);
              return renderDayCell(dateKey, date.getDate());
            })}
          </View>
        )}

        {/* Month view */}
        {progressView === 'month' && (
          <View style={styles.monthContainer}>
            {monthRows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.cellRow}>
                {row.map((item) =>
                  renderDayCell(item.key, item.date.getDate(), { isOutsideMonth: item.isPrevMonth || item.isNextMonth })
                )}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Week view: month badge below the grid */}
      {progressView === 'week' && (
        <View style={styles.monthBadgeRow}>
          <StatusBadge
            message={empty ? '—' : formattedMonth}
            icon={<Ionicons name="calendar-outline" size={11} color={theme.textSecondary} />}
            color={theme.textSecondary}
            style={[styles.monthBadge, { borderColor: theme.borderCard }]}
            textStyle={styles.monthText}
          />
        </View>
      )}

    </View>
  );
});

PrayerProgressCard.displayName = 'PrayerProgressCard';

export default PrayerProgressCard;

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
  },
  titleLeftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 2,
    gap: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 4,
    includeFontPadding: false,
    // Shrinks beside the toggle
    flexShrink: 1,
  },

  // Toggle buttons
  toggleRow: {
    overflow: "hidden",
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    padding: 2,
    gap: 4,
  },
  toggleBtn: {
    paddingHorizontal: 19,
    paddingVertical: 4,
    borderRadius: 6,
  },
  toggleBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Week & Month Grid
  gridContainer: {
    gap: 0,
  },
  dayNamesRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dayNameText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  cellRow: {
    flexDirection: 'row',
  },
  monthContainer: {
    gap: 2,
  },

  // Day Cell
  cellContainer: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 3,
    gap: 4,
  },
  cellBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  fraction: {
    fontSize: 13,
    fontWeight: '600',
  },
  barTrack: {
    width: '70%',
    height: 4,
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFill: {
    height: 4,
    borderRadius: 99,
  },
  dateNum: {
    fontSize: 11,
    fontWeight: '500',
  },

  // Month bottom badge
  monthBadgeRow: {
    flexDirection: 'row',
    paddingTop: 6,
  },
  // Month nav: from the middle of the first day column to the middle of the last one…
  monthNav: {
    paddingHorizontal: `${100 / 14}%`,
  },
  // …plus half a cell (44px) on each side
  monthNavRow: {
    marginHorizontal: -22,
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    borderWidth: 1,
    borderRadius: 8,
  },
  // Cell width without the bar's border
  navCol: {
    width: 42,
    alignItems: 'center',
  },
  navMiddle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  // 26px circle, clear of the bar's border
  monthArrow: {
    padding: 2,
  },
  // Optical centring
  arrowBack: {
    transform: [{ translateX: -1 }],
  },
  arrowForward: {
    transform: [{ translateX: 1 }],
  },
  monthBadge: {
    marginTop: 0,
  },
  // Month icon and text, both views. `top` is optical centring
  monthIcon: {
    top: 0.3,
  },
  monthText: {
    fontSize: 13,
    fontWeight: '500',
    includeFontPadding: false,
    opacity: 0.9,
    top: 0.75,
  },
});
