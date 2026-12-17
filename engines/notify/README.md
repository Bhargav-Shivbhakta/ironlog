# Notifications engine (`engines/notify/`)

The one place every app sends notifications through. Apps submit a **notice**; the engine decides if, when, how many and in what words, then hands one
message to one delivery channel. Plain JS modules, no build step, no browser or app imports. Rules: U-10 (wording), `functions/README.md` (push, quiet hours).

```js
const n = createNotify({ now, tz, state, isDone, onDone, focusAt, sleepAt, delivery: createDelivery([localChannel(plugin), pushChannel(write, {uid, tz})]), onChange });
await n.submit({ app: 'todo', kind: 'task', priority: 'due', title: 'Call the plumber', at, deadline, ref: { id }, link: '#todo' });
await n.tick();   // each minute, on open, at midnight. Also: n.plan() n.act(id, 'done'|'snooze'|'later', min) n.observe(app, kind) n.resolve(app, ref) n.pauseToday() n.settings.set(patch) n.catalog() n.inbox() n.counts()
```

## A notice
`{app, kind, priority: safety > due > nudge > tip, title, body, at, deadline, key, ref, link, actions, flex, exact, sensitive, lock, direct, kindLabel}`.
`key` is the dedupe key (default app + kind + item + day). `flex` = any time from `earliest` to `deadline`, the engine picks the person's learned time.
`exact` = an alarm or timer: rings alone, on time, through everything; only its switch stops it. `lock` = words the source says are safe for a lock screen.

## Rules (where)
| Rule | File | Notes |
|---|---|---|
| Order: done > expired > switched off > paused > quiet/focus/sleep > cap | `gate.js` | safety and `exact` skip most; due ignores the cap and waits out quiet time only if its deadline allows, else it rings |
| Bundle ("3 things this morning") | `bundle.js`, `tone.js` | due joins due (10 min window), nudge and tip join each other (30 min), safety and `exact` never join; look-ahead in `core.step` |
| Daily cap | `gate.js`, `config.js` | nudges + tips only, default 4 (2/4/6/8 in Settings), one tip a day; a snoozed notice that rings again does not count again |
| Learned best time | `learn.js` | last 30 times the person acted (done button or `observe`), busiest 30-minute bucket, median near it, needs 4, "Why?" line from `why()` |
| Skip if done | `core.js` | `isDone(notice)` asks the source app at fire time; `resolve(app, ref)` takes back a planned message |
| Quiet, focus, sleep | `windows.js` | quiet window (crosses midnight, in the person's zone), Clock focus state `{phase, paused, endAt}`, sleep `{bed, wake}` |
| Privacy | `privacy.js` | Training, Diet, Budget, Skin (and `sensitive` notices) always get "Home Hub" + plain words; other text is scanned (money, weight, food, allergen, health, skin) and falls back to plain words; bundles are always plain; `assertLockSafe` throws as a last check |
| Actions | `core.act` | done asks the source (`onDone`) and teaches the time; snooze 10/30/60 (3 times); later = learned time or 3 hours, never past the deadline; same function for the notification button and the in-app button |
| Delivery | `channels.js`, `engine.js` | `localChannel` (native HHReminders), `pushChannel` (writes `users/{uid}/reminders/{id}`, the record `functions/push/reminders.js` already reads), `memoryChannel`; the first available one gets the message. `plan()` hands the next 48 h to the channel ahead of time (the app may be closed) and takes it back when something changes; the next `tick()` catches the state up without ringing twice |
| Pause everything today | `engine.pauseToday` | safety and `exact` pass, due is held to the next day's first allowed window (after quiet hours, never dropped), nudges and tips are dropped; ends by itself at midnight (CEO decision) |

## Tests
`node --test engines/notify/test/*.test.js features/notify/test/*.test.js` (88 tests): bundling, caps, priority pass-through, dedupe, quiet/focus/sleep, learned timing,
privacy (16 sensitive and 6 clean sample lines, end to end), actions, delivery (push record checked against what `functions/push/reminders.js` reads), structure.
**30-day simulation**: `node engines/notify/sim/run.js [persona]` prints the counts per day for four made-up people (early bird, night owl, shift worker in Asia/Kolkata, busy parent with focus blocks and a pause day);
`test/simulation.test.js` asserts on every day: cap never passed, every safety and due delivered or already done, no nudge in quiet time, bundles worded plainly, no sensitive lock text, learned times within 30 min of the person's habit, nudges near the habit up from week 1 to week 4.
I broke the cap, the safety pass, the privacy rule, dedupe, the quiet window and the 4-sample rule on purpose: each made tests fail, then restored.

## Not done / not tested
- **Never run on a phone or a deployed project.** Push goes through the existing server code, unchanged and untested live; `localChannel` is only tested against a fake plugin.
- The notification **action buttons need native and service-worker work** (below). Until then the buttons exist in the message data only.
- The sim ticks every 5 minutes in fixed zones (no clock change inside the 30 days); DST is tested in test/quiet.test.js (London 2027-03-28 and 2027-10-31: quiet-hours end, learned times), not across a planned message. Nothing is persisted: `state` is plain JSON, the caller saves it in `onChange`.
- Learned time = habit only; no day-of-week pattern. A notice cannot be edited after it has gone out. No real wording review by the design critic yet (U-10 is checked by tests for length and digits only).
- Alarms must submit with `exact: true`, or quiet hours will hold a wake-up alarm.

## What each app must change (no app folder was edited)
Every app: stop calling its own push, local-notification or quiet-hours code; build a notice from its existing plan and `n.submit` it (same `key` updates the old one); give `isDone` and `onDone` hooks from its engine; call `n.resolve(app, ref)` when the item is finished in the app; add `kindLabel` so Settings can list it; drop its own quiet-hours and snooze settings in favour of the shared ones.
| App | Change |
|---|---|
| To-do (`engines/todo/reminders.js`) | `plan()` rows become notices: due and overdue = `due` (deadline = due + overdue lead), digest = `nudge` flex kind `digest`. No `lock` (task titles can hold money or health words). `isDone` = `done \|\| deleted`; snooze maps to `act`. Remove `quiet`, `snooze`, `showTitle` from its settings (Settings has Show names) |
| Chores (`engines/chores/remind.js`) | `planDay()` rows: before and after = `due`, evening line = `nudge`, day-before = `nudge`. `stillNeeded()` (inverted) is `isDone`. Keep `after.max` or drop it for the shared cap |
| Water (`engines/water/reminders.js`) | each planned drink = `nudge` at its time, deadline = 15-minute window; `due()` stays as `isDone` source; its snooze button calls `act(..., 'snooze')`. Drop `w.rem` browser notification path |
| Clock (`engines/clock/push.js`) | alarms, timers, focus end, bedtime nudge: `exact: true`, priority `due`, kind `alarm`/`timer`/`focus`/`bed` (bedtime = `nudge` flex). Provide `focusAt(ms)` (focus state) and `sleepAt()` (`{bed, wake}` from `engines/clock/sleep.js`). Stop/Snooze buttons map to `act` |
| Schedule (`engines/schedule/remind.js`) | `plan()` rows = `due` with `at` = start minus lead, `deadline` = start; replans reuse the same `key`. Its `QUIET` constant is replaced by the shared quiet hours |
| Diet | meal log nudge = `nudge` flex; medicine or allergen alerts = `safety`, `sensitive: true` |
| Budget | bills due, overdue = `due`, `sensitive: true`; the server's `dailyPlan` bill and occasion reminders must go through the engine or stop, else the person gets both |
| Training | workout nudge = `nudge` flex; streak and rest tips = `tip` |
| Grocery, Pledge, Calendar, Skin, Checklists, Insights | no reminder code yet: Skin routine = `nudge` flex `sensitive`; Pledge check-in = `nudge` flex; Calendar occasions = `due`; Checklists = `nudge`; Insights cards = `tip` (U-10 wording) |
| Shell (`doors/door.js`, `sw.js`) | boot the engine, `tick()` every minute, on visibility and at midnight; call `plan()` after sign-in; keep `state` in the device store; show `inbox()` as the in-app list; the service worker shows generic title/body from the message and sends action ids back to the page, which calls `act` |
| `functions/push` | pass `actions` and `urgent` through FCM and web push payloads; `settings/notify` quiet hours should mirror the engine's (the server check stays as a backstop); the `reminders` records written by `pushChannel` use `sourceKind: 'notify'` |
| `native/ios` (`RemindersPlugin.swift`) | accept `actions` and `category` in `schedule`, register `UNNotificationCategory` for `notice` (Done, Snooze, Later) and `bundle` (Snooze, Later), send the tapped action id to JS as an event; set time-sensitive interruption for `urgent` |
| `engines/automations` | its "Pause today" and the engine's `pauseToday` should be one switch (bus event) |
