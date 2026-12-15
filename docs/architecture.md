# Architecture

How Nejon Prayer is built, for a developer who works on it for the first time. The rules for new code are in [standards.md](standards.md); the design system is in `.claude/skills/nejon-design/SKILL.md`.

## What the app does

- **Prayer times:** downloaded once a year from [aladhan.com](https://aladhan.com/prayer-times-api) and kept on the phone. The calculation method follows the country (see "Prayer times" below).
- **Prayer notifications:** a notification per prayer, each with on/off, an early/late offset and its own azan. Imsak and sunrise are optional, and so are a Friday reminder, reminders for four main holidays and a daily quote.
- **Prayer tracking:** mark each prayer as prayed. The history keeps 403 days and shows progress, days in a row and celebrations.
- **Quran:** Arabic text with transliteration from a bundled JSON. Translations are downloaded per surah from [alquran.cloud](https://alquran.cloud/api). Audio plays through `expo-audio`, also in the background.
- **Qibla:** a compass to Mecca (`expo-sensors`), corrected for screen rotation and true north.
- **Extras:** Tesbih counter, Abdesi and Namazi guides, the Namazi table and Namazi+, Ramazani (countdown, tips, voluntary fasts, iftar duas), Islamic holidays with their own date settings, quotes, Supporter and About.
- **Settings:** language, theme, azan volume, vibration, snooze, the special notifications, and the location.

Languages: English, German (`de`), French (`fr`), Albanian (`sq`), Bosnian (`bs`), Macedonian (`mk`), Turkish (`tr`), Arabic (`ar`).

## Project structure

```
index.ts                 # app entry + the notification handler for a closed app
src/
├── app/                 # Expo Router screens
│   ├── _layout.tsx      # root: Sentry, the sync hooks, the onboarding gate
│   ├── (tabs)/          # Home (index), Qibla, Quran (quran-tab), Settings, More (extras-tab)
│   ├── (sheets)/        # bottom sheets: prayerNotification, prayerTimings, quranSettings, holidaySettings, debugTools
│   ├── (onboarding)/    # first start: language, location, notifications
│   ├── extras/          # abdesi, tesbih, ramazani, holidays, quotes, supporter, about
│   │   └── namazi/      # namazi-guide, namazi-table, namazi-plus
│   └── quran/           # ayahs (one surah), ayahs-fav (saved ayahs)
├── components/          # shared parts (AppCard, AppLayout, ModalSheet, PrayersList, …)
├── constants/           # colours, styles, fonts, links, sounds, ads, supporter ids
│   └── translations/    # x.tr.ts per feature, 8 languages each
├── debug/               # the debug panel and its tools (ships in release)
├── hooks/               # use…Sync app-wide effects + useNextPrayer
├── plugins/             # config plugins: release signing, Android resources
├── services/            # outside APIs and phone features
├── store/               # Zustand stores
├── types/               # topic.types.ts
└── utils/               # pure helpers: dates, calendar, tracking, search, distance
__tests__/               # mirrors src/
assets/
├── data/                # quran_transliteration.json (bundled)
├── fonts/  icons/  images/
└── sounds/              # azan MP3s
scripts/build-release.js # local signed AAB/APK builds
```

## Routing

Expo Router, one file per screen. `src/app/_layout.tsx` guards the app with `<Stack.Protected>`: until `onboardingStore.onboardingComplete` is true only `(onboarding)` is reachable. `redirectTo="/onboarding"` is needed on SDK 58, or a fresh install lands on "Unmatched Route".

Bottom sheets are routes in `(sheets)` built on `ModalSheet`. Short messages and the auto modals go through `modalStore` and `ModalProvider`.

## State

Zustand stores in `src/store/`. Saved stores use the `persist` middleware with the MMKV adapter in `storage.ts`. MMKV reads synchronously, so saved state is there at the first render.

| Store | Holds | Saved |
| --- | --- | --- |
| `onboardingStore` | `onboardingComplete` | yes |
| `locationStore` | position, address, time zone, the "you moved 50 km+" check | yes |
| `prayersStore` | the year's prayer times and what they were made from (`fetchedYear`, `fetchedCountry`), load/reload/retry | yes (`-v4`) |
| `prayersTrackingStore` | prayed marks, 403 days | yes (`-v2`) |
| `notificationsStore` | per-prayer settings, the schedule hash, scheduling | yes (`-v2`) |
| `quranStore` | Quran data, downloaded translations, reading position, settings | yes |
| `quranAudioStore` | player status mirrored from `expo-audio` | no |
| `holidaysStore` | holiday dates (4 Hijri years) and the user's moved dates | yes (`-v2`) |
| `themeStore` | System / Light / Dark | yes |
| `languageStore` | language and its texts | yes |
| `deviceSettingsStore` | permissions, location on/off, internet | no |
| `tesbihStore` | count, laps, target | yes |
| `autoModalsStore` | the three auto modals: next show, show count, done | yes |
| `modalStore` | the modal that is open | no |
| `adsStore` | consent result, banner state | no (UMP keeps consent) |
| `supporterStore` | the supporter unlock (offline copy of what Play confirmed), pending payments, last prices | yes |

`src/debug/debugStore.ts` holds the debug switches; three of them are saved.

Code outside React (services, `index.ts`) reads stores with `useXStore.getState()`.

## Sync hooks

All `use…Sync` hooks run once in `RootLayout`, return nothing, and own the app-wide side effects.

| Hook | Does |
| --- | --- |
| `useDeviceSettingsSync` | Reads permissions and settings on start and on every return to the app; listens to internet changes (NetInfo) |
| `useLocationChangeSync` | On start and every return: checks whether the phone is 50 km+ from the saved place (throttled) |
| `usePrayerTimesSync` | Reloads prayer times when the day changes (checked every 60 s and on every return). Home loads them on start and when the internet returns |
| `useNotificationsSync` | Creates the channels and categories; replans the notifications when times or settings change |
| `useHolidaysSync` | Downloads holiday dates once a year and when the internet returns |
| `useQuranSync` | Loads the Quran JSON, sets the audio mode, mirrors the player status into `quranAudioStore` |
| `useSystemThemeSync` | Follows the phone's light/dark setting |
| `useAutoModalsSync` | After start: at most one auto modal (see below) |
| `useSupporterSync` | Android: keeps the Play purchase listener alive, syncs purchases on start and every return |
| `useAdsSync` | After onboarding: consent, then the Mobile Ads SDK; skipped for supporters |

Hooks that return data (`useNextPrayer`) are plain `useX` hooks used inside a screen.

## Services and outside APIs

`src/services/` is the only place that talks to outside APIs and phone features. Stores call services; screens call stores (one-off actions may call a service directly).

| API | For | How often |
| --- | --- | --- |
| `api.aladhan.com/v1/calendar/{year}` | prayer times by position | once a year, and on a new place or country |
| `api.aladhan.com/v1/islamicHolidaysByHijriYear/{year}` (+ `gToH`) | holiday dates | once a year |
| `api.alquran.cloud/v1/surah/{id}/{edition}` | a surah's translation | per surah, when opened |

Every download has a time limit (`AbortController`). A failed download never overwrites good saved data.

The address lookup asks Google once for both the address and the country, with a 10 s limit: on Android 13+ expo-location 58 never answers when the lookup fails (fixed in 59, expo/expo#50657). Measured on a Pixel 7a, a working lookup answers in 0.1–0.4 s. One that runs out counts as offline, and `refreshAddress` repairs it on the next online load.

### Prayer times

- **The method follows the country.** The ISO code from the reverse-geocoded position is mapped in `COUNTRY_METHOD_MAP` (`prayersService.ts`) to the nearest local authority: Diyanet (13) for Turkey and the Balkans, Egyptian (5) for Egypt, ISNA (2) for the US and Canada. Countries not in the map get MWL (3).
- **The latitude adjustment** "One-Seventh of the Night" is always on, so Fajr and Isha stay sensible in summer at high latitudes.
- **The saved year remembers its country and place** (`fetchedCountry`, `fetchedLocation`):
  - A position found offline gets its country looked up before the download.
  - A year saved for another country is downloaded again.
  - The country falls back to `fetchedCountry` when the lookup has none.
  - A year saved for another place (Update Location offline) is downloaded again once online. Until then Home shows the outdated warning.
- **A download is dropped when the location changed while it ran**, so an older answer can't overwrite a newer place.

### Notifications

Built on `react-native-notify-kit` (a Notifee fork). Exact alarms, Android 12+ (`USE_EXACT_ALARM`).

| Id | What |
| --- | --- |
| `prayer-{name}` | the five prayers, repeating daily, with Prayed / Dismiss / Later actions |
| `prayer-event-{imsak,sunrise}` | optional events |
| `special-friday` | the Friday reminder |
| `special-{holiday}` | reminders for Ramadan, Laylat al-Qadr and the two Eids |
| `quote-{date}` | the daily quote |
| `prayer-reminder-for-{prayer}-{time}` | a snoozed prayer ("Later") |

- **Planning:** `notificationsStore.syncNotifications` is the only way alarms are created.
  - It skips the work when the schedule hash hasn't changed.
  - Otherwise it cancels every planned notification except snoozed reminders, and plans them again.
  - On Android 14 and older it replans once per app start, because a force-stop deletes alarms there.
- **Delivery with the app in the background or closed:** `index.ts` registers `notifee.onBackgroundEvent`.
  - On delivery it calls `syncNotificationsInBackground`.
  - On "Prayed" it marks the prayer.
  - It uses `getState()` instead of hooks to avoid a store ↔ service import cycle.
  - It logs with `console.error` only, never Sentry.
- **The azan** plays through `react-native-sound` from `handleNotificationEvent`. It pauses the Quran player first when the sound is on.
- **Channels:** one per vibration pattern (`nejonprayer-vib-*`).
- **Hand-kept copy:** `src/debug/debugNotifs.ts` copies the notification payloads to fire test notifications. Change both files together.

### Audio

- `react-native-sound` plays the azan.
- `expo-audio` plays the Quran. It is a module-level player wrapped in `quranAudioService.ts`, the only file that may import expo-audio playback APIs. Lock-screen controls come from the native side. The `isSwitching` rule is in CLAUDE.md; the recents-swipe issue is under "Known issues" below.

## Auto modals

Three modals open on their own. Their state is in `autoModalsStore`, whose waits are constants at the top of that file. The rules (`canShowStoreUpdate`, `canShowNotifReminder`, `canShowStoreReview`) are in `useAutoModalsSync.ts`. Each `show…Modal()` in `src/components/*Modal.tsx` only shows its modal and records the show.

| Modal | First wait | After closing / "Later" | Stops for good |
| --- | --- | --- | --- |
| Store update | none | next launch, next launch, then every 3 days | never |
| Enable notifications | 3 days | 7 days, then 14 | after 3 shows |
| Store review (Android only) | none | 7 days | after 3 shows, "Open Store", or "Already rated" |

**At start,** `checkAutoModalsOnStart` runs once per launch, after onboarding and the first device-settings sync. It opens at most one of these:

1. **Store update,** if the store check reports an update and it's due.
   - The check is `checkForStoreUpdate` in `storeUpdateService.ts`, also used by Settings → "Check for update". It has a 5-second limit and runs in release builds only.
   - "No update" while online resets the cycle. Offline, a failed check or a timeout change nothing.
2. **Enable notifications,** if due. Granting resets it; turning notifications off again starts the 3-day wait.

No auto modal opens while another modal is open.

**Store review has its own triggers:** the 3rd prayer marked, or Quran reading reaching ayah 20. It waits for a later session if another auto modal already showed in this one.

**Manual opens** skip the checks and aren't recorded: Store review from About, and "Check for update". Feedback is not an auto modal: it opens only from About and keeps no state.

## Ads (AdMob)

- **The banner:** one dismissible banner above the tab bar, added through the `tabBar` prop in `(tabs)/_layout.tsx`.
  - `BottomTabBar` comes from `expo-router/js-tabs`.
  - Don't install `@react-navigation/bottom-tabs`: a second copy breaks theming.
- **The flow:** `useAdsSync` → `adsStore.initializeAds()` → `adsService.gatherConsentAndInitialize()`.
  - UMP consent comes **before** `mobileAds().initialize()`, because ads can preload as soon as initialize runs.
  - If `gatherConsent` throws, `canRequestAds` is still read from the last session.
  - Consent is never saved by the app.
  - `AdBanner` renders nothing unless `canRequestAds` is true.
- **`delayAppMeasurementInit`** is on, so Google measures nothing before consent. Never edit `AndroidManifest.xml` by hand: `prebuild --clean` wipes it.
- **Ad units:**
  - Dev builds use test ads.
  - Release builds use the live Android unit, so don't tap ads on a local release APK; register the phone with `testDeviceIdentifiers`.
  - iOS always uses `TestIds`.
- **The GDPR message** must be published in the AdMob console (Privacy & messaging → European regulations) and attached to the app. Without it `gatherConsent` throws "no form(s) configured" and no banner shows. A draft is not enough.
- **Before an iOS release:**
  - `iosAppId` in `app.json` is Google's test App ID. Replace it with a real one; it can't be removed, because the SDK crashes on iOS without one.
  - Add `userTrackingUsageDescription` (ATT).
- **Shared code:** the ads code is the same as in Nejon Tasker.

## Supporter (Google Play Billing)

Android only for now. The one-time **Forever supporter** unlock removes ads and shows a badge. **Gifts** can be bought again and unlock nothing. Every feature stays free.

- **Where the unlock lives:** `supporterStore` (`supporter-storage`) is the offline copy, and **Google Play is the source of truth.**
  - `syncPurchases()` asks Play what the account owns.
  - A failed query never removes anything. A successful one without the unlock removes it (a refund).
  - Reinstalls and new phones get the unlock back.
- **`billingService.ts` is the only file that imports `expo-iap`.** The product ids live in `constants/supporter.ts` and must match Play Console exactly: `supporter_unlock`, `gift_small`, `gift_medium`, `gift_large` (purchase option `buy`).
- **Syncing:** `useSupporterSync` keeps the purchase listener alive, because a pending payment can clear anywhere in the app.
  - Pending payments unlock nothing.
  - The unlock is acknowledged and gifts are consumed. Play refunds anything left unfinished after 3 days, so every sync retries.
- **Ads:** `useAdsSync` waits for the first Play check, so supporters never see the consent form.
- **Prices** come from Play at runtime, already in the user's currency. The saved copy is shown only as "last known"; buying needs a fresh fetch.
- **Entry points:** the More-tab card, `SupporterBanner` (it takes the ad's place each time the ad is closed), and the feedback thank-you button.
- **Testing:** the debug bottom sheet's "Supporter (Play Billing)" shows every state with fake values. Test purchases need a License testing account.

## Debug tools

The debug panel opens from the right-edge tab once debug mode is on (5 taps on the version in About). It is reachable in release builds on purpose. Its files live in `src/debug/` and have no tests.

## Known issues

Investigated and accepted. Each one says when to look at it again. Moved here from CLAUDE.md on 14 December 2026, word for word.

### Quran audio: swiping the app from recents

**Known regression vs RNTP — investigated Aug 2026, accepted, not being chased.** Swiping the
app from recents is **not consistent**: the first kill in a session tears down audio and the
notification, a later kill leaves both running. Stopping from the tray then reopening shows a
stale "playing" icon that pressing stop clears — low frequency, no data loss, hence parked.
**The JS runtime is not dead** — the media foreground service keeps the process alive, so
`quranAudioStore` (not persisted) is never reset and freezes at the last tick received. Do not
assume a dead process here; a JS-side *recovery* is possible. What was ruled out and found:
- expo-audio 57.0.4 / expo 57.0.15 — the fix for expo#46137 shipped as expo#46147 in 56.0.10
  and is already in our copy. **Upgrading is not the answer.**
- `AudioControlsService.setPlayerOptions` branches on player identity: the first activation
  calls `startForeground()`, later activations with the *same* player only call `notify()`.
  With a module-singleton player, a second `playSurah` in a surviving runtime always takes the
  weaker branch.
- `stopPlayback()` → `clearLockScreenControls()` → `unregisterPlayer()` calls
  `stopForeground(STOP_FOREGROUND_REMOVE)` but never unbinds, and media3 treats `stopSelf` as a
  no-op while a controller is still bound.
- `AudioControlsService` has no `onTaskRemoved` handler (RNTP used
  `AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification`), so *clearing the notification*
  still needs native work. Upstream: androidx/media#805 — `onTaskRemoved` not called on recents
  dismissal, OEM-conditional.
- Starting point if a frozen-state report ever comes in: `player.currentStatus` is a
  synchronous property read that needs no live subscription.

### A prayer notification is rarely missed (Android)

**Known issue: a prayer notification is rarely missed (Android). Investigated Nov 2026, accepted,
not being chased.** About once a month a single prayer doesn't fire and is absent from Samsung's
notification history; its DAILY trigger is already on tomorrow. From the notify-kit 10.9.0 native source:
- A normal fire posts the notification first and only then advances the trigger, so a normal fire
  can't skip.
- A trigger *can* advance without firing. That happens when a reschedule runs while the alarm is due
  but not yet delivered:
  - our cancel + recreate (the 2-min buffer in `getTriggerTime`)
  - native `rescheduleNotifications` (reboot, exact-alarm permission change) → `setNextTimestamp`
- `alarmManager: true` defaults to `SET_EXACT_AND_ALLOW_WHILE_IDLE`, which Android may defer by
  ~15 min in Doze, so that window exists.

The only fix on the table is `SET_ALARM_CLOCK` for the 5 prayers (never deferred; mirror it in
`src/debug/debugNotifs.ts`). It was rejected because it shows a permanent alarm icon and "next alarm"
on Samsung. Revisit only if misses become frequent.

### Metro's router-store warning (Sentry)

**Known warning: Metro's "invalid package.json … expo-router … router-store … rore.js" (Nov 2026,
accepted, staying on `@sentry/react-native ~8.28.0`).**
- **Cause:** Sentry 8.28 requires `expo-router/build/global-state/router-store`, which expo-router 58
  removed. Metro warns 3× per bundle and falls back; at runtime Sentry's `try/catch` returns `null`.
  It only affects Sentry's expo-router route tagging, which we don't use.
- **Fix exists:** `@sentry/react-native` 8.33.0+ (getsentry/sentry-react-native#6923). Tested with
  8.35.0: no warning, tsc/lint/Jest all pass.
- **Why we didn't take it:** Expo's SDK 58 list still expects `~8.28.0`, so expo-doctor fails for
  any newer Sentry unless we add an `expo.install.exclude`. We chose to keep expo-doctor green.
- **Upgrade when** Expo's list moves to ≥ 8.33.0, or with the next Expo SDK upgrade.
  Re-check with `npx expo install --check`.
- **When upgrading,** also bump the pinned `"@sentry/cli@<version>": true` entry in `allowScripts`
  (`package.json`), or npm blocks the new CLI's install script.
