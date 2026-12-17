# Grocery: what to build next

Written 2026-12-17 by the product manager for Grocery (with Pantry). Inputs: CEO requests, `ratings/grocery.md`, `ratings/market/grocery.md`, `design-system/core-jobs.md` §6, `17-automations-2.md`, `features/grocery.md`.

Effort: **S** = up to 3 days, **M** = up to 2 weeks, **L** = more than 2 weeks. Priority: **Must** / **Should** / **Later**.

---

## 1. Verdict

- Grocery has what no leader has: a pantry with use-based prediction, trip rollover, an 8-week staple cycle, and spending that lands in Budget on its own. Old 5.9, New 7.6 (New is on paper).
- It loses on the basics every list app has: adding an item still means typing, no barcode, no aisle order, no recipes in the list, no voice, no share by link. AnyList (6.7), OurGroceries (6.2) and Bring! (6.0) do these in one or two taps.
- It is also now the **price and stock source for Diet**. The CEO's "plan from what's at home under $50 a day" works only if the pantry is full and the prices are real. Today the pantry is filled by hand. That is the first thing to fix.

---

## 2. Missing, ranked

| # | Feature (one line) | Why it matters | Where it lives | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Fast pantry start**: pick staples from a country starter list (tap "have plenty / some / low"), scan barcodes, photo of a receipt or the fridge. | CEO: plan from what is at home. An empty pantry means an empty plan. | Pantry sheet (widget L), first-run in Diet onboarding | Starter list by country; receipt photo adds items and prices; default shelf life by product type, confirm. | M | Must |
| 2 | **Meal plan builds the list** (AUT-033): ingredients minus stock minus already listed, by store. | CEO plan needs it. AnyList, Paprika, Cozi, Fitia do it. | List header "From my plan", Diet plan sheet | Proposal 2 days before the trip; one tap Add. | S (designed) | Must |
| 3 | **Price book**: last price, average, cheapest store per product. Feeds Diet's money slider. | CEO budget slider needs real prices. | Item sheet, Diet plan, Budget | Filled by ticking bought (price prefilled from last trip, edit only if different). | M | Must |
| 4 | **Add without typing**: tap from recents and catalogue, icons, "Ask or add" for text, voice and photo. | Bring! and AnyList add in one tap. Typing a new item is our worst add job. | Add field at the top of widget L | Text split on commas ("milk, eggs 2"), matched to the catalogue; recents first. | M | Must |
| 5 | **Barcode scan** to add an item or count the pantry; product data from Open Food Facts. | OurGroceries (17M products), Pantry Check. Ranked #1 missing by the rating. | Add field camera button; Pantry sheet | Scan gives name, size, category. First scan asks only for price. | M | Must |
| 6 | **Aisle or store-section order**, learned per store from the order you tick. | AnyList and Apple Reminders sort for you. Biggest time saver in the shop. | Store grouping in widget L | A category to section map at once; then learns your store's order from your ticks. | S to M | Must |
| 7 | **Expiry alerts and "use it first"**, shown to Diet's planner. | Pantry value is not wasting food. Field exists, nothing alerts. | Widget M line, push (installed app), Diet plan | Default shelf life per type; alert 2 days before; Diet plan uses it first. | S | Must |
| 8 | **Receipt photo to prices and stock** (AI, paid). | Fastest way to fill pantry, prices and a Budget expense at once. Monarch, YNAB, Splitwise do receipts. | Finish-trip sheet; Pantry | Photo gives lines, prices, store, total. Confirm. Posts to Budget. | M | Should |
| 9 | **Shop-for-me link** (guest role): a helper opens the list, ticks, cannot see prices, pantry or budget. | OurGroceries shares by link. A parent or helper often shops. | Share sheet | Link expires after the trip. | M | Should |
| 10 | **Export and print** (CSV, print list). | OurGroceries, AnyList. Also a data-rights need. | Settings | One tap. | S | Should |
| 11 | **Voice add** through an Apple Shortcut ("Add milk to Home Hub"). | AnyList, Siri, Alexa. PWA cannot do live voice well. | Shortcut + inbox | Shortcut posts to the list. Needs a proof on a real iPhone. | M | Should |
| 12 | **Recipes merged into the list** (ingredients combined). | Three of five leaders are built on it. | Via Diet recipes and import | Ingredient lines match the catalogue. | M | Should |
| 13 | **Cheapest store hint** per list or item, from the price book. | Saves money without effort. | List header | Split suggestion only when saving is worth the trip. | S | Should |
| 14 | **Food waste log**: what was thrown out, in dollars, from expired stock. | Makes the pantry pay off. | Pantry, weekly card | Expired and not used is logged; confirm. | S | Later |
| 15 | **Undo on every change** (designed). | Basic safety (rating row 29). | Toast | n/a | S | Must |
| 16 | **Offers, flyers, loyalty cards, location reminders, watch and lock screen, delivery hand-off.** | Bring!, AnyList. | Later | A PWA cannot do geofence, watch or lock screen. | L | Later |

Reliability to fix first: the pantry and the catalogue each exist twice (DUP-7, DUP-8), and Diet, Skin and the water link write into the same document. Resolve before adding barcode and receipts, which will write much more.

---

## 3. What we do differently

1. **The list writes itself from the plan and the pantry.** Diet's week of meals minus what is in the cupboard, minus what is already listed, grouped by store, with the cost shown against Budget's food limit.
2. **Prices that learn.** Every ticked item stores what you paid. The price book makes next week's plan and slider more exact, and tells you the cheaper store. No rival feeds a diet plan.
3. **Trip closes the loop.** Finishing a trip restocks the pantry (AUT-035), logs the spend in Budget (AUT-036), and checks the plan's cost against what you spent. No typing in between.
4. **Two people, one trip.** One list, per-person lines for each person's own products, cost split by Budget's rules, and a "who is shopping" link to To-Do and Schedule.
5. **Everything the house buys, in one list.** Food, Skin refills (AUT-037), and cycle staples on the 8-week plan. Nobody else combines them.
6. **Waste in dollars.** Expiry, use-up planning and a waste total tie the pantry to Budget and Diet.

---

## 4. Sharing inside Grocery

| Who | Can see | Can do | Default |
|---|---|---|---|
| Household (two people) | List, pantry, prices | Edit, tick, finish trip | Edit (as today) |
| Partner's own products | Their lines marked private | Request via inbox (AUT-037) | Per line |
| **Helper** (guest link, no account) | The list only | Tick and add notes. No prices, no pantry, no budget. | Off; link expires after the trip |
| **Group** (up to 5, for flatmates) | Shared list; each person's own lines | Add, tick; split goes to Budget | Off. Budget today supports exactly two people (`otherProfile()` hard-coded), so a group needs that fixed first. |
| Buddy, coach | Not useful here | A dietitian with Diet access can see the plan's list only | Off |

---

## 5. AI

Included in the paid app, behind the server door. Rules first.

| Job | What AI does | Fallback with no AI |
|---|---|---|
| Add from text, voice or photo | Turns "stuff for tacos for four" into lines and amounts | Comma and number splitter, catalogue match, recents |
| Receipt reading | Items, prices, store, total | Barcode scan and tick-to-price; type the total |
| Fridge or shelf photo to pantry (later) | Lists what it sees, you confirm | Starter list and barcode |
| Substitutions | Cheaper or in-stock swap that keeps the recipe working | Same category, lower price from the price book |
| Plan to list | Pure rules, never AI (`diet.groceryFromPlan`) | Same |

Guards: AI output is data, checked against the catalogue and amounts before it is saved. Nothing is added to the list or pantry without a confirm. Amount and price ranges are checked.

---

## 6. Risks and limits

- **PWA limits.** Barcode detection is missing in Safari (not verified); ship a small decoder library. No geofence reminders, no lock-screen or watch list, no live Siri. Push needs an installed iPhone app. Offline shopping must work in a shop with no signal.
- **Food data licences.** Open Food Facts is ODbL (credit, share-alike on a shared database) and its photos are CC BY-SA. Credit is missing today (LEG-008). Do not copy retailer product photos or descriptions. Never scrape store sites.
- **Price data.** No free worldwide price feed exists. Prices are your own, then crowdsourced or national averages, always labelled.
- **Receipts are personal.** They can show card digits, loyalty numbers, names. Read the photo on the server, keep only items and totals, delete the photo. Say so before the first use.
- **Allergen and date claims.** "Check the package" on every allergen note. Expiry defaults are estimates, not food-safety advice.
- **Data safety.** Duplicate pantry and catalogue (DUP-7, DUP-8) and shared-document writes are the main risk. The doc grows to about 0.4 to 0.6 MB in two years.
- **Speed.** `apps/grocery.html` is 115 KB raw against an 80 KB budget; the widget sits in a Today page that loads far more than its budget.
- **Delivery and affiliate links** have partner terms and privacy cost. Out of scope until the CEO decides.

---

## 7. Open questions for the CEO

1. **Receipt photo before barcode?** Receipts fill prices, stock and Budget in one step but use paid AI; barcode is free and familiar. My advice: both, receipts first, because Diet's slider needs prices.
2. **Guest links for people without an account** (a parent who shops for you)? It adds a security surface. My advice: yes, tick-only and expiring.
3. **Delivery or retailer hand-off** (AnyList links to retailers): in scope or not? My advice: not now.
