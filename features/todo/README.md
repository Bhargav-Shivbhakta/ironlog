# To-Do and Up next (features/todo, engines/todo)

The real widgets, made from the approved mockups (`design/widgets/todo.html`, `design/widgets/upnext.html`), on the new core. Plain ES modules, no build step.
`engines/todo/` is the logic (pure modules, ports for the other apps, no page, no network); `features/todo/` is the screens. Register through `register.js` only.

```js
import { registerTodo } from './features/todo/register.js';
const d = await registerTodo({ registry, bus, today, nowMin, kv, engine, store, sources, call, onOpen, hour24 });   // hour24: () => true for 24-hour (the Clock setting; default true)   // engine, sources, call: see below; none = the dev build with made-up data
```

Dev page: `features/todo/dev.html?widgets=todo:L` (S, M, L, W, T, or `upnext:M`), `&look=almanac|daylight`, `&keys=1` (the pretend server has its keys), `&long=1`, `&many=1`, `&empty=1`, `&now=1130`, `&offline=diet`.
Do not edit `features/today/catalog.js`: the Today door calls `registerTodo`.

## Files

| File | Job |
|---|---|
| `engines/todo/` | `parse` (the live parser, ported), `repeat`, `logic` (order, dependencies, score), `views`, `digest`, `reminders`, `automations`, `capture`, `exchange`, `share`, `focus`, `stats`, `adapters` (the outside services), `upnext`, `sources`, `engine*.js` (one record per task on `data/store`, Undo for every write) |
| `register.js`, `peek.js`, `dev.js`, `sample.js` | the entry point (loads the pretend dev engine, services and Up next only when needed); `peek` = the first-paint chunk for `lazy.js` `peeks.todo` (1.8 KB gz, one open-tasks read, no engine); the dev engine with made-up people, tasks and Up next items; a pretend server |
| `widget.js` | the Today view shell: registers `todo` and `upnext`, redraws, toast with Undo, press and hold, one click router that loads `ui.js` on first use |
| `ui.js`, `acts.js`, `acts2.js`, `pages.js` | load on first use: menus, sheets, every control (`data-act="td.<name>"` / `"un.<name>"`); `pages.js` = the bigger screens as routed laptop pages (`PAGE_ROUTES`, `todo-search` ...) |
| `model.js`, `views.js`, `upviews.js`, `menus.js`, `sheets.js`, `sheets2.js`, `insights.js`, `services.js`, `fit.js`, `html.js` | view model, widget bodies, menus, sheets, insight cards, the outside services as the page uses them |
| `todo.css` | lifted from the mockups by `extract_css.py` (kit tokens only), plus the few rules the mockups do not draw |
| `make_jobs.py` | writes `tools/test/jobs/todo*.json` (real clicks, tap counts) |

## Reminders, places, calendar, email, AI (2026-12-22)

- **App closed:** `engines/todo/push.js` writes the Notifications engine's push records (`users/{uid}/reminders/todo-…`, the shape `functions/push/reminders.js` sends). The switch in settings runs the Notifications app's "Turn on for this phone" (`features/notify/device.js`). Titles stay off the lock screen unless asked. `push.schedule` / `push.cancel` in the table below are no longer used.
- **Places:** task field `place {name, lat, lon, radius, when}`; saved names in `settings.places`. Rings only while Home Hub is open (`places.js`, `place.js`); with push on, a record due at once also alerts the devices.
- **Calendar:** "Add to calendar" makes a Calendar event with Calendar's model, marked `pushTo` when a connected account has sending on, so Calendar's external sync sends it (`calendar-link.js`).
- **Email:** a whole pasted email becomes one task. Mail sent to a private address still needs an inbound worker and an `adapters.emailin.address` callable on the server.
- **AI:** `aiRun` answers (`{source, result}`) are read; a rules answer says why; with AI off the paste sheet shows "AI is off".
- **Server status:** there is no `adapters.status` callable, so the switches learn their keys from `calendar.status`.
- **Phone-only features:** `native/ios/docs/TODO-NATIVE.md`.
- **Door checks:** `node features/todo/door-check.js` (sheets and menus close, focus returns), `node features/todo/new-check.js` (the screens above), `tools/test/jobs/todo-door.json` (tap counts on the real doors).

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
| Focus minutes from Clock | `await todo.focusMinutes(id, min) -> {ok, total, msg?, undo?}` (adds to the task's `focusMin`; no event) |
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

## Control table (nothing lost)

Checked on screen by `launch-check.js`: every code in the last column must be drawn somewhere. TODO-090 to 095 (notes) belong to the Notes app.

| Id | Original feature | Where it is now | Drawn as |
|---|---|---|---|
| TODO-001 | Whose list on first open | gone on purpose: people come from the household (Differences, above) | - |
| TODO-002 | Back to the Hub | the shell’s navigation | - |
| TODO-003 | Theme follows the Hub | the kit’s theme | - |
| TODO-004 | Progress ring and streak | ring in the widget and laptop page; streak pill when 2 days or more | `css:[class*=ring]` |
| TODO-005 | Toast on completing | “Done” toast (cheer is a setting) | `td.set\|` |
| TODO-006 | Undo toast | toast after tick and delete | `undo` |
| TODO-010 | Quick add with smart words | add field | `td.add` |
| TODO-011 | Preview of what was understood | line under the add field | `td.add` |
| TODO-012 | Add with all details | “Add with all details” | `td.new` |
| TODO-013 | Add into the filtered list | add field while a list is chosen | `td.filter\|` |
| TODO-014 | Add a step | task sheet | `td.ts.subadd` |
| TODO-020 | Views | tabs and the views menu | `td.view` |
| TODO-021 | Week view | Week tab | `td.view\|L\|week` |
| TODO-022 | Filter by list | filter menu | `td.filter\|` |
| TODO-023 | Filter by tag | filter menu, Tags | `td.menu\|filter` |
| TODO-024 | Lanes | Wide and Tall widgets on Today (`todo-wide.json`, `todo-tall.json` tap jobs) | - |
| TODO-025 | Grouped phone list | list grouped Overdue, Today | `td.tick` |
| TODO-026 | Waiting tasks | waiting list and task sheet | `td.ts.dep` |
| TODO-027 | Hidden before the start day | engine rule; Start field in the task sheet | `td.ts.date` |
| TODO-040 | Tick done and undone | tick circle | `td.tick` |
| TODO-041 | Edit the title | task sheet | `td.ts.n` |
| TODO-042 | Row details | under each title | `css:.td-lap .trw b + span` |
| TODO-043 | All details | tap a task | `td.task` |
| TODO-044 | Dates, time, priority, repeat, list | task sheet | `td.ts.due` `td.ts.time` `td.ts.pri` `td.ts.rep` `td.ts.list` |
| TODO-045 | Steps: tick, delete, add | task sheet | `td.ts.sub` `td.ts.subdel` `td.ts.subadd` |
| TODO-046 | Do after another task | task sheet | `td.ts.dep` |
| TODO-047 | Attach to a Schedule block | task sheet | `td.ts.block` |
| TODO-048 | Delete | row menu | `td.del` |
| TODO-049 | Focus timer | task sheet | `td.ts.focus` |
| TODO-050 | Move an overdue task | row menu | `td.move` `td.date` |
| TODO-051 | Repeating tasks | engine; set in the task sheet | `td.ts.rep` |
| TODO-052 | Hand order and move to list | drag handle, row menu | `td.menu\|rowlist` `css:.dhandle` |
| TODO-053 | Estimate | task sheet and row | `td.ts.est` |
| TODO-060 | New list | Lists and filters | `td.list.add` |
| TODO-061 | Delete a list | Lists and filters | `td.list.del` |
| TODO-062 | Shared list | Share a list | `td.sheet\|share` |
| TODO-063 | Give to the partner | row menu | `td.give` |
| TODO-064 | Wrong-store banner | gone: one record per task | - |
| TODO-070 | Search | Search | `td.sheet\|search` |
| TODO-071 | Stats | Insights | `td.sheet\|insights` |
| TODO-072 | Templates | Templates: new, apply, delete | `td.sheet\|templates` `td.tpl.save` |
| TODO-073 | Select many | Select, then Complete, Move, Delete | `td.select` `td.bulk.done` `td.bulk.del` |
| TODO-074 | Tags: counts, make a list | Lists and filters, Tags | `td.tag.list` |
| TODO-075 | Order map | task sheet, “Do this after” | `td.ts.dep` |
| TODO-076 | Backup and import | Import and export | `td.exp` `td.imp` |
| TODO-077 | Phone tools sheet | More menu | `td.menu\|tmore` |
| TODO-078 | Phone bar of views | tabs in the widget | `td.view` |
| TODO-100 | Turn reminders on | Settings | `td.set\|remind` |
| TODO-101 | Due soon and overdue alerts | engine and push channel (`units.test.js`, `reach.test.js`) | - |
| TODO-102 | Alert queue | the shell’s alerts | - |
| TODO-110 | Schedule blocks tick tasks | engine (`auto.test.js`) | - |
| TODO-111 | Calendar shows due tasks | engine (`reach.test.js`) | - |
| TODO-112 | Pledge reads done tasks | engine adapters | - |
| TODO-113 | Add, tick, list in the widget | the widget | `td.add` `td.tick` |

## Differences from the live app (P-1: each one plain line)

- The live "Move to my list / Not mine" banner and the whole-array backup are gone: with one record per task there is nothing to move or rewrite; JSON and CSV export replace the backup.
- The "who is this list for" first-open picker is gone: people come from the household (`people()`), never fixed names.
- The random cheer toast is now a setting, off by default, no sound (T-29).
- The live Order map and sticky notes are not in these widgets (Order lives in the task sheet's "Order"; notes belong to the Notes app). Panchang data is retired.
- Chips carry icons, not emoji; "every other / second Friday" is new; "in N hours" uses wall-clock arithmetic; a task with no day stays "Someday" unless "A task with no day goes to Today" is on.
- Removed or generalised, first-owner-only: fixed names (the live NAMES table), a fixed two-person limit (buddy 2, group up to 5), hard-coded lists and profiles (sample data is made up, `sample.js`).

## Needs native or paid (built on the client, listed only)

Location reminders with the app closed (T-27), OS and lock-screen widgets and watch (T-28), Siri and the full iOS share sheet (a Shortcut to `/do?cmd=` works), an alarm that rings reliably with the app closed, Live Activity. Paid or outside, complete on the client behind switches that stay off until the server has the key: push, AI (break down, split a list, odd repeats), voice on the server, maps "leave at", file storage, email-in, circles. Not written (no `native/ios` stubs added).

## Kit changes needed

Done: the 8 icons that were missing (circle-slash, list-plus, lightbulb, wifi-off, file-spreadsheet, mail, paperclip, message-circle; upload and download already existed) are in `design/kit/icons.svg`, drawn from Tabler (MIT) through `design/kit/icons-tabler.svg` and `tools/design/build_sprite.py`, and used by To-Do. Still needed: a menu component (menus here are `menus.js` + `.menu` rules).

## Not tested / known gaps

- Import columns (Todoist: TYPE, CONTENT, DESCRIPTION, PRIORITY, INDENT, DATE, DURATION; TickTick backup: preamble lines, List Name, Title, Content, Due Date + Timezone, Repeat as RRULE, Priority 0/1/3/5, Status 0/1/2, taskId/parentId; Things and Apple Reminders: the usual Shortcut / community export columns, neither product has an official CSV) follow the documented formats but were NOT checked against real exports; the unit tests use made-up files in those shapes (`engines/todo/test/exchange.test.js`).
- Push, AI, voice, maps, storage, email-in and circles ran only against the pretend server in `dev.js`; the real `functions/` did not exist.
- Titles in the widget rows stay a 2-line clamp with an ellipsis (as in the approved mockup); the full title is in the task sheet. Long list names in the sub-line are cut with an ellipsis. `ui-check` reports these as warnings with `?long=1`.
- A real phone, a throttled-speed run, Firestore rules for the kinds, and a fresh verifier's pass were not done. `core/structure.test.js` still fails on `engines/schedule/engine-more.js` (not this app).
- Sync torture runs 3 seeds on the memory server (1,000 edits, offline gaps); the real Firestore backend was not used.

## Done (docs/DONE.md, copied; evidence in brackets)

1. Nothing lost
- [x] Every feature id has a home and works there (control list below; P-1 lines above).
- [x] Golden tests against the live code: 10,880 parser cases (4 zones, month ends, leap day, DST), 40,000+ repeat comparisons, 10,000+ score cases; 5 deliberate breaks fail, and breaking 3 real source files failed 8 tests, restored = 58 pass (`engines/todo/test/`).
- [x] Parity with `design/widgets/todo.html` and `upnext.html`: every mockup `data-act` has a handler (`td.*`, `un.*`), checked by script; the mockup's page chrome (`nav`, `launch`) is not part of the widget; long-press and right-click on a row open its menu; "back" from a task opened in search works.
2. Does the whole job
- [x] Core jobs with real clicks: `tools/test/jobs/todo-{s,m,l,wide,tall}.json`, `todo-upnext-{s,m,l}.json`; daily at most 2 taps, weekly at most 3 (all pass at 390/820/1440; typing and Return are not counted by the tool). Hand-over 2 taps; morning move-overdue 1 tap; bulk complete 3 taps.
- [~] Must and Should features of `todo-ten.md`: built except T-27 and T-28 (native, listed). This round added the nightly copy (T-31), pause sharing (M8), the Clock provider `focusMinutes`, import readers for four products. Not checked by a second person. Not built: a per-person assignee without a login (M8 "Chores person without a login"), because the household has no such person record yet.
- [x] Automations AUT-005/007/010/011/012/013/017/018/032/050/052/053, digest, repeat, owner: each Do it / Ask me / Off, one Undo (`auto.test.js`, settings sheet).
- [x] Insight cards (lightbulb icon) from `engines/insights` (O1) and two own cards in the same format, plain words, linted by the engine (`insights.js`).
- [~] Cross-app links: ports and sources are in; the other apps have to hand theirs in (Needs from other apps).
- [~] Sharing: roles, invite preview and circle calls built against the contract; no circle task kind exists in `data/kinds.js`, so not tested with real data.
3. Quality
- [x] `ui-check`, 3 looks x 390/820/1440 x Larger text, light: To-Do L, S, M, Up next L, M, S all PASS; Wide and Tall PASS at 820/1440 (they are laptop sizes; at 390 their jobs fail, not a supported layout). Dark (`dev.html?theme=dark`): L, S, M, Up next M PASS at 390/820/1440 in the looks run (list in the finish-round notes). Only remaining non-PASS lines: `harness: browser closed` (the shared sandbox killed Chromium mid-run; each rerun passed) and 1px "clipped 388>388" overlap warnings in Daylight.
- [~] No text overflow: `?long=1`, `?many=1`, `?empty=1` run earlier; not re-run this round at every size. 
- [~] `buttons.js` (L page, Precision, light, default state, 390): 13 measurements, 0 below target, no JS errors. Other looks, dark and states not run.
- [~] Speed: open reads 14,608 to about 730 rows; `load()` 40 to 115 ms phone-scaled (was 635); view code 6.4 KB gz (11.5 KB with shell); first paint via `peek.js` 1.8 KB gz once wired (not yet wired, so `node tools/release/build.js` still says 54.8 KB for To-Do, down from the 109.1 KB debt); no throttled-phone run of tap latency finished.
- [ ] Offline on a real phone, rules-check (the static checks flag nothing in To-Do files; the full run was not finished), design critic, security, compliance and privacy reviewers: not done.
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

## Finish round (2026-12-18)

- **Open reads**: `load()` reads open tasks plus tasks done in the last 90 days (`RULES.doneDays`), not every task ever (14,608 rows became about 730 on 5 years of sample data; 635 ms became 40 to 115 ms phone-scaled, `node tools/perf/hotpaths.js --only todo`). Older done tasks come on demand (`engine.loadOlder()`, "Search older tasks too" in search); the streak reads back a month at a time only while it runs past the window (`settleStreak`). Tasks sit in a Map by id and the `live()` list is cached. Needs a Firestore index `tasks: deleted ASC, completedOn ASC` (without it the engine falls back to reading everything; **Question 2**). "Done in total" counts only what is loaded.
- **Code**: the Today view (views, model, html, fit) is 6.4 KB gz; with the shell and register 11.5 KB static, `node /tmp`-style closure count; the engine, sheets, menus, acts, services, dev data and Up next views load on first use. First paint through `peek.js` is 1.8 KB gz once `lazy.js` wires it (**Question 1**).
- **Laptop pages**: on a laptop (over 700 px) Search, Board, Insights, Settings, Lists and filters, Templates, Import and export, Share, Recently deleted and Paste a list open as routed pages (`#todo-<name>`), as sheets on a phone.
- **Nightly copy** (T-31): once a day while the app is open, open tasks and the last 90 days are saved to `settings/todoBackup` (off switch in settings; restore in Import and export). **Pause sharing** (M8): one switch per shared list.
- **Dark**: `dev.html?theme=dark` uses the kit's dark tokens; see the run results below.

## Questions (for the lead and other builders)

1. **Peek wiring** (`features/integration/lazy.js`, not mine): add `peeks.todo = async (h, reg, c) => (await import('../todo/peek.js')).peek(h, reg, c)`. The peek calls `c.ensure('todo')` on a tap before the upgrade; pass `ensure` in the lazy context if it should work. Let the door pass `engine` through `h.engine('todo')` as now (already a lazy import).
2. **Firestore index** (`firestore.indexes.json`, not mine): `tasks` collection, `deleted ASC, completedOn ASC` (and the same for the collection group). Without it the engine reads every task, as before.
3. **Routes merge** (`core/router/routes.js`): `import { PAGE_ROUTES } from '../../features/todo/pages.js'` and add its entries (`todo-search`, `todo-board`, `todo-insights`, `todo-settings`, `todo-filters`, `todo-templates`, `todo-exchange`, `todo-share`, `todo-bin`, `todo-capture`; door `todo`), plus a test like the Chores one; pass `router` to `registerTodo` and the widget handle's `route(r)` is called by the shell as for Diet.
4. **Server**: `adapters.ai.parseRepeat` now reads `{rules: [{freq daily|weekly|monthly|yearly, interval, byDay, dayOfMonth, until}]}` and uses the first rule; `functions/ai/tasks.js` names the task `schedule.parseRepeat`. Is the callable `adapters.ai.parseRepeat` a thin route to it? Also: the server should honour a list's `sharePaused` flag (a paused list sends and receives nothing).
5. **Clock**: `features/integration/adapters/todo.js` already has its own `focusMinutes`; the engine now has `todo.focusMinutes(id, min)` too. One of them should call the other so there is one place.
6. **Insights**: the engine's O1 card counts the last 4 months (speed report decision); To-Do's "total done" now counts only what is loaded (90 days unless "older" was asked for).

## TODO-004 (progress ring, streak pill)
Built, not dropped: S draws a live progress ring (done today of all due today, `aria-label` "3 of 7 done today") next to the count; L shows a "N day streak" pill (from `engine.stats().streak`, `settleStreak` reads older months) once the streak is 2 days or more, as a row that `fit.js` shows only when it fits. Both are drawn in `design/widgets/todo.html`.
Settings explanations: each automation and outside service has an info button; one tap shows one short line, a second hides it.

## TODO-052 (hand order, Move to list) and TODO-073 (bulk Move to a list)
Built, not dropped. Rows in Today, Pending, All and the Tall groups have a 44 px drag handle (`.dhandle`, `drag.js`, pointer events: finger and mouse). The rows of one group move among themselves; `engine.reorder(ids)` saves `hand` (1, 2, 3 ...) on the tasks that changed, with one Undo ("Order saved"). In a list, hand-ordered tasks come first, then the rest in the usual order. The keyboard way: row menu › Move up / Move down (the handle button also opens the row menu). Row menu › "Move to list…" (`engine.toList`). Bulk Move has a "To a list" group (`td.bulk.list`) and a direct "Tomorrow" button (selection bar and select sheet). `drag-check.js` drags for real (touch at 390, mouse at 1440).
One time format everywhere: `showTime` / `timeShort` in `engines/todo/dates.js` follow `hour24` (handed to `registerTodo`).

## The laptop page (701 px and wider, design/laptop-pages-a.html, todo-*)
`laptop-hook.js` (first load) claims the `#todo` route on a wide screen; `laptop.js` + `todo-laptop.css` load then. Tabs have their own address (`#todo?tab=upcoming|week|someday|all|done|board`), so Back works. The page is drawn beside the sidebar; the routed pages (`#todo-search` …) open over it, also beside the sidebar. It reads the widget's view model and uses the widget's `td.*` / `un.*` actions, so both layouts change the same records; `data-lap` marks what only the page does. A new task sheet and "Details…" open as a 460 px side panel. Narrower than 701 px the widget is used again.
Differences from the mockup, on purpose: the panel also holds every other field of a task (nothing lost); the row menu also has "Today" when the task is not due today; the Board tab's More menu also has "Board by list"; "Spread over the week" moves overdue tasks (the engine's spread); quick add stays when nothing has been done yet today.
Checks: `node features/todo/lap-check.js` (GitHub), `door-check.js`, the door tap jobs.

## Gaps from the 2026-12-23 rating (built)
- **Gap 2, full repeat rules.** `engines/todo/repeat.js`: `yearly`; on a monthly rule `nth` (1-4, -1 = last) with `weekday` (0-6) or `workday: true` ("second Wednesday", "last Friday", "last weekday of the month"); `fromDone: true` counts the next date from the day it was ticked (`nextAfterDone`, used by `model.js` `completion`). Old rules read as before.
  Quick add reads "every last weekday of the month", "every 2nd Wednesday of the month", "every last Friday", "yearly", "every 10 years", "every 3 days after done", "every 6 weeks from when it is done" (`parse.js`; "every second Friday" keeps the live meaning, every other Friday). A rule with a day of the month and no date gets the first date on the rule (`firstOn`).
  The task sheet's Repeat row gains **More**: unit chips (Days, Weeks, Months, Years, Weekdays), "every N", which day of the month (Same date, Second Wednesday, Last Friday, First weekday, Last weekday: `onChoices`), and "Count from when it's done". Import reads RRULE `BYDAY=2WE`, `BYDAY=-1FR`, `BYSETPOS`, `FREQ=YEARLY`, Todoist `every!` and "every 3rd friday"; our CSV writes `monthly:1:nth=-1:work:done`.
  Server contract: `adapters.ai.parseRepeat` may answer `freq: 'yearly'` (now its own rule, no longer 12 months) and, on a monthly rule, `nth` or `setPos` with one `byDay` (or Mon-Fri for "weekday").
  Tests: `engines/todo/test/repeat-rules.test.js` (12), tap jobs in `todo-l.json` ("make a task repeat on the last weekday of the month", 3 taps; "add a task that repeats 10 days after it is done", typing only). The golden parser test skips the new repeat words (`golden.js` `NEW_REPEAT`), which the live parser never knew.
- **Gap 4, areas above lists.** A list may carry `area` ("Work", "Home"); saved area names live in `settings.areas` until a list has them. Engine: `areas()`, `addArea`, `setListArea`, `removeArea`, each with Undo. The filter menu has an Areas group (`td.filter|<size>|area:<name>`, every list in that area); the lists sheet has an Areas section (chips put a list in or out); the laptop page lists Areas above Lists. Tests: `engines/todo/test/areas.test.js`; tap job "show one area" (2 taps). Deeper step nesting (steps inside steps) is **not built**.
- **Gap 5, full-screen phone page with quieter rows: mockup only** (`/home/claude/work/review/gaps/todo/gap-phone-page-*-390.png`), waiting for the CEO's OK. The laptop page is unchanged.
- **Gap 4, steps inside steps (built 2026-12-23, second round).** A step may carry `parent` (another step's id), 3 levels at most; the array stays in reading order (`engines/todo/actions.js` `addStep(…, parent)`, `indentStep`, `outdentStep`, `stepDepth`). Ticking a step ticks the steps inside it; unticking one inside unticks the steps around it; deleting takes the inner steps. The task sheet has Indent and Outdent on each step (kit `indent`, `outdent` icons); the laptop panel shows the levels. Our CSV writes `[ ] > Kitchen`; Todoist `INDENT` 3 and 4 become steps inside steps. Tests: `engines/todo/test/steps.test.js`, `features/todo/steps-check.js` (browser, 390 and 1440), job "put a step inside the one above" (3 taps).
- **Gap 10, keep reminding until done (built).** A task field `nag` (15, 30 or 60 minutes): after the due time the reminder rings again at that gap until the task is ticked, at most 8 times, never in quiet hours (urgent tasks excepted), with the same Done and Snooze buttons ("Still to do"; the title stays hidden unless asked). It rides on the push records (`engines/todo/reminders.js` `plan`, kinds `nag1`…`nag8`), so it rings with the app closed only once push is deployed. Tests: `engines/todo/test/nag.test.js`; job "keep reminding every 30 min" (2 taps).
- **Gap 6, a month calendar view: mockup only** (`/home/claude/work/review/gaps/todo/gap6-month-mockup-{390,1440}.png`). Month joins Today / Upcoming / Week / Someday. On the phone, a dot per task under each day, and the picked day's tasks underneath. On the laptop, task names in the cells ("N more" past three), with tasks that have no date on the side to drag onto a day. Waiting for the CEO's OK.

## The phone page and the Month tab (CEO 2026-12-24, built)
- **The phone page (gap 5).** `laptop-hook.js` now opens the To-Do page at every width. Under 701 px it is full screen above the tab bar (`laptop.js` `place()` measures the bar; `.td-ph` in `todo-laptop.css`): the title, search, the filter, New task and "…", the tabs scrolling sideways, quiet rows (the handle shows on focus; press and hold opens the row menu), and the open task over the list with its own close. Every control of the old phone page (the widget at L) is on it: `features/todo/phone-parity.js` collects the action families of both (menus opened) and fails on any that is missing.
- **Month (gap 6).** A tab between This week and Someday (`#todo?tab=month`; `month.js`). Phone: a dot per open task under each day, the picked day's tasks below, then the tasks with no date. Laptop: the names in the cells (three, then "N more", which picks that day), the tasks with no date and the picked day at the side. Drag a name or a task with no date onto a day with the mouse: `engine.move`, one Undo on the toast; the keyboard and touch use the task's own When chips and Pick a date. Last month, next month and Today.
- An area filter now works on the page's tabs too (`eng()` passes the area's lists).
- Proof: `features/todo/phone-page-check.js` (the real door, 390 and 1440: the page above the tab bar, add, open and close a task, Month dots and names, pick a day, drag and Undo, next month and back), `features/todo/phone-parity.js`, tap jobs `tools/test/jobs/todo-page.json` (the real door; `tools/test/tapcount-all.js` maps it) and the door jobs `todo-door.json`, which run on the page on the phone now.
- On the phone the page sits before the shell in reading and Tab order, and the shell under it leaves the page (`display: none`), so nothing hidden can take focus (A6). The door checks (`door-check.js`, `lap-check.js`, `tools/test/doors-open.js`) expect the page on the phone now.

## Account sheet from the keyboard (A6)
On the phone, Enter on the Profile tab opens the Account sheet with focus on its first row, and Escape gives focus back to the tab (`features/nav-menu.js` `initialFocus`). Test: `tools/test/profile-keys.js` (Today, To-Do, Notes at 390).

## Gaps from the 2026-12-25 rating (built)
- **Phone tab row.** It scrolls with a fade only at an end that has more, has no divider bars on the phone, a flick rests on a tab's start, and the open tab stays in view after each draw. The page redraws the whole row, so `core/ui/scroll-edges.js` remembers where it was scrolled. The laptop row is unchanged.
- **One "New task" on the phone (P-1: nothing removed).** Where the tab has the add row (Today, Upcoming, Someday) or the all-done offer, the header button is not drawn. The add row gets a 44 px button, "New task with all details" (`td.new|P`), which opens the full sheet with the words typed so far. Week, Month, All, Done and Board keep the header button, and so does a task opened over the list. The laptop is unchanged.
- **Share in.** From the "Shared to Wrenna" picker (Notes sheet), `#todo?todoshare=1&title&text&url` opens the capture sheet, titled "Shared to To-Do". A title or link becomes one task with the link and the other words as notes, and a "With the link" chip. Lines without a link become one task each (`engines/todo/capture.js` `previewShared`). Nothing is saved until Add, and Add has Undo. The words are taken out of the address first, so a reload never asks again. On the laptop the capture screen is a page, so it opens after the door's first route.
- Tests: `engines/todo/test/share-in.test.js`, `core/ui/scroll-edges.test.js`, `features/todo/phone-tabs-check.js`, `features/notes/test/share-door.js`; jobs "the Board tab", "the Done tab", "a task with all details" in `todo-page.json`.
