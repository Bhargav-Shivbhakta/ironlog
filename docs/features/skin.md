# Skin: feature list

App: `apps/skin.html` (original look; no v2 layer), shared logic `assets/skin-core.js` and `assets/skin-plan.js` (also used by the Hub Skin widget). IDs `SKN-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/skin.md](../system-map/skin.md).

Notes:
- Data: `skin-profiles/{P}/data/` with `stepLog` (ticks), `checkins`, `milestoneLog`, `monthReviews`, `weeklyReviews`, `productState`, `usageLedger`, `shoppingLog`, `programStart`, `trackingLog`, `blockLinks` (Schedule attachments). Grocery `modernState` for products. Browser keys `hub-active-profile`, `skin-last-profile`.
- The two people have different programmes: the page has separate renderers for each profile (`renderTodayBhargav` / `renderTodayAnusha`, `renderProgress` / `renderProgressAnusha`, `renderShoppingBhargav` / `renderShoppingAnusha`). Features below say which profile when they differ; plan contents are not copied here.
- External links open retailer sites for products (see THIRD-PARTY.md).

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| SKN-001 | Choose whose skin plan; remembered; switch any time | Whose skin plan? | profile cards, "Switch profile" | `enterProfile`, `init` | browser `skin-last-profile`, `hub-active-profile` | Hub profile | Phone and laptop |

## Header and navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-010 | Back to the Hub | Header | "← All apps" | link | none | Hub | Phone and laptop |
| SKN-011 | Four tabs: Today, Milestones, Check-ins, Progress | Tab bar | Today, Milestones, Check-ins, Progress | tab handlers | none | none | Phone and laptop |
| SKN-012 | Floating "🌙 Check-in" button that appears when tonight's check-in is not done | Whole app | Check-in FAB | `refreshCheckinFab` | `checkins` | none | Phone mainly |
| SKN-013 | Stats row at the top (streak, days complete, completion) | Header | stats | `refreshStatsRow`, `calculateStreak`, `completedDaysCount` | `stepLog` | Hub Skin widget | Phone and laptop |
| SKN-014 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Today: routine

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-030 | Date navigation: previous, next, date header | Today | ‹, ›, date | `dateNavHtml`, `fmtHeaderDate` | none | none | Phone and laptop |
| SKN-031 | Daily routine by section: Morning, Shower & body, Night (profile-specific); tick each step | Today | step checkboxes | `renderToday`, `renderTodayBhargav`, `renderTodayAnusha`, `attachStepHandlers`, `setStep` | `stepLog` | Schedule, Pledge, Hub widget | Phone and laptop |
| SKN-032 | Step details: instructions, product name and amount, frequency notes (e.g. wet the scalp, leave on for the time on the bottle, rinse thoroughly) | Today | step rows | `skinStepDetails`, `skinStepsForSection` | plan | none | Phone and laptop |
| SKN-033 | Steps only on some days (alternate nights, weekly) handled by the plan; "due" notes ("due in n days") | Today | notes | `dueNote`, `dueIn`, `requiredKeys` | plan | none | Phone and laptop |
| SKN-034 | Application wait timer for steps that need waiting: "Start n-min wait timer", Reset, Close; keep the page open | Timer dialog | Start, Reset, Close | `openTimer` | none | none | Phone and laptop |
| SKN-035 | Ticking a step uses up some of the linked product (usage ledger); unticking restores it | Today | none | `recordProductUse`, `restoreProductUse` | `productState`, `usageLedger` | Grocery refills | Phone and laptop |
| SKN-036 | Optional steps labelled OPTIONAL are not required for the day to count complete | Today | label | `requiredStepKeysFor`, `bhargavRequiredStepKeysFor`, `anushaRequiredStepKeysFor` | plan | none | Phone and laptop |
| SKN-037 | Week banner: programme start date, "Move the program start to …" with Change / Cancel, "Review your …" prompts | Today | banner, Change, Cancel | `renderWeekBanner`, `attachWeekBannerHandlers`, `saveProgramStartDate`, `rebuildProgramCalendar` | `programStart` | none | Phone and laptop |
| SKN-038 | Daily tracking card ("🌙 Daily tracking"): record tonight's metrics (profile-specific list such as reaction or discomfort, pimple count, overall comfort/glow); "Save tonight's tracking" / "Update tonight's tracking" | Today / modal | Daily tracking, metric fields, Save, ✕ | `renderTrackingCardHtml`, `openTrackingModal`, `renderTrackingModalBody`, `saveTrackingLog`, `trackFields`, `trackSave`, `allTrackingMetrics` | `trackingLog` | none | Phone and laptop |
| SKN-039 | Reaction options for the scalp or skin (No reaction, Mild dryness, Redness, Peeling, Burning, Increased bumps, Scalp irritation, Other) | Tracking | reaction select | `renderTrackingModalBody` | `trackingLog` | none | Phone and laptop |
| SKN-040 | Gym-synced card: shows weigh-ins read from Training in the Check-ins / Today context ("No weigh-ins logged in Gym yet") | Today / Check-ins | card | `gymSyncedCardHtml`, `loadGymLogs`, `gymDailyLogsCol` | Training `dailyLogs` (read) | Training | Phone and laptop |
| SKN-041 | Open Training or Diet from here | Today | links | links to `../gym/index.html`, `diet.html` | none | Training, Diet | Phone and laptop |

## Schedule attachments

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-050 | Attach a routine section to one or more Schedule blocks ("Check every Schedule block this routine should show up under"); 🔗 count on each section | Today, section | 🔗 button, Attach to Schedule dialog, Cancel, Save | `rcLinkBtnHtml`, `attachRcLinkHandlers`, `openSkinLinkModal`, `saveSkinLinkSelection`, `closeSkinLinkModal`, `saveSkinBlockLinks` | `blockLinks`; reads Schedule day templates | Schedule (steps show and tick inside those blocks) | Phone and laptop |
| SKN-051 | "No Schedule blocks set up yet for this profile" empty message | Attach dialog | text | `ensureSkinScheduleTemplatesLoaded`, `scheduleProfileDocForSkin` | Schedule templates (read) | Schedule | Phone and laptop |
| SKN-052 | Steps ticked inside Schedule appear ticked here (same step log) | Today | none | `skinStepKey`, `saveStepLog` | `stepLog` | Schedule | Phone and laptop |

## Products and shopping

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-060 | Product cabinet: each product with remaining amount, percent, status label (low, out) | Products / Cabinet | cabinet cards | `renderProductCabinet`, `productCabinetCardHtml`, `productPercent`, `productStatusLabel`, `currentProducts`, `findProduct` | `productState` | none | Phone and laptop |
| SKN-061 | Mark a product refilled, or edit its size / capacity | Cabinet | Refilled, Edit size, Save | `attachProductCabinetHandlers`, `ensureProductStateSeeded` | `productState` | Grocery | Phone and laptop |
| SKN-062 | Buy list: products running low or needed, with a retailer link ("Buy at …") | Shopping | Buy list, Buy at … | `renderShopping`, `renderShoppingBhargav`, `renderShoppingAnusha`, `shopRowHtml` | `shoppingLog` | Retailer sites | Phone and laptop |
| SKN-063 | Send an item to the Grocery list ("Send to Grocery" / "Send again"), or "Send everything not yet sent" | Shopping | Send to Grocery, Send again, Send everything not yet sent | `sendItemToGrocery`, `findShoppingItemByName`, `normName`, `groceryStateDoc` | `shoppingLog`; Grocery `modernState` (write) | Grocery | Phone and laptop |
| SKN-064 | Refills made in Grocery update product stock here | Background | none | `syncGroceryRefills` | Grocery `modernState` (read) | Grocery | Phone and laptop |
| SKN-065 | Grocery list items shown with sent date | Shopping | sent date | `shopRowHtml` | `shoppingLog` | Grocery | Phone and laptop |

## Milestones, check-ins, photos

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-080 | Milestones by month ("M1 · date range"): status Complete or In progress, with items to tick | Milestones | month cards | `renderMilestones`, `buildMilestonesBhargav`, `currentMilestones`, `monthFor` | `milestoneLog` | none | Phone and laptop |
| SKN-081 | Month-end review: observations and "Monthly conclusion" notes, Save month review | Milestones | text areas, Save month review | `renderMonthReviewBhargav`, `monthReviewCardHtml`, `monthReviewFieldsFor`, `saveMonthReviews` | `monthReviews` | none | Phone and laptop |
| SKN-082 | Face photos card: "Mark photos taken today" for the phase | Milestones | Mark photos taken today | `photosCardHtml` | `milestoneLog` | none | Phone and laptop |
| SKN-083 | Check-ins tab: weekly check-in (weight read from Training; "Weekly, same conditions"), counts such as active pimple count, "Log today" | Check-ins | Log today, fields | `renderCheckins`, `checkinCardHtml`, `lastEntry`, `saveCheckins` | `checkins` | Training weight (read) | Phone and laptop |
| SKN-084 | Nightly check-in form: overall today (Better / Same / Worse), one observation, reaction or discomfort; "Fill this in each night" | Check-ins | Better, Same, Worse, text | `checkinCardHtml`, `saveCheckins` | `checkins` | none | Phone and laptop |
| SKN-085 | Weekly review: what improved or got uncomfortable; Save weekly review | Progress | Weekly review, text, Save weekly review | `renderProgress`, `saveWeeklyReviews` | `weeklyReviews` | none | Phone and laptop |

## Progress

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-100 | Adherence stats: streak, days complete, check-ins, better days | Progress | Adherence | `renderProgress`, `routineCompletion`, `bestStreak`, `completion` | `stepLog`, `checkins` | none | Phone and laptop |
| SKN-101 | Heatmap of the most recent 56 days (colour by completion, tooltip with percent or "no plan yet") | Progress | heatmap | `renderHeatmap`, `heat` | `stepLog` | none | Phone and laptop |
| SKN-102 | Symptom trend chart over tracked metrics ("Complete nightly check-ins with this metric to build a trend") | Progress | chart | `renderChart`, `allTrackingMetrics` | `trackingLog`, `checkins` | none | Phone and laptop |
| SKN-103 | "What the data can tell you" insights; "Daily direction" and "Tracking established" prompts for the other profile | Progress | insight cards | `renderInsights`, `renderProgressAnusha` | derived | none | Phone and laptop |
| SKN-104 | Days complete for the last 90 days | Progress | stat | `renderProgressAnusha` | `stepLog` | none | Phone and laptop |

## Backup

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-120 | Local backup dialog | Header | Backup, Close | `backup-open-btn` handler | none | none | Phone and laptop |
| SKN-121 | Export a JSON backup of all Skin data | Backup | Export JSON backup | `exportBackup`, `backupSnapshot` | all skin stores | none | Phone and laptop |
| SKN-122 | Import a JSON backup | Backup | Import JSON backup (file) | `importBackup` | all skin stores | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| SKN-140 | Hub Skin widget shows today's steps and ticks them using the same core | (Hub) | none | `skin-core.js`, `skin-plan.js` | Skin store | Hub | See widgets.md |
| SKN-141 | Pledge reads skin steps (any step, full routine) | (Pledge) | none | `sourceDone` | Skin store | Pledge | See integrations.md |
| SKN-142 | Schedule shows skin sections inside linked blocks and writes step ticks | (Schedule) | none | `preloadSkinSyncData`, `saveSkinStepLog` | Skin store | Schedule | See integrations.md |
