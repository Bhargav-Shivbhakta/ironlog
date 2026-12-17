# Skin: the spec for a 10

Written 2026-12-17 for the CEO direction "reach 10 on every metric; paid is fine". Builds on `skin-next.md` (rows S1 to S15), `ratings/skin.md` (rows R1 to R26), `ratings/METRICS.md` and `sharing-model.md`. Nothing here is built.

Effort: **S** up to 3 days, **M** up to 2 weeks, **L** more. **[Native]** = needs the iPhone/Android wrapper. *(not verified)* = from memory; check before promising. Money figures are my estimates, not quotes.

**Main point.** Skin is the most private app. A 10 here means trust first: photos nobody else can reach, warnings that are right, and a routine that needs almost no typing. It is also the cheapest app to run.

---

## 1. What a 10 feels like

- **Morning.** The phone shows "Morning routine, 4 steps." She taps Start. A big step appears: "Cleanser, 60 seconds." The timer runs and moves on by itself. Hands wet, no typing.
- **Hot, bright day.** The routine adds "Reapply sunscreen at noon: UV 9." She did not ask. One tap accepts.
- **After a hard gym session.** The night routine swaps the strong active for a gentle cleanse. The line says "Training said hard session."
- **Night.** She ticks the steps. The serum drops to 12%. A proposal lands in Grocery. When she adds a new product, a note says "Not the same night as your retinol. Next free night: Thursday." One tap.
- **First of the month.** The camera opens with a face guide. Same light, same angle. She slides between this month and three months ago.
- **Sunday.** "Breakouts followed nights with under 6 hours of sleep, 4 times in 5 weeks." A sentence, her own numbers. Photos, notes and reactions were never visible to anyone else.

---

## 2. Per metric: what makes it 10

### M1 Feature completeness (today New 6.1; list 16 of 26)

**10 means:**
- Every row of the rating's list is Have, **except** rows removed with the CEO's OK: R15 product recommendations and R21 community forum (paid placement, moderation; see Q3).
- Added: expiry (R5), barcode and ingredient scan (R6), clash check (R7), triggers (R9 full), photo timeline and compare (R10), weather and UV and cycle (R17, R26), AI photo notes (R11, comparison only), tips (R23, own text).
- Edge rows stay Have: routine follows the workout day, stock used by ticking, refills from Grocery, two private plans, programme phases.
- Re-rated on a fresh scan within 30 days of launch.

**Gap:** 10 rows missing or partial. **Work:** section 3.

### M2 Automation (today New 7.5)

**10 means:**
- **At least 95%** of core jobs need no typing. Today 12 of 16; the 4 typed are reaction, observation, weekly check-in and review notes.
- Reaction: **1 tap** on a chip. Observation: a tap on chips ("tight", "oily", "red"). Weekly review: drafted from data; **1 tap** Save, edit only if wanted.
- Photos: date and angle are automatic; **0 typed**.
- Product added by **barcode or label photo**; ingredients filled; **0 typed** when the product is known. Typing only for products not in any database.
- Opening date, expiry, cost per use and refill proposals are automatic.
- Day variants (UV, cold, dry, workout) are chosen from data; accepted in **1 tap**.

**Work:** S3, S7, S9, S10; label reading by AI.

### M3 Ease of use (today New 8.0)

**10 means:**
- Do the routine from the Hub: **1 tap** to start, **1 tap** per step (or the timer does it); tick all in **1 tap**.
- See streak and today's steps in **0 taps**. All 16 core jobs have a home; today 8 are not in the widget.
- A new user has a working routine in **under 90 seconds** from a starter template (morning, night, 3 skin goals), then edits.
- **At most 4 tabs** in the app. Every icon has a word. Steps in plain language ("Wait 60 seconds", not "occlusive layer").
- 5 of 5 testers finish a night routine and add a product with no help.

**Work:** routine player (S5), starter templates, widget gets the 8 missing jobs; mockup first.

### M4 Cross-app links (today New 8.5)

**10 means:** all fire on their own or by one-tap proposal.
- Steps ticked to Schedule (both ways), Training day to night routine (AUT-043), low stock to Grocery (AUT-037), bought to full (AUT-035), price to Budget "personal care", sleep, water, diet and workouts to the trigger finder, weather to day variant (AUT-041), Pledge streak.
- Test: scripted week, **0 manual copying**.

**Work:** S4, S6, S8; shared logic in `assets/skin-core.js`.

### M5 Reliability and data safety (today New 7.0)

**10 means:**
- Routine tick, product and diary work **offline**; photos queue and upload later.
- Each photo is **its own file**, never inside a document. Delete-my-data removes every photo, in a tested run.
- **Undo** on every change; "recently deleted" for 30 days; reviews and diary included; usage ledger is trimmed and compacted by month.
- Backup includes photos (encrypted) and restores in a test.
- **0 lost photos** in 100 chaos runs (offline, app killed mid-upload). The app warns when a "device only" photo has no backup copy.
- iOS clearing web storage cannot lose cloud photos.

**Gap:** no photos exist yet; ledger never trimmed; no undo.
**Work:** S1 with file storage; undo and trash.

### M6 Speed (today New 7.0)

**10 means:**
- Skin page **at most 80 KB raw** (today 160 KB). Photo compare, scanner and routine player load only when opened.
- First screen **at most 1.0 s**, reopen **under 0.4 s**; **at most 12** reads.
- Photos: thumbnails show at once; full image under 1 s on 4G; stored at about 300 to 500 KB each *(my target)*.
- Barcode decoder lazy-loaded.

### M7 Accessibility and readability (today New 7.0)

**10 means:** Skin is **added** to the contrast, touch and sweep checks first (it is not in them today). Contrast at least 4.5:1; targets at least 44 px; text at least 16 px; 200% text with no clipping; **0 emoji** (🌙 🔗 removed); every control named for VoiceOver; the routine player works with a screen reader and **large type**; photo compare has a text description; colour never the only signal.

### M8 Sharing and household (today New 7.0)

**10 means:**
- **Private by default, hard rules:** photos, reactions and notes are **never** shared with the partner, a buddy or a circle. A rules test tries every route and fails to read them.
- Partner: streak and routine at the chosen level; shared products (household sunscreen) used up by either person's tick.
- Routine buddy (mutual, one friend): streak and "done today" only.
- **Clinician link:** read-only page with routine, product list, trend and the photos she picks; expires in 7 days; she sees when it was opened; revoke in 1 tap; no account needed.
- Medicated products are hidden from the partner view by default.
- No groups (does not fit a private app).

### M9 Design quality (today New 7.5)

**10 means:** design critic at least 9 of 10 from 2 reviewers. Signature moments: the **mirror-mode routine player** (big step, calm timer, haptic on step change **[Native]**), the **photo slider compare**, the **clash note that offers the next free night**. Calm, warm, own colour; dark mode for night use; no jumps. The Hub nav follows Skin's colour.

---

## 3. The complete feature list for a 10

Phases: **P1** ready for the two owners. **P2** public beta. **P3** launch quality.

| # | Feature | Home | Automation | Data source | Effort | Phase |
|---|---|---|---|---|---|---|
| 1 | Private photo vault: progress photos, face guide, slider and side-by-side (S1) | App, camera | Date, angle automatic; monthly nudge on chosen day | Own; file storage | M | P1 |
| 2 | Ingredient clash check (S2), own table of about 25 pairs | Step warning, product page | Runs when a product is added or a step placed; offers next free night | Own table, dermatologist or pharmacist review | M | P1 |
| 3 | Expiry and period after opening (S3) | Stock tab, widget line | Opening date set on first use; reminder 30 days before | Own; label photo | S | P1 |
| 4 | Routine player, mirror mode (S5) | Full screen from widget | Timers run and advance | Own | M | P1 |
| 5 | Undo, trash, offline queue, ledger trimming | Everywhere | n/a | Own | M | P1 |
| 6 | Starter templates and 90-second setup | First run | Pick goal; routine built | Own text | S | P1 |
| 7 | Widget gets the 8 missing core jobs | Hub widget | n/a | Own | S | P1 |
| 8 | Reaction chips and reaction memory (S10) | Night log, product page | Saved on the product; warns on similar ingredient | Own | S | P1 |
| 9 | Weekly review drafted (S9) | Sunday card | Draft from data; 1 tap Save | Own | S | P1 |
| 10 | Barcode scan and ingredient fill (S7) | Add product | Scan fills name, brand, ingredients | Open Beauty Facts; AI reads label photo | M | P2 |
| 11 | Trigger finder (S4) | Insights, one line | Weekly; claims only after 4+ weeks of data | Sleep, water, diet, workouts, weather already in Hub | M | P2 |
| 12 | Weather and UV day variants (S6) | Routine line | Suggestion; 1 tap accept | Open-Meteo (commercial plan needed) | S | P2 |
| 13 | Cost per use (S8) | Product page | Price from Grocery or Budget | Own | S | P2 |
| 14 | Clinician link and PDF export | Share sheet | Expires 7 days | Own | M | P2 |
| 15 | Tips and short courses in our own text | App | n/a | Own writers, reviewed | M | P2 |
| 16 | Shelf scan from a photo (S13) | Add product | Confirm what it sees | AI door | M | P3 |
| 17 | AI photo notes, comparison only, with consent (S12) | Photo compare | Plain words, never a diagnosis or score | AI door | M | P3 |
| 18 | Cycle link (S11) | Chart | Off by default; from Training check-in or Health | Own, Health bridge | S | P3 |
| 19 | Routine buddy | Circle | Streak nudge | Own | S | P3 |
| 20 | Real push for routine; Face ID lock on photos **[Native]** | Device | Time-based | Push, biometrics | M | P3 (native) |
| 21 | Lock-screen and Watch routine **[Native]** | Device | n/a | WidgetKit | L | P3 |
| 22 | "What's missing in my routine" (no brands, no paid placement) | Insights | Rules from actives present | Own | S | P3 |

Removed from the 10 list (needs CEO OK): community forum; brand recommendations.

---

## 4. Best in the world: choices and costs

Photos are the main cost and are small: about 12 to 30 photos a year at about 400 KB is about **5 to 12 MB per user a year**. Cloud storage costs about $0.02 per GB-month *(not verified; check Google Cloud Storage price)*.

| Hard part | Best choice | Why | Licence | 3 users | 1,000 | 100,000 |
|---|---|---|---|---|---|---|
| Photo storage | Firebase Storage, one file per photo, private rules, optional on-device-only | Already in our stack; per-file delete | Google terms | $0 | about $1 | about $100 to $300 *(guess; grows each year)* |
| Photo privacy | Optional client-side encryption before upload (key from the person's passcode) | Even we cannot read them; loss of passcode means loss of photos, said plainly | Open source (Web Crypto) | $0 | $0 | $0 |
| Product and ingredient data | Open Beauty Facts (free; ODbL data, CC BY-SA images *(not verified: check)*) plus the EU CosIng ingredient list for names and functions *(not verified)* | Free, worldwide, uneven coverage | Per source | $0 | $0 | $0 |
| Better product coverage | A commercial cosmetics barcode or ingredient database, quote *(none checked)* | Fills gaps for local brands | Paid | $0 | quote | budget $500 to $3,000 *(guess)* |
| Clash table | **Our own** table with sources, **reviewed by a dermatologist or pharmacist** | Must be right; no paid rival to buy it from | Own | one-off **$500 to $2,000** *(guess)* | same | same plus yearly check |
| Label reading and routine text | AI door, Haiku 5.5 ($0.10 in and $0.50 out per million tokens, `10-ai.md`); about **$0.0005** a label photo *(my estimate)* | Cheap | Anthropic terms | $0 | $5 | $500 |
| Photo compare notes | AI vision, consent each time; about $0.001 each | Optional | Anthropic terms | $0 | $5 | $500 |
| Barcode decoding | ZXing-js or BarcodeDetector where it exists *(Safari not verified)* | PWA works | Open source | $0 | $0 | $0 |
| UV and weather | Open-Meteo **commercial plan** (free tier is non-commercial) *(not verified)* | Already planned for water | Paid | $0 | $30 | $200 *(guess)* |
| Database | Per-record Firestore | Already in use | Pay as you go | under $1 | $5 to $30 | $500 to $2,000 *(guess)* |
| Native wrapper | Capacitor; Face ID, push, widgets | One codebase | Apple $99/yr | $99/yr | $99/yr | $99/yr |

Total for 1,000 users: about **$50 to $100 a month**, so $0.05 to $0.10 each. Skin is the cheapest app to run.

---

## 5. Quality bar and tests

**Golden tests (`tools/test`):**
- **Clash table:** every pair has a test; the reviewer's list of expected warnings is the answer key. 0 missed pairs; no false "safe" for a listed pair. Wording says "general guidance, not medical advice".
- **Routine logic:** alternate-day, weekly, workout-day and UV variants over 60 scripted weeks give the expected steps.
- **Stock:** ticking and unticking restore stock to the gram; refill proposal fires under 15%.
- **Expiry:** opening date and reminders fire on the right days.
- **Trigger finder:** a made-up history with a planted pattern finds it; a random history finds nothing; under 4 weeks of data makes no claim.
- **Photos:** upload, compare, delete; delete-my-data leaves 0 files. Private-rules test: partner, buddy and clinician link cannot read any photo not picked.
- **Chaos:** 100 runs, 0 lost photos or ticks.
- Parity with the original Skin control by control; contrast, touch, size, reads (Skin added to all of them).

**Real devices:** iPhone Safari installed PWA and one Android: camera and face guide in poor light, storage after a week unopened, barcode on real products, offline routine.

**User test with the two owners:** 30 days. Pass if: 0 data loss, photo timeline built from monthly shots, at least one true clash caught or confirmed, each owner finds the routine player usable with wet hands, and each says "I would pay $20 for this" at 8 of 10 or more.

**Launch gate:** dermatologist or pharmacist signs the clash table and wording; privacy review of photo handling; fresh analyst re-scores all 9 metrics; each at 10 or the gap is written for the CEO.

---

## 6. Risks that could stop a 10

| Risk | How we remove it |
|---|---|
| Face photos are sensitive | One file each, private rules, optional encryption and device-only, consent step before any AI, delete-my-data tested |
| Photos on one device are lost with the phone | Plain warning; cloud copy by default choice (Q1) |
| iOS can clear web storage | Cloud copy; installed app; native wrapper later |
| Clash rules wrong or read as medical advice | Own table, expert review, wording "general guidance", doctor line for severe reactions |
| Medical claims drift (AI) | AI describes changes only, never names a condition or scores skin; consent each time |
| Medicated products reveal a condition | Hidden from partner view by default |
| Cycle data is health data in some US states | Off by default, explicit consent |
| Product data coverage is uneven | Own entry fallback; quote for a commercial source |
| Safari has no barcode detector *(not verified)* | JS decoder; real iPhone test |
| Open-Meteo free tier is non-commercial | Buy the commercial plan before public launch |
| Skin not in the accessibility checks | Add it first |
| Emoji labels remain | Replace with an icon set in P1 |

---

## 7. Questions for the CEO

1. **Photos: cloud copy by default, or on the device only?** My advice: cloud copy with optional encryption, because losing a phone should not erase months of progress; "device only" as a clear choice.
2. **Clinician link (read-only, 7 days) and a dermatologist or pharmacist review of the clash table (about $500 to $2,000)?** My advice: yes to both.
3. **Drop the community forum and brand recommendations from the 10 list for good?** My advice: yes. They need moderation and invite paid placement.
