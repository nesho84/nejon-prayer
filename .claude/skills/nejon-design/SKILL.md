---
name: nejon-design
description: Nejon Prayer's existing design system — color roles, type scale, spacing, radii, card/list/button patterns, icon sizing, and light/dark theming. Load before building or changing any UI: a new screen, a new feature, a new component, a redesign, or any visual/layout change to an existing screen.
---

# Nejon Prayer design system

**The visual identity is already decided.** New features extend this system; they do not
introduce a new one. Do not pick new fonts, palettes, or aesthetic directions. When something
isn't covered below, find the nearest existing screen and follow it rather than inventing.

## Theming

`useThemeStore` resolves `themeMode` (light/dark/system) × `surface` (default/neutral/warm/green/violet)
into one flat `theme: ThemeColors` object. Components read tokens off `theme` — they never branch
on light vs. dark themselves.

```ts
const theme = useThemeStore((state) => state.theme);
```

**The surface-variant constraint:** the surface variants in `constants/colors.ts` override *only*
`card`, `card2`, `card3`, `borderCard`, `surfaceBg`, `divider2`, `borderButton`. Any new elevated surface must be built from
those tokens, or it keeps the default navy/gray when a user picks warm/green. `surfaceBg` was
added to the list after the notification-icon box and the progress toggle stayed navy on a warm
card — if a new surface needs a token that isn't in this list, extend the variants rather than
recolouring the component.

Never write a literal hex in a component. The one sanctioned inline construction is a translucent
tint on a token, always written with `+`: `theme.primary + '15'`, `theme.secondary + '20'`. A template
string only where the colour sits in a longer string (the Extras header `linear-gradient(…)`).
Suffixes in use: `15`, `17`, `20`, `25`. `accentLight` is this pattern pre-baked.
(`ModalSheet` is the deliberate exception — it takes an optional `colors` prop and falls back to
its own constants, because it renders above the themed tree.)

## RN style rules

- **Theme-dependent styles stay in the component**, applied inline in the style array:
  `style={[styles.card, { backgroundColor: theme.card }]}`.
- **Shared static styles go in `constants/styles.ts`** (`globalStyles`), never duplicated per file.
- Per-component static styles go in a `StyleSheet.create` block at the **bottom** of the file.
- Types/interfaces go directly below the imports, not mid-file.

## Color roles

| Role | Tokens |
|---|---|
| Page background | `bg` (screens, tab bar, headers) |
| Card surface | `card`, `card2`, `card3` — respects the surface variant |
| Card border | `borderCard`, `border` |
| Primary text | `text` (headings), `text2` (body, row labels) |
| Secondary text | `textSecondary`, `textMuted`, `placeholder` (dates, meta) |
| Accent / active | `accent` — current prayer, refresh, active switch |
| Action / selected | `primary` — selected presets, links, "Open settings" |
| Inline text action | `actionLink` — boxless Copy/Share in Extras cards, one colour on every screen (`success` once done) |
| Destructive | `danger` — reset, debug badge |
| Confirmation | `success`, `green` — checkmarks |
| Separators | `divider2` (in-card, see Lines below), `overlayLight` (sub-group fill) |
| Press feedback | `pressed` |

## Type

**No custom UI font** — the system face throughout. `constants/fonts.ts` is Quran-only (Uthmani /
Amiri for ayahs). Personality comes from weight and tracking, not family.

| Role | Size / weight |
|---|---|
| Screen title (hero) | 28 / 700, `letterSpacing: -0.5` |
| `globalStyles.headerTitle` | 22 / 700 |
| Big number | 26 / 800, `lineHeight: 26`, `includeFontPadding: false` |
| Banner title | 19 / 700 |
| Card/section title | 17.5 / 600, `letterSpacing: 0.5` |
| Row title, name, time | 16 / 500–700 (times `letterSpacing: 0.5`) |
| Banner message | 15 |
| Subtitle, sub-text, action | 14 / 400–500 |
| Small label | 13–13.5 |
| Description, meta | 12 |
| Date | 11 |
| Uppercase badge | 10 / 600, `letterSpacing: 0.8`, `textTransform: 'uppercase'` |

Large titles get negative tracking; times and uppercase badges get positive. Numeric displays set
`includeFontPadding: false`.

## Spacing & radii

Screen shell: `globalStyles.scrollContent` gives `paddingHorizontal: 8, gap: 10`; screens override
`gap` (16 on About). Insets: `topInset = insets.top + 4`, `bottomInset = insets.bottom + 12`.

Card padding 12–14. In-card gaps 2 (tight text stack), 4, 6, 8, 10–14. Section gap 8.

**Title + subtitle next to an icon.** The rule is the *visible* space from the title's baseline to the
top of the subtitle's capitals: **~10.5dp** on every card and row (10.3–10.7 after pixel rounding), and
**~9dp** in the compact 60-high SupporterBanner. The `gap` prop is not the rule: font padding and line
heights differ per file, so each needs its own value to hit it. Measure on a device screenshot
(≈2.6 px/dp), don't copy a gap value. 12.6dp was tried app-wide and looked too loose.

Values that hit it today: Extras 4, About 4.5, Holidays 4, Other prayers 4.5, Feedback support row 5,
surah rows 1.5, Quran header `paddingBottom: 2`, Supporter `statusRow` `marginTop: 2`, SupporterBanner 3.5.

Radii ladder — pick from it, don't invent:

| Radius | Use |
|---|---|
| 26 | Bottom sheet top corners |
| 16 | Cards, card groups |
| 12 | Sub-groups, icon containers, prayer rows |
| 8 | Wide buttons, bottom sheet footer buttons, small icon boxes |
| 20 / 999 / half-height | Pills, badges, round icon buttons, preset chips |
| 3 / 2 | Progress track, bottom sheet handle |

One card shadow app-wide: `offset {0,2}, opacity 0.1, radius 8, elevation 3`.
Borders: `1.5` icon box, `1.3` prayer row, `1` badges/sub-groups.

**Lines (dividers, box borders):** `LINE_1PX` from `constants/styles.ts`, never a plain `1`, `0.5` or
`StyleSheet.hairlineWidth`. A plain `1` is 2.625 physical px on a 2.625x phone and renders 2 or 3 depending
on position; `LINE_1PX` is a whole number of physical pixels, so every line matches. Draw a divider as a
filled `View` (`height: LINE_1PX` + `backgroundColor`), never the border trick (an empty `View` with
`borderWidth`), which renders differently per pixel density.
- Colour on surface cards (Settings, Extras, Quran, Namazi): `theme.divider2` — it follows the surface variant.
- On screens with their own fixed colours (Supporter, Tesbih, Qibla): their neutral greys
  (`bg3`/`bg4`, `theme.border`), not `divider2`, which would tint navy/green against them.
- Exceptions on `StyleSheet.hairlineWidth`: the Extras dropdown sub-level (one level quieter) and the
  bottom-sheet footer buttons (`globalStyles.bottomSheetButton`, coloured `theme.borderButton`). A thicker
  edge there made the 6px gaps between the buttons read tighter.
- The divider style lives in each file's own `StyleSheet`, no shared divider style.

## Patterns

**Screen shell** — `AppLayout` → `ScrollView` with `globalStyles.scrollContainer` +
`scrollContent`, `showsVerticalScrollIndicator={false}`. Titles come from the native header via
`Stack.Screen options` (`extras/_layout.tsx`), not from in-page headings.

**Card** — `<AppCard style={styles.settingCard}>` with a title `Text`, then a full-width divider
(`height: LINE_1PX, marginVertical: 8, backgroundColor: theme.divider2`), then content. This is the
default container for a settings-style section.

**Grouped list** — a tinted wrapper (`theme.secondary + '20'`, radius 16, `overflow: 'hidden'`)
holding rows of `[44×44 icon container @ radius 12] [title 16/600 + subtitle 14] [16px affordance]`,
split by 3px `theme.bg` dividers. See `about.tsx`.

**Wide button** — full-width, radius 8, `padding: 10`, icon 18 + label 16/600, background a
translucent token tint (`theme.overlay`, `theme.danger + '20'`).

**Icon + text in any button** — `flexDirection: 'row'`, centred, `gap: 6`, icon 18, label with
`includeFontPadding: false` (otherwise the label sits low beside the icon). The Settings buttons are the
reference. Size and shape stay per place: `AppError` keeps its 50px / radius 14 button, the warning notice
its gold-bordered one.

**Badge or notice** — a status (what a tap or a search did: found, updated, failed) is a `StatusBadge`; a
message that tells the user what to do (location off, not allowed, times outdated) is an `AppNotice`.

**Error and warning notices** — `AppError` (full screen: bordered card, tinted icon circle, optional
button) and `AppNotice` (inline: gold box, a 38px icon box with radius 12 and a `divider2` border, one text
without a title, no chips). Calls pass `type` and `variant` even when they are the default, so the code says
which notice shows. `type="warning"` (default) is the gold box;
`type="error"` the same box in red, `danger` with `dangerSoft` text, for something that really failed;
`type="info"` a grey box. `variant="static"` (default) is only the message; `variant="link"` makes the whole notice tappable
and ends in `rightIcon`, by default the gear (the tint at 0.7); `variant="button"` adds a full-width button with
`buttonText` and `buttonIcon` that locks and shows a spinner while `loading`. Failure texts say the data was not
downloaded (sq "… nuk janë shkarkuar. Kontrollo lidhjen e internetit."). Only one app-wide notice shows at a time: `useAppNotice` picks it.

**Badge** — `StatusBadge` (round icon on the left, text on the right, optional `rightIcon`, thin border, a full
pill also on two lines). `type="success"`: a solid `theme.green` circle with a white bold check, text and border
`leafGreen`; `type="warning"`: `accent`, the alert sign; `type="error"`: `danger`, a soft circle with the close sign;
`type="info"` (the default): `textSecondary`, the info sign. `color` replaces the text and border colour (Qibla's
own colour, also for the solid circle), `iconColor` the circle and the default sign. Wrapped text gets a bigger
circle and 12px around (18 on the right); the icon grows with its circle. The inner spacing, border and
radius are set only in the component: `style` is for outer margins and colours, `textStyle` for the font
(default 12/500; `size` `sm`, `md` or `lg` next to 12, 14 or 16 px text). Not for anything tappable: that's a chip.

The three keep one design and let every part change. Prop names and order: `type`, `icon`, `iconColor`,
`message`, `color`, `textStyle`, `buttonText`, `buttonIcon`, `buttonColor`, `rightIcon`, `loading`, `onPress`,
`style`; each has only the ones it uses. `type` gives the default colours and icon, with one meaning everywhere:
`success` green, `warning` gold, `error` red, `info` grey (AppError has no type: it is red). `icon`, `buttonIcon`
and `rightIcon` take any icon component, drawn by the screen at its own size and colour:
`icon={<Ionicons name="calendar-outline" size={11} color={theme.textSecondary} />}`.

**Chip / preset** — fixed height 30–34, radius = half height, `borderWidth: 1`. Selected:
`backgroundColor: theme.primary + '20'`, `borderColor: theme.primary`, label `theme.primary`.
Unselected: `theme.card` fill, `'transparent'` border. In bottom sheets (Quran settings, prayer
notification) selected chips and rows use `theme.overlayLight` fill, `theme.accent` border and label.

**Icon button** — `Pressable` + `globalStyles.iconButton` + `HIT_SLOP_8` +
`pressed && { backgroundColor: theme.pressed }`.

**No confirmation label on copy and share** — the buttons stay as they are after a tap, like the
Quran ayahs: Android shows its own clipboard preview, and the share sheet is its own feedback.

**Bottom sheet** — `ModalSheet` with a `size` key from its ratio map (`xs` 0.20 → `full` 0.99).

## Icons

`@react-native-vector-icons` static imports. MaterialDesignIcons carries structure and tab bar
(filled when focused, `-outline` when not); Ionicons and Feather appear for close, refresh,
calendar, info, share, check. Sizes: **16** affordance/inline · **18** share, tracking · **20–22**
row icons · **24** header and control icons · **32–36** feature tiles · **40** banner · **80**
empty/error state.

## Interaction & motion

`TouchableOpacity` with `activeOpacity`: **0.3** rows and list items, **0.6** text links,
**0.7** whole cards. Motion is restrained — Reanimated `withTiming` at 250ms (bottom sheet open/close),
150ms (snap back). Haptics (`Haptics.ImpactFeedbackStyle.Medium`) confirm settings changes.

## Using the frontend-design skill

Load `frontend-design` for **hierarchy, spacing, layout and copy judgement** — what to emphasize,
how to structure a screen, how to word a label or an empty state.

**Override it wherever it suggests choosing fonts, palettes, or an aesthetic direction.** Those are
fixed by this document. Its advice to avoid templated defaults applies to *layout and content*
decisions, not to the token system — matching the existing app is the goal here, not distinction.

## Known inconsistencies

Pick one of the existing idioms rather than adding a third; don't refactor these unasked.

1. The card shadow is defined three times — `AppCard`, `globalStyles.cardShadow`, and hand-copied
   in `HolidaysCard`. `AppCard` doesn't use the shared constant. For new cards, use `AppCard`.
2. Two card idioms coexist: `AppCard` (`theme.card`, shadowed) and the tinted grouped list in
   `about.tsx` (no shadow, not in `globalStyles`). Use `AppCard` unless building a grouped list.
3. `globalStyles.headerCard` + `headerRow`/`headerText`/`headerIcon` is the shared Extras header:
   gradient (`linear-gradient(160deg, ${color}40 0%, ${theme.card} 70%)`), left/right borders in the
   screen colour, title + subtitle on the left, a 56px tinted MDI icon circle on the right. Every
   Extras screen uses it; stacked headers (Ramazani, Holidays) add `headerDivider` and set their tighter padding in one local style.
