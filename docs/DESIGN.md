# Design rules

These are Bhargav's standing rules, collected from the working sessions. Every new screen and every
redesign must follow them.

## Goal

A finished, professional product, at the level of an Apple app: calm, clear, readable, consistent
across phone and laptop. Each app is redesigned **phone first, then laptop**, one app at a time.

## Never lose anything

- Every original feature, function, button and link must still work after a redesign.
- Prove it: compare every visible control in the original with the new version, and run the
  functional checks. A feature may move (for example into a "More" sheet) but must not disappear.
- If a feature is removed on purpose, it is Bhargav's decision and goes into DECISIONS.md.

## Preview first

- Show a mockup (a screenshot of a working prototype, or a drawn mockup) before any layout or
  behaviour change, and wait for an OK.
- Pure bug fixes that restore intended behaviour can ship directly, with a before/after screenshot.

## Readability (most important)

- All text visible and readable. No clipped sentences, no text hidden behind bars, no cut-off dropdowns.
- Contrast at least 4.5:1 for normal text and 3:1 for large text (≥ 24px, or ≥ 18.66px bold).
  Check every page, every pop-up and both profiles.
- Minimum text size about 12px; body text 14–16px; bigger is better on the phone.
- Light themes stay light on the phone. On the dark laptop look, text is always light.
- Watch Anusha's profile separately: her pink accent and light palette have caused unreadable text before.

## Layout

- Phone ≤ 700px, laptop ≥ 701px. Test at 360, 390 and 430 (phones), 768, 1024, 1280, 1440 and 1920.
- No sideways scrolling at any width. Wide tables scroll inside their own box.
- Phone: bottom navigation bar with the main tabs, a "More" sheet for the rest, sheets for secondary panels.
- Laptop: use the width. Lists on the left, the open item in the middle, extras on the right, segmented tabs on top.
- Pop-ups sit above the bottom bar, close button at the top right, fields full width on the phone.
- Bars that stick to the bottom (like Save Workout) sit at the screen edge, never floating mid-screen.

## Colour

- Each app has its own colour (see ARCHITECTURE.md), and the Hub's sidebar, bars and glow take on the open app's colour.
- Current app looks: Training dark with lime; Clock dark with blue; Diet light cream with tomato
  (Anusha's variant uses a deeper pink); To-Do coral.
- Bhargav vetoed gold for Clock, and asked for blue.
- Buttons with white text must reach 4.5:1 against their colour (Diet's tomato was darkened to `#BE3C1E` for this).

## Controls and icons

- Real icons (inline SVG or Lucide), not emojis, in navigation and buttons.
- No up/down arrow (stepper) controls.
- Every control labelled for accessibility (`aria-label` on icon-only buttons).
- Titles fit on one line (for example "To-Do" must not wrap on the phone).

## Behaviour

- One clear action per row. On the laptop, only one exercise is open at a time.
- Show amounts the way people use them: for big-pot recipes show grams of cooked food per plate, not raw ingredients.
- Keep the two people side by side where they share things (Cook together, shared budget, shared tasks).

## Process

- Phone mockup, then build the phone version, then the laptop version.
- Then test: functional checks, control parity with the original, contrast scan, clipping scan at all widths,
  pop-ups, both profiles, no JS errors.
- Then ship, and Bhargav confirms before the next app starts.
- Report honestly, including what was not tested (real iPhone Safari, real data, Firebase sync).
