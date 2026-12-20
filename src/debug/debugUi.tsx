import { HIT_SLOP_8 } from "@/constants/styles";
import { DebugSectionTitle, useDebugStore } from "@/debug/debugStore";
import { useModalStore } from "@/store/modalStore";
import { useThemeStore } from "@/store/themeStore";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import * as Clipboard from "expo-clipboard";
import { ReactNode, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface ToggleProps {
  label: string;
  value: boolean;
  hint?: string;
  onPress: () => void;
}

interface ButtonProps {
  label: string;
  color?: string;
  right?: ReactNode;
  hint?: string;
  json?: boolean;
  onPress: () => void;
}

interface InfoButtonProps {
  active: boolean;
  onPress: () => void;
}

interface HintProps {
  text: string;
}

interface BadgeProps {
  label: string;
  color: string;
  bg: string;
}

interface JsonViewerProps {
  json: string;
}

interface SectionProps {
  title: DebugSectionTitle;
  color: string;
  active?: boolean;
  children: ReactNode;
}

// How scenario-based features really trigger — shown under their ⓘ
export const ADS_HINT =
  "OFF hides the ad banner and loads no ads on this phone. Stays OFF across restarts, " +
  "even with debug mode off, until you turn it on here.";
export const STORE_UPDATE_LAUNCH_HINT =
  "When ON, every app start acts as if the store reported an update (no real check, no 5 s wait) — " +
  "so the launch order and the waits apply. Stays ON across restarts until you turn it off " +
  "(or debug mode is turned off).";
export const UP_TO_DATE_HINT =
  "Shows the green line under Settings → \"Check for update\" without a real check, until the app restarts. " +
  "Real: shown after a manual check finds no newer store version.";
export const CHECK_FAILED_HINT =
  "Shows the red line under Settings → \"Check for update\" without a real check, until the app restarts. " +
  "Real: shown when a manual check runs offline, or Play can't answer (e.g. the app wasn't installed from Play).";
export const NO_TIMES_LOCATION_HINT =
  "Real: Home is empty with a gold notice, and Settings shows the same text, when no location is saved yet " +
  "(skipped or failed in the onboarding). Without times no notifications get planned. " +
  "Clears when Retry or Settings sets a location.";
export const NO_TIMES_INTERNET_HINT =
  "Real: Home is empty with a gold notice, and Settings shows the same text, when the location is set but the times " +
  "were never downloaded and there is no internet. Clears by itself when the internet returns.";
export const NO_TIMES_POSITION_HINT =
  "Real: Home is empty with a red notice, and Settings shows the same text, when reading the position broke off with " +
  "an unexpected error during Retry. Clears after a Retry that works. Rare.";
export const NO_TIMES_SERVER_HINT =
  "Real: Home is empty with a red notice, and Settings shows the same text, when there is internet but the prayer " +
  "times server didn't answer, and nothing is saved. Clears after a Retry that works.";
export const NO_TIMES_LOADING_HINT =
  "Real: Home is empty with a red notice, and Settings shows the same text, when loading broke off with an unexpected " +
  "error in the app. Clears after a Retry that works. Rare, and reported to Sentry.";
export const NO_COMPASS_HINT =
  "Real: the Qibla tab shows this instead of the compass when the phone has no compass sensor. " +
  "No button, because nothing can fix it.";
export const NO_QIBLA_LOCATION_HINT =
  "Real: the Qibla tab shows this instead of the compass when no location is saved. The button opens Settings. " +
  "Clears once a location is set.";
export const HOLD_FLAT_HINT =
  "Real: amber bar above the compass while the phone is tilted too much. Clears when it lies flat.";
export const CALIBRATE_HINT =
  "Real: red bar above the compass when the magnetic field has been far too weak or too strong for 3 seconds " +
  "(accuracy: low). The X closes it. Here: also comes after 3 seconds, and the accuracy below shows low.";
export const ELECTRONICS_HINT =
  "Real: amber bar above the compass when the magnetic field is a little off, e.g. near metal or a magnet " +
  "(accuracy: medium). Clears when the field is normal again.";
export const SETTINGS_NOT_READ_HINT =
  "Real: replaces the whole Settings screen when the phone's permissions and settings couldn't be read. " +
  "Clears after Retry, or the next return to the app. Rare.";
export const UPDATE_FAILED_HINT =
  "Real: red line under Update Location when the position couldn't be read, and under the prayer times when Refresh " +
  "got no new times although there is internet. Clears on the next try. Here: both lines at once.";
export const UPDATE_OFFLINE_HINT =
  "Real: red line under Update Location or under the prayer times when you tap it without internet. " +
  "Clears by itself when the internet returns. Here: both lines at once, also with internet.";
export const NO_SURAHS_HINT =
  "Real: replaces the Quran tab when the surah list, a file inside the app, couldn't be read. " +
  "Clears after Retry. Rare.";
export const NO_TRANSLATION_HINT =
  "Real: notice above the ayahs when the surah's translation couldn't be downloaded — the Arabic text still shows. " +
  "Gold without internet, red with internet. Clears by itself when the internet returns, or after Retry. " +
  "Here: open any surah; a saved translation still shows below. Turn the internet off to see it gold.";
export const AUDIO_FAILED_HINT =
  "Real: the playing surah's number and button turn red when its audio couldn't be played (e.g. no internet). " +
  "Tap the button to try again. Here: on the first surah in the Quran tab.";
export const NO_HOLIDAY_DATES_HINT =
  "Real: Extras → Islamic Holidays shows this notice instead of the list when the dates were never downloaded. " +
  "Gold without internet, red with internet. Clears by itself when the internet returns, or after Retry. " +
  "Here: only that screen changes; turn the internet off to see it gold.";
export const ONBOARDING_LOCATION_HINT =
  "Real: the onboarding's location step shows a red line with Retry and Skip when location is on and allowed, but the " +
  "position wasn't found. Here: turn this on, then tap \"Onboarding Screen\" and go to step 2.";
export const OUTDATED_HINT =
  "Real: shown on Home and Settings when the saved prayer times are from last year or from the place before an " +
  "Update Location, because the right ones couldn't be downloaded. The app keeps using the old times. In the first case " +
  "the calendar sheet (tap the date) has no times and shows its own notice. Clears after the next successful download.";
export const OUTDATED_MONTH_HINT =
  "Real: shown in Settings only, never on Home, when the saved prayer times are more than 30 days old. They are " +
  "still this year's and for the right place. Clears after a refresh in Settings.";
export const LOCATION_CHANGED_HINT =
  "Real: on app start and on every return to the app (at most every 15 min) a quick location check runs. " +
  "50 km or more from the saved location → warning on Home and Settings. Clears when you update the location " +
  "in Settings, or when a later check is back under 50 km.";
export const NO_PLACE_NAME_HINT =
  "Real: shown on Home and Settings when the position was found but its place name wasn't (offline, or the lookup " +
  "failed) — the header shows coordinates. Clears when a later lookup works: Retry, the next online load, " +
  "or a return to the app. Here: the header keeps the real place, and Retry really runs.";
export const PRAYER_CELEBRATION_HINT =
  "Auto: on Home only, when your tap marks the last of today's 5 prayers. Once a day — but if Isha is the last one " +
  "marked, it shows again. Never from the Timings modal or the notification's \"Prayed\" button. " +
  "(The 3rd prayer marked in a day asks for Store Review instead.) Badge from 2 complete days in a row, the hadith " +
  "on 3/7/14/21/30/40/100/200/300/365 and every full year after. " +
  "Here: a random message and a random count (1, 2, 3 or 365), tracking untouched.";
export const KHATAM_HINT =
  "Auto: in Khatam mode only, when you tap \"Complete Khatam\" at the end of Surah 114. " +
  "Adds 1 to the khatam count and clears the khatam bookmark; Share or OK then closes the reading screen. " +
  "Reading mode never shows it. Share adds the count from the 2nd Khatam on. " +
  "Here: the 1st (plain share) or the 2nd (share with the count), count and bookmark untouched.";
export const HOLIDAY_CARD_HINT =
  "Real: on Home, the next of Ramadan, Laylat al-Qadr and the two Eids appears 1–7 days before it " +
  "(7 for Ramadan and the Eids, 3 for Laylat al-Qadr) — not on the day itself. " +
  "Here: that holiday in 3 days, with a fake 2027 date; tap again to turn off.";
export const RAMADAN_CARD_HINT =
  "Real: on Home every day of Ramadan: today's Imsak, the iftar countdown, days until Eid; 'last 10 nights' from day 21, 'last 3 days' for the final 3. Tap opens Ramazani. " +
  "Here: fake Ramadan 2027 times (Eid 10.03.2027); day 12, day 23 (last 10 nights) or day 29 (last 3 days); tap again to turn off.";
export const HOLIDAY_INFO_HINT =
  "Real: tap the Holiday Card on Home, or a holiday's ⓘ in Extras → Islamic Holidays. " +
  "Here: a random holiday.";

// How the three auto modals work — shown under their ⓘ
export const STORE_UPDATE_HINT =
  "Checked on every app start (release builds only, up to 5 s). Android asks Google Play (In-App Updates), " +
  "which only works when the app was installed from Play; iOS isn't set up yet.\n" +
  "First in the launch order: Store Update → Notif Reminder, at most one per start.\n" +
  "Newer version → shows; the next two starts show it again, then every 3 days. Never stops.\n" +
  "Up to date (and online) → starts over.\n" +
  "From Settings → \"Check for update\": opens when one is found, not recorded. OTA updates reload silently.\n" +
  "Here: counts like a real show — during the 3-day wait, you get a Reset.";
export const NOTIF_REMINDER_HINT =
  "First show: on an app start 3+ days after the app first saw notifications turned off.\n" +
  "\"Not now\" or \"Enable\" → asks again 7 days later, then 14 days later (on an app start).\n" +
  "Never again: after 3 shows — starts over once notifications are allowed and later turned off again.\n" +
  "Waits while Store Update showed on that start, or another modal is open.\n" +
  "Here: counts like a real show and skips the waits — when blocked, you get a Reset.";
export const STORE_REVIEW_HINT =
  "First show (Android only): the first time a 3rd prayer gets marked in one day (Home: today; Timings: any day), " +
  "or Quran reading scrolls past ayah 20 — can already happen on day one.\n" +
  "\"Later\" → asks again 7 days later, at the next such moment.\n" +
  "Never again: \"Open Store\", \"Already rated\", or after 3 shows.\n" +
  "Waits while Store Update or Notif Reminder showed since the app started, or another modal is open.\n" +
  "From About: always opens; only \"Open Store\" / \"Already rated\" are recorded.\n" +
  "Here: counts like a real show and skips the waits — when blocked, you get a Reset.";
export const SUPPORTER_PREVIEW_HINT =
  "Shows the More card and the Support screen with fake values, until the app restarts. " +
  "Ads, consent and the real supporter status don't change — but the buttons are real: " +
  "Unlock and the gifts open Google Play's real payment sheet.";
export const SUPPORTER_GIFT_HINT =
  "Adds the \"Gift received on …\" line on top of the state above (or the real one). " +
  "Real: shown after a gift on this device — Play forgets consumed gifts, so a reinstall clears it.";
export const SUPPORTER_BANNER_HINT =
  "Shows the banner in the ad's slot, until the app restarts. " +
  "Real: right after the ad banner's X, at most once every 7 days, never for supporters (Android only).";
export const FEEDBACK_HINT =
  "Not an auto modal — opens only from About → Feedback: intro, 5 questions, then thank-you (or an error with Retry). " +
  "Nothing is saved on the device. Here: the same as from About — sending is real.";
export const FEEDBACK_THANKS_HINT =
  "Opens the Feedback modal on its thank-you step (with the Support button, Android only). " +
  "Real: shown after feedback was sent.";

// ------------------------------------------------------------
// Small rounded status badge (ON/OFF state, delay seconds, …)
// ------------------------------------------------------------
export function Badge({ label, color, bg }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

// ------------------------------------------------------------
// ⓘ button that toggles a hint
// ------------------------------------------------------------
function InfoButton({ active, onPress }: InfoButtonProps) {
  const theme = useThemeStore((state) => state.theme);
  return (
    <TouchableOpacity
      style={[styles.infoButton, active && { backgroundColor: theme.pressed }]}
      activeOpacity={0.6}
      hitSlop={HIT_SLOP_8}
      onPress={onPress}
    >
      <MaterialDesignIcons name="information-outline" size={18} color={theme.textMuted} />
    </TouchableOpacity>
  );
}

// ------------------------------------------------------------
// Explanation shown under a row or auto-modal title
// ------------------------------------------------------------
function Hint({ text }: HintProps) {
  const theme = useThemeStore((state) => state.theme);
  return <Text style={[styles.hint, { color: theme.danger, backgroundColor: theme.overlayLight }]}>{text}</Text>;
}

// ------------------------------------------------------------
// Small debug button, several per row — label, optional ⓘ hint and
// value/indicator (e.g. "10s"). The hint opens below it, full width.
// `json` makes it smaller and grey, for the JSON viewers
// ------------------------------------------------------------
export function DebugButton({ label, color, right, hint, json, onPress }: ButtonProps) {
  const theme = useThemeStore((state) => state.theme);
  const [showHint, setShowHint] = useState(false);
  return (
    <>
      <TouchableOpacity
        style={[styles.button, json && styles.buttonJson, { backgroundColor: theme.overlayLight }]}
        activeOpacity={0.6}
        onPress={onPress}
      >
        <Text style={[styles.buttonText, json && styles.buttonTextJson, { color: color ?? theme.textSecondary + "CC" }, json && { color: theme.gray }]}>{label}</Text>
        {hint && <InfoButton active={showHint} onPress={() => setShowHint((v) => !v)} />}
        {right}
      </TouchableOpacity>
      {hint && showHint && <Hint text={hint} />}
    </>
  );
}

// ------------------------------------------------------------
// Debug button with an ON / OFF state badge
// ------------------------------------------------------------
export function DebugToggle({ label, value, hint, onPress }: ToggleProps) {
  const theme = useThemeStore((state) => state.theme);
  return (
    <DebugButton
      label={label}
      hint={hint}
      onPress={onPress}
      right={
        <Badge
          label={value ? "ON" : "OFF"}
          color={value ? theme.islamicGreen : theme.placeholder}
          bg={value ? theme.islamicGreen + "20" : theme.overlay}
        />
      }
    />
  );
}

// ------------------------------------------------------------
// Feature section — one card: tap its heading to open or close it.
// `active` shows ON beside the title: a switch inside is on
// ------------------------------------------------------------
export function DebugSection({ title, color, active, children }: SectionProps) {
  const theme = useThemeStore((state) => state.theme);
  const open = useDebugStore((state) => state.openSections.includes(title));
  const toggleSection = useDebugStore((state) => state.toggleSection);
  return (
    <View style={[styles.section, { backgroundColor: theme.card }]}>
      <TouchableOpacity style={styles.sectionHeader} activeOpacity={0.6} onPress={() => toggleSection(title)}>
        <Text style={[styles.sectionTitle, { color }]}>{title}</Text>
        {active && <Badge label="ON" color={theme.islamicGreen} bg={theme.islamicGreen + "20"} />}
        <MaterialDesignIcons
          name={open ? "chevron-up" : "chevron-down"}
          size={22}
          color={theme.textMuted}
          style={styles.sectionArrow}
        />
      </TouchableOpacity>
      {open && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

// ------------------------------------------------------------
// JSON viewer for debugging: scrollable, selectable, copy-to-clipboard
// ------------------------------------------------------------
function JsonViewer({ json }: JsonViewerProps) {
  const theme = useThemeStore((s) => s.theme);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1, backgroundColor: theme.bg2 }} contentContainerStyle={{ padding: 6 }}>
        <Text
          selectable
          style={{
            fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
            fontSize: 11,
            color: theme.textMuted,
            lineHeight: 17,
          }}
        >
          {json}
        </Text>
      </ScrollView>
      <TouchableOpacity
        style={[styles.copyBtn, { backgroundColor: theme.green + "20" }]}
        activeOpacity={0.7}
        onPress={() => Clipboard.setStringAsync(json)}
      >
        <Text style={[styles.copyBtnText, { color: theme.green }]}>
          Copy JSON
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// ------------------------------------------------------------
// Open a fullscreen JSON viewer modal via ModalProvider
// ------------------------------------------------------------
export const showJsonViewerModal = (title: string, data: object) =>
  useModalStore.getState().show({
    type: "fullscreen",
    showCloseIcon: true,
    title,
    component: <JsonViewer json={JSON.stringify(data, null, 2)} />,
  });

const styles = StyleSheet.create({
  // Feature section
  section: {
    borderRadius: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    height: 38,
    paddingHorizontal: 12,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    includeFontPadding: false,
    top: 0.4,
  },
  sectionArrow: {
    marginLeft: "auto",
  },
  sectionBody: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 6,
    paddingBottom: 6,
    gap: 6,
  },

  infoButton: {
    borderRadius: 9,
  },
  hint: {
    width: "100%",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    lineHeight: 17,
  },

  // Small button: label + indicators
  button: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 34,
    maxWidth: "100%",
    borderRadius: 8,
    paddingHorizontal: 10,
    gap: 10,
  },
  buttonJson: {
    minHeight: 28,
  },
  // `top` is optical centring
  buttonText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "500",
    includeFontPadding: false,
    top: 0.4,
  },
  buttonTextJson: {
    fontSize: 11.5,
  },

  // Rounded status badge (ON/OFF, delay seconds)
  badge: {
    height: 18,
    justifyContent: "center",
    paddingHorizontal: 7,
    borderRadius: 9,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    includeFontPadding: false,
    top: 0.4,
  },

  // Copy-to-clipboard button for JSON viewer
  copyBtn: {
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 8,
  },
  copyBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
});
