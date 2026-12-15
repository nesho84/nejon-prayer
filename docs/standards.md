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
- Overlays are "modals"; the Expo Router bottom sheets in `(sheets)` are "bottom sheets". Sizes are given in px.

## 3. Components

- File order: imports, types, component, `StyleSheet.create` at the bottom.
- Inside a component: stores, local state, refs, effects and handlers, early returns, render.
- Read stores one value at a time: `useThemeStore((state) => state.theme)`.
- Always use braces on `if`. Don't chain ternaries; use a helper with early returns or a lookup table.
- No throwaway locals (a `let` that is set once and returned, a boolean that only renames another).
- Comments are short and explain why.
- `PrayersList` stays its own memoised component, because Home redraws every second.

## 4. State and saved data

- Saved stores use `persist` with `mmkvStorage`, and `partialize` to choose what is saved.
- A breaking change to a saved shape gets a new storage name (`-v2`, `-v3`, …).
- Effects that concern the whole app go in a sync hook, not in a screen.
- Code outside React uses `useStore.getState()`, which also avoids circular imports.
- Save what data was made from next to the data (year, country, place, edition) and check it before reusing the data, as `prayersStore` does with `fetchedYear`, `fetchedCountry` and `fetchedLocation`.

## 5. Network and async work

- Every download has a time limit through `AbortController`.
- The address lookup (`getAddressInfo`) is one call with a 10 s limit. One that runs out counts as offline, and the repair fixes it later.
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
- **Use `AppLoading`, `AppError` and `WarningNotice`** for loading, errors and warnings. Every error needs a way out (Retry, Back, Settings).

## 7. Navigation

- Expo Router, one file per screen. Onboarding is guarded in `src/app/_layout.tsx` with `Stack.Protected`.
- Screen titles come from the native header, not from a heading in the page.
- Bottom sheets are routes in `(sheets)` built on `ModalSheet`. Short messages use `modalStore`.

## 8. Interface

- **Before UI work:** load the design skill first, and treat the developer's mockups as the spec.
- **Colours:**
  - Use theme colours, never a fixed hex value.
  - A tint is `theme.primary + '20'`. Buttons inside cards use translucent tints, not solid fills.
- **Layout:**
  - A screen is `AppLayout` with a `ScrollView`; content sits in `AppCard`.
  - Dividers are a filled view with `LINE_1PX`.
  - Corner sizes: 26 for bottom sheets, 16 for cards, 12 for inner boxes, 8 for buttons.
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

## 16. Left on purpose

Things a review may flag as wrong, unused, repeated or unfinished, but that stay as they are: by decision, because they can't be fixed, or because a fix isn't worth it. A review checks this list first and doesn't propose these again.

### Accepted flaws

Levels, by what the user experiences. **Critical**: wrong prayer times or missed notifications that nobody can notice; never accepted, always fixed. **High**: the core job (times, notifications) goes wrong in a rare case. **Medium**: a feature is slow, limited or needs a manual step in an uncommon case. **Low**: a small limit, a wording, or code only.

| Level | What | Why it stays |
| --- | --- | --- |
| High | After Update Location offline, the background run of a killed app doesn't download the new place's times or look up its name | Can't be fixed without making it worse (15 December 2026): a download there would hold up the adhan, and Android looks up place names only with the app open. Opening the app fixes both. |
| High | A prayer notification is rarely missed (Android) | Investigated and accepted. The findings, the one fix on the table and when to look again are in architecture.md, "Known issues". |
| Low | One GPS attempt without internet (~33 s), not a longer wait | L4/L35: a longer wait undid L4, and without internet no times can be downloaded anyway. The warning text says it. |
| Low | One GPS attempt, no retry in `getUserLocation`'s catch | The retry (ask the permission again, try GPS again) was added on 9 January 2026 (75c596f, Expo SDK 54) because the first try often failed right after "Allow"; L4 removed it. Checked on 13 December 2026: 20 "Allow" rounds on Android 17 (phone) and Android 13 (emulator), in the onboarding and Settings, all found the position on the first try. The only failure found (indoors, mobile data only, location just turned on) failed on the retry too, so the retry would only delay the error from ~35 s to ~70 s. If "fails right after Allow" is ever reported again: retry only after a fast failure. |
| Low | A failed yearly download is not retried when the app comes back to the foreground | Decided 15 December 2026: a retry makes it worse (with a failing server every return shows loading for up to 30 s). The "outdated" strip stays and opens Settings (Refresh); the next start, the internet coming back, a new day and pull-to-refresh retry anyway. |
| Low | Quran audio: swiping the app from recents is inconsistent (the first swipe in a session stops the audio and its notification, a later one leaves both running); stopping from the tray and reopening can show a stale "playing" icon | Investigated August 2026: no data loss, and pressing stop clears the icon. The findings are in architecture.md, "Known issues". |
| Low | Known holes of L6 and C1 | Accepted, no extra code: L6 can show a second quote when quotes are turned off and on the same day after the quote; C1 can't read a reminder that is pending during an Android upgrade. |
| Low | Festat Islame always opens on the current year, so in December the list is all past dates (L11) | Decided 14 December 2026. Opening on the next holiday's year was built and undone: too complicated for what it gives. |
| Low | On 1 January the prayer times bottom sheet can't go back to 31 December (L43) | Decided 14 December 2026. Only the bottom sheet is limited: Home marks only today, and a notification's "Done" after midnight still marks 31 December. Opening 31 December would need last year's times, which the new year's download replaces. |
| Low | English words in the app: Light/Dark/System, off/short/min, "Ayah" when sharing, the About links, the time-zone name | Decided 13 December 2026: only the onboarding was translated (M8). The Qibla accuracy was translated later (c1, 14 December 2026). |
| Low | Large system text cuts the bottom sheet footer on small screens | Dropped: large text cuts things in the whole app, not only there. |
| Low | Metro's Sentry "router-store … rore.js" warning | Accepted, staying on `@sentry/react-native ~8.28.0`. The cause and when to upgrade are in architecture.md, "Known issues". |

### Not an issue

Intended, by design, or removed from the audit by the developer. No level.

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
| The prayer notification bottom sheet's 28 px left-aligned title | Removed from the audit by the developer. |
| `ModalSheet`'s `closeIcon`, which no caller turns on | Removed from the audit by the developer. |
| A debug toggle that fakes travel (L32) | Dropped: the debug strip toggle and the tests already cover it. |
| Every try/catch with `console.error` in the Settings and onboarding handlers | Decided with d1: they read better, even where nothing can throw today. |
| One GPS attempt without internet (~33 s), not a longer wait | L4/L35: a longer wait undid L4, and without internet no times can be downloaded anyway. The warning text says it. |
| One GPS attempt, no retry in `getUserLocation`'s catch | The retry (ask the permission again, try GPS again) was added on 9 January 2026 (75c596f, Expo SDK 54) because the first try often failed right after "Allow"; L4 removed it. Checked on 13 December 2026: 20 "Allow" rounds on Android 17 (phone) and Android 13 (emulator), in the onboarding and Settings, all found the position on the first try. The only failure found (indoors, mobile data only, location just turned on) failed on the retry too, so the retry would only delay the error from ~35 s to ~70 s. If "fails right after Allow" is ever reported again: retry only after a fast failure. |
| The 29- or 30-day length of Ramadan can't be set in the date settings | Not an issue. |
| Night holidays (Miraxh, Berat, Kadr) as the API gives them; no "Start of the Three Holy Months" | Decided 11 December 2026. Only Regaib is calculated. |
| Large system text cuts the sheet footer on small screens | Dropped: large text cuts things in the whole app, not only there. |
| Quote hours are random | By design. |
| Bottom sheet header and footer styles copied in each bottom sheet (d5) | Removed from the audit by the developer. |
| Theme colours no screen uses yet (`card3`, `borderCard2`, `borderCard3`, `divider3`, `iconActive`, `iconInactive`, `tab`, `tabDivider`, `tabActiveIndicator`, `highlight`, `sage`, `shadow`) | By design (d3, removed from the audit 14 December 2026). |
| Known holes of L6 and C1 | Accepted, no extra code: L6 can show a second quote when quotes are turned off and on the same day after the quote; C1 can't read a reminder that is pending during an Android upgrade. |
| Supporter: a failed Play query never revokes the entitlement | Play is the source of truth; an error is not an answer. |
| The debug panel and its ads toggle are reachable in release | Intended (5 taps on the About version). |
| Known issues in architecture.md: a rare missed prayer notification, swiping from recents during Quran audio, the Sentry router-store warning | Investigated and accepted. Each note says when to revisit. |
