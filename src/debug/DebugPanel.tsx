import { LINE_1PX } from "@/constants/styles";
import { ErrorPreview, useDebugStore } from "@/debug/debugStore";
import { useLanguageStore } from "@/store/languageStore";
import { useLocationStore } from "@/store/locationStore";
import { useNotificationsStore } from "@/store/notificationsStore";
import { useOnboardingStore } from "@/store/onboardingStore";
import { useThemeStore } from "@/store/themeStore";
import { router } from "expo-router";
import { useUpdates } from "expo-updates";
import { StyleSheet, View } from "react-native";
import { HINTS } from "./debugHints";
import {
  getRunningUpdateLabel,
  previewFeedbackModal,
  previewFeedbackThanks,
  previewHolidayInfoModal,
  previewKhatamCelebrationModal,
  previewNotifReminderModal,
  previewPrayerCelebrationModal,
  previewStoreReviewModal,
  previewStoreUpdateModal,
  showAutoModalsJsonModal,
  showHolidaysJsonModal,
  showPrayerTimesJsonModal,
  showPrayerTrackingJsonModal,
  showQuranJsonModal,
  showRunningUpdateJsonModal,
  showScheduledNJsonModal,
  showSupporterJsonModal,
} from "./debugModals";
import {
  debugDailyQuoteN,
  debugEventN,
  debugFridayN,
  debugHolidayN,
  debugPrayerN,
  debugPrayerReminderN,
  logScheduledN,
} from "./debugNotifs";
import { Badge, DebugButton, DebugSection, DebugToggle } from "./debugUi";

// Debug tools list — shown in the debug bottom sheet ((sheets)/debugTools), opened by DebugTab from any screen
export default function DebugPanel() {
  // Stores
  const theme = useThemeStore((state) => state.theme);
  const language = useLanguageStore((state) => state.language);
  const location = useLocationStore((state) => state.location);
  const notifSettings = useNotificationsStore((state) => state.notifSettings);

  // Debug toggles (force scenario-gated UI: holiday card, Friday badge, Quran now-playing, no-prayer-times placeholder,
  // outdated messages, location changed and place name warnings, the errors of every screen)
  const forceHoliday = useDebugStore((state) => state.forceHoliday);
  const forceRamadanDay = useDebugStore((state) => state.forceRamadanDay);
  const forceFriday = useDebugStore((state) => state.forceFriday);
  const forceQuranPlaying = useDebugStore((state) => state.forceQuranPlaying);
  const forceOutdated = useDebugStore((state) => state.forceOutdated);
  const forceLocationChange = useDebugStore((state) => state.forceLocationChange);
  const forceNoPlaceName = useDebugStore((state) => state.forceNoPlaceName);
  const forceNoPrayerTimes = useDebugStore((state) => state.forceNoPrayerTimes);
  const forceSheetNoTimes = useDebugStore((state) => state.forceSheetNoTimes);
  const forceError = useDebugStore((state) => state.forceError);
  const forceStoreUpdateOnLaunch = useDebugStore((state) => state.forceStoreUpdateOnLaunch);
  const adsEnabled = useDebugStore((state) => state.adsEnabled);
  const toggleHoliday = useDebugStore((state) => state.toggleHoliday);
  const toggleRamadanDay = useDebugStore((state) => state.toggleRamadanDay);
  const toggleFriday = useDebugStore((state) => state.toggleFriday);
  const toggleQuranPlaying = useDebugStore((state) => state.toggleQuranPlaying);
  const toggleOutdated = useDebugStore((state) => state.toggleOutdated);
  const toggleLocationChange = useDebugStore((state) => state.toggleLocationChange);
  const toggleNoPlaceName = useDebugStore((state) => state.toggleNoPlaceName);
  const toggleNoPrayerTimes = useDebugStore((state) => state.toggleNoPrayerTimes);
  const toggleSheetNoTimes = useDebugStore((state) => state.toggleSheetNoTimes);
  const toggleError = useDebugStore((state) => state.toggleError);
  const toggleStoreUpdateOnLaunch = useDebugStore((state) => state.toggleStoreUpdateOnLaunch);
  const toggleAds = useDebugStore((state) => state.toggleAds);
  const forceStoreUpdate = useDebugStore((state) => state.forceStoreUpdate);
  const toggleStoreUpdate = useDebugStore((state) => state.toggleStoreUpdate);
  const forceSupporter = useDebugStore((state) => state.forceSupporter);
  const toggleSupporter = useDebugStore((state) => state.toggleSupporter);
  const forceSupporterGift = useDebugStore((state) => state.forceSupporterGift);
  const toggleSupporterGift = useDebugStore((state) => state.toggleSupporterGift);
  const forceSupporterBanner = useDebugStore((state) => state.forceSupporterBanner);
  const toggleSupporterBanner = useDebugStore((state) => state.toggleSupporterBanner);
  // What expo-updates runs, found and downloaded
  const updates = useUpdates();

  // Is a test of this section on? Shown as ON beside its title, also when it's closed
  const hasError = (...errors: ErrorPreview[]) => forceError !== null && errors.includes(forceError);
  const hasLocationTest = forceLocationChange || forceNoPlaceName || hasError("locationDone", "locationFailed", "locationOffline");
  const hasTimesTest = forceNoPrayerTimes !== null || forceSheetNoTimes || forceOutdated !== null || forceFriday
    || hasError("timesDone", "timesFailed", "timesOffline");

  // Shared params and handlers
  const notifSeconds = 10; // seconds until the test notification fires
  const notifParams = { options: { language, location, hasAlarm: true }, notifSettings, seconds: notifSeconds };
  const notifSecondsBadge = <Badge label={`${notifSeconds}s`} color={theme.placeholder} bg={theme.overlay} />;
  const adsBadge = adsEnabled
    ? <Badge label="ON" color={theme.islamicGreen} bg={theme.islamicGreen + "20"} />
    : <Badge label="OFF" color={theme.danger} bg={theme.overlay} />;
  const updateBadge = <Badge label={getRunningUpdateLabel(updates.currentlyRunning)} color={theme.placeholder} bg={theme.overlay} />;
  // Close the bottom sheet first, then hide the edge tab with debug mode
  const turnOffDebugMode = () => {
    // Fast double press: already off
    if (!useDebugStore.getState().debugModeEnabled) {
      return;
    }
    router.back();
    useDebugStore.getState().toggleDebugMode();
  };

  // Main Component
  return (
    <View style={styles.body}>

      {/* App */}
      <DebugSection title="App" color={theme.danger}>
        <DebugButton label="Turn Off Debug Mode" color={theme.danger} onPress={turnOffDebugMode} />
        <DebugButton label="Ads" hint={HINTS.ads} onPress={toggleAds} right={adsBadge} />
        <DebugButton label="Running Update" hint={HINTS.runningUpdate} onPress={() => showRunningUpdateJsonModal(updates)} right={updateBadge} />
      </DebugSection>

      {/* Onboarding */}
      <DebugSection title="Onboarding" color={theme.turquoise} active={hasError("onboardingLocation")}>
        <DebugButton label="Onboarding Screen" onPress={() => useOnboardingStore.getState().setOnboarding(false)} />
        <DebugToggle label="Onboarding Location Failed" value={forceError === "onboardingLocation"} hint={HINTS.onboardingLocation} onPress={() => toggleError("onboardingLocation")} />
      </DebugSection>

      {/* Location */}
      <DebugSection title="Location" color={theme.teal} active={hasLocationTest}>
        <DebugToggle label="Location Changed" value={forceLocationChange} hint={HINTS.locationChanged} onPress={toggleLocationChange} />
        <DebugToggle label="Place Name Not Found" value={forceNoPlaceName} hint={HINTS.noPlaceName} onPress={toggleNoPlaceName} />
        <DebugToggle label="Settings: Update Location Done Badge" value={forceError === "locationDone"} hint={HINTS.locationDone} onPress={() => toggleError("locationDone")} />
        <DebugToggle label="Settings: Update Location Failed Badge" value={forceError === "locationFailed"} hint={HINTS.locationFailed} onPress={() => toggleError("locationFailed")} />
        <DebugToggle label="Settings: Update Location Offline Badge" value={forceError === "locationOffline"} hint={HINTS.locationOffline} onPress={() => toggleError("locationOffline")} />
      </DebugSection>

      {/* Prayer Times */}
      <DebugSection title="Prayer Times" color={theme.islamicGreen} active={hasTimesTest}>
        <DebugToggle label="No Times: No Location" value={forceNoPrayerTimes === "locationSet"} hint={HINTS.noTimesLocation} onPress={() => toggleNoPrayerTimes("locationSet")} />
        <DebugToggle label="No Times: No Internet" value={forceNoPrayerTimes === "prayersDownloadOffline"} hint={HINTS.noTimesInternet} onPress={() => toggleNoPrayerTimes("prayersDownloadOffline")} />
        <DebugToggle label="No Times: Location Failed" value={forceNoPrayerTimes === "locationError"} hint={HINTS.noTimesPosition} onPress={() => toggleNoPrayerTimes("locationError")} />
        <DebugToggle label="No Times: Server Not Answering" value={forceNoPrayerTimes === "prayersError"} hint={HINTS.noTimesServer} onPress={() => toggleNoPrayerTimes("prayersError")} />
        <DebugToggle label="No Times: Loading Failed" value={forceNoPrayerTimes === "prayersLoadError"} hint={HINTS.noTimesLoading} onPress={() => toggleNoPrayerTimes("prayersLoadError")} />
        <DebugToggle label="Sheet: Day Without Times" value={forceSheetNoTimes} hint={HINTS.sheetNoTimes} onPress={toggleSheetNoTimes} />
        <DebugToggle label="Times Outdated" value={forceOutdated === "outdated"} hint={HINTS.outdated} onPress={() => toggleOutdated("outdated")} />
        <DebugToggle label="Times Older Than 1 Month" value={forceOutdated === "month"} hint={HINTS.outdatedMonth} onPress={() => toggleOutdated("month")} />
        <DebugToggle label="Friday Badge" value={forceFriday} onPress={toggleFriday} />
        <DebugToggle label="Settings: Refresh Done Badge" value={forceError === "timesDone"} hint={HINTS.timesDone} onPress={() => toggleError("timesDone")} />
        <DebugToggle label="Settings: Refresh Failed Badge" value={forceError === "timesFailed"} hint={HINTS.timesFailed} onPress={() => toggleError("timesFailed")} />
        <DebugToggle label="Settings: Refresh Offline Badge" value={forceError === "timesOffline"} hint={HINTS.timesOffline} onPress={() => toggleError("timesOffline")} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Prayer Times JSON" json onPress={showPrayerTimesJsonModal} />
      </DebugSection>

      {/* Prayer Tracking */}
      <DebugSection title="Prayer Tracking" color={theme.sage}>
        <DebugButton label="Prayer Celeb. Modal" hint={HINTS.prayerCelebration} onPress={previewPrayerCelebrationModal} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Prayer Tracking JSON" json onPress={showPrayerTrackingJsonModal} />
      </DebugSection>

      {/* Qibla */}
      <DebugSection title="Qibla" color={theme.info} active={hasError("noCompass", "noQiblaLocation", "holdFlat", "calibrate", "electronics")}>
        <DebugToggle label="No Compass Sensor" value={forceError === "noCompass"} hint={HINTS.noCompass} onPress={() => toggleError("noCompass")} />
        <DebugToggle label="No Location" value={forceError === "noQiblaLocation"} hint={HINTS.noQiblaLocation} onPress={() => toggleError("noQiblaLocation")} />
        <DebugToggle label="Hold Flat Warning" value={forceError === "holdFlat"} hint={HINTS.holdFlat} onPress={() => toggleError("holdFlat")} />
        <DebugToggle label="Calibrate Warning" value={forceError === "calibrate"} hint={HINTS.calibrate} onPress={() => toggleError("calibrate")} />
        <DebugToggle label="Electronics Warning" value={forceError === "electronics"} hint={HINTS.electronics} onPress={() => toggleError("electronics")} />
      </DebugSection>

      {/* Settings */}
      <DebugSection title="Settings" color={theme.yellow} active={hasError("settingsNotRead")}>
        <DebugToggle label="Device Settings Not Read" value={forceError === "settingsNotRead"} hint={HINTS.settingsNotRead} onPress={() => toggleError("settingsNotRead")} />
      </DebugSection>

      {/* Quran */}
      <DebugSection title="Quran" color={theme.fuchsia} active={forceQuranPlaying || hasError("noSurahs", "noTranslation", "audioFailed")}>
        <DebugToggle label="Quran Now-Playing" value={forceQuranPlaying} onPress={toggleQuranPlaying} />
        <DebugToggle label="Surah List Not Loaded" value={forceError === "noSurahs"} hint={HINTS.noSurahs} onPress={() => toggleError("noSurahs")} />
        <DebugToggle label="Translation Not Downloaded" value={forceError === "noTranslation"} hint={HINTS.noTranslation} onPress={() => toggleError("noTranslation")} />
        <DebugToggle label="Audio Failed (1st surah)" value={forceError === "audioFailed"} hint={HINTS.audioFailed} onPress={() => toggleError("audioFailed")} />
        <DebugButton label="Khatam Celeb. Modal (1st)" hint={HINTS.khatam} onPress={() => previewKhatamCelebrationModal(1)} />
        <DebugButton label="Khatam Celeb. Modal (2nd)" hint={HINTS.khatam} onPress={() => previewKhatamCelebrationModal(2)} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Quran JSON" json onPress={showQuranJsonModal} />
      </DebugSection>

      {/* Islamic Holidays */}
      <DebugSection title="Islamic Holidays" color={theme.amber2} active={forceHoliday !== null || forceRamadanDay !== 0 || hasError("noHolidayDates")}>
        <DebugToggle label="Hol. Dates Not Downloaded" value={forceError === "noHolidayDates"} hint={HINTS.noHolidayDates} onPress={() => toggleError("noHolidayDates")} />
        <DebugToggle label="Hol. Card (Ramadan)" value={forceHoliday === "ramadan_start"} hint={HINTS.holidayCard} onPress={() => toggleHoliday("ramadan_start")} />
        <DebugToggle label="Hol. Card (Laylat al-Qadr)" value={forceHoliday === "laylat_qadr"} hint={HINTS.holidayCard} onPress={() => toggleHoliday("laylat_qadr")} />
        <DebugToggle label="Hol. Card (Eid al-Fitr)" value={forceHoliday === "eid_fitr"} hint={HINTS.holidayCard} onPress={() => toggleHoliday("eid_fitr")} />
        <DebugToggle label="Hol. Card (Eid al-Adha)" value={forceHoliday === "eid_adha"} hint={HINTS.holidayCard} onPress={() => toggleHoliday("eid_adha")} />
        <DebugButton label="Hol. Info Modal" hint={HINTS.holidayInfo} onPress={previewHolidayInfoModal} />
        <DebugToggle label="Ram. Card (day 12)" value={forceRamadanDay === 12} hint={HINTS.ramadanCard} onPress={() => toggleRamadanDay(12)} />
        <DebugToggle label="Ram. Card (last 10 nights)" value={forceRamadanDay === 23} hint={HINTS.ramadanCard} onPress={() => toggleRamadanDay(23)} />
        <DebugToggle label="Ram. Card (last 3 days)" value={forceRamadanDay === 29} hint={HINTS.ramadanCard} onPress={() => toggleRamadanDay(29)} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Islamic Holidays JSON" json onPress={showHolidaysJsonModal} />
      </DebugSection>

      {/* Store Update: the Settings check badges + update on launch */}
      <DebugSection title="Store Update" color={theme.indigo} active={forceStoreUpdate !== null || forceStoreUpdateOnLaunch}>
        <DebugToggle label="Settings: Up to Date Badge" value={forceStoreUpdate === "upToDate"} hint={HINTS.upToDate} onPress={() => toggleStoreUpdate("upToDate")} />
        <DebugToggle label="Settings: Check Failed Badge" value={forceStoreUpdate === "error"} hint={HINTS.checkFailed} onPress={() => toggleStoreUpdate("error")} />
        <DebugToggle label="Update Available on Launch" value={forceStoreUpdateOnLaunch} hint={HINTS.storeUpdateLaunch} onPress={toggleStoreUpdateOnLaunch} />
      </DebugSection>

      {/* Feedback: opens from About, not an auto modal */}
      <DebugSection title="Feedback" color={theme.rose}>
        <DebugButton label="Feedback Modal" hint={HINTS.feedback} onPress={previewFeedbackModal} />
        <DebugButton label="Feedback Modal Thank-you Step" hint={HINTS.feedbackThanks} onPress={previewFeedbackThanks} />
      </DebugSection>

      {/* Supporter: fake values for the support screens only */}
      <DebugSection title="Supporter (Play Billing)" color={theme.purple} active={forceSupporter !== null || forceSupporterGift || forceSupporterBanner}>
        <DebugToggle label="Can buy state" value={forceSupporter === "canBuy"} hint={HINTS.supporterPreview} onPress={() => toggleSupporter("canBuy")} />
        <DebugToggle label="Payment pending state" value={forceSupporter === "pending"} hint={HINTS.supporterPreview} onPress={() => toggleSupporter("pending")} />
        <DebugToggle label="Play unreachable state" value={forceSupporter === "unreachable"} hint={HINTS.supporterPreview} onPress={() => toggleSupporter("unreachable")} />
        <DebugToggle label="Gift pending state" value={forceSupporter === "giftPending"} hint={HINTS.supporterPreview} onPress={() => toggleSupporter("giftPending")} />
        <DebugToggle label="Supporter state" value={forceSupporter === "supporter"} hint={HINTS.supporterPreview} onPress={() => toggleSupporter("supporter")} />
        <DebugToggle label="Gift received line" value={forceSupporterGift} hint={HINTS.supporterGift} onPress={toggleSupporterGift} />
        <DebugToggle label="Supporter Banner" value={forceSupporterBanner} hint={HINTS.supporterBanner} onPress={toggleSupporterBanner} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Supporter JSON" json onPress={showSupporterJsonModal} />
      </DebugSection>

      {/* Auto modals — a preview each, one JSON for their shared store */}
      <DebugSection title="Auto Modals" color={theme.emerald}>
        <DebugButton label="Store Update Modal" hint={HINTS.storeUpdate} onPress={previewStoreUpdateModal} />
        <DebugButton label="Notif Reminder Modal" hint={HINTS.notifReminder} onPress={previewNotifReminderModal} />
        <DebugButton label="Store Review Modal" hint={HINTS.storeReview} onPress={previewStoreReviewModal} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Auto Modals JSON" json onPress={showAutoModalsJsonModal} />
      </DebugSection>

      {/* Test notifications */}
      <DebugSection title="Notifications" color={theme.bronze}>
        <DebugButton label="Prayer" onPress={() => debugPrayerN(notifParams)} right={notifSecondsBadge} />
        <DebugButton label="Prayer Event" onPress={() => debugEventN(notifParams)} right={notifSecondsBadge} />
        <DebugButton label="Prayer Reminder" onPress={() => debugPrayerReminderN(notifParams)} right={notifSecondsBadge} />
        <DebugButton label="Friday" onPress={() => debugFridayN(notifParams)} right={notifSecondsBadge} />
        <DebugButton label="Islamic Holiday" onPress={() => debugHolidayN(notifParams)} right={notifSecondsBadge} />
        <DebugButton label="Daily Quote" onPress={() => debugDailyQuoteN(notifParams)} right={notifSecondsBadge} />
        <DebugButton label="Log Channels & Scheduled" onPress={logScheduledN} />
        <View style={[styles.divider, { backgroundColor: theme.divider2 }]} />
        <DebugButton label="Scheduled Notifications JSON" json onPress={showScheduledNJsonModal} />
      </DebugSection>

    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 6,
  },
  // Above the JSON buttons, which always come last in their section
  divider: {
    width: "100%",
    height: LINE_1PX,
    marginVertical: 2,
  },
});
