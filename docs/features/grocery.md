# Grocery: feature list

App: `apps/grocery.html` (also called "Provision"; original look; no v2 layer) and Hub widget `assets/grocery-widget.js`. IDs `GRO-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/grocery.md](../system-map/grocery.md).

Notes:
- Data: `apps/grocery-v4/data/` with `modernState` (products, weeks, active week, history), `inventory`, `products`, `purchases`, `priceLog`, `budget`, `extras`, `startDate`, `tripHistory`. Browser keys `hub-active-profile`, `provision-category`. Diet and Skin read and write the same doc.
- An eight-week repeating cycle plus items from named stores; weeks are numbered from a cycle start date. Outside links: retailer product pages (same-day delivery and store sites; see THIRD-PARTY.md).
- Phone/laptop: one responsive layout with sub-tabs; modals for items and products.

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| GRO-001 | Shared (one household list): no profile picker; the active profile is used only for link-outs | Header | none | `init`, `load` | `modernState` | Hub profile for Skin link | Phone and laptop |

## Header and navigation

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-010 | Back to the Hub; open Diet, Skin (with profile) and Gym | Top | "← Home hub", Diet ↗, Skin ↗, Gym ↗ | links | none | Hub, Diet, Skin, Training | Phone and laptop |
| GRO-011 | Six tabs: Overview, Weekly plan, Shop mode, Pantry, Budget, History; Products opens from Pantry | Tab bar | ⌂ Overview, ▦ Weekly plan, ✓ Shop mode, ▣ Pantry, ◔ Budget, ↻ History | `go` | none | none | Phone and laptop |
| GRO-012 | Pantry and Products sub-tabs | Pantry / Products | Pantry, Products | `go('pantry')`, `go('catalog')` | none | none | Phone and laptop |
| GRO-013 | Category pills to filter (remembered) on Overview, Plan, Shop, Pantry, Products | All tabs | category pills | `categoryPillsHtml`, `inCategory`, `itemCategory`, `categoryOf` | browser `provision-category` | none | Phone and laptop |
| GRO-014 | Escape key or tap outside closes a dialog | Whole app | Esc, backdrop | keydown / mousedown handler | none | none | Laptop mainly |
| GRO-015 | Connection state ("Connecting", "Opening Provision", "Connected to Diet") and flush on leave | Whole app | status | `flushNow`, `flushSave`, `hub-flush` message | `modernState` | Hub, Diet | Phone and laptop |
| GRO-016 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Overview

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-030 | "This week" card: week label and dates, progress, and "Start shopping" | Overview | Start shopping | `overviewMainBtn` handler, `go('shop')` | weeks | none | Phone and laptop |
| GRO-031 | Metrics: active planned spend, actually spent, items bought, cycle budget | Overview | metric tiles | `actualCost`, `renderOverview` | weeks, `budget` | none | Phone and laptop |
| GRO-032 | "Coming up" next weeks with View plan | Overview | Coming up, View plan | `renderOverview` | weeks | none | Phone and laptop |
| GRO-033 | Predicted-needs banner: items that will run out, based on use in the last 5 days; "Add all (n)" or add one | Overview | banner, Add all | `predictedNeeds`, `predictUsage`, `addAllPredicted`, `addPredictedToWeek` | `stockLog`, inventory | Diet usage feeds this | Phone and laptop |
| GRO-034 | Overview budget bar | Overview | budget bar | `renderOverview` | `budget` | none | Phone and laptop |

## Weekly plan

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-050 | Choose the week (previous, next, drop-down) with dates | Weekly plan | ←, week select, → | `changeWeek`, `selectWeek`, `weekLabel`, `weekRange` | `activeWeek` | none | Phone and laptop |
| GRO-051 | Set the cycle start date (week 1 begins on this day) | Weekly plan | "Cycle start date" | `changeStart`, `cycleBoundaryDate`, `nextSaturday` | `startDate` | none | Phone and laptop |
| GRO-052 | Each week is generated from the eight-week cycle plus per-store items | Weekly plan | none | `ensureWeek`, `cycleWeek`, `SCHEDULE` | weeks | none | Phone and laptop |
| GRO-053 | Plan list per item: product, store, planned quantity, price, status; remove item | Weekly plan | list rows, ✕ Remove line | `itemRow`, `removeLine`, `renderPlan` | weeks | none | Phone and laptop |
| GRO-054 | Add an item to the week ("What did you buy?"): pick a product, or "Something new (not in the catalog)" with name and store; quantity, unit price, optional "Bought a different brand instead?" | Weekly plan | + Add item, product, quantity, Add item | `openAddItem`, `addItem`, `addToWeek` | weeks | none | Phone and laptop |
| GRO-055 | Totals: planned cost per store and overall | Weekly plan | totals | `renderPlan`, `planTotals` | weeks | none | Phone and laptop |
| GRO-056 | Reset week (clear purchased amounts) | Weekly plan | Reset week | `resetWeekData` | weeks | none | Phone and laptop |
| GRO-057 | Finish trip (review and complete) | Weekly plan | Finish trip | `openCompleteTrip` | weeks | none | Phone and laptop |
| GRO-058 | Store-coded rows (one tag per store) with product links | Weekly plan | store tags, link | `itemStore`, `lineStatus` | products | Retailer sites | Phone and laptop |

## Shop mode

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-070 | Tick items as you buy them (✓), see "Spent · n of m bought" | Shop mode | ✓ buttons, header | `shopToggle`, `renderShop`, `logPurchase` | weeks, `purchases` | none | Phone mainly |
| GRO-071 | Enter actual quantity and unit price per item | Shop mode | quantity, Unit price | `logPurchase` | `purchases`, `priceLog` | none | Phone and laptop |
| GRO-072 | Item status shown per line (needs, partly bought, bought) | Shop mode | status chip | `lineStatus` | weeks | none | Phone and laptop |
| GRO-073 | Purchase raises inventory and records prices | Shop mode | none | `logPurchase`, `logCounts` | inventory, `priceLog` | Diet pantry reads stock | Phone and laptop |
| GRO-074 | Category and store filtering in shop list | Shop mode | pills | `inCategory` | none | none | Phone and laptop |
| GRO-075 | Finish trip: review decisions and complete | Shop mode | Finish trip, Review trip | `openCompleteTrip`, `finishTrip` | weeks, `tripHistory` | none | Phone and laptop |

## Finishing a trip and rollover

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-090 | Remainder review for items not fully bought: choose per item what rolls over (Move quantity, destination week) | Complete trip dialog | Some items weren't fully bought, Choose what rolls over, Move quantity, Destination | `openRollover`, `applyRollover`, `rollAll` | weeks | none | Phone and laptop |
| GRO-091 | Move all to next week, or Drop all leftovers | Complete trip dialog | Move all to next week, Drop all leftovers | `rollAll` | weeks | none | Phone and laptop |
| GRO-092 | Confirm: "Complete trip with these decisions" or "Move selected remainder"; creates a permanent history record | Complete trip dialog | Complete trip with these decisions | `finishTrip` | `tripHistory` | none | Phone and laptop |
| GRO-093 | Completed week marked "This week is complete." | Shop mode | message | `renderShop` | weeks | none | Phone and laptop |

## Pantry (inventory)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-110 | Inventory: how much of each product you have, with location and expiry, status (Low, Finished) | Pantry | list, Inventory | `renderPantry`, `ensureProductDetail` | `inventory` | Diet Pantry reads this | Phone and laptop |
| GRO-111 | Edit on-hand amount, location and expiry per product; "Not counted · I have it" marks an untracked product as a full package | Pantry | On hand, Location, Expiry, Not counted · I have it | `pantryChange`, `pantryAssumeFull`, `pantryStatus`, `pantryFull` | `inventory` | Diet | Phone and laptop |
| GRO-115 | Per-product forecast "~n d left at current use" with a warning when it runs out before the next trip; predicted-needs banner also on Pantry | Pantry | forecast text, banner | `predictUsage`, `predictBannerHtml` | `stockLog` | Diet | Phone and laptop |
| GRO-116 | Status steps Full, 75%, Half, 25%, Low, Finished | Pantry | status chip | `pantryStatus` | `inventory` | none | Phone and laptop |
| GRO-112 | Add low stock to the week's list | Pantry | Add low stock to week | `addLowStockToWeek` | weeks | none | Phone and laptop |
| GRO-113 | Stock use logged by Diet and Skin (usage log used for predictions) | Background | none | `logStockUse`, `baselineSnap` | `stockLog` | Diet, Skin | Phone and laptop |
| GRO-114 | Skin refills and Diet restocks write into the same inventory | Background | none | `mergeRemote`, `load` | `modernState` | Diet, Skin | Phone and laptop |

## Products (catalog)

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-130 | Product catalog by category with prices and store | Products | list, category pills | `renderCatalog`, `productInCategory` | `products` | none | Phone and laptop |
| GRO-131 | New or edit product: name, category, store, unit as sold, package size exactly as sold, default price, quantity as sold, package note, serving unit (as logged in Diet), nutrition per 1 serving unit, product link, location, expiry | Product dialog | + Product, Edit, fields, Save product, Cancel | `openProduct`, `saveProduct`, `migrateCatalog`, `emptyMacros` | `products` | Diet (ingredient link), Skin | Phone and laptop |
| GRO-132 | "How you log it in Diet" and "No nutrition yet" hints so Diet foods link to a product | Product dialog | text | `ensureProductDetail` | `products` | Diet | Phone and laptop |
| GRO-133 | Delete a product | Product dialog | Delete product | `deleteProduct` | `products` | Diet | Phone and laptop |
| GRO-134 | Built-in starting products for both people (food and skincare) migrated on load | Background | none | `migrateOld`, `migrateCatalog`, `baseKindOf` | `products` | Skin | Background |

## Budget

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-150 | Weekly target amount for the eight-week cycle | Budget | Weekly target field | `setBudget` | `budget` | none | Phone and laptop |
| GRO-151 | Budget metrics: total spent, trips completed, average per trip, cycle budget | Budget | metric tiles | `renderBudget` | `tripHistory`, `budget` | none | Phone and laptop |
| GRO-152 | Planned versus actually purchased per week ("Weekly spend") | Budget | week bars | `renderBudget` | weeks | none | Phone and laptop |
| GRO-153 | Recent purchases log | Budget | list | `renderBudget`, `purchaseLog` | `purchases` | none | Phone and laptop |
| GRO-154 | Hub Budget Insights use Grocery spend | (Hub) | none | `grKick` | `budget` | Hub | See widgets.md |

## History

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-170 | Completed trips list with date, totals and metrics | History | Completed trips, cards | `renderHistory` | `tripHistory` | none | Phone and laptop |
| GRO-171 | Search trips by product or week | History | "Search by product or week…" | `filterHistory` | none | none | Phone and laptop |
| GRO-172 | View a trip's decisions ("View decisions (n items)"), View week | History | View decisions, View week | `viewHistoryWeek` | `tripHistory` | none | Phone and laptop |
| GRO-173 | Refresh a record from the current week data | History | Refresh record | `refreshHistoryRecord` | `tripHistory` | none | Phone and laptop |
| GRO-174 | Delete one trip record (resets that week) or clear all history (confirms) | History | Delete record, Clear all history | `deleteHistoryTrip`, `clearHistory` | `tripHistory`, weeks | none | Phone and laptop |
| GRO-175 | "No trips match that search" and "Complete a shopping trip to build permanent history" empty states | History | text | `renderHistory` | none | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| GRO-190 | Diet pantry: stock, restock, "running low" popup adding items to this week's list | (Diet) | none | `addProductsToGroceryList`, `restockGroceryProduct`, `trackPantryConsumption` | `modernState` | Diet | See integrations.md |
| GRO-191 | Skin sends items to the Grocery list and syncs refills | (Skin) | none | `sendItemToGrocery`, `syncGroceryRefills` | `modernState` | Skin | See integrations.md |
| GRO-192 | Hub Grocery widget lists and ticks items | (Hub) | none | `grocery-widget.js`, `grKick` | `modernState` | Hub | See widgets.md |
| GRO-193 | Schedule auto "Grocery run" block links here | (Schedule) | none | `autoConfig.groceryOn` | `autoConfig` | Schedule | See integrations.md |
