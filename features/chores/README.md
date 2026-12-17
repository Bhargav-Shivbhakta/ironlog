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
| `dev.html` | harness page: `?widgets=chores:L` (S M L W T), `?look=`, `?people=3`, `?long=1`, `?big=1`, `?empty=1`, `?history=1`, `?merge=1` |

## Run it
```
node --test features/chores/model.test.js engines/chores/test/*.test.js
python3 tools/test/jobs/make-chores-jobs.py      # writes tools/test/jobs/chores-*.json
node tools/test/training-taps.js tools/test/jobs/chores-l.json --page "features/chores/dev.html?widgets=chores:L" --widths 390,820,1440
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
- [ ] Every feature id has a home and works there. The widget and its sheets cover CHR-030..057, 070, 071, 130 and the added ones below. **Not built (UI): CHR-001/013/014 (who am I, theme, people), CHR-035, CHR-075/076 (link a chore to a Schedule block: engine `link`, no UI), CHR-090..095 (performance, completion log, heat map, edit and delete old records), CHR-110..113 (people, backup, restore, undo restore).** All of these are in the engine with tests (`log`, `backup`, `link`, `memberLeft`); the Chores app screens are the lead's.
- [x] Golden tests: 78,631 checks against the live code in 3 time zones; 3 deliberate breaks (`nextDueFor` 5 failures, `completeChore` 3, `buildSmartPlan` 1) fail the tests, then restored: 17 of 17 golden suites pass.
- [x] Parity with the approved mockup: table below.

**2. Does the whole job**
- [x] Core jobs with real clicks (`tools/test/training-taps.js`): daily jobs at most 2 taps, weekly at most 3. Results below.
- [ ] Every Must/Should of chores-ten: built where no paid service or native app is needed (see "Not built").
- [x] Automations: AUT-004, 022, 052, 053, 054, CHR-A01..A06, each with a mode and one Undo (engine tests). AUT-004 needs Routines `tick`; CHR-A04 needs `training.dayType`; CHR-A06 is locked "Needs Budget".
- [x] Insight cards C1..C3 from `engines/insights` with real data, plain words (wording lint passes).
- [ ] Cross-app links both ways and sharing levels: not checked here (the door and Sharing own them).

**3. Quality**: see the results block at the end of this file. **4 and 5**: no personal data (made-up Alex, Sam, Robin); fixed names and two-person limits removed (list below). **6 Proven with people**: not done.

## Built for everyone: what was generalised
- "Both of you" became everyone in the home: Wide draws one column per person (up to 3), "Due for others", one filter chip per person, pass to any member, fair rotation by all members, insight card C1 for any size.
- The seed (live app: two named people) is not ported; the reset to demo data (CHR-114) is dropped.
- Plans, routines and trip lists are inputs (`deps`), not built in.

## P-1: live features not ported, or changed (one line each, for the CEO)
- Reset to the original demo data (CHR-114): dropped. It is one household's personal data.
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
- Native or paid: watch and Siri (#12, #22), smart-home triggers (#23), weather-aware chores (#16), voice add and tick (#17, speech), photo to chore (#18, paid AI), photo proof (#13, camera), helper link (#7, signed-token function), phone alerts when closed (server `dailyPlan`). AI how-to text is not needed: the library has its own text.
- Not built: points and rewards (#8), leaderboard (#11), seasonal projects (#10), cleaner cost to Budget (#9, stub rule, locked "Needs Budget"), time taken per chore has no input yet (`took` is read, not asked).
- Needs from core and kit: see `engines/chores/README.md` (bus catalogue entries, data kinds `proposals` and `automationRuns`). Kit: none; `.cm-menu` (menu) and the chores rules in `chores.css` could move into the kit.

## Questions
- Which door boots `registerChores` and passes `schedule` (the older Schedule list) and `grocery`? Both are injected, nothing else changes.
- Will Data add `proposals` and `automationRuns` (R-19)? Until then Ask proposals live on one device.
