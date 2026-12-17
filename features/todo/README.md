# To-Do and Up next (features/todo, engines/todo)

The real widgets, made from the approved mockups (`design/widgets/todo.html`, `design/widgets/upnext.html`), on the new core. Plain ES modules, no build step.
`engines/todo/` is the logic (pure modules, ports for the other apps, no page, no network); `features/todo/` is the screens. Register through `register.js` only.

```js
import { registerTodo } from './features/todo/register.js';
const d = await registerTodo({ registry, bus, today, nowMin, kv, engine, store, sources, call, onOpen });   // engine, sources, call: see below; none = the dev build with made-up data
```

Dev page: `features/todo/dev.html?widgets=todo:L` (S, M, L, W, T, or `upnext:M`), `&look=almanac|daylight`, `&keys=1` (the pretend server has its keys), `&long=1`, `&many=1`, `&empty=1`, `&now=1130`, `&offline=diet`.
Do not edit `features/today/catalog.js`: the Today door calls `registerTodo`.

## Files

| File | Job |
|---|---|
| `engines/todo/` | `parse` (the live parser, ported), `repeat`, `logic` (order, dependencies, score), `views`, `digest`, `reminders`, `automations`, `capture`, `exchange`, `share`, `focus`, `stats`, `adapters` (the outside services), `upnext`, `sources`, `engine*.js` (one record per task on `data/store`, Undo for every write) |
| `register.js`, `dev.js`, `sample.js` | the entry point; the dev engine with made-up people, tasks and Up next items; a pretend server |
| `widget.js`, `acts.js`, `acts2.js` | registers `todo` and `upnext`; every control (`data-act="td.<name>"` / `"un.<name>"`); toast with Undo |
| `model.js`, `views.js`, `upviews.js`, `menus.js`, `sheets.js`, `sheets2.js`, `insights.js`, `services.js`, `fit.js`, `html.js` | view model, widget bodies, menus, sheets, insight cards, the outside services as the page uses them |
| `todo.css` | lifted from the mockups by `extract_css.py` (kit tokens only), plus the few rules the mockups do not draw |
| `make_jobs.py` | writes `tools/test/jobs/todo*.json` (real clicks, tap counts) |

## Server contract (for the server builder: `functions/`)

There was no `functions/README.md`, so this is the contract. The client (`engines/todo/adapters.js`) is complete: it validates every answer, times out after 12 s, retries once on `upstream` or `timeout`, and turns every failure into a plain message with a fallback.
`call(name, payload)` is the one thing that touches the network (a Firebase callable). It resolves with the answer or rejects with `{code}` (`unauthenticated`, `resource-exhausted`, `failed-precondition` = no key, `unavailable`, `invalid-argument`, `permission-denied`, `deadline-exceeded`). Every switch in To-Do settings stays off and greyed until `adapters.status` says its key exists.
Never send names or other people's data: AI gets only a task title or the pasted text (200 / 4,000 characters); maps gets coordinates rounded to 3 decimals.

| Call | Payload | Answer |
|---|---|---|
| `adapters.status` | `{}` | `{ai, voice, maps, storage, emailin, push}` booleans: is the key set |
| `push.status` | `{}` | `{enabled, vapidPublicKey}` |
| `push.subscribe` | `{endpoint, keys, platform}` | `{ok}` |
| `push.schedule` | `{reminders: [{id, kind: 'due'|'overdue'|'snoozed'|'digest', date: 'YYYY-MM-DD', time: 'HH:MM', tz, taskId, ref, priority}]}` | `{scheduled: n}` |
| `push.cancel` | `{ids: [id]}` | `{ok}` |
| `adapters.ai.breakDown` | `{title}` | `{steps: [text]}` (at most 12) |
| `adapters.ai.splitDump` | `{text, today}` | `{tasks: [{title, due?, time?, priority?}]}` (at most 25) |
| `adapters.ai.parseRepeat` | `{text}` | `{freq: daily|days|weekly|weekdays|monthly, every, weekday?}` |
| `adapters.voice.transcribe` | `{audio (blob ≤ 5 MB), lang}` | `{text}` (only when the phone's own speech fails) |
| `adapters.maps.route` | `{from:{lat,lon}, to:{lat,lon}, mode, depart}` | `{minutes}` |
| `adapters.storage.upload` / `remove` | `{taskId, name, type, size, file}` / `{path}` | `{path}` / `{ok}` (5 MB, 5 files a task) |
| `adapters.emailin.address` | `{}` | `{address}` (a private address; the Worker posts mail to `todo.fromEmail`) |
| `circles.create/invite/accept/leave/remove/report/block`, `comments.add` | see `adapters.js` `createCircleClient` | `{circleId}`, `{code}`, ... roles `editor`/`viewer`; buddy 2, group 5, 5 invites a day |

Reminder times are wall-clock `{date, time}` plus the person's zone `tz`; the server converts with the Time engine rules (18:00 stays 18:00 across a clock change). The title is not sent unless the person turned "Show the task title on the lock screen" on. Notification buttons call `engine.onNotificationAction({ref, action: 'done'|'snooze', minutes})`.

## Ports (what the door hands in)

`createTodo({store, bus, today, nowMin, me, people, partnerId, ports, kv, tz})`. `people()` = the household `[{id, name}]` (no fixed names). `ports`: `budget {bill(id), pay(id), unpay(id), overdue()}`, `schedule {freeSlots(date), setBlock, moveBlock, blocks(date)}`, `grocery {trip()}`, `pantry {names()}`, `calendar {occasion(id)}`; each is optional, a missing one switches that automation off quietly.
Up next sources: `sources = {app: {label?, icon?, available?(), items({day, today, nowMin}) -> [{ref, title, sub?, min, until?, act: 'tick'|'ate'|'drank'|'pay'|null, place?}], act(item) -> {ok, undo?, message?}, later?(item, {date, time}), partnerItems?(ctx), open?(item)}}`. Each app hands in its own through `portSource(app, port)`; To-Do's own tasks, Schedule blocks and Calendar events come from `engines/todo/sources.js`. Up next adds no reads of its own: one `items` call per source per day until an event (`tasks.changed`, `meal.logged`, ...) clears it. A source that throws keeps its last list marked "May be out of date".
Events listened to: `bill.due`, `bill.paid/unpaid`, `shop.weekCompleted`, `stock.low`, `occasion.upcoming`, `block.ticked`, `task.cantDo` (the last three, `bill.due`, `occasion.upcoming` and `task.cantDo`, are not in `core/bus/catalogue.js` yet). Events sent: `task.added/done/reopened/handedOver`, `focus.ended`, `automation.ran`.

## Provides to other apps

All through the engine the door creates (`createTodo(...)`, so `todo` below) and the bus. Every write returns `{msg, undo}` or `null` (then `todo.lastWhy()` says why); `await undo()` reverses it.

| Need | Call |
|---|---|
| Create a task (parsed text) | `await todo.add('Pay rent friday 6pm !', {listId?, household?: bool}) -> {msg, undo}` |
| Create a task (fields) | `await todo.addFull({title, due: 'YYYY-MM-DD'\|null, dueTime: 'HH:MM'\|null, priority 0-3, listId, tags, est, repeat: {freq: 'daily'\|'weekly'\|'monthly'\|'days'\|'weekdays', every}, notes, link, subtasks, blockRefs, from: {app, ref}}, {household?: bool, owner?}) -> {msg, undo}`. `from` makes the row show its source app and lets the source close it |
| Close / reopen a task | `await todo.tick(id)` (toggles; repeating tasks spawn the next one; a task waiting on another returns `null`, `todo.lastBlocker()` names it) |
| Find a task made by your app | `todo.tasks().find(t => t.from && t.from.app === 'budget' && t.from.ref === billId)` |
| Give to the partner / take back | `await todo.give(id)` (to the partner) / `await todo.give(id, uid)` / `await todo.give(id, null)` (take back) |
| Move / snooze | `await todo.move(id, 'YYYY-MM-DD'\|null, 'HH:MM'?)`, `await todo.snooze(id, minutes)`, `await todo.later(id, {date, time})` |
| Delete / restore (30 days) | `await todo.remove(id)`, `await todo.restore(id)` |
| Read | `todo.tasks()`, `todo.view('today'\|'upcoming'\|'week'\|'pending'\|'all'\|'done')`, `todo.todayOpen()`, `todo.stats()`, `todo.partnerTasks()` |
| Up next | `registerTodo({sources: {yourApp: portSource('yourApp', {items, act, later?, partnerItems?})}})`; see Ports above |
| Brought-in tasks | `await todo.migrate(oldLiveTasks, {people: {name: uid}})` then `todo.migrationReport() -> {oldCount, newCount, ok}` |

Events sent on the bus (ids only): `task.added {ref}`, `task.done {ref}`, `task.reopened {ref}`, `task.handedOver {ref, to}`, `focus.ended`, `automation.ran {ruleId, ref}`. Up next also refreshes on `tasks.changed`, `block.ticked`, `meal.logged`, `water.logged`, `workout.saved`, `chore.done`, `bill.paid`, `skin.stepTicked`, `time.dayChanged` and the others in `engines/todo/upnext.js` `EVENTS`.

## Needs from other apps

- **Budget:** `ports.budget = {bill(id) -> {id, name, amount, due, paid}, pay(id) -> {ok, message?}, unpay(id), overdue() -> [bill]}`; events `bill.due {billId}`, `bill.paid`, `bill.unpaid`.
- **Grocery:** `ports.grocery.trip() -> {id, stores: [{name, items: [text]}], done}`; events `shop.weekCompleted`, `stock.low {names?}`; `ports.pantry.names()`.
- **Calendar:** `ports.calendar.occasion(id) -> {id, title, date, kind}`; event `occasion.upcoming {id}`; an Up next source for events.
- **Schedule:** `ports.schedule = {blocks(date) -> [{id, label, start, end}], freeSlots(date) -> [{start, end}], moveBlock({blockId, date}, {date, time}), setBlock}`; event `block.ticked {id}`; an Up next source (the engine reads `routines` and `blockDone` itself when none is handed in).
- **Diet, Training, Water, Chores, Skin, Pledge:** each an Up next source (`items`, `act`, optional `later`, `partnerItems`).
- **Core:** the events `bill.due`, `occasion.upcoming`, `task.cantDo` added to `core/bus/catalogue.js`; a household circle kind for buddy and group lists (none in `data/kinds.js`; the server `circles.*` calls are used).

## Differences from the live app (P-1: each one plain line)

- The live "Move to my list / Not mine" banner and the whole-array backup are gone: with one record per task there is nothing to move or rewrite; JSON and CSV export replace the backup.
- The "who is this list for" first-open picker is gone: people come from the household (`people()`), never fixed names.
- The random cheer toast is now a setting, off by default, no sound (T-29).
- The live Order map and sticky notes are not in these widgets (Order lives in the task sheet's "Order"; notes belong to the Notes app). Panchang data is retired.
- Chips carry icons, not emoji; "every other / second Friday" is new; "in N hours" uses wall-clock arithmetic; a task with no day stays "Someday" unless "A task with no day goes to Today" is on.
- Removed or generalised, first-owner-only: fixed names (the live NAMES table), a fixed two-person limit (buddy 2, group up to 5), hard-coded lists and profiles (sample data is made up, `sample.js`).

## Needs native or paid (built on the client, listed only)

Location reminders (T-27), OS and lock-screen widgets and watch (T-28), Siri and the full iOS share sheet (a Shortcut to `/do?cmd=` works), an alarm that rings reliably with the app closed, Live Activity. Paid or outside, complete on the client behind switches that stay off until the server has the key: push, AI (break down, split a list, odd repeats), voice on the server, maps "leave at", file storage, email-in, circles. Not written (no `native/ios` stubs added).

## Kit changes needed

Icons missing from `design/kit/icons.svg` (nearest existing ones are used): circle-slash, list-plus, lightbulb, wifi-off, file-spreadsheet, upload, download, mail, paperclip, message-circle. A menu component (menus here are `menus.js` + `.tmenu` rules).

## Not tested / known gaps

- Import columns for Todoist, TickTick, Things and Reminders were written from memory, not checked against real exports.
- Push, AI, voice, maps, storage, email-in and circles ran only against the pretend server in `dev.js`; the real `functions/` did not exist.
- Titles in the widget rows stay a 2-line clamp with an ellipsis (as in the approved mockup); the full title is in the task sheet. Long list names in the sub-line are cut with an ellipsis. `ui-check` reports these as warnings with `?long=1`.
- Dark theme, a real phone, a throttled-speed run, Firestore rules for the kinds, and a fresh verifier's pass were not done. `core/structure.test.js` still fails on `engines/schedule/engine-more.js` (not this app).
- Sync torture runs 3 seeds on the memory server (1,000 edits, offline gaps); the real Firestore backend was not used.

## Done (docs/DONE.md, copied; evidence in brackets)

1. Nothing lost
- [x] Every feature id has a home and works there (control list below; P-1 lines above).
- [x] Golden tests against the live code: 10,880 parser cases (4 zones, month ends, leap day, DST), 40,000+ repeat comparisons, 10,000+ score cases; 5 deliberate breaks fail, and breaking 3 real source files failed 8 tests, restored = 58 pass (`engines/todo/test/`).
- [x] Parity with `design/widgets/todo.html` and `upnext.html`: every mockup `data-act` has a handler (`td.*`, `un.*`), checked by script; the mockup's page chrome (`nav`, `launch`) is not part of the widget; long-press and right-click on a row open its menu; "back" from a task opened in search works.
2. Does the whole job
- [x] Core jobs with real clicks: `tools/test/jobs/todo-{s,m,l,wide,tall}.json`, `todo-upnext-{s,m,l}.json`; daily at most 2 taps, weekly at most 3 (all pass at 390/820/1440; typing and Return are not counted by the tool). Hand-over 2 taps; morning move-overdue 1 tap; bulk complete 3 taps.
- [~] Must and Should features of `todo-ten.md`: built except T-27 and T-28 (native, listed). Not checked by a second person.
- [x] Automations AUT-005/007/010/011/012/013/017/018/032/050/052/053, digest, repeat, owner: each Do it / Ask me / Off, one Undo (`auto.test.js`, settings sheet).
- [x] Insight cards from `engines/insights` (O1) and two own cards in the same format, plain words, linted by the engine (`insights.js`).
- [~] Cross-app links: ports and sources are in; the other apps have to hand theirs in (Needs from other apps).
- [~] Sharing: roles, invite preview and circle calls built against the contract; no circle task kind exists in `data/kinds.js`, so not tested with real data.
3. Quality
- [~] `ui-check` 3 looks x 390/820/1440 x Larger: results in the run below (light only, no dark).
- [~] No text overflow: see Not tested; long-content pass run with `?long=1`, `?many=1`, `?empty=1`.
- [~] `buttons.js`: run on the L page only.
- [ ] Speed, offline on a real phone, rules-check, design critic, security, compliance and privacy reviewers: not done.
4. Safe and legal: [ ] not done (reviewers).
5. Built for everyone
- [x] No fixed names, lists or profiles remain; people come from the household; limits are buddy 2, group 5.
6. Proven with people: [ ] not done.

To-Do ten-plan must-pass items
- [x] Per-record model, soft delete, 30-day Undo (`engine.test.js`).
- [x] Sync torture: 3 devices, 1,000 random edits each, offline gaps, 3 seeds, no task lost, same-person devices equal (`sync.test.js`).
- [x] Migration count check (`engine.test.js`, `units.test.js`).
- [x] Parser golden test (~330 phrases) and repeat golden test (40,000+ comparisons), not the 300 / 120 counts only.
- [x] Tap test, no daily job over 2 taps.
- [x] Reminders via the push contract (`reminders.js`, `units.test.js`; contract above).
- [x] Hand-over in 2 taps; [x] morning digest in 1 tap.
- [x] Up next adds no reads and shows "May be out of date" when a source fails (`upnext.test.js`).
- [~] 44 px targets and readable text: `ui-check` targets and text13 PASS in every run.
- [x] Insight cards in plain words.
