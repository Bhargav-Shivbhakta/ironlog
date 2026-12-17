# Health data model (iPhone app writes, web app may read)

Structures only. All paths are under `users/{uid}/profiles/{p}/` where `{p}` = `bhargav` or `anusha` (lower case, as Training uses). `{uid}` is the signed-in Firebase user. Written by `native/ios/bridge/health-bridge.js` from the iPhone app. Dates are the phone's local day, `YYYY-MM-DD`.

## What the iPhone app writes

| Path | Shape | Rule |
|---|---|---|
| `dailyLogs/{date}` (existing, Training's) | writes only **`weight`** (kg), **`sleep`** (hours, 0.1), **`steps`**, plus `date` and `day` when it creates the doc, and the marker **`healthSrc: {weight?, sleep?, steps?: 'healthkit'}`** | A field is written only if it is empty, or if `healthSrc.<field>` is already `'healthkit'` (our own earlier value, e.g. steps growing through the day). A value typed by hand is never touched. Writes use `updateMask`, so other fields (knee, energy, water, habits, notes...) are untouched |
| `healthDaily/{date}` (new) | `{date, src:'healthkit', steps?, sleepHours?, sleepStart?, sleepEnd? (ISO), weightKg?, weightUuid?, bodyFatPct?, restingHr?}` | Always ours; overwritten on change. Holds the values that have no field in `dailyLogs` (body fat, resting HR, sleep window) and the full Health value even when the typed one wins in `dailyLogs` |
| `healthWorkouts/hk_{HealthKit UUID}` (new) | `{id, uuid, date, type, start, end (ISO), durationMin, energyKcal?, distanceM?, source (app name), src:'healthkit'}` | Doc id contains the sample UUID: the same workout arriving twice is one doc. `type` examples: `running`, `traditionalStrengthTraining`, `cycling`, `other` |
| `healthMeta/sync` (new) | `{lastSyncAt (ISO), device:'ios-native', daysBack}` | For an "Updated 07:12" line |

De-duplication: workouts by UUID (doc id). Steps come from HealthKit statistics (HealthKit already merges overlapping sources). Weight, body fat and resting HR: the latest sample of the day wins (UUID kept in `weightUuid`). Sleep: samples from all sources are merged by time (overlap counted once); only asleep stages count (`asleep`, `core`, `deep`, `rem`); `inBed` and `awake` are ignored; blocks less than 2 h apart are one night; the night belongs to the day it ends on.

The app re-reads the last 14 days on each sync (5 minutes minimum between automatic syncs).

## Note for the web side (do not do from the native folder)

1. **Training check-in** (`dailyLogs`): the values already appear in the existing form because they sit in `weight`, `sleep`, `steps`. Nothing to change to make them show. Optional: show "from Apple Health" when `healthSrc.<field> === 'healthkit'`, and show "Updated" from `healthMeta/sync.lastSyncAt`.
2. **`setDaily()` in `gym/index.html` uses `set()` (full overwrite)** and the form builds the whole object, so Save drops `healthSrc` (and `healthDaily` is unaffected). After a Save the values count as typed. If you want health values to stay refreshable after Save, carry `healthSrc` through in that object, or switch to `set(..., {merge:true})` for the health fields.
3. **Workouts and body fat / resting HR** have no reader yet. `healthWorkouts` is deliberately separate from `cardioLogs` so the web app's whole-document writes to `cardioLogs/{date}` cannot clobber it. Later: Training shows "Workouts from Health" and offers to import one into `cardioLogs` (Confirm, one tap).
4. **Hub health strip (today-ten D-14)** can read `healthDaily/{today}` and `healthMeta/sync` directly; no Shortcut is needed for owners using the iPhone app.
5. **Rules.** Live rules: one rule, `users/{uid}/**` read and write for the owner: this works as is. `firestore.rules` in the repo (NOT DEPLOYED) makes `profiles/**` read-only. Before it is deployed, add health to it, for example a day-keyed kind `healthDaily` and a kind `healthWorkouts` (owner only, never shared, not visible to the partner or a trainer: it is health data), writable by the owner, and move the three `dailyLogs` fields into `checkins` per DATA-MODEL §3. Until then the iPhone app's writes will get 403 after that deploy.
6. **Privacy.** Never put weight, sleep or workout details in push or notification text (SECURITY: lock-screen text stays generic). Health data is never used for ads or sold (App Store 5.1.3, 5.1.2(vi)).
7. **Not shared with the partner by default.** These docs fall under the person's own `profiles/{p}`; the household sharing model applies when the new model lands.

## Widget data (not Firestore)

App Group `group.<bundle id>`, key `todaySummary.v1`: `{dateKey, steps?, sleepHours?, nextTitle?, nextTime?, updatedAt}`. Written by the app (web view hands over steps, sleep and the next Schedule item after each sync; Swift refreshes steps and sleep on a HealthKit background wake-up). Read by the widget. A summary from an earlier day is never shown as today's.
"Next item" = first block today in `schedule-profiles/{Name}/data/dayTemplates` (`json` string, `{Weekday:[{start,end,activity}]}`) or `events` (`json` string, entries with `date`, `time`, `title`) that starts after now.
