# Components: navigation and commerce

Part 3 of the component spec ([components.md](components.md) has the controls; [layout.md](layout.md) says which
navigation each size uses).

## App bar (nav bar)

Apple style: each screen starts with its **large title** (`title-l` 34/41) at the top of the content, with a
footnote line under it (date or context). The bar above it is clear; once the content scrolls 36 px, the bar turns
to glass and shows the compact title (`headline`, centred). Trailing: one glass **toolbar group** (avatar
switch, search on Medium and up, the right-panel button) and at most one tinted primary action (Add).

| | Compact | Medium | Expanded and Large |
|---|---|---|---|
| Height | 56 + `--safe-top` | 64 | 64 |
| Title | `title-2`, one line | `title-2` | `title-1` |
| Under the title | footnote: date or context ("Monday 14 December") | same | same |
| Trailing | Me / partner (avatars only), up to 2 icon buttons | Me / partner with names, icon buttons | same, plus the right-panel button |

- Leading: Back (icon button, `arrow-left`, `aria-label="Back"`) on any screen below the landing; nothing on the
  landing.
- At most three trailing items; anything else goes in a More menu (`ellipsis`).
- Glass tinted with the app's soft colour; the content scrolls under it and starts below it. A `glass-edge` rule
  sits at its bottom. Only `ink` and `ink-2` text on it; the Me / partner switch is a solid segmented control.
- The title is the screen's `h1`/`h2`; the router moves focus to it on every route change (architecture page 6.5).

## Tab bar (Compact)

- A floating glass capsule 8 px above the bottom edge (never mid-screen, L-7) with five equal items: four main
  sections and **More** (L-2), and a separate round **Search** button at its end, as on iPhone. Item: 24 px icon
  with a 13 px 600 label under it; at least 52 high.
- While scrolling down the bar shrinks to icons (labels hidden, still labelled for screen readers) and comes back
  when scrolling up.
- Background: glass tinted with the open app's `soft` colour, a `glass-edge` rule on top; `--safe-bottom` under the items; it sits on
  the screen edge (L-7).
- Active: the whole item on a solid `raised` pill with `shadow-1`, icon and label in the app's `ink`;
  `aria-current="page"`. Inactive: monochrome `ink-2`.
- More opens a bottom sheet listing every other section, the other apps and settings (P-1: nothing lost).
- Labels are one word ("Today", "Meals", "Cook", "Progress", "More").

## Side rail (Medium)

88 px wide, a floating glass panel (`radius-xl`, 8 px from the edges) tinted with the open app's colour. Top: the app mark (44 px, `accent` with
`on-accent` icon). Then 4–6 items stacked like the bottom bar's (pill and 13 px label), then More. Settings and
the Me / partner switch live in the app bar, so the rail stays short.

## Sidebar (Expanded and Large)

264 px, a floating glass panel tinted with the open app's colour. Head: app mark and the app name (`title-3`). Items: 44 px rows, 20 px icon in
`ink-2`, `callout` label in `ink`; active row on `raised` with `shadow-1`, text and icon in `accent-ink`, 600.
Section labels (`caption` 600, `ink-2`, sentence case, never all caps): "Other apps". Other apps' rows show their
icon in their own `accent-ink` (each row carries `data-app`). Settings at the end.

Inside the Today/Hub door the sidebar lists Today's sections and then every app; opening an app sets `data-app`
on the shell, so the tint and active colours change to that app's (U-4).

## Paywall card (an app the person doesn't own)

Opened only by the person: a locked widget, an app in the catalogue, or "Get …" on a basic-version notice. Never on
launch, never over unsaved work. On Compact it's a bottom sheet; from Medium up a side sheet or dialog.

| Part | Spec |
|---|---|
| Hero | `accent-soft` of the app being sold; app mark 56 px; app name `title-1`; one sentence on what it does; Close icon button at the top right |
| Benefits | 3 lines with check icons in `accent-ink`, plain words, AI included where it applies |
| Price | number in `title-2` (tabular), "a month" in `ink-2`; in the person's currency via the Locale engine, tax shown as the law of their country needs (Paddle, T-506) |
| Actions | primary block button "Get Budget"; plain button "See the all-apps bundle" |
| Footnote | "Cancel any time. Your data stays yours if you stop." |

Rules: the card uses the colour of the app being sold; Today is never behind a paywall; closing loses nothing;
prices on the preview are placeholders until T-501. Trials appear here once they are decided.

## Basic-version notice

When a feature links to an app the person doesn't own, the basic version still works (DECISIONS 2026-12-13), with
this notice beside it:

- A notice box: the other app's `soft` tint (`data-app` of that app), its icon in `accent-ink`, title
  ("Shopping list (basic)", 600), one sentence on what the full app adds (`subhead`, `ink-2`), and a plain small
  button "Get Grocery" that opens the paywall.
- Shown once per place, quietly, under the basic feature; the person can hide it ("Don't show again" in its menu).
- Never blocks the basic feature and never appears for an app the person owns.

The same notice box (without the "Get" action) is used for other inline information, in the open app's colours.
