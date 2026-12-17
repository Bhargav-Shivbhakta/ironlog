# Rating: Grocery (incl. Pantry)

Rated 2026-12-17 by the product analyst, method in [METRICS.md](METRICS.md). **Old** = the live app today; **New** = the approved design as specified (core-jobs, automation map, home map, Today mockup rev 4). Scores are 0-10, floored to one decimal, never rounded up. No code was run: Old scores come from the feature docs, the data-model audit, PERFORMANCE.md and CHECKS-BASELINE.md; New scores come from the design documents, so they are promises, not measurements.

## Summary

| Metric | Weight | Old | New |
|---|---|---|---|
| M1 Features | 25% | 5.1 | 6.2 |
| M2 Automation | 20% | 7.6 | 8.6 |
| M3 Ease of use | 15% | 5.8 | 8.6 |
| M4 Cross-app links | 10% | 7.7 | 9.1 |
| M5 Reliability / data safety | 10% | 4.5 | 7.5 |
| M6 Speed | 5% | 6.5 | 6.5 |
| M7 Accessibility | 5% | 4.5 | 8.0 |
| M8 Sharing / household | 5% | 6.0 | 7.0 |
| M9 Design quality | 5% | 4.0 | 7.5 |
| **Weighted total** | 100% | **5.9** | **7.6** |

**Reading the result.** Grocery's strength is what no leader has: an 8-week cycle, trip rollover, spend tracking and use-based predictions. Its weaknesses are the market basics: no barcode, no recipes in the list, no voice, no aisle order. The New design closes the meal-plan and widget gaps on paper, but only 4 of 13 core jobs are drawn in the mockup today, so the New score is a promise.

## Evidence per metric

**M1 Features.** Market list below has 29 features from AnyList, OurGroceries, Bring!, Paprika, Pantry Check, plus Listonic, Out of Milk, Apple Reminders, Cozi, Samsung Food, Google Keep (roundup pages). Have = 1, Partial = 0.5, Missing = 0. Old 15/29, New 18/29. Core jobs are in docs/features/grocery.md; the New column counts the home map and automation map (AUT-031, 033, 035-037) as specified.

**M2 Automation.** Core jobs weighted by how often they happen (weight in the table). A job scores 1 if it needs no typing (automatic, suggest-then-confirm or one tap), 0.5 if typing is only sometimes needed, 0 if always typed. Old 7.6, New 8.6. Old and New both lose on typing a new item, a different price or a pantry count; New gains the meal-plan and skin lists.

| Job | Weight | Old | New | Note |
|---|---|---|---|---|
| See this week's list and progress | 1 | 1 | 1 | one glance |
| Tick bought (stock and price update) | 2 | 1 | 1 | GRO-070, 073 |
| Quantity and price actually paid | 1 | 0 | 0.5 | New: planned values prefilled, type only if different |
| Group by store | 1 | 1 | 1 |  |
| Filter by category | 1 | 1 | 1 | tap |
| Add an item (catalog or new) | 2 | 0.5 | 0.5 | new item is typed |
| Remove an item | 1 | 1 | 1 | tap |
| Add predicted needs | 1 | 1 | 1 | Add all (n) |
| Add low stock | 1 | 1 | 1 | one tap |
| See the trip budget | 1 | 1 | 1 |  |
| Choose or see coming weeks | 1 | 1 | 1 |  |
| Update pantry (amount, location, expiry) | 1 | 0.5 | 0.5 | status steps are taps, amounts typed |
| Finish trip with rollover decisions | 1 | 1 | 1 | confirm |
| Meal plan to list | 2 | 0 | 0.75 | AUT-033 proposal |
| Bought groceries restock the pantry | 2 | 1 | 1 | GRO-073, AUT-035 automatic |
| Trip logs spending in Budget | 1 | 1 | 1 | AUT-036 automatic |
| Skin product low to list | 1 | 0.5 | 0.75 | Old: button; New: AUT-037 Ask |

**M3 Ease of use.** Taps from Today to finish each core job (estimated from the tab structure and the widget design; **not clocked on a device**). Score = 7 x share of jobs at 2 taps or fewer (3 taps = half) + up to 3 for label clarity and first-use steps. Old 62% of jobs within 2 taps, New 88%. Clarity: Old 1.5/3, New 2.5/3. Old tap counts come from the tab structure (home map says Pantry and Weekly plan are about 3 taps). New counts assume the widget sheets are drawn; the mockup draws only 4 of the 13 jobs today (core-jobs.md).

| Job | Old taps | New taps |
|---|---|---|
| See list | 1 | 1 |
| Tick bought | 1 | 1 |
| Qty and price | 3 | 2 |
| Group by store | 2 | 1 |
| Filter category | 3 | 2 |
| Add item | 5 | 2 |
| Remove item | 3 | 2 |
| Add predicted needs | 2 | 1 |
| Add low stock | 3 | 3 |
| Trip budget | 2 | 1 |
| Choose week | 3 | 1 |
| Pantry update | 3 | 3 |
| Finish trip | 4 | 3 |

**M4 Cross-app links.** Each natural link: automatic = 1, one-tap confirm = 0.5 (Old) or 0.75 (New, suggested-then-confirm), none = 0. Old 7.7, New 9.1.

| Link | Old | New | Evidence |
|---|---|---|---|
| Bought groceries to pantry stock | 1 | 1 | GRO-073; AUT-035 |
| Trip finished to Budget spending | 1 | 1 | AUT-036 parity (hub trip expense) |
| Trip to Schedule 'Grocery run' block | 1 | 1 | GRO-193; AUT-020 |
| Trip task with items left, by store | 1 | 1 | AUT-012 parity |
| Diet logging uses pantry stock | 1 | 1 | GRO-113, AUT-030 |
| Water drunk comes off pantry | 1 | 1 | waterpantry.js (DATA-MODEL DUP-1) |
| Diet 'running low' adds to list | 0.5 | 0.75 | GRO-190 popup; AUT-031 Ask |
| Skin product low to list | 0.5 | 0.75 | GRO-191 button; AUT-037 Ask |
| Meal plan to list | 0 | 0.75 | AUT-033, not in Old |

**M5 Reliability / data safety.** Old 4.5, New 7.5. Old: Grocery merges inventory deltas and new lines, but Diet, Skin and the water link write into the same document, so a write can land between its read and write (DATA-MODEL section on write conflicts: medium). The pantry exists twice (`modernState.inventory` and `inventory`, DUP-7) and the catalogue twice (DUP-8). The document grows to about 0.4-0.6 MB in two years. Undo exists only as 'Reset week' and per-record delete with confirm. Offline behaviour was not tested. New: soft deletes, a changes log, toast Undo and an offline queue are specified (DATA-MODEL 3.x); not built, so held at 7.5.

**M6 Speed.** Old 6.5, New 6.5. `apps/grocery.html` is 115 KB raw / 38 KB gzip (S-2 budget 80 KB: FAIL x1.4), first paint 0.80 s phone, largest paint 0.92 s, 12 database reads on open (budget 20: pass), one long task of 52 ms (PERFORMANCE.md). New: the widget lives in Today, which loads 1,471 KB of code and about 65 reads against budgets of 150 KB and 20. No New measurement exists, so no credit above Old.

**M7 Accessibility.** Old 4.5, New 8.0. Old: tab icons are text glyphs (the home, grid, tick and clock characters), which break the 'real icons' rule; Grocery was not in the contrast sweep (only Hub, Training, Diet, To-Do and Clock were), so its contrast and 44 px targets are unmeasured (site-wide: 53 low-contrast texts, 145 small controls). New: design-system accessibility rules, 44 px targets, white-on-accent labels at 5.0-5.4:1, Larger-text mode, checked in the mockup harness.

**M8 Sharing / household.** Old 6.0, New 7.0. Old: one shared household list, live for both people (GRO-001); no per-person lines, no share by link, no private list. New: household space with sharing levels and inbox requests for the partner's own products (AUT-037 note).

**M9 Design quality.** Old 4.0, New 7.5. Old: the original look, no v2 layer, text-glyph icons, six tabs. New: widget in the design system's three looks; design critic sign-off (U-9) still pending, so 7.5 not higher.

## Category feature list (whole market)

Kind: **C** common (in most leaders), **R** rare but great (in one or two, or in none of the big names). Have / Part (partial) / Missing.

| # | Feature | Kind | Seen in | Old | New | Note |
|---|---|---|---|---|---|---|
| 1 | Shared household list, live sync | C | AnyList, OurGroceries, Bring!, Pantry Check | Have | Have | GRO-001; Firestore document shared by both |
| 2 | Tick off while shopping, crossed-off section | C | all | Have | Have | GRO-070 |
| 3 | Add item from history / master list with autocomplete | C | AnyList, OurGroceries, Bring! | Part | Have | Catalog picker (GRO-054); not free-text autocomplete |
| 4 | Automatic aisle or category grouping | C | AnyList, Apple Reminders (~20 sections), Listonic | Part | Part | Category pills and store tags only (GRO-013, 058); no aisle order |
| 5 | Several lists (per store) plus non-shopping lists | C | OurGroceries, AnyList | Part | Part | Items carry a store, one list per week |
| 6 | Quantity, notes, photo per item | C | AnyList, OurGroceries | Part | Part | Quantity and price only |
| 7 | Item prices and list total / budget | C | AnyList, Listonic, Pantry Check | Have | Have | GRO-031, 071, 150-153; price log |
| 8 | Recipes: import and add ingredients (merged) | C | AnyList, Paprika, Bring!, OurGroceries | Part | Have | No recipe store in Grocery; Diet has foods and a link (GRO-132) |
| 9 | Meal plan builds the list | C | AnyList, Paprika, Cozi | Missing | Have | AUT-033 (proposal, confirm) |
| 10 | Pantry inventory with amount, location, expiry | C | Pantry Check, Paprika, Out of Milk | Have | Have | GRO-110, 111, 116 |
| 11 | Low stock goes to the list (suggest then confirm) | C | Pantry Check, Out of Milk | Have | Have | GRO-033, 112; AUT-031 |
| 12 | Use-based prediction ("~n days left") | R | Pantry Check (smart lists from usage) | Have | Have | GRO-115; fed by Diet and Skin |
| 13 | Expiry reminders | C | Pantry Check | Part | Part | Expiry field exists; no alert |
| 14 | Barcode scanning | C | OurGroceries (17M products), Pantry Check | Missing | Missing | Not in Old or New |
| 15 | Voice add (Siri, Alexa, Assistant) | C | AnyList, OurGroceries, Bring! | Missing | Missing | AUT-070 Siri is 'later', off |
| 16 | Home-screen widget | C | AnyList, OurGroceries | Have | Have | Hub Grocery widget (GRO-192) |
| 17 | Watch / lock-screen access | C | AnyList, OurGroceries | Missing | Missing | PWA cannot do OS widgets |
| 18 | Location reminders at the store | R | AnyList, Google Keep | Missing | Missing | Not designed |
| 19 | Online ordering / delivery hand-off | C | AnyList (Walmart, Instacart, Kroger), OurGroceries (Instacart) | Part | Part | Retailer product links only |
| 20 | Local offers and flyers | R | Bring! | Missing | Missing | Regional, Europe-led |
| 21 | Receipt scanning to log prices | R | none of the big names; Splitwise/Monarch do it for money | Missing | Missing | Not designed |
| 22 | Trip completion, rollover decision, trip history | R | none of the leaders | Have | Have | GRO-090-093, 170-175; strongest unique feature |
| 23 | Spending flows to Budget on trip end | R | none (Listonic totals only) | Have | Have | AUT-036 (on today for the two users) |
| 24 | Fixed cycle plan (8-week rotation of staples) | R | none | Have | Have | GRO-051, 052 |
| 25 | Non-food items from Skin join the same list | R | none | Have | Have | GRO-191, AUT-037 |
| 26 | Share one list by link with a non-member | C | OurGroceries, AnyList | Missing | Missing | Not designed; Sharing is two accounts |
| 27 | Import / export (CSV, JSON) and print | C | OurGroceries, AnyList | Missing | Missing | None |
| 28 | AI: build a list from text, voice or photo | R | Listonic, Samsung Food (photo to ingredients) | Missing | Part | Ask or add routes text (rules); AI only on paid, meal plan (AUT-034) |
| 29 | Undo of any change | C | modern apps | Part | Have | Old: Reset week only; New: toast Undo on every change |

## Top 5 missing features, ranked

1. **Barcode scanning**: fastest way to add and to count the pantry; every pantry app and OurGroceries has it; a phone camera in a PWA can do it.
2. **Recipes with ingredients merged into the list**: three of the five leaders are built on it; the New design only covers it through the Diet meal plan.
3. **Aisle / store-section ordering**: the list order is the main in-store time saver (Apple Reminders sorts ~20 sections automatically); today only category pills.
4. **Voice and watch add**: adding while the hands are busy; leaders support Siri, Alexa and watch. The PWA limit means this needs Shortcuts (AUT-070, later).
5. **Expiry alerts and 'use it first'**: pantry value is in not wasting food; the expiry field exists but nothing tells you.

## Manual-entry jobs that could be automated

| Job done by typing today | Could become | How |
|---|---|---|
| Typing a new item | Ask or add / photo / voice | 'buy milk' routes to Grocery; with a barcode or photo it fills the product |
| Entering actual price and quantity | Tick = bought as planned; receipt photo fills the rest | Prefill from the price log; receipt OCR is optional |
| Counting the pantry | Barcode scan or 'Not counted' prompt after a trip | AUT-035 already raises stock when you tick |
| Building the week from the 8-week cycle changes | Suggest-then-confirm after a plan edit | Cycle already generates weeks (GRO-052) |
| Adding recipe ingredients | Meal plan to list (AUT-033) | needs Diet recipes; subtract stock |
| Setting expiry dates | Default shelf life by product type, confirm on arrival | one tap per product |

## Standout features from the wider market

Beyond the named leaders: roundups, indie and newer apps. "Fit" is my judgement for Home Hub (two people, one household, PWA, no bank access today).

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Pantry Check | Smart shopping lists from usage plus auto-filled expiry dates | Lists write themselves from what you use; crowd database fills product data | High: we have use prediction; add expiry defaults |
| Listonic | AI assistant builds list and meal plan from text, voice or photo (vendor's own comparison page, so claims are self-reported) | Removes typing | Medium: fits the Ask or add field on paid plans |
| Samsung Food | Vision AI identifies ingredients from a photo | Photo to pantry | Medium, later |
| Apple Reminders | Groceries list type auto-sorts into about 20 store sections | Zero setup aisle order | High: cheap category-to-section map |
| Bring! | Tap-to-add icon catalogue, urgency labels, loyalty cards, flyer offers | Fast for non-typers | Low-medium: icon catalogue is a design win; offers are regional |
| AnyList | Location-based store reminders; similar ingredients combined; prices for budgeting | Reminds you at the shop | Medium: needs OS location permission in a PWA |
| OurGroceries | Barcode scan against 17M products; share one list by link; MCP server for AI assistants; export to XLSX/JSON | Open and portable | High: scan and export; MCP matches our Claude connector plan (17.10 C) |
| Out of Milk | Dedicated pantry list with low/full stock status | Pantry as a first-class list | Already have (GRO-116) |
| Cozi | Family calendar, chores and meal plan in one app, ingredients to list | Household in one place | Already our direction; confirms the Hub approach |
| Google Keep | Time and location reminders on a checklist | Zero learning | Low |

## What was not checked

- No device or browser test: Old behaviour comes from docs, not from running the app. Offline behaviour of Grocery was not checked.
- Tap counts are estimates from structure.
- The App Store pages summarise paid tiers loosely; Paprika's page fetched was the Paprika 4 listing with 3.x release notes, so Paprika features are from those notes. Bring!'s page did not list premium or widgets.
- The Listonic comparison is a vendor page; used only to find names and ideas.

## Sources

- AnyList features: https://anylist.com/features
- OurGroceries user guide: https://www.ourgroceries.com/user-guide
- Bring! features: https://getbring.com/en/features
- Paprika 3/4 App Store listing: https://apps.apple.com/us/app/-/id1303222868
- Pantry Check: https://apps.apple.com/us/app/pantry-check-grocery-list/id966702368
- Listonic roundup (vendor): https://fpdev.listonic.com/best-grocery-list-apps
- Repo: docs/features/grocery.md, docs/design-system/core-jobs.md section 6, docs/architecture/17-automations-2.md (AUT-012, 020, 030-037), docs/DATA-MODEL.md (DUP-7, DUP-8), docs/PERFORMANCE.md, docs/CHECKS-BASELINE.md
