# Polish backlog (fix once, in the real build)

CEO decision 2026-12-16: mockups get blocker fixes only; these polish items are fixed when the real widget is built (Step 5/6). Each item names the widget page and the reviewer's SIGNOFF line it came from.

## Training
- Large set rows ~2px apart; Tall goal numbers ~4px apart; Wide evening lists exercises in both columns; toast over a full-height phone sheet; re-test Medium "Floor mode" with Larger text.
- (Lean review after the move to normal looks, 2026-12-17) Rest strip's progress line sits on the strip's bottom edge and reads detached from the rounded box on phone; laptop L/Tall "Last 57.5 × 8, 8, 7, 6" ends in an ellipsis (ui-check warn); with Larger text at 390 the phone frame's "Tuesday, 15 December" line is clipped by the frame (ui-check warn); the laptop demo control bar is sticky and sits over the top of the board when scrolled (demo chrome only).
## Calendar
- Always show "N more" when rows are hidden; Daylight Medium ~40px gap; Wide shows "2 more" with free space; clash sample should open showing the clash.
## Grocery and Cook together
- Grocery L Daylight shows one list row; Grocery Tall chips cut at the right edge (fade); Cook plate number crowds its margin with Larger text (Quiet precision); "tap" wording on laptop.
## Clock
- One selected-chip style in both sheets; space under the date on Wide; Medium row text alignment (builder fixed in round 2; confirm in build).
## Notes
- Daylight S/M tiles fit one item (~40px gap) — shared cell-height item.
## To-Do and Up next
- With a focus running, To-Do L shows one task row (second row only if it fits; Daylight has no room): a slimmer focus strip would keep two rows.
## Schedule
- Wide fits only whole items now (nothing clipped), so Quiet precision shows 3 items in most days with ~20px spare: tighten item height so 4 fit.
- Wide day header now selects the day and opens This week at that day (to reach hidden items): Bhargav to confirm this behaviour in the mockup OK.
## Chores
- No polish items from the lean review (toast fixed as a blocker).
## Photos
- Round-2 fixes confirmed; heart sits in the sheet header in View only (not in Frame in widget) — check that is intended.
## Diet
- Phone toast raised inside a sheet sits at the top over the status bar (readable, but covers the clock); Habits sheet itself does not say the habits are placeholders (only the job table does). (T-202 Diet lean review, 2026-12-17)
## Budget
- Small tile drops the pace line in Almanac and Daylight (pace still on M and L); phone toast raised inside a sheet sits over the status bar. (T-202 Budget lean review, 2026-12-17)
## Water
- Plan time field accepts "2pm" but shows times as "9:00" rather than "09:00"; phone toast raised inside a sheet sits over the status bar. (T-202 Water lean review, 2026-12-17)
## Shared (all widgets)
- ~~Daylight sheets 92% white: Today tab bar shows through — make opaque.~~ Done (looks: --look-sheet is the opaque surface in every look).
- Daylight S/M cell height leaves ~40px empty in several widgets.
- Toast standard everywhere: 7 s with Undo, pause on hover/touch/focus, never covers sheet buttons, stays where it appears.
## Today (paged phone, design lead 2026-12-17)
- Day rings (Precision phone, page 2): "480 / 2,000 kcal" wraps to two lines; shorten to "480 / 2,000" with kcal in the label, or narrow the rings.
- Up next M on page 2 leaves ~90 px empty under two rows when the stack holds only two items.
- Precision/Almanac page 1 has ~180 px empty under the day thread at the morning sample; let the thread show Then rows to fill, as on tablet.
- preview.html: the 60 controls the button check cannot uncover (inside scaled laptop frames behind other frames) are not measured (their signatures are measured elsewhere on the page unless listed by SHOW=1); a full-size section per look would let every one be measured.
- A done tick forced into a disabled state (never used today) shows its check at 1.8:1 on grey; give ticks a disabled style if one is ever needed (buttons.js TODAY=scroll, Precision Grocery).
- preview.html's live "Show toast" demo toast is fixed to the viewport and can float over a static sheet frame (ui-check Daylight Larger 390 "toast covers Close"); place the demo toast inside its own frame.
- Daylight phone: To-Do M list cut at the bottom (ui-check warn "Book dentist… 330>330"); part of the shared Daylight S/M cell height item.
