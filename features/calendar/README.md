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
Also: `onOpen('clock', {focus:{title, minutes}})` for "Focus on this" (Clock must handle it). Store kinds used: `events` (UH), `occasions`, `occasionCategories` (H), `settings` id `calendar`.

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
| `adapters.ai.eventFromText` / `parseRepeat` / `weekSummary` | `{text,today,tz}` / `{text}` / `{days}` | `{events}` / `{freq,every,days}` / `{text}` |
| `adapters.maps.route` | `{from, to, mode, depart}` | `{minutes, distance}` |
| `adapters.weather.day` | `{place, lat?, lon?}` (rounded) | `{summary, high, low, rain}`; only for outdoor events |
| `push.status` / `subscribe` / `schedule` / `cancel` | `{}` / `{endpoint, keys}` / `{reminders:[{id, at, title, body, ref}]}` / `{ids}` | `{enabled, vapidPublicKey}` / `{ok}`; the lock-screen text has no title unless the person turned it on |

## Server-side switches and automations
`AUT-013` birthdays (Do it), `CAL-01` default alert by kind (Do it), `CAL-02` travel block (Ask me), `CAL-03` packing list for a trip (Ask me), `CAL-04` trip clears chores (Ask me), `CAL-05` dinner out tells Diet (Ask me), `CAL-06` merge duplicates (Do it), `CAL-07` suggest holidays (Ask me), `CAL-08` routines pause on holidays (Off), `CAL-09` suggested times before deadlines (Ask me), `CAL-10` ask once for a birthday (Ask me). Each has Do it / Ask me / Off and one Undo, in Settings.

## Section 8 slot (calendar-ten.md §8)
**FILLED BY `docs/product/calendar-ten-cramming.md`** (adopted rows built; school-only rows not adopted). Status per row is in the parity list below.

## Parity (control by control)
Mockup (`design/widgets/calendar.html`): week strip with dots, day rows, "+n more", Next/Then (S), Medium add (+), Large Agenda/Month (now the View tabs and sheet), Both/Me/partner, Add, Show sheet, Wide seven columns with drag to another day, Tall month + day + Coming up, sheets item / edit / browse / show, Undo toast, Esc / grabber / tap-outside closing, fit-and-"n more": all present. Item sheet keeps Join, Edit, Delete, Move (+1 hour, Tomorrow, Next week), clash note, open in To-Do / Chores / Schedule. Lunar sheet and lunar line: retired.
Live app (`docs/features/calendar.md`): 001 whose calendar ✓ · 010 back to Hub (door) ✓ · 011 Grid/Classic merged into one set of views (P-1) · 012 Month/Week/Day/Agenda ✓ (List replaces Agenda) · 013-014 ✓ · 015 Day/Week choice → settings "opens on" ✓ · 016 scroll to now ✗ (no hour grid) · 017 mini month ✓ (month view), My calendars ✓ (chips + Show) · 030 source toggles ✓ (Panchang/Auspicious retired) · 031-032 Schedule category bars and editing stay in Schedule (P-1) · 033-036 ✓ · 050-053 ✓ · 054 drag to a day ✓, edge resize ✗ · 055 ✓ · 056 ✓ · 057 alerts ✓ · 070-077 ✓ · 090-093 retired by CEO · 100-103 ✓ · 104 hour grid with now-line ✗ · 105 theme ✓ · 120-121 ✓ (widget, banner source `upcomingOccasions`).
Cramming rows: Day/Week/Month/List + day strip ✓ · calendar chips ✓ · Deadlines ✓ · strong/faint rows, "+n", heavy weeks ✓ · keys W M L D T arrows N, Ctrl K ✓ · holidays + pause routines ✓ · rotating schedules (settings + chosen on an event) ✓ · one-button card ✓ · countdown + get ready ✓ · Join (10 min before) ✓ · private notes ✓ · map link ✓ · Plan tray + drag ✓ · suggested times ✓ · own blocks ✓ · steps ✓ · progress ✓ · clash ✓ (deadline-on-busy-day note: engine only) · focus timer from a block: ✓ · invitees + Going/Maybe/Can't ✓ · find a time ✓ · shared milestones for circles ✗ · bookable slots ✓ · drag-to-move tells invitees, change recorded ✓ · cancel one ✓ · photo/screenshot ✓ · subscribe link with revoke ✓ · busy times from other calendars ✓ · add to my calendar file ✓ (link buttons ✓) · offline week ✓ · List as the accessible view ✓ · light/dark/high contrast/reduced motion (CSS) · strings in one place ✓.

## Done (copy of docs/DONE.md, ticked only with evidence)
Evidence key: UT = `node --test "engines/calendar/test/*.test.js"` (37 tests pass); JOBS = `tools/test/jobs/calendar-*.json`.
### 1. Nothing lost
- [ ] Every CAL id has a home or a CEO drop: see parity; 016, 054 resize and 104 are not built, 031-032 stay in Schedule. Not ticked.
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
1. [x] Parser: 260 phrases, at least 98% exact (UT `units.test.js`).  2. [ ] Sync with real accounts: not tested (no accounts); merge logic tested: 10 re-syncs, no duplicates, delete here never deletes at the source unless write-back is on (UT).  3. [x] DST spring and autumn in two zones, flight across midnight, all-day (UT).  4. [x] Sync torture: 3 devices, 1,000 random edits, zero lost (UT `engine.test.js`).  5. [ ] Control parity: see above.  6. [ ] Taps: see Results.  7. [ ] Performance on throttled phone: not measured.  8. [ ] axe, VoiceOver, TalkBack: not run.  9. [ ] Push on real phones: not tested (plan and reconcile tested).  10. [ ] Picture test of 40 screenshots: not run (needs the server).  11. [ ] Compare with the CEO's app: not done.  12. [ ] Owner test: not done.

## Results (last run)
- Unit tests: 37 pass (8 golden vs the live app over 3 zones; 3 deliberate breaks made golden tests 1, 2, 3 fail, then restored).
- Jobs with real clicks (`training-taps.js`): S 4/4, M 8/8, L 111/111 after one timing flake re-run, Wide 9/9, Tall 5/5. Daily jobs 2 taps or fewer, weekly 3 or fewer (pick a found time = 3 taps to a pre-filled form; saving is a 4th).
- `ui-check` (3 looks x 390/820/1440 x Larger): L, W, S, M PASS; T fixed (Show moved into the More menu) and re-checked at 820 precision PASS; other looks of T not re-run.
- `buttons.js` on L at 390/1440: 288 measurements, 0 below target, no JS errors (6 controls not reachable uncovered).
- Not run: long-text pass (`?long=1`), `rules-check.js`, axe, throttled-phone speed.

## Not done (plain)
Hour grid with now-line and edge resize (the approved mockup has no hour grid; question for the CEO); shared milestones for circles. Native-only: none for the web build; closed-app alerts need the push key and an installed app.

## Kit changes needed
None. (`[hidden]{display:none!important}` is repeated in `calendar.css` because the kit does not hold it for widgets.)
