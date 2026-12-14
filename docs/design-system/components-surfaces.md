# Components: surfaces and feedback

Part 2 of the component spec ([components.md](components.md) has the controls and the shared state rules).

## Card

`surface`, `radius-lg`, `shadow-1`, 16 px padding. Optional header row: title (`headline`) and one trailing
item (a value in `ink-2`, a plain button or an icon button). An eyebrow above the title (`caption`, 600,
`accent-ink`) gives context ("Next meal · 7:30 pm"). One main action per card, at the bottom. Cards in a column
are 12 px apart. Cards never nest; inside a card use a list, a meter or a notice.

## List row

- Grouped list: `surface`, `radius-lg`, `shadow-1`; rows at least 56 px; separators in `line`, inset to the text.
- Row anatomy: leading tile 32 px (`radius-sm`, `accent-soft` with `accent-ink` icon; `success-soft` with a check
  when done), title (`body`), subtitle (`footnote`, `ink-2`, one line with ellipsis), trailing value (`subhead`,
  `ink-2`, tabular) or status label or toggle, and a `chevron-right` (`ink-3`) if it opens something.
- States: hover `fill`; selected (`aria-current`) `accent-soft` with the title in `accent-ink` 600; pressed `fill`.
- One action per row (DESIGN.md). Extra actions go in the opened item or a swipe-free menu (no hidden gestures as
  the only way).
- **Status label:** 13 px 600 pill: done (`success`), next (accent), planned (`fill` / `ink-2`), warning, danger,
  info. Always words, often with an icon.

## Tabs

Switch sections of one screen (Daily plan, Recipes, Ingredients, Cook together). 44 high, `label-s`, `ink-2`;
selected `accent-ink` with a 3 px `accent` line under it; a `line` rule under the bar. The bar scrolls inside
itself if it doesn't fit; the selected tab scrolls into view. `role="tablist"`, `tab`, `aria-selected`; arrow keys
move. Not for switching apps (that is navigation) or views of one thing (segmented control).

## Sheet

Opens details and short tasks without leaving the screen.

| | Compact | Medium and up |
|---|---|---|
| Position | bottom, full width, up to 85 % of the height | right side, 420 px, full height |
| Shape | `radius-sheet` top corners, grabber (36 × 5, `line-strong`) | `radius-sheet` on the inner corners |
| Motion | rises (`motion-sheet`, `ease-enter`) | slides in from the side |

- `raised`, `shadow-3`, over the `scrim`. Head: title (`title-3`) and **Close at the top right** (icon button,
  `aria-label="Close"`). Body scrolls; footer with the actions stays visible, `--safe-bottom` below it.
- Sits above the bottom bar (DESIGN.md); fields full width.
- `role="dialog"`, `aria-modal`, labelled by its title; focus moves into it and returns to the opener on close;
  Escape, the scrim, Close and the system back gesture close the top sheet first (architecture page 6.5).
- Unsaved input: closing asks "Discard changes?" only when something was typed.

## Dialog

For a decision that needs an answer now: delete, discard, leave. Centred, max 480 px wide, `raised`, `radius-xl`,
24 px padding, `shadow-3`, over the scrim. Title is a question ("Delete this recipe?"), the body says what will
happen, then actions: Cancel (neutral) and the action named by its verb (destructive or primary), trailing.
Uses the native `<dialog>` with `showModal()` (focus trapped, Escape cancels). Never more than one at a time.

## Toast

A short message after an action (C-3: every save shows success or a clear error).

- Inverse colours: `ink` background with `surface` text (both themes), `radius-md`, `shadow-2`, at least 48 high,
  `subhead` 500. An icon (`circle-check` or `circle-alert`) and the message; optional one action ("Undo",
  "Retry") as an underlined bold text button, 44 high.
- Bottom centre, `space-6` above the bottom bar and the safe area; max 420 px wide; above sheets (`z-toast`).
- Stays 4 s, or 8 s with an action; never hides an error that needs a decision (use an inline message instead).
- Announced through an `aria-live="polite"` region; errors that block work use `role="alert"` inline instead.

## Empty state

Centred: 64 px circle in `accent-soft` with the `accent-ink` icon, a `title-3` title that says what's missing
("No recipes yet"), one line on why it's worth doing, and one primary button. No illustrations needed; never a
blank screen.

## Progress ring and bar

- **Ring:** SVG, track `accent-soft`, value `accent` (≥ 3:1 on the track), round caps, starts at 12 o'clock and
  runs clockwise. Label inside: the number that matters (`title-1`, tabular) and a 13 px caption ("kcal left").
  Sizes 88–168 px, stroke about a tenth of the size. `role="img"` with a full `aria-label` ("760 kcal left of
  2,000"). Value changes animate over `motion-slow` (none with reduced motion).
- **Bar:** 8 px (6 in widgets), `radius-full`, track `accent-soft`, value `accent`. Always with a label row above:
  name (600) and "68 of 120 g" (`ink-2`, tabular).
- Over target: the ring stays full and the label says "120 kcal over" in `danger` with an icon; never red alone.

## Widget frame

The shared frame from `core/widgets` (architecture page 6.7); a widget only draws its body.

- `surface`, `radius-xl`, `shadow-1`, 16 px padding (2 px at the top, where the header's own 44 px target sits).
- Header: the app's icon (20 px) and name in the app's `accent-ink` (`subhead` 600), a `chevron-right`; the header
  is the link that opens the app (INT-064), at least 44 px tall. The widget's `data-app` gives it its app's colour
  on any board.
- Me / partner: when a widget shows the partner's data, the partner's avatar appears in the header.
- Sizes S 2 × 2, M 4 × 2, L 4 × 4 ([layout.md](layout.md)); each size has its own body that shows more as it grows
  (W-1). The widget is a size container, so its body adapts to its real box.
- States: loading (the last cached picture, then live), empty (one line and an action), error ("Couldn't load"
  and Retry), **not owned** (app name, "Not in your apps yet", a "Get" button with a lock icon).
- Edit mode works without dragging: each widget gets Move and Size buttons and keyboard arrows (architecture page
  11.5).
- Each widget is a labelled region (`aria-label="Diet widget"`).
