# Standards

How this project is built today, so that new work looks and behaves like the rest. Expo SDK 58, React Native 0.88, React 19.3.

How the parts work together is in [architecture.md](architecture.md), testing in [testing.md](testing.md), and the design system in `.claude/skills/nejon-design/SKILL.md`. Where a document and the code disagree, check the code and fix the document.

## 1. Where things go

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

## 2. Naming

- Components `PascalCase.tsx`; hooks `useX.ts`; app-wide hooks `useXSync.ts`.
- Stores `xStore.ts` exporting `useXStore`; services `xService.ts`; translations `x.tr.ts`.
- Tests mirror the path and end in `-test.ts` or `-test.tsx`.
- Overlays are "modals". Sizes are given in px.

## 3. Components

- File order: imports, types, component, `StyleSheet.create` at the bottom.
- Inside a component: stores, local state, refs, effects and handlers, early returns, render.
- Read stores one value at a time: `useThemeStore((state) => state.theme)`.
- New code uses braces on `if`. The older one-line guards (`if (!x) return;`) stay as they are; don't rewrite them only to add braces.
- Don't chain ternaries; use a helper with early returns or a lookup table.
- No throwaway locals (a `let` that is set once and returned, a boolean that only renames another).
- Comments are short and explain why.
- `PrayersList` stays its own memoised component, because Home redraws every second.

## 4. State and saved data

- Saved stores use `persist` with `mmkvStorage`, and `partialize` to choose what is saved.
- A breaking change to a saved shape gets a new storage name (`-v2`, `-v3`, …).
- Effects that concern the whole app go in a sync hook, not in a screen.
- Code outside React uses `useStore.getState()`, which also avoids circular imports.
- Save what data was made from next to the data (year, country, edition) and check it before reusing the data, as `prayersStore` does with `fetchedYear` and `fetchedCountry`.

## 5. Network and async work

- Every download has a time limit through `AbortController`.
- A failed download never overwrites good saved data.
- When offline: say so clearly and offer Retry. Reload by itself when the internet returns.
- No artificial waiting.
- If a newer request can start before an older one ends, the older answer is ignored (see `fetchAyahs` in `quranStore` and the location check in `loadPrayerTimes`).
- Buttons:
  - A button that waits for a request stays locked until the request ends.
  - A once-only action locks after the first tap.
  - Data already on the phone needs no lock.

## 6. Errors

- **Expected problems** (offline, time-out, location off, server error 5xx) get a message for the user and no Sentry report. Match them by message, because release builds rename error classes.
- **Unexpected problems** go to `Sentry.captureException`.
- **The background handlers** in `index.ts` use `console.error` only.
- **Handlers keep their `try/catch`** with a `console.error`, even where nothing can throw today.
  - Show an alert only for a failure that can really happen.
  - Don't add guards for cases that can't happen today.
- **Use `AppLoading`, `AppError` and `WarningNotice`** for loading, errors and warnings. Every error the user can fix needs a way out (Retry, Back, Settings); without `onPress` `AppError` shows no button (no compass sensor).

## 7. Navigation

- Expo Router, one file per screen. Onboarding is guarded in `src/app/_layout.tsx` with `Stack.Protected`.
- Screen titles come from the native header, not from a heading in the page.
- Sheets are routes in `(modals)` built on `ModalSheet`. Short messages use `modalStore`.

## 8. Interface

- **Before UI work:** load the design skill first, and treat the developer's mockups as the spec.
- **Colours:**
  - Use theme colours, never a fixed hex value.
  - A tint is `theme.primary + '20'`. Buttons inside cards use translucent tints, not solid fills.
- **Layout:**
  - A screen is `AppLayout` with a `ScrollView`; content sits in `AppCard`.
  - Dividers are a filled view with `LINE_1PX`.
  - Corner sizes: 26 for sheets, 16 for cards, 12 for inner boxes, 8 for buttons.
- **Icon buttons:** `globalStyles.iconButton`, `HIT_SLOP_8`, and `theme.pressed` while pressed.
- **Screen readers:**
  - Every icon-only button has an `accessibilityLabel` in the current language (the `a11y*` texts in `global.tr.ts`) and `accessibilityRole="button"`.
  - A toggle uses `accessibilityState`.
- **Extras screens** use the shared gradient header (`globalStyles.headerRow`).
- **Scope:** a style asked for one view gets an override for that view; it must not change other views through a shared style.
- **Checks before done:**
  - Light and dark.
  - The other surface colours.
  - A long language such as German or Macedonian.
  - Landscape.

## 9. Languages

- All visible text goes in `src/constants/translations`, in all 8 languages at once. The fallback is English.
- Reuse a text only from `global.tr.ts`, and only when the meaning is the same; never copy one feature file's text into another.
- Albanian is the reference language. Write it natively and short, never word for word: informal "ti", "lokacion". Software loanwords ("Update") are fine.
- Dates use `tr.labels.localeDate`.
- Arabic script appears only in the Quran part. No praying-hands icon for Islamic content.
- Some words stay English on purpose (see the [roadmap](roadmap.md), Left on purpose).

## 10. Notifications

- Prayer alarms are created only through `syncNotifications`.
- A payload change in `notificationsService.ts` is repeated in `src/debug/debugNotifs.ts`; the two are kept in step by hand.
- On Android, text longer than one line needs `BIGTEXT`.
- Test on a phone with the app open, in the background, and closed.

## 11. Features with one owner

| Feature | Only file that may use it |
| --- | --- |
| Quran audio (`expo-audio`) | `quranAudioService.ts` (the Quran tab may read the status) |
| Purchases (`expo-iap`) | `billingService.ts`; product ids in `constants/supporter.ts` |
| Links and API addresses | `constants/links.ts` |

Google Play decides the supporter status, and a failed check never removes it. Ads start only after consent. The ads code stays identical with Nejon Tasker.

## 12. Performance

- Long lists use `FlashList`.
- Screens with sensors or timers stop them when not in focus.
- Add `memo`, `useMemo` or `useCallback` for a measured or obvious reason, not by habit.

## 13. Tests

See [testing.md](testing.md). In short: test what the user would notice, one test per behaviour, fix the clock for anything date-based, mock the phone and the network but not our own logic, and every bug fix brings its test.

## 14. Packages and releases

- Add a package only when Expo, React Native or the project can't do the job. Install with `npx expo install`.
- After adding one, check which phone permissions it brings.
- Native changes need a new build. JS changes may go over the air only to a version already live on Play.
- Versions, signing and OTA rules are in [release.md](release.md).
- Commits are short, and the scope names the exact module: `fix(prayer-tracking): …`.

## 15. Before calling work done

1. `npx tsc --noEmit` and `npm run lint` are clean.
2. For a behaviour change, `npm test` passes, with a test for the new behaviour. A plain rename needs only step 1.
3. If something was removed or renamed, the whole repository has been searched for the old name.
4. The change has been tried on the phone, including the failure cases that apply: offline, slow, permission off.
5. All 8 languages have the text.
6. iOS has been considered, or is stated as untested.
7. The docs have been updated if a rule or the structure changed.
8. Known weaknesses have been reported first.
