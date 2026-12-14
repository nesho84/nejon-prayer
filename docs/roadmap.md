# Roadmap and decisions

What's next, what was decided, and what comes later. Most of it comes from the audit of 11 December 2026, which is worked through on the branch `refactor/audit-fixes`. When the audit page and this file differ, this file wins.

## How we work

**Steps**

- Explain first: what changes, what else it touches, how it's tested. Change code only after "go ahead". Ask in chat.
- One change at a time: change, test on the phone, wait for an OK, then the next one. This holds even when several changes are approved together.
- A question ("why is X like this?") is not a request to change X. If the code is right, explain it and leave it.
- Handle side findings right away, in the same round. Don't drip-feed them: find the root cause, check the whole feature, then write one summary.

**Git**

- Claude commits only when asked. During the audit, each finished fix is committed and pushed to `refactor/audit-fixes`. "Commit and push so I can review" means a new feature branch.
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
- `refactor/audit-fixes` was branched from `develop` at e6be8a5. Everything is pushed; nothing is merged yet.
- Critical 1 of 1, High 5 of 5 and Medium 10 of 10 are done. Low: 26 are done and 8 are open.

### Next, in order

1. **L19, with the next native build:**
   - The release build lists three permissions the app never asks for: microphone, drawing over other apps and physical activity.
   - Fix: `recordAudioAndroid: false` for `expo-audio`, and `blockedPermissions` for `ACTIVITY_RECOGNITION` and `SYSTEM_ALERT_WINDOW`.
2. **The open decisions** below.
3. **L40, the Extras pass:** done (14 Dec 2026). Tesbih in landscape now has the circle beside the controls, as Qibla does (1a573f4). Its findings:
   - L44: done (5f306c9). Copying or sharing a second item no longer clears its label early; a new tap cancels the old timer.
   - L45: done (fbf3a54). The Rekat table text grows at most 1.3x, so names no longer split mid-word. German keeps "Pflicht", which still breaks from 1.3 (the word is correct, the case is rare).
   - L46, outside Extras: Home with large text (side label cut from 1.5, the countdown wraps at 2.0).
   - Large-font sweep (14 Dec 2026), every screen at font size 2.0, the broken ones again at 1.5. Wrapping is fine; broken means split words, cut or overlapping text, or things off their card:
     - L47: not a bug. The tab bar shortens its labels with “…” by design, like the list subtitles.
     - L48: done (2881427). Settings keeps large text on the card: labels wrap beside their switch, the link and colour rows move the link or colours to the next line, and the reminder numbers grow at most 1.3x. Albanian and German whole at 2.0.
     - L49: the About footer links are cut at 2.0.
     - L50: the prayer notification modal's save button text is cut at 2.0.
     - L51 (minor): the Tesbih instruction pill touches the screen edges at 2.0.
     - Not checked yet: the calendar, the month progress view, onboarding, the holiday and Ramadan sheets, other languages, landscape, iOS.
   - Passed: landscape on the other screens, Supporter offline, German at 1.3, 40 fast Tesbih taps counted exactly, a triple tap opens one screen.
4. **Release 2.4.3 (63):** a new build, not an OTA. Only when the developer says.

### Parked, start only when named

- **A review for H7-type flaws:**
  - This is code reading, not re-testing. For each fix that saves a value or skips work because of one, ask which other states it can meet: offline, location off, fresh install, killed. Also ask which other fixes it can meet.
  - First: H1/H7 (`fetchedCountry`), C1 (the cancel reads ids) and L6 (`pendingIds`).
  - Then: M2 (`plannedThisStart`), M13/L25 (the location-changed drop), M12 (`forceDownload`) and M3 (skipping the cancel on `deviceSettingsError`).
- **The 2-minute buffer in `getTriggerTime`:**
  - It moves any prayer less than 2 minutes away to tomorrow on every replan, so a replan just before a prayer loses that day's notification.
  - Idea: inside the 2 minutes, leave that prayer's trigger untouched.
  - Edge cases to design first: the prayer turned off or its offset changed inside the window, and Android 14 or older after a force-stop.

## Open decisions

| Item | What | Options |
| --- | --- | --- |
| L11 | In December, Festat Islame opens on a long list of past, pale dates. | Open at the next holiday, or leave |
| L12 | The Albanian Namazi guide has 60 texts, other languages 91. The missing ones are optional fields that stay hidden when empty. | Write the 31 texts, or confirm it's on purpose |
| L28 | Some Qibla states can't be shown on demand: no compass sensor, and the three warnings. | Debug previews like the existing ones, or leave |
| L29 | `AppError` (Quran tab, surah screen, Settings) uses a plain icon and a solid button; the other retry places use cards and tinted buttons. | Restyle it to match |
| L30 | The large `WarningNotice` doesn't look like something is wrong: a gold box, grey text, no icon. | A warning icon and a stronger title on all three screens, only on the surah screen, or leave |
| L43 | On 1 January the prayer times sheet can't go back to 31 December. | Allow 31 December on 1 January, or leave |
| c1 | The Qibla screen uses fixed colours and its own style. | Move it to theme colours, or leave |
| c2 | Selected chips look different in Quran settings, Tesbih and the notification sheet. | One chip style, or leave |
| c3 | The Namazi guide uses text arrows (▲▼); other lists use icons. | Icons, or leave |
| d3 | 12 theme colours are unused (`card3`, `borderCard2`, `borderCard3`, `divider3`, `iconActive`, `iconInactive`, `tab`, `tabDivider`, `tabActiveIndicator`, `highlight`, `sage`, `shadow`). They're harmless. | Remove, or keep for later |
| d5 | The sheet header and footer are copied in several sheets. | Shared header styles in `globalStyles`, or leave |
| E | Test advice for the 11 December suite: remove 12, consolidate ~35, improve ~16. Missing: notification cancel and snooze, "Prayed" while the app is open, Settings actions. | Not started |

## Left on purpose

Things a review may flag as wrong, unused, repeated or unfinished, but that stay as they are by decision. A review checks this list first and doesn't propose these again.

| What | Why it stays |
| --- | --- |
| English words in the app: Light/Dark/System, off/short/min, Qibla accuracy, "Ayah" when sharing, the About links, the time-zone name | Decided 13 December 2026: only the onboarding was translated (M8). |
| The 3-line cap on the compact `WarningNotice` | The strip above the prayers must not grow. Long texts are shortened instead; never raise `numberOfLines`. |
| An azan volume of 10% for new users | Intended. |
| "sq." and "ar." before translator and reciter names | Intended. |
| Content scrolling behind the transparent status bar | Normal edge-to-edge behaviour on Android and iOS. |
| Arabic is not mirrored (RTL) | Removed from the audit by the developer. |
| The grey Android button bar (app Light, phone dark, after Back and reopen) | Removed from the audit by the developer. |
| The prayer notification sheet's 28 px left-aligned title | Removed from the audit by the developer. |
| `ModalSheet`'s `closeIcon`, which no caller turns on | Removed from the audit by the developer. |
| The `reset-project` script | Expo's default project command. |
| A debug toggle that fakes travel (L32) | Dropped: the debug strip toggle and the tests already cover it. |
| `selectBannerVisible` | Shared ads code; Tasker uses it. |
| Every try/catch with `console.error` in the Settings and onboarding handlers | Decided with d1: they read better, even where nothing can throw today. |
| One GPS attempt without internet (~33 s), not a longer wait | L4/L35: a longer wait undid L4, and without internet no times can be downloaded anyway. The warning text says it. |
| One GPS attempt, no retry in `getUserLocation`'s catch | The retry (ask the permission again, try GPS again) was added on 9 January 2026 (75c596f, Expo SDK 54) because the first try often failed right after "Allow"; L4 removed it. Checked on 13 December 2026: 20 "Allow" rounds on Android 17 (phone) and Android 13 (emulator), in the onboarding and Settings, all found the position on the first try. The only failure found (indoors, mobile data only, location just turned on) failed on the retry too, so the retry would only delay the error from ~35 s to ~70 s. If "fails right after Allow" is ever reported again: retry only after a fast failure. |
| The 29- or 30-day length of Ramadan can't be set in the date settings | Not an issue. |
| Night holidays (Miraxh, Berat, Kadr) as the API gives them; no "Start of the Three Holy Months" | Decided 11 December 2026. Only Regaib is calculated. |
| Large system text cuts the sheet footer on small screens | Dropped: large text cuts things in the whole app, not only there. |
| Quote hours are random | By design. |
| Known holes of L6 and C1 | Accepted, no extra code: L6 can show a second quote when quotes are turned off and on the same day after the quote; C1 can't read a reminder that is pending during an Android upgrade. |
| Supporter: a failed Play query never revokes the entitlement | Play is the source of truth; an error is not an answer. |
| The debug panel and its ads toggle are reachable in release | Intended (5 taps on the About version). |
| No time limit on the address lookup (`reverseGeocodeAsync` in `fetchReverseGeocode`) | Seen once on 13 December 2026: onboarding "Continue" stayed on "Loading..." for over 2 minutes after the position had arrived; not seen again in 15+ tries. Likely cause, not proven: on Android 13+ expo-location 58 never answers when Google's geocoder reports an error (fixed in expo-location 59.0.0, expo/expo#50657). A 10 s limit was tried and undone: on a new position a real lookup took longer, and the saved address became "Lat: …, Lon: …" with nothing to repair it. Check again with the SDK 59 upgrade. |
| Known issues in CLAUDE.md: a rare missed prayer notification, swiping from recents during Quran audio, the Sentry router-store warning | Investigated and accepted. Each note says when to revisit. |

## Done so far

The audit, 11–13 December 2026, on `refactor/audit-fixes`:

| Group | Findings |
| --- | --- |
| Critical | C1 a crash on start for phones upgraded from Android 15 or older to 16 |
| High | H1 wrong prayer method after an offline setup; H2 calendar showed another day's times on fast taps; H3 one surah's translation under another; H6 the Qibla in landscape, true north, averaging, no-sensor message; H7 the country lost after an offline location update |
| Medium | M2 alarms lost after a force-stop (Android 14 and older); M3 Settings error never cleared; M4 Quran offline; M5 Arabic stuck on an old error; M6 location warning stays after a refresh; M7 screen-reader labels; M8 the onboarding in English; M9 Quran search; M12 refresh with location off; M13 an older download overwrote a newer location |
| Low | L2–L8, L13, L15, L18, L21–L27, L31, L33–L36, L38 (these docs), L39, L41, L42 |
| Cleanups | d1 alerts that could never show; d2 the Extras link branch; d4 a commented-out link; d6 one distance function; d7 duplicate types; d9–d10 out-of-date README and CLAUDE.md |

## Future features

- **H5, monthly history summary:** the prayer history keeps 403 days (`KEEP_DAYS`). The summary has to ship before the first days are deleted, about 13 months after the release with days in a row.
- **iOS:** native notification sounds (`.caf` files, the `@TODO (iOS)` notes in `sounds.ts` and `notificationsService.ts`), Supporter purchases, the App Store id in `links.ts`, and a check that the rounded section cards keep their shadow.
- **Calculation preferences:** let the user choose the method, the latitude adjustment and other settings (`@TODO` in `prayersService.ts`).
