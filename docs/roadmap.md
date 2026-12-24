# Roadmap

Three lists. **Issues**: real flaws, not fixed yet. **Ideas**: start only when named. **Known and accepted**: what stays as it is and why; check it before proposing a change. The working rules are in CLAUDE.md ("How we work").

An entry moves when its state changes: a fixed issue or a finished idea is removed (git keeps the history); an issue we decide to keep moves to Known and accepted with its reason and date.

## Issues

Real flaws, not fixed yet. Wrong prayer times or missed notifications that nobody can notice are never accepted, always fixed.

- **The first notification after midnight can ring at yesterday's time** (found 20 December 2026, widened 23 December 2026, confirmed on the test phone 24 December 2026).
  - How it works today: prayers and events repeat daily, which keeps them ringing even when the app never runs. After a delivery, notify-kit plans the same clock time for the next day. The new day's times come only from a replan, and the app replans once a day, at its first run after midnight:
    - the app is opened;
    - the app is still in memory in the background and the internet comes back (Home reloads the times);
    - the first notification of the day rings (the background sync, also with the app closed).
  - Cause: a replan happens only when `syncNotifications`' hash changes: today's times and the settings, not which prayers have rung. So after a prayer has rung, its alarm for tomorrow keeps today's time, and opening the app later that day changes nothing. In the evening the debug JSON shows tomorrow's alarms with today's times (`repeatScheduled` a day after `appScheduled`).
  - What happens: if nothing runs the app between midnight and the first notification, that first one (a prayer or an event, whichever is first and enabled) rings at yesterday's time. Its own delivery then replans everything with the new day's times. On a normal night it is off by 0–3 minutes. On the night the clocks change it is off by about an hour (too early in March, too late in October): the repeat keeps the clock time (`Calendar.add(DAY_OF_MONTH)` in notify-kit), while the prayer times move by an hour.
  - Fix idea: add a replan after the day's last notification (the last enabled prayer or event: Isha, Maghrib when Isha is off, Fajr when only Fajr is on). From then on the plan counts as tomorrow: the hash holds the plan day and its times (not today's), the background sync counts once per plan day, and a delivery while the app is open starts the check too. Tomorrow's alarms then carry tomorrow's times before midnight, so the first notification is right, the clock-change night included. After midnight the three runs find the same hash and skip; they replan only if the evening replan didn't happen (the safety). Still one replan a day, moved to the evening. Not wanted: a replan after every delivery or app start.
  - Why: the first notification of the day is the one that corrects all the others, so it is the one that must not be wrong. The fix plans it the evening before.
- **A prayer notification is rarely missed (Android).** The main cause we found is fixed (20 December 2026): a replan deleted every alarm first, and when Android closed the app halfway, the next prayers had none. The earlier misses (19 October, 13 December, Fajr after a change around midnight) all came after a replan and probably had the same cause. Look again only if it happens with the new version.
  - Still possible: a replan in the last 2 minutes before a prayer (see "The 2-minute rule" in Ideas). The same holds for the Friday reminder: a replan then moves it to next week, and that Friday doesn't ring. It needs Friday's first replan to land in those 2 minutes (a 12:00 quote when the reminder is at 12:00–12:02, opening the app, a setting change), so with an earlier notification on that Friday it can't happen.
  - Ruled out by tests: the same prayer time on several days, the daily repeat, Doze, replans hours before Fajr, notifications turned back on at night, app updates.
- **Old notification channels stay on long-running installs** (found 23 December 2026). `nejonprayer-vib-short` and `nejonprayer-vib-medium` (replaced by the `-v2` channels with the new short vibration) and `default_channel_id` "Now playing" (no current package creates it; most likely react-native-track-player, replaced by expo-audio) are never deleted. Nothing uses them, but Android's notification settings for the app list "SHORT" and "MEDIUM" twice. New installs don't have them.
  - Fix idea: delete those three ids once in `createNotificationsChannels`, after checking that nothing else (expo-audio) uses "Now playing".
- **The address lookup can hang on Android 13+** (found 15 December 2026).
  - What happens: when Google's address lookup fails, expo-location 58 never answers, so the place name and the country would never arrive.
  - Cause: a bug in expo-location 58, fixed in Expo SDK 59 (expo/expo#50657).
  - Workaround: a 10 s limit on the lookup (`GEOCODE_TIMEOUT_MS` in `locationService.ts`). A lookup that runs out counts as offline, and `refreshAddress` repairs it on the next online load, on every return to the app and on Retry in Home's "location name couldn't be found" notice.
  - Fix: comes with the SDK 59 upgrade. Then check on the phone that a failing lookup answers. Keep the limit, because every request has a time limit, and update the comment in `locationService.ts` and the text in CLAUDE.md.

## Ideas

Start only when named. Ordered by area: notifications, prayer times, Settings and onboarding, prayer tracking, app-wide, iOS.

- **The 2-minute rule (`getTriggerTime`):** if the notifications are replanned less than 2 minutes before a prayer, that prayer moves to tomorrow and today's notification is lost. Idea: leave that prayer's notification untouched during those 2 minutes.
- **Too many notifications on Friday:** check what fires on a Friday and decide what to drop or merge.
- **Prayer notification without "Anulo":** only "✓ Falur" and "Më kujto më vonë", as Google Calendar does for tasks; swiping the notification away (`ongoing: false`) takes the place of "Anulo" and also stops the azan. Downside: "Clear all" then removes it too, and on the lock screen it can't be swiped, so marking or snoozing is the only way to stop the azan there. Notifications planned before the update keep the button for about a day, so the `dismiss` handler stays one release.
- **Isha at 16°:** in Bosnia, Serbia, Croatia, Slovenia, Switzerland, Austria, Germany and Norway the app's Isha is 4–11 minutes later than Diyanet's own tables, all year. Isha starts when the sun is a set angle below the horizon, and a bigger angle means a later Isha. Aladhan's Diyanet method (13) uses 17° everywhere; Diyanet's tables use 16° in those countries and 17° in North Macedonia, Kosovo and Turkey, where the app already matches. Later is the safe side: the app's Isha is never too early. Idea: ask Aladhan for 16° in those countries (it has custom angles; check its docs first).
- **Summer Fajr and Isha between 45° and 48°:** Zagreb, Ljubljana and Zürich stay 15–30 minutes off Diyanet's own tables in summer (Fajr earlier, Isha later), and from Vienna northwards (One-Seventh) 15–40 minutes the other way. Diyanet estimates there from 45° (about a fifth of the night); Aladhan has no such rule. Matching it means calculating the times on the phone: reproduce every method, a rule per authority, Isha after midnight and nights that never get dark. Calculation preferences (below) may be the simpler answer.
- **Calculation preferences (advanced prayer times):** a Settings row opens a modal where advanced users choose the method, the latitude adjustment and other settings for custom or more accurate times (`@TODO` in `prayersService.ts`). Optional: per-prayer minute adjustments for Imsak, Fajr and Maghrib.
- **Prayer times for another place:** in the prayer times modal, type a location or pick a country and city to see its times. Local state only; it needs its own API call, because the saved yearly times belong to the user's own location.
- **Imsakija (Ramadan timetable):** pick a city, build the Ramadan timetable (every prayer time for each day) from the app's prayer time data, and export it as a branded PDF to share.
- **Location and prayer times as one Settings section:** today a problem shows in only one of the two cards: "No times" (also the debug "No Times: Location Failed"), "Outdated" and "Older than a month" in Prayer times, "You moved" and "Place name missing" in Location, while the other card looks fine. Idea: one card like Notifications (button and address, a divider, the prayer times row), with every notice at the bottom of it; the badges stay under what was tapped. Needs a new title in 8 languages (draft: "Lokacioni dhe oraret").
- **Tell users why the app needs internet:** onboarding and Settings ask for location access but never say that the first setup also needs internet. Users should know the app works offline once it has a location and has downloaded the year's prayer times (again only once a year or for a new place). Idea: a short info line in onboarding's location step, and an internet line or section in Settings.
- **Monthly history summary:** prayed marks older than 403 days (about 13 months) are deleted. Keep a small summary per month, so older months can still be seen. Needed within about a year of the next release, before the first month gets deleted.
- **Arabic right to left:** with the app in Arabic, every screen stays left to right.
  - Switching to or from Arabic (Settings, onboarding): `I18nManager.forceRTL(...)`, then a restart as Reset does. Android already allows it (`supportsRtl="true"`).
  - Rows and start/end spacing flip by themselves. About 80 fixed left/right styles, and the arrows and chevrons, need checking one by one.
  - Check every screen in Arabic on the phone; the Quran's Arabic text is already right to left. iOS too.
- **Large system text:** at font size 1.5–2.0 some texts are cut or overlap (Rekat table, Home countdown, Settings, About links, bottom sheet buttons, Tesbih). Fix only the screens that look bad. Two earlier fixes (Rekat table, Settings) were reverted.
- **What's New:** a screen or modal shown once after an app update, without getting in the way of the other auto modals. Start static: versioned notes in a `.tr.ts` file. Works offline, needs no backend, and is updated with each release.
- **Backend content (admin dashboard):** use the existing backend for dynamic What's New content, conditional Home cards and feature visibility, managed from an admin dashboard.
- **Home screen widget (Expo widgets):** something simple, clean and easy to maintain.
- **iOS:** native notification sounds (`.caf` files, the `@TODO (iOS)` notes in `sounds.ts` and `notificationsService.ts`), Supporter purchases, the App Store id in `links.ts`, and a check that the rounded section cards keep their shadow.
  - Repeats can run out (found in notify-kit's code on 24 December 2026, not tested): on iOS a repeating notification is a series of one-time notifications, at most 60 waiting for the app (iOS allows 64). With the defaults (five prayers and Friday, plus about 11 quotes and holidays) that is about 8 days ahead. notify-kit adds more only when the app becomes active, or a notification is tapped or rings while the app is open; a delivery in the background doesn't wake the app on iOS. So a user who doesn't open the app or tap a notification for about 8 days stops getting prayer notifications until they do. Android has no such limit.

## Known and accepted

Things a review may flag as wrong, unused, repeated or unfinished, but that stay as they are: by decision, because they can't be fixed, or because a fix isn't worth it. A review checks this list first and doesn't propose these again. Ordered by area: notifications, prayer times, location, holidays, Quran, texts, Supporter, design, code, debug, build tools.

- **Turning quotes or the notification permission off and on again can show a second quote that day.** Accepted, no extra code.
- **Quote hours are random.** By design.
- **An azan volume of 10% for new users.** Intended.
- **A failed yearly download is not retried when the app comes back to the foreground.** Decided 15 December 2026: a retry makes it worse (with a failing server every return shows loading for up to 30 s). The "outdated" strip stays and opens Settings (Refresh); the next start, the internet coming back, a new day and pull-to-refresh retry anyway.
- **On 1 January the prayer times bottom sheet can't go back to 31 December.** Decided 14 December 2026. Only the bottom sheet is limited: Home marks only today, and a notification's "Done" after midnight still marks 31 December. Opening 31 December would need last year's times, which the new year's download replaces.
- **One GPS attempt, no retry in `getUserLocation`'s catch.** The retry (ask the permission again, try GPS again) was added on 9 January 2026 (Expo SDK 54) because the first try often failed right after "Allow"; it was removed in December 2026. Checked on 13 December 2026: 20 "Allow" rounds on Android 17 (phone) and Android 13 (emulator), in the onboarding and Settings, all found the position on the first try. The only failure found (indoors, mobile data only, location just turned on) failed on the retry too, so the retry would only delay the error from ~35 s to ~70 s. If "fails right after Allow" is ever reported again: retry only after a fast failure.
- **Festat Islame always opens on the current year, so in December the list is all past dates.** Decided 14 December 2026. Opening on the next holiday's year was built and undone: too complicated for what it gives.
- **Night holidays (Miraxh, Berat, Kadr) as the API gives them; no "Start of the Three Holy Months".** Decided 11 December 2026. Only Regaib is calculated.
- **The 29- or 30-day length of Ramadan can't be set in the date settings.** Not an issue.
- **Quran audio: swiping the app from recents is inconsistent** (the first swipe in a session stops the audio and its notification, a later one leaves both running); **stopping from the tray and reopening can show a stale "playing" icon.** Investigated August 2026: no data loss, and pressing stop clears the icon. Known regression vs RNTP, accepted, not being chased.
  - **The JS runtime is not dead** — the media foreground service keeps the process alive, so `quranAudioStore` (not persisted) is never reset and freezes at the last tick received. Do not assume a dead process here; a JS-side *recovery* is possible.
  - expo-audio 57.0.4 / expo 57.0.15 — the fix for expo#46137 shipped as expo#46147 in 56.0.10 and is already in our copy. **Upgrading is not the answer.**
  - `AudioControlsService.setPlayerOptions` branches on player identity: the first activation calls `startForeground()`, later activations with the *same* player only call `notify()`. With a module-singleton player, a second `playSurah` in a surviving runtime always takes the weaker branch.
  - `stopPlayback()` → `clearLockScreenControls()` → `unregisterPlayer()` calls `stopForeground(STOP_FOREGROUND_REMOVE)` but never unbinds, and media3 treats `stopSelf` as a no-op while a controller is still bound.
  - `AudioControlsService` has no `onTaskRemoved` handler (RNTP used `AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification`), so *clearing the notification* still needs native work. Upstream: androidx/media#805 — `onTaskRemoved` not called on recents dismissal, OEM-conditional.
  - Starting point if a frozen-state report ever comes in: `player.currentStatus` is a synchronous property read that needs no live subscription.
- **"sq." and "ar." before translator and reciter names.** Intended.
- **English words in the app: Light/Dark/System, off/short/min, "Ayah" when sharing, the About links, the time-zone name.** Decided 13 December 2026: only the onboarding was translated. The Qibla accuracy was translated later (14 December 2026).
- **Albanian has fewer texts in Namazet tjera (60, other languages 91).** The missing ones are optional fields that stay hidden when empty. Decided 13 and 14 December 2026.
- **Supporter screen: when the internet returns, "Try again" turns into the buy button in the same spot, so a tap at that moment opens Google Play's window.** Decided 19 December 2026. Only the window opens: nobody pays without confirming in Google Play. Locking the buy button for a second is more code than the rare case is worth.
- **Supporter: a failed Play query never revokes the entitlement.** Play is the source of truth; an error is not an answer.
- **The 3-line cap on `AppNotice`'s `variant="link"`.** The strip above the prayers must not grow. Long texts are shortened instead; never raise `numberOfLines`.
- **Large system text cuts the bottom sheet footer on small screens.** Dropped: large text cuts things in the whole app, not only there.
- **Content scrolling behind the transparent status bar.** Normal edge-to-edge behaviour on Android and iOS.
- **The grey Android button bar (app Light, phone dark, after Back and reopen).** Removed from the audit by the developer.
- **The prayer notification bottom sheet's 28 px left-aligned title.** Removed from the audit by the developer.
- **Bottom sheet header and footer styles copied in each bottom sheet.** Removed from the audit by the developer.
- **Theme colours no screen uses yet (`card3`, `borderCard2`, `borderCard3`, `divider3`, `iconActive`, `iconInactive`, `tab`, `tabDivider`, `tabActiveIndicator`, `highlight`, `sage`, `shadow`).** By design (removed from the audit 14 December 2026).
- **`ModalSheet`'s `closeIcon`, which no caller turns on.** Removed from the audit by the developer.
- **Every try/catch with `console.error` in the Settings and onboarding handlers.** They read better, even where nothing can throw today.
- **The debug panel and its ads toggle are reachable in release.** Intended (5 taps on the About version).
- **A debug toggle that fakes travel.** Dropped: the debug strip toggle and the tests already cover it.
- **No OTA hook: a new OTA runs only on the second start.** `expo-updates` checks on start (`checkAutomatically: "ON_LOAD"`) and applies the update on the next start. The removed `useOtaUpdatesSync` (25 November 2026) downloaded it on start and reloaded at once, so an OTA showed on the first start, but the reload could restart onboarding, the consent form or a purchase mid-session. Decided 26 November 2026: keep Expo's default, as Expo recommends for regular updates; an immediate reload only for critical fixes, and ours go through Play.
- **Metro's Sentry "router-store … rore.js" warning** (Metro: "invalid package.json … expo-router … router-store … rore.js", November 2026). Accepted, staying on `@sentry/react-native ~8.28.0`.
  - **Cause:** Sentry 8.28 requires `expo-router/build/global-state/router-store`, which expo-router 58 removed. Metro warns 3× per bundle and falls back; at runtime Sentry's `try/catch` returns `null`. It only affects Sentry's expo-router route tagging, which we don't use.
  - **Fix exists:** `@sentry/react-native` 8.33.0+ (getsentry/sentry-react-native#6923). Tested with 8.35.0: no warning, tsc/lint/Jest all pass.
  - **Why we didn't take it:** Expo's SDK 58 list still expects `~8.28.0`, so expo-doctor fails for any newer Sentry unless we add an `expo.install.exclude`. We chose to keep expo-doctor green.
  - **Upgrade when** Expo's list moves to ≥ 8.33.0, or with the next Expo SDK upgrade. Re-check with `npx expo install --check`.
  - **When upgrading,** also bump the pinned `"@sentry/cli@<version>": true` entry in `allowScripts` (`package.json`), or npm blocks the new CLI's install script.
