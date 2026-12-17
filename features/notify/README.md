# Notifications settings (`features/notify/`)

One sheet, "Notifications", on the kit sheet (`core/ui/sheet.js`): Notifications on/off, Pause everything today, Tone (Gentle, Direct), Most nudges a day (2, 4, 6, 8, with "Why?" for the details), Quiet hours (from, until),
Show names on the lock screen, and every app with a switch; "Choose" opens that app's kinds, each with a switch, the time we learned ("Usually around 07:02"), and safety rows locked on.
Every control saves at once. Words follow U-10: names only, one short help line, long text behind "Why?".

| File | What |
|---|---|
| `view.js` | pure HTML from a model (`sheet(model)`) |
| `sheet.js` | `openNotifySettings(engine)`: opens the sheet, routes `data-act="nt.*"`, redraws keeping scroll and focus, a bad time springs back |
| `html.js`, `notify.css` | small helpers and the few extra styles (kit tokens only) |
| `dev.html`, `dev.js` | dev page with an in-memory engine: `dev.html?open=1`, `?look=almanac`, `?text=large` |

Tests: `node --test features/notify/test/*.test.js` (6) and, with Playwright,
`NODE_PATH=$(npm root -g) node tools/test/ui-check.js "features/notify/dev.html?open=1" --widths 390,820,1440 --larger --no-toast` (3 looks x 3 widths x Larger text: all PASS) plus a click job (tone, cap, Why?, Choose, pause, quiet hours).
Not done: not wired into the Hub's settings page (the door passes its engine to `openNotifySettings`); dark theme not checked; no mockup approved by the CEO yet (CLAUDE.md: show a mockup before a layout change, this is a new sheet).
