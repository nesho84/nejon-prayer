// How scenario-based features really trigger — shown under their ⓘ
export const HINTS = {
  ads:
    "OFF hides the ad banner and loads no ads on this phone. Stays OFF across restarts, " +
    "even with debug mode off, until you turn it on here.",
  runningUpdate:
    "The JS this phone runs: Dev = Metro, Store build = the build's own, OTA + its date = a published update " +
    "(match it with the OTA's git tag). Tap for the version, the build, and under OTA: the running one, the next one " +
    "(downloaded: applies on the next start), the last check and any error.",
  storeUpdateLaunch:
    "When ON, every app start acts as if the store reported an update (no real check, no 5 s wait) — " +
    "so the launch order and the waits apply. Stays ON across restarts until you turn it off " +
    "(or debug mode is turned off).",
  upToDate:
    "Shows the green badge under Settings → \"Check for update\" without a real check, until the app restarts. " +
    "Real: shown after a manual check finds no newer store version.",
  checkFailed:
    "Shows the red badge under Settings → \"Check for update\" without a real check, until the app restarts. " +
    "Real: shown when a manual check runs offline, or Play can't answer (e.g. the app wasn't installed from Play).",
  noTimesLocation:
    "Real: Home is empty with a gold notice, and Settings shows the same text, when no location is saved yet " +
    "(skipped or failed in the onboarding). Without times no notifications get planned. " +
    "Clears when Retry or Settings sets a location.",
  noTimesInternet:
    "Real: Home is empty with a gold notice, and Settings shows the same text, when the location is set but the times " +
    "were never downloaded and there is no internet. Clears by itself when the internet returns.",
  noTimesPosition:
    "Real: Home is empty with a red notice, and Settings shows the same text, when reading the position broke off with " +
    "an unexpected error during Retry. Clears after a Retry that works. Rare.",
  noTimesServer:
    "Real: Home is empty with a red notice, and Settings shows the same text, when there is internet but the prayer " +
    "times server didn't answer, and nothing is saved. Clears after a Retry that works.",
  sheetNoTimes:
    "Real: the prayer times bottom sheet shows a gold notice with Retry instead of the list, for a day without saved " +
    "times. Can't happen today: the arrows stay inside the saved year. Here: every day.",
  noTimesLoading:
    "Real: Home is empty with a red notice, and Settings shows the same text, when loading broke off with an unexpected " +
    "error in the app. Clears after a Retry that works. Rare, and reported to Sentry.",
  noCompass:
    "Real: the Qibla tab shows this instead of the compass when the phone has no compass sensor. " +
    "No button, because nothing can fix it.",
  noQiblaLocation:
    "Real: the Qibla tab shows this instead of the compass when no location is saved. The button opens Settings. " +
    "Clears once a location is set.",
  holdFlat:
    "Real: amber bar above the compass while the phone is tilted too much. Clears when it lies flat.",
  calibrate:
    "Real: red bar above the compass when the magnetic field has been far too weak or too strong for 3 seconds " +
    "(accuracy: low). The X closes it. Here: also comes after 3 seconds, and the accuracy below shows low.",
  electronics:
    "Real: amber bar above the compass when the magnetic field is a little off, e.g. near metal or a magnet " +
    "(accuracy: medium). Clears when the field is normal again.",
  settingsNotRead:
    "Real: replaces the whole Settings screen when the phone's permissions and settings couldn't be read. " +
    "Clears after Retry, or the next return to the app. Rare.",
  locationDone:
    "Real: green badge under Update Location after a new position was saved (\"set\" the first time, then \"updated\"). " +
    "Clears when you leave Settings.",
  locationFailed:
    "Real: red badge under Update Location when the position couldn't be read. Clears on the next try.",
  locationOffline:
    "Real: red badge under Update Location when you tap it without internet. Clears by itself when the internet " +
    "returns. Here: also with internet.",
  timesDone:
    "Real: green badge under the prayer times after Refresh got new times. Clears when you leave Settings.",
  timesFailed:
    "Real: red badge under the prayer times when Refresh got no new times although there is internet. " +
    "Clears on the next try.",
  timesOffline:
    "Real: red badge under the prayer times when you tap Refresh without internet. Clears by itself when the " +
    "internet returns. Here: also with internet.",
  noSurahs:
    "Real: replaces the Quran tab when the surah list, a file inside the app, couldn't be read. " +
    "Clears after Retry. Rare.",
  noTranslation:
    "Real: notice above the ayahs when the surah's translation couldn't be downloaded — the Arabic text still shows. " +
    "Gold without internet, red with internet. Clears by itself when the internet returns, or after Retry. " +
    "Here: open any surah; a saved translation still shows below. Turn the internet off to see it gold.",
  audioFailed:
    "Real: the playing surah's number and button turn red when its audio couldn't be played (e.g. no internet). " +
    "Tap the button to try again. Here: on the first surah in the Quran tab.",
  noHolidayDates:
    "Real: Extras → Islamic Holidays shows this notice instead of the list when the dates were never downloaded. " +
    "Gold without internet, red with internet. Clears by itself when the internet returns, or after Retry. " +
    "Here: only that screen changes; turn the internet off to see it gold.",
  onboardingLocation:
    "Real: the onboarding's location step shows a red badge with Retry and Skip when location is on and allowed, but the " +
    "position wasn't found. Here: turn this on, then tap \"Onboarding Screen\" and go to step 2.",
  outdated:
    "Real: shown on Home, Settings and the prayerTimings sheet when the saved prayer times are from last year or from the place before an " +
    "Update Location, because the right ones couldn't be downloaded. The app keeps using the old times. In the first case " +
    "the prayerTimings sheet (tap the date) has no times and shows its own notice instead. Clears after the next successful download.",
  outdatedMonth:
    "Real: shown in Settings only, never on Home, when the saved prayer times are more than 30 days old. They are " +
    "still this year's and for the right place. Clears after a refresh in Settings.",
  locationChanged:
    "Real: on app start and on every return to the app (at most every 15 min) a quick location check runs. " +
    "50 km or more from the saved location → warning on Home and Settings. Clears when you update the location " +
    "in Settings, or when a later check is back under 50 km.",
  noPlaceName:
    "Real: shown on Home and Settings when the position was found but its place name wasn't (offline, or the lookup " +
    "failed) — the header shows coordinates. Clears when a later lookup works: Retry, the next online load, " +
    "or a return to the app. Here: the header keeps the real place, and Retry really runs.",
  prayerCelebration:
    "Auto: on Home only, when your tap marks the last of today's 5 prayers. Once a day — but if Isha is the last one " +
    "marked, it shows again. Never from the Timings modal or the notification's \"Prayed\" button. " +
    "(The 3rd prayer marked in a day asks for Store Review instead.) Badge from 2 complete days in a row, the hadith " +
    "on 3/7/14/21/30/40/100/200/300/365 and every full year after. " +
    "Here: a random message and a random count (1, 2, 3 or 365), tracking untouched.",
  khatam:
    "Auto: in Khatam mode only, when you tap \"Complete Khatam\" at the end of Surah 114. " +
    "Adds 1 to the khatam count and clears the khatam bookmark; Share or OK then closes the reading screen. " +
    "Reading mode never shows it. Share adds the count from the 2nd Khatam on. " +
    "Here: the 1st (plain share) or the 2nd (share with the count), count and bookmark untouched.",
  holidayCard:
    "Real: on Home, the next of Ramadan, Laylat al-Qadr and the two Eids appears 1–7 days before it " +
    "(7 for Ramadan and the Eids, 3 for Laylat al-Qadr) — not on the day itself. " +
    "Here: that holiday in 3 days, with a fake 2027 date; tap again to turn off.",
  ramadanCard:
    "Real: on Home every day of Ramadan: today's Imsak, the iftar countdown, days until Eid; 'last 10 nights' from day 21, 'last 3 days' for the final 3. Tap opens Ramazani. " +
    "Here: fake Ramadan 2027 times (Eid 10.03.2027); day 12, day 23 (last 10 nights) or day 29 (last 3 days); tap again to turn off.",
  holidayInfo:
    "Real: tap the Holiday Card on Home, or a holiday's ⓘ in Extras → Islamic Holidays. " +
    "Here: a random holiday.",

  // How the three auto modals work — shown under their ⓘ
  storeUpdate:
    "Checked on every app start (release builds only, up to 5 s). Android asks Google Play (In-App Updates), " +
    "which only works when the app was installed from Play; iOS isn't set up yet.\n" +
    "First in the launch order: Store Update → Notif Reminder, at most one per start.\n" +
    "Newer version → shows; the next two starts show it again, then every 3 days. Never stops.\n" +
    "Up to date (and online) → starts over.\n" +
    "From Settings → \"Check for update\": opens when one is found, not recorded. OTA updates reload silently.\n" +
    "Here: counts like a real show — during the 3-day wait, you get a Reset.",
  notifReminder:
    "First show: on an app start 3+ days after the app first saw notifications turned off.\n" +
    "\"Not now\" or \"Enable\" → asks again 7 days later, then 14 days later (on an app start).\n" +
    "Never again: after 3 shows — starts over once notifications are allowed and later turned off again.\n" +
    "Waits while Store Update showed on that start, or another modal is open.\n" +
    "Here: counts like a real show and skips the waits — when blocked, you get a Reset.",
  storeReview:
    "First show (Android only): the first time a 3rd prayer gets marked in one day (Home: today; Timings: any day), " +
    "or Quran reading scrolls past ayah 20 — can already happen on day one.\n" +
    "\"Later\" → asks again 7 days later, at the next such moment.\n" +
    "Never again: \"Open Store\", \"Already rated\", or after 3 shows.\n" +
    "Waits while Store Update or Notif Reminder showed since the app started, or another modal is open.\n" +
    "From About: always opens; only \"Open Store\" / \"Already rated\" are recorded.\n" +
    "Here: counts like a real show and skips the waits — when blocked, you get a Reset.",
  supporterPreview:
    "Shows the More card and the Support screen with fake values, until the app restarts. " +
    "Ads, consent and the real supporter status don't change — but the buttons are real: " +
    "Unlock and the gifts open Google Play's real payment sheet.",
  supporterGift:
    "Adds the \"Gift received on …\" line on top of the state above (or the real one). " +
    "Real: shown after a gift on this device — Play forgets consumed gifts, so a reinstall clears it.",
  supporterBanner:
    "Shows the banner in the ad's slot, until the app restarts. " +
    "Real: right after the ad banner's X, at most once every 7 days, never for supporters (Android only).",
  feedback:
    "Not an auto modal — opens only from About → Feedback: intro, 5 questions, then thank-you (or an error with Retry). " +
    "Nothing is saved on the device. Here: the same as from About — sending is real.",
  feedbackThanks:
    "Opens the Feedback modal on its thank-you step (with the Support button, Android only). " +
    "Real: shown after feedback was sent.",
};
