import AppCard from "@/components/AppCard";
import { LINE_1PX } from "@/constants/styles";
import { RAMAZANI_TR } from "@/constants/translations/ramazani.tr";
import { useDebugStore } from "@/debug/debugStore";
import { getRamadanLastDays, getRamadanStatus } from "@/services/holidaysService";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { useNotificationsStore } from "@/store/notificationsStore";
import { usePrayersStore } from "@/store/prayersStore";
import { useThemeStore } from "@/store/themeStore";
import { EventSettings, PrayerSettings } from "@/types/notification.types";
import { formatDateKey, formatHoursMinutes, getMinutesUntil } from "@/utils/datetime";
import { Feather } from "@react-native-vector-icons/feather/static";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface RamadanDay {
  day: number;
  length: number;
  eidDate: string;
  imsak: string;
  iftar: string;
}

const IFTAR_CHECK_INTERVAL = 10_000; // 10 seconds; an unchanged minute doesn't re-render
const BELL_ICON_SIZE = 13;

const RamadanCard = React.memo(() => {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const tr = useLanguageStore((state) => state.tr);
  const language = useLanguageStore((state) => state.language);
  const ramazaniTr = RAMAZANI_TR[language] ?? RAMAZANI_TR.en;
  const imsakNotif = useNotificationsStore((state) => state.events.Imsak);
  const iftarNotif = useNotificationsStore((state) => state.prayers.Maghrib);
  const notificationPermission = useDeviceSettingsStore((state) => state.notificationPermission);

  // Holidays store
  const yearlyHolidays = useHolidaysStore((state) => state.yearlyHolidays);
  // Prayers store (keeps today in sync after midnight)
  const prayerTimes = usePrayersStore((state) => state.prayerTimes);
  const prayerTimesDate = usePrayersStore((state) => state.prayerTimesDate);

  // Local state — minutes until the next iftar
  const [minutesToIftar, setMinutesToIftar] = useState(0);

  // DEBUG: force-show a fake Ramadan day (Debug Panel toggles)
  const forceRamadanDay = useDebugStore((state) => state.forceRamadanDay);

  // ------------------------------------------------------------
  // Today's Ramadan day, Imsak and iftar
  // ------------------------------------------------------------
  const ramadan = useMemo((): RamadanDay | null => {
    // DEBUG: fake Ramadan 2027 days for UI testing (Debug Panel toggles)
    if (forceRamadanDay === 12) {
      return { day: 12, length: 30, eidDate: "2027-03-10", imsak: "05:00", iftar: "17:32" };
    }
    if (forceRamadanDay === 23) {
      return { day: 23, length: 30, eidDate: "2027-03-10", imsak: "04:42", iftar: "17:47" };
    }
    if (forceRamadanDay === 29) {
      return { day: 29, length: 30, eidDate: "2027-03-10", imsak: "04:29", iftar: "17:56" };
    }

    if (!yearlyHolidays || !prayerTimes || !prayerTimesDate) {
      return null;
    }

    const status = getRamadanStatus(yearlyHolidays, prayerTimesDate);
    if (status?.phase !== "during") return null;

    return { day: status.day, length: status.length, eidDate: status.eidDate, imsak: prayerTimes.Imsak, iftar: prayerTimes.Maghrib };
  }, [yearlyHolidays, prayerTimes, prayerTimesDate, forceRamadanDay]);

  // ------------------------------------------------------------
  // Iftar countdown — until today's iftar, then nothing until midnight
  // ------------------------------------------------------------
  useEffect(() => {
    if (!ramadan) return;

    const update = () => setMinutesToIftar(getMinutesUntil(ramadan.iftar));
    update();
    const timer = setInterval(update, IFTAR_CHECK_INTERVAL);
    return () => clearInterval(timer);
  }, [ramadan]);

  // Not Ramadan — render nothing
  if (!ramadan) return null;

  // ------------------------------------------------------------
  // Notification bell on the Imsak and Iftar tiles — same states as the prayer rows, green when on
  // ------------------------------------------------------------
  const renderBell = (settings: PrayerSettings | EventSettings) => {
    if (!notificationPermission || !settings.enabled) {
      return <MaterialDesignIcons name="bell-off-outline" size={BELL_ICON_SIZE} color={theme.text2} style={[styles.bell, { opacity: 0.3 }]} />;
    }
    if (settings.offset === 0) {
      return <MaterialDesignIcons name="bell-outline" size={BELL_ICON_SIZE} color={theme.islamicGreen} style={styles.bell} />;
    }
    return <MaterialDesignIcons name="bell-cog-outline" size={BELL_ICON_SIZE} color={theme.islamicGreen} style={styles.bell} />;
  };

  // Derived data for the tiles and the info line
  const iftarIn = formatHoursMinutes(minutesToIftar);
  const daysUntilEid = ramadan.length - ramadan.day + 1;
  const lastDays = getRamadanLastDays(ramadan.day, ramadan.length);
  // Split at "{n}" so the number is bold, wherever the language puts it
  const lastDaysTr = lastDays === 10 ? ramazaniTr.lastNights : ramazaniTr.lastDays;
  const [lastDaysBefore, lastDaysAfter] = lastDaysTr.split("{n}");

  // Main Content
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={() => router.navigate("/extras/ramazani")}>
      <AppCard style={[styles.card, { backgroundImage: `linear-gradient(160deg, ${theme.islamicGreen2}20 0%, ${theme.card} 50%)` }]}>
        {/* Header — icon, title and day */}
        <View style={styles.headerRow}>
          <View style={[styles.iconBox, { backgroundColor: theme.islamicGreen2 + "15" }]}>
            <MaterialDesignIcons name="star-crescent" size={24} color={theme.islamicGreen2} />
          </View>
          <View style={styles.titleColumn}>
            <Text style={[styles.title, { color: theme.islamicGreen2 }]}>{ramazaniTr.ramadan}</Text>
            <Text style={[styles.dayText, { color: theme.textMuted }]}>
              {`${ramazaniTr.ramadanDay} ${ramadan.day}`}
              <Text style={styles.dayLength}>{` / ${ramadan.length}`}</Text>
            </Text>
          </View>
          <Feather name="chevron-right" size={24} color={theme.placeholder} />
        </View>

        {/* Progress through the month */}
        <View style={[styles.track, { backgroundColor: theme.divider2 }]}>
          <View style={[styles.fill, { backgroundColor: theme.islamicGreen2, width: `${(ramadan.day / ramadan.length) * 100}%` }]} />
        </View>

        {/* The last 10 nights, then the last 3 days */}
        {lastDays && (
          <View style={styles.lastDaysRow}>
            <Ionicons name="arrow-forward" size={16} color={theme.islamicGreen2 + "80"} />
            <Text style={[styles.lastDaysText, { color: theme.textMuted }]}>
              {lastDaysBefore}
              <Text style={styles.lastDaysNumber}>{lastDays}</Text>
              {lastDaysAfter}
            </Text>
          </View>
        )}

        {/* Tiles — Imsak (tap: its notification settings) */}
        <View style={styles.tilesRow}>
          <View style={[styles.tile, styles.imsakTile, { backgroundColor: theme.text + "15" }]}>
            <Pressable
              style={({ pressed }) => [styles.tileContent, { opacity: pressed ? 0.7 : 1 }]}
              android_ripple={{ color: theme.pressed, borderless: false }}
              onPress={() => router.navigate("/(modals)/prayerNotification?prayer=Imsak")}
            >
              {renderBell(imsakNotif)}
              <Text style={[styles.tileValue, styles.tileHead, { color: theme.text2 }]}>{ramadan.imsak}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileLabel, { color: theme.textSecondary }]}>{tr.prayers.Imsak}</Text>
            </Pressable>
          </View>
          {/* Iftar countdown (tap: Akshami notification settings) */}
          <View style={[styles.tile, { backgroundColor: theme.islamicGreen2 + "15", borderColor: theme.islamicGreen2 + "50" }]}>
            <Pressable
              style={({ pressed }) => [styles.tileContent, { opacity: pressed ? 0.7 : 1 }]}
              android_ripple={{ color: theme.pressed, borderless: false }}
              onPress={() => router.navigate("/(modals)/prayerNotification?prayer=Maghrib")}
            >
              {renderBell(iftarNotif)}
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileLabel, styles.tileHead, { color: theme.textSecondary }]}>{ramazaniTr.iftar}</Text>
              <Text style={[styles.tileValue, { color: theme.islamicGreen2 }]}>{ramadan.iftar}</Text>
              {minutesToIftar > 0 && (
                <View style={styles.iftarInRow}>
                  <MaterialDesignIcons name="timer-outline" size={13} color={theme.islamicGreen} />
                  <Text style={[styles.iftarIn, { color: theme.islamicGreen }]}>
                    {iftarIn.hours}<Text style={styles.hm}>h </Text>
                    {iftarIn.minutes}<Text style={styles.hm}>m</Text>
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
          {/* Days until Eid */}
          <View style={[styles.tile, styles.tileContent, { backgroundColor: theme.text + "15" }]}>
            <Text style={[styles.tileValue, styles.tileHead, { color: theme.text2 }]}>
              {daysUntilEid === 1 ? ramazaniTr.tomorrow : daysUntilEid}
              {daysUntilEid > 1 && <Text style={styles.tileUnit}>{` ${tr.labels.days}`}</Text>}
            </Text>
            <View style={styles.eidGroup}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileLabel, { color: theme.textSecondary }]}>{ramazaniTr.eidFitr}</Text>
              <Text style={[styles.eidDate, { color: theme.textMuted }]}>{formatDateKey(ramadan.eidDate)}</Text>
            </View>
          </View>
        </View>
      </AppCard>
    </TouchableOpacity>
  );
});

RamadanCard.displayName = "RamadanCard";

export default RamadanCard;

const styles = StyleSheet.create({
  card: {
    padding: 12,
    gap: 10,
  },

  // Header
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  titleColumn: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    includeFontPadding: false,
  },
  dayText: {
    fontSize: 14,
    fontWeight: "700",
    includeFontPadding: false,
  },
  dayLength: {
    fontSize: 13,
    fontWeight: "400",
  },

  // Progress
  track: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 2,
  },

  // Last days
  lastDaysRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  lastDaysText: {
    fontSize: 13.5,
    includeFontPadding: false,
  },
  lastDaysNumber: {
    fontWeight: "700",
  },

  // Tiles
  tilesRow: {
    flexDirection: "row",
    gap: 8,
  },
  tile: {
    flex: 1,
    borderRadius: 12,
    overflow: "hidden",  // clips the inner Pressable's ripple to the rounded corners
    // Transparent on the plain tiles, so all three keep the same height
    borderWidth: LINE_1PX,
    borderColor: "transparent",
  },
  tileContent: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  // Narrower, so Iftar and Eid get the extra width
  imsakTile: {
    flex: 0.85,
  },
  tileHead: {
    marginBottom: 3,
  },
  bell: {
    position: "absolute",
    top: 5,
    right: 5,
  },
  tileValue: {
    fontSize: 19,
    lineHeight: 19,
    fontWeight: "800",
    includeFontPadding: false,
  },
  tileUnit: {
    fontSize: 13,
    fontWeight: "600",
  },
  tileLabel: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    textAlign: "center",
    includeFontPadding: false,
  },
  iftarInRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
    gap: 3,
  },
  iftarIn: {
    fontSize: 14,
    fontWeight: "700",
    includeFontPadding: false,
  },
  hm: {
    fontSize: 10,
    fontWeight: "400",
  },
  eidGroup: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: 4,
  },
  eidDate: {
    fontSize: 12,
    fontWeight: "600",
    includeFontPadding: false,
  },
});
