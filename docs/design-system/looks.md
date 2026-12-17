# Looks: Quiet precision, Almanac, Daylight

One design system with three looks, from day 1 (CEO decision, 2026-12-14). The components, spacing, behaviour and
features are the same in every look; only the skin changes. The person picks a look in Settings > Appearance and in
onboarding. **Quiet precision is the default** for first open and for screenshots.

The visual reference is [`design/directions.html`](../../design/directions.html) (critic-passed revision 2). The
looks must match it; any change to how a look looks needs the CEO's OK.

> **Status:** T-010b, 2026-12-14, awaiting the design critic (U-9) and verification (P-5). Built in the design files
> only; no app code uses it yet.

## Where it lives

| File | What |
|---|---|
| [`design/tokens.json`](../../design/tokens.json) `look` | **Source of truth** for each look: neutrals (light; plus dark values that are not shipped), the twelve app colours, fonts, shape, card shadow, button, tab bar and tick values, and Daylight's sky. |
| [`tools/design/build_tokens.py`](../../tools/design/build_tokens.py) | Derives what the spec doesn't name (text-safe `ink`, `graphic` for rings and bars, `soft` tint, button states), writes the look blocks into `tokens.css`, **measures every pair per look** and fails the build if one is short. |
| [`design/looks.css`](../../design/looks.css) | Hand-written component skins per look (buttons, cards, widget header, ticks, toast, fields, chips, tab bar with the add button, sheets, app tiles). The build copies it into `preview.html` and `today-mockup.html`. |
| [`design/preview.html`](../../design/preview.html) | Every component; the **Look** switch at the top reloads the page in that look. |
| [`design/today-mockup.html`](../../design/today-mockup.html) | Today on phone, tablet and laptop, the 19 widgets in S, M and L, edit mode, Apps, Search and Settings; **Look** switch in the control bar. |

The `<html>` element carries `data-look="precision|almanac|daylight"`. Training keeps its dark look inside each
(`data-theme="dark"`): near-black with lime in Quiet precision, warm black with olive lime in Almanac, green-black
with lime in Daylight.

## The three looks

| | Quiet precision (default) | Almanac | Daylight |
|---|---|---|---|
| Idea | White space and type do the work; the day runs down the page as one coloured thread | A well-printed page: serif dates and numbers, warm paper, soft rich inks | The light of the hour behind real glass; the work on crisp white cards |
| Page | White `#FFFFFF` | Paper `#F1EBE0`, cards `#FFFCF6`, masthead `#E8DECD` with grain | Sky on Today; `#F2F3F7` under a band of the app's light elsewhere |
| Type | System font (SF Pro, Inter elsewhere); greeting 30/36 bold | System font for controls; **Newsreader** (OFL) for the day, dates, titles and numbers | System font; hero 34/40 bold in white |
| Surfaces | Hairline tiles, radius 20, no shadow | Cards radius 26, warm shadow | White cards radius 28, deep soft shadow |
| Primary button | App colour (deep), white label | Ink, paper label; app colour for the main action | App colour, white label |
| Secondary button | Grey fill `#EEF0F4` | Outline `#C2B39A` | Grey fill `#F2F3F7` |
| Ticks | Circle, fills with the app colour, pop | Rounded square, inked mark, the line strikes through | Circle, fills with the app colour, a soft burst |
| Banner | **Day thread** | **Sun arc** masthead | **Sky** |
| Icons | Line, 1.6 stroke | Line, 1.6 stroke | The same lines; Schedule, To-Do, Diet and Water add a soft tinted shape (duotone) |

All three use the same capsule buttons (44 tall, 15/20 semibold, 6 px between icon and label), the same bottom bar
(a 60 px pill with Today, Apps and Settings, then the **add button in the bar**, then round Search) and the same
toast (52 tall, Undo on a light pill). Text never goes below 13 px.

### App colours

From the spec's swatches. `ink` (text and primary buttons) and `graphic` (rings and bars) are derived by the build
where the spec doesn't name them; the full measured table is in [colour.md](colour.md#looks-themes).

| App | Quiet precision | Almanac | Daylight |
|---|---|---|---|
| Today | #2E6BE6 (ink #245BD0) | #2F5DB0 | #2A7BFF (ink #1F62D6) |
| Diet | #C85E00 (ink #A95000) | #C86612 (ink #9A4C0A) | #E06900 (ink #B04E00) |
| To-Do | #E5383B (ink #C8202A) | #C23A3A | #E8304B (ink #D11939) |
| Schedule / Calendar | #5B50E8 | #5446C2 | #5B4FE6 (ink #5444E0) / #7A6CFF |
| Grocery | #2B9A52 | #3B8A4C | #1E9A4E |
| Budget | #B58A00 | #A57B12 | #C99400 |
| Skin | #D63A86 | #B8437A | #E0368E |
| Chores | #A848D0 | #8D47B3 | #B03BDB |
| Pledge | #0F8F7F | #1F8F84 | #0C9C89 |
| Clock | #1A8CC0 | #2A80A6 | #0E8FC4 |
| Training | #5DB800 (text #397E00, graphic #4D9800) | #5DB800 (text #377900, graphic #4A9100: deepened to pass on cream) | #5DB800 (text #397E00, graphic #4D9800) |

The earlier Apple-style values (system blue tiles, the vivid palette of T-009 revision 2) stay in `tokens.json` only
as the base the looks override; nothing on screen uses them when a look is set.

## Banner styles (HUB-033, 059, 060)

Each look starts with its own banner; the banner sheet lets the person pick any of the three:

- **Day thread** (Quiet precision): the date, the greeting with the sun dial, one sentence of what is left, a
  weather and mood line, then *Your day*: every block as a node on one line in its app's colour. The current block
  opens up with "Now, until …", the time left, a progress bar and **Done**; after Done it shows "Up next" and Undo.
  In this look the Now card *is* the current block.
- **Sun arc** (Almanac): the masthead in serif (Monday, 14 December, week number), the sun's path from sunrise to
  sunset with the sun where it is now (a hollow sun after sunset), one sentence in serif, the weather and mood line.
- **Sky** (Daylight): a canvas of soft vertical bands, one low light and a faint second glow that breathe slowly; it
  cross-fades when the time of day changes; nothing moves with reduced motion. White date, greeting and three small
  rings sit on the darker top bands (the build checks white on each sky's top 30 % reaches 4.5:1). Other screens get
  a band of the app's own light at the top.

The banner sheet keeps every original control: style, the lights in the pool (with Select all), rotation (with the
time of day, every time I open, once a day, every few minutes with its minutes field, off), Shuffle now and Replay
animation. The greeting and the light always come from the same time band.

## Contrast (X-1)

`python3 tools/design/build_tokens.py` measures, for every look: ink, ink-2 and ink-3 on every surface; line-strong
and focus (3:1); toast text; masthead text; each app's ink on bg, surface, raised, fill and soft; graphic on bg,
surface, raised and track (3:1); glyph on accent (3:1); button label on fill, hover and pressed; the secondary
button label; the tab bar label over a black and a white backdrop; each app's selected tab label; the inked tick
mark; and white hero text on the sky. 1,577 pairs, 0 below target.

Values that differ from the spec so they pass: the selected tab's tint is the app's opaque 10 % tint (the spec's
9-12 % see-through tint failed over a dark backdrop), Daylight's field border is `#858B95` (the spec's
`#8E949D` stays for ticks on white, where it passes), Almanac's done-tick outline is `#8E8576` (the spec's
`#B9AD98` was 2.2:1), and app icons use each app's `graphic` colour (Daylight's Budget `#C99400` was 2.7:1 on white).

## Training in the normal look; dark kept for later

**CEO, 2026-12-17:** Training follows the same themes as every app. No screen is dark: Training uses each look's
surfaces with its green (main #5DB800, text-safe #397E00, graphic #509E00, which the build deepens to #4D9800 to pass 3:1 on the grey page and track; it keeps a given ink or graphic
when it passes on the look's surfaces and deepens it when it does not, as in Almanac's cream). The dark values below
(`[data-theme="dark"]`, `training-dark` in tokens.json) are **not shipped**: no page sets `data-theme="dark"`.
They stay as the base for a later dark mode for all apps: turning it on would mean setting `data-theme="dark"` on
`<html>` and giving every app (not only Training) a dark accent in `tokens.json`; the component scopes already
follow it. `buttons.js` checks the dark scope only with `THEME=light,dark`.

What follows describes how the reserved dark scope works.


The look's component values (primary button, tab pill, selected tab, `--navc`, ticks, sheet, chips) are declared on
every `[data-app]` and `[data-theme]` scope, not only on `<html>`, so they follow the open app and Training's dark
look: inside Training dark the primary button is lime with a dark label, the tab pill and sheet are dark, the
selected tab is lime on its dark tint, and any other app shown inside Training (a notice, a link) gets its own
dark values, derived from its accent. No label is hard-coded white. Light inks the build derives aim for 4.8:1, a
margin over 4.5 for anti-aliasing on screen. The build checks these dark pairs too
(2,215 pairs in all, 0 below target), and each look has its own status inks (success, danger, info, warning) and,
in Almanac, warm avatar colours.

## Button colours (one system per look)

Every button kind takes its fill, label, hover and pressed colours from the look's button tokens, generated by
`btn_set()` in `tools/design/build_tokens.py` for light and dark and declared on every `[data-app]` and
`[data-theme]` scope (also when `<html>` itself is dark, as in the Training app). `looks.css` only points at them.

| Kind | Light | Dark | Hover / pressed |
| --- | --- | --- | --- |
| Primary (`btn--primary`, filled icon button) | Quiet precision, Daylight: app ink, white label. Almanac: ink, label in the surface colour | app button colour, dark on-button label | light: fill 10 / 18 % darker; dark: 10 / 18 % lighter. The label never changes |
| Accent (`btn--accent`, the tab bar's Add, Daylight's selected chip) | app ink, white label | app button colour, dark label | as primary |
| Secondary, neutral | Quiet precision, Daylight: grey fill, ink label. Almanac: clear with a ring | the theme's fill, ink label | 8 / 14 % ink over the fill |
| Tinted (`icon-btn--tinted`) | app soft tint, app ink | the same tokens in dark | none |
| Destructive (`btn--danger`) | danger fill, on-danger label | the same tokens in dark | as primary |
| Plain, OK (text buttons) | app ink or secondary ink on the surface behind | the same tokens in dark | none |
| Selected chip | Quiet precision: soft tint with an app-ink ring. Almanac: ink with a surface label. Daylight: accent | the same tokens in dark | none |
| Disabled (every kind) | the theme's fill with secondary ink (never faded below 4.5 : 1) | the same tokens in dark | none |

Rules: a label is always a token of the same theme as its fill, never a fixed light colour, so no white label can
land on a light fill. Light fills darken when pressed; dark fills lighten.

**What was wrong.** Two faults combined, and only in dark scopes:
- When `<html>` itself was dark (Training as an app, or any page in dark), the selector for dark component values
  did not reach the `[data-app]` elements inside it, so they kept the light values. In Almanac that gives
  `--btn-pri-bg: var(--color-ink)`, which resolves to the dark theme's cream ink, with the light label `#FFFCF6`.
- `looks.css` set only the background on hover and press, and dark-only overrides were written as
  `[data-theme="dark"] .x` descendant rules, which miss the same case.

That is the pale cream "Start" with a white label from the CEO's screenshot (the Clock card's Focus row). The
fixes: the dark selectors now include `[data-look][data-theme="dark"] [data-app]`; every state is a token; the
Almanac primary label is `var(--color-surface)`, not a fixed colour; and the Almanac masthead gets a dark colour
(`deep`), which had fallen back to light paper with light text in dark.

**Browser auto-dark.** Chrome on Android (Auto Dark Theme) and Samsung Internet can darken a light page by
themselves. They re-colour fills but keep light labels, which gives the same pale-fill, white-label result. Every
page now opts out: `<meta name="color-scheme" content="only light">`, and each theme scope declares
`color-scheme: only light` or `only dark`. `buttons.js` checks the opt-out. The headless Chromium in the harness
cannot reproduce a phone's auto-dark, so this part is checked by the declaration only.

**The check.** `tools/test/buttons.js` measures every button and link-styled control from real pixels: in each look,
light and dark, in the default, hover, pressed, disabled and selected states, across the mockup's scenes and inner
scroll containers. The results are in SIGNOFF.

## Shared component changes (for the widget builders)

No class names were renamed. What changed:
- **Button tokens (new):**
  - `--btn-pri-hover` and `--btn-pri-press`; `--btn-acc-bg`, `--btn-acc-fg`, `--btn-acc-hover` and `--btn-acc-press`.
  - `--btn-sec-hover` and `--btn-sec-press`; `--btn-tint-bg` and `--btn-tint-fg`.
  - `--btn-dgr-bg`, `--btn-dgr-fg`, `--btn-dgr-hover` and `--btn-dgr-press`; `--btn-dis-bg` and `--btn-dis-fg`.
  - `--chip-ring`, `--chip-on-bg`, `--chip-on-fg` and `--chip-on-ring`.

  Use these instead of mixing colours by hand.
- **Token removed:** `--btn-pri-accent` is gone (it was never set). Use `--btn-acc-bg`.
- **New and changed rules:**
  - `.btn--accent`, `.btn--danger` and `.icon-btn--filled` now have hover and pressed states.
  - `.icon-btn--tinted` and the `:disabled` styles are new.
  - The dark-only descendant rules for `.btn--accent`, `.tab-add` and selected chips are replaced by the tokens.
- **Today pages (mockup only, not in looks.css):** `.tpages`, `.tpage`, `.tp-dots`, `.tp-dot` and `.tp-empty`, plus
  `content--paged` on `.content`.
- **Scrollbars are hidden** on every element of the mockup.

## What the critic should look at

- Phone Today in each look, side by side with `directions.html` (screenshots in the T-201 sign-off).
- Tablet and laptop, which the spec doesn't show: the banner beside the Now card (Almanac, Daylight), the day rings
  beside the thread (Quiet precision), the sidebar with an Add button, the right panel.
- Apps, Search and Settings, the 19 widgets, edit mode, sheets, the paywall, Training (now in the normal look).
