# Diet: feature list

App: `apps/diet.html` + `apps/diet-v2.js` / `diet-v2.css`; shared logic `assets/diet-core.js`, Hub plan `assets/bhargav-plan.js`. IDs `DIET-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/diet.md](../system-map/diet.md).

Notes:
- Two profiles inside one state doc (`apps/nourish-diet-v2/data/state`): foods, recipes, meals (daily plan slots), diary entries, pantry, goals, micro-goals, phase backups. A local copy lives in browser `nourish-state`.
- Phone: bottom bar (Today, Meals, Cook, Progress, More) from `diet-v2.js`; the More sheet holds Pantry, History, Goals & settings, Habits, profile switch and related apps. Laptop: top tab bar.
- **Gap in the repo:** the page loads `diet-habits.js` (a Habits tab) and `../assets/ink.js`, neither of which exists in the repo. Habits features cannot be read from code; see DIET-190 and the report.
- Outside services: Open Food Facts (food search / barcode), Google Gemini (label photo and "Ask AI", user's own key stored in `apps/nourish-diet-v2/data/aiKey` and browser `nourish-gemini-key`).

## Header, profile and navigation

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| DIET-001 | Switch between the two people's plans and data | Header | Bhargav, Anusha | `setProfile` | state `activeProfile` | Hub passes `?profile=` | Phone: "Profile" segment in the More sheet |
| DIET-002 | Go back to the Hub; when embedded, the Hub's back button closes open sheets first | Header | "← Home hub", `hub-back` message | link, `hub-back` / `hub-back-handled` | none | Hub | Phone and laptop |
| DIET-003 | Open Grocery, Skin or Training from the header | Header | Grocery ↗, Skin ↗ (passes profile), Gym ↗ | links | none | Grocery, Skin, Training | Phone: "Related apps" in More sheet |
| DIET-004 | Seven tabs: Today, Meals, Cook together, Pantry, Progress, History, Goals & settings (plus Habits, Recipes, Ingredients as sub-pages) | Nav | tab buttons | `go` | none | none | Phone: bottom bar of 4 plus More; sub-tabs scroll to the active one |
| DIET-005 | Sub-navigation between Cook together, Daily plan, Recipes, Ingredients | Cook / Meals / Recipes / Ingredients | 4 pill buttons | `go('cook'/'mealplan'/'recipes'/'foods')` | none | none | Phone and laptop |
| DIET-006 | Page title, eyebrow and today's date in the header | Header | none | `go`, `updateHeaderDate` | none | none | Phone and laptop |
| DIET-007 | Theme follows the Hub; flush pending saves when the page is hidden | Whole app | none | `assets/theme.js`, `hub-flush` message, `flushCloud` | state | Hub | Phone and laptop |
| DIET-008 | Toast and notice messages for every action | Whole app | toast | `toast` | none | none | Phone and laptop |

## Today: command, plan and day view

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-010 | Greeting and day summary ("Good morning", meals planned/eaten, kcal remaining) | Today | command header | `renderDietCommand`, `greetingWord` | state diary | none | Phone and laptop |
| DIET-011 | Calorie ring plus headline: kcal remaining or over, protein progress, meals eaten | Today | ring, headline tiles | `renderDashboard` | state | Hub Diet widget uses same math | Phone and laptop |
| DIET-012 | Day vs Week view switch | Today | Day / Week toggle | `setDashMode` | none | none | Phone and laptop |
| DIET-013 | Pick any date to view or log | Today | date input | `selectDate` | state `selectedDate` | none | Phone and laptop |
| DIET-014 | Plan for the day appears automatically as one-tap "planned" rows the first time a day is opened (once per profile and date) | Today | none | `seedPlanForDate` | state `planSeeded` | Schedule meal blocks | Phone and laptop |
| DIET-015 | Quick add mode vs Log meal (full) mode for the plan list | Today | Quick add, Log meal | `setPlanMode` | none | none | Phone and laptop |
| DIET-016 | "Ate as planned": one tap marks a planned meal eaten (opens the option picker when the meal has choices) | Today, meal row | ✓ Ate as planned | `quickLogMeal`, `updateDiary`, `openBundle` | diary, pantry stock | Grocery stock use | Phone and laptop |
| DIET-017 | Replace a planned meal with something else (opens the log tool in replacement mode) | Today, meal row | Replace | `openUniversalLog({type:'replacement'})`, `applyReplacementIfNeeded` | diary | none | Phone and laptop |
| DIET-018 | Star / unstar a meal to choose what shows as one-tap | Today, meal row | ★ / ☆ | `toggleQuickMeal` | diary `quick` | none | Phone and laptop |
| DIET-019 | Remove an entry | Today, meal row | × | `removeDiary` | diary, pantry stock restored if eaten | Grocery | Phone and laptop |
| DIET-020 | Meal name opens its slot in the Meals tab | Today, meal row | Name ↗ | `goToMeal` | none | none | Phone and laptop |
| DIET-021 | See what is in the meal (Contents list with kcal per recipe) | Today, meal row | Contents (n) | `renderDashboard` | meals, recipes | none | Phone and laptop |
| DIET-022 | Edit status (Planned / Eaten / Skipped) and add a note (hunger, energy, digestion) | Today, meal row | Edit, status buttons, note field | `updateDiary` | diary | none | Phone and laptop |
| DIET-023 | Edit amounts actually eaten: change quantities, remove items, add a food, see totals | Today, meal row | ✎ Edit amounts, "+ Add", Save amounts, Cancel | `openEditAmounts`, `renderAmtRows`, `amtAdd`, `amtRemove`, `amtSet`, `saveAmounts` | diary, pantry | Grocery stock | Phone and laptop |
| DIET-024 | Add an extra planned meal from the plan to today | Today | meal dropdown, "+ Add to today" | `fillExtraMealSelect`, `addExtraPlannedMeal` | diary | none | Phone and laptop |
| DIET-025 | Open the universal Log tool for any food | Today | "+ Add meal" | `openUniversalLog` | diary | none | Phone and laptop |
| DIET-026 | Quick-log the whole standard plan as eaten (confirms how many meals) | Today | "Quick-log unchanged full day" | `logFullDay` | diary, pantry | Grocery | Phone and laptop |
| DIET-027 | Macros card: calories, protein, carbs, sugar, fat, saturated fat as bars; micronutrients sodium, calcium, iron, potassium, vitamin D | Today | "Today's macros" with Hide/Show | `renderDashboard`, `renderNutrition`, `toggleMacrosCard` | diary, micro-goals; browser `diet-macros-collapsed` | none | Collapse state remembered |
| DIET-028 | Protein rescue: when protein is short, suggests scoops or the next protein-rich meal | Today | suggestion strip | `renderProteinRescue` | diary, goals | none | Phone and laptop |
| DIET-029 | Original "eaten" list (full mode) with edit | Today | mealListOG | `renderMealListOG` | diary | none | Phone and laptop |
| DIET-030 | Daily tip text (remaining kcal and protein) | Today | tip line | `renderDashboard` | none | none | Phone and laptop |

## Week

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-040 | Week grid with each day's meals count and progress; select a day | Today (Week) / "This week" | week days | `renderCalendar` | diary | none | Phone and laptop |
| DIET-041 | Previous week, Next week, back to Today | This week | ← Previous, Today, Next → | `moveWeek`, `selectToday` | state `weekAnchor` | none | Phone and laptop |
| DIET-042 | Open the selected day in Today | This week | Open selected day | `openSelectedDay` | none | none | Phone and laptop |
| DIET-043 | Copy previous day's meals (skips ones already present) | This week | Copy previous day | `copyPreviousDay` | diary | none | Phone and laptop |
| DIET-044 | Log the standard plan on the selected date | This week | Log standard plan | `logPlanForSelectedDay` | diary | none | Phone and laptop |

## Meals (daily meal plan)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-050 | See the day's meal slots per person with recipes, time, rule and nutrition | Meals | meal cards | `renderMealPlan`, `mealNutrition` | meals, recipes | Schedule blocks | Phone and laptop |
| DIET-051 | Create a new meal slot (slot name, meal name, time, icon, rule/reminder) | Meals | "+ New meal", form, Create meal, Cancel, × | `openNewMealModal`, `saveNewMeal`, `closeNewMealModal` | meals | Schedule | Phone and laptop |
| DIET-052 | Link a meal to Schedule blocks (picker of the person's day templates) | Meals, meal modal | schedule block checkboxes | `renderMealSchedulePicker`, `readMealScheduleSelection`, `ensureScheduleTemplatesLoaded` | meals `scheduleBlocks`; reads `schedule-profiles` | Schedule | Phone and laptop |
| DIET-053 | Edit or delete a meal slot | Meals | Edit, Delete | `editMealSlot`, `deleteMealSlot` | meals | Schedule | Phone and laptop |
| DIET-054 | Add or remove a recipe in a meal | Meals | recipe select, add, remove | `addRecipeToMeal`, `removeRecipeFromMeal` | meals | none | Phone and laptop |
| DIET-055 | "Review & log meal": choose which recipes you actually had, change every ingredient, amount and unit (with +/− steppers, add, remove), optionally update the master recipe | Meals, bundle dialog | Review & log meal, checkboxes, +/−, "Add meal to today", Cancel | `openBundle`, `renderBundle`, `bundleToggle`, `bundleChange`, `bundleStep`, `bundleRemove`, `bundleAdd`, `confirmBundle` | diary, recipes | none | Phone and laptop |
| DIET-056 | Meals with choices (options) ask which option was eaten | Meals / Today | option picker | `mealHasChoice`, `defaultRecipesForMeal` | meals | none | Phone and laptop |
| DIET-057 | Open Grocery from here | Meals | "Manage in Grocery" | link | none | Grocery | Phone and laptop |

## Cook together

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-060 | Pick the meal slot to cook (default by time of day) | Cook together | slot tabs | `cookSlots`, `cookDefaultSlot`, `cookPick`, `renderCook` | meals | none | Phone and laptop |
| DIET-061 | Both people's recipes side by side with exact per-person amounts | Cook together | two columns | `cookRecipeHtml`, `cookQty` | meals, recipes | Hub Cook together widget | Phone and laptop |
| DIET-062 | Tick ingredients while cooking | Cook together | ingredient rows | `cookTick` | session only | none | Phone and laptop |
| DIET-063 | Total ingredients needed for both people | Cook together | "Cooking for both, you need in total" | `renderCook` | recipes | none | Phone and laptop |
| DIET-064 | Remove a recipe from a meal, or add one to a meal from here | Cook together | ×, recipe select, "+ Add" | `cookRemove`, `cookAdd` | meals | none | Phone and laptop |
| DIET-065 | Create a meal for a slot when a person has none | Cook together | "Create {slot} for {name}" | `cookMake` | meals | none | Phone and laptop |
| DIET-066 | Meal rule or reminder shown in each column; to-serve calories and protein | Cook together | summary line | `renderCook` | meals | none | Phone and laptop |
| DIET-067 | Big-pot recipes: the card shows grams of cooked food to serve each person, the pot weight and days, and what went in; asks for cooked weight if missing | Cook together | "From the pot" card, "Add cooked weight" | `dvPot.potCard`, `plateG`, `share` (diet-v2.js) | recipe `batch` | Hub Cook together widget | Phone and laptop |
| DIET-068 | "Big pot" note listing pots in this meal with cooked weight and days | Cook together | note | `potBoth` | recipe `batch` | none | Phone and laptop |

## Recipes

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-080 | List of saved recipes with nutrition; view/edit, log, delete | Recipes | "+ New recipe", View/Edit, Log, Delete | `renderRecipes`, `editRecipe`, `deleteRecipe`, `askLog` | recipes | none | Phone and laptop |
| DIET-081 | Recipe builder: name, servings, add ingredient (food, amount, unit), live nutrition, method notes | Recipes | Recipe name, Servings, Ingredient, Amount, Unit, Add, Preparation notes | `renderBuilder`, `addIngredient`, `changeItem`, `removeItem`, `changeBuilderFood`, `stepBuilder`, `recipeNutrients` | recipes | none | Phone and laptop |
| DIET-082 | Save recipe, or save and add to today, clear the form, collapse the form | Recipes | Save recipe, Save & add to today, Clear, Done — collapse form | `saveRecipe`, `saveAndLog`, `clearRecipe`, `closeRecipeForm`, `openRecipeForm`, `scrollToRecipeForm` | recipes, diary | none | Phone and laptop |
| DIET-083 | Customize and log a recipe: change servings, name, ingredients; optionally update the master | Recipes, "Customize this meal" | Servings, ingredient add/step/remove, "Update master recipe", Add customized meal, Cancel | `askLog`, `renderLogEditor`, `logChange`, `logStep`, `logChangeFood`, `addLogItem`, `removeLogItem`, `confirmLog` | diary, recipes | Grocery stock | Phone and laptop |
| DIET-084 | Recipe type: "Made fresh for each plate" or "Cooked once in a big pot" with cooked weight, days it lasts, meals per day, and a slider for how the pot is shared (default from calorie targets) with Reset | Recipes, builder | radio options, Cooked weight, Lasts (days), Meals per day, share slider, Reset | `potUI`, `sync` (diet-v2.js) | recipe `batch` | Hub Cook together widget | Phone and laptop |
| DIET-085 | Pot recipes tagged in the list; each plate's grams previewed | Recipes | tag, preview line | `recipeTags`, `dvPrev` | recipe `batch` | none | Phone and laptop |
| DIET-086 | Cooking-yield calculator: raw weight, cooked yield, portion size gives number of portions; save yield to a recipe | Recipes | Recipe, Dry/raw weight, Cooked yield, Desired portion, Number of portions, Save yield to recipe | `populateYieldRecipes`, `loadYield`, `calculateYield`, `saveYield` | recipes | none | Phone and laptop |
| DIET-087 | Recipes are per person (shared recipes visible to both) | Recipes | none | `dvMine` | recipes | none | Phone and laptop |

## Ingredients (food library)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-100 | Browse and search the ingredient library; values per basis amount | Ingredients | Search ingredients… | `renderFoods` | foods | none | Phone and laptop |
| DIET-101 | Add a custom ingredient manually: name, basis amount and unit, calories, protein, carbs, fat, fibre, saturated fat, sugar, sodium, calcium, iron, potassium, vitamin D, grams per piece, density | Ingredients, dialog | "+ Custom ingredient", fields, Cancel | `openFoodModal`, `saveFood`, `closeFoodModal` | foods | none | Phone and laptop |
| DIET-102 | Edit or delete an existing ingredient | Ingredients | edit, delete on each row | `openFoodModal(id)` | foods | none | Phone and laptop |
| DIET-103 | Search online by name or barcode number (Open Food Facts), with a "search web" option | Ingredient dialog | Search, "search web" checkbox | `ffSearch`, `ffSetScale`, `usePackaged` | foods | Open Food Facts | Phone and laptop |
| DIET-104 | Scan a barcode with the camera or from a photo | Ingredient dialog | 📷 Scan barcode | `scanBarcode`, `readBarcodePhoto` | foods | Open Food Facts; camera | Phone mainly |
| DIET-105 | Read a nutrition label from a photo | Ingredient dialog | 📷 Photo of label | `readLabelPhoto` | foods | Gemini | Phone mainly |
| DIET-106 | Ask AI for cafe or restaurant food nutrition; use the result | Ingredient dialog | ✨ Ask AI, "Not here? Ask AI", Use these values | `findWithAI`, `useGeminiFood` | foods | Gemini | Phone and laptop |
| DIET-107 | Save, change and remove the AI key | Ingredient dialog | Gemini API key, Save key | `saveAiKey`, `loadAiKey`, `dropAiKey` | `apps/nourish-diet-v2/data/aiKey`; browser `nourish-gemini-key` | Hub voice reads the key | Phone and laptop |
| DIET-108 | Link an ingredient to a Grocery product so logging it uses up pantry stock | Ingredient dialog | "Grocery product" dropdown | `linkBuiltInGroceryProducts`, `fGroceryProduct` | foods `groceryProductId` | Grocery | Phone and laptop |
| DIET-109 | Save only, or save and log it now (amount and unit) | Ingredient dialog | Save only (don't log), Save & log it | `saveFood`, `saveAndLog` | foods, diary | none | Phone and laptop |
| DIET-110 | Prompt listing foods not linked to a Grocery product (so they will not use stock), with dismiss | Toast after logging | notice | `showUnlinkedFoodsPrompt` | state `groceryLinkDismissed` | Grocery | Phone and laptop |

## Universal "Log food or meal" tool

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-120 | Choose what you are logging: separate food or meal, unplanned snack, replace a planned meal, restaurant meal; and the target | Log dialog | Type select, Target select | `openUniversalLog`, `updateUniversalTarget` | diary | none | Phone and laptop |
| DIET-121 | Saved meals tab: log 1 serving, customize and log, review | Log dialog | Saved meals, Log 1 serving, Customize & log | `renderUniversalSaved`, `logSavedFromUniversal`, `customizeSavedFromUniversal` | recipes, diary | none | Phone and laptop |
| DIET-122 | Search tab over the ingredient library, then log with amount | Log dialog | Search, Log | `renderUniversalSearch`, `logUniversalFood`, `universalFoodRow` | foods, diary | none | Phone and laptop |
| DIET-123 | Recent tab: re-log recent foods | Log dialog | Recent | `renderUniversalRecent`, `rememberFood` | state recents | none | Phone and laptop |
| DIET-124 | Build a meal (plate): add foods with amounts, name it, log now, optionally also save as a recipe | Log dialog | Build a meal, Custom plate, food, amount, unit, + Add, remove, "save as recipe", Log meal | `fillPlateFoodSelect`, `addPlateItem`, `removePlateItem`, `renderPlate`, `savePlateToDiary` | diary, recipes | none | Phone and laptop |
| DIET-125 | Quick add: name plus calories and macros for restaurant or unknown food | Log dialog | Quick add, Name, Calories, macros, Log quick entry | `saveQuickAdd` | diary | none | Phone and laptop |
| DIET-126 | New food from within the log tool | Log dialog | New food, Create new food | `openNewFoodFromUniversal` | foods | none | Phone and laptop |
| DIET-127 | Replacing a planned meal marks the planned one as replaced | Log dialog | none | `applyReplacementIfNeeded`, `resolvePlannedDuplicates` | diary | none | Phone and laptop |
| DIET-128 | Logging eaten food reduces pantry stock (linked Grocery products and local pantry) and feeds Grocery's usage predictions | Any logging | none | `consumptionFor`, `applyConsumption`, `trackPantryConsumption` | pantry; Grocery `modernState` | Grocery | Phone and laptop |

## Pantry

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-140 | Pantry inventory by real purchase (cartons, bags) shared by both people, read live from Grocery | Pantry | list, Refresh | `renderPantry`, `loadGroceryState`, `ensurePantry` | Grocery `modernState`, state pantry | Grocery | Phone: under More |
| DIET-141 | Restock an item to an exact amount (Grocery product or local item), with "Set stock" / "Restock" | Pantry | amount field, Restock / Set stock | `restockPantryItem`, `restockGroceryProduct` | Grocery inventory or state pantry | Grocery | Phone and laptop |
| DIET-142 | "Running low" popup after logging: tick items to add to this week's Grocery list, or Ignore | Popup | checkboxes, Add checked to this week's list, Ignore | `showPantryLowPopup`, `addProductsToGroceryList` | Grocery weekly list; state `pantryUsage` | Grocery | Phone and laptop |
| DIET-143 | Usage counter feeds Grocery's stock log so predictions improve | Pantry | none | `trackPantryConsumption` | Grocery `stockLog` | Grocery | Phone and laptop |

## Progress

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-160 | Latest measurements (weight, waist, steps, sleep, water, workout) read from Training's check-in | Progress | tiles, "Open Gym →" | `renderProgress` | Training `dailyLogs` (read) | Training | Phone and laptop |
| DIET-161 | Today's energy balance: baseline burn plus logged exercise vs eaten | Progress | card | `renderProgression`, `bmrFor`, `estimateLiftKcal` | Training logs, body stats | Training | Phone and laptop |
| DIET-162 | Weight chart: logged vs trend vs goal | Progress | chart | `renderProgression` | Training `dailyLogs` | Training | Phone and laptop |
| DIET-163 | Daily calorie balance, last 14 days | Progress | chart | `renderProgression` | diary, Training | Training | Phone and laptop |
| DIET-164 | Weight trend and projected date to reach goal | Progress | card | `renderProgression` | Training `dailyLogs` | Training | Phone and laptop |
| DIET-165 | Adherence and insights: last 7 days, average calories and protein, days at protein target, useful patterns | Progress | cards | `renderInsights` | diary | none | Phone and laptop |
| DIET-166 | Full gym-history table and "How this is calculated" explanation | Progress | card | `renderProgression` | Training logs | Training | Phone and laptop |
| DIET-167 | Refresh progress | Progress | Refresh | `renderProgress`, `renderProgression`, `renderInsights` | none | none | Phone and laptop |

## History

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-170 | Day-by-day diary of eaten entries with day totals | History | day cards | `renderHistory`, `historyEntryRow` | diary | none | Phone: under More |
| DIET-171 | Jump to a date | History | date input | `historyJumpTo` | none | none | Phone and laptop |
| DIET-172 | Edit an entry's status or note, edit amounts, delete an entry | History | status buttons, note, ✎ Edit amounts, × | `updateDiary`, `removeDiaryFromHistory`, `openEditAmounts` | diary | none | Phone and laptop |
| DIET-173 | Delete a whole day | History | Delete day | `deleteHistoryDay` | diary | none | Phone and laptop |

## Goals and settings

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-180 | Set daily goals: calories, protein, carbs, fat (per person) | Goals & settings | goal fields, Save goals | `loadGoalInputs`, `saveGoals` | profile goals | Hub, Training (diet targets) | Phone and laptop |
| DIET-181 | Micronutrient goals (sodium, calcium, iron, potassium, vitamin D, sugar, saturated fat) used on Today | Goals & settings | goal fields | `saveGoals` | profile `microGoals` | none | Phone and laptop |
| DIET-182 | Phase menu (one profile with a fixed plan): use the current phase's menu and goals, or restore the previous menu; confirms first, keeps a backup | Goals & settings | "Use Phase N menu (kcal, protein)", Restore my previous menu | `renderPhaseMenuCard`, `applyPhaseMenu`, `restorePhaseMenu`, `phaseSeed` | state `bPhaseApplied`, `bMenuBackup` | Training plan (`bhargav-plan.js`) | Phone and laptop |
| DIET-183 | Export all data as JSON | Goals & settings | Export all data (.json) | `exportData` | state | none | Phone and laptop |
| DIET-184 | Import data from a JSON file | Goals & settings | file input | `importData` | state | none | Phone and laptop |
| DIET-185 | Restore original plans (confirms; removes custom data, inventory changes and history) | Goals & settings | Restore original plans | `resetData`, `makeFinalState` | state | none | Phone and laptop |
| DIET-186 | Explanation card: how accurate nutrition tracking works | Goals & settings | card | static | none | none | Phone and laptop |
| DIET-187 | Data migrations on load (plan v5, features, grocery linking) | Background | none | `migratePlanV5`, `migrateFeatures`, `migrateFeatures2` | state | Grocery | Background |
| DIET-188 | Cloud sync: save to the Diet state doc, refresh from cloud, local copy in browser | Background | none | `persist`, `flushCloud`, `refreshFromCloud` | `apps/nourish-diet-v2/data/state`; browser `nourish-state` | Hub, Training, Schedule read it | Background |

## Habits and phone More sheet

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-190 | Habits tab (daily habit ticks). **Code not in repo**: loaded from `diet-habits.js`, which is missing; must be checked against the live site before rebuild | Habits | not readable | `diet-habits.js` (missing) | unknown | possibly Pledge | Phone: Habits row in More sheet |
| DIET-191 | Phone bottom bar (Today, Meals, Cook, Progress, More) | Bottom bar | 5 buttons | `build` (diet-v2.js) | none | none | Phone only |
| DIET-192 | "More in Diet" sheet: other pages, profile switch, related apps (Grocery, Skin, Training) | Sheet | rows, Bhargav / Anusha, links | `openSheet` (diet-v2.js) | none | Grocery, Skin, Training | Phone only; closes on Hub back |
| DIET-193 | Nav icons on every tab button | Nav | icons | `navIcons` | none | none | Phone and laptop |

## Cross-app and sync (also in integrations.md)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| DIET-200 | Training's Diet tab shows this diary live and can reorder meals here | (Training) | none | `loadLiveDietData`, `saveDietMealsOrder` | Diet state | Training | See integrations.md |
| DIET-201 | Schedule creates and reads meal blocks and writes to Diet state | (Schedule) | none | `preloadDietSyncData`, `saveDietState` | Diet state | Schedule | See integrations.md |
| DIET-202 | Hub Diet widget logs "ate as planned", quick adds, water and reads totals | (Hub) | none | `dietCommit`, `dietLoad` | Diet state | Hub | See widgets.md |
| DIET-203 | Pledge reads Diet for goals (protein, calories, logged meals) | (Pledge) | none | `sourceDone` | Diet state | Pledge | See integrations.md |
