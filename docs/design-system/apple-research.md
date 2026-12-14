# Research: how Apple's own apps look (for the "native feel" direction)

Owner direction (2026-12-14): Home Hub must feel like Apple's built-in apps. This page records what Apple's
published Human Interface Guidelines (HIG) say, checked on 2026-12-14, and what it means for us. We follow the
published patterns; we don't use Apple's proprietary assets (SF Symbols, logos, app icons, screenshots).

## 1. Liquid Glass (Apple's current material)

- **Glass is only for the controls-and-navigation layer** that floats above content: tab bars, sidebars,
  toolbars, nav bars, sheets, popovers, menus, floating buttons. **Never for content** (cards, list cells,
  app backgrounds). Exception: a slider or toggle knob turns to glass while being dragged.
- **Use it sparingly**; limit it to the most important functional elements.
- Two variants: **regular** (blurs and adjusts brightness behind it; used for most bars, and anything with a
  lot of text like sidebars, alerts, popovers) and **clear** (very see-through; only over photos and video,
  with a 35% dark dimming layer if the content behind is bright).
- Glass has no colour of its own; it takes colour from what's behind. **Tint only the one primary action**
  (for example a Done button gets the accent as its glass background); never tint many controls.
  Icons and labels on small glass bars are monochrome (dark over light content, light over dark).
- **Scroll edge effect**: content that scrolls under a bar is blurred and faded near the bar so labels stay readable.
- Sheets: bigger corner radius; half-height sheets are **inset from the screen edges** so content peeks around
  them; at full height they become more opaque.
- **Concentric corners**: inner shapes' radii follow their container's (and the device's) curve.
- Lists, tables and forms: **taller rows, more padding, larger section corner radius**; section headers in
  **title-style capitals, not ALL CAPS**.
- Tab bar can **shrink when scrolling down** and come back when scrolling up. Search sits as its own item at
  the trailing end of the tab bar on iPhone; top-right toolbar on iPad.
- Tab bar becomes a **sidebar** on iPad/Mac; split views with an optional **inspector** panel on the right
  (matches our laptop right panel).
- Toolbar actions are **grouped** (related buttons share one glass background), icons instead of text for
  common actions, and **every icon has an accessibility label**.
- Must adapt to **Reduce Transparency** and **Increase Contrast** settings (web: `prefers-reduced-transparency`,
  `prefers-contrast: more`).

## 2. Colour

Apple's system colours are vivid by default and have a darker **increased-contrast** version of each, used when
the person turns on Increase Contrast. Apple's guidance: supply light, dark and increased-contrast versions of
every custom colour; use colour sparingly on glass; don't use colour alone to carry meaning.

| Colour | Default light | Default dark | Increased contrast light | Increased contrast dark |
|---|---|---|---|---|
| Red | 255,56,60 | 255,66,69 | 233,21,45 | 255,97,101 |
| Orange | 255,141,40 | 255,146,48 | 197,83,0 | 255,160,86 |
| Yellow | 255,204,0 | 255,214,0 | 161,106,0 | 254,223,67 |
| Green | 52,199,89 | 48,209,88 | 0,137,50 | 74,217,104 |
| Mint | 0,200,179 | 0,218,195 | 0,133,117 | 84,223,203 |
| Teal | 0,195,208 | 0,210,224 | 0,129,152 | 59,221,236 |
| Cyan | 0,192,232 | 60,211,254 | 0,126,174 | 109,217,255 |
| Blue | 0,136,255 | 0,145,255 | 30,110,244 | 92,184,255 |
| Indigo | 97,85,245 | 109,124,255 | 86,74,222 | 167,170,255 |
| Purple | 203,48,224 | 219,52,242 | 176,47,194 | 234,141,255 |
| Pink | 255,45,85 | 255,55,95 | 231,18,77 | 255,138,196 |
| Brown | 172,127,94 | 183,138,102 | 149,109,81 | 219,166,121 |

Greys (light / dark): systemGray6 242,242,247 / 28,28,30 is the grouped background family; white cells on it
in light mode, #1C1C1E-family cells on black in dark mode.

**What this means for us:** vivid hues for fills, rings, icons, tints and selected states; where small text must
sit on the colour or be coloured, use the **increased-contrast** version (or dark text on yellow/mint/teal/cyan)
so we still meet X-1. Never muddy the main colour.

## 3. Type

- System font on Apple devices is SF Pro, reached on the web with `-apple-system, BlinkMacSystemFont, system-ui`;
  the system adjusts tracking at every size by itself. Elsewhere we fall back to Inter/Noto.
- iOS default (Large) text styles: Large Title 34/41, Title 1 28/34, Title 2 22/28, Title 3 20/25,
  Headline 17/22 semibold, Body 17/22, Callout 16/21, Subhead 15/20, Footnote 13/18, Caption 1 12/16,
  Caption 2 11/13. Apple's minimum is 11 pt; **ours stays 13 px (X-2)**, so Caption 1 and 2 become 13.
- Default body 17 pt matches our X-2. The person's text-size setting (Dynamic Type) should scale everything:
  our "Larger text" option is the web stand-in.

## 4. Proposed app colours (vivid, Apple-system style)

| App | Hue | Main (fills, rings, icons) | Text-safe version | Note |
|---|---|---|---|---|
| Today | Blue | 0,136,255 | 30,110,244 | the "home" blue |
| Training | Green (dark theme) | 48,209,88 or a Fitness-style lime | dark theme, so bright works | only dark app |
| Diet | Orange | 255,141,40 | 197,83,0 | food, warm |
| To-Do | Red | 255,56,60 | 233,21,45 | like a reminder |
| Schedule + Calendar | Indigo | 97,85,245 | 86,74,222 | Calendar shares Schedule's colour (owner) |
| Grocery | Green | 52,199,89 | 0,137,50 | fresh produce (owner) |
| Budget | Yellow / gold | 255,204,0 | 161,106,0 (and dark text on yellow) | money gold (owner) |
| Skin | Pink | 255,45,85 | 231,18,77 | |
| Chores | Purple | 203,48,224 | 176,47,194 | |
| Pledge | Teal | 0,195,208 | 0,129,152 (dark text on teal fills) | calm, cool (owner) |
| Clock | Cyan | 0,192,232 | 0,126,174 | |

To be checked for contrast by the build script and judged by the owner in the preview.

## Sources

- [HIG: Materials](https://developer.apple.com/design/human-interface-guidelines/materials.md)
- [HIG: Color](https://developer.apple.com/design/human-interface-guidelines/color.md)
- [HIG: Typography](https://developer.apple.com/design/human-interface-guidelines/typography.md)
- [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass.md)
