# Budget: the spec for a 10

Written 2026-12-17 for the CEO direction "reach 10 on every metric; paid is fine". Builds on `budget-next.md` (rows B1 to B16), `ratings/budget.md` (rows R1 to R35), `ratings/METRICS.md`, `sharing-model.md` and `diet-ten.md` (Diet reads Budget's food limit). Nothing here is built.

Effort: **S** up to 3 days, **M** up to 2 weeks, **L** more. **[Native]** = needs the iPhone/Android wrapper. *(not verified)* = from memory; check before promising. Money figures are my estimates, not quotes.

**Main point.** Budget's biggest gap is capture. Today every purchase is typed (weight 4 of the automation score). A 10 needs 90% or more of transactions to arrive with no typing. With paid services allowed, the honest best path is **bank connection through an aggregator, on by choice**, with receipts, a Wallet Shortcut and CSV as the no-bank paths. The CEO decides (Q1).

---

## 1. What a 10 feels like

- **Morning.** The widget says: "Food today: $14 left. Pace: on track. 2 things need you." No tap needed to know.
- **Coffee.** She taps her card. Within a minute a card says "Blue Door Coffee, $4.80, Eating out?" She swipes right. 1 gesture. The rule is remembered; next time it is categorised with no card at all.
- **Lunch.** A receipt photo in Grocery's finish-trip sheet becomes a transaction with lines, split between the two of them by their usual rule. Confirm.
- **Wed.** "Netflix looks monthly. Make it recurring?" One tap. A bill due Friday is paid by her partner's tick in To-Do; Budget marked it.
- **Sunday.** A recap: "Food came in $22 under the limit. Goal 'Trip in May': ahead." She asks "Can we afford a trip in May?" and sees the forecast with the numbers and "estimate, not advice".
- She typed one thing all week: a cash tip. The queue took 12 seconds a day. No bank passwords were typed into our app.

---

## 2. Per metric: what makes it 10

### M1 Feature completeness (today New 5.7; list 20 of 35)

**10 means:**
- **35 of 35** rows in the rating's list are Have, or removed with the CEO's OK (candidates: R16 payment-app settle, R27 what-if sandbox, R32 outside assistant connector; see Q3).
- Added: bank sync (R1), rules (R2), zero-based and rollover (R4, R5), goals (R6), subscriptions (R10), percent split (R13), currencies (R17), net-worth history (R18), debt payoff with date (R20), AI recap (R24), receipts (R25), review queue (R26), history on an expense (R28), export (R31), offline (R35).
- Our own edge stays Have: tax estimate, CD maturity, 30 and 90-day forecast with bills and debts, Mine and Shared, Grocery and Diet links.
- Re-rated on a fresh market scan within 30 days of launch.

**Gap:** 15 rows missing or partial. **Work:** section 3.

### M2 Automation (today New 5.9)

**10 means:**
- **At least 95%** of core jobs need no typing. The weight-4 job "record every purchase" is **at least 90% untyped** over 30 days of real use (bank link, receipt, Wallet Shortcut or Grocery trip).
- **Categorisation:** at least 95% of transactions land in the right category with no tap after 30 days; the rest appear in the review queue.
- Recurring items and subscriptions are found by the app: **at least 90%** of real repeats detected.
- Balances update from import; "still correct?" is one tap monthly.
- Who paid and Mine/Shared default from the person and category; **0 typed**.
- Review queue costs **at most 15 seconds a day** on average.

**Gap:** all capture typed; no rules; no goals status.
**Work:** B2, B3, B7, B8, B9.

### M3 Ease of use (today New 9.0)

**10 means:**
- See "left to spend, pace, what needs me" in **0 taps** (widget).
- Confirm a captured transaction: **1 gesture**. Add a cash expense: **at most 3 taps** (amount, category suggestion, Save).
- **At most 5 tabs** on a phone (today 11). Every screen has one plain job and plain words (no jargon: "left to spend", not "available balance").
- New user reaches a first useful screen in **under 2 minutes** with no bank: pick currency, set food limit, done. With bank: **under 4 minutes**.
- 5 of 5 testers add a split expense and settle it with no help.

**Gap:** 11 tabs, near-copy at root `budget.html`.
**Work:** remove the duplicate page, regroup tabs; mockup first, wait for OK.

### M4 Cross-app links (today New 8.3)

**10 means:** every link fires on its own or by one-tap proposal.
- Grocery trip to expense (AUT-036), bill ticked in To-Do to paid (AUT-011), Diet plan cost against the food limit, food limit to Diet's slider, Skin and personal-care purchases, Training or app subscriptions, Schedule due dates, Calendar bill dates, "Needs you" line across apps.
- Test: scripted week, **0 manual entry of anything another app already knows**.

**Gap:** Diet and Skin links not built.
**Work:** B1, shared core `assets/budget-core.js`.

### M5 Reliability and data safety (today New 7.5)

**10 means:**
- Each transaction is its **own record** with an id and a change history (who, when, what). Two phones editing never overwrite each other.
- **Offline entry** with a visible queue; syncs on return; **0 lost entries** in 100 chaos runs.
- **Undo** on every change; "recently deleted" for 30 days; settle can be reversed.
- Bank-link failures show a plain message and a **reconnect in 2 taps**; imported data is never silently dropped or doubled (**0 duplicates** in the 200-transaction import test).
- Money is whole minor units with a currency code; **0 rounding drift** across a year of test data.
- Export CSV and JSON in 1 tap; restore from backup works.

**Gap:** edits can still clash; undo and log are designed, not built; no currency model.
**Work:** per-record model, changes log (T-112), currency fields.

### M6 Speed (today New 5.5)

**10 means:**
- Budget page **at most 80 KB raw** (today 209 KB), charts and tax tables loaded only when opened.
- First screen **at most 1.0 s** on a mid phone on 4G; reopen **under 0.4 s**.
- **At most 20** reads to open (today 24). Widget on Today **at most 3 reads**.
- A year of data (5,000 transactions) lists and filters in **under 100 ms**.

**Work:** split code by tab; summary documents (monthly totals) instead of reading every transaction.

### M7 Accessibility and readability (today New 8.0)

**10 means:** contrast at least 4.5:1, 7:1 for money left; touch targets at least 44 px; text at least 16 px; 200% text with no clipping; 0 emoji icons; every control named for VoiceOver; charts have a table version; red and green are never the only signal (words or icons too); amounts read aloud with currency.

### M8 Sharing and household (today New 7.0)

**10 means:**
- Mine and Shared on every item; personal at the level the owner chooses; settle works both ways; live in **under 2 s**.
- **Group up to 5** with percent split and the usual split remembered per category; no two-person limit in code (`otherProfile()` removed).
- **Advisor link** (read-only, chosen categories and tax summary, expires in 7 days, revoke in 1 tap).
- Buddy sees goal status only, never amounts. A rules test proves a buddy cannot read any amount.
- A partner never sees the other's bank link or personal accounts unless shared.

**Gap:** two-person hard-code; advisor and buddy designed only.

### M9 Design quality (today New 7.5)

**10 means:** design critic at least 9 of 10 from 2 reviewers. Signature moments: the **swipe review queue**, the **"left today" ring with pace**, the **forecast you can drag** (what-if). Dark mode, haptics **[Native]**, no jumps. Budget keeps its own colour; the Hub nav follows.

---

## 3. The complete feature list for a 10

Phases: **P1** ready for the two owners. **P2** public beta. **P3** launch quality.

| # | Feature | Home | Automation | Data source | Effort | Phase |
|---|---|---|---|---|---|---|
| 1 | Per-record data, change history, undo, offline queue (B6) | Data, toast | n/a | Own | M | P1 |
| 2 | Cut 11 tabs; remove root `budget.html` copy; fix size | App | n/a | Own | S | P1 |
| 3 | Food limit and daily allowance for Diet (B1) | Widget S/M, category sheet | Limit ÷ days left, less planned trips | Own | S to M | P1 |
| 4 | Multi-currency, minor units, region packs (B4) | Settings, all prices | Currency from household country; never converts silently | Exchange rates for display only (ECB reference rates, free *(not verified)*) | M | P1 |
| 5 | Auto-categorise and rules (B3) | Add panel, queue | Store, note, past choices; rules remembered | Own; AI categoriser for first sight | M | P1 |
| 6 | Review queue, swipe (B7) | Widget L "Needs you" | Only unsure ones appear | Own | M | P1 |
| 7 | Receipt photo to transaction, itemised split (B2) | Add panel, finish-trip | Confirm | AI door | M | P2 |
| 8 | Wallet or Apple Pay purchases via Shortcut (B2) | Shortcut | Runs on each purchase *(unproven: needs a real-iPhone test)* | Apple Shortcuts | M | P2 |
| 9 | CSV, OFX and QIF import with duplicate check (B2) | Settings | Mapping remembered | Bank files | M | P1 |
| 10 | **Bank connection** (B8), off by default | Settings | Transactions arrive, categorised | Aggregator, section 4 | L | P2 |
| 11 | Goals with status: On track, Ahead, At risk (B5) | Widget M line, goals sheet | From contributions and date | Own | M | P1 |
| 12 | Subscription and repeat detection, cancel reminder (B9) | Needs-you line | From recurring spend | Own | S to M | P2 |
| 13 | Pace alert "pass the food limit on the 24th" (B11) | Notification, widget | Fires on its own | Own | S | P2 |
| 14 | Zero-based and envelope option with rollover (B13) | Category sheet | Unspent rolls on its own | Own | M | P2 |
| 15 | Split by percent, up to 5 people (B12) | Transaction sheet | Usual split per category | Own | M | P2 |
| 16 | Goals for debts; payoff with interest and date (B15) | Debts screen | Date computed | Own | M | P2 |
| 17 | Net-worth history line | Accounts | Monthly snapshot | Own, import | S | P2 |
| 18 | Weekly recap and "can we afford it?" (B10) | Widget L, Sunday | Built from data; numbers recomputed by code | AI door | M | P2 |
| 19 | Export CSV, backup, receipt attach (B14) | Settings | One tap | Own | S | P1 |
| 20 | History on an expense; comments | Transaction sheet | n/a | Own | S | P2 |
| 21 | What-if sandbox for the plan | Forecast | Drag a bar | Own | M | P3 |
| 22 | Advisor read-only link | Share sheet | Expires 7 days | Own | M | P3 |
| 23 | Payment-app settle (Venmo, PayPal) link-outs | Settle sheet | Opens the app | Deep links | S | P3 |
| 24 | Tax tables per region, yearly update | Tax tab | Rule file per country | Government sources, one licence check each | M each | P3 |
| 25 | Real push for bills and pace; Face ID lock **[Native]** | Device | n/a | Push, biometrics | M | P3 (native) |
| 26 | Lock-screen and Watch "left today" **[Native]** | Device | n/a | WidgetKit | L | P3 |
| 27 | Connector for an outside assistant (read scopes) | Settings | n/a | Own API | M | Later |
| 28 | Child allowance, add-only | Circle | Later | Own | M | Later |

---

## 4. Best in the world: choices and costs

Not verified: aggregator prices and coverage. All below are guesses until quotes arrive. Ask for quotes now.

| Hard part | Best choice | Why | Licence | 3 users | 1,000 | 100,000 |
|---|---|---|---|---|---|---|
| Bank connection, US and Canada | **Plaid** (largest coverage) *(not verified)*; **Teller** as the cheaper US option *(not verified)* | Coverage and reliability; bank login stays with the provider | Paid, per linked account; contract and review needed | $0 to $5 (dev or trial) | $300 to $1,000 *(guess: $0.30 to $1.00 per linked account)* | $30,000 to $100,000 *(guess)*; negotiate volume |
| Bank connection, UK and EU | TrueLayer or GoCardless Bank Account Data *(not verified)* | Open-banking licensed | Paid | $0 | quote | quote |
| Bank connection, India | The Account Aggregator framework through a licensed provider *(not verified)* | Official route | Paid | $0 | quote | quote |
| No-bank capture | Receipt photo; Wallet Shortcut; CSV, OFX | Free; private; works anywhere | Own | $0 | $0 | $0 |
| Receipt reading | AI door with a vision model (Haiku 5.5, $0.10 in and $0.50 out per million tokens from `10-ai.md`); about **$0.0007** a receipt *(my estimate)* | Cheap | Anthropic terms | $0.05 | $20 | $2,000 |
| Categorising | Own rules first; AI only for a first-seen merchant (about $0.0001 each) | Cheap, learns from corrections | Own | $0 | $5 | $500 |
| Recap and "can we afford" | AI door, numbers recomputed by our code | Plain-language answers | Anthropic terms | $0.1 | $30 | $3,000 |
| Exchange rates (display only) | ECB reference rates *(not verified)* | Free, official | Free | $0 | $0 | $0 |
| Tax and holiday tables | Government sources per country, one licence check each; reviewed by an accountant once a year | Right numbers matter | Per source | $0 | $0 | $0; accountant **$500 to $2,000 a year** *(guess)* per country |
| Database | Per-record Firestore, monthly summary docs | Fewer reads | Pay as you go | under $1 | $20 to $80 | $2,000 to $6,000 *(guess)* |
| Native wrapper | Capacitor; Face ID, push, widgets | One codebase | Apple $99/yr | $99/yr | $99/yr | $99/yr |

**Say plainly:** no-bank capture is cheap and private but covers maybe 60 to 70% of purchases in my guess (cards used in shops, receipts kept). For 90% or more you need the bank link, which is the single largest cost and privacy decision. Total for 1,000 users: about **$60 to $150 without bank link, $400 to $1,200 with it**.

---

## 5. Quality bar and tests

**Golden tests (`tools/test`):**
- **Money:** 500 scripted transactions across 3 currencies; totals, splits, settle and forecast match a hand-made spreadsheet to the minor unit. 0 drift.
- **Split:** equal, exact, percent for 2 to 5 people; remainders handled; the sum always equals the total.
- **Import:** 5 real-shaped CSV and OFX files (made-up data, no real balances in the repo); 0 duplicates when imported twice; 0 lost rows.
- **Categoriser:** 300 labelled merchants. Target: at least 95% right after learning from 30 corrections.
- **Recurring detection:** 40 scripted histories; at least 90% of true repeats found; false alarms under 5%.
- **Tax and forecast:** reference cases per region reviewed by an accountant.
- **Privacy rules tests:** buddy cannot read amounts; advisor link reads only chosen categories and expires; a partner cannot read the other's personal accounts.
- **Chaos and offline:** 100 runs, 0 lost entries. Parity with the original Budget control by control; contrast, touch, size, reads.

**Real devices:** iPhone Safari installed PWA and one Android: receipt in poor light, Wallet Shortcut on a real iPhone, bank sandbox link and reconnect, offline entry.

**User test with the two owners:** 30 days of real use. Pass if: at least 90% of transactions untyped, the month's totals match the bank statement within one transaction explained, the review queue takes under 15 seconds a day, no data loss, and each owner says "I would pay $20 for this" at 8 of 10 or more.

**Launch gate:** a fresh analyst re-scores all 9 metrics; each at 10 or the gap is written for the CEO. A privacy and security review is done before any bank link goes live.

---

## 6. Risks that could stop a 10

| Risk | How we remove it |
|---|---|
| Bank link is the biggest cost, privacy and review item; connections break; bank rules differ by country | Optional, off by default; one aggregator per region; quotes first; plain reconnect flow; privacy review; Apple review for finance *(not verified)* |
| No-bank paths may not reach 90% | Measure on the owners' 30 days; if under 90, bank link becomes Must |
| Wallet Shortcut may not be possible *(not verified)* | Prove on a real iPhone before promising |
| Financial advice and tax claims | "Estimate, not financial advice" on every forecast, recap and tax number; yearly rule update; accountant review |
| Two-person code limit | Remove before group sharing |
| Currency mistakes | Minor units and codes; never convert silently |
| Receipts hold personal data | Read on the server, keep lines and totals, delete the photo |
| Public repo | Tests use made-up amounts and names only |
| AI wrong numbers | Code recomputes; AI never posts without a Confirm and never moves money |
| Under 18 child roles | Parent control and local law check; Later |
| Data clash | Per-record model and change history are P1 |

---

## 7. Questions for the CEO

1. **Bank connection: yes, on by choice, at launch?** It is needed for a 10 on automation if no-bank capture stays under 90%. My advice: build the no-bank paths first, measure the owners for 30 days, and sign the aggregator only if needed; get quotes now.
2. **Which countries and currencies launch?** Shared with Diet and Grocery; sets tax tables, aggregator and price packs.
3. **Remove from the 10 list:** what-if sandbox, payment-app settle, outside assistant connector? My advice: keep the sandbox (P3), drop the other two for now.
