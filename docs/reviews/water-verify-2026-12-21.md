# Water: fresh verification (first full pass), 2026-12-21

Verifier (P-5, U-9 critic and rules auditor), Opus 5.5, brief `docs/briefs/app-verifier-brief.txt`, COST RULE: first check, so every control of the original was compared, not a sample.
I checked `features/water` and `engines/water` at HEAD `7a8d73d`. The last Water commit is `6ef887a`, the peek split. None of the four fails from `water-verify-2026-12-18.md` has been fixed since.
I did not change app code and did not commit. I used one temporary runner, `tools/test/_wv2-shots.js`, and deleted it after the snapshot was sent. Mutations were made only in a copy at `/tmp/wvcopy`.
Evidence is in `/home/claude/work/review/water/v2/`:
- `parity.txt` and `scripts/parity.js`: real pointer clicks on `dev.html` at 13:00 and 390 px.
- `shots/`: screenshots taken on GitHub.
- `rules-check*.txt`.
- GitHub logs in `/tmp/ci/wv2-*`.

## Verdict: FAIL

The automated checks are green: goldens, ui-check, contrast, targets, the tap counter, the long-content pass and JS errors.
It fails on parity. Thirteen original controls are lost or narrowed, and none of them has the CEO's word in DECISIONS.md. The four 12-18 fails are also still open: the streak cap, the 7-day bars bunching, the words, and the display toggles.

## Control-by-control: original Hub (`assets/app.js` 709-878, 2025-2160, 1431, 4230-4433; `assets/waterpantry.js`) against the new app

| # | Original control | New app | Result |
|---|---|---|---|
| 1-3 | + first / second / third button; third hidden at 0 | Glass / Bottle / Mug; size 0 hides it | PASS (250/500/300 logged; 0 leaves 2 buttons) |
| 4 | + Custom: typed amount 1-4999 | Custom sheet: stepper ±50 and 5 chips, 0-2000 | PASS (330 + 50 = +380). Narrower: 2,500 ml can't be entered in one drink. Note |
| 5 | Custom: "When did you drink it?" time field, plus Enter to add | none: always logged "now" | **FAIL** (sheet has 0 inputs; drink logged at 780 = now) |
| 6 | Toast after a drink with Undo, "counted for your 12:30 drink" | toast "… · for 12:30" with Undo | PASS |
| 7 | Undo last drink (amount · time) | Undo | PASS (2550 → 2300) |
| 8 | Due banner: Drank it | top row "12:30 · Drank it" | PASS |
| 9 | Banner: Snooze N min (hides the banner) | moves the next drink later | Changed (P-1 #8; still not confirmed in DECISIONS) |
| 10 | Skip (missed or due drink) | skip the next drink only | PASS for the next drink. If two are missed, only the first can be skipped. Note |
| 11 | Missed drink: "I drank it" (logs it at the planned time) | tick logs it at the current time | **FAIL** (12:30 missed drink logged at 13:00; `drinkPlanned` `atPlanned` is never passed) |
| 12 | Missed drink: "Now" | tick | PASS |
| 13 | Skipped drink: "undo" (un-skip without logging) | tick logs the drink and leaves it skipped | **FAIL** (skipped=true, s=done). The only way back is the toast Undo |
| 14 | Part-filled drink: "Untick" removes the part | tick fills the rest | **FAIL** (minor; row has only tick and remove) |
| 15 | Done drink: tap the dot to untick | tick again | PASS |
| 16 | Per-drink bell (reminder on or off for one drink) | one global Reminders bell | **FAIL** (`p.remind` has no control; `sheets.js:17`) |
| 17 | Remove from plan + Undo | trash + toast Undo | PASS (6 → 5 → 6) |
| 18 | Status words: "missed", "due now", "drank at 9:10", "reminder on" | Drunk / Skipped / Next / Planned | **FAIL** (U-10/parity: a missed drink reads "Planned" or "Next"; `views-core.js:25`) |
| 19 | + Add plan: time, any amount (default = second button), Plan it | typed 24-hour time, 250/300/500, Add to plan | PASS for adding (16:20 500 ml). **FAIL**: any other amount can't be planned |
| 20 | Enter submits Plan it | Enter does nothing | **FAIL** (6 → 6) |
| 21 | Auto-plan + Undo, "No time left in your day" | same | PASS |
| 22 | 30-day bars: tap a day, see its total | scrub or tap, arrow keys, Earlier / Later 30 days | PASS ("Tue 17 Nov · 2.2 L · 88 %") |
| 23 | Past day view: its drinks, plan, log and Undo on that day, ‹ › Today | number only | **FAIL**: P-1 #5 is listed but has no CEO decision |
| 24 | Streak | "6-day streak" | PASS, but capped at 121 (fail B) |
| 25 | "When you drink" 7-day hour chart, "Busiest around 8 AM" | `engine.pattern()` exists, but no UI draws it. Insights doesn't show it either | **FAIL** |
| 26 | Pace pill, ring marker, start/end track | pace line | PASS (marker and track follow the approved mockup) |
| 27 | Ring %, "goal hit" | "Goal reached" | PASS |
| 28 | "Next: 500 ml at 3 PM" line | "Next 12:30 · 500 ml" | PASS |
| 29 | Figure wiggle and drinking animation | none | Decoration (P-1 #7, not confirmed) |
| 30 | 30 s tick, in-tab notification | 30 s timer, `notify` via Notifications engine | PASS in code; not wired to a door, so not tested end to end |
| 31 | Gym reconcile / push total | one `water` record | By design (P-1 #1, not confirmed) |
| 32 | Evening nudge "N planned drinks missed" | AUT-017 line | PASS (water-extra) |
| 33 | Pantry deduction (`waterpantry.js`) | any product, ledger | PASS (water-extra pantry select). Generalised |
| 34 | Pledge water litres | `engine.total()/goal()` | Not tested end to end (Goals engine) |
| S1 | Daily goal: typed, 1-20,000, past days keep theirs | stepper ±250, 500-6,000 | **FAIL** (no typed field; 2,700 or 7,000 can't be set) |
| S2 | Units ml/oz | same | PASS (oz on widget) |
| S3-8 | 3 names and 3 sizes | same | PASS |
| S9-10 | Start / Aim to finish by | typed 24-hour | PASS |
| S11 | Match drinks to my plan | same | PASS (match off: next drink fill stays 0) |
| S12 | Reminders | same | PASS |
| S13 | Browser notifications: asks permission; if blocked, stays off and says "Notifications were blocked" | switch saves on, asks nothing | **FAIL** (permission asked 0 times; notif=true while denied) |
| S14 | Snooze for 1-120 min | 10 / 15 / 30 | **FAIL** (narrowed; a stored 20 shows no choice) |
| S15 | Auto-plan every 1-12 h | 1 / 2 / 3 | **FAIL** (narrowed) |
| S16 | Repeat the plan every day | same | PASS |
| S17 | Show: Pace line | same | PASS |
| S18-22 | Show: Plan for the day, 30-day chart, When you drink, Streak, Drinking animation | none | **FAIL** (fail 1 of 12-18, still open) |
| S23 | Reset (widget settings Reset → `waterResetData`) | none | **FAIL** |

## Fails (all at once)

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| A | **P-1 parity: lost or narrowed controls with no CEO word.** Lost: rows 5, 11, 13, 14, 16, 18, 20, 23, 25, S13, S18-22 and S23. Narrowed: 19, S1, S14 and S15. DECISIONS.md has no Water P-1 entry, so P-1 #1, #5, #7 and #8 are still "CEO to confirm". rules-check P-1 can't see this, because home rows exist. | `parity.txt` (FAIL lines); `sheets.js:8-17,42-48`; `views-core.js:25`; `engine.js:83-88` | Custom sheet: add a "When" time field. Plan sheet: add a typed amount, Enter to add, and Skip / Un-skip / Untick / bell on every row. Tick on a missed drink should ask "At 12:30 / Now". Add "Missed" and "Due now" status words. Settings: a typed goal (500-20,000), any snooze and auto-plan hours, the 5 Show switches, and a Reset. Draw `engine.pattern()` (Insights or the 30-day sheet). Ask permission when Browser notifications is turned on. Get the CEO's yes or no on P-1 #1, #5, #7, #8 and on anything above that is not restored, and log it in DECISIONS.md. |
| B | **The streak stops at 121 days** (still open from 12-18). | `scripts/streak5y.mjs`: `streak 121`; `engines/water/config.js:14` `windowDays: 120` | When the streak reaches the window edge, read older days, or keep a running streak. Add a golden case through the engine. |
| C | **The 7-day bars bunch into 84 px of a 328 px button** on GitHub Chromium, in every look, L and T, light and dark (still open). | `_wv2-shots` log: `{"btn":328,"ai":"flex-start","span":84}`; `shots/precision-L-390.png` | `water.css`: `.bars7btn{align-items:stretch}` |
| D | **U-10 words** (still open). There is a hint under 9 settings rows ("24-hour time" ×2, "A button press ticks the open planned drink closest to that time"…). `MESSAGES.off` "Turned off in Water settings." shows inside Water settings. The Insights sub-title is "Plain advice first, the numbers behind Why?". The Insights table has ISO dates "2026-12-07". | `shots/*-sheet-settings.png`; `sheets.js:34,42-45`; `insights.js:27`; `parity.txt` O-pattern-ins | Names only, with an info tap for any explanation. `svc()` returns '' for `off`. Drop the sub-title. Show dates as "Mon 7 Dec". |

Notes (not fails):
- Custom amount is capped at 2,000 ml in 50 ml steps (row 4).
- If two drinks are missed, only the first can be skipped (row 10).
- ui-check overlap WARN "clipped 173>173" (S daylight 390) and "788>788" (W daylight 820): equal sizes, a rounding warning.
- The widget is not wired into any door (`registerWater` is used only by `dev.html`), so it is not reachable in the real app yet.

## Checks run

1. **Parity:** the full table above, 54 controls, with real clicks (`parity.js`, 0 JS errors).
2. **Correctness:**
   - `node --test` Water: 45/45 pass (46,943 golden comparisons).
   - My breaks, made in a copy: `sips.js` matched drinks lose their planned time, 1 test failed; `units.js` oz rounding changed to floor, 2 failed. Both bite.
   - Tap counter (`training-taps.js`, GitHub, default limits): S 1/1, M 3/3, L 15/15 (8 daily ≤2, 7 weekly ≤3), Wide 7/7, Tall 10/10. Daily max 2, weekly max 3. Undo works by toast and button.
3. **Look (GitHub):**
   - ui-check for S/M/L at 390/820/1440, W/T at 820/1440, × 3 looks × Larger: all PASS.
   - Dark L (390/1440, Larger) and dark T: PASS.
   - contrast.js L 390, T 1440, dark L 390: 0 low.
   - buttons.js: 0 below target.
   - water-long.js: PASS. water-extra.js: PASS. Text ≥ 13 px, targets ≥ 44 px.
   - Mockup: matches apart from fail C.
4. **Words:** fail D.
5. **Privacy:**
   - No names, emails or keys in `features/water` or `engines/water`. `costco` appears only in the README's P-1 text.
   - The services go through `call()` on the server side.
   - Rules tests were not re-run, since the code hasn't changed from 12-18 (166/166 then).
6. **Speed:**
   - Build budget: water peek 8.4 KB gzip, over the 8.0 KB budget but within its recorded debt (the build passes).
   - Engine with 5 years of data: auto-plan 2.2 ms (about 8.7 ms on a phone); everything else <0.1 ms.
7. **rules-check** (`--all`): overall FAIL (10, repo-wide: P-9 personal data in diet, R-1 sw.js, A-2, C-1, U-2). No line names a `features/water` or `engines/water` file.

## Not tested

- Real phones and Safari.
- Real web fonts.
- The Swift Health build.
- The real Notifications engine path. Water isn't wired to a door.
- Pledge and Goals reading the water total end to end.
- The Firestore rules (not re-run).
