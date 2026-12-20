# Roadmap

What comes later: bugs to investigate, known issues, work that starts only when named, and future features. The working rules are in CLAUDE.md ("How we work"); what stays as it is by decision is in "Known and accepted" at the end of this file.

## Bugs to investigate

Reported by the developer. Before chasing them, read "A prayer notification is rarely missed (Android)" under "Known issues" below and the 2-minute buffer under "Later": a replan less than 2 minutes before a prayer moves it to tomorrow.

- **Missed Fajr after a change around midnight:** the location was updated or changed after midnight, or notifications were turned on at midnight after being off for 3 days, and that night's Fajr didn't fire.
- **Missed Dhuhr, 13 December 2026:** Fajr fired, Dhuhr didn't. The language was changed to Macedonian before Dhuhr (a language change replans every notification).
- **Missed Dhuhr, 19 October 2026:** Fajr fired, Dhuhr didn't; Dhuhr was scheduled for 20 October instead. Dhuhr was 12:44 on both 19 and 20 October, while every other prayer differed by 1–2 minutes between the two days.

Reproduced on 15 December 2026 with a release build (phone on Android 16, emulator on Android 13). Both causes leave what the reports describe: the prayer is planned for tomorrow and nothing is in the history.

- **Cause: a replan in the last 2 minutes before a prayer.** The 2-minute buffer moves a prayer that hasn't fired yet to tomorrow. Reproduced four ways: a language change 80 s before Asr, a location update 95 s before Isha, a cold start on Android 13 90 s before Asr, and a killed-app delivery on Android 13 90 s before Dhuhr. Idea: move a prayer to tomorrow only if its notification already came today.
- **Cause, fixed on 20 December 2026: a replan that stops halfway.** The replan deleted every alarm first and then planned again; if Android closed the app in between, the next prayers had no alarm, and opening the app later put the passed prayer on tomorrow. Reproduced with release builds by killing the app during the replan at Fajr: 3 of 16 alarms were left, and after opening the app the plan looked exactly like on 19 October. Now the new notifications replace the old ones and only what is no longer planned is cancelled at the end: all 16 stay, and the next notification finishes the replan. Not proven: that Android really closed the app on 19 October. 13 December and the missed Fajr fit less well.
- **Cause: the phone restarts at night and stays locked.** After a restart the app has no alarms until the first unlock (Android sends BOOT_COMPLETED only then, with a PIN). notify-kit then re-arms everything and moves every passed prayer to tomorrow. Fits a Samsung auto restart before Fajr. A fix needs work in the library.
- **Android 14 and older replan on every app start and every killed-app delivery,** even when nothing changed (since cf75ccc). That makes the 2-minute cause much more likely on those phones.
- **Two notifications in the same minute:** the second sound cuts off the first (the Fajr adhan stopped and the Imsak alarm played).
- **Old notifications stay in the tray:** yesterday's were still there after the next day's Fajr.
- **Force stop deletes all alarms** until the app is opened. An Android rule (Samsung's "deep sleeping apps" does the same); the app can't change it.
- **Ruled out:** identical times over several days, the daily repeat, Doze, night replans hours before Fajr, notifications turned back on at night, and app updates.

## Known issues

Real flaws, not fixed yet.

- **Fajr can fire at yesterday's time** (found 20 December 2026).
  - Cause: if the app already replanned between midnight and Fajr (for example because it was opened), nothing replans when Fajr fires, so the daily repeat keeps today's time for tomorrow's Fajr. With Fajr turned off it can hit the next prayer instead.
  - Effect: off by 0–3 minutes; about an hour if the clocks change that night (too early in March, too late in October). The next replan corrects it, also when the app is opened again before Fajr.
  - Idea for a fix: make "the first prayer of the day has passed" part of the schedule hash, so the app replans once after it.
- **A prayer notification is rarely missed (Android):** about once a month a single prayer doesn't fire, is absent from Samsung's notification history, and is already planned for tomorrow. One cause is fixed (20 December 2026, a replan that stops halfway, see "Bugs to investigate"). Still open:
  - The phone restarts at night and stays locked: no alarms until the first unlock. A fix needs work in the library.
  - A replan in the last 2 minutes before a prayer moves it to tomorrow: see the 2-minute buffer under "Later".
  - An alarm that is due but not delivered yet: Android may hold back `SET_EXACT_AND_ALLOW_WHILE_IDLE` (the `alarmManager: true` default) by about 15 minutes in Doze, and a replan or the library's own `rescheduleNotifications` (restart, exact-alarm permission change) in that time moves the prayer to tomorrow. Only `SET_ALARM_CLOCK` avoids it (mirror it in `src/debug/debugNotifs.ts`); rejected because it shows a permanent alarm icon and "next alarm" on Samsung.
  - Not fully explained: the missed Fajr after a change around midnight, and 13 December.
  - Known from the notify-kit 10.9.0 source: a normal fire shows the notification first and only then moves the repeat to the next day, so a normal fire can't skip.

## Later, start only when named

- **The 2-minute buffer in `getTriggerTime`:**
  - It moves any prayer less than 2 minutes away to tomorrow on every replan, so a replan just before a prayer loses that day's notification.
  - Idea: inside the 2 minutes, leave that prayer's trigger untouched (not cancelled, not recreated). Already fired: its repeat is tomorrow, no duplicate. Not fired yet: it still fires today.
  - Designed 14 Dec 2026: nothing waiting for it (fresh install, Android 14 or older after a force-stop) → plan it for today as usual; turned off inside the window → cancel as usual; offset or sound changed inside the window → that one firing keeps the old setting, the next replan applies the new one. Hole found 20 December 2026: after a location change the untouched trigger still has the old place's time. All in `notificationsService.ts` plus tests; same on Android and iOS.
  - The Friday reminder has the same buffer (L34): weekly, so leave it unless asked.
- **Too many notifications on Friday:** check what fires on a Friday and decide what to drop or merge.
- **Prayer times bottom sheet after a failed or missing download (16 December 2026):** the sheet reads the saved year by date and has no warning of its own, unlike Home.
  - After Update Location, if the download fails, it shows the old place's times with no warning (Home shows "The prayer times aren't up to date"). It fixes itself on the next app start, Riprovo or Rifresko.

## Future features

- **Arabic right to left (L17):** with the app in Arabic, every screen stays left to right.
  - Switching to or from Arabic (Settings, onboarding): `I18nManager.forceRTL(...)`, then a restart as Reset does. Android already allows it (`supportsRtl="true"`).
  - Rows and start/end spacing flip by themselves. About 80 fixed left/right styles, and the arrows and chevrons, need checking one by one.
  - Check every screen in Arabic on the phone; the Quran's Arabic text is already right to left. iOS too.

- **H5, monthly history summary:** the prayer history keeps 403 days (`KEEP_DAYS`). The summary has to ship before the first days are deleted, about 13 months after the release with days in a row.
- **iOS:** native notification sounds (`.caf` files, the `@TODO (iOS)` notes in `sounds.ts` and `notificationsService.ts`), Supporter purchases, the App Store id in `links.ts`, and a check that the rounded section cards keep their shadow.
- **Calculation preferences (advanced prayer times):** a Settings row opens a modal where advanced users choose the method, the latitude adjustment and other settings for custom or more accurate times (`@TODO` in `prayersService.ts`). Optional: per-prayer minute adjustments for Imsak, Fajr and Maghrib.
- **Large system text:** many people raise the phone's font size, and some screens then look broken: words split mid-word, text is cut or overlaps, or things run off their card.
  - Seen at font size 1.5–2.0: the Rekat table, the Home countdown card, Settings (rows with a link or switch, the reminder numbers, the "Ngarkuar" date), the About footer links, the footer buttons of every bottom sheet (one shared `bottomSheetButton` style with a fixed height) and the Tesbih instruction pill in portrait.
  - Fix only the screens that look bad. Wrapping onto more lines is fine, and the tab bar's "…" is built in.
  - From a first try (fbf3a54 table, 2881427 Settings, both reverted, kept in history): cap only short labels in fixed slots (`maxFontSizeMultiplier`) and let the rest wrap; no shrink-to-fit, no app-wide cap; check German at 2.0 (long compound words); German keeps "Pflicht".
- **Home screen widget (Expo widgets):** something simple, clean and easy to maintain.
- **Prayer times for another place:** in the prayer times modal, type a location or pick a country and city to see its times. Local state only; it needs its own API call, because the saved yearly times belong to the user's own location.
- **Imsakija (Ramadan timetable):** pick a city, build the Ramadan timetable (every prayer time for each day) from the app's prayer time data, and export it as a branded PDF to share.
- **What's New:** a screen or modal shown once after an app update, without getting in the way of the other auto modals. Start static: versioned notes in a `.tr.ts` file. Works offline, needs no backend, and is updated with each release.
- **Backend content (admin dashboard):** use the existing backend for dynamic What's New content, conditional Home cards and feature visibility, managed from an admin dashboard.

## Known and accepted

Things a review may flag as wrong, unused, repeated or unfinished, but that stay as they are: by decision, because they can't be fixed, or because a fix isn't worth it. A review checks this list first and doesn't propose these again.

### Accepted flaws

Levels, by what the user experiences. **Critical**: wrong prayer times or missed notifications that nobody can notice; never accepted, always fixed. **High**: the core job (times, notifications) goes wrong in a rare case. **Medium**: a feature is slow, limited or needs a manual step in an uncommon case. **Low**: a small limit, a wording, or code only.

| Level | What | Why it stays |
| --- | --- | --- |
| High | After the first location is set offline, or the download fails during Update Location, the background run of a killed app doesn't download the new place's times or look up its name | Can't be fixed without making it worse (15 December 2026): a download there would hold up the adhan, and Android looks up place names only with the app open. Opening the app fixes both. |
| Low | One GPS attempt, no retry in `getUserLocation`'s catch | The retry (ask the permission again, try GPS again) was added on 9 January 2026 (75c596f, Expo SDK 54) because the first try often failed right after "Allow"; L4 removed it. Checked on 13 December 2026: 20 "Allow" rounds on Android 17 (phone) and Android 13 (emulator), in the onboarding and Settings, all found the position on the first try. The only failure found (indoors, mobile data only, location just turned on) failed on the retry too, so the retry would only delay the error from ~35 s to ~70 s. If "fails right after Allow" is ever reported again: retry only after a fast failure. |
| Low | A failed yearly download is not retried when the app comes back to the foreground | Decided 15 December 2026: a retry makes it worse (with a failing server every return shows loading for up to 30 s). The "outdated" strip stays and opens Settings (Refresh); the next start, the internet coming back, a new day and pull-to-refresh retry anyway. |
| Low | Quran audio: swiping the app from recents is inconsistent (the first swipe in a session stops the audio and its notification, a later one leaves both running); stopping from the tray and reopening can show a stale "playing" icon | Investigated August 2026: no data loss, and pressing stop clears the icon. The findings are under "Findings" below. |
| Low | Known holes of L6 and C1 | Accepted, no extra code: L6 can show a second quote when quotes are turned off and on the same day after the quote; C1 can't read a reminder that is pending during an Android upgrade. |
| Low | Festat Islame always opens on the current year, so in December the list is all past dates (L11) | Decided 14 December 2026. Opening on the next holiday's year was built and undone: too complicated for what it gives. |
| Low | On 1 January the prayer times bottom sheet can't go back to 31 December (L43) | Decided 14 December 2026. Only the bottom sheet is limited: Home marks only today, and a notification's "Done" after midnight still marks 31 December. Opening 31 December would need last year's times, which the new year's download replaces. |
| Low | English words in the app: Light/Dark/System, off/short/min, "Ayah" when sharing, the About links, the time-zone name | Decided 13 December 2026: only the onboarding was translated (M8). The Qibla accuracy was translated later (c1, 14 December 2026). |
| Low | Supporter screen: when the internet returns, "Try again" turns into the buy button in the same spot, so a tap at that moment opens Google Play's window | Decided 19 December 2026. Only the window opens: nobody pays without confirming in Google Play. Locking the buy button for a second is more code than the rare case is worth. |
| Low | Large system text cuts the bottom sheet footer on small screens | Dropped: large text cuts things in the whole app, not only there. |
| Low | Metro's Sentry "router-store … rore.js" warning | Accepted, staying on `@sentry/react-native ~8.28.0`. The cause and when to upgrade are under "Findings" below. |

### Not an issue

Intended, by design, or removed from the audit by the developer. No level.

| What | Why it stays |
| --- | --- |
| Albanian has fewer texts in Namazet tjera (L12: 60, other languages 91) | The missing ones are optional fields that stay hidden when empty. Decided 13 and 14 December 2026. |
| The 3-line cap on the tappable `AppNotice` | The strip above the prayers must not grow. Long texts are shortened instead; never raise `numberOfLines`. |
| An azan volume of 10% for new users | Intended. |
| "sq." and "ar." before translator and reciter names | Intended. |
| Content scrolling behind the transparent status bar | Normal edge-to-edge behaviour on Android and iOS. |
| The grey Android button bar (app Light, phone dark, after Back and reopen) | Removed from the audit by the developer. |
| The prayer notification bottom sheet's 28 px left-aligned title | Removed from the audit by the developer. |
| `ModalSheet`'s `closeIcon`, which no caller turns on | Removed from the audit by the developer. |
| A debug toggle that fakes travel (L32) | Dropped: the debug strip toggle and the tests already cover it. |
| Every try/catch with `console.error` in the Settings and onboarding handlers | Decided with d1: they read better, even where nothing can throw today. |
| The 29- or 30-day length of Ramadan can't be set in the date settings | Not an issue. |
| Night holidays (Miraxh, Berat, Kadr) as the API gives them; no "Start of the Three Holy Months" | Decided 11 December 2026. Only Regaib is calculated. |
| Quote hours are random | By design. |
| Bottom sheet header and footer styles copied in each bottom sheet (d5) | Removed from the audit by the developer. |
| Theme colours no screen uses yet (`card3`, `borderCard2`, `borderCard3`, `divider3`, `iconActive`, `iconInactive`, `tab`, `tabDivider`, `tabActiveIndicator`, `highlight`, `sage`, `shadow`) | By design (d3, removed from the audit 14 December 2026). |
| Supporter: a failed Play query never revokes the entitlement | Play is the source of truth; an error is not an answer. |
| The debug panel and its ads toggle are reachable in release | Intended (5 taps on the About version). |

### Findings

Investigated and accepted. Each one says when to look at it again.

#### Quran audio: swiping the app from recents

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

#### Metro's router-store warning (Sentry)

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
