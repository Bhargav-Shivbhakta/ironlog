# Motion

Reference: `design/nav-mockup-v2.html`. Every screen in it is live, and the tokens are at the end of its stylesheet.
Status: proposal, waiting for the CEO's OK.

## Principles

- Motion answers a person's action. Nothing moves on its own except the Jarvis glow while it listens.
- The motion is short and gentle, and it settles without a visible bounce. Apple's "smooth" spring is the default; "snappy" (about 1% overshoot) is used only for things that pop open.
- Things that open move into place. Things that close leave faster than they came, with an ease-in curve and no spring.
- Only `transform`, `opacity`, `width`, `grid-template-rows` and colour animate. Never layout jumps.

## Easings (CSS tokens)

| Token | Curve | Used for |
|---|---|---|
| `--ease-smooth` | Critically damped spring as `linear()` (no overshoot) | Sheets, the rail, folding, page changes |
| `--ease-snappy` | Spring with damping 0.82 as `linear()` (overshoot 1.1%) | Popovers, Search, the hover highlight, a tab icon on select |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | Hover colours, fades, tooltips |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | Everything that closes |

## Durations and what moves

| Interaction | Duration | What moves |
|---|---|---|
| Hover colour (buttons, rows, menu items) | 120 ms | Background or brightness only. Menu items switch in 60 ms, like macOS |
| Press | 90 ms | Scale to 0.96 (buttons) or 0.985 (rows), back on release |
| Sidebar hover highlight | 240 ms, snappy | One rounded highlight glides to the row under the pointer, with a soft light that follows the cursor inside it. When the pointer enters the sidebar, it appears on that row without gliding |
| Tooltip (rail icons) | 350 ms delay, 150 ms in | Fades in and moves 4 px from the icon; hides as soon as the pointer leaves |
| Fold a group | 300 ms, smooth | The group's rows collapse in height and fade (fade takes 60% of the time). The disclosure chevron turns 90°. The chevron is only visible on hover or keyboard focus |
| Sidebar ⇄ icon rail | 380 ms, smooth | The sidebar width (256 ⇄ 60) and the content's left edge move together. Labels and the clock fade in the first 60% |
| Rail peek (resting on empty rail for 600 ms) | 380 ms, smooth | The sidebar opens over the content with a shadow, and closes when the pointer leaves |
| Profile menu | 240 ms in, snappy; 160 ms out | Opacity, plus scale from 0.96 |
| Search (Ctrl K) | 300 ms in, snappy; 160 ms out | Scale from 0.96 and 8 px down, plus a backdrop fade |
| Phone sheet | 460 ms in, smooth; 300 ms out | Slides from the bottom edge, with a scrim fade |
| Phone tab change | 260 ms | The new page fades in from 6 px lower. The tab's colour changes over 220 ms, and its icon grows from 0.88 |
| Select a sidebar app | 120 ms | The selection and the nav colour switch to the app's colour. The page content fades in from 6 px lower over 260 ms |
| Jarvis glow | Continuous while listening | The edge glow; it fades to 35% for the result card |

## Reduced motion (`prefers-reduced-motion: reduce`)

- No movement: highlight glide, folding, the rail and tab icons change at once.
- Popovers, Search, sheets and pages use a short fade only (120–160 ms), with no scale and no slide.
- The Jarvis glow is drawn without animation. Listening is still shown by the live words.

## Pointer and keyboard

- Hover states are subtle: a 4–6% darker fill in light mode, 6–9% lighter in dark. There is no lift and no shadow on hover.
- Keyboard focus is a 2 px ring in the system blue, inset on rows. It shows only for the keyboard (`:focus-visible`).
- On touch screens, hover effects don't apply. Rows are 44 px on the phone; laptop rows are 28–32 px, for a pointer only.
