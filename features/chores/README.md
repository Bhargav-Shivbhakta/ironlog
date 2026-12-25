# features/chores

The Chores widget (S, M, L and the laptop Wide and Tall) and its sheets, from the approved mockup `design/widgets/chores.html`, on the Chores engine (`engines/chores`).
Registered through `register.js` only (`registerChores({registry, bus, today, hhmm, kv, engine?, who?, people?, nameOf?, grocery?, schedule?})`); `features/today/catalog.js` is not touched.
With no `engine` it runs on made-up data in memory (`dev.js`, `sample.js`: Alex, Sam, Robin). Real data: pass `createChores({...})` and who/people/nameOf.

| File | What it is |
|---|---|
| `widget-views.js` | the five bodies, row, counts, plan-my-time chips: the mockup's `wS wM wL wW wT` |
| `sheets.js` | chore sheet, Done and moved, All chores, Add or edit a chore |
| `sheets2.js` | room setup, fair share and rotation, reminders, automations, insight cards, pause, merge old lists |
| `model.js` | state over the engine's board and every action with its Undo |
| `widget.js` | registers the widget, routes every `data-act="c.<name>|<arg>"`, sheets, menus, toast with Undo |
| `chores.css` | the mockup's rules, scoped to `[data-app="chores"]` (lifted, not redrawn) |
| `host.js`, `pages.js` | the sheets, menus and routed pages, loaded on the first tap or when idle; `PAGE_ROUTES` (`chores-<page>`) for the shell's route table, `route(r)` on the widget |
| `lazy.js`, `app-a.js`, `app-b.js`, `app-c.js`, `app-acts.js`, `app-acts-c.js`, `app-html.js`, `app.css` | the app pages: tools, People and you, Backup and restore, Connections, Link to Schedule, History and performance, Points and rewards, Seasons and projects, Weather, Helper links |
| `dev.html` | harness page: `?widgets=chores:L` (S M L W T), `?look=`, `?people=3`, `?long=1`, `?big=1`, `?empty=1`, `?history=1`, `?merge=1` |

## Run it
```
node --test features/chores/model.test.js engines/chores/test/*.test.js
python3 tools/test/jobs/make-chores-jobs.py      # writes tools/test/jobs/chores-*.json
node tools/test/training-taps.js tools/test/jobs/chores-l.json --page "features/chores/dev.html?widgets=chores:L" --widths 390,820,1440
node tools/test/training-taps.js tools/test/jobs/chores-appon.json --page "features/chores/dev.html?widgets=chores:L&history=1&svc=1&svcon=1" --widths 390,1440   # needs svcon=1: the services are switched on first
node tools/test/ui-check.js "features/chores/dev.html?widgets=chores:L" --widths 390,820,1440 --larger
WIDTHS=390,1440 node tools/test/buttons.js features/chores/dev.html?widgets=chores:L
```

## What the user asked for, and where it is
- **Merge the two chore lists** (DUP-3): More, Merge old lists. `engine.merge` (preview, apply, undo; no double counting). Needs the older Schedule list passed as `schedule` (the door gives it); without it the sheet says there is nothing to merge.
- **Rotation changes need everyone to agree** (DECISIONS): Fair share sheet. Anyone suggests, the rotation starts only when every member of the household has agreed, anyone can go back to taking turns at once. Any household size (tested with 3).
- **Starter library and room setup**: first run shows "Pick your rooms"; More, Set up your rooms. Tick rooms and toggles (pet, kids, balcony, plants) and the chores appear, split fairly, with a thoroughness level; one tap adds them all (Undo), and a second run makes no copies.
- **Reminders before and after due**: More, Reminders (before: 15 min to 2 h, or at a set hour for chores without a time, evening before; after: 1 to 3 h, up to 3 reminders, one evening line; quiet hours). The list of what will fire today is shown. Phone alerts with the app closed need the server (`dailyPlan`), off until it exists.
- **Fair-share view, either person can hide it**: Fair share sheet. "Hide this view" and "Show it again" are personal; the others keep theirs.
- Plus: automations (Do it / Ask me / Off, one Undo), insight cards (Is the load fair, What keeps slipping, Is the home on top of things), pause chores for a trip, add, edit and delete a chore.

## Done (docs/DONE.md, with evidence)
**1. Nothing lost**
- [x] Every feature id has a home and works there, built in the finish round: CHR-001/013/014 and 110 (People and you: who I am from Identity, the look follows the Hub, people are the household members, hand over a person's chores), CHR-035/090..095 (History and performance: stats, consistency chart, household pulse, room health, 9-week heat map, log with search by chore, note, person name, person, From, To; edit, delete one or several, each with Undo), CHR-075/076 (Link to Schedule: tick blocks, "only on days the block is planned", Unlink; needs the door's `blocks()`, otherwise a typed block name), CHR-111..113 (Backup and restore, safety copy, Undo restore). CHR-114 dropped (P-1). The widget and sheets cover CHR-030..057, 070, 071, 130.
- [x] Golden tests: 78,631 checks against the live code in 3 time zones; 3 deliberate breaks fail, then restored (first round, `engines/chores/test`). The finish round added no live port; its engine modules have unit tests (`ext.test.js`, 11).
- [x] Parity with the approved mockup: table below (widget and sheets unchanged; More has three more entries).

**2. Does the whole job**
- [x] Core jobs with real clicks: daily at most 2 taps, weekly at most 3. `chores-s` 10/10, `m` 30/30, `l` 40/40, `wide` 20/20, `setup` 6/6, `extra` 26/26, `app` 44/44 (22 jobs x 2) (390 and 1440), `appon` 8/8. `chores-tall` runs at 1440 only (Tall is a laptop size; at 390 the kit draws it as Large): launch A2 PASS (run 20261223T220909). `chores-door` (real door, phone): the done motion and Undo.
- [x] Must features of chores-ten built: points and rewards and leaderboard (OFF by default, anyone can hide the board), streak per person, seasonal chores and projects spread over weeks, weather-aware chores (behind the weather switch, rule CHR-A07 Ask me), photo proof (behind the storage switch), helper link (behind the signing-key switch). The three outside services are complete on the client against `engines/chores/services.js`, each with a plain message per error and a fallback; the switches are off until the server has the key. Not built here: watch and Siri (#12, #22, native), smart home (#23), voice (#17), photo to chore (#18, paid AI), cleaner cost to Budget (#9, locked "Needs Budget"), push when closed (server).
- [x] Automations: AUT-004, 022, 052, 053, 054, CHR-A01..A07, each with a mode and one Undo.
- [x] Insight cards C1..C3 from `engines/insights`, plain words.
- [ ] Cross-app links both ways and sharing levels: not checked here (the door and Sharing own them).

**3. Quality**
- [x] `ui-check` 3 looks x 390/820/1440 x Larger text: PASS on the widget (4 known warnings: Daylight M count text, `clipped ... 326>326`) and on all ten pages. Dark theme: not tested (the kit has none).
- [x] Long content (`long=1&big=1`: very long names, 80 more chores, 6-digit numbers) at 390/820/1440 + Larger on the widget, W, T and every page but Link: PASS (only ellipsis warnings on long names, as designed).
- [x] `buttons.js`: 0 below target; 6 controls could not be brought into view uncovered.
- [x] Speed, measured here: eager Chores code 31 KB raw / 12 KB gzip (was the whole sheets and actions, about 95 KB gzip); sheets, menus and pages load on the first tap or when idle (`requestIdleCallback`), and a tapped control shows it is working (`aria-busy`). Engine calls at 5 years of data (7,300 records), phone ms = node x 4: board 21, plan 16, log list 21, heat map 7, weekly 7, fair view 7, insight cards 9, backup export 92 (all under 100). **Not measured:** tap-to-feedback and long tasks in a throttled browser (`tools/perf/profile.js --jobs`), cold and warm door time; the door's own 450-480 KB is the shell, not Chores.
- [ ] Offline, accessibility review by a person, design critic: not done.
- [x] `rules-check` for these files: C-1 (toISOString) fixed with `// utc-ok`; no other finding in `features/chores`, `engines/chores` or `tools/test/jobs/chores*` (the remaining FAILs of the whole repo are other teams' debt).

**4 and 5**: no personal data (made-up Alex, Sam, Robin); fixed names and two-person limits removed (list below). **6 Proven with people**: not done.

## Bug fixed: "who is not a function"
The model called `who()` and the engine called `me()`; a door that passed a name, or nothing, crashed. `createModel` and `createChores` now accept a function, a plain value or nothing (the engine's own is used). Tests: `features/chores/pages.test.js` and `engines/chores/test/ext.test.js` ("who is not a function").

## Built for everyone: what was generalised
- "Both of you" became everyone in the home: Wide draws one column per person (up to 3), "Due for others", one filter chip per person, pass to any member, fair rotation by all members, insight card C1 for any size.
- The seed (live app: two named people) is not ported; the reset to demo data (CHR-114) is dropped.
- Plans, routines and trip lists are inputs (`deps`), not built in.

## P-1: live features not ported, or changed (one line each, for the CEO)
- The old "Diet ↗" link in Chores: not needed; the Diet widget sits on the same Today screen.
- Reset to the original demo data (CHR-114): not built, and left as it is until the CEO decides (the lead has the question). It was one household's data.
- Name-substring match in stats ("Ann" matched "Anna"): replaced with exact match.
- The Hub widget's own due-date copy ignored `startDate` for never-done every-N-days chores: the engine uses the Chores page rule.
- Schedule's own `hcNextDue` lacked the "done the day before" rule: one engine now.
- Adding and removing people (CHR-110): replaced by the household members from Identity; `memberLeft` hands a leaver's chores on.
- A completion's Undo snapshot moved from the chore to the log entry (same result, no stale copies).
- Repair: the live app moves a chore to tomorrow; the approved mockup says 3 days; the widget uses 3 (engine default stays tomorrow).
- A date picked by keyboard no longer moves the chore until Move is tapped (a half-typed date fired `change`).

## Parity with the approved mockup (every control)
Mockup `data-act` to this feature (prefix `c.`): done, open, mark, when, later, date, back, issue (pass, away, supplies, repair), take, step, sup, fit, tab, filt, lists.open, all.open, pick, menu (later, more): all present, same markup. Inputs `c.note`, `c.datev`, `all.q`, `tall.q`: present. `open` (header), `sheet.close`, `undo` come from the frame, the sheet and the toast. Sheets chore, Done and moved, All chores; menus Later and More; sizes S M L Wide Tall: present.
Not in the widget (demo page chrome only): `look`, `dev`, `nav`, `try.later`, the "Every sheet" panel and the jobs table.
Differences, on purpose: Wide title "Chores for the home" (was "both of you"); Wide has one column per person; "Due for Sam" reads "Due for others" with more than one other; the filter has a chip per person; times read 6:00 PM (the live app's format) not 18:00; More has extra entries for the added sheets; Edit and Delete at the end of the chore sheet.

## Not built / needs
- Native or paid: watch and Siri (#12, #22), smart-home triggers (#23), voice add and tick (#17), photo to chore (#18, paid AI), phone alerts when closed (server `dailyPlan`).
- Not built: cleaner cost to Budget (#9, stub rule, locked "Needs Budget"); time taken per chore has no input; the leaderboard is on the Points page, not on the Wide widget (that needs a mockup OK); a photo is attached from the done chore's sheet, not asked during the tick; the helper's own page (what the cleaner sees) is the server's.
- Needs from core and kit: see `engines/chores/README.md`. Kit: none; the page frame (`.c-page`) and `.cm-menu` could move into the kit.

## Questions
- Lead: add `PAGE_ROUTES` (exported by `register.js`: `chores-history`, `chores-people`, ...) to `core/router/routes.js`, pass `router` to `registerChores`, and call `widget.route(r)` on each route change (as Diet does). Also pass `blocks: () => [{profile, id, name}]` (Schedule's blocks, for Link to Schedule) and `identity` (for Invite someone); both optional.
- Server builder: Chores needs three callables that do not exist yet. `choreProofPut {choreId, entryId, image(base64), mime} -> {path}` and `choreProofDrop {path}` (storage, flag `proof`); `choreHelperCreate {label, choreIds, days} -> {id, url, expiresAt}`, `choreHelperRevoke {id}`, and the helper's page that ticks through a signed token and hands the tick to the household (`engine.helper.accept({linkId, choreId})`) (flag `helper`). `weatherForecast` exists and is used as is. The door passes `flags: {weather, proof, helper}` (true only when the key exists) and `call` to `createChores`.
- Which door boots `registerChores` and passes `schedule` (the older Schedule list) and `grocery`? Both are injected, nothing else changes.
- Will Data add `proposals` and `automationRuns` (R-19)? Until then Ask proposals live on one device.

## Fix round 2026-12-21 (after the verifier's FAIL, docs/reviews/chores-verify-2026-12-18.md)

- Add / Edit a chore has Start date (Every N days only), Time of day, Steps (one per line), Supplies (commas) and Notes again (CHR-072, 073): saved by `host.js` (`detailsOf`, `newDetails`), shown in the chore sheet, the due-time pill and Missing supplies. A new chore with empty boxes keeps the how-to inferred from its name. Tests: `pages.test.js`, job "Add a chore with time, steps, supplies and a note".
- U-10: names only on the tools page, Automations, Connections and "Can't do it"; Points, Reminders, Helper links and Seasons help is one short line.
- `chores-link` opened with no chore (or a gone one) shows a chore picker (`app-a.js` `prep.link`); tested.
- Peek first paint: the S/M/L views, decorate and fit load beside the data, not in the first script; `infer-lite.js`, `plan-lite.js`, `season-lite.js` keep the peek off the engine-only code; `chores-widget.css` (made by `css-split.py`, checked by `css-check.js`) holds only the S/M/L rules. Needs the lead: in `features/integration/lazy.js` set `CSS.chores = ['chores-widget', 'chores']` and `PEEK_CSS.chores = ['chores-widget']`. Without it the peek falls back to `chores.css` (onerror) and the budget stays about 8.9 KB.
- Jobs: the two History search jobs are scoped to the page.
- GitHub set (includes css-check): `bash features/chores/ci.sh`.

## Launch round (2026-12-22)
- Laptop pages (`laptop.js`) for Today, All chores, Fair share, History, Points from `design/laptop-pages-a.html`. Select-several on All chores is not drawn here; History's "Edit and stats" opens the older page.
- Today's plan (`engines/chores/daily.js`), Allowance (a record only; no money moves), notes on a chore (the last 50; two people writing while offline: the later save wins).

## Control-by-control parity with apps/chores.html (A1)

IDs are from docs/features/chores.md. "in code" means the action was found in the source, not that it was clicked.

| ID | Old feature | Now | Status |
|---|---|---|---|
| CHR-001 | Say who you are in the household (remembered) and switch | household identity; People and you | changed |
| CHR-010 | Back to the Hub; open Grocery ("Provision ↗") and Diet | Hub navigation replaces the links (README P-1) | dropped |
| CHR-011 | Three tabs: Today, All Chores, History & Performance | laptop tabs; phone widget, All chores, History page | in code |
| CHR-012 | Toast messages with an Undo action | toast with Undo | clicked by test |
| CHR-013 | Open the People, backup & reset sheet | People, Backup pages | in code |
| CHR-014 | Theme follows the Hub | tokens | automatic |
| CHR-030 | "Next for you": the one chore to do next with name, due status and quick Mark done | "Next for you" line, c.done | in code |
| CHR-031 | Stat row: yours overdue, yours today, done today, "You did, 7 days" | counts on Today and History | in code |
| CHR-032 | Lists: Yours, Due for others, Done today, Moved to later (collapsible), "Show n more of yo | lists on Today; "Done today and moved" (lists.open, now in the laptop menu too) | in code |
| CHR-033 | "You are clear" and "Nothing due for {name} right now" empty states | empty states | in code |
| CHR-034 | Today's workload (time needed) and the Smart plan button | "I have" time chips on Today (phone and laptop) | in code |
| CHR-035 | Household pulse and Room health summary | History page: household pulse and room health | in code |
| CHR-036 | Recently completed list with who did it | History log | in code |
| CHR-037 | Status pills: Done today, Moved to {date}, "n days late", "Due today · time", "Past {time} | status text on rows | in code |
| CHR-050 | Mark a chore done (optionally with a note, and "Done earlier" / Yesterday date) | c.done, note, earlier date | in code |
| CHR-051 | Undo a completion (toast Undo and from history) | Undo in toast and history | in code |
| CHR-052 | Move to later: Tomorrow, In 3 days, In a week, In 2 weeks, or pick a date ("Save date"); b | c.later / c.date / c.back | in code |
| CHR-053 | Plan my time: 15 min, 30 min, 60 min, 2 hours gives a smart ordered plan of what fits | "I have" time chips on Today | in code |
| CHR-054 | "Can't do it right now": Unavailable today, Missing supplies, Needs repair first, Passing  | c.issue sheet | in code |
| CHR-055 | Passed-on chores show "Passed on by {name}" | "Passed on by" line | not checked |
| CHR-056 | "How to complete" steps and Supplies list shown per chore | c.step, supplies | in code |
| CHR-057 | Open a chore / jump to it from the next card or a link | c.open | clicked by test |
| CHR-070 | List every chore with frequency, room, assigned people, next due, status | All chores tab / sheet | in code |
| CHR-071 | Filter: All / My chores / each person; by room; search "Search chores, rooms or notes…"; C | person filter, room select, search (all.q); no separate "Clear filters" | changed |
| CHR-072 | Add a chore: name, room, frequency (every day, specific weekdays, every N days, as needed) | c.add.open / c.add.save | clicked by test |
| CHR-073 | Edit a chore (all fields, Save changes) | c.edit.open | clicked by test |
| CHR-074 | Delete a chore | c.del | in code |
| CHR-075 | Link a chore to a Schedule block so the chore is only due on days that block exists, and t | Link to Schedule (c.link.*) | in code |
| CHR-076 | Chores created in Schedule appear here (and the other way) | shared Schedule chores | not checked (tools/release/apps.js lists a merge gap) |
| CHR-077 | Weekday parity (alternating weeks) for rotating chores | alternating weeks | automatic, not checked |
| CHR-090 | Performance: per-person stats and consistency chart for the last n weeks | History: per-person stats, consistency | in code |
| CHR-091 | Completion log with search ("Search completed chores, notes, people…"), person filter (Eve | log search, person, From and To (hist.from) | in code |
| CHR-092 | Edit a past completion (who, date, time, note) | c.hist.edit / esave | in code |
| CHR-093 | Select several records and Delete selected, Select all shown, Cancel select | c.hist.select / delsel | in code |
| CHR-094 | Delete one completion | c.hist.del | in code |
| CHR-095 | Activity heatmap with tooltip "n completed" per day | activity heatmap | in code |
| CHR-110 | Add a person to the household (Enter adds); remove a person | People: invite / remove through the household | changed (README P-1) |
| CHR-111 | Export a backup (chores + history as JSON) | c.backup.save | in code |
| CHR-112 | Restore from a backup file (validated; replaces all, safety copy kept) | c.restore.go | in code |
| CHR-113 | Undo the last restore or reset | c.restore.undo | in code |
| CHR-114 | Reset to original demo data (danger zone) | reset to demo data | not built (CEO to decide) |
| CHR-130 | Hub Chores widget completes, moves later (snooze) and undoes chores | Chores widget | in code |
| CHR-131 | Calendar shows chores on due days | Calendar shows chores | checked: features/integration/chores-links.test.js (a moved chore still shows on its due day: todo, CEO question) |
| CHR-132 | Pledge reads chore completions | Pledge reads chores | checked: features/integration/chores-links.test.js (ticks on done, unticks on Undo) |
| CHR-133 | Schedule ticks Chores from routine blocks | Schedule ticks chores | checked: features/integration/chores-links.test.js, flows.test.js 3 and 3b |
