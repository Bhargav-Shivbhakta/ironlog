# Foundations: space, shape, elevation, motion

All values are tokens in [`design/tokens.json`](../../design/tokens.json).

## Spacing (4 px grid)

| Token | px | Typical use |
|---|--:|---|
| `space-half` | 2 | Segmented track padding, hairline gaps |
| `space-1` | 4 | Icon to text in a small control, label to field |
| `space-2` | 8 | Between chips and small buttons; vertical row padding |
| `space-3` | 12 | Between cards in a column; icon to text in a row |
| `space-4` | 16 | Card padding; phone gutter |
| `space-5` | 20 | Button side padding; sheet padding |
| `space-6` | 24 | Dialog padding; tablet gutter; between sections in a card |
| `space-8` | 32 | Laptop gutter; between page sections |
| `space-10`, `-12`, `-16`, `-20` | 40, 48, 64, 80 | Page-level spacing |

Gutters by size: Compact 16, Medium 24, Expanded and Large 32 (`--layout-gutter`, set by `data-size`).

## Radius

| Token | px | Use |
|---|--:|---|
| `xs` | 6 | Small marks, chart bars |
| `sm` | 8 | Row icon tiles, selected segment, small app mark |
| `md` | 12 | Buttons, fields, segmented track, toasts, app mark |
| `lg` | 18 | Cards, inset grouped list sections, notices |
| `xl` | 24 | Widgets, dialogs, paywall card, glass panels and menus |
| `sheet` | 34 | Inset sheets (all corners) |
| `full` | 999 | Chips, pills, avatars, toggles, status labels |

**Concentric corners:** an inner shape's radius is the outer radius minus the padding between them (use the
nearest token). Rows are at least 60 px (`--layout-row`); separators are 0.5 px hairlines (`--layout-hairline`).

## Elevation

| Level | Light | Dark | Use |
|---|---|---|---|
| 0 | none | none | Things that sit on the page |
| 1 | soft 1 px shadow and hairline | hairline | Cards, lists, widgets, the active nav item |
| 2 | 6–16 px soft shadow | deeper shadow and hairline | Menus, toasts, the paywall card |
| 3 | 18–44 px shadow | deep shadow and hairline | Sheets, dialogs |

In dark, raised things also use a lighter surface (`surface` → `raised`), because shadows barely show on black.

## Motion

| Token | ms | Use |
|---|--:|---|
| `motion-instant` | 80 | Colour change on press |
| `motion-fast` | 140 | Hover, button press, border colour |
| `motion-base` | 220 | Toggles, segment switch, toasts, fades |
| `motion-slow` | 320 | Ring and bar value changes, panel show and hide |
| `motion-sheet` | 380 | Sheets entering |

Easing: `ease-standard` `cubic-bezier(0.2, 0, 0, 1)` for most changes, `ease-enter` `cubic-bezier(0.32, 0.72, 0, 1)` (the soft stop of iOS sheets) for
things arriving, `ease-exit` for things leaving (leaving is about 20 % faster than arriving).

**Reduced motion** (`prefers-reduced-motion: reduce`): `--motion-distance` becomes 0, so nothing slides or
scales, and durations become 1–120 ms fades. Spinners slow right down. Nothing in the app flashes.
`--motion-distance` multiplies every movement (`translateY(calc(100% * var(--motion-distance)))`), so one token
switches movement off everywhere.

## Touch targets

- Every tappable thing is at least **44 × 44 px** (`--touch-min`, X-3). Buttons and fields are 48 tall
  (`--control-height`); small buttons, chips, tabs, segments and icon buttons are 44 (`--touch-min`). There is no
  smaller control height (the old `control.height-s` 36 was removed).
- Toggles draw a 32 px track inside a 52 × 44 box; list rows are at least 56 px tall and the whole row toggles.
- Keep at least 8 px between separate targets.
- Nothing works only on hover; hover is an extra.

## Safe areas

`--safe-top`, `--safe-right`, `--safe-bottom`, `--safe-left` are `env(safe-area-inset-*)`. Door pages use
`viewport-fit=cover`.

- The app bar adds `--safe-top` above itself; the bottom bar and bottom sheets add `--safe-bottom` below their
  content, so they sit on the screen edge and nothing hides under the home bar (L-7).
- Bars that stick to the bottom (Save workout) dock to the edge, above the bottom bar when there is one, never
  floating mid-screen (DESIGN.md).
- Toasts sit `space-6` above the bottom bar plus the safe area.

## Z-order

`base` 0, `sticky` 10, `nav` 20, `panel` 30, `sheet` 40, `dialog` 50, `toast` 60. A toast always shows above an
open sheet.
