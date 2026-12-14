# Components: controls

Every screen is built only from the components on these three pages (U-3). Each spec gives anatomy, sizes,
tokens, states and accessibility. All are in the preview, in every app colour and in Training's dark theme.

- This page: button, icon button, field, select, toggle, segmented control, chip, Me / partner switch.
- [components-surfaces.md](components-surfaces.md): card, list row, tabs, sheet, dialog, toast, empty state,
  progress ring and bar, widget frame.
- [components-navigation.md](components-navigation.md): app bar, bottom bar, rail, sidebar, paywall card,
  basic-version notice.

States used throughout: **default, hover** (pointer only, never needed), **pressed, focus** (keyboard, a 2 px
`focus` ring 2 px outside), **disabled** (still readable: `ink-3` on `fill`), **loading** where it applies.

## Button

| Variant | Fill / text | Use |
|---|---|---|
| Primary | `accent` / `on-accent` | The one main action of an area ("Save", "Ate as planned") |
| Secondary (tinted) | `accent-soft` / `accent-ink` | A second useful action ("Add note") |
| Neutral | `fill` / `ink` | Cancel, Replace, actions that aren't the app's |
| Plain | none / `accent-ink` | Low-weight actions in text flow, "Learn more", "Edit" |
| Destructive | `danger` / `on-danger` | Delete, remove, leave household; usually in a dialog |

- Size: 48 high, 20 px side padding, `radius-md`, `label` text (17/600). **Small:** 44 high, 16 px padding,
  `label-s`. **Block:** full width (sheet and paywall actions). Icon (20 px) sits before the label with 8 px gap.
- Hover: primary uses `accent-hover`; secondary and neutral get a 1 px inner outline; plain gets the soft tint.
  Pressed: `accent-pressed` and a 2 % scale-down (none with reduced motion).
- Loading: a spinner replaces the icon and the label says what is happening ("Saving…"); `aria-busy="true"`; the
  button keeps its width. Disabled: `fill` / `ink-3`, no shadow; if it's unclear why, a help line says so.
- One primary per area. Two buttons: primary on the trailing side on the laptop, full width stacked or side by
  side on the phone (sheet footers).
- Text is a verb or verb phrase in sentence case (writing.md). Never only an icon unless it's an icon button.

## Icon button

44 × 44, `radius-full`, 24 px icon. Variants: plain (`ink-2`, hover `fill`), tinted (`accent-soft` /
`accent-ink`), filled (`accent` / `on-accent`, a floating add action). A toggle icon button (the right-panel
button) uses `aria-pressed` and shows the tinted style when on. **Always an `aria-label`** (X-4). Disabled: `ink-3`.

## Field

- Label above (`subhead`, `ink-2`), always visible; placeholders are examples, never the label.
- Box: 48 high, `surface`, 1 px `line-strong` border (≥ 3:1), `radius-md`, 12 px padding, `body` text.
- Focus: border and 1 px ring in `focus`. Error: border and ring in `danger`, a message below with the
  `circle-alert` icon, `aria-invalid` and `aria-describedby`; the message says how to fix it. Disabled: `fill`
  background, `ink-3` text, `line` border.
- Help text below (`footnote`, `ink-3`). Leading icon (search) and trailing unit ("g", "kcal") are inside the box,
  in `ink-3` and `ink-2`. A trailing icon button (scan) sits inside the right edge.
- **Numbers:** `type="text"` with `inputmode="decimal"` or `"numeric"`, so there are no spinner arrows (U-6). Quick
  amounts are chips under the field ("100 g", "150 g").
- On the phone fields are full width (DESIGN.md).

## Select

Same box as a field with a `chevron-down` icon at the trailing edge (a disclosure, not a stepper). Uses the
native `<select>` so the phone shows its own picker. For more than about 12 options, or options with detail,
open a sheet with a searchable list instead.

## Toggle

On/off for a setting that applies at once (no Save). Track 52 × 32 in a 52 × 44 box, knob 28 px white with
`shadow-2`. Off: `line-strong` track (≥ 3:1); on: `accent`. Disabled: `fill` track with `line` outline, label in
`ink-3`. Markup: `<input type="checkbox" role="switch">` inside a `<label>` row, so the whole row is the target.
Label on the leading side, toggle trailing.

## Segmented control

Switches between 2–4 views of the same thing (Day / Week / Month). Track `fill`, `radius-md`, 2 px padding;
segments 44 high, `label-s`; selected segment `raised` with `shadow-1` and `ink` text, others `ink-2`.
`role="radiogroup"` with `role="radio"` and `aria-checked`; arrow keys move. If labels don't fit, use tabs or a
select, never shrink the text.

## Chip

44 high, `radius-full`, 16 px padding, `label-s`, 1 px `line-strong` border on `surface`.

| Kind | Look | Use |
|---|---|---|
| Filter | selected: `accent-soft`, `accent-ink`, accent border, check icon; `aria-pressed` | "Vegetarian", "High protein" |
| Action | plus icon, optional quiet detail in `ink-2` ("Banana 105") | Quick add, "+250 ml" |
| Input | text plus a 44 px remove icon button with `aria-label="Remove …"` | Chosen allergens, tags |

Chips wrap onto new lines; a single row that must scroll does so inside its own box.

## Me / partner switch

Shows whose data is on screen and switches it (the old profile pickers DIET-001, TRN-001 and others, per
DATA-MODEL §3.2.2).

- A segmented control with two segments: avatar (28 px circle, `person-1` for me, `person-2` for the partner,
  initial in `on-person`) and the name. On Compact only the avatars show; each segment still has an `aria-label`
  with the name.
- "Me" is always first. With no partner in the household, the switch is hidden.
- While the partner's data is shown, a banner sits at the top of the content: partner avatar, "Viewing Sam's
  diary" and the share level in words ("can view", "can view and edit"). If the level is "can view", edit controls
  are hidden, not disabled.
- Shared things that belong to both (Cook together, the household budget) don't use the switch; they show both
  people side by side (U-8).
