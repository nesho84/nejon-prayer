# Roadmap and decisions

What's next, what was decided, and what comes later. Most of it comes from the audit of 11 December 2026, which was worked through on the branch `refactor/audit-fixes` and merged into `develop` on 14 December 2026. When the audit page and this file differ, this file wins.

## How we work

**Steps**

- Explain first: what changes, what else it touches, how it's tested. Change code only after "go ahead". Ask in chat.
- One change at a time: change, test on the phone, wait for an OK, then the next one. This holds even when several changes are approved together.
- A question ("why is X like this?") is not a request to change X. If the code is right, explain it and leave it.
- Handle side findings right away, in the same round. Don't drip-feed them: find the root cause, check the whole feature, then write one summary.

**Git**

- Claude commits only when asked. During the audit, each finished fix was committed and pushed to `refactor/audit-fixes`. "Commit and push so I can review" means a new feature branch.
- Commit messages are short: `type(scope): text`. The scope names the exact module (`prayer-progress`, not `prayers`). No attribution lines.
- Releases: a patch bump that rolls over after 9 (2.3.9 → 2.4.0), with versionCode and buildNumber +1. Make one "New Version X (code)" commit that includes package-lock's own version fields, and an annotated tag X. See [release.md](release.md).
- Use EAS only for production builds; test builds run locally (`npx expo run:android`). The developer runs long builds (prebuild, gradle, release) in their own terminal.
- OTA updates go only to a runtime version that is already live on Play. A git tag doesn't mean it's released.

**Checking**

- Before calling a change done, grep the whole repo for every renamed or removed name. Some shapes are copied by hand (see CLAUDE.md).
- One bug found means checking every similar place for it, including fast and double taps.
- Test on the phone the way people use the app: offline, location off, force-stop, fresh setup, rotation, typing letter by letter, another keyboard. See [testing.md](testing.md).
- Report a known weakness first, as a flaw, never as "passed" or "harmless".
- Check the official docs and upstream issues before proposing a fix. A name found in `node_modules` proves it exists, not that it's the right fix.
- Check iOS behaviour in the code too, even without an iOS build.

**Code**

- Follow the pattern the repo already uses. Smallest diff in one place; no new helper file for a small fix.
- Types go below the imports. Keep comments short. Use bracketed `if`s, no chained ternaries, no throwaway locals.
- Keep try/catch with a `console.error` in handlers. Don't add guards for cases that can't happen today.
- Buttons: one that waits for a request stays locked until it's done; a once-only action locks after the first tap; data already on the phone needs no lock.
- Debug-only files live in `src/debug/`, with short names and no tests. The debug panel ships in release (5 taps on the About version), so never hide it behind `__DEV__`.
- Prayer and Tasker share some features (ads, the debug tab, the auto modals). Port a feature by adding the missing parts to the other app; never delete from either without asking. Comments never name the other repo.

**Words and design**

- Say px, not dp, and "modal", not popup.
- Albanian is the reference language: native and short, informal "ti", "lokacion". Software loanwords ("Update") are fine.
- Reuse texts only from `global.tr.ts`, and only when the meaning is the same.
- The developer reviews en, de, sq, bs and mk; tr and ar can't be reviewed.
- Arabic script appears only in the Quran module. No praying-hands icon.
- Read `.claude/skills/nejon-design/SKILL.md` before UI work. The developer's mockups are the spec.
- Buttons inside cards use translucent tints. A style asked for one view must not leak into the others.

## Where we are

**Released:**
- 2.3.12 (62) is live on Play.
- `develop` has unreleased work since then: the Ramazani hub (countdown header, tips, voluntary fasts, iftar duas), the Ramadan card on Home, holiday date settings, days in a row and month arrows in prayer progress, more celebration milestones, copy and share in Namazi+, and the debug ads toggle.

**The audit branch:**
- `refactor/audit-fixes` was branched from `develop` at e6be8a5 and merged into `develop` on 14 December 2026 (d5ca122).
- Critical 1 of 1, High 5 of 5 and Medium 10 of 10 are done. Low: 32 are done, L28 is parked, and L11, L12 and L43 are left on purpose.

### Next, in order

1. **L19:** done (14 Dec 2026). Microphone and physical activity are no longer requested: `recordAudioAndroid: false` for `expo-audio`, `blockedPermissions` for `ACTIVITY_RECOGNITION` (only a step counter needs it; the Qibla sensors and the dev menu's shake don't). Checked after `prebuild --clean` and a new build. `SYSTEM_ALERT_WINDOW` from Expo's template is kept: it isn't in the app's permission list.
2. **The open decisions:** done (14 Dec 2026). L28 is parked.
3. **L40, the Extras pass:** done (14 Dec 2026). Tesbih in landscape now has the circle beside the controls, as Qibla does (1a573f4), at 280 px so it has space under the header (aa11e21). Its findings:
   - L44: done, then replaced (14 Dec 2026, 8c8ec0f): copy and share no longer show a "Copied"/"Shared" label, so there is no timer left. They work like the Quran ayahs: Android shows its own clipboard preview, and the share sheet is its own feedback. The 1 s share lock (L23) stays.
   - Passed: landscape on the other screens, Supporter offline, German at 1.3, 40 fast Tesbih taps counted exactly, a triple tap opens one screen.
4. **Release 2.4.3 (63):** a new build, not an OTA. Only when the developer says.

### Parked, start only when named

- **A review for H7-type flaws:**
  - This is code reading, not re-testing. For each fix that saves a value or skips work because of one, ask which other states it can meet: offline, location off, fresh install, killed. Also ask which other fixes it can meet.
  - First: H1/H7 (`fetchedCountry`), C1 (the cancel reads ids) and L6 (`pendingIds`).
  - Then: M2 (`plannedThisStart`), M13/L25 (the location-changed drop), M12 (`forceDownload`) and M3 (skipping the cancel on `deviceSettingsError`).
- **The 2-minute buffer in `getTriggerTime`:**
  - It moves any prayer less than 2 minutes away to tomorrow on every replan, so a replan just before a prayer loses that day's notification.
  - Idea: inside the 2 minutes, leave that prayer's trigger untouched (not cancelled, not recreated). Already fired: its repeat is tomorrow, no duplicate. Not fired yet: it still fires today.
  - Designed 14 Dec 2026: nothing waiting for it (fresh install, Android 14 or older after a force-stop) → plan it for today as usual; turned off inside the window → cancel as usual; offset or sound changed inside the window → that one firing keeps the old setting, the next replan applies the new one. All in `notificationsService.ts` plus tests; same on Android and iOS.
  - The Friday reminder has the same buffer (L34): weekly, so leave it unless asked.
- **L28, debug previews for states that can only be forced in code:** Qibla (no compass sensor, the three warnings), Settings "Could not read the device settings", Festat Islame without dates, the Quran tab without surahs, and the surah screen without translations. Home without prayer times already has a debug switch.
- **Too many notifications on Friday:** check what fires on a Friday and decide what to drop or merge.
- **Tests in `__tests__/app/`:** the screen tests are many. Idea: remove the folder and keep tests only for custom code that really needs them (utils, stores, services, hooks, key components). Decide per file first; nothing is deleted before that.

### Bugs to investigate

Reported by the developer. Before chasing them, read "A prayer notification is rarely missed (Android)" in [architecture.md](architecture.md) and the 2-minute buffer above: a replan less than 2 minutes before a prayer moves it to tomorrow.

- **Missed Fajr after a change around midnight:** the location was updated or changed after midnight, or notifications were turned on at midnight after being off for 3 days, and that night's Fajr didn't fire.
- **Missed Dhuhr, 13 December 2026:** Fajr fired, Dhuhr didn't. The language was changed to Macedonian before Dhuhr (a language change replans every notification).
- **Missed Dhuhr, 19 October 2026:** Fajr fired, Dhuhr didn't; Dhuhr was scheduled for 20 October instead. Dhuhr was 12:44 on both 19 and 20 October, while every other prayer differed by 1–2 minutes between the two days.

## Open decisions

None.

## Left on purpose

Things a review may flag as wrong, unused, repeated or unfinished, but that stay as they are by decision. A review checks this list first and doesn't propose these again.

| What | Why it stays |
| --- | --- |
| Albanian has fewer texts in Namazet tjera (L12: 60, other languages 91) | The missing ones are optional fields that stay hidden when empty. Decided 13 and 14 December 2026. |
| Festat Islame always opens on the current year, so in December the list is all past dates (L11) | Decided 14 December 2026. Opening on the next holiday's year was built and undone: too complicated for what it gives. |
| On 1 January the prayer times sheet can't go back to 31 December (L43) | Decided 14 December 2026. Only the sheet is limited: Home marks only today, and a notification's "Done" after midnight still marks 31 December. Opening 31 December would need last year's times, which the new year's download replaces. |
| English words in the app: Light/Dark/System, off/short/min, "Ayah" when sharing, the About links, the time-zone name | Decided 13 December 2026: only the onboarding was translated (M8). The Qibla accuracy was translated later (c1, 14 December 2026). |
| The 3-line cap on the compact `WarningNotice` | The strip above the prayers must not grow. Long texts are shortened instead; never raise `numberOfLines`. |
| An azan volume of 10% for new users | Intended. |
| "sq." and "ar." before translator and reciter names | Intended. |
| Content scrolling behind the transparent status bar | Normal edge-to-edge behaviour on Android and iOS. |
| The grey Android button bar (app Light, phone dark, after Back and reopen) | Removed from the audit by the developer. |
| The prayer notification sheet's 28 px left-aligned title | Removed from the audit by the developer. |
| `ModalSheet`'s `closeIcon`, which no caller turns on | Removed from the audit by the developer. |
| A debug toggle that fakes travel (L32) | Dropped: the debug strip toggle and the tests already cover it. |
| Every try/catch with `console.error` in the Settings and onboarding handlers | Decided with d1: they read better, even where nothing can throw today. |
| One GPS attempt without internet (~33 s), not a longer wait | L4/L35: a longer wait undid L4, and without internet no times can be downloaded anyway. The warning text says it. |
| One GPS attempt, no retry in `getUserLocation`'s catch | The retry (ask the permission again, try GPS again) was added on 9 January 2026 (75c596f, Expo SDK 54) because the first try often failed right after "Allow"; L4 removed it. Checked on 13 December 2026: 20 "Allow" rounds on Android 17 (phone) and Android 13 (emulator), in the onboarding and Settings, all found the position on the first try. The only failure found (indoors, mobile data only, location just turned on) failed on the retry too, so the retry would only delay the error from ~35 s to ~70 s. If "fails right after Allow" is ever reported again: retry only after a fast failure. |
| The 29- or 30-day length of Ramadan can't be set in the date settings | Not an issue. |
| Night holidays (Miraxh, Berat, Kadr) as the API gives them; no "Start of the Three Holy Months" | Decided 11 December 2026. Only Regaib is calculated. |
| Large system text cuts the sheet footer on small screens | Dropped: large text cuts things in the whole app, not only there. |
| Quote hours are random | By design. |
| Sheet header and footer styles copied in each sheet (d5) | Removed from the audit by the developer. |
| Theme colours no screen uses yet (`card3`, `borderCard2`, `borderCard3`, `divider3`, `iconActive`, `iconInactive`, `tab`, `tabDivider`, `tabActiveIndicator`, `highlight`, `sage`, `shadow`) | By design (d3, removed from the audit 14 December 2026). |
| Known holes of L6 and C1 | Accepted, no extra code: L6 can show a second quote when quotes are turned off and on the same day after the quote; C1 can't read a reminder that is pending during an Android upgrade. |
| Supporter: a failed Play query never revokes the entitlement | Play is the source of truth; an error is not an answer. |
| The debug panel and its ads toggle are reachable in release | Intended (5 taps on the About version). |
| No time limit on the address lookup (`reverseGeocodeAsync` in `fetchReverseGeocode`) | Seen once on 13 December 2026: onboarding "Continue" stayed on "Loading..." for over 2 minutes after the position had arrived; not seen again in 15+ tries. Likely cause, not proven: on Android 13+ expo-location 58 never answers when Google's geocoder reports an error (fixed in expo-location 59.0.0, expo/expo#50657). A 10 s limit was tried and undone: on a new position a real lookup took longer, and the saved address became "Lat: …, Lon: …" with nothing to repair it. Check again with the SDK 59 upgrade. |
| Known issues in architecture.md: a rare missed prayer notification, swiping from recents during Quran audio, the Sentry router-store warning | Investigated and accepted. Each note says when to revisit. |

## Done so far

The audit, 11–13 December 2026, on `refactor/audit-fixes`:

| Group | Findings |
| --- | --- |
| Critical | C1 a crash on start for phones upgraded from Android 15 or older to 16 |
| High | H1 wrong prayer method after an offline setup; H2 calendar showed another day's times on fast taps; H3 one surah's translation under another; H6 the Qibla in landscape, true north, averaging, no-sensor message; H7 the country lost after an offline location update |
| Medium | M2 alarms lost after a force-stop (Android 14 and older); M3 Settings error never cleared; M4 Quran offline; M5 Arabic stuck on an old error; M6 location warning stays after a refresh; M7 screen-reader labels; M8 the onboarding in English; M9 Quran search; M12 refresh with location off; M13 an older download overwrote a newer location |
| Low | L2–L8, L13, L15, L18, L19, L21–L27, L29 the shared error screen restyled (bordered card, tinted icon and button, theme colours, button only with an action), L31, L33–L36, L38 (these docs), L39, L41, L42, L30 the warning notices: icon box, one text without a title, "downloaded" wording, centered chips, aligned button icons; L52 Qibla uses the shared error screen |
| Tests (E) | Remove (adbd4e8, 11 removed; the fonts "scales" test kept because it pins the shipped sizes); Improve (e9d61ad, incl. "Prayed" while the app is open); Consolidate (c3c1a71, eight groups as tables); Missing (c344c36: snooze, notification tap, Settings notifications switch and reset). 1145 tests |
| Design (C) | c1 Qibla: theme colours with the same look, clearer Albanian warnings, the accuracy translated; c2 the notification sheet selects like Quran settings (dark fill, gold border and text); c3 Namazi guide: chevron icons, the surah text in an inset panel, green dots |
| Cleanups | d1 alerts that could never show; d2 the Extras link branch; d4 a commented-out link; d6 one distance function; d7 duplicate types; d8 the unused `selectBannerVisible` (Tasker keeps its copy); d9–d10 out-of-date README and CLAUDE.md |

## Future features

- **Arabic right to left (L17):** with the app in Arabic, every screen stays left to right.
  - Switching to or from Arabic (Settings, onboarding): `I18nManager.forceRTL(...)`, then a restart as Reset does. Android already allows it (`supportsRtl="true"`).
  - Rows and start/end spacing flip by themselves. About 80 fixed left/right styles, and the arrows and chevrons, need checking one by one.
  - Check every screen in Arabic on the phone; the Quran's Arabic text is already right to left. iOS too.

- **H5, monthly history summary:** the prayer history keeps 403 days (`KEEP_DAYS`). The summary has to ship before the first days are deleted, about 13 months after the release with days in a row.
- **iOS:** native notification sounds (`.caf` files, the `@TODO (iOS)` notes in `sounds.ts` and `notificationsService.ts`), Supporter purchases, the App Store id in `links.ts`, and a check that the rounded section cards keep their shadow.
- **Calculation preferences (advanced prayer times):** a Settings row opens a modal where advanced users choose the method, the latitude adjustment and other settings for custom or more accurate times (`@TODO` in `prayersService.ts`). Optional: per-prayer minute adjustments for Imsak, Fajr and Maghrib.
- **Large system text:** many people raise the phone's font size, and some screens then look broken: words split mid-word, text is cut or overlaps, or things run off their card.
  - Seen at font size 1.5–2.0: the Rekat table, the Home countdown card, Settings (rows with a link or switch, the reminder numbers, the "Ngarkuar" date), the About footer links, the footer buttons of every modal sheet (one shared `modalButton` style with a fixed height) and the Tesbih instruction pill in portrait.
  - Fix only the screens that look bad. Wrapping onto more lines is fine, and the tab bar's "…" is built in.
  - From a first try (fbf3a54 table, 2881427 Settings, both reverted, kept in history): cap only short labels in fixed slots (`maxFontSizeMultiplier`) and let the rest wrap; no shrink-to-fit, no app-wide cap; check German at 2.0 (long compound words); German keeps "Pflicht".
- **Home screen widget (Expo widgets):** something simple, clean and easy to maintain.
- **Prayer times for another place:** in the prayer times modal, type a location or pick a country and city to see its times. Local state only; it needs its own API call, because the saved yearly times belong to the user's own location.
- **Imsakija (Ramadan timetable):** pick a city, build the Ramadan timetable (every prayer time for each day) from the app's prayer time data, and export it as a branded PDF to share.
- **What's New:** a screen or modal shown once after an app update, without getting in the way of the other auto modals. Start static: versioned notes in a `.tr.ts` file. Works offline, needs no backend, and is updated with each release.
- **Backend content (admin dashboard):** use the existing backend for dynamic What's New content, conditional Home cards and feature visibility, managed from an admin dashboard.
