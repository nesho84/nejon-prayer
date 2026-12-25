import { showFeedbackModal } from "@/components/FeedbackModal";
import { showNotifReminderModal } from "@/components/NotifReminderModal";
import { showStoreReviewModal } from "@/components/StoreReviewModal";
import { showStoreUpdateModal } from "@/components/StoreUpdateModal";
import { APPLE_STORE_URL, GOOGLE_PLAY_URL } from "@/constants/links";
import { globalStyles } from "@/constants/styles";
import { PRAYER_CELEBRATIONS_TR } from "@/constants/translations/celebrations.tr";
import { HOLIDAYS_TR } from "@/constants/translations/holidays.tr";
import { NOTIF_REMINDER_MAX_SHOWS, STORE_REVIEW_MAX_SHOWS, useAutoModalsStore } from "@/store/autoModalsStore";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useHolidaysStore } from "@/store/holidaysStore";
import { useLanguageStore } from "@/store/languageStore";
import { useModalStore } from "@/store/modalStore";
import { usePrayersStore } from "@/store/prayersStore";
import { usePrayersTrackingStore } from "@/store/prayersTrackingStore";
import { useQuranStore } from "@/store/quranStore";
import { useSupporterStore } from "@/store/supporterStore";
import { useThemeStore } from "@/store/themeStore";
import { HolidayName } from "@/types/holiday.types";
import { formatDateAndTime } from "@/utils/datetime";
import { shareText } from "@/utils/system";
import { Ionicons } from "@react-native-vector-icons/ionicons/static";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import * as Application from "expo-application";
import { CurrentlyRunningInfo, UseUpdatesReturnType } from "expo-updates";
import { Alert, Platform, StyleSheet, Text, View } from "react-native";
import { getScheduledNData } from "./debugNotifs";
import { showJsonViewerModal } from "./debugUi";

// The OTA badge: "02.12.2026, 08:03"
const SHORT_DATE: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" };

// ------------------------------------------------------------
// Debug utility: preview a prayer-complete celebration (random localized)
// (mirrors the modal in src/components/PrayersList.tsx, minus the tracking logic)
// ------------------------------------------------------------
export function previewPrayerCelebrationModal() {
  const theme = useThemeStore.getState().theme;
  const language = useLanguageStore.getState().language;
  const tr = useLanguageStore.getState().tr;
  const variants = PRAYER_CELEBRATIONS_TR[language] ?? PRAYER_CELEBRATIONS_TR["en"];
  const variant = variants[Math.floor(Math.random() * variants.length)];
  // No badge, first badge, first hadith, a year
  const daysInRow = [1, 2, 3, 365][Math.floor(Math.random() * 4)];

  useModalStore.getState().show({
    type: "alert",
    celebrationAnimation: true,
    component: (
      <View style={globalStyles.bannerContainer}>
        <View style={[styles.modalIconCircle, { backgroundColor: theme.gold + "20" }]}>
          <Text style={styles.modalIconEmoji}>{variant.emoji}</Text>
        </View>
        <Text style={[globalStyles.bannerTitle, { color: theme.text, marginBottom: 1 }]}>{variant.title}</Text>
        <Text style={[globalStyles.bannerMessage, { color: theme.textMuted }]}>{variant.message}</Text>
        {daysInRow >= 2 && (
          <View style={[globalStyles.countBadge, { borderColor: theme.borderGold }]}>
            <View style={[globalStyles.countBadgeCircle, { backgroundColor: theme.gold + "25" }]}>
              <Text style={[globalStyles.countBadgeNumber, { color: theme.accent }]}>{daysInRow}</Text>
            </View>
            <Text style={[globalStyles.countBadgeLabel, { color: theme.textSecondary }]}>{tr.labels.daysInRow}</Text>
            <View style={[globalStyles.countBadgeIcon, { borderColor: theme.text + "12" }]}>
              <MaterialDesignIcons name="check" size={18} color={theme.green} />
            </View>
          </View>
        )}
        {([3, 7, 14, 21, 30, 40, 100, 200, 300, 365].includes(daysInRow) || daysInRow % 365 === 0) && (
          <View style={globalStyles.quoteBlock}>
            <View style={globalStyles.iconDivider}>
              <View style={[globalStyles.iconDividerLine, { backgroundColor: theme.accent }]} />
              <Ionicons name="book-outline" size={17} color={theme.accent} />
              <View style={[globalStyles.iconDividerLine, { backgroundColor: theme.accent }]} />
            </View>
            <Text style={[globalStyles.quoteText, { color: theme.text2 }]}>{tr.labels.daysInRowHadith}</Text>
            <Text style={[globalStyles.quoteSource, { color: theme.textMuted }]}>{tr.labels.daysInRowHadithSource}</Text>
          </View>
        )}
      </View>
    ),
    buttons: [{
      label: "OK",
      action: "ok",
      buttonStyle: { backgroundColor: theme.accentLight, borderWidth: 1, borderColor: theme.borderGold },
      labelStyle: { fontSize: 16, fontWeight: "600", color: theme.accent },
    }],
  });
}

// ------------------------------------------------------------
// Debug utility: preview the khatam-complete celebration
// (mirrors the modal in src/app/quran/ayahs.tsx 1:1, minus completeKhatam)
// ------------------------------------------------------------
export function previewKhatamCelebrationModal(khatamCount: number) {
  const theme = useThemeStore.getState().theme;
  const tr = useLanguageStore.getState().tr;

  useModalStore.getState().show({
    type: "alert",
    celebrationAnimation: true,
    dismissable: false,
    component: (
      <View style={globalStyles.bannerContainer}>
        <View style={[styles.modalIconCircle, { backgroundColor: theme.gold + "20" }]}>
          <Text style={styles.modalIconEmoji}>📖</Text>
        </View>
        <Text style={[globalStyles.bannerTitle, { color: theme.text, marginBottom: 1 }]}>{tr.labels.khatamCompleteTitle}</Text>
        <Text style={[globalStyles.bannerMessage, { color: theme.textMuted }]}>{tr.labels.khatamCompleteMessage}</Text>
        <View style={globalStyles.statTiles}>
          <View style={[globalStyles.statTile, { backgroundColor: theme.gold + "15", borderColor: theme.borderGold }]}>
            <Text style={[globalStyles.statTileValue, { color: theme.accent }]}>{khatamCount}</Text>
            <Text style={[globalStyles.statTileLabel, { color: theme.textSecondary }]}>{tr.labels.khatam}</Text>
          </View>
          <View style={[globalStyles.statTile, { backgroundColor: theme.text + "15", borderColor: "transparent" }]}>
            <Text style={[globalStyles.statTileValue, { color: theme.text2 }]}>114</Text>
            <Text style={[globalStyles.statTileLabel, { color: theme.textSecondary }]}>{tr.labels.surahs}</Text>
          </View>
          <View style={[globalStyles.statTile, { backgroundColor: theme.text + "15", borderColor: "transparent" }]}>
            <Text style={[globalStyles.statTileValue, { color: theme.text2 }]}>6236</Text>
            <Text style={[globalStyles.statTileLabel, { color: theme.textSecondary }]}>{tr.labels.ayahs}</Text>
          </View>
        </View>
        <View style={[globalStyles.quoteCard, { backgroundColor: theme.gold + "15" }]}>
          <MaterialDesignIcons name="format-quote-open" size={20} color={theme.gold} />
          <Text style={[globalStyles.quoteCardText, { color: theme.text2 }]}>{tr.labels.khatamHadith}</Text>
          <Text style={[globalStyles.quoteCardSource, { color: theme.textMuted }]}>{tr.labels.khatamHadithSource}</Text>
        </View>
      </View>
    ),
    buttons: [
      {
        label: "OK",
        action: "ok",
        buttonStyle: { backgroundColor: theme.overlay },
        labelStyle: { fontSize: 16, fontWeight: "600", color: theme.text2 },
      },
      {
        label: tr.buttons.share,
        action: "share",
        icon: <Ionicons name="share-social-outline" size={17} color={theme.islamicGreen} />,
        onPress: async () => {
          const storeUrl = Platform.OS === "ios" ? APPLE_STORE_URL : GOOGLE_PLAY_URL;
          const message = khatamCount > 1
            ? tr.labels.khatamShareMessageCount.replace("{count}", String(khatamCount))
            : tr.labels.khatamShareMessage;
          const hadith = `“${tr.labels.khatamHadith}” ${tr.labels.khatamHadithSource}`;
          await shareText(tr.labels.khatamShareTitle, `${message}\n\n${hadith}\n\n${tr.labels.khatamShareVia}\n${storeUrl}`);
        },
        buttonStyle: { backgroundColor: theme.islamicGreen + "20", borderWidth: 1, borderColor: theme.islamicGreen + "40" },
        labelStyle: { fontSize: 16, fontWeight: "600", color: theme.islamicGreen },
      }
    ],
  });
}

// ------------------------------------------------------------
// Debug utility: preview a holiday info modal (random holiday)
// (mirrors showInfo in src/components/HolidaysCard.tsx)
// ------------------------------------------------------------
export function previewHolidayInfoModal() {
  const theme = useThemeStore.getState().theme;
  const language = useLanguageStore.getState().language;
  const holidaysTr = HOLIDAYS_TR[language] ?? HOLIDAYS_TR.en;
  const names = Object.keys(holidaysTr.holidays) as HolidayName[];
  const holidayTr = holidaysTr.holidays[names[Math.floor(Math.random() * names.length)]];

  useModalStore.getState().show({
    type: "alert",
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
      label: "OK",
      action: "ok",
      buttonStyle: { backgroundColor: theme.accentLight, borderWidth: 1, borderColor: theme.borderGold },
      labelStyle: { fontSize: 16, fontWeight: "600", color: theme.accent },
    }],
  });
}

// ------------------------------------------------------------
// JSON viewers: saved data of one feature each
// ------------------------------------------------------------
export function showPrayerTimesJsonModal() {
  const { prayerTimes, prayerTimesDate, fetchedYear, lastFetchedAt, prayersOutdated, prayersError } = usePrayersStore.getState();
  showJsonViewerModal("Prayer Times", { fetchedYear, prayerTimesDate, lastFetchedAt: formatDateAndTime(lastFetchedAt), prayersError, prayersOutdated, prayerTimes });
}

export function showPrayerTrackingJsonModal() {
  // Marks save a number; older marks kept their text
  const formatMarkTime = (time: number | string | null) => typeof time === "number" ? formatDateAndTime(time) : time;
  const tracking = Object.entries(usePrayersTrackingStore.getState().tracking).map(([day, marks]) => [
    day,
    Object.fromEntries(Object.entries(marks).map(([prayer, mark]) => [
      prayer,
      { ...mark, markedAt: formatMarkTime(mark?.markedAt ?? null), unmarkedAt: formatMarkTime(mark?.unmarkedAt ?? null) },
    ])),
  ]);
  showJsonViewerModal("Prayer Tracking", Object.fromEntries(tracking));
}

export function showQuranJsonModal() {
  const {
    lastReadSurahName,
    lastReadAyahId,
    lastKhatamSurahName,
    lastKhatamAyahId,
    khatamCount,
    arabicFontSize,
    translationFontSize,
    arabicFontKey,
    selectedEditions,
    favoriteAyahs,
  } = useQuranStore.getState();
  showJsonViewerModal("Quran", {
    lastReadSurahName,
    lastReadAyahId,
    lastKhatamSurahName,
    lastKhatamAyahId,
    khatamCount,
    arabicFontSize,
    translationFontSize,
    arabicFontKey,
    selectedEditions,
    favoriteAyahs,
  });
}

export function showHolidaysJsonModal() {
  const { yearlyHolidays, fetchedYear } = useHolidaysStore.getState();
  showJsonViewerModal("Islamic Holidays", { fetchedYear, yearlyHolidays });
}

export function showSupporterJsonModal() {
  const { isSupporter, supporterSince, unlockPending, giftPending, lastGiftAt, lastKnownPrices, playStatus } =
    useSupporterStore.getState();
  showJsonViewerModal("Supporter", {
    isSupporter,
    supporterSince: formatDateAndTime(supporterSince),
    unlockPending,
    giftPending,
    lastGiftAt: formatDateAndTime(lastGiftAt),
    lastKnownPrices,
    playStatus,
  });
}

// ------------------------------------------------------------
// The JS this phone runs: Metro on the dev client, the store build's own, or an OTA (its date, as on its git tag)
// ------------------------------------------------------------
export function getRunningUpdateLabel(running: CurrentlyRunningInfo) {
  if (__DEV__) {
    return "Dev";
  }
  if (running.isEmbeddedLaunch || !running.createdAt) {
    return "Store build";
  }
  return `OTA ${running.createdAt.toLocaleString("de-DE", SHORT_DATE)}`;
}

// The update a later start brings: downloaded (applies on the next start), being downloaded, or found
function getNextOta(updates: UseUpdatesReturnType) {
  const { downloadedUpdate, availableUpdate, isUpdatePending, isDownloading } = updates;
  if (isUpdatePending && downloadedUpdate) {
    return `${formatDateAndTime(downloadedUpdate.createdAt.getTime())}: downloaded, applies on the next start`;
  }
  if (isDownloading) {
    return "downloading…";
  }
  if (availableUpdate) {
    return `${formatDateAndTime(availableUpdate.createdAt.getTime())}: found, not downloaded yet`;
  }
  return "none";
}

export function showRunningUpdateJsonModal(updates: UseUpdatesReturnType) {
  const { currentlyRunning, lastCheckForUpdateTimeSinceRestart, checkError, downloadError } = updates;
  const running = currentlyRunning.isEmbeddedLaunch ? null : currentlyRunning.createdAt;
  showJsonViewerModal("Running Update", {
    version: Application.nativeApplicationVersion,
    build: Number(Application.nativeBuildVersion),
    OTA: {
      running: running ? formatDateAndTime(running.getTime()) : "none",
      next: getNextOta(updates),
      lastCheck: formatDateAndTime(lastCheckForUpdateTimeSinceRestart?.getTime() ?? null),
      checkError: checkError?.message ?? null,
      downloadError: downloadError?.message ?? null,
    },
  });
}

export async function showScheduledNJsonModal() {
  showJsonViewerModal("Scheduled Notifications", await getScheduledNData());
}

// ------------------------------------------------------------
// Auto modals — one JSON for the whole store, in launch order
// ------------------------------------------------------------
export function showAutoModalsJsonModal() {
  const state = useAutoModalsStore.getState();
  showJsonViewerModal("Auto Modals", {
    storeUpdateNextShowAt: formatDateAndTime(state.storeUpdateNextShowAt),
    storeUpdateShownAt: formatDateAndTime(state.storeUpdateShownAt),
    storeUpdateShownCount: state.storeUpdateShownCount,
    storeUpdateCheckedAt: formatDateAndTime(state.storeUpdateCheckedAt),
    storeUpdateCheckResult: state.storeUpdateCheckResult,
    notificationPermission: useDeviceSettingsStore.getState().notificationPermission,
    notifReminderNextShowAt: formatDateAndTime(state.notifReminderNextShowAt),
    notifReminderShownAt: formatDateAndTime(state.notifReminderShownAt),
    notifReminderShownCount: state.notifReminderShownCount,
    notifReminderDone: state.notifReminderDone,
    storeReviewNextShowAt: formatDateAndTime(state.storeReviewNextShowAt),
    storeReviewShownAt: formatDateAndTime(state.storeReviewShownAt),
    storeReviewShownCount: state.storeReviewShownCount,
    storeReviewDone: state.storeReviewDone,
  });
}

// ------------------------------------------------------------
// Store Update
// ------------------------------------------------------------
function resetStoreUpdate() {
  useAutoModalsStore.getState().setAutoModals({
    storeUpdateNextShowAt: null,
    storeUpdateShownAt: null,
    storeUpdateShownCount: 0,
    storeUpdateCheckedAt: null,
    storeUpdateCheckResult: null,
  });
}

export function previewStoreUpdateModal() {
  const { storeUpdateNextShowAt, storeUpdateShownCount } = useAutoModalsStore.getState();

  if (storeUpdateNextShowAt && Date.now() < storeUpdateNextShowAt) {
    Alert.alert("Store Update", `Shown ${storeUpdateShownCount} times — the real modal waits until ${formatDateAndTime(storeUpdateNextShowAt)}.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", onPress: resetStoreUpdate },
    ]);
    return;
  }
  showStoreUpdateModal();
}

// ------------------------------------------------------------
// Notif Reminder
// ------------------------------------------------------------
function resetNotifReminder() {
  useAutoModalsStore.getState().setAutoModals({
    notifReminderNextShowAt: null,
    notifReminderShownAt: null,
    notifReminderShownCount: 0,
    notifReminderDone: false,
  });
}

export function previewNotifReminderModal() {
  const { notifReminderShownCount, notifReminderDone } = useAutoModalsStore.getState();

  if (notifReminderDone) {
    Alert.alert("Notif Reminder", `Limit reached (${notifReminderShownCount}/${NOTIF_REMINDER_MAX_SHOWS}) — the real reminder won't show again until notifications are granted and turned off again.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", onPress: resetNotifReminder },
    ]);
    return;
  }
  showNotifReminderModal();
}

// ------------------------------------------------------------
// Store Review
// ------------------------------------------------------------
function resetStoreReview() {
  useAutoModalsStore.getState().setAutoModals({ storeReviewNextShowAt: null, storeReviewShownAt: null, storeReviewShownCount: 0, storeReviewDone: false });
}

export function previewStoreReviewModal() {
  const { storeReviewShownCount, storeReviewDone } = useAutoModalsStore.getState();

  if (storeReviewDone) {
    const blockedReason = storeReviewShownCount >= STORE_REVIEW_MAX_SHOWS
      ? `Limit reached (${storeReviewShownCount}/${STORE_REVIEW_MAX_SHOWS}) — the real modal never shows again.`
      : `"Open Store" or "Already rated" was tapped — the real modal never shows again.`;
    Alert.alert("Store Review", blockedReason, [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", onPress: resetStoreReview },
    ]);
    return;
  }
  showStoreReviewModal();
}

// ------------------------------------------------------------
// Feedback — not an auto modal, opens from About
// ------------------------------------------------------------
export function previewFeedbackModal() {
  showFeedbackModal();
}

// Thank-you step only
export function previewFeedbackThanks() {
  showFeedbackModal(true);
}

const styles = StyleSheet.create({
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  modalIconEmoji: {
    fontSize: 30,
    lineHeight: 36,
    textAlign: "center",
    includeFontPadding: false,
  },
});
