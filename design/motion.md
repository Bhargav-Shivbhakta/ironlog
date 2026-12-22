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

## Launch

Reference: `design/signin.html` (Screen: Launch and Warm start). Status: proposal, waiting for the CEO's OK.

The launch plays on the first open and on every cold start (the app was not in memory). A warm start (coming back from the background, or switching tabs back) shows the screen at once, with no animation. The ground is the icon's own ground (Sand in light, Night in dark), so the home-screen icon seems to open into the screen.

| Time | What moves |
|---|---|
| 0 ms | The ground is already on screen (it matches the static launch screen, so there is no flash) |
| 0–440 ms | The wren mark draws in: the outline of the body and the cocked tail is traced, ease-out |
| 240–560 ms | The body and tail fill in (opacity), and the outline fades away from 440 ms |
| 380–520 ms | The beak appears (opacity, scale from 0.5 across) |
| 400–620 ms | The wing settles 14 px into place |
| 460–600 ms | The eye opens (scale from 0) |
| 560–920 ms | The wordmark is revealed left to right (clip), with a 6 px slide, ease-out |
| 920–1100 ms | Hold |
| 1100–1300 ms | The lockup leaves: opacity to 0 and scale to 0.96, ease-in |
| 1140–1400 ms | Today (signed in) or Sign in (signed out) arrives: fades in from 6 px lower, 260 ms, as a page change |
| 1160–1400 ms | The ground fades out, ease-in |

- Total: 1.4 s. A tap anywhere skips it (120 ms fade).
- If Today is not ready at 1.4 s, the lockup stays still until it is, with no spinner. After 4 s the loading screen takes over (see Loading).
- Reduced motion: the lockup is shown whole at once and fades in over 160 ms, holds, then the ground fades out over 200 ms at 700 ms while the screen fades in. No drawing, no slide, no scale. Total 0.9 s.

## Loading

Reference: `design/states.html` (Screen: Loading). Status: proposal.

| Moment | What happens |
|---|---|
| 0–400 ms | Nothing changes. Most pages are ready before this, so most people never see a loader |
| After 400 ms | The loading screen fades in (220 ms): Wren idles in the middle, and a 3 px line runs along the top edge |
| Progress line | One 34%-wide segment sweeps across in 1200 ms, ease-in-out, looping only while loading. When the real progress is known, the line fills from left to right instead (`transform: scaleX`) |
| Tap Wren | A small hop and a tail wag, 600 ms; further taps are ignored until it ends |
| Once shown | It stays at least 300 ms, so it never flashes |
| After 4 s | One quiet line appears under Wren: "Taking a little longer than usual." |
| Done | The page fades in from 6 px lower over 260 ms, like a page change |

- Wren idles with the brand loop: a slow breath (3.6 s) and a blink now and then (5.5 s).
- Reduced motion: Wren is still. The line does not sweep; it fades between 35% and 100% over 1.6 s. A tap swaps Wren's eyes to happy for 900 ms, without moving.

## States and recovery

Reference: `design/states.html`. One pattern everywhere: Wren, a head, one line, one action.

| State | Wren | Timing |
|---|---|---|
| Offline | Idle | Listens for the connection to come back, and also checks every 15 s. When back: "Back online. Syncing your changes." with Wren's happy hop (600 ms), then the screen returns after 1.6 s |
| Server can't be reached | Thinking | Tries again after 10 s, then 30 s, then every 60 s, with the countdown shown |
| Crash, session expired, no access, 404 | Idle or thinking | No timers. The screen fades in over 220 ms |
| AI busy | Thinking | "Try again" is the only retry; nothing retries by itself |
| Update ready | Happy | The banner rises 24 px from the bottom edge over 460 ms (smooth). It stays until Reload or Later; Later hides it until the next start |
| Empty state | Idle, or happy when a list is cleared | No motion beyond the idle loop |

- Reduced motion: every screen and banner fades in over 160–220 ms with no slide; Wren is still and keeps its state's face.
