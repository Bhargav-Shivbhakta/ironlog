# Layout: the four sizes and the widget grid

## The sizes (L-1, L-2)

The shell measures **its own width** (not the device) and sets `data-size` on the root. Components inside use
container queries (L-4), so a widget or a card adapts to the space it actually has.

| Size | Width | Navigation | Content | Details open as | Widget grid |
|---|---|---|---|---|---|
| **Compact** | < 600 | bottom bar: four main + More | one column | bottom sheet | 4 columns, gap 12 |
| **Medium** | 600–1023 | side rail (88 px) | two columns | side sheet (420 px) | 8 columns, gap 16 |
| **Expanded** | 1024–1439 | sidebar (264 px) | card columns, plus a right panel (340 px) the person can show or hide | side sheet, panel or dialog | 12 columns, gap 16 |
| **Large** | ≥ 1440 | sidebar | as Expanded, content capped at 1200 px and centred | as Expanded | 12 columns, gap 20 |

Same features at every size (L-5): every item in the sidebar is reachable from the bottom bar's More sheet or the
rail's More. Nothing has a fixed page width; every width from 320 to 2560 px works and nothing scrolls sideways
(L-3, L-6). Wide tables scroll inside their own box; a tab bar that doesn't fit scrolls inside itself.

## Navigation per size

| | Compact: tab bar | Medium: rail | Expanded and Large: sidebar |
|---|---|---|---|
| Items | 4 main + More, and Search at the end | the app mark, 4–6 items, More | app name, every section, "Other apps", settings |
| Item | icon in a 56 × 32 pill over a 13 px label | the same, stacked | icon and 16 px label in a 44 px row |
| Active | pill on `raised` with `shadow-1`, label in accent `ink` | the same | row on `raised` with `shadow-1`, text in accent `ink` |
| Background | floating glass capsule 8 px above the bottom edge | floating glass panel | floating glass panel |
| Safe area | sits above `--safe-bottom` | — | — |

This is how "the navigation takes the colour of the open app": the glass stays neutral, as Apple's does
([glass.md](glass.md)); the app mark, the active item and the one primary action carry the app's colour. Inside the
Today/Hub door, opening an app switches `data-app`, so those change with it (motion-base fade).

### The right panel (Expanded and Large)

- Shown or hidden with the panel button in the app bar (`panel-right` icon, `aria-pressed`), remembered per device.
- Holds extras for the screen: Cook together, the last 7 days, a basic-version notice. It never holds the only
  way to reach a feature; when hidden, its content is still reachable in its own screen (L-5) and the main area
  takes the space.
- Below 1024 px it does not exist; its content lives in the screen or in a sheet.

### App bar

Glass over the content, which scrolls under it. Compact: 56 px plus the safe area; title (`title-2`, one line) with a footnote line under it (date or context),
trailing icon buttons, and the Me / partner switch. Medium and up: 64 px, title grows to `title-1`. Back is a
leading icon button with `aria-label="Back"`. Details in [components-navigation.md](components-navigation.md).

## Landing pages

Each app's landing page is its own widget at size L, with its main actions, as the first screen (L-9).

| Diet landing | Compact | Medium | Expanded |
|---|---|---|---|
| Arrangement | hero, next meal, water, quick add, today's meals, basic notice | hero across; next meal and water; quick add and today's meals | hero across; next meal and water; quick add; today's meals; right panel: Cook together, last 7 days, notice |
| Other apps (DIET-003) | in More | in More | sidebar: Grocery, Training, Skin |

## The widget grid (L-8, W-1, W-3)

- Columns: 4 / 8 / 12, chosen by **the grid's own width** so a cell never gets smaller than about 75 px: 4 under
  640 px, 8 from 640, 12 from 1100. On a 1280 laptop with the right panel hidden the grid has 8 columns; with it
  open, about 600 px are left and the grid has 4.
- **Open question for the owner:** L-8 says 12 columns at Expanded. Keeping 12 (or 8) with the panel open makes
  cells about 60 px and widgets clip. Options: (a) as above, columns follow the grid's width; (b) Today hides the
  right panel by default at Expanded; (c) a narrower Today panel. The preview shows both laptop states.
- Cells are square: row height = column width (`grid-auto-rows` from `100cqi`).
- Sizes: **S 2 × 2, M 4 × 2, L 4 × 4.** On a 390 px phone: S 173 × 173, M 358 × 173, L 358 × 358.
- Each size shows more: S one number and one action, M the number plus detail (macros, the next items), L the
  Inside a size, a widget also fills the space it really has: extra rows (meals, agenda items, tasks, exercises,
  list items) appear as the widget's own height grows (container height queries in `em`, so they also follow Larger
  text), and nothing is ever cut off: a row only appears when it fits.
  detail plus actions (next meal, quick add, the whole agenda).
- `grid-auto-flow: dense` fills gaps; the saved order still decides placement (layouts per size class, W-3,
  W-OPEN-1).
- A widget for an app the person doesn't own shows the app name, one line, and a "Get" button that opens its
  paywall.

## Breakpoint tokens

CSS can't use custom properties in media queries, so the four sizes are set as `data-size` by the shell and the
widths are also exported as `--bp-*-min` for scripts. Container queries use the literal values 600 and 1024.
