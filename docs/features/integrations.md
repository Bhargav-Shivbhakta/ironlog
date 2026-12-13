# Cross-app integrations
Every cross-app link from docs/system-map/integration-matrix.md and the code. IDs are INT-nnn. Each row names the direction, the main function and the store. Rebuild must keep every row working (rule F-3).

## Hub reads and writes other apps

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| INT-001 | Hub widget logs the workout into Training | Hub to Training | - | ptLoad, ptSave, trSave | profiles/{P} | Training | Phone and laptop |
| INT-002 | Hub pushes water drinks into Training | Hub to Training | - | pushWaterToGym | profiles/{P}; water | Training | Phone and laptop |
| INT-003 | Hub reconciles water with Training | Hub to Training | - | reconcileWater | water; profiles/{P} | Training | Phone and laptop |
| INT-004 | Hub reads Diet energy for the Training widget | Hub to Diet | - | dietEnergy | diet state | Diet | Phone and laptop |
| INT-005 | Hub marks the Schedule workout block when a workout is done | Hub to Schedule | - | linkGymDone | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-006 | Hub widget logs and skips meals | Hub to Diet | - | dietCommit, dietLoad | apps/nourish-diet-v2/data/state | Diet | Phone and laptop |
| INT-007 | Hub widget adds and ticks grocery items | Hub to Grocery | - | grKick | apps/grocery-v4/data/modernState | Grocery | Phone and laptop |
| INT-008 | Hub completes, snoozes and undoes chores | Hub to Chores | - | completeChoreFromWidget, snooze, undo | apps/chores/data/* | Chores | Phone and laptop |
| INT-009 | Hub ticks Schedule blocks | Hub to Schedule | - | schedToggle | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-010 | Hub completes and adds tasks (also by voice) | Hub to To-Do | - | complete_task, voiceAddTask, linkAllTasks | todo-profiles/{P}, todo-shared | To-Do | Phone and laptop |
| INT-011 | Hub pays and unpays bills; budget quick add | Hub to Budget | - | linkPayBill, linkUnpayBill, linkBudget | budget-profiles/{P} | Budget | Phone and laptop |
| INT-012 | Hub reads and updates Pledge | Hub to Pledge | - | plKick, mutate | apps/pledge-v3/data/state | Pledge | Phone and laptop |
| INT-013 | Hub reads Skin routine and tracking | Hub to Skin | - | skin widget | skin-profiles/{P} | Skin | Phone and laptop |
| INT-014 | Hub reads Skin and sends products to Grocery | Hub to Grocery | - | sendItemToGrocery | apps/grocery-v4 | Grocery | Phone and laptop |
| INT-015 | Hub reads Clock alarms and focus minutes | Hub to Clock | - | startHubAlarmWatch, linkFocusMin | clock-profiles/{P} | Clock | Phone and laptop |
| INT-016 | Hub reads Calendar events and tithi | Hub to Calendar | - | calendar-widget.js | apps/calendar | Calendar | Phone and laptop |
| INT-017 | Hub reads and edits Checklists and notes | Hub to Checklists | - | ntKick, voiceClLoad, nw* | apps/checklist/data/state | Checklists | Phone and laptop |
| INT-018 | Hub water store shared with Pledge | Hub to Pledge | - | water | hub-profiles/{P}/data/water | Pledge | Phone and laptop |
| INT-019 | Hub tick log read by Pledge and Recent ticks | Hub to Pledge | - | ticklog.js | tickLog | Pledge | Phone and laptop |
| INT-020 | Hub voice assistant uses the AI key saved in Diet | Hub to Diet | - | voiceAiGetKey | diet state | Diet | Phone and laptop |

## Training links

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| INT-021 | Training loads live Diet data for its Diet tab | Training to Diet | - | loadLiveDietData | diet state | Diet | Phone and laptop |
| INT-022 | Training saves meal order in Diet | Training to Diet | - | saveDietMealsOrder | diet state | Diet | Phone and laptop |
| INT-023 | Training reads Water totals | Training to Hub water | - | water read | hub water | Hub water | Phone and laptop |
| INT-024 | Training progress feeds Diet progress and progression views | Training to Diet | - | renderProgress, renderProgression (read by Diet) | profiles/{P} | Diet | Phone and laptop |
| INT-025 | Training workout done ticks the Schedule workout block | Training to Schedule | - | linkGymDone | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-026 | Training workout counts toward Pledge | Training to Pledge | - | pledge proof | profiles/{P} | Pledge | Phone and laptop |

## Diet links

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| INT-027 | Diet adds products to the Grocery list | Diet to Grocery | - | addProductsToGroceryList | grocery state | Grocery | Phone and laptop |
| INT-028 | Diet restocks a pantry product | Diet to Grocery | - | restockGroceryProduct | grocery state | Grocery | Phone and laptop |
| INT-029 | Diet tracks pantry consumption when a meal is eaten | Diet to Grocery | - | trackPantryConsumption | grocery state | Grocery | Phone and laptop |
| INT-030 | Diet loads Grocery state for pantry checks | Diet to Grocery | - | loadGroceryState | grocery state | Grocery | Phone and laptop |
| INT-031 | Diet reads Schedule templates for meal times | Diet to Schedule | - | schedule templates | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-032 | Diet meals show under Schedule blocks | Diet to Schedule | - | saveDietState (Schedule write) | diet state | Schedule | Phone and laptop |
| INT-033 | Diet meal done counts toward Pledge | Diet to Pledge | - | pledge proof | diet state | Pledge | Phone and laptop |

## To-Do, Schedule, Calendar links

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| INT-034 | To-Do reads Schedule templates for time slots | To-Do to Schedule | - | schedule templates | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-035 | Schedule saves To-Do personal and shared tasks (linked blocks) | Schedule to To-Do | - | saveTodoPersonalTasks, saveTodoSharedTasks | todo stores | To-Do | Phone and laptop |
| INT-036 | To-Do tasks show under Schedule blocks and in Calendar | To-Do to Schedule, Calendar | - | task due dates | todo stores | Schedule, Calendar | Phone and laptop |
| INT-037 | Schedule writes Diet state when meal blocks are ticked | Schedule to Diet | - | saveDietState | diet state | Diet | Phone and laptop |
| INT-038 | Schedule syncs chore blocks to Chores | Schedule to Chores | - | syncChoreToHousehold | apps/chores/data/* | Chores | Phone and laptop |
| INT-039 | Schedule saves Skin step logs when skin blocks are ticked | Schedule to Skin | - | saveSkinStepLog | skin-profiles/{P} | Skin | Phone and laptop |
| INT-040 | Schedule saves Clock focus sessions | Schedule to Clock | - | saveFocusSessions | clock-profiles/{P} | Clock | Phone and laptop |
| INT-041 | Schedule auto workout block from Training plan | Schedule to Training | - | auto workout blocks | profiles/{P} | Training | Phone and laptop |
| INT-042 | Schedule auto grocery block | Schedule to Grocery | - | auto grocery blocks | grocery state | Grocery | Phone and laptop |
| INT-043 | Calendar mirrors a meeting to the partner's Schedule | Calendar to Schedule | - | mirrorMeetingToPartner | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-044 | Calendar saves native meeting events to Schedule | Calendar to Schedule | - | saveNativeMeetingEvents | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-045 | Calendar reads Chores | Calendar to Chores | - | chores read | apps/chores/data/* | Chores | Phone and laptop |
| INT-046 | Calendar reads To-Do | Calendar to To-Do | - | todo read | todo stores | To-Do | Phone and laptop |
| INT-047 | Clock focus sessions appear in Schedule | Clock to Schedule | - | focus sessions | clock-profiles/{P} | Schedule | Phone and laptop |

## Chores, Skin, Grocery, Budget, Pledge links

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| INT-048 | Chores completion ticks the Schedule block | Chores to Schedule | - | syncCompletionToSchedule | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-049 | Chores undo removes the Schedule tick | Chores to Schedule | - | undoCompletion | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-050 | Chores due show in Calendar | Chores to Calendar | - | chores read | apps/chores | Calendar | Phone and laptop |
| INT-051 | Skin reads Training days for rest or workout day routine | Skin to Training | - | training read | profiles/{P} | Training | Phone and laptop |
| INT-052 | Skin reads Schedule for routine times | Skin to Schedule | - | schedule read | schedule-profiles/{P} | Schedule | Phone and laptop |
| INT-053 | Skin sends a product to Grocery | Skin to Grocery | - | sendItemToGrocery | grocery state | Grocery | Phone and laptop |
| INT-054 | Skin syncs refills with Grocery | Skin to Grocery | - | syncGroceryRefills | grocery state | Grocery | Phone and laptop |
| INT-055 | Grocery feeds the Diet pantry | Grocery to Diet | - | pantry store | grocery state | Diet | Phone and laptop |
| INT-056 | Grocery feeds Skin product stock | Grocery to Skin | - | product store | grocery state | Skin | Phone and laptop |
| INT-057 | Budget bills appear in Hub Today and Schedule | Budget to Hub, Schedule | - | bills | budget stores | Hub, Schedule | Phone and laptop |
| INT-058 | Pledge reads proof from Training, Diet, Chores, To-Do, Skin, Water and the tick log | Pledge to Training, Diet, Chores, To-Do, Skin, Water, Tick log | - | pledge proof reads | apps/pledge-v3/data/state | Training, Diet, Chores, To-Do, Skin, Water, Tick log | Phone and laptop |

## Hub-wide mechanisms

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| INT-059 | All apps read Hub theme, glass colours and appearance | Hub to All apps | - | theme.js, hub appearance | hub-profiles/{P}/data/appearance | All apps | Phone and laptop |
| INT-060 | All apps read the active profile | Hub to All apps | - | hub-active-profile | localStorage | All apps | Phone and laptop |
| INT-061 | Back, handled-back and flush messages between Hub and app frame | Hub to All apps | - | hub-back, hub-back-handled, hub-flush | - | All apps | Phone and laptop |
| INT-062 | Links rules engine ticks Schedule blocks from other apps | Hub to Schedule, all source apps | - | linkRun, linkRule | schedule-profiles/{P} | Schedule, all source apps | Phone and laptop |
| INT-063 | Deep links into apps (for example ?list= into Checklists) | Hub to Checklists and others | - | URL params | - | Checklists and others | Phone and laptop |
| INT-064 | Widget header links open the app | Hub to All apps | - | openApp | - | All apps | Phone and laptop |
| INT-065 | Installed PWA service worker cache shared by all pages | Hub to All apps | - | sw.js | cache | All apps | Phone and laptop |
| INT-066 | Voice commands act on To-Do, Checklists and others | Hub to To-Do, Checklists | - | voice.js | stores | To-Do, Checklists | Phone and laptop |
