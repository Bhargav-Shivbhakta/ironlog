# Diet: what to build next

Written 2026-12-17 by the product manager for Diet (with Water and Cook together). Inputs: CEO requests, `ratings/diet.md`, `ratings/market/diet.md`, `design-system/core-jobs.md` §2, `architecture/10-ai.md`, `17-automations-2.md`, `LEGAL.md`, and the Diet code (`assets/diet-core.js`, `apps/diet.html`).

Effort: **S** = up to 3 days, **M** = up to 2 weeks, **L** = more than 2 weeks. Priority: **Must** / **Should** / **Later**.

Data-source facts marked "verified" were read from the official page on 2026-12-16/17. Facts marked "not verified" come from memory or were not found. Check them before anything is promised.

---

## 1. Verdict

- The CEO is right: for a new person "nothing is there". There is no onboarding, no target calculation, no plan that builds itself, and no price or place awareness. Goals are typed numbers (default 2000 kcal, 120 g protein). The only formula in the code is a body-energy readout (`C.bmr`, three activity levels) that is not used to set targets.
- Today Diet is a good logger for two people who typed their plans in by hand. MacroFactor (7.2) adapts targets weekly. Fitia (7.1) builds a plan, a grocery list and logs by photo and voice. We score 5.6 Old, 6.9 New (New is on paper only).
- Our win is not a bigger food database. It is the plan nobody else can make: built from Grocery's pantry and real prices, kept under Budget's food limit, for two people cooking one pot. That has to ship first, and onboarding has to make it feel finished in under two minutes.

---

## 2. Missing, ranked

Every CEO request for Diet is in rows 1 to 8. The deep dives below the table say how each one works.

| # | Feature (one line) | Why it matters | Where it lives | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Onboarding and target calculator**: weight, goal weight, height, age, sex for the formula, activity, pace. Gives kcal, protein, fat, carbs and a goal date range. | CEO. Without it a new person has an empty app. | App screen (first run, 6 short screens), result card in the Diet widget L | Prefills from Training check-in, Health bridge, locale (units, country). One tap "Looks right". | M | Must |
| 2 | **Weekly adaptive targets**: trend weight + intake give a proposed new target. | Rival standout (MacroFactor). Keeps targets right with no guessing. | Weekly card in widget L and a sheet; rules in `diet-core` | Runs Sunday night, shows one proposal, one tap Accept. Never changes targets alone. | M | Must |
| 3 | **Plan from what is at home**: week of meals that uses pantry stock, expiring items first. | CEO. Our one-of-a-kind link (Grocery pantry). | Plan sheet (widget L), plan screen in app | Reads Grocery stock and expiry. Builds on its own after onboarding and every week. | L | Must |
| 4 | **Daily budget slider** ("$50 a day"): plan cost stays under it. Reads Budget food limit and Grocery prices. | CEO. Money is the main reason people eat badly. | Slider in onboarding, Plan sheet and Diet settings | Starting value from Budget's Groceries limit ÷ days. Prices from what you paid. Shows lowest possible cost. | L | Must |
| 5 | **Cuisine, culture and likes profile**: cuisines, diet pattern (vegetarian, halal, vegan and so on), allergies, dislikes, like/dislike taps, cooking time. | CEO. A plan people will not eat is worthless. | Onboarding screen 4, Diet settings, Like button on every planned meal | Learns from Ate it, Skip and Swap. No form after the first run. | L (the recipe content is the work) | Must |
| 6 | **Location-aware foods and prices**: country packs of local staples, names and typical prices in local currency. | CEO. A plan with foods you cannot buy is useless. | Data packs (`locales/packs/`), used by plan and slider | Country from device and household. City or store picked once. | L | Must |
| 7 | **AI plan building, adjusting and swaps** (paid). | CEO. Handles free-text asks, new recipes, explanations. Rules plan is the fallback. | Plan sheet: Build, Adjust, Swap | One tap Swap shows 3 options; Accept or no. Weekly proposal waits for approval. | M | Must |
| 8 | **Photo and voice logging**: plate photo or spoken meal, then confirm. | CEO. Every leader has it (MFP, MacroFactor, Fitia, Lose It). | Log sheet, widget camera button, voice button | Photo gives items and amounts as sliders. Confirm or fix. | M | Must |
| 9 | **Plan to Grocery list** (AUT-033): ingredients minus pantry, grouped by store. | Rating gap. Fitia has it today. | Plan sheet button, Grocery widget | List appears 2 days before the trip as a proposal. One tap Add. | S (designed) | Must |
| 10 | **Always-full Today**: never an empty screen. If there is no plan, one big "Build my plan" button. If no goal, onboarding resumes. | CEO verdict. | Diet widget S/M/L, app home | Plan auto-builds after onboarding. | S | Must |
| 11 | **Server food store**: USDA FoodData Central + Open Food Facts, cached, plus our own staples set per country. Full micronutrients. | Rating gap rows 1 and 11. | Server, Log sheet search | Barcode and search fill nutrients. No typing a label. | M | Must |
| 12 | **Fix what is broken**: the Habits tab file is missing (404 on every load); 7 tabs on laptop; emoji icons. | Rating M3, M7. Honest first impression. | App | n/a | S | Must |
| 13 | **Health sync** (Apple Shortcuts bridge first): weight, steps, workouts feed targets. | CEO decision. Makes row 2 work without typing weight. | Settings, server | Daily run from a shortcut. Needs a real iPhone proof first. | M | Should |
| 14 | **Eating out and unplanned food by AI estimate**, labelled as an estimate. | Fitia and MFP do. We have "Ask AI" with the user's own key. | Log sheet | Name or photo gives estimate. Confirm. | S | Should |
| 15 | **Fasting timer** (eating window). | Cronometer, Lose It. Cheap. | Widget M, sheet | Window follows meal times. | S | Should |
| 16 | **Recipe import from a web page** (ingredients only). | Removes the slowest typing job. | Recipes screen | Paste a link. Ingredients are matched to foods. | M | Should |
| 17 | **Weekly review card**: how the week went (plan followed, cost vs slider, protein hit), and what changes. | Guidance, not records. | Widget L, Sunday | Built from data. | S | Should |
| 18 | **Partner poke and "cook this too"** (send a meal to the partner's plan). | Fits two-person home. WaterMinder pokes. | Meal sheet | One tap. | S | Should |
| 19 | **Report export (PDF)** for a dietitian or doctor. | Cronometer. Needed for the coach role. | Settings | One tap. | S | Should |
| 20 | **Water drink types**, GLP-1 or medication log, community. | Market has them. | Later | | M | Later |

Skip for now: a medication or GLP-1 log. It invites medical claims. Add it only if one of you asks.

### 2.1 Onboarding: what we ask and how the targets are calculated

Rule: confirm, don't enter. Prefill everything we already know. Six screens, about 60 seconds, skippable. Each screen has a plain reason line ("We use this only to work out your calories").

| Screen | Asks | Prefilled from | Notes |
|---|---|---|---|
| 1 Body | Weight, height, age (birth year), sex "for the calorie formula" (Female, Male, Prefer not to say = average of both) | Training check-in, Health bridge, device units | Units follow locale (kg/lb, cm/ft-in). |
| 2 Goal | Lose, keep, gain. Goal weight. Pace slider (kg or lb per week) with the **goal date shown as a range**. | none | Pace is capped by the safe limit. Above it the slider stops with a short reason. |
| 3 Activity | Four plain choices (mostly sitting, on my feet, active job, very active) plus "use my steps and workouts" later | Training plan, Health | Training days are handled by AUT-040, not by this choice. |
| 4 Food | Cuisines, diet pattern, allergies, dislikes, 12 like/dislike taps, cooking time, meals per day | Locale, country | See 2.4. |
| 5 Home and money | Country and city, people who eat together, "use my pantry", food money per day (slider) | Country from device, Budget food limit, Grocery pantry | See 2.3. |
| 6 Review | "Your day: 2,150 kcal, 140 g protein, about $11 a day. Plan for the week is ready." Why-this-number link. | all | Accept builds the week. |

**The calculation (rules version, no AI, works offline):**

1. **Resting energy:** Mifflin-St Jeor, `10 × kg + 6.25 × cm − 5 × age + 5` (male) or `− 161` (female). The code already has this (`C.bmr`). For "prefer not to say" use the midpoint (−78).
2. **Daily burn:** resting energy × an activity factor (1.2, 1.375, 1.55, 1.725, 1.9). Today the code has only three factors (1.2, 1.35, 1.5); extend it.
3. **Goal adjustment:** about 7,700 kcal per kg of body weight, so a 0.5 kg per week pace is about 550 kcal below burn per day. Gain works the same way upward at a gentler pace.
4. **Limits (in code, not in a prompt):** a calorie floor and a maximum loss rate in `nutrition/logic/limits.js`, as `10-ai.md` already plans. The numbers are set with the legal lead (T-503, T-507). I do not set them here. Adults only. The same limits bind AI and a coach.
5. **Macros:** protein from body weight (start near 1.6 g per kg, to confirm with the legal lead and a registered dietitian reviewer), fat about 25 % of kcal, carbs the rest.
6. **Goal date:** show a range ("around March to May") from pace, never one date.

Worked example (made up, not a real person): 80 kg, 175 cm, age 30, male, light activity. Resting 1,749. Burn about 2,405. Lose 0.5 kg a week gives 1,855 kcal, 144 g protein, 52 g fat, 203 g carbs. The screen shows the arithmetic in one line so it is not a black box.

### 2.2 How targets adapt every week

Needs at least 3 weigh-ins and 5 logged days in the week. Until then the formula stands, and the card says "Two more weeks of logging and I can tune this."

1. Smooth the weight (trend, already DIET-162). Compute the trend change over the last 14 days.
2. Estimate real burn = average eaten − (trend change in kg × 7,700 ÷ days).
3. Propose a new target = real burn ± the goal offset.
4. **Damp it:** move at most about 100 to 150 kcal a week, never below the floor, never above the safe pace.
5. Show one card: "Update 1,855 → 1,780? Why". Accept, Keep, or Ask AI. Nothing changes without a tap.
6. If the proposal would go below the floor, do **not** cut. Offer three choices: keep the target, move the goal date, or add activity.

Example: eaten 1,900 average, trend −0.2 kg in 14 days gives real burn about 2,010, lower than the formula's 2,405. The pace is slower than hoped. The card offers a later goal date first, not a deeper cut.

Honest limits: logging errors are larger than most people think; water and salt move the scale; one missed week makes it noisy. The card shows its confidence ("low: 6 logged days"). Training days still get their own target (AUT-040).

### 2.3 Plan from what is at home, under a daily money limit

**Inputs:** targets (2.1), Grocery pantry (amount, expiry), prices (see below), diet pattern, allergies, dislikes and likes (2.4), cooking time, how many people eat (Cook together gives each person their own portion), Budget food limit.

**Output:** a week of meals, a shopping delta (what to buy), and two costs:

- **New spend per day** = what you must buy. This is what the slider limits.
- **Full cost per day** = new spend + pantry items used, valued at the price you paid. Shown small so the pantry feels like savings.

**How the rules planner works (on the device, under 2 seconds, offline):**

1. Filter recipes by pattern, allergies and dislikes. Allergy and pattern filters are hard rules.
2. Score recipes: likes, variety, time, and a use-up bonus for pantry items near expiry.
3. Pick meals per day by greedy search with local swaps until kcal and protein land inside a band (about ±5 %) and new spend fits the slider.
4. Prefer "cook once, eat twice" (our big-pot yield tools) because it is cheaper and less work.
5. Subtract stock, group the rest by store (AUT-033), and show cost per meal.

**The slider:**

- Range runs from the **cheapest plan that still meets the targets in your place** to "no limit". The low end is shown ("lowest here: about $9 a day") so the slider is never a lie.
- Switch: per person, or household total.
- Starting value: Budget's Groceries limit ÷ days in the month, less eating-out spend. One tap to accept.
- Hard safety rule: **money never lowers calories below the floor.** If the slider is too low, the plan keeps calories and protein, uses cheaper foods, then says "I can't meet your protein for $6 a day here. Closest: $8" with choices. It never quietly underfeeds.
- Closed loop: Grocery trips log real prices (`priceLog`). Budget logs real spend. The plan then learns your real cost per meal and says so.

**Where prices come from, best first (each price shows its source):**

1. What you paid (Grocery `priceLog`, receipt photo). Best and private.
2. Open Prices for a barcode near you (crowdsourced, sparse; see 2.5).
3. A country pack of typical staple prices (our data; see 2.5).
4. An AI estimate, always labelled "estimate".

Honest promise: prices are estimates until you have shopped twice. Do not publish an accuracy figure until we have measured one against real receipts.

### 2.4 Cuisine, culture and likes

- **Cuisines:** pick up to 3 from the launch list (CEO decides, Q1). Each cuisine pack = recipes, ingredient names and local aliases (for example aubergine, brinjal, eggplant), and typical meal times and shapes (a thali, a breakfast with rice, a sandwich lunch).
- **Pattern:** vegetarian, vegan, pescatarian, halal, kosher, no pork, no beef, Jain, gluten-free, lactose-free and "none". Treated as hard filters. We never guess a person's culture or religion from their name, place or photo. They choose.
- **Fasting and festival days:** opt-in only (Ramadan, Navratri, Lent and others) using Calendar's regional festival packs. The plan moves meal slots (for example pre-dawn and sunset meals). No health claims, and a note that nothing here replaces advice from a doctor for anyone who is unwell or pregnant.
- **Likes:** 12 quick taps in onboarding ("would you eat this?"), then every meal has Like and Not for me. Planned Ate it counts as a like, Skip counts as a mild dislike, Swap counts as a stronger one. No typing.
- **Content:** we write our own recipes (ingredient lists and amounts are facts; copied recipe wording is not ours). Plan for about 150 recipes at launch (about 40 per cuisine for 3 to 4 cuisines), each with ingredients mapped to one shared ingredient list so pantry and prices can match them. This is the largest hidden cost of the feature.
- **Photos:** no stock or web photos of dishes. Use drawn icons, or the person's own photos.

### 2.5 Food and price data: what we can really use

**Nutrition data**

| Source | What it gives | Licence and cost | Coverage | Honest take |
|---|---|---|---|---|
| **USDA FoodData Central** (verified) | Foundation foods, SR Legacy, FNDDS, US Branded foods | Public domain (CC0). Free API key. Default 1,000 requests per hour per IP. USDA asks for credit. | US foods and US branded products | Best free, reliable base for staples and nutrients. Not global. Cache it on our server so the limit never matters. |
| **Open Food Facts** (verified, already used) | Packaged products by barcode, ingredients, label values | Open Database Licence (ODbL): credit it, share-alike on a database we share. Product photos are CC BY-SA. | Over 4 million products; contributors in 180+ countries (a 2022 figure for countries; 2025 count not given) | Our worldwide barcode answer. Crowdsourced: quality varies, so keep the "verify against the package" label. Legal (T-507) must confirm what we may cache and show. |
| **National tables** (not verified) | Staple foods per country: UK, Canada, Australia and New Zealand, India, and others; FAO/INFOODS lists the world's tables | Mostly open or government licences; each differs | Per country | Needed for local staples that USDA lacks. Check the licence per table before use. |
| **FatSecret Platform** (verified) | Food search, recipes, diary API. Barcode, autocomplete, images on Premier. | Basic is free but **US dataset, English only, 5,000 calls a day, attribution required, no barcode**. Premier Free for startups under US$1M revenue and funding. Premier price on request, **62+ country datasets**, 26 languages, no attribution. | US free; worldwide only paid | Realistic paid route if we need restaurants and brands worldwide. Ask for a quote. Not needed to start. |

**Price data**

There is no free, licensed, worldwide supermarket price feed. Say so plainly.

| Source | Gives | Licence and cost | Honest take |
|---|---|---|---|
| **Your own prices** (Grocery `priceLog`, receipts) | Real prices at your store | Ours, private | Best data, and the one no rival has. |
| **Open Prices** by Open Food Facts (verified: it exists, ODbL, has an API; coverage and counts not found) | Crowdsourced shelf and receipt prices by barcode | ODbL | Likely thin outside a few countries. Use as a bonus, never a base. |
| **Government price statistics** (not verified) | Average prices or food-cost plans by country (for example US government food cost data, national statistics offices, Eurostat) | Usually open | Good for a country pack of typical staple prices. Refresh each year. Check each licence. |
| **Retailer APIs** (not verified; for example a US grocer's developer API) | Store prices | Per-retailer terms | Only where a retailer offers a licensed API. **Never scrape store websites.** One country at a time. |
| **Paid price indexes or ingredient price estimates** (not verified; Numbeo, Spoonacular's price estimate) | City-level price levels, US recipe cost estimates | Paid | Check coverage and terms before relying on them. |
| **AI estimate** | A guess for anything else | Our AI cost | Always labelled. Never the base of a promise. |

**What is honest to promise**

| We can promise | We must not promise |
|---|---|
| A starting target from a standard formula, with the arithmetic shown | That the target is right for your body or your health |
| Weekly changes that are small, limited, and need your tap | Weight loss, or a date |
| A plan that uses what you said is at home and avoids what you said you avoid | Allergen safety (always "check the package") |
| A plan under your money limit using your own prices where we have them | Price accuracy in a place where we have no pack, or before you have shopped |
| Nutrition numbers from named sources, with estimates labelled | That a photo or voice estimate is exact |
| Launch in a few countries with real packs; others get "your prices and national averages" | Worldwide coverage on day one |

No medical claims anywhere: no "treats", "cures", "prevents", no condition-specific plans (diabetes, kidney disease, pregnancy, eating disorders). Those get the safe path in `10-ai.md` §10.6: general information and "talk to a professional".

### 2.6 Photo and voice logging

- **Photo:** tap the camera in the widget or Log sheet. The photo goes to our AI door (not the user's own key). It returns items and portion guesses. The screen shows each item with a slider for amount and a "wrong item" tap that searches. Confirm logs it. Everything is labelled "estimate". Target: 2 taps and a glance.
- **Photo now, log later:** save the photo to the diary as a memo and finish later (MyFitnessPal's Photo Upload idea). Works with no AI.
- **Voice:** say "two eggs and toast and a coffee with milk". Speech to text, then parse to items, then the same confirm sheet. iPhone web apps are poor at live speech recognition (not verified); the fallback is the keyboard's own dictation button into the same text box.
- **Label photo and barcode:** server-side now (replacing the user's own Gemini key, DIET-105 and 107).
- **Cost:** photos and parsing run on the small model in `10-ai.md` (Haiku 5.5, $0.10 in and $0.50 out per million tokens). A photo is probably well under one cent. Image token counts are not measured; measure before pricing.
- **No AI fallback:** barcode, search, recents, saved meals, Copy previous day, quick numbers, and "photo as memo".
- **Privacy:** only the photo is sent, no name or other fields. Delete the photo from the server once parsed unless the person saves it. AI is off until the person turns it on once with a plain explanation (`10-ai.md` §10.6).

---

## 3. What we do differently

1. **A plan built from your pantry.** Grocery knows what is in the cupboard, with amounts and expiry. The plan uses what expires first and only buys the gap. No rival has a pantry.
2. **A plan under Budget's food limit, with your own prices.** The slider starts from Budget's Groceries limit. Grocery trips log what you really paid. Next week's plan is priced on that. The plan, the list and the spending are one loop, with no typing between them.
3. **Two people, one pot.** Cook together turns one plan into two portions at two targets, one shopping list, one cost split by Budget's split rules. Fitia's family plan can overwrite a plan; ours keeps one per person.
4. **Training and weather aware.** Workout days raise targets (AUT-040). Hot days and workouts raise the water plan (AUT-042). Training check-ins feed the weekly adjustment, so weight is not typed twice.
5. **Money never cuts calories.** Cost pressure removes variety and brand, not food. Written into code as a limit, and said in the app.
6. **Culture-first, not an afterthought.** Cuisine packs, local ingredient names, opt-in festival and fasting days from Calendar. Rivals mostly offer one Western food list with a language setting.

---

## 4. Sharing inside Diet

Built on the household levels (none, view, edit per kind of data) in `02-layers-engines.md`.

| Who | Can see | Can do | Default |
|---|---|---|---|
| Partner (household) | Plan, recipes, pantry. Diary at the level chosen. | Cook together uses their targets. "Cook this too" sends a meal. | Plan and recipes: edit. Diary and weight: **view only if chosen**. |
| **Buddy** (one person) | Streak, "followed plan %", water. **Not calories, not weight, unless shared.** | Poke, cheer | Off. Opt-in both ways. |
| **Group** (up to 5) | Shared recipe book and a habit challenge (logging days, water, protein hit). **No weight or calorie leaderboard.** | Add recipes, join challenge | Off. |
| **Coach or dietitian** (a human) | Plan, diary summary, weekly cards. Weight only if shared. | Suggest or set targets and plan (inside the safety limits), comment | Off. Time-limited invite, one-tap revoke. |

Why no calorie or weight sharing with buddies: it can harm people with a bad relationship with food. Make it opt-in by the owner, per kind, and easy to turn off. We provide the access; we do not claim the coach is qualified.

---

## 5. AI

Included in the paid app, behind the one server door (`10-ai.md`). Rules build the plan; AI adds what rules cannot.

| Job | What AI does | The rules version (no AI, free plan, offline, or cap reached) |
|---|---|---|
| Build plan (`diet.mealPlan`) | Free-text asks ("no oven this week", "more fish"), new recipes in the chosen cuisine, short reasons per meal | Planner in 2.3 from the recipe library |
| Swap (`diet.swap`) | Three options with near macros, cost no higher, uses pantry | Same food group, nearest macros and cost from the library |
| Adjust weekly | Explains the proposal in plain words | Rules in 2.2 and a fixed sentence |
| Photo, voice, label, restaurant estimate | Items and portions | Barcode, search, recents, quick numbers, photo as memo |
| Weekly review | Short summary and one suggestion | Template sentences |
| Recipe import | Cleans messy ingredient lines | Pattern matcher, user fixes |

Guards (`10-ai.md` §10.6): the model never sets a number alone. Our code recomputes macros and cost from ingredients, applies the calorie floor and loss limit, and rejects anything outside. Eating-disorder and under-age checks run before the model is called. Model output is treated as data, never instructions. Every health screen keeps the line "Estimates, not medical advice".

---

## 6. Risks and limits

- **Health claims and safety.** No medical claims, no condition plans. Floors and limits in code. Eating-disorder signals get a fixed gentle message and no plan. Needs the legal lead's numbers (T-503, T-507) and a registered dietitian reviewer before launch. Apple's App Store review is stricter for health and diet apps; the App Store readiness task must cover it (not verified here).
- **Health data privacy.** Weight, goal weight, diet pattern and religion-linked choices (halal, kosher) are sensitive. Explicit consent (EU special category). Stored in the person's account only. Account deletion must remove it. **The repo is public:** `assets/bhargav-plan.js` is a named personal plan with phases and targets. Check it before public launch and move personal data out.
- **Food data licences.** ODbL (Open Food Facts): credit it, share-alike rules; LEGAL says credit is missing today (LEG-008). CC BY-SA photos. USDA credit. FatSecret needs attribution on free tiers and has a country limit. Recipe wording from websites is copyrighted: import ingredients only.
- **Price data licences.** No scraping of stores. Retailer APIs have their own terms. Government statistics need a licence check per country.
- **Accuracy.** AI portion estimates and restaurant food can be far off (not measured). Crowdsourced barcode data has errors. Label it, let the person fix it.
- **PWA limits.** Camera works through the file picker. Browser barcode detection is missing in Safari (not verified); use a small decoder library. Live speech is unreliable in iPhone web apps. Push reminders work on iPhone only for an installed app. Apple Health needs the Shortcuts bridge or a native app. The planner must run offline from cached packs.
- **Free-tier AI.** Today's Gemini key sends photos to a free tier where reviewers may read them (LEGAL). Move to the server door before promoting photo logging.
- **Content cost.** Recipes and country packs are the long pole, not the code.
- **Under 18.** Diet and training AI need an adult account.

---

## 7. Open questions for the CEO

1. **Which cuisines and countries launch first?** Pick up to 4 cuisines and 2 to 3 countries. They set the recipe writing, ingredient names, and price packs.
2. **Pay for a food and price source, or start free?** Free start: USDA, Open Food Facts, our own country packs, your own prices (labelled estimates). Paid: a FatSecret Premier quote for worldwide brands and restaurants. My advice: start free, ask for the quote now so you know the number.
3. **Safety stance:** may a person choose a goal weight that is underweight, and may a buddy ever see calories? My advice: the app refuses goals below a healthy range and a pace above the limit, and buddies never see calories or weight by default.
