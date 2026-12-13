# Feature map

Every app, what it does, and where its features show up in the Hub.
Redesign status: ✅ redesigned (v2 layer live) · ⏳ original look.

## Hub

| Area | Features |
|---|---|
| Today (laptop) | Greeting banner with next event, tasks left and planned time (animated banner sets), widget board: add, resize, rearrange (press and hold), undo/redo |
| Today (phone) | iPhone-style home screen: pages, folders (Planner, Health, Home, Insights, Tools), widgets in four sizes (xs, s, m, l), stacks, dock, app library, search, wallpaper with parallax |
| Planner / Health / Home | App tiles grouped by area; a new page added to `apps/` can be assigned to a group |
| Insights | Week score and per-app momentum (Schedule, Training, Diet, Chores, To-Do, Skin, Water, Pledge), weight goals |
| Settings | Theme mode and palettes, accent colour per person, wallpaper, laptop look (new / classic), banners, phone home screen (icon style, tint, wallpaper, dim, blur, names), widget options |
| Everywhere | Two profiles (Bhargav, Anusha), per-app colour on the navigation, voice input, the cross-app "Recent ticks" log, offline use |

## Apps

### Training: `gym/index.html` ✅ (lime)
- Tabs: Today, Train, Diet, Progress, History.
- Today: check-in (weight, steps, sleep, water, notes, habits), phase card, "Start guided workout".
- Train: the day's exercises with sets (weight, reps, effort), kg/lb per exercise, "Log this exercise",
  add set, rest timer, remove, drag to reorder, add a custom exercise, warm-up and cool-down lists,
  cardio logging with splits and Apple Watch details, steps breakdown, training rules, plate calculator,
  Simple/Detailed view.
- Guided session: walks through every exercise and set, with a rest timer.
- Diet tab: macros, calories, protein and water charts.
- Progress: tonnage, weight trend, adherence, cardio minutes and calories, training split, strength progression.
- History: past sessions.
- Laptop: plan list on the left, one open exercise in the middle, extras on the right.

### Diet: `apps/diet.html` ✅ (tomato, light cream)
- Today: hero ring (calories, protein, meals), Day/Week, the day's plan with "Ate as planned", Replace,
  star (one-tap pick), skip, edit amounts, contents, status and notes, Quick add vs Log meal,
  protein rescue suggestion, macros and micronutrients.
- Meals: daily meal plan per person, new meal slots, linked to Schedule blocks.
- Cook together: both people's recipes for a meal side by side, with exact amounts, tick ingredients
  while cooking, the total needed for both. **Big-pot recipes** (cooked once for several days, for
  example khichdi) show grams of cooked food to serve each person instead of ingredients.
- Recipes: recipe builder with live nutrition, cooking-yield calculator, saved recipes, customise and log.
  Each recipe can be "made fresh per plate" or "cooked once in a big pot" (cooked weight, days, split between you).
- Ingredients: food library, custom ingredients, search online by name or barcode (Open Food Facts),
  photo of a label and Ask AI (Gemini key).
- Pantry: stock by real purchase (shared cartons and bags), restock, linked to Grocery.
- Progress: energy balance, measurements, weight trend and projection, adherence.
- History: diary by day, edit and delete. Habits (from `diet-habits.js`). Goals & settings: targets,
  phase menu, export, import, restore.
- Universal "Log food or meal" tool: saved meals, search, recent, build a plate, quick add, replace a planned meal.

### To-Do: `apps/todo.html` ✅ (coral)
- Views: Today, Pending, Upcoming, Week, All, Done.
- Smart add ("call mom tomorrow 5pm urgent"), priorities, due dates, order map, link to Schedule blocks,
  shared tasks between both people.
- Notes panel: the advanced Notes (jot, colours, checklists), same as the Notes widget. Streak pill.

### Clock: `apps/clock.html` ✅ (blue)
- Tabs: Now, Alarms, Timers, Focus, World time, Stopwatch, History.
- Focus sessions with goals and history; alarms feed Schedule.

### Schedule: `apps/schedule.html` ⏳ (violet)
- Day templates per weekday, blocks with categories, tick blocks done, "This week", blocks linked to
  chores, meals, skin steps, tasks and alarms.

### Calendar: `apps/calendar.html` ⏳ (orange)
- Events, birthdays, anniversaries and reminders; uses Schedule events and categories.

### Pledge: `apps/pledge.html` ⏳ (magenta)
- Promises with streaks and prizes, checked against data from the other apps.

### Skin: `apps/skin.html` ⏳ (pink)
- Per-person programme (morning, shower, night steps), application wait timer, attach steps to Schedule,
  products linked to Grocery, local backup.

### Chores: `apps/chores.html` ⏳ (purple)
- Household chores for both people, due and overdue, move to later, plan my time, "can't do it right now",
  people, backup and reset, synced to Schedule.

### Grocery: `apps/grocery.html` ⏳ (amber)
- Overview, Weekly plan, Shop mode, Pantry, Budget, History, Product catalog; eight-week cycle; Costco and
  Trader Joe's trips; feeds Diet's pantry.

### Budget: `apps/budget.html` ⏳ (green)
- Today, Overview, Transactions, recurring Bills, Accounts & CDs, Investments, Income, Debt, Shared money,
  Forecast (30 and 90 days), Tax calculator, categories.

### Checklists: `apps/checklist.html` ⏳
- Standalone checklists. Not linked from the Hub; the Notes & lists widget replaced it.

## Widgets

| Widget | Laptop board | Phone home screen | Source app |
|---|---|---|---|
| To-Do | ✓ | ✓ (tasks) | To-Do |
| Schedule / Up next | | ✓ | Schedule, Calendar, Training, To-Do |
| Calendar & reminders | ✓ (agenda) | ✓ | Calendar |
| Training | ✓ (log every set) | ✓ | Training |
| Diet | ✓ | ✓ | Diet |
| Cook together | ✓ | ✓ (recipes) | Diet, including big-pot grams |
| Water | ✓ | ✓ | Hub |
| Skin program | ✓ | ✓ | Skin |
| Chores due today | ✓ | ✓ | Chores |
| Grocery list | ✓ | ✓ | Grocery |
| Budget | ✓ | ✓ | Budget |
| Pledge | ✓ | ✓ | Pledge |
| Clock | | ✓ | Clock |
| Insights | | ✓ | Hub |
| Notes & lists | ✓ | ✓ | To-Do notes |
| Recent ticks | ✓ (activity) | ✓ | Tick log |
| Quick links | ✓ | ✓ | Hub |
| Photo widget | ✓ | | Hub |
| Banner / Stack | | ✓ | Hub |

## Feature web: how the apps connect

For every link with the exact functions and data paths, see [system-map/integration-matrix.md](system-map/integration-matrix.md).
Every control of every app is listed in [system-map/](system-map/README.md).

```mermaid
flowchart TB
  subgraph Health
    GYM[Training]
    DIET[Diet]
    SKIN[Skin]
  end
  subgraph Planner
    SCHED[Schedule]
    TODO[To-Do]
    CAL[Calendar]
    PLEDGE[Pledge]
  end
  subgraph Home
    CHORES[Chores]
    GROC[Grocery]
    BUD[Budget]
  end
  CLOCK[Clock]

  GYM <-->|meals, targets, weight, workouts| DIET
  GROC -->|pantry stock, restock| DIET
  GROC -->|skin products| SKIN
  DIET -->|meal blocks| SCHED
  SKIN -->|routine blocks| SCHED
  CHORES -->|chore blocks| SCHED
  TODO <-->|linked blocks| SCHED
  SCHED <-->|focus sessions| CLOCK
  SCHED -->|events| CAL
  GYM & DIET & CHORES & SKIN & TODO & SCHED -->|proof| PLEDGE
```
