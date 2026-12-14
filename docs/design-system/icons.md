# Icons

## The set: Lucide

| | |
|---|---|
| Set | **Lucide** (lucide.dev), version pinned per release (the preview uses 0.460.0) |
| Licence | **ISC**; parts derived from Feather Icons (**MIT**). Both allow commercial use and modification. The copyright and permission notice must travel with copies: it sits in a comment next to the preview's sprite and goes into `LICENSES/lucide.txt` when the Phase 1 sprite is built (THIRD-PARTY.md already lists Lucide and asks for this). No on-screen credit needed. |
| Why | Already used by the current app; about 1,500 consistent 24 px outline icons; good coverage for food, fitness, money and home; actively maintained. |
| Delivery | One SVG sprite of only the icons we use (`design/icons.svg`, architecture page 6.3), referenced with `<use href="#i-name">`. No icon font, no CDN script at run time. |

## Drawing rules

- 24 × 24 grid, outline, `stroke: currentColor`, **stroke width 1.75** (2 on 32 px icon tiles), round caps and
  joins, no fill: close to the regular weight of Apple's symbols next to 17 px text. We never use SF Symbols.
- Sizes: 24 px in navigation, icon buttons and empty states; 20 px inside buttons, fields, rows and widget
  headers. Never smaller than 16 px.
- Colour comes from the text colour of the element (`ink`, `ink-2`, `accent-ink`, `on-accent`); icons never get
  their own colour token.
- Decorative icons next to text get `aria-hidden="true"`; an icon-only button gets `aria-label` (X-4).

## App icons (in the interface)

| App | Icon | App | Icon |
|---|---|---|---|
| Today | `house` | Budget | `wallet` |
| Training | `dumbbell` | Skin | `sparkles` |
| Diet | `apple` | Chores | `spray-can` |
| To-Do | `circle-check-big` | Pledge | `flag` |
| Schedule | `calendar-clock` | Calendar | `calendar-days` |
| Grocery | `shopping-basket` | Clock | `alarm-clock` |

Home-screen icons (manifest PNGs) are separate artwork: the same glyph, white or dark on the app's accent, with
a maskable safe zone. They are made in the per-app landing step (PLAN 3.6) and must be original (G-3).

## Common icons

`plus` add · `x` close and remove · `check` done · `chevron-right` opens · `chevron-down` select · `arrow-left`
back · `search` · `settings` · `ellipsis` more · `panel-right` right panel · `lock` not owned · `bell` reminders ·
`circle-check` success toast · `circle-alert` error · `triangle-alert` warning · `info` · `trash-2` delete ·
`pencil` edit · `droplet` water · `utensils` meal · `cooking-pot` cook · `chef-hat` recipe · `package` pantry ·
`chart-column` progress · `history` · `target` goals · `scan-barcode` scan · `camera` photo · `play` start ·
`layout-grid` widgets · `users` shared · `sun` today (inside an app).

## Not allowed

- **Emoji** anywhere in navigation, buttons, labels, toasts or empty states (U-5). Characters such as ✓ ★ × ↗ ⚠ in
  text are emoji or symbols for this rule: use the icon.
- **Up/down stepper arrows** on numbers, and `chevron-up`/`chevron-down` pairs that act as a stepper (U-6). A single
  `chevron-down` that opens a select or disclosure is fine.
- Icons from a second set, filled and outline styles mixed, or brand logos (G-3).
- An icon as the only way to tell status apart: add a word.
