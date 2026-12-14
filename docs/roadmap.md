# Roadmap

What comes later: bugs to investigate, work that starts only when named, and future features. The working rules are in CLAUDE.md ("How we work"); what stays as it is by decision is in [standards.md](standards.md) ("Left on purpose").

## Bugs to investigate

Reported by the developer. Before chasing them, read "A prayer notification is rarely missed (Android)" in [architecture.md](architecture.md) and the 2-minute buffer under "Later": a replan less than 2 minutes before a prayer moves it to tomorrow.

- **Missed Fajr after a change around midnight:** the location was updated or changed after midnight, or notifications were turned on at midnight after being off for 3 days, and that night's Fajr didn't fire.
- **Missed Dhuhr, 13 December 2026:** Fajr fired, Dhuhr didn't. The language was changed to Macedonian before Dhuhr (a language change replans every notification).
- **Missed Dhuhr, 19 October 2026:** Fajr fired, Dhuhr didn't; Dhuhr was scheduled for 20 October instead. Dhuhr was 12:44 on both 19 and 20 October, while every other prayer differed by 1–2 minutes between the two days.

## Later, start only when named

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
