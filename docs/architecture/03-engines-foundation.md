# 3. Engines: Foundation and Time & planning

One block per engine: its job, a sketch of the public API (names can still change in the build), the events it
emits and listens to (contract on page [5](05-event-bus.md)), the data kinds it owns (names from
[DATA-MODEL.md §3.3](../DATA-MODEL.md)) and who uses it. "All" means every door.

## Layer 1: Foundation

### 1 Bus · `core/bus`
| | |
|---|---|
| Job | Deliver events in order, check them against the contract, stop loops. |
| API | `on(type, handler)`, `once(type, handler)`, `emit(type, payload)`, `off(token)` |
| Emits | `bus.loop` (a loop was stopped; development and telemetry only) |
| Listens | — |
| Owns | no data |
| Used by | every engine and feature |

### 2 Data · `data/store`
| | |
|---|---|
| Job | The only code that calls Firestore. Adds stamps, runs batches within the rule limits, keeps the local cache. Imports no other engine: session, permission check, history entry and denied-write handling are plugged in at start-up (page 2, 2.4a). |
| API | `get(ref)`, `query(kind, where, opts)`, `watch(kind, where, cb)`, `create(kind, data)`, `update(ref, fields)`, `softDelete(ref)`, `batch(ops)`, `increment(ref, field, n)`, `plug({session, permit, historyEntry, onDenied})`; `data/<kind>.js` wraps these per kind |
| Emits | `<kind>.changed` `{refs, source: local/remote}` for every kind |
| Listens | `session.changed` (open or close the cache), `share.changed` (close partner listeners) |
| Owns | no kind of its own; implements access for all kinds |
| Used by | engines only (features never call it) |

### 3 Sync · `data/sync`
| | |
|---|---|
| Job | Delta sync per kind, the pending-action list for multi-batch actions, retry, "resend or refusal?" (DATA-MODEL §3.5), online state, listener budget. |
| API | `status()`, `pending()`, `runAction({id, steps})`, `retry(id)`, `drop(id)`, `coverage(kind)` |
| Emits | `sync.status` `{online, pendingCount}`, `sync.failed` `{actionId, step, reason}`, `sync.caughtUp` `{kind}` |
| Listens | `session.changed`, `app.visible`, `app.hidden` (detach listeners after 60 s hidden) |
| Owns | device-only stores: pending list, sync marks (IndexedDB) |
| Used by | Sharing, every engine with multi-batch actions (Nutrition, Shopping, Tasks, Agenda). Data reaches it only through the `onDenied` plug |

### 4 Identity · `core/identity`
| | |
|---|---|
| Job | Sign-up, sign-in per door, sign-out everywhere, session and claims; create, invite, join, leave household (through callable functions). |
| API | `session()` → `{uid, claims}`, `signIn()`, `signUp()`, `signOut({everywhere})`, `me()`, `partner()`, `household()`, `invite()`, `join(code)`, `leave()` |
| Emits | `session.changed` `{uid or null}`, `household.changed` `{hid, partnerUid}`, `profile.changed` |
| Listens | — |
| Owns | `users/{uid}` (name, colour), reads `households/{hid}` and `members` (written by functions only) |
| Used by | All |

### 5 Sharing · `data/sharing`
| | |
|---|---|
| Job | Answer every permission question in one place; share levels; the Me/partner switch; the inbox. |
| API | `can(action, kind, ownerUid)`, `level(kind, ownerUid)`, `setLevel(kind, level)`, `stopAll()`, `viewing()` / `setViewing(uid)`, `inbox.list()`, `inbox.send(to, type, payload)`, `inbox.mark(id, status)` |
| Emits | `share.changed` `{owner, kind, level}`, `viewing.changed` `{uid}`, `inbox.received` `{id, type}` |
| Listens | `household.changed`, `session.changed` |
| Owns | `shares`, `inbox` |
| Used by | Data through the `permit` plug (before every partner read or write), every app with a Me/partner switch, Settings › Sharing |

### 6 Settings · `core/settings`
| | |
|---|---|
| Job | One API for synced settings and device-only preferences. |
| API | `get(area, key)`, `set(area, key, value)`, `watch(area, cb)`, `device.get/set(key)` |
| Emits | `settings.changed` `{area, keys}` |
| Listens | `session.changed` |
| Owns | `settings` (personal: `clock`, `appearance`, `hub`, `notifications`, `budget`, `sharing`, `device`, plus new `locale`, `onboarding`) |
| Used by | All |

### 7 History · `core/history`
| | |
|---|---|
| Job | Show who changed what; undo a partner's change; local undo of your own last action; restore soft-deleted records. |
| API | `list(filter)`, `undo(changeId)`, `undoLast()`, `restore(ref)`, `entryFor(op)` (plugged into Data as `historyEntry`, to build the entry in a partner batch) |
| Emits | `history.added` `{changeId, kind, docId, by}`, `history.undone` |
| Listens | `<kind>.changed` from `local` (to keep the short local undo stack) |
| Owns | `changes` |
| Used by | Data through the `historyEntry` plug, every app's record detail, Settings › History |

### 8 Backup · `core/backup`
| | |
|---|---|
| Job | Export everything the person owns; import with validation, counts, a safety copy and undo (K-9); ask the server for a full export or account deletion. |
| API | `exportLocal(kinds)`, `importFile(file)` → preview, `applyImport(preview)`, `requestFullExport()`, `requestDeletion()`, `cancelDeletion()` |
| Emits | `backup.exported`, `backup.imported` `{counts}`, `account.deletionRequested` |
| Listens | — |
| Owns | no kind; uses the `backup.kind` providers. Server jobs live in admin-only `jobs` (page 8) |
| Used by | Settings › Your data, Training backup (TRN-210), Budget and Diet import/export |

### 9 Locale · `core/locale`
| | |
|---|---|
| Job | Text in the person's language; units; currency; number, date and time formats; first day of the week. |
| API | `t(key, vars)`, `load(namespace)`, `fmt.number/date/time/relative/money()`, `unit.show(value, kind)`, `unit.parse(text, kind)`, `current()` |
| Emits | `locale.changed` `{language, units, currency, weekStart}` |
| Listens | `settings.changed` (area `locale`) |
| Owns | `settings/locale`; text catalogues in `locales/<lang>/<namespace>.json` |
| Used by | All (no screen holds text or formats a number itself) |

### 10 Entitlements · `core/entitlements`
| | |
|---|---|
| Job | Know the plan and its limits. The server is the judge; this engine only reads and explains. |
| API | `plan()`, `allows(feature)`, `limit(name)`, `usage(name)`, `openCheckout(plan)`, `openPortal()` |
| Emits | `entitlement.changed` `{plan, status}` |
| Listens | `session.changed`, `household.changed` |
| Owns | reads `account/entitlement` and `account/usage` (written by functions only; new kind, page 7) |
| Used by | AI, Media (photo limit), Settings › Plan, upgrade prompts |

### 11 Flags · `core/flags`
| | |
|---|---|
| Job | Switch features on per environment, per share of users or per account; kill switches; minimum version. |
| API | `on(name)`, `value(name)`, `refresh()` |
| Emits | `flags.changed`, `app.updateRequired` |
| Listens | `session.changed`, `app.visible` |
| Owns | reads the static `config/flags.json` from Hosting (no database read) |
| Used by | UI shell, AI, any feature being rolled out |

### 12 Telemetry · `core/telemetry`
| | |
|---|---|
| Job | Report errors and speed from real devices without personal data; count feature use only with consent. |
| API | `error(err, where)`, `mark(name)`, `count(name)`, `consent.get/set()` |
| Emits | — |
| Listens | `bus.loop`, `sync.failed`, window error events |
| Owns | no kind; sends to the `logClient` function (page 8) |
| Used by | All (wired once in the shell) |

## Layer 2: Time & planning

### 13 Time · `engines/time`
| | |
|---|---|
| Job | One source of "now" and "today"; date keys; time zones; day and week boundaries. |
| API | `now()`, `today()`, `dateKey(d)`, `addDays()`, `weekOf(d)`, `zone()`, `toZone()`, `onMinute(cb)`, `onDayChange(cb)` |
| Emits | `time.dayChanged` `{date}`, `time.zoneChanged` `{from, to}` |
| Listens | `locale.changed` |
| Owns | no data |
| Used by | every engine above it (replaces 13 copies of `addDays`) |

### 14 Repeat · `engines/repeat`
| | |
|---|---|
| Job | Repeat rules for anything: next occurrence, all occurrences in a range, a plain-words parser ("every Monday at 7") that works without AI. |
| API | `next(rule, after)`, `between(rule, from, to)`, `parse(text, locale)`, `describe(rule)`, `validate(rule)` |
| Emits | — |
| Listens | — |
| Owns | no data (the `repeat` field shape used by events, tasks, chores, bills, alarms) |
| Used by | Agenda, Reminders, Tasks, Chores, Money, Timers, Body (water plan), Goals |

### 15 Routines · `engines/routines`
| | |
|---|---|
| Job | The weekly day templates and blocks, week A/B variants, categories, and what is linked to each block. |
| API | `day(date)`, `blocks(date)`, `saveBlock()`, `removeBlock()`, `linkTo(blockId, ref)`, `categories()`, `starter(answers)` |
| Emits | `routine.changed` `{weekday}`, `block.ticked` `{date, blockId, done, source}` |
| Listens | `time.dayChanged` |
| Owns | `routines`, `blockDone`, `scheduleCategories` |
| Used by | Schedule, Today, Calendar, Diet (meal times), To-Do (slots), Skin, Chores |

### 16 Agenda · `engines/agenda`
| | |
|---|---|
| Job | One merged list of everything with a time for a day or week, with clashes; owns events and occasions. |
| API | `day(date, {who})`, `range(from, to, {who})`, `upNext()`, `saveEvent()`, `removeEvent()`, `occasions()`, `conflicts(range)` |
| Emits | `event.saved` `{ref}`, `event.removed`, `agenda.changed` `{dates}` |
| Listens | `<kind>.changed` for the kinds of its sources, `viewing.changed`, `time.dayChanged` |
| Owns | `events` (personal and shared), `occasions`, `occasionCategories` |
| Used by | Schedule, Calendar, Today ("Up next", agenda widget), Reminders, AI planning |

### 17 Reminders · `engines/reminders`
| | |
|---|---|
| Job | Keep the next reminder of every item up to date; push permission and subscription per door; quiet hours; in-app alerts when open. |
| API | `enable()`, `disable()`, `status()`, `setFor(ref, when)`, `clearFor(ref)`, `upcoming()`, `quietHours.get/set()` |
| Emits | `reminder.scheduled`, `reminder.fired` `{ref}` (app open), `push.statusChanged` |
| Listens | `<kind>.changed` of its sources, `time.zoneChanged`, `session.changed` |
| Owns | `reminders`, `pushSubscriptions`, `settings/notifications` |
| Used by | every app that reminds; Settings › Notifications. Sending is server side (page 8) |

### 18 Tick · `engines/tick`
| | |
|---|---|
| Job | One call to mark anything done or undone, and one feed of what was done. Replaces the old tick log. |
| API | `set(ref, done, meta)`, `isDone(ref)`, `recent({who, limit})`, `history(kind, range)` |
| Emits | `tick.changed` `{ref, done, by, source}` |
| Listens | `block.ticked` (page 5.6); otherwise providers write and Data's `<kind>.changed` keeps the feed fresh |
| Owns | no kind (completion lives in each record: `blockDone`, `choreLog`, task `doneAt`, `skinDone`, diary `status`, pledge `log`) |
| Used by | every widget with a tick, Automations, Goals, Recent ticks (WID-114), voice "tick …" |

### 19 Timers · `engines/timers`
| | |
|---|---|
| Job | Alarms, timers, stopwatch, focus sessions, world clock; ring on whatever door is open. |
| API | `alarms.list/save/toggle/remove()`, `timer.start/pause/stop()`, `stopwatch.*`, `focus.start/stop()`, `focus.minutes(date)`, `world.cities()` |
| Emits | `alarm.fired` `{id}`, `timer.done` `{id}`, `focus.ended` `{minutes, source}` |
| Listens | `time.zoneChanged` |
| Owns | `alarms`, `focusSessions`, `settings/clock` |
| Used by | Clock, Schedule (focus), Training (rest timer), Today, the shell (ringing) |

### 20 Weather · `engines/weather`
| | |
|---|---|
| Job | Forecast for the saved places, cached on the device for an hour; place search; "use my location". |
| API | `forecast(place)`, `places()`, `addPlace()`, `removePlace()`, `search(text)`, `locate()` |
| Emits | `weather.updated` |
| Listens | `settings.changed` (area `hub`) |
| Owns | no kind (places are in `settings/hub`) |
| Used by | Hub sidebar, Today widget (HUB-017…024) |

## Notes

- **Household people without a login are gone** (owner answer D-OWN-6), so Identity has no `people` API.
- **`private/aiKey` is retired** with Gemini: no engine owns a personal AI key.
- **Per-door sign-in.** Each home-screen icon has its own storage on the iPhone, so each signs in once.
  No hand-off code (owner answer OD-6, 2026-12-13): sign-in must be quick instead (remembered email, passkey,
  Apple or Google button).
