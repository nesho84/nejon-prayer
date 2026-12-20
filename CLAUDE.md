# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Docs

`docs/` holds the project documents: `roadmap.md` (how we work, next steps, open decisions, and
**Left on purpose**: check it before proposing a change), `architecture.md`, `standards.md`,
`testing.md` and `release.md`. Keep them current in the same change.

## Critical: Design system

For any UI or new-feature work, read `.claude/skills/nejon-design/SKILL.md` first.

## Critical: Expo SDK version

This project is on **Expo SDK 58 / React Native 0.88 / React 19.3**. Expo APIs change between
major versions — consult the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before
writing any Expo/RN code (see `AGENTS.md`). Do not assume APIs from other SDK versions.

## Commands

```bash
npm test                                    # run full Jest suite
npx jest __tests__/utils/datetime-test.ts   # run a single test file
npx jest -t "marks prayer as prayed"        # run tests matching a name
npm run lint                                 # expo lint (eslint-config-expo, flat config)
npx tsc --noEmit                             # typecheck (strict mode is on)

npx expo start                               # Metro for Expo Go (JS-only, no native modules)
npx expo run:android                         # build + install dev-client APK (needed for native modules)
npx expo prebuild --clean                    # regenerate android/ after native config changes
```

Native modules (`react-native-mmkv`, `react-native-notify-kit`, `react-native-nitro-modules`,
sensors) **do not work in Expo Go** — use the dev client.
See `docs/release.md` for the full build/EAS/OTA/Sentry workflow.

### Quran audio (expo-audio)

The Quran player uses `expo-audio` via a module-level singleton wrapped in
`src/services/quranAudioService.ts` — the only file that may import expo-audio playback APIs
(components/hooks go through the service; `useAudioPlayerStatus` in `quran-tab.tsx` is the one
exception, fed by `getQuranPlayer()`). Lock-screen/notification controls are handled natively
(no JS playback service); the media notification offers play/pause only — no Stop button.
Background playback needs the `expo-audio` config plugin with `enableBackgroundPlayback: true`
in `app.json` and `setActiveForLockScreen` (called in `playSurah`), otherwise Android kills
audio after ~3 min in background.

- `isSwitching` in `quranAudioStore` is released by the **status listener** in `useQuranSync`
  (first *loaded* playing / error / finish tick), not by the tab handlers — releasing it earlier
  flickers the row's progress bar while stale duration ticks arrive. The `isLoaded` half matters:
  during a switch ExoPlayer reports `playing: true` for the OLD surah for the whole download
  (`playing` is the *intended* state while `STATE_BUFFERING`), so a bare `status.playing` check
  releases the lock and kills the spinner. Only visible on slow connections.
- **Known regression vs RNTP — investigated Aug 2026, accepted, not being chased.** Swiping the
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

## Path aliases

- `@/*` → `src/*`
- `@/assets/*` → `assets/*`

## Architecture

Detailed architecture (stores table, sync-hook responsibilities, external APIs, prayer-method
selection, notification types) lives in `docs/architecture.md` — read it before
making cross-cutting changes. Key points to internalize:

- **Routing** is Expo Router (file-based). `src/app/_layout.tsx` gates the app behind
  `onboardingStore.onboardingComplete` using `<Stack.Protected>`. Route groups: `(tabs)`,
  `(sheets)` (transparent bottom sheets), `(onboarding)`, plus `extras/` and `quran/`.

Expo Router, one file per screen. `src/app/_layout.tsx` guards the app with `<Stack.Protected>`: until `onboardingStore.onboardingComplete` is true only `(onboarding)` is reachable. `redirectTo="(onboarding)"` sends a fresh install there; it is the group's name, because the link form (`"/onboarding"`) is deprecated. Route groups: `(tabs)`, `(sheets)` (transparent bottom sheets), `(onboarding)`, plus `extras/` and `quran/`.

- **Sync hooks** (`src/hooks/use*Sync.ts`) are all invoked once in `RootLayout`, return nothing,
  and own the app-wide side effects (reschedule notifications, reload prayer times, load Quran JSON,
  track theme/permissions, the startup auto modals). Put cross-cutting reactive effects here, not in
  screens. Hooks used inside a screen that **return data** (e.g. `useNextPrayer`) use a plain
  `useX` name and a named export, like every other hook.

- **Service layer** (`src/services/`) wraps external APIs and device/native modules
  (prayers/aladhan, quran/alquran.cloud, location, notifications, sound, holidays). Stores call
  services; components call stores.

- **Supporter / Play Billing (Android only):** the entitlement lives in `supporterStore`; Play is
  the source of truth and a failed Play query must never revoke it. `src/services/billingService.ts`
  is the only file that may import `expo-iap` (generic, no product ids); the permanent Play Console
  product ids live in `src/constants/supporter.ts`. See `docs/architecture.md` "Supporter (Google Play Billing)".

- **`index.ts`** registers the background handler that runs when the app is killed:
  `notifee.onBackgroundEvent` (notification delivery → `syncNotificationsInBackground`,
  "done" action → mark prayer prayed). It calls `useStore.getState()` directly (not hooks)
  to **avoid the store ↔ service circular dependency** — preserve that pattern when adding
  background logic.

`src/debug/debugStore.ts` holds the debug switches; three of them and the sections left open are saved.

- **`src/debug/debugNotifs.ts`** duplicates the notification payload shapes built in
  `src/services/notificationsService.ts` (used by the debug panel to fire test notifications).
  It is **not** imported by or derived from that file — the two are hand-kept in sync. Any change
  to a notification's `data`/`android`/`ios` payload (channels, categories, actions, fields) must
  be mirrored in both files, or the debug tool will silently test a stale shape.

- **Known issue: a prayer notification is rarely missed (Android). Investigated Nov 2026, accepted,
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

All `use…Sync` hooks run once in `RootLayout`, return nothing, and own the app-wide side effects. Put cross-cutting reactive effects here, not in screens.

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

Hooks that return data (`useNextPrayer`, `useAppNotice`) are plain `useX` hooks with a named export, used inside a screen.

### Services and outside APIs

`src/services/` is the only place that talks to outside APIs and phone features. Stores call services; screens call stores (one-off actions may call a service directly).

| API | For | How often |
| --- | --- | --- |
| `api.aladhan.com/v1/calendar/{year}` | prayer times by position | once a year, and on a new place or country |
| `api.aladhan.com/v1/islamicHolidaysByHijriYear/{year}` (+ `gToH`) | holiday dates | once a year |
| `api.alquran.cloud/v1/surah/{id}/{edition}` | a surah's translation | per surah, when opened |

Every download has a time limit (`AbortController`). A failed download never overwrites good saved data.

The address lookup asks Google once for both the address and the country, with a 10 s limit: on Android 13+ expo-location 58 never answers when the lookup fails (fixed in 59, expo/expo#50657). Measured on a Pixel 7a, a working lookup answers in 0.1–0.4 s. One that runs out counts as offline, and `refreshAddress` repairs it on the next online load, on every return to the app and on Retry in Home's "location name couldn't be found" notice.

#### Prayer times

- **The method follows the country.** The ISO code from the reverse-geocoded position is mapped in `COUNTRY_METHOD_MAP` (`src/constants/countries.ts`) to the nearest local authority: Diyanet (13) for Turkey and the Balkans, Egyptian (5) for Egypt, ISNA (2) for the US and Canada. Countries not in the map get MWL (3).
- **The latitude adjustment** "One-Seventh of the Night" is always on, so Fajr and Isha stay sensible in summer at high latitudes.
- **The saved year remembers its country and place** (`fetchedCountry`, `fetchedLocation`):
  - A position found offline gets its country looked up before the download.
  - A year saved for another country is downloaded again.
  - When the lookup has no country, the phone's time zone gives it (`COUNTRY_TIME_ZONES`, works offline), then `fetchedCountry`. Kosovo has no zone of its own and counts as Serbia: both use 13.
  - A year saved for another place (the download failed during Update Location) is downloaded again once online. Without internet Settings refuses the update and keeps the old place. Until then Home shows the outdated warning.
- **A download is dropped when the location changed while it ran**, so an older answer can't overwrite a newer place.

#### Notifications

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
  - Otherwise it plans every notification again. The same id replaces the old one, and what is no longer planned is cancelled at the end (snoozed reminders stay). Never cancel everything first: Android can kill the app halfway, and then no alarm is left.
  - The hash is dropped before planning, so a run that stopped halfway is never skipped.
  - On Android 14 and older it replans once per app start, because a force-stop deletes alarms there.
- **Delivery with the app in the background or closed:** `index.ts` registers `notifee.onBackgroundEvent`.
  - On delivery it calls `syncNotificationsInBackground`.
  - On "Prayed" it marks the prayer.
  - It uses `getState()` instead of hooks to avoid a store ↔ service import cycle. Keep that pattern for new background logic.
  - It logs with `console.error` only, never Sentry.
- **The azan** plays through `react-native-sound` from `handleNotificationEvent`. It pauses the Quran player first when the sound is on.
- **Channels:** one per vibration pattern (`nejonprayer-vib-*`).
- **Hand-kept copy:** `src/debug/debugNotifs.ts` copies the notification payloads to fire test notifications. It is not imported from `notificationsService.ts`: a change to a payload's `data`/`android`/`ios` (channels, categories, actions, fields) goes into both files, or the debug tool silently tests a stale shape.
- **A prayer notification is rarely missed (Android):** accepted, not being chased. The findings and the one fix on the table are in `docs/roadmap.md`, "Known and accepted".

#### Audio

- `react-native-sound` plays the azan.
- `expo-audio` plays the Quran: see "Quran audio (expo-audio)" above.

### i18n

`languageStore` holds the active language; strings live in `src/constants/translations/` per feature and language (en/de/fr/sq/bs/mk/tr/ar). Supported: English, German, French, Albanian, Bosnian, Macedonian, Turkish, Arabic.

### Auto modals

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

### Ads (AdMob)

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

### Supporter (Google Play Billing)

Android only for now. The one-time **Forever supporter** unlock removes ads and shows a badge. **Gifts** can be bought again and unlock nothing. Every feature stays free.

- **Where the unlock lives:** `supporterStore` (`supporter-storage`) is the offline copy, and **Google Play is the source of truth.**
  - `syncPurchases()` asks Play what the account owns.
  - A failed query never removes anything. A successful one without the unlock removes it (a refund).
  - Reinstalls and new phones get the unlock back.
- **`billingService.ts` is the only file that imports `expo-iap`** (generic, no product ids). The product ids live in `constants/supporter.ts` and must match Play Console exactly: `supporter_unlock`, `gift_small`, `gift_medium`, `gift_large` (purchase option `buy`).
- **Syncing:** `useSupporterSync` keeps the purchase listener alive, because a pending payment can clear anywhere in the app.
  - Pending payments unlock nothing.
  - The unlock is acknowledged and gifts are consumed. Play refunds anything left unfinished after 3 days, so every sync retries.
- **Ads:** `useAdsSync` waits for the first Play check, so supporters never see the consent form.
- **Prices** come from Play at runtime, already in the user's currency. The saved copy is shown only as "last known"; buying needs a fresh fetch.
- **Entry points:** the More-tab card, `SupporterBanner` (it takes the ad's place each time the ad is closed), and the feedback thank-you button.
- **Testing:** the debug bottom sheet's "Supporter (Play Billing)" shows every state with fake values. Test purchases need a License testing account.

### Debug tools

The debug panel opens from the right-edge tab once debug mode is on (5 taps on the version in About). It is reachable in release builds on purpose. Its files live in `src/debug/` and have no tests.

## Refactoring checklist

Before calling a rename/removal done, `grep` the **whole repo** for every removed/renamed
symbol, string, or id (not just the file you were editing) — this codebase has more than one
place that duplicates a payload/shape by hand (see `debugNotifs.ts` above), and a
same-directory or even same-file check will miss those siblings.

## Testing

`__tests__/` mirrors `src/` (`jest-expo` preset, `@testing-library/react-native`). Add a test only when it's needed:
for logic the phone or the debug tools can't show (rules, dates and the clock, timing and fast taps, saved data,
money, iOS), and for every bug fix. No tests for layout, texts, icons or a screen opening. A test file sits at the
parallel `__tests__/` path; see `docs/testing.md`. `jest` runs in `silent` mode (configured in
`package.json`). Keep `react-test-renderer` pinned to the exact `react` version.

## Error tracking

Sentry runs in its minimal form: only `Sentry.init` in `src/app/_layout.tsx` (`enabled: !__DEV__`,
so it's off in dev). No config plugin, Metro wrapper, `Sentry.wrap` or auth token — builds need
nothing from Sentry, and stack traces stay minified (messages stay readable). Report only
unexpected errors: location off, offline/timeouts and HTTP 5xx are skipped. Match expo error
**messages**, not only `code` — release builds minify the class names expo derives codes from
(see `EXPECTED_LOCATION_ERROR` in `locationService.ts`). The background handlers in `index.ts`
deliberately use **no** Sentry: an `await Sentry.flush()` there delayed notification actions,
and killed-app captures were noise. They log with `console.error` only — keep it that way for
new background error paths. Sentry calls in stores/services (e.g.
`syncNotificationsInBackground`) only reach Sentry when the app process has evaluated
`_layout.tsx` (i.e. backgrounded, not killed); in the headless killed-app path they no-op.

**Known warning: Metro's "invalid package.json … expo-router … router-store … rore.js"**: accepted,
staying on `@sentry/react-native ~8.28.0`. The cause and when to upgrade are in `docs/roadmap.md`,
"Known and accepted".

## How we work

**Steps**

- Explain first: what changes, what else it touches, how it's tested. Change code only after "go ahead". Ask in chat.
- One change at a time: change, test on the phone, wait for an OK, then the next one. This holds even when several changes are approved together.
- A question ("why is X like this?") is not a request to change X. If the code is right, explain it and leave it.
- Handle side findings right away, in the same round. Don't drip-feed them: find the root cause, check the whole feature, then write one summary.

**Git**

- Claude commits only when asked. During the audit, each finished fix was committed and pushed to `refactor/audit-fixes`. "Commit and push so I can review" means a new feature branch.
- Commit messages are short: `type(scope): text`. The scope names the exact module (`prayer-progress`, not `prayers`). No attribution lines.
- Releases: a patch bump that rolls over after 9 (2.3.9 → 2.4.0), with versionCode and buildNumber +1. Make one "New Version X (code)" commit that includes package-lock's own version fields, and an annotated tag X. See [docs/release.md](docs/release.md).
- Use EAS only for production builds; test builds run locally (`npx expo run:android`). The developer runs long builds (prebuild, gradle, release) in their own terminal.
- OTA updates go only to a runtime version that is already live on Play. A git tag doesn't mean it's released.

**Checking**

- Before calling a change done, grep the whole repo for every renamed or removed name. Some shapes are copied by hand (see Architecture above).
- One bug found means checking every similar place for it, including fast and double taps.
- Test on the phone the way people use the app: offline, location off, force-stop, fresh setup, rotation, typing letter by letter, another keyboard. See [docs/testing.md](docs/testing.md).
- Report a known weakness first, as a flaw, never as "passed" or "harmless".
- Check the official docs and upstream issues before proposing a fix. A name found in `node_modules` proves it exists, not that it's the right fix.
- Check iOS behaviour in the code too, even without an iOS build.
- Before calling work done: `npx tsc --noEmit` and `npm run lint` are clean; for a behaviour change `npm test` passes, with a test for the new behaviour; all 8 languages have the text.
- UI checks before done: light and dark, the other surface colours, a long language such as German or Macedonian, and landscape.
- Notifications: test on a phone with the app open, in the background, and closed.

**Structure**

| Folder | Holds | Rule |
| --- | --- | --- |
| `src/app` | screens and navigation | Data kept in state comes through a store. One-off actions and pure helpers may come straight from a service |
| `src/components` | shared interface parts | Make one when two screens need it, or when a screen gets too long to read |
| `src/store` | app state (Zustand) | One store per topic. Stores call services |
| `src/hooks` | `use…Sync`: app-wide effects | Started once in the root layout, return nothing. Hooks that return data are named `useX` |
| `src/services` | outside APIs and phone features | The only place that talks to them. No store imports (exception: `resetAppService`) |
| `src/utils` | small shared helpers | No stores, no services |
| `src/constants` | colours, styles, links, translations | No logic |
| `src/types` | shared types | Named `topic.types.ts` |
| `src/debug` | debug tools | Ships in release on purpose. Short names, no tests |

- Components `PascalCase.tsx`; hooks `useX.ts`; app-wide hooks `useXSync.ts`.
- Stores `xStore.ts` exporting `useXStore`; services `xService.ts`; translations `x.tr.ts`.
- Tests mirror the path and end in `-test.ts` or `-test.tsx`.

**Code**

- Follow the pattern the repo already uses. Smallest diff in one place; no new helper file for a small fix.
- Types go below the imports. Keep comments short; they explain why. Use bracketed `if`s, no chained ternaries, no throwaway locals.
- The older one-line guards (`if (!x) return;`) stay as they are; don't rewrite them only to add braces.
- File order: imports, types, component, `StyleSheet.create` at the bottom. Inside a component: stores, local state, refs, effects and handlers, early returns, render.
- Read stores one value at a time: `useThemeStore((state) => state.theme)`.
- `PrayersList` stays its own memoised component, because Home redraws every second.
- Keep try/catch with a `console.error` in handlers. Don't add guards for cases that can't happen today.
- Buttons: one that waits for a request stays locked until it's done; a once-only action locks after the first tap; data already on the phone needs no lock.
- Debug-only files live in `src/debug/`, with short names and no tests. The debug panel ships in release (5 taps on the About version), so never hide it behind `__DEV__`.
- Prayer and Tasker share some features (ads, the debug tab, the auto modals). Port a feature by adding the missing parts to the other app; never delete from either without asking. Comments never name the other repo.
- Saved stores use `persist` with `mmkvStorage`, and `partialize` to choose what is saved. A breaking change to a saved shape gets a new storage name (`-v2`, `-v3`, …).
- Save what data was made from next to the data (year, country, place, edition) and check it before reusing the data, as `prayersStore` does with `fetchedYear`, `fetchedCountry` and `fetchedLocation`.
- Network: every download has a time limit through `AbortController`, and a failed download never overwrites good saved data. Offline: say so clearly and offer Retry; reload by itself when the internet returns. No artificial waiting. If a newer request can start before an older one ends, the older answer is ignored (see `fetchAyahs` in `quranStore` and the location check in `loadPrayerTimes`).
- Errors: show an alert only for a failure that can really happen. Use `AppLoading`, `AppError` and `AppNotice` for loading, errors and warnings. Every error the user can fix needs a way out (Retry, Back, Settings); without `onPress` `AppError` shows no button (no compass sensor).
- One problem at a time: `useAppNotice` picks the most important app-wide problem (no times, moved, outdated, address missing, older than a month), and Home and Settings show only that one (the prayer times bottom sheet shows it when its times are outdated). A new app-wide problem gets its place in that order, never its own check in a screen. A problem of one screen (a surah's translation, holiday dates, a day without times) stays in that screen. In Settings a failed result after a tap replaces the notice while it shows; a green one doesn't.
- Screen titles come from the native header, not from a heading in the page.
- Links and API addresses live in `constants/links.ts`.
- On Android, notification text longer than one line needs `BIGTEXT`.
- Add a package only when Expo, React Native or the project can't do the job. Install with `npx expo install`, then check which phone permissions it brings. Native changes need a new build.
- Long lists use `FlashList`. Screens with sensors or timers stop them when not in focus. Add `memo`, `useMemo` or `useCallback` for a measured or obvious reason, not by habit.

**Words and design**

- Say px, not dp, and "modal", not popup. The Expo Router routes in `(sheets)` are "bottom sheets".
- All visible text goes in `src/constants/translations`, in all 8 languages at once. The fallback is English. Dates use `tr.labels.localeDate`. Some words stay English on purpose (see `docs/roadmap.md`, "Known and accepted").
- Albanian is the reference language: native and short, informal "ti", "lokacion". Software loanwords ("Update") are fine.
- Reuse texts only from `global.tr.ts`, and only when the meaning is the same.
- The developer reviews en, de, sq, bs and mk; tr and ar can't be reviewed.
- Arabic script appears only in the Quran module. No praying-hands icon.
- Read `.claude/skills/nejon-design/SKILL.md` before UI work. The developer's mockups are the spec.
- Buttons inside cards use translucent tints. A style asked for one view must not leak into the others.
- Every icon-only button has an `accessibilityLabel` in the current language (the `a11y*` texts in `global.tr.ts`) and `accessibilityRole="button"`. A toggle uses `accessibilityState`.
