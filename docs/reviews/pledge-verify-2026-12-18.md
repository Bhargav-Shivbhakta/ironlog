# Pledge: fresh verifier review, 2026-12-18

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this. Brief: `docs/briefs/app-verifier-brief.txt`. Approved mockup: `design/pledge-10.html`.
Evidence (screenshots, raw tool output) is in `/home/claude/work/review/pledge/` on the review machine (not committed). No app code changed. Nothing committed.

## Verdict: FAIL

The engine, parity and core jobs are solid. It fails on the look (it does not match the approved mockup, mainly on the laptop), on one privacy promise, on door speed and on U-10 in Settings.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **Laptop app screen does not match the mockup.** Mockup laptop frames: a left side list (Today, Pledges, Recap, Partner) and two columns (pledges list, then early warning and recap on the right). Built at 1440: the phone bottom tab bar stretched across the whole width, and one centred column with wide empty sides. | `app-today-1440.png` vs `mockup-1440.png` (Laptop · Today) | At ≥ 701 px, use the side list and the two-column grid from the mockup's laptop frames. |
| 2 | **Phone Today does not match the mockup.** (a) Linked rows show plain grey text "Ticked itself from Skin at 9:40 am". The mockup gives each linked row its source as an icon, colour and word (Training, Water, Skin), and its Built-from note makes that the rule. (b) Every row has a strip of 7 day stamps, which the mockup does not have. It makes Today busier ("Calm, not crowded"). (c) There is no "+ New pledge" on the Today tab (mockup has it; built only on Pledges tab, `features/pledge/app.js:25`). (d) The header is plain text "Pledge"; the mockup uses the app tile in Pledge colour. | `app-today-390.png` vs mockup Phone · Today | Make the source line the coloured source tag, leave the stamps in the ticket sheet (or make them a widget option only), and add the New pledge button under the Today list. |
| 3 | **"Show pledge names to my partners: Off" is not honoured.** The setting `shareTitles` (default false, `engines/pledge/engine-extra.js:13`) is only read to draw the Partner sheet (`features/pledge/prep.js:13`). What a supporter really gets is `SH.view(p)`, which hides the title only when `p.hideTitle` is set (`engines/pledge/share.js:9`). Same for `invites()` (`engine-extra.js:57`). Nothing ever writes `hideTitle` (grep: only read sites). So a supporter sees the title and the prize name even though the screen says "Off: they only see 'A pledge'". pledge-ten §6 says titles are hidden by default. | code trace above | Pass `!settings.shareTitles` (or a per-pledge `hideTitle` set from it) into `SH.view` and `invites()`. Add a test: a supporter with the setting off gets "A pledge". |
| 4 | **The privacy hiding is done only in the client.** `pledges` is a `shareableKind` (`firestore.rules:72`) and the default share level is 'edit'. So a household partner can read the whole pledge record (notes, numbers, source facts, prize photo inline up to 60 KB). The view filter in `share.js` runs in the partner's own client. | `firestore.rules:66-75`, `engine-extra.js:55-61` | For the Security reviewer: serve the supporter view from a function or a separate public-view record, or keep notes, vals and the photo in a private sub-record. Emulator rules tests could not run here. |
| 5 | **Speed of the Pledge door (S rules).** `tools/perf/profile.js --only pledge --vp phone` (slow 4G, 4x CPU, median of 2). Source: 1,324 KB raw / 472 KB gz, 258 files, ready cold 5.53 s, warm 2.19 s, long tasks 6 (worst 148 ms). `--root dist`: 801 KB raw / 284 KB gz, 78 files, cold 3.69 s, warm 1.13 s, long tasks 6 (worst 192 ms). Budgets: 80 KB, 1.5 s / 0.5 s, 50 ms. | profile output | Profile the door to see how much is the shared shell and how much is Pledge (the widget first paint is in budget: build.js `pledge (peek) 3.2 KB` gz). Lazy-load the sheets and the engine behind the peek on the door as well. |
| 6 | **U-10 in Settings.** 4 of the 5 options have a hint line under them (`features/pledge/sheets-more.js:78-81`). Two of them say "Not switched on yet. It needs a key on the server." (jargon). "Use steps and sleep from Health" is shown **on** by default (`DEFAULTS.health: true`), while its own line says it does nothing here. | `sheet-app-390.png` | Names only. For off items use one word ("Not available yet") behind an info tap. Show Health off and disabled on the web. |
| 7 | **The note field's placeholder is cut off at 390.** In the ticket, "One line, for later" needs 138 px but has 96 px, so it shows "One line, for late". ui-check does not measure placeholders. | `parity-ticket-own.png`; measured in `shots2.txt` | Put "Save note" under the field, or make the field full width. |
| 8 | **"How it is going" says the same thing three times, and its numbers are not behind Why?.** It shows "You keep this one almost every day." / "You are keeping it up." / "Most of your recent days were kept.", then "8 of the last 8 days (100%)" and a "The numbers" block, all without a tap. U-10: one idea, numbers only behind Why?. | `parity-why.png` | Keep one headline and one line, and put the Kept and "The numbers" rows behind Why?. |

## Passed (with evidence)

- **Golden tests**: `node --test engines/pledge/test/*.test.js features/pledge/*.test.js`: 48 pass, 0 fail, 0 skipped (live app loaded; 3 zones). My own breaks: `core.js:67` `missed > allowed` → `>=` made golden-calc fail 3 of 4; `sources.js:130` protein `0.9` → `0.85` made golden-sources fail 3 of 5. Both restored (`cmp` identical; golden 9/9 pass again).
- **Parity, 10 random ids with real pointer clicks** (`parity.js`, seeded shuffle): all 10 PASS. PLG-003 (4 rows, "1 of 3 kept today"), 026 (Times a week 4; day chip toggles), 040 (source "One block"), 056 ("All chores due"), 080 (check in → "Checked in · 12-day streak", Undo → "Undone"), 082 (Skin "Ticked itself", tick disabled, 0 of 14 day stamps enabled), 084 (Claim → "Claimed. You earned it: Spa afternoon" with Undo), 088 (prize "Movie night, 8 more ticks"), 090 (photo file → "Change photo", save → "started"), 101 ("How it is going" Insights cards; the Hub Insights page itself is not wired). 0 JS errors. Feature map: all PLG ids have a home row (`home-map-pledge-clock-checklist.md`); PLG-001/002/008 dropped per README (P-1 reasons given); rules-check P-1: 0 lost or homeless.
- **Core jobs and taps**: ui-check jobs PASS everywhere: L 26 (L 8 + Setup 17 + 1), S 4, M 9, Wide 10, Tall 9, App 8. Tap counts: daily ≤ 2 (check in 1, past day 2, claim 1), weekly ≤ 3; Undo works from the toast (check in, rest day, delete, claim).
- **ui-check** 3 looks × 390/820/1440 × normal and Larger: S, M, L, App all PASS. Wide and Tall at 820/1440 PASS. pledge-one S at 390/1440 PASS. Long content (`long=1&many=30`) on L and App PASS. Empty M PASS. Every check (text13, targets 44, contrast, scroll, overlap, js) passed. 8 configs died with "browser closed" (load on a shared machine); I ran each one again and it passed. The only warnings are "clipped Pledge widget 358>358"-style lines in Daylight and long-L. The numbers are equal, so these are rounding, not real clipping.
- **contrast.js**: app.html 390, 0 low of 30; dev L 1440, 0 low of 18.
- **Engine hot paths, 5 years** (`perf.test.js`, 12 pledges × 1,700 days): load 11 ms, list+calc 5.2, tick 4.2, syncLinked 12.9, exportCsv 30.8 (all < 50).
- **Privacy, repo**: no names, emails or keys in the Pledge files (grep). No `fetch` in the client. AI goes through the server door (`functions/ai/tasks-more.js:63-70`, `functions/test/ai-pledge.test.js` 5/5 pass, fake key). The AI and photo toggles stay off without `ready.*`. Prize links get `https://` added in front, so a `javascript:` link cannot run.
- **Words**: Automations sheet shows names and Do it / Ask me / Off only (the `does` lines are hidden). Ticket and form wording is plain.

## rules-check (`node tools/check/rules-check.js`, whole repo: FAIL, 10 FAIL)

Lines that name Pledge files:
- A-2 line cap: `design/widgets/pledge.html 1591`, `apps/pledge.html 682` (old files, not the new layer).
- C-1 duplicates: `dueToday` (apps/pledge.html, assets/pledge-widget.js, design/widgets/pledge.html, engines/pledge/core.js), `weekBlocks`, `weekTicks`, `toggleDay`, `dayNo` (features/pledge/sheets.js + widget-views.js), `cardHtml` (features/pledge/insights.js and 4 others), `restorePlan` (engines/pledge/portio.js, engines/training/backup.js).
- D-2: `apps/pledge.html 84` Firestore calls (the old app).
- K-5: `features/pledge/app.js` 1 flagged write (`app.js:41` `root.innerHTML`, the body is built from escaped parts; static look only), `features/pledge/widget.js` 6 writes, 0 flagged.
- P-9, K-2: no finding in a Pledge file.
- Q-1: 1 failing test, `features/integration/round4.test.js` "a new peek.js needs its line in lazy.js PEEKS". The missing entry is **chores**, not Pledge (`pledge` is in `lazy.js:46`).
- K-1 emulator rules tests: SKIP (no emulator here).

## Could not test

- **Dark theme**: the kit has no dark theme (`grep dark design/kit/*.css` = 0; the pages say `color-scheme: only light`). This is a gap in the kit, not in Pledge.
- Real fonts: fonts.googleapis.com is blocked here, so every screenshot (mockup and build) uses the fallback font.
- `tools/perf/taps.js` only measures the Today and Diet doors, so I have no Pledge tap latency.
- `buttons.js` only measures two fixed pages, so it was not run for Pledge.
- Firestore rules allow/deny tests (no emulator). Offline on a real device. Reminders on real phones. Native items (#22, #23, Health).
- Cross-app links both ways through the door's ports. The other apps' side is not wired in the dev page.
- Automations PLG-AUT-3 to -7 and -9: only the mode switch was clicked here; their effects rest on the builder's engine tests.
- Both owners using it, and re-rating.
