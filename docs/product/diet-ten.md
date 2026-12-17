# Diet: the spec for a 10

Written 2026-12-17 for the CEO direction "reach 10 on every metric; paid is fine". Covers Diet with Water and Cook together. Builds on `diet-next.md` (rows named N1 to N20 below), `ratings/diet.md` (rows named R1 to R35), `ratings/METRICS.md` and `ceo-requests-2026-12-17.md`. Nothing here is built.

Effort: **S** up to 3 days, **M** up to 2 weeks, **L** more. **[Native]** = needs the iPhone/Android wrapper. Facts marked *(not verified)* come from memory and must be checked before they are promised. Money figures are my estimates, not quotes.

---

## 1. What a 10 feels like

- **7:05.** The phone shows one card: "Breakfast: oats, banana, 2 eggs. Ate it?" She taps once. Water was already counted from her bottle taps; the card said "on pace".
- **12:40.** At a café she did not plan for. She opens the camera on the widget, shoots the plate, sees "Chicken wrap, side salad, about 640 kcal" with two sliders. She taps Confirm. Total: 2 taps, 6 seconds, no typing.
- **16:00.** Her scale and watch sent weight and a workout overnight. Nothing was typed. Training day, so her target is 150 kcal higher. The card says so.
- **Sunday.** One card: "Update 1,855 to 1,780? Low confidence: 6 logged days." One tap Keep or Accept. Next to it: "Your week is ready. $38 to buy, uses what expires on Tuesday." She taps Add to Grocery.
- **Evening.** Both people cook one pot. Each sees their own portion in grams. His portion is bigger. The leftovers are planned for lunch.
- She has never filled a form since the 60-second start. The week's food cost came in under her daily limit and the app says so.

---

## 2. Per metric: what makes it 10

Today's New score is from `ratings/diet.md`. "Gap" is what the plan in `diet-next.md` still leaves open.

### M1 Feature completeness (today New 6.4)

**10 means:**
- 35 of 35 rows in the rating's list are Have, or removed from the list with the CEO's written OK (only R33 GLP-1 and R35 community are candidates; see Q3).
- All 20 N-rows below are Have, plus the extra rows in section 3.
- Re-rating by a fresh analyst against a **new** market scan (done within 30 days before launch) finds 0 Missing common features.
- Our own edge rows (pantry plan, price slider, cook together, workout-day targets) are Have and demonstrable in 60 seconds each.

**Gap:** N1 to N20 are designed, not built. Not in `diet-next.md`: label-quality micronutrients (95), restaurant database, drink types, fasting, supplement log, PDF report, write-back to Health, a rebuilt Habits tab.
**Work:** build section 3 in the order of section 3's phases.

### M2 Automation (today New 7.0)

**10 means:**
- At least **95%** of core jobs need no typing (today about 31 of 40). Every daily job is 100%.
- Typing is allowed only for: a brand-new custom recipe name, free-text asks to the AI, and an exact number the person *chooses* to override.
- Measured in a 14-day log of the two owners: **at least 90% of food entries** come from plan, photo, barcode, recents or voice. At most 10% typed.
- Weight, steps and workouts arrive with **0 typed values** when a Health bridge or scale is connected.
- Targets update weekly with **one tap**, never by typing.

**Gap:** unplanned food, label values, cooked weight, custom water, weight and steps are all typed today.
**Work:** photo and voice (N8), Health bridge (N13), barcode and server food store (N11), bottle presets for water, smart-scale cook weight **[Native]** or a typed-once yield default.

### M3 Ease of use (today New 7.0)

**10 means:**
- Every daily job is **1 tap** from the Hub widget or **2 taps** from Today: Ate it, log water, photo log, see what is left today, see tonight's cook plan.
- Unplanned food: **at most 3 taps** with the camera, **at most 4** by search from recents.
- A new person reaches a finished plan in **under 90 seconds**, 6 screens, each with a plain reason line.
- Never an empty screen (N10). **0** unlabelled icons. **0** dead tabs. Phone has 4 bottom tabs at most; laptop does not show 7 tabs.
- 5 first-time users in a test: **5 of 5** log a meal with no help.

**Gap:** 14 Diet jobs are "Missing" in the mockup; 7 tabs on laptop; the 404 Habits tab.
**Work:** finish the missing jobs in the mockup first, show it, get OK (standing rule: mockup before layout change).

### M4 Cross-app links (today New 8.5)

**10 means:** every link below fires on its own, or as one-tap "Add" proposals. **0** links are manual buttons.
- Plan to Grocery list (AUT-033), expiring pantry to plan, Budget food limit to the slider, real prices back to the plan, Training day to targets (AUT-040), weather and workout to water (AUT-042), Schedule meal block both ways (AUT-002, AUT-007), meals eaten to Pledge, weight from Training or Health to the weekly card.
- Test: a scripted week runs end to end with **0 taps outside the app's own confirm cards**.

**Gap:** AUT-007 and AUT-033 designed only; Budget and price links do not exist.
**Work:** build the links as server-free rules in `assets/diet-core.js` so Hub and app agree.

### M5 Reliability and data safety (today New 7.0)

**10 means:**
- Diary, plan, pantry reads and writes **work offline**. The planner runs offline from cached packs.
- Each day, each meal and each recipe is its **own record**. Diet, Hub, Training and Schedule never overwrite each other (fixes the "High" whole-document risk).
- **Undo** on every change for at least 30 seconds, and a "recently deleted" list for 30 days. "Restore original plans" never destroys history.
- Chaos test: kill the network, close the app mid-save, edit on two phones. **0 lost entries** in 100 runs.
- Export (JSON, CSV, PDF) in one tap; restore from backup works in a test.
- Plain error messages with a retry. Sync state always visible.

**Gap:** whole-state document; no trash; erase after one confirm.
**Work:** split the data model (shared work with DATA-MODEL), add undo and trash, add the chaos test.

### M6 Speed (today New 5.0)

**10 means:**
- Diet app page **at most 80 KB raw** (today 342 KB) with the rest loaded when a screen is opened.
- First screen **at most 1.0 s** on a mid phone on 4G; second open **under 0.4 s** from cache.
- **At most 20** database reads to open Today (today about 25 warm). **0** requests that return 404.
- Photo log: shutter to confirm sheet **under 4 s** on 4G. Plan build **under 2 s** offline.
- Food search results **under 300 ms** from the local index for recents and staples.

**Gap:** 4.3 times over the size budget; 1.22 s paint; 2 broken requests.
**Work:** split code by screen, drop dead requests, move the food index to the server with a small local cache.

### M7 Accessibility and readability (today New 7.0)

**10 means:**
- Text contrast **at least 4.5:1** everywhere, **7:1** for numbers that matter (calories left). Measured by the checks in `tools/test`.
- Touch targets **at least 44 by 44 px**. Body text **at least 16 px**, and the layout holds at 200% text size with **0 clipped words**.
- **0 emoji icons.** Real icons with text labels.
- Every control has a screen-reader name. A VoiceOver pass logs a meal and sets a goal with no sighted help.
- Charts have a text table. Colour is never the only signal.
- Diet is in the contrast, touch and sweep checks (it is today).

**Gap:** fails the checks across pages; emoji icons.
**Work:** icon set, contrast pass, VoiceOver script.

### M8 Sharing and household (today New 8.0)

**10 means:**
- Per kind: plan, recipes, pantry, diary, weight each set to None, View or Edit, by the person.
- Cook together: **one recipe, two portions in grams, one shopping line**, live in **under 2 s** on the partner's phone.
- Buddy (poke and streak only), group of up to 5 (recipe book, habit challenge) and coach (sets plan **inside the safety limits**) work and can be revoked in 1 tap.
- **No** calorie or weight leaderboards, ever. Weight and calories are never visible to anyone until the owner shares that kind.
- A privacy test: a buddy account cannot read diary or weight by any request (rules test).

**Gap:** sharing levels designed, circles designed (`sharing-model.md`), neither built.
**Work:** follow the sharing model's build order; Diet is its second app.

### M9 Design quality (today New 7.5)

**10 means:**
- The design critic (U-9) scores **at least 9 of 10** from 2 independent reviewers on phone and laptop.
- One signature moment that is better than rivals: the **plan-under-a-money-limit slider** with live cost, and the **one-tap Sunday card**.
- Motion under 250 ms, haptics on confirm **[Native]**, no layout shift while loading, dark mode, a drawn icon for each cuisine.
- Every screen passes DESIGN.md. The Hub nav takes Diet's colour.

**Gap:** mockups cover part of the app.
**Work:** mockups for the 6 onboarding screens, plan sheet, photo confirm sheet, weekly card; wait for OK on each.

---

## 3. The complete feature list for a 10

Phases: **P1** = ready for the two owners. **P2** = public beta. **P3** = launch quality.

| # | Feature | Home | Automation | Data source | Effort | Phase |
|---|---|---|---|---|---|---|
| 1 | Onboarding and calculator (N1) | App first run; result in widget L | Prefill from Training, Health, locale; one tap "Looks right" | Mifflin-St Jeor in code | M | P1 |
| 2 | Always-full Today (N10) | Widget S/M/L | Plan auto-builds | Own | S | P1 |
| 3 | Fix Habits 404, tabs, icons (N12) | App | n/a | Own | S | P1 |
| 4 | Plan from pantry, use-by first (N3) | Plan sheet | Weekly auto-build | Grocery pantry, recipe library | L | P1 |
| 5 | Money slider and cost per meal (N4) | Onboarding, plan sheet, settings | Starts from Budget food limit | Own prices, price packs | L | P1 |
| 6 | Cuisine, culture, likes profile (N5) | Onboarding, meal Like button | Learns from Ate it, Skip, Swap | Own recipes (about 150 at launch) | L | P1 |
| 7 | Country packs: foods, names, prices (N6) | Data packs | Country from device | Own packs, government price statistics | L | P2 |
| 8 | Plan to Grocery list (N9, AUT-033) | Plan sheet, Grocery | Proposal 2 days before trip | Own | S | P1 |
| 9 | Server food store with 95 nutrients (N11) | Log sheet | Barcode and search fill all values | USDA FDC, Open Food Facts, national tables | M | P2 |
| 10 | Photo, voice and text logging (N8, N14) | Widget camera, Log sheet | Items and sliders, confirm | AI door (small model) | M | P2 |
| 11 | Voice | Log sheet | Keyboard dictation fallback; **[Native]** live speech | Device speech; AI parse | S | P2 (native for live) |
| 12 | Barcode scan with a JS decoder | Log sheet | Scan gives item and portion | Open Food Facts, USDA branded | M | P2 |
| 13 | Weekly adaptive target (N2) | Sunday card | One-tap Accept, never silent | Rules in `diet-core` | M | P1 |
| 14 | Health bridge: weight, steps, workouts (N13) | Settings | Daily Shortcut; **[Native]** live sync | Apple Shortcuts, then HealthKit | M | P2 |
| 15 | Wearable cloud sign-ins (Garmin, Fitbit, Oura, Withings, Polar, Strava) | Settings | Daily pull | One aggregator, see section 4 | L | P3 |
| 16 | AI plan, swap, adjust, explain (N7) | Plan sheet | Weekly proposal waits for tap | AI door; rules fallback | M | P2 |
| 17 | Fasting timer (N15) | Widget M | Follows meal times | Own | S | P2 |
| 18 | Recipe import from a link (N16) | Recipes | Paste link; ingredients matched | Page markup; AI cleans lines | M | P2 |
| 19 | Weekly review card (N17) | Widget L | Built from data | Own | S | P2 |
| 20 | Partner poke, "cook this too" (N18) | Meal sheet | One tap | Own | S | P2 |
| 21 | PDF report for a dietitian (N19) | Settings | One tap | Own | S | P2 |
| 22 | Water: drink types, bottle presets, partner poke (N20 part) | Water widget | Last-used amount; weather and workout (AUT-042) | Open-Meteo (commercial plan needed) | S | P2 |
| 23 | Supplement log (vitamins, creatine) | Log sheet | Reminders | Own | S | P3 |
| 24 | Restaurant and chain food | Log sheet | Search fills nutrients | FatSecret Premier or similar (quote) | M | P3 |
| 25 | Recents, saved meals, copy previous day, repeat | Log sheet | Time-of-day ordering | Own (exist today) | S | P1 |
| 26 | Per-meal nutrient breakdown and 95-nutrient view | Day sheet | n/a | Server food store | S | P2 |
| 27 | Undo, trash, offline queue, sync status | Everywhere | n/a | Own | M | P1 |
| 28 | Group challenge (logging days, water, protein) | Circle | Weekly tally | Own | M | P3 |
| 29 | Coach role (set plan within limits) | Circle | Weekly card to coach | Own | M | P3 |
| 30 | Meal reminders and expiry nudges as real push | Notifications | Time and place aware | Web push (installed app) or **[Native]** | S | P2 (native for reliability) |
| 31 | Lock-screen widget, Watch glance, Siri "log water" **[Native]** | Device | n/a | HealthKit, App Intents | L | P3 |
| 32 | Write meals and water back to Apple Health **[Native]** | Settings | Automatic | HealthKit | M | P3 |
| 33 | Smart-scale cooked-weight capture **[Native]** | Cook sheet | Bluetooth scale | Scale SDK *(not verified)* | M | Later |
| 34 | Festival and fasting day plans (opt-in) | Plan sheet | Calendar packs | Calendar | M | P3 |
| 35 | Eating-disorder safe path, floors, loss limit in code | Everywhere | Runs before AI | Own, reviewed | M | P1 |

Skipped with reason: a GLP-1 or medication log (invites medical claims; add only if a user asks); public community (moderation cost). Group challenge covers the useful part.

---

## 4. Best in the world: choices and costs

Cost model: AI at Haiku 5.5 prices from `10-ai.md` ($0.10 in, $0.50 out per million tokens). A photo log is about 2,000 tokens in and 300 out, so about **$0.0004**. A weekly plan on a bigger model is about **$0.02** *(my estimate; measure first)*. I assume a heavy user makes 40 photo logs and 5 AI plan actions a month: about **$0.12** per user per month. Other costs are fixed or small. "Per month".

| Hard part | Best choice | Why | Licence | 3 users | 1,000 | 100,000 |
|---|---|---|---|---|---|---|
| Staple nutrition | USDA FoodData Central, cached on our server | Public domain, free key, best-quality staples | CC0, credit asked | $0 | $0 | $0 (cache avoids the 1,000/hour limit) |
| Barcodes, packaged | Open Food Facts + Open Prices | Worldwide, free | ODbL: credit, share-alike on shared databases; photos CC BY-SA | $0 | $0 | $0, plus the legal review (T-507) |
| Brands and restaurants worldwide | FatSecret Premier (ask quote; free for startups under US$1M) | 62+ country datasets, no attribution on Premier | Paid, per contract | $0 | quote | quote; budget **$500 to $5,000** *(guess)* |
| National staples (India, UK, and others) | National food tables, one licence check each | Local foods USDA lacks | Varies | $0 | $0 | $0 |
| Prices | Your own receipts first, then country packs from government statistics, then Open Prices, then AI labelled "estimate" | No licensed worldwide feed exists | Per source | $0 | $0 to $50 | one retailer API per country, quoted *(not verified)* |
| Photo, voice, plan | AI door: small model for photos and parsing, a stronger model for plan explanations | Cheap and fast; rules guard the numbers | Anthropic terms | **$0.4** | **$120** | **$12,000** |
| Barcode decoding | ZXing-js or the browser BarcodeDetector where it exists *(Safari not verified)* | Works in PWA | Open source | $0 | $0 | $0 |
| Weather for water | Open-Meteo **commercial plan** (the free tier is for non-commercial use) *(not verified: check terms)* | Already in use | Paid | $0 | about $30 | about $200 *(guess)* |
| Wearables | One aggregator (Terra, Rook, Spike or Vital) in place of 6 vendor deals | One contract, vendors approved | Paid per connected user *(not verified)* | $0 | about $300 *(guess)* | quote |
| Database and functions | Firestore + Cloud Functions, per-record writes | Already in use | Pay as you go | under $1 | $20 to $100 | $1,500 to $6,000 *(guess)* |
| Recipe and safety review | A registered dietitian reviews the macro rules, floors and plan text once, then yearly | Required before launch (T-503) | Contract | one-off $1,500 to $5,000 *(guess)* | same | same |
| Native wrapper | Capacitor around the same code, then HealthKit and push plugins | One codebase | Open source; Apple $99 a year, Google $25 once | $99/yr | $99/yr | $99/yr |

**Say plainly:** a free start (USDA, Open Food Facts, own packs) is enough for the two owners. The paid items are: AI, a dietitian review, a commercial weather plan, and a brand/restaurant source. Total for 1,000 users is about **$300 to $500 a month** in my estimate, so about $0.30 to $0.50 per user.

---

## 5. Quality bar and tests (how we prove it is a 10)

**Golden tests (run on every change, in `tools/test`):**
- **Calculator:** 50 reference profiles checked against hand-computed Mifflin-St Jeor, activity, pace and macro results. Exact match. Floors hold: 0 targets below the floor across 5,000 random profiles.
- **Planner safety:** 1,000 random profiles with allergies and patterns. **0 plans** contain a forbidden ingredient. Every plan is inside ±5% kcal and protein, or says why not.
- **Money:** when the slider is too low, calories never drop. 0 exceptions in 1,000 runs.
- **Adaptive target:** 20 scripted weight-and-intake histories give the expected, damped proposal; fewer than 3 weigh-ins gives no proposal.
- **Offline and chaos:** 100 runs with network cut and double edits. 0 lost entries.
- **Parity:** control-by-control comparison with the original Diet (standing rule): every old control still works.
- Contrast, touch targets, size and read-count checks in the test harness, phone 390 px and laptop 1440 px.

**Accuracy (measured, then published only as measured):**
- Photo log: 100 real meals with weighed ground truth. **Target:** median error at most 20% kcal. Until measured, the label says "estimate".
- Price: plan cost against real receipts for 3 weeks. **Target:** within 15% after two shops.

**Real-device checks:** iPhone Safari installed PWA and one Android phone: camera, barcode, push, offline start, Shortcut bridge run on a real iPhone.

**Safety review:** dietitian signs off on rules and wording. Legal lead signs off on claims and food-data licences (LEG-008 credit fixed).

**User test with the two owners:** 14 days of real use. Pass if: at least 90% of entries not typed, the Sunday card used 2 of 2 weeks, no data loss, each owner rates "I would pay $20 for this" at 8 or more of 10, and each can name nothing "missing" from their day.

**Launch gate:** all nine metrics re-scored by a fresh analyst with evidence; each at **10**, or the gap is written and the CEO decides.

---

## 6. Risks that could stop a 10

| Risk | How we remove it |
|---|---|
| Health and safety claims; eating disorders; under 18 | Floors and limits in code, adult accounts only, fixed gentle message, dietitian review, no condition plans |
| Recipe and country content is the long pole | Start with 3 cuisines, about 40 recipes each; write our own; add one cuisine at a time; the CEO picks (Q1) |
| No free price feed | Own receipts first; promise nothing before two shops; label sources |
| Photo accuracy is unmeasured | Measure on 100 meals before claiming anything |
| PWA limits: Safari barcode, live speech, push, Health | JS decoder, dictation fallback, Shortcuts bridge; native wrapper for the rest |
| Food data licences (ODbL, CC BY-SA, FatSecret terms) | Legal review; credit page; cache only what is allowed |
| Public repo holds a personal plan file (`assets/bhargav-plan.js`) | Move personal data out before launch |
| Whole-document writes lose data | Per-record data model before building more |
| AI mistakes | Code recomputes numbers; AI never sets a target alone; labelled estimates |
| Apple review is stricter for health and diet apps *(not verified)* | Follow `app-store-readiness.md`; no medical claims; account deletion |

---

## 7. Questions for the CEO

1. **Which up to 4 cuisines and 2 to 3 countries launch first?** This sets recipe writing, names and price packs. My advice: choose the two owners' own cuisines first, then add one at a time.
2. **Approve the paid items?** AI door, a dietitian review (one-off $1,500 to $5,000 guess), a commercial weather plan, and a FatSecret Premier quote. My advice: yes to all four; start with the free data and only buy the brand source after the quote.
3. **Scope and safety:** may we drop GLP-1 log and public community from the 10 list, and may the app refuse underweight goal weights and paces above the limit? My advice: yes to both.
