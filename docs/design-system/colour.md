# Colour

Values live in [`design/tokens.json`](../../design/tokens.json). The contrast table at the end is generated from
it by `tools/design/build_tokens.py`; the build fails if any pair misses its target. Revision 2 follows the owner's
"native Apple-app" direction and the research in [apple-research.md](apple-research.md).

## Greys (system style)

| Token | Light | Dark (Training) | Use |
|---|---|---|---|
| `bg` | `#F2F2F7` | `#000000` | Grouped background |
| `surface` | `#FFFFFF` | `#1C1C1E` | Cells, cards, list sections |
| `raised` | `#FFFFFF` | `#3A3A3C` | Selected segment, active tab pill, menus' solid parts |
| `fill` | `#E5E5EA` | `#2C2C2E` | Control fills: neutral button, segmented track, stepper |
| `ink` | `#000000` | `#FFFFFF` | Main text and icons |
| `ink-2` | `#3C3C43` | `#D1D1D6` | Secondary text (Apple's secondary label, made opaque so it reaches 4.5:1) |
| `ink-3` | `#636366` | `#A6A6AB` | Captions, placeholders, disabled text (still ≥ 4.5:1) |
| `line` | `#C6C6C8` | `#38383A` | Hairline separators (decorative) |
| `line-strong` | `#84848A` | `#7C7C80` | Field borders, toggle off track (≥ 3:1) |
| `focus` | `#0062E0` | `#5CB8FF` | Focus ring |
| `success` / `warning` / `danger` / `info` | `#0A7D33` / `#8F5A00` / `#C4000F` / `#0062E0` | `#30D158` / `#FFD60A` / `#FF7A7E` / `#5CB8FF` | Status text and icons, each with a `-soft` tint |
| `person-1`, `person-2` | `#1F5F8B`, `#9C3D6B` | `#7FB0D6`, `#E29BBE` | Avatars for "me" and the partner |

Status always comes with an icon or a word as well as its colour.

## The app colours

Vivid, Apple-system-style hues (owner, revision 2: "the darkened tones look cheap"). Each app has six values per
theme and an increased-contrast set:

| Token | Rule | Used for |
|---|---|---|
| `accent` | the vivid colour, never muddied | icon tiles, icons, tints, the app mark |
| `graphic` | ≥ 3:1 on `bg`, `surface`, `raised` and on its `soft` track (WCAG 1.4.11; owner 2026-12-14) | rings, progress bars, water and streak segments, chart bars, selected chip borders: anything that shows a state |
| `on-accent` | ≥ 3:1 on `accent` | glyphs on icon tiles (white, or black on orange, green, yellow, mint, cyan, lime) |
| `ink` | ≥ 4.5:1 on `bg`, `surface`, `raised` and `soft` | small accent text (links, eyebrows, active tab label), toggles on, selected-tab line, small icons that stand alone |
| `button`, `on-button` | ≥ 4.5:1, also on hover and pressed | the primary button: the deeper `ink` with white text, or the vivid colour with black text (Budget, Pledge, Clock, Training) |
| `soft` | 12 % tint (18 % in dark); `ink`, `ink-2`, `ink-3` and body text all ≥ 4.5:1 on it | selected rows, tinted buttons, ring tracks, notices |
| `contrast` | Apple's Increase Contrast idea | with `prefers-contrast: more` or the in-app switch, `accent` and `button` become the deeper `ink` |

| App | Vivid accent (light) | Text-safe ink | Button | Dark accent | Note |
|---|---|---|---|---|---|
| Today | `#0088FF` | `#1C65E0` | ink, white text | `#0091FF` | system blue |
| Training | `#5DB800` | `#397E00` | vivid, black text | **`#B6F23E`** | Fitness-style lime; dark is its own theme |
| Diet | `#FF8D28` | `#B94E00` | ink, white text | `#FF9230` | system orange |
| To-Do | `#FF383C` | `#D41329` | ink, white text | `#FF4245` | system red |
| Schedule | `#6155F5` | `#564ADE` | ink, white text | `#6D7CFF` | system indigo |
| Calendar | `#6155F5` | `#564ADE` | ink, white text | `#6D7CFF` | **same as Schedule** (owner) |
| Grocery | `#34C759` | `#00812F` | ink, white text | `#30D158` | system green (owner) |
| Budget | `#FFCC00` | `#976400` | vivid, black text | `#FFD600` | system yellow, gold (owner) |
| Skin | `#F2389A` | `#CC1278` | ink, white text | `#FF4FA8` | **rose pink**: Apple's pink is too close to To-Do red |
| Chores | `#CB30E0` | `#AC2EBE` | ink, white text | `#DB34F2` | system purple |
| Pledge | `#00C8B3` | `#007D6E` | vivid, black text | `#00DAC3` | **mint**: Apple's teal is too close to Clock cyan; still calm and cool (owner) |
| Clock | `#00C0E8` | `#0076A4` | vivid, black text | `#3CD3FE` | system cyan |

**Graphics** (`graphic`, owner decision 2026-12-14): where the vivid colour is below 3:1 it is deepened just
enough for every state-carrying graphic. The program lead's values (about 3.1:1 on white) were deepened about 5 %
more so they also pass on the grouped grey `#F2F2F7` and stay clearly darker than the ring track.

| App | Light `graphic` | Dark `graphic` |
|---|---|---|
| Diet | `#E06900` (suggested `#EC6F00`) | `#FF9230` |
| Grocery | `#299F46` (suggested `#2CA94B`) | `#30D158` |
| Budget | `#A98800` (suggested `#B28F00`) | `#FFD600` |
| Pledge | `#009D8D` (suggested `#00A493`) | `#00DAC3` |
| Clock | `#0098B8` (suggested `#00A0C2`) | `#3CD3FE` |
| Training | `#509E00` (its Today widget) | `#B6F23E` |
| Today, To-Do, Schedule, Calendar, Skin, Chores | the vivid accent (already ≥ 3:1) | the vivid accent |

With Increase contrast, `graphic` becomes the deeper `ink`.

Text-safe tones start from Apple's increased-contrast values and are deepened only as far as needed to reach
4.5:1 on the grouped grey `#F2F2F7` (Apple's own tones reach it on white only).

Close pairs to watch: Grocery green and the `success` green (Grocery's status labels always carry a word and an
icon); Today blue and Clock cyan (Clock has no phone icon); Schedule and Calendar are the same on purpose.

## Glass

Glass has no colour of its own: it is the `surface` colour at 80 % (95 % with Increase contrast) with blur.
See [glass.md](glass.md).

## Rules

- One accent per app area; one primary (filled) button per area.
- Vivid `accent` never carries small text; small accent text uses `ink`.
- `ink-3` is the lightest text allowed.
- Disabled controls keep readable text (`ink-3` on `fill`).
- Charts use the accent and its soft tint, with a text summary (architecture page 11.5).

## Contrast table

<!-- contrast:start -->
Generated by `tools/design/build_tokens.py` from `design/tokens.json`. Do not edit by hand.

Targets (X-1): 4.5:1 for text, 3:1 for large text, glyphs and control boundaries (WCAG 1.4.11).
Every pair below passes; the build fails if one does not. The vivid `accent` itself is used for fills, rings and tints next to text that carries the value; anything that must stand alone uses `ink`.

### Light theme (every app except Training): semantic pairs

| Foreground | Background | Colours | Ratio | Target | Used for |
|---|---|---|--:|--:|---|
| `ink` | `bg` | #000000 on #F2F2F7 | **18.82** | 4.5 | body text |
| `ink` | `surface` | #000000 on #FFFFFF | **21.00** | 4.5 | body text |
| `ink` | `raised` | #000000 on #FFFFFF | **21.00** | 4.5 | body text |
| `ink` | `fill` | #000000 on #E5E5EA | **16.73** | 4.5 | text on control fill |
| `ink-2` | `bg` | #3C3C43 on #F2F2F7 | **9.80** | 4.5 | secondary text |
| `ink-2` | `surface` | #3C3C43 on #FFFFFF | **10.94** | 4.5 | secondary text |
| `ink-2` | `raised` | #3C3C43 on #FFFFFF | **10.94** | 4.5 | secondary text |
| `ink-2` | `fill` | #3C3C43 on #E5E5EA | **8.71** | 4.5 | secondary text |
| `ink-3` | `bg` | #636366 on #F2F2F7 | **5.37** | 4.5 | captions, placeholders |
| `ink-3` | `surface` | #636366 on #FFFFFF | **5.99** | 4.5 | captions, placeholders |
| `ink-3` | `raised` | #636366 on #FFFFFF | **5.99** | 4.5 | captions |
| `ink-3` | `fill` | #636366 on #E5E5EA | **4.77** | 4.5 | disabled text |
| `line-strong` | `surface` | #84848A on #FFFFFF | **3.72** | 3.0 | field border (non-text) |
| `line-strong` | `bg` | #84848A on #F2F2F7 | **3.33** | 3.0 | field border (non-text) |
| `focus` | `bg` | #0062E0 on #F2F2F7 | **4.92** | 3.0 | focus ring (non-text) |
| `focus` | `surface` | #0062E0 on #FFFFFF | **5.49** | 3.0 | focus ring (non-text) |
| `success` | `surface` | #0A7D33 on #FFFFFF | **5.26** | 4.5 | status text |
| `success` | `success-soft` | #0A7D33 on #E7F2EB | **4.58** | 4.5 | status text on tint |
| `warning` | `surface` | #8F5A00 on #FFFFFF | **5.78** | 4.5 | status text |
| `warning` | `warning-soft` | #8F5A00 on #F4EEE6 | **5.02** | 4.5 | status text on tint |
| `danger` | `surface` | #C4000F on #FFFFFF | **6.26** | 4.5 | status text |
| `danger` | `danger-soft` | #C4000F on #F9E6E7 | **5.22** | 4.5 | status text on tint |
| `on-danger` | `danger` | #FFFFFF on #C4000F | **6.26** | 4.5 | destructive button |
| `info` | `surface` | #0062E0 on #FFFFFF | **5.49** | 4.5 | status text |
| `info` | `info-soft` | #0062E0 on #E6EFFC | **4.74** | 4.5 | status text on tint |
| `on-person` | `person-1` | #FFFFFF on #1F5F8B | **6.84** | 4.5 | avatar initial |
| `on-person` | `person-2` | #FFFFFF on #9C3D6B | **6.38** | 4.5 | avatar initial |

Light theme (every app except Training): app colours

| App | accent | ink | button / label | soft | button label | label / hover | label / pressed | ink / bg | ink / surface | ink / raised | ink / soft | text / soft | text-2 / soft | text-3 / soft | glyph / accent (3:1) | graphic / bg (3:1) | graphic / surface (3:1) | graphic / raised (3:1) | graphic / track (3:1) |
|---|---|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Today | #0088FF | #1C65E0 | #1C65E0 / #FFFFFF | #E0F1FF | 5.27 | 6.19 | 7.08 | 4.72 | 5.27 | 5.27 | 4.56 | 18.20 | 9.48 | 5.19 | 3.52 | 3.15 | 3.52 | 3.52 | 3.05 |
| Training | #5DB800 | #397E00 | #5DB800 / #000000 | #ECF6E0 | 8.32 | 9.12 | 9.85 | 4.53 | 5.05 | 5.05 | 4.53 | 18.83 | 9.81 | 5.37 | 8.32 | 3.02 | 3.37 | 3.37 | 3.02 |
| Diet | #FF8D28 | #B94E00 | #B94E00 / #FFFFFF | #FFF1E5 | 5.06 | 6.00 | 6.84 | 4.53 | 5.06 | 5.06 | 4.57 | 18.97 | 9.88 | 5.41 | 9.09 | 3.04 | 3.39 | 3.39 | 3.06 |
| To-Do | #FF383C | #D41329 | #D41329 / #FFFFFF | #FFE7E8 | 5.35 | 6.32 | 7.25 | 4.80 | 5.35 | 5.35 | 4.55 | 17.85 | 9.30 | 5.09 | 3.57 | 3.20 | 3.57 | 3.57 | 3.03 |
| Schedule | #6155F5 | #564ADE | #564ADE / #FFFFFF | #ECEBFE | 6.12 | 7.11 | 8.04 | 5.49 | 6.12 | 6.12 | 5.21 | 17.88 | 9.32 | 5.10 | 5.09 | 4.56 | 5.09 | 5.09 | 4.33 |
| Grocery | #34C759 | #00812F | #00812F / #FFFFFF | #E7F8EB | 5.02 | 5.95 | 6.79 | 4.50 | 5.02 | 5.02 | 4.55 | 19.02 | 9.91 | 5.42 | 9.46 | 3.06 | 3.42 | 3.42 | 3.10 |
| Budget | #FFCC00 | #976400 | #FFCC00 / #000000 | #FFF9E0 | 13.89 | 14.39 | 14.81 | 4.55 | 5.07 | 5.07 | 4.80 | 19.88 | 10.36 | 5.67 | 13.89 | 3.03 | 3.38 | 3.38 | 3.20 |
| Skin | #F2389A | #CC1278 | #CC1278 / #FFFFFF | #FDE7F3 | 5.35 | 6.31 | 7.27 | 4.79 | 5.35 | 5.35 | 4.56 | 17.90 | 9.33 | 5.10 | 3.62 | 3.24 | 3.62 | 3.62 | 3.08 |
| Chores | #CB30E0 | #AC2EBE | #AC2EBE / #FFFFFF | #F9E6FB | 5.40 | 6.37 | 7.27 | 4.84 | 5.40 | 5.40 | 4.56 | 17.74 | 9.24 | 5.06 | 4.17 | 3.74 | 4.17 | 4.17 | 3.52 |
| Pledge | #00C8B3 | #007D6E | #00C8B3 / #000000 | #E0F8F6 | 9.91 | 10.59 | 11.10 | 4.53 | 5.05 | 5.05 | 4.55 | 18.93 | 9.86 | 5.40 | 9.91 | 3.03 | 3.38 | 3.38 | 3.05 |
| Calendar | #6155F5 | #564ADE | #564ADE / #FFFFFF | #ECEBFE | 6.12 | 7.11 | 8.04 | 5.49 | 6.12 | 6.12 | 5.21 | 17.88 | 9.32 | 5.10 | 5.09 | 4.56 | 5.09 | 5.09 | 4.33 |
| Clock | #00C0E8 | #0076A4 | #00C0E8 / #000000 | #E0F7FC | 9.71 | 10.31 | 10.87 | 4.56 | 5.09 | 5.09 | 4.57 | 18.88 | 9.84 | 5.38 | 9.71 | 3.04 | 3.40 | 3.40 | 3.05 |
| Notes | #A2845E | #7A5C38 | #7A5C38 / #FFFFFF | #F4EEE6 | 6.15 | 7.13 | 8.12 | 5.51 | 6.15 | 6.15 | 5.33 | 18.22 | 9.49 | 5.19 | 3.50 | 3.61 | 4.02 | 4.02 | 3.49 |
| Water | #12808F | #00606E | #00606E / #FFFFFF | #E2F0F2 | 7.25 | 8.36 | 9.27 | 6.49 | 7.25 | 7.25 | 6.20 | 17.98 | 9.37 | 5.13 | 4.66 | 4.17 | 4.66 | 4.66 | 3.99 |

### Dark theme (not shipped; base for a later dark mode for all apps): semantic pairs

| Foreground | Background | Colours | Ratio | Target | Used for |
|---|---|---|--:|--:|---|
| `ink` | `bg` | #FFFFFF on #000000 | **21.00** | 4.5 | body text |
| `ink` | `surface` | #FFFFFF on #1C1C1E | **17.01** | 4.5 | body text |
| `ink` | `raised` | #FFFFFF on #3A3A3C | **11.35** | 4.5 | body text |
| `ink` | `fill` | #FFFFFF on #2C2C2E | **13.94** | 4.5 | text on control fill |
| `ink-2` | `bg` | #D1D1D6 on #000000 | **13.80** | 4.5 | secondary text |
| `ink-2` | `surface` | #D1D1D6 on #1C1C1E | **11.18** | 4.5 | secondary text |
| `ink-2` | `raised` | #D1D1D6 on #3A3A3C | **7.46** | 4.5 | secondary text |
| `ink-2` | `fill` | #D1D1D6 on #2C2C2E | **9.16** | 4.5 | secondary text |
| `ink-3` | `bg` | #A6A6AB on #000000 | **8.66** | 4.5 | captions, placeholders |
| `ink-3` | `surface` | #A6A6AB on #1C1C1E | **7.02** | 4.5 | captions, placeholders |
| `ink-3` | `raised` | #A6A6AB on #3A3A3C | **4.68** | 4.5 | captions |
| `ink-3` | `fill` | #A6A6AB on #2C2C2E | **5.75** | 4.5 | disabled text |
| `line-strong` | `surface` | #7C7C80 on #1C1C1E | **4.09** | 3.0 | field border (non-text) |
| `line-strong` | `bg` | #7C7C80 on #000000 | **5.05** | 3.0 | field border (non-text) |
| `focus` | `bg` | #5CB8FF on #000000 | **9.76** | 3.0 | focus ring (non-text) |
| `focus` | `surface` | #5CB8FF on #1C1C1E | **7.90** | 3.0 | focus ring (non-text) |
| `success` | `surface` | #30D158 on #1C1C1E | **8.42** | 4.5 | status text |
| `success` | `success-soft` | #30D158 on #1F3A26 | **6.14** | 4.5 | status text on tint |
| `warning` | `surface` | #FFD60A on #1C1C1E | **12.05** | 4.5 | status text |
| `warning` | `warning-soft` | #FFD60A on #3D3716 | **8.47** | 4.5 | status text on tint |
| `danger` | `surface` | #FF7A7E on #1C1C1E | **6.75** | 4.5 | status text |
| `danger` | `danger-soft` | #FF7A7E on #432526 | **5.44** | 4.5 | status text on tint |
| `on-danger` | `danger` | #000000 on #FF7A7E | **8.34** | 4.5 | destructive button |
| `info` | `surface` | #5CB8FF on #1C1C1E | **7.90** | 4.5 | status text |
| `info` | `info-soft` | #5CB8FF on #173146 | **6.24** | 4.5 | status text on tint |
| `on-person` | `person-1` | #000000 on #7FB0D6 | **9.08** | 4.5 | avatar initial |
| `on-person` | `person-2` | #000000 on #E29BBE | **9.67** | 4.5 | avatar initial |

Dark theme (not shipped; base for a later dark mode for all apps): app colours

| App | accent | ink | button / label | soft | button label | label / hover | label / pressed | ink / bg | ink / surface | ink / raised | ink / soft | text / soft | text-2 / soft | text-3 / soft | glyph / accent (3:1) | graphic / bg (3:1) | graphic / surface (3:1) | graphic / raised (3:1) | graphic / track (3:1) |
|---|---|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Today | #0091FF | #5CB8FF | #0091FF / #000000 | #173146 | 6.49 | 7.24 | 7.94 | 9.76 | 7.90 | 5.27 | 6.24 | 13.43 | 8.82 | 5.54 | 6.49 | 6.49 | 5.26 | 3.51 | 4.15 |
| Training | #B6F23E | #B6F23E | #B6F23E / #000000 | #364023 | 15.76 | 16.10 | 16.43 | 15.76 | 12.77 | 8.52 | 8.23 | 10.97 | 7.21 | 4.53 | 15.76 | 15.76 | 12.77 | 8.52 | 8.23 |
| Diet | #FF9230 | #FFA056 | #FF9230 / #000000 | #453121 | 9.41 | 10.16 | 10.84 | 10.41 | 8.44 | 5.63 | 6.08 | 12.25 | 8.05 | 5.05 | 9.41 | 9.41 | 7.62 | 5.08 | 5.49 |
| To-Do | #FF4245 | #FF7A7E | #FF4245 / #000000 | #452325 | 6.12 | 6.69 | 7.27 | 8.34 | 6.75 | 4.51 | 5.48 | 13.81 | 9.08 | 5.70 | 6.12 | 6.12 | 4.96 | 3.31 | 4.02 |
| Schedule | #6D7CFF | #A7AAFF | #6D7CFF / #000000 | #2B2D46 | 5.98 | 6.88 | 7.71 | 9.84 | 7.97 | 5.32 | 6.28 | 13.41 | 8.81 | 5.53 | 5.98 | 5.98 | 4.84 | 3.23 | 3.82 |
| Grocery | #30D158 | #4AD968 | #30D158 / #000000 | #203D28 | 10.39 | 11.08 | 11.57 | 11.42 | 9.25 | 6.17 | 6.49 | 11.93 | 7.84 | 4.92 | 10.39 | 10.39 | 8.42 | 5.61 | 5.90 |
| Budget | #FFD600 | #FEDF43 | #FFD600 / #000000 | #433C19 | 14.87 | 15.30 | 15.63 | 15.85 | 12.84 | 8.57 | 8.35 | 11.06 | 7.27 | 4.56 | 14.87 | 14.87 | 12.05 | 8.04 | 7.83 |
| Skin | #FF4FA8 | #FF8CC6 | #FF4FA8 / #000000 | #452537 | 6.94 | 7.60 | 8.22 | 9.82 | 7.96 | 5.31 | 6.24 | 13.35 | 8.78 | 5.51 | 6.94 | 6.94 | 5.62 | 3.75 | 4.41 |
| Chores | #DB34F2 | #EA8DFF | #DB34F2 / #000000 | #3E2044 | 5.79 | 6.36 | 6.94 | 9.75 | 7.90 | 5.27 | 6.52 | 14.05 | 9.23 | 5.80 | 5.79 | 5.79 | 4.69 | 3.13 | 3.87 |
| Pledge | #00DAC3 | #54DFCB | #00DAC3 / #000000 | #173E3C | 11.82 | 12.34 | 12.78 | 12.79 | 10.37 | 6.91 | 7.14 | 11.73 | 7.71 | 4.84 | 11.82 | 11.82 | 9.57 | 6.39 | 6.60 |
| Calendar | #6D7CFF | #A7AAFF | #6D7CFF / #000000 | #2B2D46 | 5.98 | 6.88 | 7.71 | 9.84 | 7.97 | 5.32 | 6.28 | 13.41 | 8.81 | 5.53 | 5.98 | 5.98 | 4.84 | 3.23 | 3.82 |
| Clock | #3CD3FE | #6DD9FF | #3CD3FE / #000000 | #223D46 | 11.94 | 12.49 | 13.05 | 13.02 | 10.55 | 7.04 | 7.14 | 11.51 | 7.57 | 4.75 | 11.94 | 11.94 | 9.67 | 6.45 | 6.55 |
| Notes | #B89A72 | #D2B48C | #B89A72 / #000000 | #3A3126 | 7.90 | 8.84 | 9.65 | 10.65 | 8.63 | 5.75 | 6.46 | 12.75 | 8.38 | 5.26 | 7.90 | 7.90 | 6.40 | 4.27 | 4.80 |
| Water | #5AAAB4 | #7FC4CE | #5AAAB4 / #000000 | #213538 | 7.84 | 8.71 | 9.52 | 10.69 | 8.66 | 5.78 | 6.55 | 12.88 | 8.46 | 5.31 | 7.84 | 7.84 | 6.36 | 4.24 | 4.81 |

### Light, Increase contrast

All 27 semantic pairs pass (lowest 4.58 for `success` on `success-soft`).

Light, Increase contrast: app colours

| App | accent | ink | button / label | soft | button label | label / hover | label / pressed | ink / bg | ink / surface | ink / raised | ink / soft | text / soft | text-2 / soft | text-3 / soft | glyph / accent (3:1) | graphic / bg (3:1) | graphic / surface (3:1) | graphic / raised (3:1) | graphic / track (3:1) |
|---|---|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Today | #1C65E0 | #1C65E0 | #1C65E0 / #FFFFFF | #E0F1FF | 5.27 | 6.19 | 7.08 | 4.72 | 5.27 | 5.27 | 4.56 | 18.20 | 14.74 | 9.48 | 5.27 | 4.72 | 5.27 | 5.27 | 4.56 |
| Training | #397E00 | #397E00 | #397E00 / #FFFFFF | #ECF6E0 | 5.05 | 6.00 | 6.86 | 4.53 | 5.05 | 5.05 | 4.53 | 18.83 | 15.25 | 9.81 | 5.05 | 4.53 | 5.05 | 5.05 | 4.53 |
| Diet | #B94E00 | #B94E00 | #B94E00 / #FFFFFF | #FFF1E5 | 5.06 | 6.00 | 6.84 | 4.53 | 5.06 | 5.06 | 4.57 | 18.97 | 15.37 | 9.88 | 5.06 | 4.53 | 5.06 | 5.06 | 4.57 |
| To-Do | #D41329 | #D41329 | #D41329 / #FFFFFF | #FFE7E8 | 5.35 | 6.32 | 7.25 | 4.80 | 5.35 | 5.35 | 4.55 | 17.85 | 14.46 | 9.30 | 5.35 | 4.80 | 5.35 | 5.35 | 4.55 |
| Schedule | #564ADE | #564ADE | #564ADE / #FFFFFF | #ECEBFE | 6.12 | 7.11 | 8.04 | 5.49 | 6.12 | 6.12 | 5.21 | 17.88 | 14.49 | 9.32 | 6.12 | 5.49 | 6.12 | 6.12 | 5.21 |
| Grocery | #00812F | #00812F | #00812F / #FFFFFF | #E7F8EB | 5.02 | 5.95 | 6.79 | 4.50 | 5.02 | 5.02 | 4.55 | 19.02 | 15.41 | 9.91 | 5.02 | 4.50 | 5.02 | 5.02 | 4.55 |
| Budget | #976400 | #976400 | #976400 / #FFFFFF | #FFF9E0 | 5.07 | 5.98 | 6.85 | 4.55 | 5.07 | 5.07 | 4.80 | 19.88 | 16.11 | 10.36 | 5.07 | 4.55 | 5.07 | 5.07 | 4.80 |
| Skin | #CC1278 | #CC1278 | #CC1278 / #FFFFFF | #FDE7F3 | 5.35 | 6.31 | 7.27 | 4.79 | 5.35 | 5.35 | 4.56 | 17.90 | 14.50 | 9.33 | 5.35 | 4.79 | 5.35 | 5.35 | 4.56 |
| Chores | #AC2EBE | #AC2EBE | #AC2EBE / #FFFFFF | #F9E6FB | 5.40 | 6.37 | 7.27 | 4.84 | 5.40 | 5.40 | 4.56 | 17.74 | 14.37 | 9.24 | 5.40 | 4.84 | 5.40 | 5.40 | 4.56 |
| Pledge | #007D6E | #007D6E | #007D6E / #FFFFFF | #E0F8F6 | 5.05 | 6.00 | 6.80 | 4.53 | 5.05 | 5.05 | 4.55 | 18.93 | 15.34 | 9.86 | 5.05 | 4.53 | 5.05 | 5.05 | 4.55 |
| Calendar | #564ADE | #564ADE | #564ADE / #FFFFFF | #ECEBFE | 6.12 | 7.11 | 8.04 | 5.49 | 6.12 | 6.12 | 5.21 | 17.88 | 14.49 | 9.32 | 6.12 | 5.49 | 6.12 | 6.12 | 5.21 |
| Clock | #0076A4 | #0076A4 | #0076A4 / #FFFFFF | #E0F7FC | 5.09 | 6.02 | 6.88 | 4.56 | 5.09 | 5.09 | 4.57 | 18.88 | 15.30 | 9.84 | 5.09 | 4.56 | 5.09 | 5.09 | 4.57 |
| Notes | #7A5C38 | #7A5C38 | #7A5C38 / #FFFFFF | #F4EEE6 | 6.15 | 7.13 | 8.12 | 5.51 | 6.15 | 6.15 | 5.33 | 18.22 | 14.76 | 9.49 | 6.15 | 5.51 | 6.15 | 6.15 | 5.33 |
| Water | #00606E | #00606E | #00606E / #FFFFFF | #E2F0F2 | 7.25 | 8.36 | 9.27 | 6.49 | 7.25 | 7.25 | 6.20 | 17.98 | 14.57 | 9.37 | 7.25 | 6.49 | 7.25 | 7.25 | 6.20 |

### Dark, Increase contrast

All 27 semantic pairs pass (lowest 5.44 for `danger` on `danger-soft`).

Dark, Increase contrast: app colours

| App | accent | ink | button / label | soft | button label | label / hover | label / pressed | ink / bg | ink / surface | ink / raised | ink / soft | text / soft | text-2 / soft | text-3 / soft | glyph / accent (3:1) | graphic / bg (3:1) | graphic / surface (3:1) | graphic / raised (3:1) | graphic / track (3:1) |
|---|---|---|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| Today | #5CB8FF | #5CB8FF | #5CB8FF / #000000 | #173146 | 9.76 | 10.53 | 11.24 | 9.76 | 7.90 | 5.27 | 6.24 | 13.43 | 12.03 | 8.82 | 9.76 | 9.76 | 7.90 | 5.27 | 6.24 |
| Training | #B6F23E | #B6F23E | #B6F23E / #000000 | #364023 | 15.76 | 16.10 | 16.43 | 15.76 | 12.77 | 8.52 | 8.23 | 10.97 | 9.83 | 7.21 | 15.76 | 15.76 | 12.77 | 8.52 | 8.23 |
| Diet | #FFA056 | #FFA056 | #FFA056 / #000000 | #453121 | 10.41 | 11.20 | 11.79 | 10.41 | 8.44 | 5.63 | 6.08 | 12.25 | 10.98 | 8.05 | 10.41 | 10.41 | 8.44 | 5.63 | 6.08 |
| To-Do | #FF7A7E | #FF7A7E | #FF7A7E / #000000 | #452325 | 8.34 | 9.09 | 9.80 | 8.34 | 6.75 | 4.51 | 5.48 | 13.81 | 12.38 | 9.08 | 8.34 | 8.34 | 6.75 | 4.51 | 5.48 |
| Schedule | #A7AAFF | #A7AAFF | #A7AAFF / #000000 | #2B2D46 | 9.84 | 10.66 | 11.40 | 9.84 | 7.97 | 5.32 | 6.28 | 13.41 | 12.01 | 8.81 | 9.84 | 9.84 | 7.97 | 5.32 | 6.28 |
| Grocery | #4AD968 | #4AD968 | #4AD968 / #000000 | #203D28 | 11.42 | 12.06 | 12.62 | 11.42 | 9.25 | 6.17 | 6.49 | 11.93 | 10.70 | 7.84 | 11.42 | 11.42 | 9.25 | 6.17 | 6.49 |
| Budget | #FEDF43 | #FEDF43 | #FEDF43 / #000000 | #433C19 | 15.85 | 16.23 | 16.61 | 15.85 | 12.84 | 8.57 | 8.35 | 11.06 | 9.91 | 7.27 | 15.85 | 15.85 | 12.84 | 8.57 | 8.35 |
| Skin | #FF8CC6 | #FF8CC6 | #FF8CC6 / #000000 | #452537 | 9.82 | 10.62 | 11.26 | 9.82 | 7.96 | 5.31 | 6.24 | 13.35 | 11.97 | 8.78 | 9.82 | 9.82 | 7.96 | 5.31 | 6.24 |
| Chores | #EA8DFF | #EA8DFF | #EA8DFF / #000000 | #3E2044 | 9.75 | 10.50 | 11.25 | 9.75 | 7.90 | 5.27 | 6.52 | 14.05 | 12.59 | 9.23 | 9.75 | 9.75 | 7.90 | 5.27 | 6.52 |
| Pledge | #54DFCB | #54DFCB | #54DFCB / #000000 | #173E3C | 12.79 | 13.34 | 13.89 | 12.79 | 10.37 | 6.91 | 7.14 | 11.73 | 10.51 | 7.71 | 12.79 | 12.79 | 10.37 | 6.91 | 7.14 |
| Calendar | #A7AAFF | #A7AAFF | #A7AAFF / #000000 | #2B2D46 | 9.84 | 10.66 | 11.40 | 9.84 | 7.97 | 5.32 | 6.28 | 13.41 | 12.01 | 8.81 | 9.84 | 9.84 | 7.97 | 5.32 | 6.28 |
| Clock | #6DD9FF | #6DD9FF | #6DD9FF / #000000 | #223D46 | 13.02 | 13.64 | 14.14 | 13.02 | 10.55 | 7.04 | 7.14 | 11.51 | 10.32 | 7.57 | 13.02 | 13.02 | 10.55 | 7.04 | 7.14 |
| Notes | #D2B48C | #D2B48C | #D2B48C / #000000 | #3A3126 | 10.65 | 11.51 | 12.21 | 10.65 | 8.63 | 5.75 | 6.46 | 12.75 | 11.42 | 8.38 | 10.65 | 10.65 | 8.63 | 5.75 | 6.46 |
| Water | #7FC4CE | #7FC4CE | #7FC4CE / #000000 | #213538 | 10.69 | 11.50 | 12.20 | 10.69 | 8.66 | 5.78 | 6.55 | 12.88 | 11.54 | 8.46 | 10.69 | 10.69 | 8.66 | 5.78 | 6.55 |

### Glass: text over the worst backdrop

Text on glass (`ink`, `ink-2`) measured over pure black and pure white behind the glass (base: the surface colour). Blur is ignored (it only helps).

| Theme | Tint used | Smallest tint that passes | Worst ratio | Where |
|---|--:|--:|--:|---|
| Light theme (every app except Training) | 80 % | 66 % | **6.81** | ink-2 over #000000 |
| Dark theme (not shipped; base for a later dark mode for all apps) | 80 % | 73 % | **5.90** | ink-2 over #FFFFFF |
| Light, Increase contrast | 95 % | 52 % | **15.20** | ink-2 over #000000 |
| Dark, Increase contrast | 95 % | 64 % | **13.36** | ink-2 over #FFFFFF |

## Looks (themes)

Quiet precision (default), Almanac and Daylight, measured from `design/tokens.json` `look`. Every pair passes.

### Quiet precision

630 pairs measured. Closest to the target:

| Pair | Colours | Ratio | Target |
|---|---|--:|--:|
| light budget graphic / track (3:1) | #AA8200 on #E9ECF0 | **3.00** | 3.0 |
| dark today graphic / track (3:1) | #326EE6 on #2A2C30 | **3.00** | 3.0 |
| dark today ink / fill | #5C8CEC on #26282B | **4.52** | 4.5 |
| dark water graphic / track (3:1) | #2C7F8C on #2A2C30 | **3.01** | 3.0 |
| dark grocery ink / soft | #3CA260 on #1A2D23 | **4.52** | 4.5 |
| dark diet ink / fill | #D17829 on #26282B | **4.53** | 4.5 |

| App | accent | ink (text, primary button) | graphic (rings, bars) | soft |
|---|---|---|---|---|
| Today | #2E6BE6 | #245BD0 | #2E6BE6 | #EAF0FC |
| Training | #5DB800 | #397E00 | #4D9800 | #EFF8E6 |
| Diet | #C85E00 | #A95000 | #C85E00 | #FAEFE6 |
| To-Do | #E5383B | #C8202A | #E5383B | #FCEBEB |
| Schedule | #5B50E8 | #5B50E8 | #5B50E8 | #EFEEFD |
| Grocery | #2B9A52 | #227840 | #2B9A52 | #EAF5EE |
| Budget | #B58A00 | #866600 | #AA8200 | #F8F3E6 |
| Skin | #D63A86 | #B83273 | #D63A86 | #FBEBF3 |
| Chores | #A848D0 | #9741BB | #A848D0 | #F6EDFA |
| Pledge | #0F8F7F | #0C7568 | #0F8F7F | #E7F4F2 |
| Calendar | #5B50E8 | #5B50E8 | #5B50E8 | #EFEEFD |
| Clock | #1A8CC0 | #15709A | #1A8CC0 | #E8F4F9 |
| Notes | #8F6F48 | #7A5C38 | #8F6F48 | #F4F1ED |
| Water | #0F6E7C | #0F6E7C | #0F6E7C | #E7F0F2 |

Training dark: background #0E0F10, accent #B9F04B, label on it #000000.

### Almanac

637 pairs measured. Closest to the target:

| Pair | Colours | Ratio | Target |
|---|---|--:|--:|
| dark budget ink / soft | #B5933D on #392F18 | **4.52** | 4.5 |
| dark notes ink / soft | #AA9173 on #352D20 | **4.53** | 4.5 |
| dark grocery ink / soft | #66A473 on #283221 | **4.54** | 4.5 |
| light training ink / bg | #377900 on #F1EBE0 | **4.54** | 4.5 |
| dark notes graphic / track (3:1) | #957651 on #36322A | **3.03** | 3.0 |
| dark pledge ink / soft | #4CA59D on #23332A | **4.55** | 4.5 |

| App | accent | ink (text, primary button) | graphic (rings, bars) | soft |
|---|---|---|---|---|
| Today | #2F5DB0 | #2F5DB0 | #2F5DB0 | #EAECEF |
| Training | #5DB800 | #377900 | #4A9100 | #EFF5DD |
| Diet | #C86612 | #9A4C0A | #C86612 | #FAEDDF |
| To-Do | #C23A3A | #B63737 | #C23A3A | #F9E9E3 |
| Schedule | #5446C2 | #5446C2 | #5446C2 | #EEEAF1 |
| Grocery | #3B8A4C | #30713E | #3B8A4C | #EBF1E5 |
| Budget | #A57B12 | #81600E | #A57B12 | #F6EFDF |
| Skin | #B8437A | #A93E70 | #B8437A | #F8EAEA |
| Chores | #8D47B3 | #8D47B3 | #8D47B3 | #F4EAEF |
| Pledge | #1F8F84 | #19726A | #1F8F84 | #E9F1EB |
| Calendar | #5446C2 | #5446C2 | #5446C2 | #EEEAF1 |
| Clock | #2A80A6 | #236C8B | #2A80A6 | #EAF0EE |
| Notes | #8C6A42 | #6F5130 | #8C6A42 | #F4EDE4 |
| Water | #1D6670 | #1D6670 | #1D6670 | #E8EDE9 |

Training dark: background #1A1815, accent #C2E35A, label on it #000000.

### Daylight

650 pairs measured. Closest to the target:

| Pair | Colours | Ratio | Target |
|---|---|--:|--:|
| dark grocery ink / soft | #30A25C on #132E18 | **4.50** | 4.5 |
| dark today ink / soft | #448BFF on #152A35 | **4.51** | 4.5 |
| dark chores graphic / track (3:1) | #B23FDC on #26311F | **3.01** | 3.0 |
| dark water ink / soft | #4696A2 on #102921 | **4.51** | 4.5 |
| dark diet ink / soft | #E16F0A on #32270C | **4.53** | 4.5 |
| dark todo ink / fill | #EC556B on #1C2619 | **4.53** | 4.5 |

| App | accent | ink (text, primary button) | graphic (rings, bars) | soft |
|---|---|---|---|---|
| Today | #2A7BFF | #1F62D6 | #2A7BFF | #EAF2FF |
| Training | #5DB800 | #397E00 | #4D9800 | #EFF8E6 |
| Diet | #E06900 | #B04E00 | #D76500 | #FCF0E6 |
| To-Do | #E8304B | #D11939 | #E8304B | #FDEAED |
| Schedule | #5B4FE6 | #5444E0 | #5B4FE6 | #EFEDFC |
| Grocery | #1E9A4E | #17783D | #1E9A4E | #E8F5ED |
| Budget | #C99400 | #896500 | #AD7F00 | #FAF4E6 |
| Skin | #E0368E | #BC2D77 | #E0368E | #FCEBF4 |
| Chores | #B03BDB | #9E35C5 | #B03BDB | #F7EBFB |
| Pledge | #0C9C89 | #097768 | #0C9684 | #E7F5F3 |
| Calendar | #7A6CFF | #6459D1 | #7A6CFF | #F2F0FF |
| Clock | #0E8FC4 | #0B7099 | #0E8FC4 | #E7F4F9 |
| Notes | #9C7A4C | #7A5C38 | #9C7A4C | #F5F2ED |
| Water | #0B7585 | #0B7382 | #0B7585 | #E7F1F3 |

Training dark: background #060806, accent #B6F23E, label on it #000000.
<!-- contrast:end -->
