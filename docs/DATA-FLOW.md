# Data flow

## 1. Where the data lives

Everything is in Firestore under one login: `users/{uid}/…`. The only security rule is that a
signed-in user can read and write their own `users/{uid}` tree (see HUB_SETUP.md).
`{P}` below means a profile name as stored by that app: `Bhargav` or `Anusha` for most apps,
lowercase `bhargav` or `anusha` for Training's `profiles`.

| Store | Path | Used by |
|---|---|---|
| Hub, shared | `apps/hub/data/{widgets, order, hidden, categories, icons, photos, theme, theme-accents}` | Hub layout, tiles, widgets per person |
| Hub, per person | `hub-profiles/{P}/data/{appearance, icons, photos, water, weather, reminders, insightPrefs, linkState, overallLog, tickLog}` | Theme and wallpaper, water, reminders, Insights, the cross-app tick log |
| Training | `profiles/{p}` + `profiles/{p}/workoutLogs`, `cardioLogs`, `dailyLogs`, `meta/{workoutOverrides, exerciseRemovals, exerciseOrder, exerciseUnits, customExercises, warmups, dietTargetsOverride, startOverride}` | Training; also read by Diet, Pledge, Skin, Insights |
| Diet | `apps/nourish-diet-v2/data/state` (the whole Diet state as JSON) and `…/data/aiKey` | Diet, Diet and Cook together widgets, Training, Schedule, Pledge |
| Grocery | `apps/grocery-v4/data/{modernState, inventory}` | Grocery, Diet (pantry links), Skin (products), Grocery widget |
| Chores | `apps/chores/data/{chores, history}` | Chores, Schedule, Pledge, Chores widget |
| Schedule | `schedule-profiles/{P}/data/{events, dayTemplates, templateLog, choreLog}` | Schedule, Calendar, To-Do, Diet, Skin, Chores, Pledge, Hub |
| To-Do | `todo-profiles/{P}/data/{tasks, stickyNotes}`, shared: `todo-shared/tasks` | To-Do, Schedule, Pledge, To-Do and Notes widgets |
| Skin | `skin-profiles/{P}/data/{stepLog, programStart, blockLinks}` | Skin, Schedule, Pledge, Skin widget |
| Clock | `clock-profiles/{P}/data/{alarms, focusSessions, …}` | Clock, Schedule, Clock widget |
| Calendar | `apps/calendar/data/…` + `schedule-profiles/{P}/data/events` | Calendar, Calendar widget |
| Budget | `budget-profiles/{P}/data/{transactions, categories}`, shared: `budget-shared/{transactions, categories}` | Budget, Budget widget |
| Pledge | `apps/pledge-v3/data/state` | Pledge, Pledge widget |
| Checklists | `apps/checklist/data/state` | Checklists page (not linked from the Hub) |

## 2. How the apps use each other's data

The exact, complete picture is generated from the code in
[system-map/integration-matrix.md](system-map/integration-matrix.md): a read/write matrix, a diagram, and
every link with the functions that make it. The main links, in words:

| App | Uses | For |
|---|---|---|
| Hub | every app's data | Widgets (log meals, sets, chores, tasks, water, spending), Insights week score, voice commands, the tick log |
| Schedule | Chores, Diet, Skin, To-Do, Clock (read + write) | Blocks linked to chores, meals, skin steps, tasks and focus sessions; ticking a block ticks the linked item (`syncChoreToHousehold`, `saveDietState`, `saveSkinStepLog`, `saveTodoPersonalTasks`, `saveFocusSessions`) |
| Training | Diet (read + write), water (read) | The Diet tab and meal order (`loadLiveDietData`, `saveDietMealsOrder`), water timing |
| Diet | Training (read), Grocery (read + write), Schedule (read) | Energy balance and progression from workouts and weigh-ins; pantry and restock (`restockGroceryProduct`); meal blocks |
| Skin | Training (read), Grocery (read + write), Schedule (read) | Gym days in the routine (`loadGymLogs`), product refills sent to Grocery (`sendItemToGrocery`, `syncGroceryRefills`) |
| Chores | Schedule (read + write) | Completing a chore ticks its Schedule block (`syncCompletionToSchedule`) |
| Calendar | Schedule (read + write), To-Do and Chores (read) | Events and meetings live in Schedule's `events` (`saveNativeMeetingEvents`, `mirrorMeetingToPartner`) |
| To-Do | Schedule (read) | Linking a task to a Schedule block |
| Pledge | Training, Diet, Chores, To-Do, Skin, water, tick log (read) | Checking each promise against real activity |
| Every app | Hub theme (read) | Same theme, accent and wallpaper as the Hub (`assets/theme.js`) |

## 3. Reading and writing

- **Read cache:** `assets/fscache.js` keeps a local copy of large histories. Training and Diet read
  their full history once, then only the last 14 days (with a full re-check weekly). This cut a
  Diet open from about 2,800 document reads to about 46.
- **Firestore persistence** is enabled in apps where supported, so recent data works offline.
- **Whole-state documents:** Diet, Grocery, Pledge and Checklists save their state as one JSON document.
  A widget that edits that data (for example "Ate as planned" on the Diet widget) reads the latest copy,
  changes it with the same core code, and writes it back.
- **Shared maths:** the Hub widgets use `assets/diet-core.js` (and the other cores) so a number in
  a widget always matches the app.

## 4. Example: logging a meal from the Hub widget

```mermaid
sequenceDiagram
  participant U as You
  participant W as Diet widget (Hub)
  participant C as diet-core.js
  participant F as Firestore
  participant D as Diet app
  U->>W: Tap "Ate as planned"
  W->>F: Read apps/nourish-diet-v2/data/state
  W->>C: logMealWith(state, person, date, meal)
  C-->>W: diary entry + pantry use + nutrition
  W->>F: Write the state back
  D->>F: Next open: reads the same state
  Note over W,D: Same maths in both, so the numbers match
```

Big-pot recipes (for example khichdi) go through the same path: `diet-core.js` works out each
person's share of the pot, and the diary entry records the grams served.

## 5. Sign-in and profile

```mermaid
sequenceDiagram
  participant U as You
  participant H as Hub
  participant A as Firebase Auth
  participant P as App page
  U->>H: Open the Hub
  H->>A: Email + password sign-in (remembered)
  A-->>H: uid
  H->>H: Pick profile (Bhargav / Anusha), saved on this device
  U->>H: Open an app
  H->>P: Load in the frame with ?profile=
  P->>A: Same session, no second login
  P->>P: Reads and writes users/uid/...
```

## 6. How a change reaches the devices

```mermaid
flowchart LR
  EDIT[Edit + test<br/>tools/test harness] --> COMMIT[Commit with<br/>CACHE_NAME + ?v= bumped]
  COMMIT --> PUSH[Push to main]
  PUSH --> PAGES[GitHub Pages<br/>redeploys]
  PAGES --> SW[New sw.js installs,<br/>old caches deleted]
  SW --> DEV[Phone + laptop<br/>get the new files]
```

## 7. Firebase free-plan limits

Free plan per project: 1 GiB stored, 50,000 reads, 20,000 writes and 20,000 deletes per day, and 1 MiB
max per document. The whole-state documents (Diet, Grocery) must stay under 1 MiB, so keep
histories trimmed or split if they grow.
