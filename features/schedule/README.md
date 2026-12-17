# features/schedule

Schedule widget (S, M, L, laptop Wide and Tall) and its sheets, lifted from the approved mockup `design/widgets/schedule.html` and wired to `engines/schedule`.
Register only through `register.js` (`registerSchedule({registry, bus, today, hhmm, kv, engine?, deps?})`). Dev page: `dev.html?widgets=schedule:L` (`?look=`, `?long=1`, `?big=1`, `?empty=1`, `?travel=1`, `?partner=0`, `?text=large`). Made-up sample data only.
Controls use `data-act="s.<name>|<arg>"`. Run: `node features/schedule/drag-check.js` (drag, resize, overlap warning, 50-swipe thumb test).

## Done (docs/DONE.md + Schedule must-pass). [x] = evidence, [ ] = not met

### 1 Nothing lost
- [~] Every SCH id has a home: ported or listed under "Not ported (P-1)" below; not yet verified by a fresh verifier.
- [x] Golden tests vs live code, 3 zones (~102,000 comparisons; engines/schedule/test/golden-*.test.js); 3 deliberate breaks failed, restored.
- [~] Control parity with the mockup: every mockup action (b.tick/open/link, v, v.day, wk.day, week.open/mode, ft.open/fit, srch.open, cat.open/tog/only/all, past.tog, add.*, ev.*, day.open, menu more) exists in widget.js. Mockup focus pill and task Focus buttons (f.pause, f.end, t.focus) are NOT wired (needs the Clock hook). Not diffed by a second person.
### 2 Does the whole job
- [x] Core jobs with real clicks: `tools/test/jobs/schedule-{s,m,l,wide,tall}.json`: S 8/8, M 10/10, L 84/84 (390/820/1440), Wide 7/7, Tall 5/5; daily max 2 taps, weekly max 3 (routine edits marked once).
- [~] Must/Should of schedule-ten: built: timeline drag/resize, overlap warning, links ticking via bus, replan (tap + Undo), plain-language add with travel, reviews, find a time for both, busy-only sharing, routines (templates, copy, suggestions, alternate weeks, timetable paste), backup/ics. Not built: see "Not done".
- [x] Automations AUT-001..007, 041, 050, 051, shows 018..023: each Do it / Ask me / Off + one Undo (engines/schedule/test/auto.test.js).
- [x] Insight cards K1, S1 from engines/insights (Insights sheet); data-light cases show "needs more weeks".
- [~] Cross-app links: contract `deps.apps.<app>.forBlock/tick`; tested with fakes only.
- [~] Sharing: levels none/busy/view/edit + pause + preview built; server-side enforcement not tested here.
### 3 Quality
- [x] ui-check L and Wide: 3 looks × 390/820/1440 × Larger: PASS (18 warnings each: sub-pixel 1px on Wide column tiles; fixed one L card clip).
- [~] Long-text pass: `?long=1`, `?big=1`, `?empty=1` pages built; only the default data run through ui-check. NOT run with the long/big/empty variants.
- [ ] `buttons.js`: not run (it only scans preview.html and today-mockup.html).
- [~] Accessibility: contrast, 44px, 13px pass in ui-check; screen reader and keyboard on the timeline (Enter selects, time buttons) not tested with a real reader.
- [ ] Speed, offline, design critic, rules-check, security/compliance/privacy reviewers, owner test, re-rating: not done.
### 4 Everyone, not two owners
- [x] Fixed routine generalised (see P-1). No names, profiles or Kalnirnay data in code or sample.
### Schedule must-pass (schedule-ten §5)
- [x] 1 Replan golden: 65 scenarios, never moves without a tap asserted.
- [x] 2 Link guess 198/200 (99%). [x] 3 Parser 200/200.
- [x] 4 DST/zone tests (3 zones, spring/autumn, overnight).
- [x] 5 Sync torture: 3 devices, 1,000 edits, 10 runs, zero lost blocks.
- [~] 6 Control parity: see above. [x] 7 Tap test.
- [ ] 8 Performance, [ ] 9 axe/VoiceOver, [ ] 10 push on real phones, [ ] 12 owner test.
- [x] 11 Thumb test: 50 swipes over the timeline, 0 blocks moved (emulated touch, not a real thumb); press-and-hold then drag moves.

## Not ported (P-1, one line each)
- Schedule-side chore list, streak, whose turn (SCH-087/088): Chores owns it.
- Skin plan data in schedule.html and Task storage as events: belong to Skin and To-Do.
- Fixed workout pattern and "Costco/TJ's" title; the two profiles' fixed day hours; profile picker and partner copy (one shared event now).
- Panel collapse memory (SCH-024); focus session engine (Clock owns); notification loop (replaced by reminder plan, no alarm).
- Owners' Saturday swap -> alternate weeks on any day; seeded routines -> starter templates.

## Not done
- Focus pill / task Focus buttons; pick any date (only the next 7 days); category editor (only show/hide); URL link on a block; notification banner; Insights "stats" are basic.
- Needs outside service (built client-side, toggle off): Mapbox travel (`mapsRoute`), AI replan/week plan, photo timetable. Needs native/server: push reminders, OS widgets/Live Activity, Google/Outlook calendars, .ics feed URL, nightly backup.

## Questions
Data: allow `moveTo,moveStart,moveEnd,moves,skipped` on `blockDone`; `busySlots` shape. Core: add `day.shapeChanged`, `block.missed` to the bus catalogue. Server: `mapsGeocode` callable, `schedule.readTimetable` AI task. Other apps: implement `forBlock/tick`, `tasks.unplaced/fit`.
