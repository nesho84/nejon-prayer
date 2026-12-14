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
- **Known regression vs RNTP** (swiping the app from recents during playback): accepted, not
  being chased. The findings are in `docs/architecture.md`, "Known issues".

## Path aliases

- `@/*` → `src/*`
- `@/assets/*` → `assets/*`

## Architecture

Detailed architecture (stores table, sync-hook responsibilities, external APIs, prayer-method
selection, notification types) lives in `docs/architecture.md` — read it before
making cross-cutting changes. Key points to internalize:

- **Routing** is Expo Router (file-based). `src/app/_layout.tsx` gates the app behind
  `onboardingStore.onboardingComplete` using `<Stack.Protected>`. Route groups: `(tabs)`,
  `(modals)` (transparent bottom sheets), `(onboarding)`, plus `extras/` and `quran/`.

- **State** is Zustand. Stores in `src/store/` are persisted to **MMKV** via the `persist`
  middleware + the shared `mmkvStorage` adapter in `src/store/storage.ts`. MMKV is synchronous,
  so stores are readable at startup. `deviceSettingsStore` and `modalStore` are *not* persisted.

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

- **i18n**: `languageStore` holds the active language; strings live in `src/constants/translations/`
  per feature and language (en/de/fr/sq/bs/mk/tr/ar). Supported: English, German, French, Albanian,
  Bosnian, Macedonian, Turkish, Arabic.

- **`src/debug/debugNotifs.ts`** duplicates the notification payload shapes built in
  `src/services/notificationsService.ts` (used by the debug panel to fire test notifications).
  It is **not** imported by or derived from that file — the two are hand-kept in sync. Any change
  to a notification's `data`/`android`/`ios` payload (channels, categories, actions, fields) must
  be mirrored in both files, or the debug tool will silently test a stale shape.

- **Known issue: a prayer notification is rarely missed (Android)**: accepted, not being chased.
  The findings and the one fix on the table are in `docs/architecture.md`, "Known issues".

## Refactoring checklist

Before calling a rename/removal done, `grep` the **whole repo** for every removed/renamed
symbol, string, or id (not just the file you were editing) — this codebase has more than one
place that duplicates a payload/shape by hand (see `debugNotifs.ts` above), and a
same-directory or even same-file check will miss those siblings.

## Testing

`__tests__/` mirrors `src/` and covers utils, stores, services, hooks, components, and screens
(`jest-expo` preset, `@testing-library/react-native`). When adding a store/service/hook/component,
add the matching test under the parallel `__tests__/` path. `jest` runs in `silent` mode (configured in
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
staying on `@sentry/react-native ~8.28.0`. The cause and when to upgrade are in `docs/architecture.md`,
"Known issues".
