# 4. Engines: Domains, Intelligence and Presentation

Same format as page [3](03-engines-foundation.md). Kinds are from [DATA-MODEL.md §3.3](../DATA-MODEL.md).
`U` = the person's own space, `H` = the household space.

## Layer 3: Domains

### 21 Inventory · `engines/inventory`
| | |
|---|---|
| Job | The product catalogue and what is in stock. Stock changes only through moves, so several apps can change it at once. |
| API | `products()`, `product(id)`, `saveProduct()`, `onHand(id)`, `move(productId, delta, reason, source)`, `movesFor(source)`, `low()`, `expiring()`, `forecast(id)` |
| Emits | `pantry.moved` `{productId, delta, reason}`, `stock.low` `{productId}`, `product.saved` |
| Listens | — |
| Owns | `products`, `pantry`, `pantryMoves` (H) |
| Used by | Grocery, Diet (pantry), Skin (refills), Today (water forecast), Shopping, Nutrition, Body |

### 22 Shopping · `engines/shopping`
| | |
|---|---|
| Job | Shopping weeks and lines: plan, buy, carry over, substitute, prices and weekly budget; a trip puts stock in. |
| API | `week(n)`, `lines(week)`, `addLine()`, `markBought(lineId, qty, price)`, `completeWeek()`, `carryOver()`, `addFromLowStock()`, `history()` |
| Emits | `shop.lineAdded`, `shop.lineBought` `{lineId, productId}`, `shop.weekCompleted` `{week, actual}` |
| Listens | `stock.low` (offer to add) |
| Owns | `shopWeeks`, `shopLines`, H `settings/grocery` |
| Used by | Grocery, Diet (add to list, INT-027), Skin (INT-053), Today widget, Schedule (trip block) |

### 23 Nutrition · `engines/nutrition`
| | |
|---|---|
| Job | Foods, recipes, the meal plan, the diary, goals; energy and macro maths; big-pot split; Cook together. |
| API | `foods.search/save()`, `recipes.list/save()`, `meals(date, who)`, `log(plate)`, `skip(mealId)`, `totals(date, who)`, `goals(who)`, `energy(who)`, `potShare(recipe, who)`, `cookTogether(plan)`, `addToShoppingList(items)` (calls Shopping, INT-027), `lookupBarcode(code)`, `starter(answers)` |
| Emits | `meal.logged` `{diaryId, date, mealId, owner}`, `meal.skipped`, `recipe.saved`, `nutrition.goalsChanged` |
| Listens | `viewing.changed`, `inbox.received` (a "served to you" plate), `body.statsChanged` (energy maths) |
| Owns | `foods` (H), `recipes` (H shared and pot; U personal), `meals`, `diary`, `goals` (U) |
| Used by | Diet, Training (Diet tab), Today (Diet and Cook together widgets), Schedule (meal blocks), Goals, AI |

### 24 Body · `engines/body`
| | |
|---|---|
| Job | Daily check-ins, body stats, water and the water plan; trends. |
| API | `checkin(date)`, `saveCheckin()`, `stats()`, `saveStats()`, `water.day(date)`, `water.sip(ml)`, `water.undo(sipId)`, `water.plan()`, `trend(field, range)` |
| Emits | `checkin.saved` `{date}`, `water.logged` `{date, ml, totalMl}`, `body.statsChanged` |
| Listens | `time.dayChanged` (new water day from the plan) |
| Owns | `checkins`, `body`, `water`, `waterPlan` (U) |
| Used by | Training, Diet (energy), Today (water widget), Goals, Insights. Water is stored once (ends INT-002/003 reconciling) |

### 25 Training · `engines/training`
| | |
|---|---|
| Job | The plan for each day, logging sets and cardio, records, progression, streaks, programme templates. |
| API | `plan(date, who)`, `workout(date)`, `saveSet()`, `finishWorkout()`, `cardio.save()`, `records()`, `progression(exerciseId)`, `swapDay()`, `customExercise.save()`, `templates()`, `starter(answers)` |
| Emits | `workout.saved` `{date, dayKey}`, `workout.finished` `{date, durationSec}`, `cardio.saved`, `training.planChanged` |
| Listens | `viewing.changed` |
| Owns | `workouts`, `cardio`, `trainingPlan` (U) |
| Used by | Training, Today (logger widget), Skin (rest or workout day), Schedule (workout block), Goals, AI |

### 26 Skin · `engines/skin`
| | |
|---|---|
| Job | The routine for today (by programme week and day type), ticking steps, products and refills, check-ins, tracking, reviews. |
| API | `routine(date, who)`, `tickStep(stepId)`, `products()`, `useProduct()`, `checkin.save()`, `tracking(date)`, `review.save()`, `plan()`, `sendToGrocery(productId)` (calls Shopping, INT-053), `starter(answers)` |
| Emits | `skin.stepTicked` `{date, stepId}`, `skin.productLow` `{skinProductId}`, `skin.reviewSaved` |
| Listens | `workout.finished` (day type), `shop.lineBought` (refill bought) |
| Owns | `skinDone`, `skinProducts`, `skinCheckins`, `skinTracking`, `skinReviews`, `skinPlan` (U) |
| Used by | Skin, Today (skin widget), Schedule (skin blocks), Goals |

### 27 Tasks · `engines/tasks`
| | |
|---|---|
| Job | Personal and shared tasks, lists, repeats, subtasks, templates, hand-over; sticky notes; checklists. |
| API | `list(filter, who)`, `add()`, `edit()`, `complete(id)`, `reopen(id)`, `handOver(id, toUid)`, `lists()`, `templates()`, `notes.*`, `checklists.*`, `starter(answers)` |
| Emits | `task.added`, `task.done` `{ref, by}`, `task.reopened`, `task.handedOver`, `note.saved`, `checklist.changed` |
| Listens | `inbox.received` (hand-over) |
| Owns | `tasks`, `taskLists` (H and U), `taskTemplates`, `notes`, `lists` |
| Used by | To-Do, Today (To-Do and Notes widgets, quick add HUB-076), Schedule, Calendar, voice, the retired Checklists' features |

### 28 Chores · `engines/chores`
| | |
|---|---|
| Job | Household chores: when each is due, who is next, done, pass, snooze, undo, ratings. |
| API | `due(date)`, `all()`, `save()`, `done(id, by, meta)`, `pass(id, to)`, `snooze(id, until)`, `undo(logId)`, `log(range)` |
| Emits | `chore.done` `{choreId, by, date}`, `chore.undone`, `chore.passed`, `chore.snoozed` |
| Listens | — |
| Owns | `chores`, `choreLog` (H) |
| Used by | Chores, Today widget, Schedule (chore blocks), Calendar, Goals |

### 29 Money · `engines/money`
| | |
|---|---|
| Job | Personal and household budgets: transactions, categories, bills, recurring items, accounts, debts, investments, income, splits and settling up. |
| API | `summary(month, scope)`, `tx.add/edit/remove()`, `categories()`, `bills.due(range)`, `bills.pay(id)`, `bills.unpay(id)`, `recurring.*`, `accounts.*`, `debts.*`, `settleUp()`, `tax.*` |
| Emits | `tx.added` `{scope}` (no amount, page 5.5), `bill.paid` `{billId}`, `bill.unpaid`, `budget.exceeded` `{categoryId}` |
| Listens | `shop.weekCompleted` (offer a grocery transaction) |
| Owns | `transactions`, `budgetCategories`, `bills`, `recurring`, `debts`, `accounts`, `investments`, `incomeSources`, `taxReturns` (H and U), `settings/budget` |
| Used by | Budget, Today widget, Schedule and Today (bills, INT-057), Goals |

### 30 Goals · `engines/goals`
| | |
|---|---|
| Job | Pledges with proofs taken from other apps, prizes, and streak maths for every app. Done/undone proofs come through Tick; value and count proofs (a weight reached, water in ml, steps, protein, N tasks) come through the `goal.proof` slot (page 2, 2.5). |
| API | `pledges(who)`, `save()`, `markDay()`, `claim(id)`, `progress(id)`, `streak(kind, who)`, `proofFor(pledge, date)` |
| Emits | `pledge.dayMarked`, `pledge.completed`, `streak.changed` `{kind, days}` |
| Listens | `tick.changed`, `workout.finished`, `cardio.saved`, `checkin.saved`, `meal.logged`, `water.logged`, `chore.done`, `task.done`, `skin.stepTicked` (each only says "re-check the pledges that use this source"; the answer comes from the slot) |
| Owns | `pledges` (U) |
| Used by | Pledge, Today widget, Training and To-Do (streak pills), Insights |

## Layer 4: Intelligence

### 31 Insights · `engines/insights`
| | |
|---|---|
| Job | A daily score per app and overall, the radar, alerts, weekly summaries. Plain maths, no AI. |
| API | `day(date, who)`, `week(date)`, `alerts()`, `modules()`, `setModuleOn(name, on)` |
| Emits | `insights.updated` `{date}` |
| Listens | `tick.changed`, `time.dayChanged` (recompute lazily, at most once a minute) |
| Owns | `dailyScores` (a cache that can be recomputed) |
| Used by | Today (Insights page HUB-045…050), Insights widget |

### 32 AI · `engines/ai`
| | |
|---|---|
| Job | The client side of the one AI door: pick the task, try rules first, build the smallest context, call the server, check the answer, show it for review. Page [10](10-ai.md). |
| API | `run(task, input)` → `{proposal, source: rules/ai, notes}`, `available(task)`, `usage()`, `explainCap()` |
| Emits | `ai.proposed` `{task, source}`, `ai.capped` `{resetsAt}`, `ai.failed` |
| Listens | `entitlement.changed`, `flags.changed` |
| Owns | no kind (usage is in `account/usage`, written by the server) |
| Used by | Schedule, Diet, Training, onboarding, Command (free-form) |

### 33 Command · `engines/command`
| | |
|---|---|
| Job | A registry of named actions. Text, voice, quick-add and keyboard shortcuts all resolve to an action and run it. |
| API | `register(set)`, `run(name, args)`, `parse(text)` → action or choices, `listen()` (voice), `suggest(prefix)` |
| Emits | `command.ran` `{name, ok}`, `voice.heard` `{text}` |
| Listens | — |
| Owns | no kind (voice preferences in `settings/hub`) |
| Used by | Today (voice button, wake word HUB-070…074), quick add, Automations, laptop shortcuts |

### 34 Automations · `engines/automations`
| | |
|---|---|
| Job | Rules of the form "when an event happens, run an action" (today's Links, HUB-062…066). On the device they react at once to your own actions; time-based ones run on the server (page 8). |
| API | `rules()`, `setOn(ruleId, on)`, `setAllOn(on)`, `needsYou()`, `recent()`, `checkNow()` |
| Emits | `automation.ran` `{ruleId, ref}` |
| Listens | `workout.finished`, `focus.ended`, `tx.added`, `bill.paid`, `chore.done`, `meal.logged`, `skin.stepTicked`, `task.done`, `shop.weekCompleted` — **only events with `source: local`** |
| Owns | `automations` |
| Used by | Settings › Links, Schedule (automatic ticks), Today |

### 35 Search · `engines/search`
| | |
|---|---|
| Job | Search what is already on the device across kinds, including the partner's shared data. No server index. |
| API | `query(text, {kinds, who})`, `recent()` |
| Emits | — |
| Listens | `<kind>.changed` (keep the small in-memory index fresh) |
| Owns | no kind |
| Used by | laptop Hub search, Today, the command box |

## Layer 5: Presentation

### 36 UI · `core/ui`
| | |
|---|---|
| Job | The shell for every door: sign-in gate, router, navigation for the four sizes, sheets and dialogs, toasts, theme and accent, safe HTML, focus and announcements; the app catalogue (order, categories, hidden apps) and count badges on navigation items and, where the system allows, on the home-screen icon. |
| API | `router.go(name, params)`, `router.back()`, `sheet.open()`, `toast.ok/error()`, `confirm()`, `html\`…\``, `theme.set()`, `announce(text)`, `icon(name)`, `nav.apps()`, `nav.badge(door)` |
| Emits | `route.changed` `{door, screen}`, `app.visible`, `app.hidden`, `layout.sizeChanged` `{size}` |
| Listens | `session.changed`, `flags.changed`, `app.updateRequired`, `alarm.fired`, `sync.failed`, `inbox.received` |
| Owns | device preferences only (sidebar, right panel shown or hidden) |
| Used by | every feature |

### 37 Widgets · `core/widgets`
| | |
|---|---|
| Job | The widget frame, sizes S/M/L, the 4/8/12 grid, edit mode, layouts saved per screen size, lazy loading of widget code. |
| API | `register(type, loader)`, `mount(el, {type, size, settings})`, `board(el, size)`, `layout.get/save(size)`, `catalog()` |
| Emits | `layout.changed` `{size}` |
| Listens | `layout.sizeChanged`, `viewing.changed` |
| Owns | `layouts` |
| Used by | Today, the laptop board, every app's landing page (L-9) |

### 38 Media · `core/media`
| | |
|---|---|
| Job | Pick or take a photo, shrink it on the device, upload to Storage; barcode and label capture; wallpapers and banners; sounds. |
| API | `pickImage(opts)`, `upload(blob, where)`, `url(path)`, `remove(path)`, `scanBarcode()`, `captureLabel()`, `play(sound)` |
| Emits | `media.uploaded` `{path}`, `media.removed` |
| Listens | `entitlement.changed` (storage limit) |
| Owns | `photos`; files in Firebase Storage under `users/{uid}/…` and `households/{hid}/…` |
| Used by | Photos widget, Pledge (prize image), Skin (photos), Diet (label and barcode), appearance (wallpaper), Timers (sounds) |

## Which doors use which engines

Every door uses all of Foundation, plus Time, UI and Widgets. Beyond that:

| Door | Engines on its landing page | Loaded when a screen needs them |
|---|---|---|
| Today / Hub | Agenda, Tick, Body (water), Tasks, Weather | all others, per widget shown |
| Training | Training, Body | Nutrition, Goals, Timers, AI, Media |
| Diet | Nutrition, Body | Inventory, Shopping, Routines, AI, Media |
| To-Do | Tasks | Routines, Agenda, Repeat, Goals, Command |
| Schedule | Routines, Agenda, Tick | Tasks, Chores, Nutrition, Skin, Timers, Automations, AI, Reminders |
| Grocery | Shopping, Inventory | Nutrition, Skin, Money |
| Budget | Money | Repeat, Shopping, Backup |
| Skin | Skin | Inventory, Shopping, Routines, Training, Media |
| Chores | Chores | Routines, Agenda, Repeat |
| Pledge | Goals, Tick | Training, Nutrition, Body, Tasks, Chores, Skin, Media |
| (laptop) Calendar | Agenda | Routines, Tasks, Chores, Repeat |
| (laptop) Clock | Timers | Routines |
