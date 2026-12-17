# Skin: what comes next

Written 2026-12-17. Inputs: `ratings/skin.md`, `ratings/market/skin.md`, `design-system/core-jobs-2.md` §8, `architecture/17-automations-2.md`, `DATA-MODEL.md` §3.1 (photos are never shareable). Rival facts come from App Store text only; nothing was installed. Effort: S under 3 days, M 1–2 weeks, L more.

## 1. Verdict

- Today 6.1 (7.2 on paper). Best rival, Skin Bliss, scores 6.4: it has photo timelines, a clash checker, expiry and barcode scan; we have none of those four.
- We are ahead on what happens around the face: a routine that follows the workout day, stock used up by ticking steps, refills from Grocery, two private plans in one account. No rival connects to sleep, food or training.
- Brutal: skin is the app where users expect photos. We store none. Fix that first, privately, then the clash check and expiry.

## 2. Missing, ranked

| # | Feature | Why it matters | Where | Automation | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Progress photos with side-by-side and slider compare**, same pose guide, monthly | 4 of 4 skin apps opened have it. The plan already asks "face photos taken" (SKN-082) but stores no image | S (camera, compare), A (timeline) | Night tick "photos taken" opens the camera; date and angle are automatic; monthly nudge on the day you pick. Photos are private, never in a shared level | M | Must |
| 2 | **Ingredient clash check** when you add a product or build a night: retinoid with strong acids, benzoyl peroxide with retinoid, and so on, from our own rules table of about 25 pairs | Plans alternate actives by night; a clash warning protects skin | S (warning on the step), A (product page) | Runs when a product is added or a step is placed. Shows "Not the same night" and offers the next free night | M | Must |
| 3 | **Expiry and period-after-opening** per product | Old products go unnoticed; stock is by use, not by date | W (line in stock tab), S | Opening date set when stock first used; reminder 30 days before | S | Must |
| 4 | **Trigger finder**: "bad nights follow < 6 h sleep and no water" using sleep, water, diet, workouts, period (if shared) | TroveSkin and FeelinMySkin sell this. We already hold the data | A (Insights), W (one line) | Weekly: finds one pattern, shows it with its numbers. Needs 4+ weeks of data before it claims anything | M | Must |
| 5 | **Routine player** (mirror mode): big step, timer, product, tip; next step on tap or on timer end | Skin Bliss's best feature; we have a wait timer only | S full-screen | Starts from the widget "Start routine"; timers run on their own | M | Should |
| 6 | **Weather and UV adaptation**: add sunscreen reapply on high UV; heavier moisturiser on dry or cold days | Vela's idea. Open-Meteo is already used for water (AUT-042) | W line, S | Day variant chosen from forecast. Always a suggestion, one tap to accept | S | Should |
| 7 | **Barcode scan** to add a product | Faster than typing a name; FeelinMySkin lists 150,000 products | S (scan) | Scan fills name, brand, ingredients if found | M | Should |
| 8 | **Cost per use**: product price from Budget or Grocery purchase and use count give cost per week | FeelinMySkin tracks price and how long a product lasts. Our usage ledger already knows | A (product page) | Price copied from the Grocery purchase | S | Should |
| 9 | **Weekly review prefilled**: the Sunday check-in shows counts, photos, trend and a drafted sentence to edit | Typing today (SKN-085) | S | Draft built from the week | S | Should |
| 10 | **Reaction memory**: a reaction to a product is saved on that product and warns when a similar ingredient is added | Safety; FeelinMySkin "adverse reactions" | S | From the reaction chip on the night log | S | Should |
| 11 | **Cycle link** (read the period field from Training's check-in or the Health bridge) to show it on the skin chart | Vela. Sensitive | A | Only if the person turns it on | S | Later |
| 12 | **AI skin analysis from photos** | TroveSkin, Skin Bliss. High risk of medical claims | S | See §5; comparison only, never a diagnosis | M | Later |
| 13 | **Shelf scan from a photo** | Skin Bliss. Needs vision AI | S | Photo of the shelf lists products to confirm | M | Later |
| 14 | **Tips and short courses** (own text) | Rivals sell them | A | none | M | Later |
| 15 | Community forum, product recommendations | Public, moderation, paid placement risks | – | – | – | Won't |

CEO requests that touch Skin: sharing limited to one app (see §4). Nothing else is named for Skin.

## 3. What we do differently

1. **Workout-day skin.** After a hard session the night routine adds a gentle cleanse and skips the strong active, because Training said so (AUT-043 extends this with the clash check).
2. **Stock that buys itself.** Ticking steps uses up product. Under 15 % the proposal goes to Grocery; buying marks it full (AUT-035, 037). Cost per use then feeds Budget's "personal care" line.
3. **Why-did-I-break-out answers from your own life.** Sleep, water, diet, workouts and the weather are already in the Hub, so the trigger finder needs no logging.
4. **Two plans, one shelf.** Each person has a private plan; shared products (the household sunscreen) are used up by either person's tick.
5. **The photo vault is private by design.** Photos never enter a sharing level, are not part of any circle, and can be set to stay on the device (see §6).

## 4. Sharing inside Skin

Skin is the most private app. Defaults are tighter than elsewhere.

| Who | Can see | Can do | Notes |
|---|---|---|---|
| **Partner** (household level) | Routine and streak if "Can view"; products on the shared shelf | Tick steps for you if "Can view and edit" | Photos, reactions and notes never shared (DATA-MODEL §3.1 rule 4) |
| **Routine buddy** (one friend, mutual) | Streak and "done today" only | Nudge; compare streaks | No products, no photos. Optional. Later |
| **Clinician link** (dermatologist or esthetician) | Read-only page: routine, product list with ingredients, trend chart, and the photos you pick | Nothing | A link that expires in 7 days, or a PDF export. No account needed for the clinician. Revoke any time. You see when it was opened |
| **Group** | Not offered | – | Skin groups do not fit a private product |

## 5. AI

Included in the paid app.

- Reads a product's ingredient list (typed, scanned or from a photo of the label) and fills the actives, then the clash check runs from the rules table. The AI only extracts text; the warning comes from rules.
- Writes the weekly review draft and the "pattern found" sentence from numbers the app already holds.
- Compares two photos for consistency of light and angle, and describes what changed in plain words ("less redness on the left cheek"), only with the person's consent. It never names a condition, never scores skin, never says what to treat.
- **No AI**: the clash table, expiry, cost, triggers (simple correlation with a minimum of data) and a fixed-sentence review all work offline. Photo compare is slider and side-by-side only.

## 6. Risks and limits

- **Photos**: faces are sensitive biometric-adjacent data. Store each photo as its own file, not inside a document (the Pledge app's prize photos inside one document is the bug to avoid). Offer "keep on this device only" (no cloud copy, but then lost with the phone) and "encrypted cloud". Delete-my-data must remove them. Never feed photos to AI without a clear consent step.
- **PWA**: camera works in an installed web app. The browser barcode API is missing on iPhone Safari, so use a JavaScript or WebAssembly reader. Photos need storage quota; iOS can clear web storage for apps not opened for a while, so the cloud copy matters.
- **Product and ingredient data**: Open Beauty Facts is a free open database (its licence is the Open Database Licence for data and Creative Commons for images; unverified here, check before use). Coverage is uneven. Commercial barcode databases cost money; none checked. Our clash table is our own, with sources written by us.
- **Medical claims**: skin trackers drift into diagnosis. We say "cosmetic routine tracker, not medical advice", never name a disease, and show a doctor line for severe reactions. Medicated products on a shared shelf reveal a condition; hide them from the partner view by default (LEGAL.md names this as high-risk data).
- **Cycle data** is health data in several US states. Off by default.
- Skin is not in the accessibility or contrast checks yet; emoji labels remain.

## 7. Open questions for the CEO

1. **Photos**: stored in the cloud (safe if the phone is lost, more privacy risk) or on the device only by default?
2. **Clinician link**: do we want it (read-only, expires in 7 days), or keep Skin fully private?
3. **Clash check wording**: OK to launch with our own cautious "not the same night" rules, labelled as general guidance, before any dermatologist reviews them? I recommend a dermatologist or pharmacist review first.
