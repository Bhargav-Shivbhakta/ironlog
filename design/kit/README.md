# UI kit (PLAN 4.1 and 4.5)

The shared components and the widget framework, built once from the 16 approved widget mockups and `design/today-mockup.html`.
Nothing is redrawn: the CSS is lifted verbatim (`tools/design/extract_kit.py`), split by job; the files here are now the source.

## What exists

| File | Content |
|---|---|
| `index.css` | One link for a page: tokens (three looks, sizes, Larger text) → components → glue → `../looks.css` skins |
| `base.css` `controls.css` `surfaces.css` `overlays.css` `widgets.css` `shell.css` `revisions.css` | Extracted (revisions = the final-revision overrides of the shared parts: capsule buttons, `--d`/`--fs` rings, edit badges, widget rows, tiles): type; button (5 kinds, small, block, loading, disabled), icon button, field, select, toggle, segmented, stepper, chip; card, list row, status, tabs, empty, ring, bar, meter, notice, avatar; glass, sheet, dialog, toast, menu; widget frame, S/M/L, grid 4/8/12, container-height rows; app bar, bottom bar, rail, sidebar |
| `dark.css` `dark-auto.css` `build_dark_auto.py` | Dark mode for every app and look: `data-theme` on `<html>`: `light`, `dark` or `auto` (auto follows the system). Tokens only; Daylight gets navy night neutrals and a dimmed sky. `dark-auto.css` is generated: `python3 design/kit/build_dark_auto.py` after changing tokens.css, looks.css or dark.css |
| `glue.css` | New: sheets and toast on a real viewport (the mockups drew them inside a scaled frame), Wide 8×4 and Tall 4×8, widget states, rows for small cells (`h100`–`h140`), page-scroll shell |
| `icons.svg` | 167 icons: 130 Lucide (ISC) + 37 food and diet icons from Tabler Icons 3.59.0 (MIT, Copyright (c) 2020-2026 Paweł Kuna, source `icons-tabler.svg`), built by `tools/design/build_sprite.py`, no up/down arrow icons |
| `kit.html` `kit.js` `kit-widgets.js` `page.css` | The kit page: every component in every state, sheets, dialog, toast, widget grid with five demo widgets and the four states |
| `../../core/ui/` | `size.js` (shell size classes, grid columns), `toast.js` + `toast-timer.js`, `sheet.js`, `dialog.js`, `icon.js`, `root.js` |
| `../../core/widgets/` | `layout.js` (sizes, dense placement, row fit), `frame.js` (frame and states), `registry.js`, `grid.js` (lazy loading, retry, resize) |

Decisions: a toast lasts 7 s with an action (Undo, Retry) and 4 s without; it pauses on hover, focus and press, and gives back at least 1.5 s.
A toast sits above the bottom bar; with a phone sheet open it sits just above the sheet; with a side sheet open it centres in the space left of it.
On a 4-column grid (phone) only S, M and L exist, so Wide and Tall are drawn as Large (CEO, 2026-12-17); tablet and laptop keep Wide 8×4 and Tall 4×8.
`kit.html` loads all widgets at once (so the checks see them); `kit.html?lazy=1` uses the IntersectionObserver path.

## Run the tests

```
export NODE_PATH=$(npm root -g)
node --test core/ui/*.test.js core/widgets/*.test.js                     # 32+2 unit tests
node tools/test/ui-check.js design/kit/kit.html --widths 390,820,1440 --larger \
     --jobs tools/test/jobs/kit.json                                      # 3 looks x 3 widths x Larger text
node tools/test/kit.js                                                    # sheets, toast, grid, lazy load, states, edit (3 widths)
WIDTHS=390,1440 node tools/test/buttons.js design/kit/kit.html           # button colours from real pixels
```

## Not done / stubbed

- Real widget bodies (Step 5.2), real data (engines), the router and door pages (4.2, 4.6). The kit page uses made-up demo bodies.
- The right panel (Expanded) and the popover component have CSS but no JS yet. `.menu` (overlays.css) is the widgets' "more" menu; each widget places and closes its own.
- Layout saving per size class (`layouts/{compact,medium,expanded,large}`) waits for the Data engine; `layout.js` already computes placement.
- Drag-to-move in edit mode: only the Move and Size buttons exist (no keyboard-arrow handler yet).
- Dark mode: built (`dark.css`, `dark-auto.css`), but no Settings control sets `data-theme` yet; the shell still writes `light`.
- Fonts load from Google Fonts as in the mockups; self-hosting is a later step.
