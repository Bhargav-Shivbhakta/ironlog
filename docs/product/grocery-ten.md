# Grocery: the spec for a 10

Written 2026-12-17 for the CEO direction "reach 10 on every metric; paid is fine". Covers Grocery with Pantry. Builds on `grocery-next.md` (rows G1 to G16), `ratings/grocery.md`, `ratings/METRICS.md`, `diet-ten.md` (Diet reads Grocery's pantry and prices) and `sharing-model.md`. Nothing here is built.

Effort: **S** up to 3 days, **M** up to 2 weeks, **L** more. **[Native]** = needs the iPhone/Android wrapper. *(not verified)* = from memory; check before promising. Money figures are my estimates, not quotes.

---

## 1. What a 10 feels like

- **Mon, kitchen.** She says "milk, eggs, two onions" into the phone's dictation, or taps the milk icon in recents. Each line lands in the right aisle. Total: 1 tap per item.
- **Tue.** The widget shows "Yoghurt: 2 days left. Use it first." Diet already put it in Wednesday's lunch.
- **Thu.** A proposal: "From your plan: 11 items, you already have 6. Add 5?" One tap Add. Prices are filled from her last trips. The list shows $38 against a food limit that has $52 left.
- **Sat, in the shop, no signal.** Items come in the order of her store's shelves, learned from earlier trips. She ticks as she goes. Anusha's phone ticks the same list live when there is signal, and when there is none it catches up later.
- **At the till.** She photographs the receipt. Lines, prices, store and total appear. She taps Confirm. The pantry is restocked, Budget has the spend, and the price book knows eggs are cheaper at the other store.
- Typing happened once in the week: a new product name she had never bought.

---

## 2. Per metric: what makes it 10

### M1 Feature completeness (today New 6.2; list 18 of 29)

**10 means:**
- **29 of 29** rows in the rating's list are Have (or removed with the CEO's OK: delivery hand-off, offers and flyers, loyalty cards). Re-rated on a fresh market scan within 30 days of launch.
- Missing today and to be Have: barcode, aisle order, voice, recipes in the list, share by link, price book, expiry alerts, receipt photo, export and print, undo.
- Our own edge rows stay Have: 8-week staple cycle, trip rollover, use-based prediction, spend to Budget.

**Gap:** 11 rows missing today. G1 to G16 are designed, not built.
**Work:** section 3.

### M2 Automation (today New 8.6)

**10 means:**
- **At least 95%** of core jobs need no typing; daily jobs **100%**.
- Of items added over 14 days: **at least 90%** come from plan, prediction, low stock, recents, barcode, voice dictation, or the Skin refill link. At most 10% typed.
- After a trip, **0 taps** to restock the pantry and post to Budget beyond "Confirm receipt" (or one tap Finish trip).
- Prices: ticking an item prefills the last price. **At least 85%** of ticks need no price edit.
- Expiry dates: defaulted by product type; **at least 80%** accepted unchanged.

**Gap:** a new item, a different price and a pantry count are typed.
**Work:** G1, G3, G4, G5, G8; shelf-life table.

### M3 Ease of use (today New 8.6)

**10 means:**
- Add from recents or catalogue: **1 tap**. Add by barcode: **under 3 seconds** from opening the camera. Add by text: **2 taps** plus the words.
- Tick bought: **1 tap**. Finish trip: **1 tap** (with receipt: photo, Confirm).
- Open widget to see "what do I still need": **0 taps**.
- First-time user adds 5 items and ticks them: **under 60 seconds**, no help, 5 of 5 testers.
- All 13 core jobs are in the app and mockup, not only 4. Same words everywhere.

**Gap:** only 4 of 13 jobs are drawn in the mockup.
**Work:** finish the mockup, get OK, then build.

### M4 Cross-app links (today New 9.1)

**10 means:** every link fires on its own or by one-tap proposal.
- Plan to list (AUT-033), trip to pantry (AUT-035), trip to Budget (AUT-036), Skin low stock to list (AUT-037), pantry expiry to Diet plan, real prices to Diet slider, "who is shopping" to To-Do and Schedule, Budget food limit shown on the list.
- Test: scripted week, **0 manual copying between apps**.

**Gap:** all four AUT rows are designed only; price book and expiry feed to Diet do not exist.
**Work:** G2, G3, G7; shared core in `assets/grocery-core.js`.

### M5 Reliability and data safety (today New 7.5)

**10 means:**
- Whole shop works **offline**: add, tick, reorder, finish trip, receipt photo queued and read later.
- **One** pantry and **one** catalogue (fixes DUP-7, DUP-8). Items are records, not one big document, so two phones ticking at once never lose a tick.
- **Undo** on every action; "recently removed" for 30 days; the spend post to Budget can be reversed from the trip.
- Chaos test: 100 runs with network cut and double edits, **0 lost items or ticks**.
- Export CSV and JSON; restore works.
- A bad barcode or receipt read never changes stock without a Confirm.

**Gap:** duplicates; shared-document writes; no undo.
**Work:** data model split first, before barcode and receipts add more writes.

### M6 Speed (today New 6.5)

**10 means:**
- Grocery page **at most 80 KB raw** (today 115 KB). Today widget adds **at most 10 KB** and **at most 3 reads**.
- First screen **at most 1.0 s** on a mid phone on 4G; reopen **under 0.4 s**.
- List with 200 items scrolls at 60 frames per second on a mid phone.
- Barcode decoder loads **only** when the camera opens (lazy, under 100 KB gz) *(my target)*.
- Receipt read **under 8 s** from photo to confirm sheet on 4G.

**Gap:** 1.4 times over budget; Today page is far over.
**Work:** lazy-load decoder and receipt code; list as a virtual list.

### M7 Accessibility and readability (today New 8.0)

**10 means:** contrast at least 4.5:1 (7:1 for the price and remaining-budget numbers); touch targets at least 44 px; text at least 16 px; 200% text holds with no clipping; 0 emoji icons (category icons are drawn); every control named for VoiceOver; ticking is possible with a switch or keyboard; Grocery is in the contrast, touch and sweep checks (it is not today for all screens).

**Work:** icon set for about 60 categories; screen-reader labels; checks added.

### M8 Sharing and household (today New 7.0)

**10 means:**
- Two people: one list, live ticks in **under 2 s**; each person's own products marked private; split goes to Budget by its rules.
- **Helper link** (no account): sees the list only, can tick and add notes, cannot see prices, pantry or Budget; the link **ends after the trip** or in 24 hours; revoke in 1 tap. A rules test proves the link cannot read anything else.
- **Group** up to 5 (flatmates) works after Budget drops its two-person limit.
- Dietitian with Diet access sees the plan's list only.

**Gap:** helper and group are designed only; Budget is hard-coded to two people.
**Work:** G9, plus the Budget group change.

### M9 Design quality (today New 7.5)

**10 means:**
- Design critic (U-9) at least 9 of 10 from 2 reviewers.
- Signature moments: a **tick feels instant** (haptic **[Native]**, under 100 ms), a **receipt photo that turns into a finished trip**, and the **price-aware list** (running total against the food limit).
- Drawn category and product icons, dark mode, no layout jumps, shop mode with bigger rows and high contrast for bright light.
- Grocery takes its own colour; the Hub nav follows.

**Work:** shop-mode mockup, receipt confirm sheet, price book sheet; wait for OK.

---

## 3. The complete feature list for a 10

Phases: **P1** ready for the two owners. **P2** public beta. **P3** launch quality.

| # | Feature | Home | Automation | Data source | Effort | Phase |
|---|---|---|---|---|---|---|
| 1 | One pantry, one catalogue, per-record data (fix DUP-7, DUP-8) | Data | n/a | Own | M | P1 |
| 2 | Undo, recently removed, offline queue | Toast, sheet | n/a | Own | M | P1 |
| 3 | Fast pantry start: country starter list, plenty / some / low taps (G1) | Pantry sheet, Diet onboarding | Default shelf life by type | Own list per country | M | P1 |
| 4 | Plan builds the list (G2, AUT-033) | List header | Proposal 2 days before trip | Diet plan | S | P1 |
| 5 | Price book: last, average, cheapest store (G3) | Item sheet | Filled by ticking | Own receipts | M | P1 |
| 6 | Add without typing: recents, catalogue, comma split "milk, eggs 2" (G4) | Widget L top | Recents first, time-of-week aware | Own | M | P1 |
| 7 | Aisle order learned per store (G6) | Store grouping | Learns from ticks | Own; category map | S to M | P1 |
| 8 | Expiry and use-it-first (G7) | Widget M, Diet plan | Alert 2 days before | Own shelf-life table | S | P1 |
| 9 | Barcode scan (G5) | Add field camera button | Scan fills name, size, category | Open Food Facts; JS decoder | M | P2 |
| 10 | Receipt photo to prices, stock, Budget (G8) | Finish-trip sheet | Confirm only | AI door; fallback tick-to-price | M | P2 |
| 11 | Voice add via Apple Shortcut (G11); live Siri **[Native]** | Shortcut inbox | One phrase | Shortcuts; App Intents | M | P2 (native for Siri) |
| 12 | Text, photo and "tacos for four" to lines (AI add) | Add field | Confirm lines | AI door | S | P2 |
| 13 | Recipes merged into list; import link (G12) | List | Ingredients matched to catalogue | Diet recipes | M | P2 |
| 14 | Cheapest store hint, split only if worth the trip (G13) | List header | From price book | Own | S | P2 |
| 15 | Helper link, no account (G9) | Share sheet | Expires after trip | Own | M | P2 |
| 16 | Export CSV and print (G10) | Settings | One tap | Own | S | P2 |
| 17 | Waste log in money (G14) | Pantry, weekly card | Expired and unused logged | Own | S | P2 |
| 18 | Fridge or shelf photo to pantry | Pantry | Confirm what it sees | AI door | M | P3 |
| 19 | Substitutions (cheaper or in-stock) | Item sheet | One tap swap | Price book, AI | S | P3 |
| 20 | Group of 5, split by percent | Circle | Remembers usual split | Own (needs Budget fix) | M | P3 |
| 21 | Shop mode (large rows, high contrast, keep screen on) | List | Opens at a store | Own | S | P2 |
| 22 | Real push for expiry and list nudges | Notifications | Time-based | Web push or **[Native]** | S | P2 (native for reliability) |
| 23 | Location reminder at a store **[Native]** | Device | Geofence | Device location | M | P3 |
| 24 | Lock-screen and Watch list **[Native]** | Device | n/a | WidgetKit | L | P3 |
| 25 | Retailer hand-off (cart, delivery) | – | – | Retailer APIs | L | Later, CEO decides |
| 26 | Offers, flyers, loyalty | – | – | Per retailer | L | Later |

---

## 4. Best in the world: choices and costs

Cost model: a receipt read on the small model (Haiku 5.5, $0.10 in and $0.50 out per million tokens, from `10-ai.md`) uses about 3,000 tokens in and 800 out, so about **$0.0007** *(my estimate; measure first)*. A heavy user does 12 receipts and 30 text or photo adds a month: about **$0.02** per user per month. Per month.

| Hard part | Best choice | Why | Licence | 3 users | 1,000 | 100,000 |
|---|---|---|---|---|---|---|
| Barcode product data | Open Food Facts | Free, worldwide, 4M+ products | ODbL; photos CC BY-SA; credit (LEG-008) | $0 | $0 | $0; add a paid source if coverage is thin |
| Backup barcode source | FatSecret Premier or a commercial UPC database *(quote)* | Fills gaps for local brands | Paid | $0 | quote | quote, budget $500 to $3,000 *(guess)* |
| Barcode decoding | ZXing-js or BarcodeDetector where it exists *(Safari not verified)* | PWA works | Open source | $0 | $0 | $0 |
| Receipt reading | AI door with a vision model, **or** a receipt OCR service such as Veryfi or Mindee *(not verified)* | AI is cheapest at our volume; a specialist service reads line items better and costs per page | Paid | $0.05 | $20 (AI) or $100 to $300 (specialist) | $2,000 (AI) or $10,000+ (specialist) *(guess)* |
| Prices | Own receipts, then Open Prices, then national averages | No licensed feed; never scrape stores | ODbL / own | $0 | $0 | retailer APIs by country *(quote)* |
| Store aisle order | Learned from the person's ticks | Their store, not a guess | Own | $0 | $0 | $0 |
| Voice | Shortcut + dictation first; **[Native]** App Intents for Siri | Live PWA speech is poor | Own | $0 | $0 | $0 |
| Push | Web push (installed iPhone app) now; native push later | Reliability needs native | Apple, Google | $0 | $0 | $0 to low |
| Database | Per-record Firestore | Already in use | Pay as you go | under $1 | $10 to $50 | $800 to $3,000 *(guess)* |
| Native wrapper | Capacitor around the same code | One codebase, widgets and Siri added | Apple $99/yr | $99/yr | $99/yr | $99/yr |

Honest take: the free start is enough for the two owners. Paying buys better receipt reading and local-brand coverage. At 1,000 users, about **$40 to $400 a month** depending on the receipt choice.

---

## 5. Quality bar and tests

**Golden tests (in `tools/test`):**
- **Plan to list:** 30 sample plans and pantries. List equals ingredients minus stock minus already listed, to the gram, every time.
- **Trip close:** restock, Budget post and price book update match to the cent over 50 scripted trips; undo restores everything.
- **Aisle learning:** after 3 scripted trips the order matches the ticked order.
- **Receipts:** 50 real receipts (own, personal data removed from the repo). **Target:** at least 95% of lines right, total right on 100% or flagged for check. Nothing posts without Confirm.
- **Barcodes:** 100 products in good and poor light. Target: at least 95% decode in under 3 s.
- **Chaos and offline:** 100 runs, 0 lost items. Helper-link rules test: the link cannot read pantry, prices or Budget.
- Parity with the original Grocery control by control; contrast, touch, size, reads.

**Real devices:** iPhone Safari installed PWA and one Android: camera, barcode in a real shop, receipt in poor light, offline in a store with no signal.

**User test with the two owners:** 3 real shopping trips. Pass if: at least 90% of items not typed, no missing item at home, Budget matched the card statement, no lost tick, each owner says "I would pay $20 for this" at 8 of 10 or more.

**Launch gate:** a fresh analyst re-scores all 9 metrics with evidence; each at 10 or the gap is written for the CEO.

---

## 6. Risks that could stop a 10

| Risk | How we remove it |
|---|---|
| Duplicate pantry and catalogue; shared writes | Fix the data model first; chaos test is a gate |
| Safari has no barcode detector *(not verified)* | JS decoder; test on real iPhone |
| Receipts hold card digits, names, loyalty numbers | Read on the server, keep lines and totals, delete the photo, say so before first use |
| Receipt accuracy unproven | Measure on 50 receipts; always Confirm; label estimates |
| No free price feed | Own prices; label sources; promise no accuracy before two shops |
| Open Food Facts licence and credit | Credit page, legal review |
| Offline in a shop | Offline queue is a launch gate |
| PWA cannot geofence, Watch, lock screen, live Siri | Native wrapper, phase P3 |
| Speed: Today page loads far more than its budget | Lazy-load; separate widget code; measured in checks |
| Helper link misuse | Short expiry, list-only, rules test |
| Budget supports exactly two people | Fix before group sharing |
| Expiry dates read as safety advice | "Estimate, check the package" on every date |

---

## 7. Questions for the CEO

1. **Receipt reader: cheap AI or a paid specialist service?** My advice: AI first (about $0.0007 a receipt), measure on 50 receipts, switch only if under 95% of lines are right.
2. **Helper links for people without an account?** My advice: yes, list-only and ending after the trip.
3. **Which are out of the 10 list for good:** delivery hand-off, offers and flyers, loyalty cards? My advice: out for now; revisit after launch.
