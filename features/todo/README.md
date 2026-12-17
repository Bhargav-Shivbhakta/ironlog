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
