# Design system (T-009, draft 1)

The one design system for every Home Hub app: tokens, components, layouts for the four sizes, icons, accessibility
and writing rules. It serves rules U-1…U-8, L-1…L-9, X-1…X-5 and W-1…W-3 ([../RULES.md](../RULES.md)).

> **Status:** revision 2 (owner colours, glass, verifier notes), 2026-12-14. Draft 1 passed verification with notes. Awaiting independent verification (P-5) and the owner's approval
> of the preview (PLAN 3.3). Nothing in the app uses it yet; the Design-system engineer builds `design/` from it in
> Phase 1 (PLAN 4.1). No app code was changed.

## Open the preview

[`design/preview.html`](../../design/preview.html) is one self-contained page: colours with live contrast numbers,
type, spacing, every component in its states, the Diet landing page at 390, 820 and 1280 px, Training in the dark
theme, the Today widget grid and a paywall. Open it in any browser (no server needed). All sample content is made up.

## Files

| File | What it is |
|---|---|
| [`design/looks.css`](../../design/looks.css) | Component skins for the three looks, copied into the preview and the Today mockup by the build. |
| [`design/tokens.json`](../../design/tokens.json) | **Source of truth.** Every colour, size, radius, shadow, duration, breakpoint and grid value. |
| [`design/tokens.css`](../../design/tokens.css) | Generated CSS custom properties. Never edit by hand. |
| [`tools/design/build_tokens.py`](../../tools/design/build_tokens.py) | Builds `tokens.css`, measures every allowed colour pair, writes the contrast table into [colour.md](colour.md) and the inline tokens into the preview. Exits 1 if any pair fails X-1. |
| [`design/preview.html`](../../design/preview.html) | The preview for the owner. Its token block is generated; the rest is hand-written. |

After changing `tokens.json`: `python3 tools/design/build_tokens.py` (or `--check` to measure only).

## Pages

| Page | Covers |
|---|---|
| [principles.md](principles.md) | What "calm, clear, consistent" means here; the ten principles |
| [colour.md](colour.md) | Neutrals, semantic tokens, the 12 app accents, the dark theme, the measured contrast table |
| [glass.md](glass.md) | The glass material for bars, sheets and popovers: tokens, worst-case contrast, fallbacks, phone limits |
| [type.md](type.md) | Font choice and licence, the type scale, Larger text, numbers, wrapping |
| [foundations.md](foundations.md) | Spacing, radius, elevation, motion, touch targets, safe areas, z-order |
| [layout.md](layout.md) | The four sizes, navigation per size, the right panel, the widget grid and sizes |
| [components.md](components.md) | Controls: button, icon button, field, select, toggle, segmented control, chip, Me / partner switch |
| [components-surfaces.md](components-surfaces.md) | Card, list row, tabs, sheet, dialog, toast, empty state, progress, widget frame |
| [components-navigation.md](components-navigation.md) | App bar, bottom bar, rail, sidebar, paywall card, basic-version notice |
| [icons.md](icons.md) | The icon set (Lucide, ISC), sizes, the app icons, what is not allowed |
| [accessibility.md](accessibility.md) | X-rules in practice, keyboard, screen readers, motion, testing |
| [writing.md](writing.md) | Voice, words, numbers and units, errors, buttons |
| [looks.md](looks.md) | The three looks (Quiet precision, Almanac, Daylight): what each is, where its values live, banner styles, contrast |
| [today.md](today.md) | The Today mockup (T-201): banner, Now card, rings, Smart Stack, the add sheet, the 19 widgets, edit mode, navigation; parity table in [today-parity-1.md](today-parity-1.md) and [today-parity-2.md](today-parity-2.md) |

## How to use the tokens

```html
<html lang="en" data-theme="light" data-app="diet" data-size="compact" data-text-size="default">
```

| Attribute | Set by | Values |
|---|---|---|
| `data-theme` | the door (Training: `dark`, every other door: `light`) | `light`, `dark` |
| `data-app` | the door, or a component showing another app (a widget, a notice) | `today` … `clock` |
| `data-size` | the shell, from its own width (`ResizeObserver`, L-1) | `compact`, `medium`, `expanded`, `large` |
| `data-text-size` | Settings, "Larger text" (per device) | `default`, `large` |

Put `data-theme` and `data-text-size` on `<html>` and `data-app` on the same element as `data-theme` or below it:
token values that use `var()` are resolved where they are declared.

Components use only semantic tokens (`--color-surface`, `--color-accent`, `--type-body-size`, `--space-4`,
`--radius-lg`, `--shadow-1`, `--motion-base`). Neutral and night ramps and `--app-*` values are for the token
file only (U-2).

## What changed from today's apps

Revision 2 follows the owner's "like Apple's own apps" direction: vivid system-style colours, Apple's text styles
and patterns, neutral glass. Draft 1's darkened tones were dropped ("they look cheap").

| App | Today | New | Why |
|---|---|---|---|
| Every app | many palettes, solid tinted bars | grouped grey `#F2F2F7` with white cells, vivid accents, glass bars and sheets | owner, revision 2 ([native-feel.md](native-feel.md)) |
| Diet | tomato `#BE3C1E` on cream | system orange `#FF8D28` (text `#B94E00`) | owner: orange/tomato family, vivid |
| Training | dark, lime `#C6F24E` | dark (black, `#1C1C1E` cells), Fitness lime `#B6F23E` | kept dark (U-4), Fitness-style |
| To-Do | dark, coral `#D9786E` | light, system red `#FF383C` (text `#D41329`) | only Training is dark; vivid |
| Schedule and Calendar | violet, orange | both system indigo `#6155F5` | owner: Calendar shares Schedule's colour |
| Grocery | amber `#F5B83D` | system green `#34C759` (text `#00812F`) | owner: green family |
| Budget | green `#34C98F` | system yellow `#FFCC00` with dark text (text `#976400`) | owner: gold/yellow family |
| Pledge | magenta `#E85BD6` | mint `#00C8B3` with dark text (text `#007D6E`) | owner: calm, cool; teal is too close to Clock |
| Skin | pink `#FF7AB6` | rose pink `#F2389A` (text `#CC1278`) | Apple's pink is too close to To-Do red |
| Chores | purple `#B26BFF` | system purple `#CB30E0` | vivid |
| Clock | dark, cyan `#38D0F0` | light, system cyan `#00C0E8` with dark text | only Training is dark; still blue-cyan (owner) |
| Today | (none) | system blue `#0088FF` (text `#1C65E0`) | Today needs its own colour |
| Anusha's pink variant of Diet | `#A33A5E` | the partner avatar colour `#9C3D6B` | one accent per app; people are told apart by name and avatar (U-8) |
