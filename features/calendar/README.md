# Calendar (features/calendar + engines/calendar)

Widget S / M / L / Wide / Tall and sheets, taken from `design/widgets/calendar.html` (CSS lifted by `extract_css.py`, nothing redrawn), wired to `engines/calendar`.
Registered only through `register.js` (`registerCalendar`); `features/today/catalog.js` is not touched. No lunar or Panchang data anywhere (CEO decision).

Run: `features/calendar/dev.html?widgets=calendar:L` (S, M, L, W, T; `&look=almanac|daylight`, `&keys=1` pretend server has its keys, `&long=1`, `&many=1`, `&empty=1`, `&offline=1`, `&now=1130`).
Tests: `node --test "engines/calendar/test/*.test.js" features/calendar/peek.test.js`; real clicks and layout of every view: `node features/calendar/check/clicks.js`. Jobs: `python3 features/calendar/make_jobs.py`, then `node tools/test/training-taps.js tools/test/jobs/calendar-l.json --page "features/calendar/dev.html?widgets=calendar:L" --widths 390,1440`.
Words: every UI string goes through `t()`; `python3 features/calendar/make_strings.py` collects them into `engines/calendar/strings-ui.js` (a test fails if one is missing).

## How it loads
First draw: `register.js`, `widget.js`, the views, and the core of the engine. `ui.js` (sheets, menu, actions, keys, dragging) follows right after the first draw, or on the first tap. The engine's links, plain-words reader and automations come with `engine.ready()`; `engine.load()` starts it in the background and every write waits for it.
Calendar code loaded before the first draw: 371 KB (132 KB gzip) before, 155 KB (58 KB gzip) now.

## Laptop page (701 px and up)
`laptop.js` + `laptop.css` draw Month, Week, Day and List as in `design/laptop-pages-a.html`, inside the Hub sidebar (routes `#calendar`, `#calendar-week|day|list`; `doors/app-entry.js` mounts it with `widget.mountApp(el, tab)`). The phone keeps the widget. Differences from the drawing: "Details" in a popover opens the full item sheet (so no control is lost); More also has Ask which time works, Search, Year and quarters and Wall view; the form keeps All day, Kind, Rotation, Time zone and Countdown; How long is a list; "Add a picture" reads a picture into an event (pictures are not stored); the 1024 sidebar follows the shell.

## Provides to other apps
- Widget type `calendar` (app `calendar`), registered by `registerCalendar({registry, bus, today, nowMin, kv, engine, call, onOpen, saveFile, openUrl})`.
- Port `calendar.occasion(id) -> {id, name, date, circle: 'C'|'O', kind, ideas}`: To-Do's AUT-013 (gift task a week ahead) reads it.
- Bus events emitted: `event.saved {ref}`, `event.removed {ref}`, `agenda.changed {dates}`, `occasion.upcoming {id, date}`, `occasions.changed {id}`, `invite.changed {ref}`, `settings.changed {area:'calendar'}`, `automation.ran`. (`occasion.upcoming`, `occasions.changed`, `invite.changed` are not yet in `core/bus/catalogue.js`: integration builder please add.)
- Engine reads for others: `engine.range(from, to, {own})` (every item of a window), `engine.view.next()` (Up next), `engine.upcomingOccasions(days)`, `engine.alertPlan()` (push plan), `engine.findTime({minutes, days})`.
- Calendar events share the `events` kind with Schedule (legacy flat shape still read, never rewritten).
- `onOpen(app, ref)` is called for "Open in To-Do / Chores / Schedule / Budget" (`ref` is the task or chore id).

## Needs from other apps (ports passed in `createCalendarApp({ports})`)
| Port | Calls | Used for |
|---|---|---|
| `tasks` | `list()` (with `blockRefs` to link routine blocks), `get(id)`, `schedule(id, date, time)`, `setProgress(id, p)`, `addMany(list)` | tasks on their day, Plan tray, steps, progress |
| `chores` | `list()` | chores on due days (live `choreDue` rule) |
| `routine` | `blocks(date) -> [{activity,start,end}]` | Schedule routine blocks, faint |
| `deadlines` | `list(from, to) -> [{id, app, title, date, sub}]` | bills and due days (Budget etc.) |
| `notes` | `createList`, `removeList` | CAL-03 packing list |
| `diet` | `markOutside`, `unmarkOutside` | CAL-05 dinner out |
| `names` | `unseen(names)` | CAL-10 ask once for a birthday |
| `circles` | `list() -> [{id, name, members:[{name}]}]`, `share(circleId, {kind:'events', id}) -> {ok}\|{error, message}`, `unshare(circleId, ref)`, `milestones(from, to) -> [{id, title, date, circleId, circleName, by?}]` | shared milestones (CR-43); without it the milestone stays personal and the message says so |
**Still needed from the integration owner (not Calendar's files):**
1. `firestore.indexes.json` has no index for `events` on (`deleted`, `start.date`) or (`deleted`, `repeat.freq`). Both the first load and the live listeners query these, and a missing index is answered with an empty list without a word.
2. `features/integration/lazy.js` passes `onOpen: () => {}`, so "Open in To-Do / Chores / Schedule / Budget" does nothing in the real app.
3. Writing on the partner's calendar needs the store's `permit` and `historyEntry` plugs (only tests and the dev page plug them) and edit access from the partner. Without them the app says it cannot change that calendar.
4. `features/todo/todo.css` still holds its own copy of the `.menu` rules now in `design/kit/overlays.css`; it can be removed.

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

### Added: real calendar sync, pages for others
| Callable | What it does |
|---|---|
| `calendarSync {op}` | status, accounts, connect, pull, busy, push, disconnect, holidays, feed (`functions/calendar/sync.js`) |
| `calendarShare {op}` | booking page, polls, private `.ics` link (`functions/calendar/share.js`) |
| `calendarOauthCallback`, `calendarPublic` | the sign-in return and the public pages (HTTPS) |

To switch on: `firebase functions:secrets:set` for `GOOGLE_CAL_CLIENT_ID`, `GOOGLE_CAL_CLIENT_SECRET`, `MS_CAL_CLIENT_ID`, `MS_CAL_CLIENT_SECRET`, `CALENDAR_REDIRECT_URI`, `ENC_KEY_1` ("off" for a provider not set up); flags `config/flags.adapters.calendarGoogle|calendarMicrosoft|calendarICloud|calendarShare.enabled`, `publicBaseUrl`, `calendarPublicUrl`. Never deployed or tried with real accounts.
**Closed-app alerts** go through the notify engine's push channel. `sw.js` has no `push` handler yet, so nothing is shown until its owner adds one.

## Server-side switches and automations
`AUT-013` birthdays (Do it), `CAL-01` default alert by kind (Do it), `CAL-02` travel block (Ask me), `CAL-03` packing list for a trip (Ask me), `CAL-04` trip clears chores (Ask me), `CAL-05` dinner out tells Diet (Ask me), `CAL-06` merge duplicates (Do it), `CAL-07` suggest holidays (Ask me), `CAL-08` routines pause on holidays (Off), `CAL-09` suggested times before deadlines (Ask me), `CAL-10` ask once for a birthday (Ask me). Each has Do it / Ask me / Off and one Undo, in Settings.

## Section 8 slot (calendar-ten.md §8)
**FILLED BY `docs/product/calendar-ten-cramming.md`** (adopted rows built; school-only rows not adopted). Status per row is in `docs/reviews/calendar-verify-2026-12-21.md`.

## Parity (control by control)
Mockup (`design/widgets/calendar.html`): week strip with dots, day rows, "+n more", Next/Then (S), Medium add (+), Large Agenda/Month (now the View tabs and sheet), Both/Me/partner, Add, Show sheet, Wide seven columns with drag to another day, Tall month + day + Coming up, sheets item / edit / browse / show, Undo toast, Esc / grabber / tap-outside closing, fit-and-"n more": all present. Item sheet keeps Join, Edit, Delete, Move (+1 hour, Tomorrow, Next week), clash note, Open in To-Do / Chores / Schedule. Lunar sheet and lunar line: retired.
Live app: the control-by-control table is below. An earlier line here ticked 033-036, 050-053 and 070-077 although seven of their controls had no home; all are built now.
Cramming rows: Day/Week/Month/List + day strip ✓ · calendar chips ✓ · Deadlines ✓ · strong/faint rows, "+n", heavy weeks ✓ · keys W M L D T arrows N, Ctrl K ✓ · holidays + pause routines ✓ · rotating schedules (settings + chosen on an event) ✓ · one-button card ✓ · countdown + get ready ✓ · Join (10 min before) ✓ · private notes ✓ · map link ✓ · Plan tray + drag ✓ · suggested times ✓ · own blocks ✓ · steps ✓ · progress ✓ · clash ✓ (deadline-on-busy-day note: engine only) · focus timer from a block: ✓ · invitees + Going/Maybe/Can't ✓ · find a time ✓ · shared milestones for circles ✓ (through `ports.circles`; see Needs from other apps) · bookable slots ✓ · drag-to-move tells invitees, change recorded ✓ · cancel one ✓ · photo/screenshot ✓ · subscribe link with revoke ✓ · busy times from other calendars ✓ · add to my calendar file ✓ (link buttons ✓) · offline week ✓ · List as the accessible view ✓ · light/dark/high contrast/reduced motion (CSS) · strings in one place ✓.

### Control by control against `apps/calendar.html`
Click = `features/calendar/check/clicks.js` (real clicks); Jobs = `tools/test/jobs/calendar-*.json`.

| Original control | New home | Proof |
|---|---|---|
| All apps (back link) | More, Open Calendar (the Hub is the frame) | code |
| Switch profile (who badge) | Both / Me / partner segment; in L Week and Month: More, Show | Jobs |
| Grid / Classic | one set of views; Day is an hour grid; More, "Week as an hour grid" (Wide and L) | Click |
| Month / Week / Day / Agenda | List / Day / Week / Month tabs | Click, Jobs |
| Previous / next (all three navigators) | header arrows (week; month arrows in Month view and Tall) | Jobs |
| Today (all three) | Today beside the tabs (L), in the week line (Wide), Tall title, Month sheet, T key | Click, Jobs |
| Mini-month and month cell click | L Month: tap a day, its Day view opens. Tall and Month sheet: the day's list under the grid | Click, Jobs |
| Grid Week / Day | Week and Day tabs + the hour-grid switch | Click |
| Schedule a meeting (both buttons) | Add (header + in L Week and Month) | Jobs |
| Manage reminders (both buttons) | More, Birthdays and yearly days | Click, Jobs |
| Reminder panel: list by month, edit, delete | the same sheet: every day by month, pencil, bin (Undo) | Click |
| Reminder form: name, month, day, category, circle, add | Add, "Birthday or yearly day" | Jobs |
| Reminder categories: add, delete | the same sheet, "Kinds" (delete asks first; its days move to another kind; Undo) | Click, `fixes.test.js` |
| Filter switches: meetings, to-do, chores, schedule, reminders (+ sidebar checkboxes) | Show sheet (+ bills, holidays, dim past) | Jobs |
| Filter switches: Panchang, auspicious | retired (CEO) | |
| Clear all / Show all | Show sheet, one button that does the one that applies | Click |
| Schedule category bars and editing | stay in Schedule (P-1) | |
| Meeting: title, date, start | Title, day strip with week arrows, Starts | Jobs |
| End time | How long (changed: a length, not an end time) | Jobs |
| Location, link | one "Place or link" | units |
| Notes | Notes and a private note | code |
| Colour swatches | Colour chips; the colour shows on the card | Click, `fixes.test.js` |
| Repeat: once, daily, weekly, monthly, yearly | Repeat chips | Jobs |
| Repeat until | "Ends" field under Repeat (a day like 24 Dec); plain words also take "until 1 February" | Click, `fixes.test.js` |
| Alert: none, 0, 5, 10, 15, 30, 60, 1440 | Alert chips, all eight | Click |
| Owner toggle | "Whose calendar" chips (Me / partner) when the event is not shared | Click, `fixes.test.js` (needs the integration plugs, see below) |
| Share with partner | Share switch, now for existing events too | Jobs |
| Save, Cancel, Delete | Add or Save, Cancel, Delete (repeats: this one or all) | Jobs |
| Conflict warning | clash notice with a free time | Jobs, golden |
| Drag to move, drag to resize | hour grid drag, edge drag, keys; Wide drag to another day | `grid.test.js` |
| Open link | Join / the place sheet | Jobs |
| To-Do link on a task | task sheet, Open in To-Do (passes the task id) | Click, Jobs |
| To-Do link on a schedule block | the block's sheet lists its open tasks | Click, `fixes.test.js` |
| Chore pills to Chores | chore sheet, Open in Chores | Click |
| Birthday banner (next 30 days) | Birthdays and yearly days in the List sheet and on their days | Jobs |

## Done (copy of docs/DONE.md, ticked only with evidence)
UT = `node --test`; CLICK = `features/calendar/check/clicks.js`; JOBS = `tools/test/jobs/calendar-*.json`. A fresh verifier has not yet checked this round.
### 1. Nothing lost
- [ ] Every CAL id has a home or a CEO drop: see the table above; 031-032 stay in Schedule (P-1), 090-093 retired. For the verifier to confirm.
- [x] Golden tests against the live app and, for the free-time suggestion, the approved mockup (9 tests). A break of `freeFrom` (round to 30 instead of 15) fails one.
- [ ] Control-by-control parity: table above. For the verifier to confirm.
### 2. Does the whole job
- [ ] Core jobs with real clicks: see Results.
- [ ] Every Must and Should feature: see Not done.
- [x] Automations with mode and one Undo (UT `engine.test.js`).
- [x] Insight cards from `engines/insights`, words through `t()`, days in words.
- [ ] Cross-app links both ways: Calendar side only; see the four integration items.
- [x] Sharing: household events in the household space; the partner's only through the store's permission (UT `fixes.test.js`).
### 3. Quality
- [x] ui-check, 3 looks x 390/820/1440 x Larger, light and dark, long, many, empty: PASS (see Results).
- [x] No clipping in the views ui-check cannot reach (CLICK, at 390, 390 Larger, 820 Larger, 1440).
- [x] `buttons.js` L and Wide, light and dark: PASS. `contrast.js` L, Wide, Tall, light and dark: 0 low.
- [ ] Accessibility (axe, keyboard, screen reader) not re-run this round.
- [ ] Size: 58 KB gzip before the first draw (80 KB budget). Speed: adding one event with 5 years of data is 1 ms phone-equivalent without live listeners and 121 ms with them on the in-memory test store (over 100). Firestore and a real phone not measured.
- [ ] Offline, design critic, rules-check: not re-run.
### 4. Safe and legal: not reviewed this round.
### 5. Built for everyone: [x] names come from the household; Panchang retired.
### 6. Proven with people: not done.
### Calendar-only must-pass (calendar-ten §5)
1. [x] Parser corpus (UT).  2. [ ] Sync with real accounts: not tested.  3. [x] DST, flights, all-day (UT).  4. [x] Sync torture (UT).  5. [ ] Control parity: verifier.  6. [ ] Taps: see Results.  7. [ ] Throttled phone: not measured.  8. [ ] axe, VoiceOver, TalkBack.  9. [ ] Push on real phones.  10. [ ] Picture test.  11. [ ] Compare with the CEO's app.  12. [ ] Owner test.

## Results (last run)
On GitHub, 2026-12-22 (builder; not yet checked by a fresh verifier).
- `check/clicks.js`: all PASS. Tap counter: S, M, Wide, Tall and all 54 L jobs pass (two L jobs also fail on the committed tree before this round; fixed here).
- `ui-check` (3 looks, Larger): widget L, Wide, Tall and the laptop Month, Week, Day: PASS. `buttons.js` on the laptop pages, light and dark: PASS.
- A10 on the real Hub page at 4x CPU, three runs, 390 and 1440: no long task on open, view taps, add, save or scroll; tap feedback 80 ms or less. Not measured with five years of data or on a real phone.
- Laptop pages compared side by side with the drawings at 1440, 1280 and 1024 with Larger, light and dark.
- Three deliberate breaks (double-tap guard off, listener dedupe off, sign-in state reusable): each caught by a test.

## For the CEO (new layouts and choices, built without waiting)
No mockup was approved for these; please look.
- **L, Month**: the whole month fits; tapping a day opens that day. The footer (whose calendar, Add) is left off this view: Add moves to the header, whose calendar is in More, Show. The header arrows move by month.
- **L, Week**: one line a day (events and tasks before routines), "+n" for the rest; the day's name opens the day. Same header as Month.
- **Today** sits beside the view tabs (L) and in the week line (Wide) when another day is shown.
- **More, Birthdays and yearly days**: every day by month, edit, delete, and the kinds.
- **Hour grid for Day and Week** (not in the approved mockup; answered yes by the coordinator): blocks at their time, side by side when they overlap, now-line, 5-minute snap, drag to move (and to another day in Week), drag the bottom edge to resize, Alt+Up/Down moves 5 minutes (Alt+Shift an hour), Shift+Up/Down changes the length; touch: press and hold, then drag. Day opens as a grid in the L widget and the Browse sheet; Week is a grid in the Browse sheet and, with "Week as an hour grid" in the More menu, in the Wide widget. "Show as a list" in the Browse sheet gives the accessible list of the same day or week. Please look at it and say if the Wide widget should open on the grid by default.
- **Birthdays and yearly days: personal or household**, chosen per day (Who sees it: Household / Only me). Personal days live in the person's own calendar settings (`personalDays`), the household ones in the shared `occasions` kind.
- **Shared milestones for circles**: pick a circle in the event form; the day gets a countdown and the circle's members see the day and the title only. Needs the circles layer (`ports.circles`).

## Speed (docs/DONE.md §3)
`node engines/calendar/test/perf.js` (12,030 events over 5 years, 30 repeating; phone ms = node ms x 4, budget 100), run on GitHub: open 35, today 1, week 2, month 10, search 26, add 1. With the app's live listeners on, add is 121: the in-memory test store re-reads each listener's whole window on every write (Firestore applies only the change). The earlier figure of 3.3 s came from test listeners on every event, which the app does not have. Not measured on Firestore or a real phone.

## Not done (plain)
- Never tried with real Google, Microsoft or iCloud accounts, or on real phones; the server functions are not deployed.
- Closed-app alerts need a `push` handler in `sw.js`.
- Against competitors, still open though the web allows them: other languages, groups of more than two people, an email forwarding address, photo attachments, a directory of sports and other calendars to subscribe to.
- Screen reader, axe, the 40-screenshot picture test, speed with five years of data in the Hub: not run.
- Native-only items are listed in `native/ios/README.md`.

## Kit changes
The `.menu` rules moved into `design/kit/overlays.css`. (`[hidden]{display:none!important}` is still repeated in `calendar.css` because the kit does not hold it for widgets.)

## Peek (first paint)
`peek.js` (imports nothing) draws the first screen from a copy `widget.js` keeps in kv (`cal.peek.v1`, today only); with no copy it shows a short placeholder until the full app loads. The release build counts it at 4.8 KB of 8. Test: `features/calendar/peek.test.js`.

## Also fixed
`partnerId` and `people` accept a plain value or nothing (test in `engines/calendar/test/engine.test.js`). `parseRepeat` sends `shape:'calendar'` and understands `{none:true}` (test in `units.test.js`).

## Rating gaps built (2026-12-23, `/home/claude/work/rating/calendar.md`)
- **Gap 7, bug fix: one heading on the laptop page.** On the Hub door's `#calendar` route the shell's landing title showed above the page's own "Calendar" (`laptop.css`).
- **Gap 7: a clean Month.** Schedule's routine blocks no longer fill every month day by default; Day, Week and List still show them. Show (laptop) has a new switch "Routines in Month" (filter `show.routineMonth`, default off, `engines/calendar/config.js`; `laptop.js monthItems`). The phone List's "more" counts only the day it stops in ("11 more"), or says "See all", never "136 more" (`fit.js`).
- **Gap 10: several alerts per event.** The form's Alerts chips are now tick boxes: Standard, None, or any of the leads (up to 5). From Standard, one tap adds a second alert to the standard one. "None" now really means none (record field `noAlert`; before, an empty list fell back to the standard alert). Editing an event with two alerts keeps both (before, it saved nothing useful). Engine: `reminders.js nextAlerts/alertFields/alertsOfEvent`; tests `engines/calendar/test/gaps.test.js`; jobs `calendar-l.json` "add an event with a second alert", "an event with no alert".
Parity: no control removed; the one-choice Alert chips became multi-choice chips with the same choices.

## Rating gaps, round 2 (2026-12-24)
- **Gap 13, print:** laptop More → Print prints a copy of the page alone (month label kept, tools hidden; `acts.js printPage`, `laptop.css`).
- **Gap 9, tap speed:** `features/calendar/check/taps.js` (CPU 4x). Phone, release build on GitHub: every view tab, the day strip and Both/Me paint in 16–40 ms with no long task (12-22 was 220–320 ms). The laptop half of the script does not draw the page in its own server yet, so laptop taps are not measured.

## Round 3 (2026-12-24)
- **Calendar follows Chores (CEO):** a chore moved to later shows on its new day; a late chore shows on today with `late` days (`sources.js choreDay`). CHR-131's TODO is a real pass (`features/integration/chores-links.test.js`). The golden against the old Calendar now compares the due day itself; where it is shown differs on purpose.
- **Gap 8, couples view:** laptop Day tab, with Both selected and a partner: "Side by side" puts you and your partner in two columns; shared things sit in both (`grid.js coupleCols`, test `features/calendar/couples.test.js`).
- **Gap 9:** `check/taps.js` now runs on the shared test server, so the laptop page is measured too.

## Round 4 (2026-12-25)
- Gap 13 rest: Month "Busy days shading" (Show; off by default; from timed events) and Wall view "Hide titles" (events say Busy, chores Chore, and so on).

## Round 5 (2026-12-25, rating gaps 6, 8, 11; not yet seen by the CEO or a fresh verifier)
- **Quick add (gap 6):** Calendar's own phone page has one field ("Dinner Fri 7pm"). It shows what it understood, adds at once on Return with Undo in the toast; text with no day (or a part it is unsure of) opens the full form, filled in. Uses the engine's plain-words reader (`parse.js`, To-Do's day and time parser). Today's card does not show it (`calendar.css`). Code `quick.js`; test `quick.test.js`.
- **Bug fix:** Undo right after adding an event left it on screen (the live listener's "removed" read the store before the delete was written; `engine.js` `undone`). Regression test in `quick.test.js`.
- **Side by side (gap 8):** phone Day (Side by side button, with Both and a partner) and laptop Week (each day two columns, you and your partner; one switch for Day and Week). `grid.js hourGrid` split now takes several days.
- **One heading** on direct `#calendar-week|day|list` loads (the hide rule matched `#calendar` only; `laptop.css`).
- **Page weight (gap 11):** the laptop page draws before `ui.js` (sheets, actions) and the rest of the engine; the widget asks the engine for its core only (`engine.load({rest:false})`) and fetches the rest after the first draw. Screens unchanged (`tools/perf/shotdiff.js`).
- Checks: `node features/calendar/check/page-quick.js` (light, and dark with `NODE_OPTIONS=--require=./tools/test/launch/dark.js`); jobs `tools/test/jobs/calendar-page.json` on `app/index.html#calendar`, 390 and 1440.
