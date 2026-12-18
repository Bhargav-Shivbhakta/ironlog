# 5. The event bus and the event contract

Engines tell each other what happened through one bus (`core/bus`). This page is the contract: names, payloads,
ordering and the rules that keep it free of loops. It is the "event list" asked for in PLAN 2.3.

## 5.1 Calls and events are different things

| | Call | Event |
|---|---|---|
| Meaning | "Do this." | "This happened." |
| Form | A function on an engine's `api.js`, or `command.run(name, args)` | `bus.emit('noun.pastVerb', payload)` |
| Who knows whom | The caller knows the engine | The emitter knows nobody |
| Answer | Returns a result or throws | No answer |
| Example | `tasks.complete(id)` | `task.done` |

There are no "request" events. If you need something done, call the engine (allowed by the dependency rules) or run
a command.

## 5.2 The envelope

Every event has the same outer shape; `data` is specific to the type.

| Field | Type | Meaning |
|---|---|---|
| `type` | string | `noun.pastVerb`, for example `workout.finished` |
| `id` | string | Unique id of this event |
| `at` | number | Device time in milliseconds |
| `by` | uid | Who did it (the signed-in person, or the partner for remote changes) |
| `owner` | uid or `null` | Whose data it concerns (`null` = household) |
| `ref` | `{kind, id, owner}` | The record it is about, if any |
| `source` | `local` / `remote` / `replay` | `local`: done on this device now. `remote`: arrived by sync from another device or person. `replay`: re-emitted after start-up from the cache |
| `actionId` | string | The user action it belongs to (ties together events and batches of one action) |
| `cause` | string[] | Ids of the events that led to this one (longest 8) |
| `data` | object | Small, type-specific. Never the whole record; listeners read the record through the owner's API |
| `v` | number | Version of this event type's `data` shape |

Rules for payloads: at most about 1 KB; ids and numbers, not copies of records; **no health or money values in events
that Telemetry can see** (Telemetry receives only type names and timings).

## 5.3 Delivery and ordering

| # | Rule |
|---|---|
| 1 | **In order.** Events are delivered first-in, first-out. An event emitted inside a handler waits until every handler of the current event has finished. |
| 2 | **After the write is safe.** `local` events are emitted after the write is accepted by the local store (it may still be waiting to reach the server). The screen never waits for the network. |
| 3 | **Handlers run in the order of the manifest** (lower layers first), not in the order they happened to be loaded. |
| 4 | **Asynchronous by default.** `emit` returns at once; handlers run in a microtask. A handler that fails is reported to Telemetry and does not stop the others. |
| 5 | **Lazy listeners.** The manifest says which engine listens to which type. If that engine is not loaded, the bus loads its small `providers/on-<type>.js` file on first use. Events with no loaded or declared listener cost nothing. |
| 6 | **One page, one bus.** Events do not travel between doors or devices. Another door learns of a change through sync, as a `<kind>.changed` with `source: remote`, and the owning engine turns that into its domain event with `source: remote`. |
| 7 | **Start-up.** No history is replayed, except `session.changed`, `household.changed`, `entitlement.changed`, `locale.changed` and `sync.status`, which every late listener receives once with the current value. |

## 5.4 No cycles (four guards)

| Guard | How |
|---|---|
| Design | Events are facts. A handler may write data and emit **new** facts, but never emits the type it is handling and never calls back into the emitter during delivery (A-10). |
| Manifest | Each engine declares `emits` and `listens`. `tools/check/a8-events.js` builds the graph "listening to X may lead to emitting Y" and fails on a cycle unless the edge is marked `guarded` with a reason. |
| Source | Automations, Goals and Insights act only on `source: local` (Automations) or are idempotent caches (Goals, Insights). A change arriving from another device never triggers a second automatic write. |
| Run time | The bus refuses an event whose `cause` chain already contains its own type and ref, or is longer than 8. It emits `bus.loop` and reports it. |

Automatic writes are also **idempotent by id**: a block ticked by a rule is the record `{date}_{blockId}` with
`source: 'auto:<rule>'`. If two devices both run the rule, the second write merges into the first (DATA-MODEL §3.6).

## 5.5 The catalogue

Foundation and system:

| Event | `data` | Emitted by | Main listeners |
|---|---|---|---|
| `session.changed` | `{uid}` | Identity | all |
| `household.changed` | `{hid, partnerUid}` | Identity | Sharing, Entitlements, UI |
| `profile.changed` | `{uid}` | Identity | UI |
| `share.changed` | `{owner, kind, level}` | Sharing | Data, UI, Widgets |
| `viewing.changed` | `{uid}` | Sharing | domain engines, Widgets |
| `inbox.received` | `{id, type}` | Sharing | Nutrition, Tasks, UI |
| `settings.changed` | `{area, keys}`, or Data's generic `{refs, source}` (settings is also a kind; both shapes are valid) | Settings, Data | Locale, Weather, UI |
| `locale.changed` | `{language, units, currency, weekStart}` | Locale | Time, UI |
| `entitlement.changed` | `{plan, status}` | Entitlements | AI, Media, UI |
| `flags.changed` | `{names}` | Flags | UI, AI |
| `app.updateRequired` | `{minVersion}` | Flags | UI |
| `sync.status` | `{online, pendingCount}` | Sync | UI |
| `sync.failed` | `{actionId, step, reason}` | Sync | UI, Telemetry |
| `sync.caughtUp` | `{kind}` | Sync | engines that wait for fresh data |
| `<kind>.changed` | `{refs[], source}` | Data | the owning engine, Search, Agenda |
| `history.added` / `history.undone` | `{changeId, kind, docId, by}` | History | UI |
| `backup.exported` / `backup.imported` | `{counts}` | Backup | UI |
| `account.deletionRequested` | `{}` | Backup | UI |
| `route.changed` | `{door, screen}` | UI | Telemetry, Widgets |
| `app.visible` / `app.hidden` | `{}` | UI | Sync, Flags, Timers |
| `layout.sizeChanged` | `{size}` | UI | Widgets |
| `layout.changed` | `{size}` | Widgets | — |
| `media.uploaded` / `media.removed` | `{path}` | Media | owning feature |
| `bus.loop` | `{type, chain}` | Bus | Telemetry |

Time and planning:

| Event | `data` | Emitted by | Main listeners |
|---|---|---|---|
| `time.dayChanged` | `{date}` | Time | Routines, Agenda, Body, Insights, Widgets |
| `time.zoneChanged` | `{from, to}` | Time | Reminders, Timers |
| `routine.changed` | `{weekday}` | Routines | Agenda |
| `block.ticked` | `{date, blockId, done, source}` | Routines | Tick |
| `event.saved` / `event.removed` | `{ref}` | Agenda | Reminders |
| `agenda.changed` | `{dates[]}` | Agenda | Widgets, Reminders |
| `tick.changed` | `{ref, done, by, source}` | Tick | Goals, Insights, Widgets |
| `reminder.scheduled` | `{ref, fireAt}` | Reminders | — |
| `reminder.fired` | `{ref}` | Reminders | UI |
| `push.statusChanged` | `{door, on}` | Reminders | UI |
| `alarm.fired` | `{id}` | Timers | UI |
| `timer.done` | `{id}` | Timers | UI |
| `focus.ended` | `{minutes, source}` | Timers | Automations |
| `weather.updated` | `{place}` | Weather | Widgets |

Domains:

| Event | `data` | Emitted by | Main listeners |
|---|---|---|---|
| `product.saved` | `{productId}` | Inventory | Search |
| `pantry.moved` | `{productId, delta, reason}` | Inventory | Widgets |
| `stock.low` | `{productId}` | Inventory | Shopping |
| `shop.lineAdded` / `shop.lineBought` | `{lineId, productId}` | Shopping | Skin, Widgets |
| `shop.weekCompleted` | `{week, actual}` | Shopping | Money, Automations |
| `meal.logged` / `meal.skipped` | `{diaryId, date, mealId}` | Nutrition | Goals, Automations |
| `recipe.saved` | `{recipeId}` | Nutrition | Search |
| `nutrition.goalsChanged` | `{}` | Nutrition | Widgets |
| `checkin.saved` | `{date}` | Body | Insights, Goals |
| `water.logged` | `{date, ml, totalMl}` | Body | Goals |
| `body.statsChanged` | `{}` | Body | Nutrition |
| `workout.saved` | `{date, dayKey}` | Training | Widgets |
| `workout.finished` | `{date, durationSec}` | Training | Automations, Goals, Skin |
| `cardio.saved` | `{id, date}` | Training | Goals |
| `training.planChanged` | `{}` | Training | Agenda |
| `skin.stepTicked` | `{date, stepId}` | Skin | Goals, Automations |
| `skin.productLow` | `{skinProductId}` | Skin | UI |
| `skin.reviewSaved` | `{kind, period}` | Skin | — |
| `task.added` / `task.done` / `task.reopened` | `{ref}` | Tasks | Goals, Automations |
| `task.handedOver` | `{ref, to}` | Tasks | UI |
| `note.saved` / `checklist.changed` | `{ref}` | Tasks | Widgets |
| `chore.done` / `chore.undone` | `{choreId, date}` | Chores | Goals, Automations |
| `chore.cantDo` | `{ref, reason}` | Chores | Automations, To-Do, Schedule |
| `chore.assigned` | `{choreId, to}` | Chores | Widgets, Automations |
| `chore.passed` / `chore.snoozed` | `{choreId}` | Chores | Widgets |
| `tx.added` | `{scope}` | Money | Automations |
| `bill.paid` / `bill.unpaid` | `{billId}` | Money | Automations |
| `budget.exceeded` | `{categoryId}` | Money | Insights |
| `pledge.dayMarked` / `pledge.completed` | `{pledgeId, date}` | Goals | Widgets |
| `pledge.failed` | `{pledgeId, date}` (the day the pledge was lost) | Pledge engine | Automations (forfeit job), Widgets |
| `pledge.claimed` | `{pledgeId, date?}` (the prize was taken) | Pledge engine | Budget release, Widgets |
| `pledge.restDay` | `{pledgeId, date}` (a rest day was used) | Pledge engine | Widgets |
| `streak.changed` | `{kind, days}` | Goals | Widgets |

Intelligence:

| Event | `data` | Emitted by | Main listeners |
|---|---|---|---|
| `insights.updated` | `{date}` | Insights | Widgets |
| `ai.proposed` | `{task, source}` | AI | Telemetry (counts only) |
| `ai.capped` | `{resetsAt}` | AI | UI |
| `ai.failed` | `{task, reason}` | AI | UI |
| `command.ran` | `{name, ok}` | Command | Telemetry |
| `voice.heard` | `{}` (text stays inside Command) | Command | UI |
| `automation.ran` | `{ruleId, ref}` | Automations | UI ("Recent activity") |
| `automation.proposed` | `{ruleId, proposalId}` | Automations | UI |
| `automation.undone` | `{runId}` | Automations | UI |
| `automation.modeChanged` | `{ruleId, mode}` | Automations | UI |
| `bill.due` | `{billId}` | Budget (time check) | Automations |
| `occasion.upcoming` | `{id, date}` | Calendar | Automations |
| `block.missed` | `{date, blockId}` | Schedule | Automations, Insights |
| `day.shapeChanged` | `{date, wake, sleep}` | Schedule | Water, Automations |
| `mealPlan.changed` | `{from, to}` | Diet | Grocery, Automations |
| `task.cantDo` | `{}` | To-Do | Automations |
| `budget.foodLimitChanged` | `{limit}` | Budget | Diet, Grocery |
| `invite.changed` | `{ref}` | Calendar | Calendar, Automations |
| `occasions.changed` | `{id}` (or the generic `{refs, source}`) | Calendar | Calendar, To-Do (Up next) |
| `focus.requested` | `{title?, label?, minutes?, blockId?, eventId?, taskId?, from?}` | Calendar, To-Do, Schedule | Clock |
| `notes.changed` | `{refs, source}` | Notes | Notes, Insights |
| `lists.reset` | `{ref, count?}` | Notes | Notes, Automations |
| `alarm.snoozed` | `{id, minutes}` | Clock | Automations |
| `focus.started` | `{source?}` | Clock | Automations, Schedule |
| `cook.step` | `{text, recipeId?}` | Grocery (Cook) | Clock (timer for the step) |
| `trip.changed` | `{}` | Calendar | Clock (alarms follow the trip) |
| `skin.planChanged` | `{}` | Skin | Schedule, Automations |
| `skin.nightSaved` | `{date}` | Skin | Insights, Automations |
| `day.offChanged` | `{date?}` | Schedule | Clock (skip alarms on an off day) |

`tx.added` deliberately carries no amount, and `voice.heard` no text (privacy, 5.2).

## 5.6 How today's links map to the contract (examples)

| Old link | New flow |
|---|---|
| INT-005/025: workout done ticks the Schedule block | Training emits `workout.finished` → Automations rule `gymDone` (if on) calls `tick.set({kind:'blockDone', …}, true, {source:'auto:gym'})` → Routines emits `block.ticked` → Tick emits `tick.changed` → Goals updates the streak |
| INT-029: eating a meal uses pantry stock | Not an event. `nutrition.log()` is one action with steps (own diary, partner's diary, pantry moves) run through `sync.runAction`, as DATA-MODEL §3.3 describes. Then `meal.logged` and `pantry.moved` are emitted |
| INT-048/049: chore done ticks and unticks the block | Chores emits `chore.done` / `chore.undone`; Schedule shows the block done by reading the chore log through the `tick.provider` slot. No second write (stored once, D-1) |
| INT-058: Pledge reads proof from other apps | Goals listens to the done events and asks Tick for history through the providers |
| INT-061: back and flush messages between frames | Gone: there are no frames. `router.back()` |

## 5.7 Changing the contract

| Change | Rule |
|---|---|
| New event or new field | Add to the engine's `events.js` and the manifest; update this page (O-1). |
| Changing or removing a field | Bump `v`; emit both shapes for one release; listeners move; then remove. |
| Server-side events | Functions do not use this bus. They react to a few Firestore paths and to queues (page 8). |

## 5.8 Not verified

- Ordering rule 3 (manifest order) and lazy listeners (rule 5) are designs; the first core build must prove them
  with unit tests before any engine depends on them.
