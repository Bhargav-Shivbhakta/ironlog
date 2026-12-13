# Training: feature list

App: `gym/index.html` + `gym/gym-v2.js` / `gym-v2.css` (phone and laptop layer). IDs `TRN-001` and up.
Index and how to use this list: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/training.md](../system-map/training.md).

Notes that apply to the whole app:
- Two profiles (the two people). Each has its own logs. A profile can be a "fixed plan" (multi-phase programme with phases, deload weeks and a fixed end date) or a "flexible plan" (user sets a start date).
- Original look = `gym/index.html`; the v2 layer (`gym-v2.js`) re-arranges it on phone (Progress merged into Body/Training/Food segments, sheets, a more menu). "Classic look" in the menu turns the layer off. Every original control stays in the page.
- Data store: `users/{uid}/profiles/{profile}/` with `dailyLogs`, `workoutLogs`, `cardioLogs`, `meta/*`, `trash`. Diet diary is read from `apps/nourish-diet-v2/data/state`. Water from `hub-profiles/{profile}/data/water`.


## Start, profile and navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-001 | Pick who is training (first visit, or after switching) and have the choice remembered | Who's training? | Profile cards (one per person), "Switch profile" | `showProfilePicker`, `enterProfile`, `hubNameFor`, `avatarCls` | browser `hub-active-profile` | Hub passes the active profile in the URL (`?profile=`) | Phone: "Switch profile" in the more menu |
| TRN-002 | Go back to the Hub | Header | "← All apps" link | link to `../index.html` | none | Hub | Hidden when opened embedded inside the Hub (`embedded` class) |
| TRN-003 | Switch between the five tabs | Tab bar | Today, Train, Diet, Progress, History | `openView` | none | none | Phone: the Diet tab opens Progress on its Food segment (`openView('diet')` redirected) |
| TRN-004 | Sign in / sign out, with the signed-in state shown | Header | "Sign out" button, sync dot | auth state handler, sign-out click | Firebase Auth | none | Phone: "Sign out" in the more menu |
| TRN-005 | Opens the Diet app and Skin app from here | More menu (phone) | "Open Diet app (meals, food search)", "Open Skin app", "All apps (Hub)" | `mi(...)` items in `gym-v2.js` | none | Diet (passes profile), Skin, Hub | Phone only; laptop uses the links on screen |
| TRN-006 | Phone "more" menu with shortcuts | Top bar | "⋯" button: How this works, Open Diet, Open Skin, All apps, Backup and restore, Export history (CSV), Trash, Plate calculator, Start date, Switch profile, Detailed/Simple view, Classic look, Sign out | `gv-more`, `mi` | none | Diet, Skin, Hub | Phone-first layer; present on laptop too unless Classic |
| TRN-007 | "How this works" help sheet, shown once automatically and reopenable | Sheet | "How this works", OK button | help sheet in `gym-v2.js` | browser `gym-help-seen` | none | Phone and laptop |
| TRN-008 | Switch to the original (classic) look and reload | More menu | "Classic look" | `localStorage gym-look=classic`, reload | browser `gym-look` | none | Phone and laptop |
| TRN-009 | Offline notice: logs are kept on the device and sync when back online, with a "Back online · synced" toast | Whole app | Banner at the bottom | `gv-net` online/offline listeners, Firestore offline cache (`FsCache`) | Firestore offline queue | none | Phone and laptop |
| TRN-010 | Message to the Hub to flush pending saves when the page is left | Whole app | none (automatic) | `hub-flush` message, `flushWaterNow` | none | Hub | When embedded in the Hub |
| TRN-011 | Page follows the Hub's theme, palette and appearance | Whole app | none (automatic) | `assets/theme.js` `applyHubTheme`, `applyCached` | `apps/hub/data/theme`, `theme-accents`, `hub-profiles/{P}/data/appearance` | Hub settings | Phone and laptop |

## Today tab: hero and check-in

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-020 | See today's workout name, date, time, number of exercises, and whether it is logged ("Train logged", "Not logged · Train", "Rest day") | Today hero | Hero title, chips; the chip jumps to Train | `renderFitnessCommand` | `workoutLogs` | none | Phone and laptop |
| TRN-021 | One main button that adapts: "Start guided workout", "Resume workout", "Resume guided session" or "Open Train" | Today hero | Start workout (`command-primary`) | `renderFitnessCommand`, `startLiveSession` | `localStorage ironlog-gym-live-v12` | none | Phone and laptop |
| TRN-022 | Open the daily check-in; the button turns into "✓ Checked in" once logged | Today hero | Check in (`command-checkin`) | `openCheckin`, `renderFitnessCommand` | `dailyLogs` | none | Phone: opens the Check-in sheet (Morning / Night segments, picks Night after 17:00) |
| TRN-023 | Preview today's whole workout in a pop-up | Today hero | Preview (`command-preview`) | `openWorkoutPreview` | none | none | Phone and laptop |
| TRN-024 | Swap today's workout for another day's, or rest (today only; weekly plan unchanged) | Today hero, week list | Swap today, "Back to the plan (...)" | `openSwapWorkout`, `setWorkoutOverride`, `afterWorkoutOverride`, `syncTrainToOverrides` | `meta/workoutOverrides` | none | Phone and laptop |
| TRN-025 | Readiness guidance from sleep, energy, knee and hunger ("Ready", "Moderate", "Recovery focus" with a score and reasons) | Today hero | Readiness line | `readinessFor` | `dailyLogs` | none | Phone and laptop |
| TRN-026 | Energy ring: calories burned today (resting + exercise + steps), weight, net vs eaten | Today hero (laptop); Progress > Food (phone) | Energy ring, stats | `renderEnergyRing`, `bmrFor`, `estimateLiftKcal`, `cardioKcalForEntry` | `dailyLogs`, `cardioLogs`, body stats, Diet diary | Diet (calories eaten) | On phone moved under Progress > Food |
| TRN-027 | Short streak line: own streak and partner's streak (only while either has one) | Today hero (phone) | "Streak N days · Anusha/Bhargav N days" | `syncStreak` (v2), `renderCoupleStreak` | partner's `dailyLogs` read-only | the other person's Training data | Phone line; laptop shows tile |
| TRN-028 | Today's goals as rings: Calories, Protein, Steps, Workouts, Cardio; tap opens the targets list | Today | Goal rings | `renderGoals` (v2) | derived from targets | Diet diary | Phone-first layer |
| TRN-029 | Key tiles: latest weight, to target/goal, program day (with phase), couple streak | Today | Metric tiles | `renderDashboard` | `dailyLogs`, plan | none | Phone and laptop |
| TRN-030 | Change the programme start date (flexible-plan profiles only) and save or cancel | Today, Program day tile | Pencil (✎), date field, Save, Cancel | `wireStartDateControls`, `saveStartOverride`, `getStartOverride`, `applyStartDateOverride` | `meta/startOverride` | none | Phone: "Start date" in the more menu; says plan is fixed for fixed-plan profiles |
| TRN-031 | Today's targets list with live progress bars (calories, protein, fat, carbs, water, steps, sleep, lifting days, cardio days) | Today, Targets | Target rows, "Targets and edit" fold (phone) | `renderTodayTargets` | Diet diary, `dailyLogs`, `workoutLogs`, `cardioLogs` | Diet (diary totals) | Folded on phone |
| TRN-032 | Edit a single target with a pencil (Save / Cancel); fixed-plan overrides last only for the current phase | Today, Targets | ✎, Save, Cancel | `wireTodayTargetEdits`, `saveTargetOverride`, `getTargetsOverride`, `parseTargetNumber` | `meta/dietTargetsOverride` | Diet reads this override | Phone and laptop |
| TRN-033 | Open the Diet app to log food | Today, Targets | "Log in Diet app →" | link `../apps/diet.html` | none | Diet | Phone and laptop |
| TRN-034 | This week's schedule: seven rows (Mon to Sun) with the day's workout, purpose and status (Train/Rest), "swapped" note; tap for preview, ⇄ to swap that day | Today | Week rows, ⇄ buttons | `renderDashboard`, `openWorkoutPreview`, `openSwapWorkout` | `meta/workoutOverrides` | none | Folded under "This week's schedule" on phone |
| TRN-035 | Water card with one-tap "+250" and a pace line ("behind pace", "On pace", "ahead of pace"); tap opens the Water sheet | Today (phone) | Water card, +250 button, Water sheet | `renderWater`, `paceInfo`, `waterGoal` (v2) | water store | Hub Water widget | Phone layer; pace window 07:00 to 22:00 |

## Check-in form

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-040 | Pick the date being checked in (previous day, next day, date field, back to Today) | Check-in | ‹, Check-in date, ›, Today | `stepDateInput`, `loadDayIntoForm` | none | none | Opening the sheet resets to today |
| TRN-041 | Log body weight | Check-in | Weight (kg) | `setDaily` | `dailyLogs/{date}` | Hub weight insights, Diet progress, Pledge, Skin | Morning segment on phone |
| TRN-042 | Log sleep hours | Check-in | Sleep (h) | `setDaily` | `dailyLogs` | Pledge (sleep goals) | Morning segment |
| TRN-043 | Log knee comfort 0 to 10 (shown only for profiles that need it) | Check-in | Knee /10 | `setDaily`, `showKnee` | `dailyLogs` | none | Morning |
| TRN-044 | Log energy 0 to 10 | Check-in | Energy /10 | `setDaily` | `dailyLogs` | none | Morning |
| TRN-045 | Log hunger 0 to 10 | Check-in | Hunger /10 | `setDaily` | `dailyLogs` | none | Night |
| TRN-046 | Log waist (weekly); on phone shown on Sundays, other days via "+ Add waist (weekly)" | Check-in | Waist (cm), "+ Add waist (weekly)" | `setDaily` | `dailyLogs` | Diet progress (measurements) | Morning |
| TRN-047 | Log steps | Check-in | Steps | `setDaily` | `dailyLogs` | Pledge, Energy ring | Night |
| TRN-048 | Mark "On period?" (shown only for profiles with a period mode) | Check-in | On period? Yes/No | `showStepsPeriod`, `setDaily` | `dailyLogs` | none | Night |
| TRN-049 | Log water by quick-add buttons, a typed litre value, or reset; autosaves | Check-in | +250ml, +500ml, +1L, litre box, Reset | `updateWaterDisplay`, `autosaveWater`, `waterWrite`, `flushWaterNow` | `hub-profiles/{P}/data/water` and `dailyLogs.water` | Hub Water widget (shared total) | Phone: own Water sheet |
| TRN-050 | Free notes for the day | Check-in | Notes | `setDaily` | `dailyLogs` | none | Night |
| TRN-051 | Daily habits switches (profile-specific list) with adherence score; on phone habits now track themselves | Check-in | Habit toggle switches | `renderHabitList`, `calcAdherence` | `dailyLogs.habits` | Pledge | Hidden on phone layer |
| TRN-052 | Save the day, with a "saved" message; the phone sheet closes itself | Check-in | Save Day | `setDaily` | `dailyLogs` | Hub reads for insights | Phone sheet auto-closes |
| TRN-053 | Water target text changes with profile (litre range) | Check-in | Water Intake label | `renderHabitList` | plan | none | Phone and laptop |

## Train tab: exercises

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-060 | Pick the workout date (previous, next, date field, Today) and see that day's exercises | Train | ‹, Workout date, ›, Today | `stepDateInput`, `renderExerciseList` | `workoutLogs/{date}:{mode}:{day}` | none | "Today" button hidden when already today |
| TRN-061 | Choose plan mode: Regular Week or Period Mode (Light 5-Day) for profiles that have it | Train | Regular Week, Period Mode — Light 5-Day | `applyLiftMode`, `activeWorkoutSet` | `workoutLogs` key includes mode | none | Phone and laptop |
| TRN-062 | Simple vs Detailed view of the exercise cards (remembered) | Train | "View: Simple · switch" / menu "Detailed view" | `setSimple` (v2) | browser `gym-simple` | none | Phone layer |
| TRN-063 | Open one exercise at a time (laptop: one open in the middle column); tap the header to open/close; after logging, the next unfinished exercise opens | Train | Exercise header | `enhance`, `onlyThis`, `wideOne` (v2) | none | none | Laptop: single open card; phone: compact cards |
| TRN-064 | Per exercise: name, target sets and rep range, equipment target, rest, movement and muscle group tag | Train | Exercise card header | `renderExerciseList`, `muscleGroupFor`, `exercisePriority` | plan | none | Phone and laptop |
| TRN-065 | Enter each set: weight, reps (or seconds), and effort | Train | Weight, Reps, Effort select per set; phone: Easy / Good / Hard buttons | `newSetRowHtml`, `addSetRow`, `effortOptionsHtml` | `workoutLogs` | none | Phone shows Easy/Good/Hard buttons |
| TRN-066 | See "Last time" for each set and set dots (n/m sets done) | Train | Last time column, dots | `getLastExerciseLog`, `lastTimeCellText`, `dots` | `workoutLogs` history | none | Phone and laptop |
| TRN-067 | Add a set, delete a set (renumbers) | Train | "+ Add set", ✕ per set | `addSetRow`, `wireDeleteSetButton`, `refreshSetNumbersAndLastTime` | none until saved | none | Phone and laptop |
| TRN-068 | Log one exercise (auto-saves that exercise), then move on | Train | "Log this exercise" | `saveOneExercise` | `workoutLogs` | Hub Training widget, Pledge | Phone and laptop |
| TRN-069 | Save the whole workout; warns before replacing logged sets with fewer, and before dropping half-filled sets | Train | Save Workout | `saveWorkout` | `workoutLogs` | Hub, Pledge | Confirm dialogs |
| TRN-070 | Switch an exercise between kg and lb (remembered per exercise) | Train | kg / lb toggle | `setUnitForExercise`, `unitForExercise` | `meta/exerciseUnits` | none | Phone and laptop |
| TRN-071 | Personal-record badges: heavier weight, or more reps at that weight or higher, with a vibration | Train | PR badge in the set row | `prFor`, `evaluatePR`, `collectPriorSets` | `workoutLogs` history | none | Vibration only on devices that support it |
| TRN-072 | Rest timer per exercise with start/stop, suggested rest from the set's effort, persisted across reloads | Train | "⏱ Start rest", suggestion button | `startRestTimer`, `stopRestTimer`, `suggestedRestFor`, `suggestRestFromRow`, `restoreRestTimers`, `saveRestTimerState` | browser `ironlog-gym-rest-v1` | none | Phone and laptop |
| TRN-073 | Floating rest pill that stays on screen: countdown, +15s, Skip | Whole app | Rest pill | `tick`, `gv-rest` (v2) | `ironlog-gym-rest-v1` | none | Phone layer |
| TRN-074 | Rest-over alert: beep, vibration (300-120-300), and a "Rest is over" notification when the app is in the background; asks for notification permission on first rest or session start | Whole app | none (automatic) | `playRestDoneAlert`, `unlockRestAudio`, `notify` | Notification permission | none | Works best from the Home Screen app |
| TRN-075 | Plate calculator: target weight and unit gives plates per side (standard bar); opens from an exercise's "Plates" button or the toolbar | Train | Plate calc, "Plates", target weight, kg/lb | `openPlateCalc`, `platesPerSide`, `heaviestInCard` | none | none | Phone: menu "Plate calculator" |
| TRN-076 | Drag to reorder exercises (pointer-based, works on touch); order remembered | Train | Drag handle | `wireExerciseDragDrop`, `saveExerciseOrder`, `applyExerciseOrder` | `meta/exerciseOrder` | none | Phone and laptop |
| TRN-077 | Exercises ordered by science (bigger lifts first) in previews | Train / Preview | none | `scienceOrderedExercises`, `exercisePriority` | none | none | Phone and laptop |
| TRN-078 | Keyboard: Enter in set fields moves to next field | Train | exercise list key handler | keydown handler on `#exercise-list` | none | none | Laptop |
| TRN-079 | Add a custom exercise for this workout day (name, sets, rep min/max, reps or seconds, target, rest, movement type, muscle group) | Train | "+ Add an exercise", fields, "Add to today's list" | `addCustomExercise`, `customExerciseById` | `meta/customExercises` | none | Folded on phone |
| TRN-080 | Remove a custom exercise | Train | "Remove" | `removeCustomExercise` | `meta/customExercises` | none | Phone and laptop |
| TRN-081 | Remove a planned exercise: just for this date, or from this workout for good; hidden ones can be restored below the list | Train | "Remove" opens options: "Just for ...", "From the ... workout for good", restore link | `openRemoveExercise`, `saveExerciseRemovals`, `exerciseHiddenFor`, `visibleExercises` | `meta/exerciseRemovals` | none | Phone and laptop |
| TRN-082 | Warm-up checklist for the day (tick items, "n/m done"), folded once done | Train | Warm-up card checkboxes | `planExtrasHtml`, `wireWarmup`, `saveWarmup`, `loadWarmups` | `meta/warmups` | none | Phone folds it after first view |
| TRN-083 | Cool-down note after cardio | Train | Cool-down card | `planExtrasHtml` | plan | none | Phone and laptop |
| TRN-084 | Period-mode note showing that day's cardio | Train | note | `renderExerciseList` | plan | none | Phone and laptop |
| TRN-085 | Heads-up notice when planned muscle groups were also trained yesterday | Train | Recovery notice | `renderRecoveryNotice`, `groupsTrainedOn` | `workoutLogs` | none | Phone and laptop |
| TRN-086 | Training rules panel (plan guidance) | Train | "Training rules" fold | plan rules list | plan | none | Folded on phone |
| TRN-087 | Workout finished sheet: sets, volume, PRs and "Next time" suggestions per exercise (add weight when top reps hit) | Sheet after finishing | "Workout finished" sheet | `collect` in fin-sheet (v2) | none | none | Phone layer |

## Train tab: cardio and steps

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-100 | Log a cardio session: machine (treadmill walk/run, outdoor walk/run, stationary bike and others), minutes, speed, incline | Train, Cardio | Machine, min, mph, % | `renderCardio`, `saveCardioEntries` | `cardioLogs/{date}` | Hub, Pledge | Folded "Cardio" on phone |
| TRN-101 | Add splits when speed or incline changed mid-session; remove a split | Train, Cardio | "+ Split (speed/incline changed)", ✕ | `addCardioSegmentRow`, `wireCardioSegmentRow`, `collectCardioSegmentRows` | `cardioLogs` | none | Phone and laptop |
| TRN-102 | Calorie and step estimate shown live for the session | Train, Cardio | estimate line | `estimateCardioKcal`, `estimateCardioSteps`, `updateCardioKcalEstimate` | none | none | Phone and laptop |
| TRN-103 | Add Apple Watch details: distance, elevation, active and total calories, average heart rate, pace, effort, notes | Train, Cardio | "+ Add details from Apple Watch", fields, Effort, Notes | `cardio-watch-toggle` handler, `paceInfo` | `cardioLogs` | none | Phone and laptop |
| TRN-104 | Save a cardio session ("+ Add cardio session") | Train, Cardio | "+ Add cardio session" | `saveCardioEntries` | `cardioLogs` | none | Phone and laptop |
| TRN-105 | List of the day's cardio sessions with remove | Train, Cardio | ✕ per session | `renderCardioList` | `cardioLogs` | none | Phone and laptop |
| TRN-106 | Steps breakdown (steps from cardio vs rest of day) | Train | "Steps breakdown" | `renderStepsBreakdown` | `dailyLogs`, `cardioLogs` | none | Folded on phone |

## Guided session and floor mode

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-120 | Start a guided session that walks through each exercise; shows elapsed time and which exercise | Train, bottom bar | "Guided session" / "Start guided workout" | `startLiveSession`, `renderLiveSessionBar` | `ironlog-gym-live-v12` | none | Phone and laptop |
| TRN-121 | Previous, Next/Finish, Open, End (✕) controls on the session bar; confirm before ending an unsaved session | Session bar | ‹, Open, Floor mode, Next ›/Finish, ✕ | `moveLive`, `endLiveSession`, `finishLiveSession` | `ironlog-gym-live-v12` | none | "Open" hidden on small screens |
| TRN-122 | Resume or end a session left running after leaving the page | Session bar | Resume, End | `readLive`, `liveMatchesTrain` | `ironlog-gym-live-v12` | none | Phone and laptop |
| TRN-123 | Floor mode: full-screen, big-button logging per set (weight, reps, effort, "Log set N", Clear, + Add another set, kg/lb) | Floor mode | Floor mode, Log set, Clear, + Add another set | `openFloorMode`, `renderFloor`, `closeFloorMode` | `workoutLogs` | none | Designed for phone |
| TRN-124 | Floor-mode rest timer: Start rest, Skip rest, -15s, +15s, "Go!" when done | Floor mode | fr-start, fr-skip, fr-minus, fr-plus | `renderFloor`, `notifyRestTick` | `ironlog-gym-rest-v1` | none | Phone |
| TRN-125 | Floor mode Previous / Next exercise / Finish session, Exit floor mode | Floor mode | ‹ Previous, Next exercise ›, Finish session, Exit floor mode | `renderFloor` | none | none | Phone |
| TRN-126 | Keep the screen awake during a session (wake lock), with a status | Session | automatic | `acquireWakeLock`, `releaseWakeLock`, `updateWakeStatus` | none | none | Needs browser support |
| TRN-127 | Session length is timed and stored for the "Guided session length" chart | Session | automatic | `finishLiveSession` | `ironlog-gym-live-v12`, `dailyLogs` or `workoutLogs` | none | Phone and laptop |

## Diet tab (inside Training)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-140 | Today's nutrition and training from the Diet diary: calories, protein, fat, carbs and macro bars, "Logged today" meal list | Diet | Today's Nutrition & Training panel | `renderDietToday`, `loadLiveDietData`, `dietDayTotals`, `macroBarRow` | Diet state (read) | Diet | Phone: under Progress > Food |
| TRN-141 | Open the Diet app to log | Diet | "Log in Diet app →" | link | none | Diet | Phone and laptop |
| TRN-142 | Reorder the day's meals by dragging, saved back to Diet | Diet | Drag meal rows | `wireMealDragDrop`, `reorderMeals`, `saveDietMealsOrder` | Diet state (write) | Diet | Phone and laptop |
| TRN-143 | Charts: macro split today, calories 14 days vs target, protein 14 days vs target, water 14 days vs target | Diet | 4 chart cards | `renderDiet`, `singleLineChart` | Diet state, `dailyLogs` | Diet | Phone: Food segment |
| TRN-144 | Water timing chart (litres by hour over 14 days) and "your rhythm" note | Diet | 2 cards | `renderWaterTiming` | water store | Hub Water widget (drink times) | Phone: Food segment |
| TRN-145 | Diet plan reference: meal plan, plan total, cautions, rules, supplement routine, phase roadmap, plateau decision ladder (collapsed) | Diet | "Diet Plan" fold | `renderDiet` | plan | none | Phone and laptop |
| TRN-146 | Expand a logged meal to see its food items | Diet | meal row (details) | `renderDietToday` | Diet state | Diet | Phone and laptop |

## Progress tab

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-160 | Body / Training / Food segments | Progress (phone) | Body, Training, Food | `setSeg` (v2) | none | none | Phone layer |
| TRN-161 | Save body stats: height, birthdate, sex, daily activity (used for calorie burn) | Progress, Body | Height, Birthdate, Sex, Daily activity, "Save body stats" | `saveBodyStats`, `getBodyStats`, `loadBodyStatsForm` | `profiles/{P}` | Diet (BMR) | Phone and laptop |
| TRN-162 | Weight Trend chart | Progress | Chart | `renderAnalytics` | `dailyLogs` | none | Phone and laptop |
| TRN-163 | Medal case: Bronze to Platinum tiers for workouts, sets, strength milestones, cardio sessions, cardio minutes, check-in streak, weight down, with progress to next; "new medal" seen tracking | Progress, Body | Medal shelf, count chip | `computeMedals`, `renderMedalShelf` | browser `ironlog-gym-medals-seen-v1` | none | Phone and laptop |
| TRN-164 | Training consistency heatmap (about 13 weeks) with stats | Progress | Heatmap | `renderConsistencyHeatmap` | all logs | none | Phone and laptop |
| TRN-165 | Muscle-group recovery bars (7-day volume) with flags, and a muscle-balance radar | Progress, Training | cards | `computeMuscleVolume`, `renderMuscleRecovery`, `renderMuscleRadar` | `workoutLogs` | none | Phone and laptop |
| TRN-166 | Guided session length chart with average chip | Progress | card | `renderSessionTrend` | session durations | none | Phone and laptop |
| TRN-167 | Weekly tonnage chart | Progress | card | `renderTonnageTrend` | `workoutLogs` | none | Phone and laptop |
| TRN-168 | Totals: days logged, workouts, sets, average adherence | Progress | metric tiles | `renderAnalytics` | logs | none | Phone and laptop |
| TRN-169 | Cardio totals: sessions, minutes, active calories, most used machine; weekly cardio minutes and calories charts | Progress | tiles, 2 charts | `renderAnalytics` | `cardioLogs` | none | Phone and laptop |
| TRN-170 | Average calories and protein over the last 7 days (from Diet) | Progress, Food | tiles | `loadNutritionAnalytics` | Diet state | Diet | Phone Food segment |
| TRN-171 | Weekly adherence chart | Progress | chart | `renderAnalytics` | `dailyLogs.habits` | none | Phone and laptop |
| TRN-172 | Training split chart (share per muscle group or type) | Progress | chart | `renderTrainingSplit` | `workoutLogs` | none | Phone and laptop |
| TRN-173 | Strength progression chart: pick a day and an exercise | Progress | Day, Exercise selects | `populateExerciseSelect`, `renderStrengthChart` | `workoutLogs` | none | Phone and laptop |

## History tab

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-190 | Filter history by date range and clear filters | History | From, To, Clear filters | `histInRange`, `renderHistory` | logs | none | Phone and laptop |
| TRN-191 | Sort newest or oldest first | History | Newest first, Oldest first | `histCmp` | none | none | Phone and laptop |
| TRN-192 | Jump to a date (Go or Enter) | History | Jump to date, Go | `histJump` | none | none | Enter key supported |
| TRN-193 | Search across exercise, machine, notes, day | History | Search box | `histMatchesSearch` | none | none | Phone and laptop |
| TRN-194 | Three tables: daily check-ins, workouts (lifts), cardio; grouped by week with collapsible week headers | History | week toggle headers | `histGroupByWeek`, `histTableHTML`, `histIsWeekOpen` | logs | none | Phone and laptop |
| TRN-195 | Filter workouts by day and workout | History | Day filter, Workout filter | `populateHistoryFilters`, `histLiftRows` | `workoutLogs` | none | Phone and laptop |
| TRN-196 | Expand a workout row to see exercise breakdown | History | "n exercises" details | `renderHistoryLiftTable` | `workoutLogs` | none | Phone and laptop |
| TRN-197 | Edit a daily, workout or cardio record in a pop-up (all fields, add/remove sets) | History | edit icon, Save changes, Cancel | `histEditDaily`, `histEditLift`, `histEditCardio`, `histOpenModal` | logs | none | Phone and laptop |
| TRN-198 | Delete a single row | History | trash icon | `histDeleteRows`, `histWriteTrash` | `profiles/{P}/trash` | none | Phone and laptop |
| TRN-199 | Select mode: choose rows, "Delete selected", Cancel | History | Select, Delete selected, Cancel | `histUpdateBulkBar`, `histPruneSelection` | logs | none | Phone and laptop |
| TRN-200 | Delete a whole week at once | History | "Delete week" | `histDeleteWeek` | logs, trash | none | Phone and laptop |
| TRN-201 | Undo the last delete/edit from a toast | History | Undo | `histUndo`, `showHistToast`, `histCommit` | logs | none | Phone and laptop |
| TRN-202 | Recently deleted (trash): restore, delete forever, delete all forever; trash trimmed automatically | History | Restore, ✕ Delete forever, "Delete all forever" | `histRestoreTrash`, `histPurgeTrash`, `histPurgeAllTrash`, `histTrimTrash`, `loadHistTrash` | `profiles/{P}/trash` | none | Phone menu: "Trash" |
| TRN-203 | Export each table as CSV | History | Export CSV (x3) | `histExportCsv`, `histCsvCell` | none | none | Phone menu: "Export history (CSV)" |

## Backup and import

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-210 | Download a JSON backup of both profiles' logs | Backup dialog | Backup, "Download backup" | `exportBackup`, `openBackup` | all profile collections | none | Phone menu: "Backup and restore" |
| TRN-211 | Restore from a backup file (confirm with a summary; same dates overwritten, others kept) | Backup dialog | "Restore from file" | `importBackup`, `parseBackup`, `isSafeDocId` | profile collections | none | Phone and laptop |

## Plan, phases and cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| TRN-220 | Fixed multi-phase plan for one profile: phases, deload weeks, warm-up, surya/cardio per day, diet-phase menu | Today / Train | phase label "P{n} · name" | `assets/bhargav-plan.js` (`phaseFor`, `deloadFor`, `warmupFor`, `weekSchedule`, `applyDietPhase`) | plan file | Diet (phase menu), Pledge | Phone and laptop |
| TRN-221 | Flexible-plan profile with editable start date and "To goal" tile | Today | Program day tile | `renderDashboard` | `meta/startOverride` | none | Phone and laptop |
| TRN-222 | Partner streak read from the other profile | Today | tile | `readProfileTraining`, `workoutStreakFor` | other profile's `dailyLogs` | partner Training data | Phone and laptop |
| TRN-223 | Today's workout, sets and weights shown in Hub Training widget and Insights | (Hub) | none | `ptLoad`, `ptSave`, `trSave` (Hub) | `workoutLogs` | Hub | See widgets.md |
| TRN-224 | Skin app reads gym logs (workout days) | (Skin) | none | `loadGymLogs` (Skin) | `workoutLogs` | Skin | See integrations.md |
| TRN-225 | Water logged here and in the Hub Water widget is one shared total | Check-in | water controls | `waterWrite`, `pushWaterToGym` (Hub) | water store | Hub | See integrations.md |
