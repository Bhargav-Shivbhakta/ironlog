# Calendar (features/calendar + engines/calendar)

Widget S / M / L / Wide / Tall and sheets, taken from `design/widgets/calendar.html` (CSS lifted by `extract_css.py`, nothing redrawn), wired to `engines/calendar`.
Registered only through `register.js` (`registerCalendar`); `features/today/catalog.js` is not touched. No lunar or Panchang data anywhere (CEO decision).

Run: `features/calendar/dev.html?widgets=calendar:L` (S, M, L, W, T; `&look=almanac|daylight`, `&keys=1` pretend server has its keys, `&long=1`, `&many=1`, `&empty=1`, `&offline=1`, `&now=1130`).
Tests: `node --test "engines/calendar/test/*.test.js"`. Jobs: `python3 features/calendar/make_jobs.py`, then `node tools/test/training-taps.js tools/test/jobs/calendar-l.json --page "features/calendar/dev.html?widgets=calendar:L" --widths 390,1440`.
Words: every UI string goes through `t()`; `python3 features/calendar/make_strings.py` collects them into `engines/calendar/strings-ui.js` (a test fails if one is missing).

## Provides to other apps
- Widget type `calendar` (app `calendar`), registered by `registerCalendar({registry, bus, today, nowMin, kv, engine, call, onOpen, saveFile, openUrl})`.
- Port `calendar.occasion(id) -> {id, name, date, circle: 'C'|'O', kind, ideas}`: To-Do's AUT-013 (gift task a week ahead) reads it.
- Bus events emitted: `event.saved {ref}`, `event.removed {ref}`, `agenda.changed {dates}`, `occasion.upcoming {id, date}`, `occasions.changed {id}`, `invite.changed {ref}`, `settings.changed {area:'calendar'}`, `automation.ran`. (`occasion.upcoming`, `occasions.changed`, `invite.changed` are not yet in `core/bus/catalogue.js`: integration builder please add.)
- Engine reads for others: `engine.range(from, to, {own})` (every item of a window), `engine.view.next()` (Up next), `engine.upcomingOccasions(days)`, `engine.alertPlan()` (push plan), `engine.findTime({minutes, days})`.
- Calendar events share the `events` kind with Schedule (legacy flat shape still read, never rewritten).
- `onOpen(app, ref)` is called for "Open in To-Do / Chores / Schedule / Budget".

## Needs from other apps (ports passed in `createCalendarApp({ports})`)
| Port | Calls | Used for |
|---|---|---|
| `tasks` | `list()`, `get(id)`, `schedule(id, date, time)`, `setProgress(id, p)`, `addMany(list)` | tasks on their day, Plan tray, steps, progress |
| `chores` | `list()` | chores on due days (live `choreDue` rule) |
| `routine` | `blocks(date) -> [{activity,start,end}]` | Schedule routine blocks, faint |
| `deadlines` | `list(from, to) -> [{id, app, title, date, sub}]` | bills and due days (Budget etc.) |
| `notes` | `createList`, `removeList` | CAL-03 packing list |
| `diet` | `markOutside`, `unmarkOutside` | CAL-05 dinner out |
| `names` | `unseen(names)` | CAL-10 ask once for a birthday |
| `circles` | `list() -> [{id, name, members:[{name}]}]`, `share(circleId, {kind:'events', id}) -> {ok}\|{error, message}`, `unshare(circleId, ref)`, `milestones(from, to) -> [{id, title, date, circleId, circleName, by?}]` | shared milestones (CR-43); without it the milestone stays personal and the message says so |
Also: `onOpen('clock', {focus:{title, minutes}})` for "Focus on this" (Clock must handle it). Store kinds used: `events` (UH), `occasions`, `occasionCategories` (H), `settings` id `calendar` (also holds the personal yearly days, `personalDays`). New bus events: `milestone.shared`.

## Server contract (for the functions builder)
All calls go through one injected `call(name, payload)`. Client: 12 s timeout, 1 retry on `upstream`/`timeout`, every failure shown as a plain message with a fallback. Every switch is off until `adapters.status` says its key exists. Error codes understood: `unauthenticated`, `resource-exhausted` (rate limit), `failed-precondition` (no key), `auth-expired`, `not-found`, `invalid-argument`, `deadline-exceeded`, `unavailable`, `permission-denied`.

| Call | Payload | Answer |
|---|---|---|
| `adapters.status` | `{}` | `{holidays, feeds, google, microsoft, icloud, ai, maps, weather, push, email, booking, feedlink}` booleans |
| `calendar.holidays` | `{country:'GB', year}` | `{holidays:[{date, name, local?, types?}], source}` (free public data, no festivals) |
| `calendar.feed.fetch` | `{url, etag?}` (https or webcal only) | `{text, etag}` or `{notModified:true}`; max 5 MB |
| `calendar.sync.accounts` | `{}` | `{accounts:[{id, provider, label}]}` |
| `calendar.sync.connect` | `{provider:'google'|'microsoft', redirect}` or `{provider:'icloud', username, appPassword}` | `{authUrl}` (https) or `{accountId, label}`; secrets stay on the server |
| `calendar.sync.pull` | `{accountId, calendarIds, from, to, syncToken?}` | `{events:[{externalId, etag, title, start:{date,time,tz}, end, allDay, rrule|repeat, skip, overrides, place, url, notes, alerts, updated}], deleted:[externalId], full, nextSyncToken}` |
| `calendar.sync.busy` | `{accountId, from, to}` | `{busy:[{start:{date,time}, end:{date,time}}]}` |
| `calendar.sync.push` | `{accountId, calendarId, changes:[{op:'create'|'update'|'delete', externalId?, event}]}` (only when write-back is on) | `{results:[{id, ok, externalId?, etag?}]}` |
| `calendar.sync.disconnect` | `{accountId}` | `{ok}` |
| `calendar.invite.send` | `{eventId, event:{title,start,end,place,allDay}, emails, from}` | `{sent:[{email, link}], failed:[{email, reason}]}` |
| `calendar.invite.responses` | `{eventIds}` | `{responses:[{eventId, email, status:'yes'|'maybe'|'no'}]}` |
| `calendar.invite.cancel` / `.changed` | `{eventId, emails, reason|what, event}` | `{ok}` |
| `calendar.feedlink` | `{action:'create', scope:{calendars, detail:'busy'|'full', past}}` / `{action:'revoke'}` / `{action:'status'}` | `{url, active}`; revoke makes the old link stop; the link is private and unguessable |
| `calendar.booking.publish` / `unpublish` / `requests` / `decide` | config / `{}` / `{}` / `{id, accept}` | `{url}` (https) / `{ok}` / `{requests:[{id,name,email,date,time}]}` / `{ok}` |
| `adapters.ai.eventFromImage` | `{image: base64, mime, today, tz}` (consent asked every time, 5 MB max) | `{events:[{title,date,time,minutes,place,confidence}]}` (nothing is saved without the person checking) |
| `adapters.ai.eventFromText` / `parseRepeat` / `weekSummary` | `{text,today,tz}` / `{text, shape:'calendar'}` / `{days}` | `{events}` / `{freq,every,days}` or `{none:true}` / `{text}` |
| `adapters.maps.route` | `{from, to, mode, depart}` | `{minutes, distance}` |
| `adapters.weather.day` | `{place, lat?, lon?}` (rounded) | `{summary, high, low, rain}`; only for outdoor events |
| `push.status` / `subscribe` / `schedule` / `cancel` | `{}` / `{endpoint, keys}` / `{reminders:[{id, at, title, body, ref}]}` / `{ids}` | `{enabled, vapidPublicKey}` / `{ok}`; the lock-screen text has no title unless the person turned it on |

## Server-side switches and automations
`AUT-013` birthdays (Do it), `CAL-01` default alert by kind (Do it), `CAL-02` travel block (Ask me), `CAL-03` packing list for a trip (Ask me), `CAL-04` trip clears chores (Ask me), `CAL-05` dinner out tells Diet (Ask me), `CAL-06` merge duplicates (Do it), `CAL-07` suggest holidays (Ask me), `CAL-08` routines pause on holidays (Off), `CAL-09` suggested times before deadlines (Ask me), `CAL-10` ask once for a birthday (Ask me). Each has Do it / Ask me / Off and one Undo, in Settings.

## Section 8 slot (calendar-ten.md §8)
**FILLED BY `docs/product/calendar-ten-cramming.md`** (adopted rows built; school-only rows not adopted). Status per row is in the parity list below.

## Parity (control by control)
Mockup (`design/widgets/calendar.html`): week strip with dots, day rows, "+n more", Next/Then (S), Medium add (+), Large Agenda/Month (now the View tabs and sheet), Both/Me/partner, Add, Show sheet, Wide seven columns with drag to another day, Tall month + day + Coming up, sheets item / edit / browse / show, Undo toast, Esc / grabber / tap-outside closing, fit-and-"n more": all present. Item sheet keeps Join, Edit, Delete, Move (+1 hour, Tomorrow, Next week), clash note, open in To-Do / Chores / Schedule. Lunar sheet and lunar line: retired.
Live app (`docs/features/calendar.md`): 001 whose calendar ✓ · 010 back to Hub (door) ✓ · 011 Grid/Classic merged into one set of views (P-1) · 012 Month/Week/Day/Agenda ✓ (List replaces Agenda) · 013-014 ✓ · 015 Day/Week choice → settings "opens on" ✓ · 016 scroll to now ✓ (hour grid opens an hour before now) · 017 mini month ✓ (month view), My calendars ✓ (chips + Show) · 030 source toggles ✓ (Panchang/Auspicious retired) · 031-032 Schedule category bars and editing stay in Schedule (P-1) · 033-036 ✓ · 050-053 ✓ · 054 drag to a day or time ✓, edge resize ✓ (hour grid) · 055 ✓ · 056 ✓ · 057 alerts ✓ · 070-077 ✓ · 090-093 retired by CEO · 100-103 ✓ · 104 hour grid with now-line ✓ (Day and Week; `grid.js`, `engines/calendar/grid.js`) · 105 theme ✓ · 120-121 ✓ (widget, banner source `upcomingOccasions`).
Cramming rows: Day/Week/Month/List + day strip ✓ · calendar chips ✓ · Deadlines ✓ · strong/faint rows, "+n", heavy weeks ✓ · keys W M L D T arrows N, Ctrl K ✓ · holidays + pause routines ✓ · rotating schedules (settings + chosen on an event) ✓ · one-button card ✓ · countdown + get ready ✓ · Join (10 min before) ✓ · private notes ✓ · map link ✓ · Plan tray + drag ✓ · suggested times ✓ · own blocks ✓ · steps ✓ · progress ✓ · clash ✓ (deadline-on-busy-day note: engine only) · focus timer from a block: ✓ · invitees + Going/Maybe/Can't ✓ · find a time ✓ · shared milestones for circles ✓ (through `ports.circles`; see Needs from other apps) · bookable slots ✓ · drag-to-move tells invitees, change recorded ✓ · cancel one ✓ · photo/screenshot ✓ · subscribe link with revoke ✓ · busy times from other calendars ✓ · add to my calendar file ✓ (link buttons ✓) · offline week ✓ · List as the accessible view ✓ · light/dark/high contrast/reduced motion (CSS) · strings in one place ✓.

## Done (copy of docs/DONE.md, ticked only with evidence)
Evidence key: UT = `node --test "engines/calendar/test/*.test.js"` (37 tests pass); JOBS = `tools/test/jobs/calendar-*.json`.
### 1. Nothing lost
- [x] Every CAL id has a home or a CEO drop: see parity; 031-032 stay in Schedule (P-1), 090-093 retired by the CEO. Evidence: parity list above, jobs, `grid.test.js`.
- [x] Golden tests against the live app (`engines/calendar/test/golden.test.js`, 8 tests: 600 events x 120 days x 3 zones, 400 clash cases, 800 reminder dates, chores, routine blocks, 1,500 time words, 200 day orders). Deliberately broke 3 functions (month-end repeat, default clash length, leap-day birthday): 3 golden tests failed, then restored: all pass.
- [ ] Control-by-control parity: see above; three live items missing. Not ticked.
### 2. Does the whole job
- [ ] Core jobs with real clicks: see Results below (filled from the last run).
- [ ] Every Must and Should feature: engine complete; UI misses the "Not done" items. Not ticked.
- [x] Automations with mode and one Undo (UT `engine.test.js`, wiring smoke; Settings list).
- [x] Insight cards from `engines/insights` (K4 busiest day, CA1, CA2 in `insights.js`).
- [ ] Cross-app links both ways: Calendar side done (`onOpen`, ports); the other apps' side not checked.
- [x] Sharing: household events in the household space; partner events only through the store's share level (UT).
### 3. Quality
- [ ] ui-check, long-text pass, buttons.js: see Results. [ ] Accessibility, speed, offline, design critic, rules-check: not measured. Not ticked.
### 4. Safe and legal: not reviewed by a verifier. Not ticked.
### 5. Built for everyone: [x] no fixed names or profiles (names from the household), Panchang retired; see list in the reply.
### 6. Proven with people: not done.
### Calendar-only must-pass (calendar-ten §5)
1. [x] Parser: 280 phrases (20 added: a part-of-day word stays in the title when a time is given), at least 98% exact (UT `units.test.js`).  2. [ ] Sync with real accounts: not tested (no accounts); merge logic tested: 10 re-syncs, no duplicates, delete here never deletes at the source unless write-back is on (UT).  3. [x] DST spring and autumn in two zones, flight across midnight, all-day (UT).  4. [x] Sync torture: 3 devices, 1,000 random edits, zero lost (UT `engine.test.js`).  5. [ ] Control parity: see above.  6. [ ] Taps: see Results.  7. [ ] Performance on throttled phone: not measured.  8. [ ] axe, VoiceOver, TalkBack: not run.  9. [ ] Push on real phones: not tested (plan and reconcile tested).  10. [ ] Picture test of 40 screenshots: not run (needs the server).  11. [ ] Compare with the CEO's app: not done.  12. [ ] Owner test: not done.

## Results (last run)
- Unit tests: 44 pass (golden 8 vs the live app over 3 zones; units; engine incl. 1,000-edit torture, personal birthdays, milestones; grid 5; strings; purity). Parser corpus 280 phrases. Three deliberate breaks made golden tests 1, 2, 3 fail, then restored.
- Jobs with real clicks (`training-taps.js`): S 4/4, M 8/8, L 40 jobs x 3 widths 120/120 after the last fix, Wide 10/10, Tall 5/5. Daily jobs 2 taps or fewer, weekly 3 or fewer.
- `ui-check` (3 looks x 390/820/1440 x Larger): S, M, L, Wide, Tall PASS; long-text (`?long=1`) L, Wide, Tall PASS; `?many=1` and `?empty=1` L PASS (the hour grid views are not reachable by ui-check's page load; checked by hand and by axe).
- `buttons.js` L and Wide at 390/1440: 0 below target, no JS errors.
- axe-core (wcag2a/aa, 2.1, best-practice) on L list, L day grid, Wide hour grid, Browse sheet, Item sheet, Add sheet x 3 looks: 0 violations except "one main landmark" and "level-one heading" which come from the dev page, not the widget. Two real ones were found and fixed (accessible names that did not contain the visible text).
- Keyboard pass on the List view: 21 tab stops, all named, all with a visible focus ring; Enter opens an item, focus stays inside the sheet (25 Tabs), Escape closes and puts focus back on the row; W M L D N and Ctrl K work.
- `rules-check.js` ran to the end: nothing from Calendar fails. It lists emails in my tests (made-up examples, "reviewer confirms") and asks for the design critic and accessibility reviewer on `calendar.css`. Other findings are other builders' (diet/training weights, chores toISOString) and `sw.js` not yet listing `apps/calendar-v2.css` (integration).
- Not run: speed on a real throttled phone, VoiceOver/TalkBack, real accounts, push on phones.

## For the CEO (new layouts and choices, built without waiting)
- **Hour grid for Day and Week** (not in the approved mockup; answered yes by the coordinator): blocks at their time, side by side when they overlap, now-line, 5-minute snap, drag to move (and to another day in Week), drag the bottom edge to resize, Alt+Up/Down moves 5 minutes (Alt+Shift an hour), Shift+Up/Down changes the length; touch: press and hold, then drag. Day opens as a grid in the L widget and the Browse sheet; Week is a grid in the Browse sheet and, with "Week as an hour grid" in the More menu, in the Wide widget. "Show as a list" in the Browse sheet gives the accessible list of the same day or week. Please look at it and say if the Wide widget should open on the grid by default.
- **Birthdays and yearly days: personal or household**, chosen per day (Who sees it: Household / Only me). Personal days live in the person's own calendar settings (`personalDays`), the household ones in the shared `occasions` kind.
- **Shared milestones for circles**: pick a circle in the event form; the day gets a countdown and the circle's members see the day and the title only. Needs the circles layer (`ports.circles`).

## Speed (docs/DONE.md §3, tools/perf/REPORT.md §4 item 8 applies to Schedule; Calendar had the same problems)
`node engines/calendar/test/perf.js` (12,030 events over 5 years, 30 repeating; phone ms = node ms x 4, budget 100): before: open 304-863 ms reading 12,030 rows, month 1,199-1,366 ms, week 208-415 ms, search 8,260 ms. Fixes: (1) open reads only events from the last 120 days on, plus every repeating one (1,444 rows); older days load when you page back (`loadBack`); (2) a cheap date test before an event is expanded; (3) a one-day event is no longer walked day by day over the window; (4) a weekly repeat only checks the weekdays it can fall on. After: open 167 ms (the in-memory store still scans its 12k documents; Firestore queries by `start.date`), today 2 ms, week 8 ms, month 80 ms, search 79 ms. Not Calendar's: `add` of one event takes 1.7 s in node with 12k documents because the in-memory backend's `create` is O(documents); not measured on a real device or Firestore.

## Not done (plain)
Real-account sync, real phone push, the 40-screenshot picture test, speed on a real throttled phone, VoiceOver/TalkBack and the owner test (no devices or accounts here). Native-only: none for the web build; closed-app alerts need the push key and an installed app.

## Kit changes needed
None. (`[hidden]{display:none!important}` is repeated in `calendar.css` because the kit does not hold it for widgets.)

## Peek (first paint)
`peek.js` (imports nothing) draws the first screen from a copy `widget.js` keeps in kv (`cal.peek.v1`, today only); with no copy it shows a short placeholder until the full app loads. Not yet in the budget number: the shell owner must wire `peek` from `features/calendar/peek.js` into `lazy.js` `peeks`. Test: `features/calendar/peek.test.js`.

## Also fixed
`partnerId` and `people` accept a plain value or nothing (test in `engines/calendar/test/engine.test.js`). `parseRepeat` sends `shape:'calendar'` and understands `{none:true}` (test in `units.test.js`).

## Checks round (2026-12-18, run on GitHub)
ui-check (3 looks x 390/820/1440 x Larger) PASS: L, Wide, Tall with default, `?long=1`, `?many=1`, `?empty=1`; S and M default, long, empty. One real failure fixed: S `?long=1` Next title clipped (`.s-title` now ellipsises). `buttons.js` L and Wide, light and dark: PASS. axe + keyboard (`node features/schedule/a11y-check.js <page>`) on L: PASS. Budget: Calendar 4.3 KB gz of 8 (peek wired). `.ccard` placeholder (peek) is now styled. rules-check: nothing from Calendar fails (emails in tests are made-up samples).
