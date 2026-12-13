# Integration matrix

_Generated on 2026-12-13._

Which app reads (R) or writes (W) which data store. A store used by several apps is a link between them:
a change in one shows up in the others.

| App | hub | training | diet | grocery | chores | schedule | todo | skin | clock | calendar | budget | pledge | checklist | water | ticklog |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [Hub](hub.md) | RW | RW | RW | RW | RW | RW | RW | R | R | R | RW | RW | R | RW | RW |
| [Training](training.md) | R | RW | RW |  |  |  |  |  |  |  |  |  |  | R |  |
| [Diet](diet.md) | R | R | RW | RW |  | R |  |  |  |  |  |  |  |  |  |
| [To-Do](todo.md) | R |  |  |  |  | R | RW |  |  |  |  |  |  |  |  |
| [Clock](clock.md) | R |  |  |  |  |  |  |  | RW |  |  |  |  |  |  |
| [Schedule](schedule.md) | R |  | RW |  | RW | RW | RW | RW | RW |  |  |  |  |  |  |
| [Calendar](calendar.md) | R |  |  |  | R | RW | R |  |  | RW |  |  |  |  |  |
| [Pledge](pledge.md) |  | R | R |  | R |  | R | R |  |  |  | RW |  | R | R |
| [Skin](skin.md) | R | R |  | RW |  | R |  | RW |  |  |  |  |  |  |  |
| [Chores](chores.md) | R |  |  |  | RW | RW |  |  |  |  |  |  |  |  |  |
| [Grocery](grocery.md) | R |  |  | RW |  |  |  |  |  |  |  |  |  |  |  |
| [Budget](budget.md) | R |  |  |  |  |  |  |  |  |  | RW |  |  |  |  |
| [Checklists](checklist.md) | R |  |  |  |  |  |  |  |  |  |  |  | RW |  |  |

## Diagram: who uses whose data

Arrow from A to B = A reads (R) or writes (W) B's data. Reading the Hub's theme is left out (every app does it).

```mermaid
flowchart LR
  hub["Hub"]
  training["Training"]
  diet["Diet"]
  todo["To-Do"]
  clock["Clock"]
  schedule["Schedule"]
  calendar["Calendar"]
  pledge["Pledge"]
  skin["Skin"]
  chores["Chores"]
  grocery["Grocery"]
  budget["Budget"]
  checklist["Checklists"]
  calendar -->|R| chores
  calendar -->|RW| schedule
  calendar -->|R| todo
  chores -->|RW| schedule
  diet -->|RW| grocery
  diet -->|R| schedule
  diet -->|R| training
  hub -->|RW| budget
  hub -->|R| calendar
  hub -->|R| checklist
  hub -->|RW| chores
  hub -->|R| clock
  hub -->|RW| diet
  hub -->|RW| grocery
  hub -->|RW| pledge
  hub -->|RW| schedule
  hub -->|R| skin
  hub -->|RW| todo
  hub -->|RW| training
  pledge -->|R| chores
  pledge -->|R| diet
  pledge -->|R| hub
  pledge -->|R| skin
  pledge -->|R| todo
  pledge -->|R| training
  schedule -->|RW| chores
  schedule -->|RW| clock
  schedule -->|RW| diet
  schedule -->|RW| skin
  schedule -->|RW| todo
  skin -->|RW| grocery
  skin -->|R| schedule
  skin -->|R| training
  todo -->|R| schedule
  training -->|RW| diet
  training -->|R| hub
```

## Every link between apps, in detail

Each row is one app using another app's data. "Via" names the functions that do it (R = read, W = write).

| From app | Uses data of | Access | Via functions |
|---|---|---|---|
| Hub | Training | RW | `dietEnergy R`, `ensureInsightsLoaded R`, `linkGymDone R`, `ptLoad R`, `ptSave W`, `pushWaterToGym W`, `reconcileWater R`, `skinGym R`, `trKick R`, `trSave W` |
| Hub | Diet state | RW | `(top level) R`, `dietCommit R`, `dietCommit W`, `dietLoad R`, `ensureInsightsLoaded R`, `schedLoadLog R`, `voiceAiGetKey R` |
| Hub | Grocery | RW | `grKick R`, `run R`, `run W` |
| Hub | Chores | RW | `chUndo R`, `chUndo W`, `completeChoreFromWidget R`, `completeChoreFromWidget W`, `hubSoftRefresh R`, `linkRun R`, `loadDashboard R`, `snoozeChoreFromWidget R`, `snoozeChoreFromWidget W`, `undoChoreFromWidget R`, `undoChoreFromWidget W`, `voiceCompleteChore W` |
| Hub | Schedule | RW | `schedLoad R`, `schedToggle R`, `schedToggle W` |
| Hub | To-Do | RW | `complete_task W`, `linkAllTasks R`, `linkUnpayBill W`, `voiceAddTask W` |
| Hub | Skin | R | `(top level) R`, `ensureInsightsLoaded R` |
| Hub | Clock | R | `linkFocusMin R`, `startHubAlarmWatch R` |
| Hub | Calendar | R | `add R`, `hubSoftRefresh R`, `loadDashboard R`, `watch R` |
| Hub | Budget | RW | `add R`, `add W`, `linkBudget R`, `linkPayBill W`, `linkUnpayBill W`, `render R` |
| Hub | Pledge | RW | `ensureInsightsLoaded R`, `load R`, `mutate R`, `mutate W`, `plKick R`, `render R` |
| Hub | Checklists | R | `(top level) R`, `ntKick R`, `voiceClLoad R` |
| Hub | Water | RW | `ensureWater R`, `saveWater W` |
| Hub | Tick log | RW | `bdAdd R`, `bdAdd W`, `chUndo R`, `chUndo W`, `chip W`, `closeQuickAdd W`, `completeChoreFromWidget R`, `completeChoreFromWidget W`, `completeTask W`, `flip W`, `flush R`, `flush W` … |
| Training | Hub layout and settings (theme and look) | R | seen in the test trace |
| Training | Diet state | RW | `loadLiveDietData R`, `saveDietMealsOrder W` |
| Training | Water | R | `renderWaterTiming R` |
| Diet | Hub layout and settings (theme and look) | R | seen in the test trace |
| Diet | Training | R | `renderProgress R`, `renderProgression R` |
| Diet | Grocery | RW | `addProductsToGroceryList W`, `loadGroceryState R`, `restockGroceryProduct W`, `trackPantryConsumption W` |
| Diet | Schedule | R | `ensureScheduleTemplatesLoaded R` |
| To-Do | Hub layout and settings (theme and look) | R | seen in the test trace |
| To-Do | Schedule | R | `loadScheduleDayTemplatesForBlockPicker R` |
| Clock | Hub layout and settings (theme and look) | R | seen in the test trace |
| Schedule | Hub layout and settings (theme and look) | R | seen in the test trace |
| Schedule | Diet state | RW | `preloadDietSyncData R`, `saveDietState W` |
| Schedule | Chores | RW | `loadHouseholdChoreHistory R`, `loadHouseholdChores R`, `saveHouseholdChoreHistory W`, `saveHouseholdChores W`, `syncChoreToHousehold R`, `syncChoreToHousehold W` |
| Schedule | To-Do | RW | `loadTodoTasks R`, `saveTodoPersonalTasks W`, `saveTodoSharedTasks W` |
| Schedule | Skin | RW | `preloadSkinSyncData R`, `saveSkinStepLog W` |
| Schedule | Clock | RW | `loadFocusData R`, `saveFocusSessions W` |
| Calendar | Hub layout and settings (theme and look) | R | seen in the test trace |
| Calendar | Chores | R | seen in the test trace |
| Calendar | Schedule | RW | `loadNativeMeetingEvents R`, `loadScheduleEvents R`, `mirrorMeetingToPartner R`, `mirrorMeetingToPartner W`, `onclick W`, `saveNativeMeetingEvents W` |
| Calendar | To-Do | R | `loadTodoEvents R` |
| Pledge | Training | R | `gymData R`, `sourceDone R` |
| Pledge | Diet state | R | `sourceDone R` |
| Pledge | Chores | R | `loadChoices R`, `sourceDone R` |
| Pledge | To-Do | R | `sourceDone R` |
| Pledge | Skin | R | `sourceDone R` |
| Pledge | Water | R | `(top level) R`, `sourceDone R` |
| Pledge | Tick log | R | `(top level) R` |
| Skin | Hub layout and settings (theme and look) | R | seen in the test trace |
| Skin | Training | R | `loadGymLogs R` |
| Skin | Grocery | RW | `sendItemToGrocery R`, `sendItemToGrocery W`, `syncGroceryRefills R` |
| Skin | Schedule | R | `ensureSkinScheduleTemplatesLoaded R` |
| Chores | Hub layout and settings (theme and look) | R | seen in the test trace |
| Chores | Schedule | RW | `loadScheduleChores R`, `loadScheduleDayTemplates R`, `syncCompletionToSchedule R`, `syncCompletionToSchedule W`, `undoCompletion R`, `undoCompletion W` |
| Grocery | Hub layout and settings (theme and look) | R | seen in the test trace |
| Budget | Hub layout and settings (theme and look) | R | seen in the test trace |
| Checklists | Hub layout and settings (theme and look) | R | seen in the test trace |

## Store names

- **hub**: Hub layout and settings (apps/hub, hub-profiles)
- **training**: Training (profiles, workoutLogs, cardioLogs, dailyLogs, meta)
- **diet**: Diet state (apps/nourish-diet-v2)
- **grocery**: Grocery (apps/grocery-v4)
- **chores**: Chores (apps/chores)
- **schedule**: Schedule (schedule-profiles)
- **todo**: To-Do (todo-profiles, todo-shared)
- **skin**: Skin (skin-profiles)
- **clock**: Clock (clock-profiles)
- **calendar**: Calendar (apps/calendar)
- **budget**: Budget (budget-profiles, budget-shared)
- **pledge**: Pledge (apps/pledge-v3)
- **checklist**: Checklists (apps/checklist)
- **water**: Water (hub-profiles/…/water)
- **ticklog**: Tick log (hub-profiles/…/tickLog, overallLog)

## Each store and who uses it

- **Hub layout and settings (apps/hub, hub-profiles)**: Hub (RW), Training (R), Diet (R), To-Do (R), Clock (R), Schedule (R), Calendar (R), Skin (R), Chores (R), Grocery (R), Budget (R), Checklists (R)
- **Training (profiles, workoutLogs, cardioLogs, dailyLogs, meta)**: Hub (RW), Training (RW), Diet (R), Pledge (R), Skin (R)
- **Diet state (apps/nourish-diet-v2)**: Hub (RW), Training (RW), Diet (RW), Schedule (RW), Pledge (R)
- **Grocery (apps/grocery-v4)**: Hub (RW), Diet (RW), Skin (RW), Grocery (RW)
- **Chores (apps/chores)**: Hub (RW), Schedule (RW), Calendar (R), Pledge (R), Chores (RW)
- **Schedule (schedule-profiles)**: Hub (RW), Diet (R), To-Do (R), Schedule (RW), Calendar (RW), Skin (R), Chores (RW)
- **To-Do (todo-profiles, todo-shared)**: Hub (RW), To-Do (RW), Schedule (RW), Calendar (R), Pledge (R)
- **Skin (skin-profiles)**: Hub (R), Schedule (RW), Pledge (R), Skin (RW)
- **Clock (clock-profiles)**: Hub (R), Clock (RW), Schedule (RW)
- **Calendar (apps/calendar)**: Hub (R), Calendar (RW)
- **Budget (budget-profiles, budget-shared)**: Hub (RW), Budget (RW)
- **Pledge (apps/pledge-v3)**: Hub (RW), Pledge (RW)
- **Checklists (apps/checklist)**: Hub (R), Checklists (RW)
- **Water (hub-profiles/…/water)**: Hub (RW), Training (R), Pledge (R)
- **Tick log (hub-profiles/…/tickLog, overallLog)**: Hub (RW), Pledge (R)
