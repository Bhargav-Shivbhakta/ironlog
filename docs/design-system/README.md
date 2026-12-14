# Design system (T-009, draft 1)

The one design system for every Home Hub app: tokens, components, layouts for the four sizes, icons, accessibility
and writing rules. It serves rules U-1…U-8, L-1…L-9, X-1…X-5 and W-1…W-3 ([../RULES.md](../RULES.md)).

> **Status:** draft by the Design lead, 2026-12-14. Awaiting independent verification (P-5) and the owner's approval
> of the preview (PLAN 3.3). Nothing in the app uses it yet; the Design-system engineer builds `design/` from it in
> Phase 1 (PLAN 4.1). No app code was changed.

## Open the preview

[`design/preview.html`](../../design/preview.html) is one self-contained page: colours with live contrast numbers,
type, spacing, every component in its states, the Diet landing page at 390, 820 and 1280 px, Training in the dark
theme, the Today widget grid and a paywall. Open it in any browser (no server needed). All sample content is made up.

## Files

| File | What it is |
|---|---|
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
| [type.md](type.md) | Font choice and licence, the type scale, Larger text, numbers, wrapping |
| [foundations.md](foundations.md) | Spacing, radius, elevation, motion, touch targets, safe areas, z-order |
| [layout.md](layout.md) | The four sizes, navigation per size, the right panel, the widget grid and sizes |
| [components.md](components.md) | Controls: button, icon button, field, select, toggle, segmented control, chip, Me / partner switch |
| [components-surfaces.md](components-surfaces.md) | Card, list row, tabs, sheet, dialog, toast, empty state, progress, widget frame |
| [components-navigation.md](components-navigation.md) | App bar, bottom bar, rail, sidebar, paywall card, basic-version notice |
| [icons.md](icons.md) | The icon set (Lucide, ISC), sizes, the app icons, what is not allowed |
| [accessibility.md](accessibility.md) | X-rules in practice, keyboard, screen readers, motion, testing |
| [writing.md](writing.md) | Voice, words, numbers and units, errors, buttons |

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

| App | Today | New | Why |
|---|---|---|---|
| Diet | tomato `#BE3C1E` on cream | the same tomato on the shared warm neutral | one background for every app (U-3); tomato kept exactly |
| Training | dark, lime `#C6F24E` | the same dark and lime | kept; in a light place (a Today widget) it uses olive `#47710A` |
| To-Do | dark, coral `#D9786E` | light; coral `#E0605F` fill with dark text, text in `#B3333A` | only Training is dark (U-4); coral with white text fails 4.5:1 |
| Clock | dark, cyan `#38D0F0` | light; ocean blue `#086B9A` | only Training is dark; cyan fails on white. Still blue, as the owner asked |
| Calendar | orange `#FF8A4C` | **teal `#0B7169`** | Diet, To-Do and Calendar were three reds and oranges within 15° of each other |
| Grocery | amber `#F5B83D` | honey `#B87F00` fill with dark text, text in `#8A5D00` | bright amber can't reach 3:1 against white for rings and selected states |
| Budget, Schedule, Chores, Pledge, Skin | bright tints | same hues, darkened until they pass | white text and coloured text must reach 4.5:1 |
| Today | (none) | blue `#2B5FD9` | Today needs its own accent for its navigation |
| Anusha's pink variant of Diet | `#A33A5E` | becomes the partner avatar colour `#9C3D6B` | one accent per app; people are told apart by name and avatar (U-8) |
