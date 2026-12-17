# Budget: what to build next

Written 2026-12-17 by the product manager for Budget. Inputs: CEO requests, `ratings/budget.md`, `ratings/market/budget.md`, `design-system/core-jobs.md` §7, `17-automations*.md`, `11-billing-locale-a11y.md`.

Effort: **S** = up to 3 days, **M** = up to 2 weeks, **L** = more than 2 weeks. Priority: **Must** / **Should** / **Later**.

Not verified in this work: bank-aggregator coverage and prices, and whether an iPhone Wallet "transaction" automation can feed a Shortcut. Both need a check before they are promised.

---

## 1. Verdict

- Budget is wide but all typed. It has tax estimate, CD maturity, 30 and 90-day forecast, bills, split and settle that no rival has. But every purchase is typed by hand, with no import, no auto-category, no goals. Old 5.4, New 6.9 (New is on paper).
- Monarch (7.4) and Copilot (7.0) beat even our New score, because they do the capture for you. That is the reason people quit budget apps, and ours does nothing about it yet.
- Our edge is that other apps feed it. Grocery trips log spend with no typing. Diet's plan will need a food limit. Budget must become the **money brain for the household**, not a second place to type.

---

## 2. Missing, ranked

| # | Feature (one line) | Why it matters | Where it lives | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Food limit and daily food allowance** that Diet reads (CEO: "$50 a day" slider). Budget owns "Groceries and eating out", per day left. | CEO. Diet's plan needs a number to stay under. | Budget widget S/M ("Food today $X left"), category sheet | Allowance = food limit ÷ days left, less planned trips. Diet shows planned cost against it. | S to M | Must |
| 2 | **Money in, no typing, no bank**: receipt photo to a transaction; a Shortcut that sends Apple Pay or Wallet purchases (to be proven); CSV and OFX import. | Biggest gap (rating #1). No bank logins needed. | Add panel, Finish-trip sheet, Settings import | Photo or Shortcut gives amount, store, date. You confirm. | M | Must |
| 3 | **Auto-categorise and rules**: suggest the category from the store and note and your past choices. | Copilot learns from corrections. Our category is picked by hand. | Add panel; Review queue | One-tap confirm; rules remembered. | M | Must |
| 4 | **Multi-currency and region packs.** Money in local minor units with a currency code; tax and holiday tables by region. | CEO wants local prices and worldwide use. Not designed today. | Budget settings; Diet and Grocery prices | Currency from the household country; never auto-convert silently. | M | Must |
| 5 | **Goals with status** (On track, Ahead, At risk) for savings and debts. | Monarch Goals, YNAB Targets keep people using the app. | Widget M line, goals sheet | Status from contributions and date. | M | Must |
| 6 | **Undo and offline entry** (designed). | Rating M5. Basic trust. | Toast, queue | n/a | S to M | Must |
| 7 | **Review queue** ("Card Mode"): swipe one new transaction at a time to confirm or fix. | YNAB. Makes review a 10-second habit. | Widget L "Needs you" | Only things the rules were unsure of appear. | M | Should |
| 8 | **Bank connection** through an aggregator (optional, off by default). | Every leader. Real automation. | Settings | Transactions arrive and are categorised. | L | Should (CEO decides) |
| 9 | **Subscription and repeat detection** from recurring spend, with a cancel reminder. | Copilot, PocketGuard. Pure data on our side. | Needs-you line | "Netflix looks monthly: make it recurring?" | S to M | Should |
| 10 | **Weekly recap and "can we afford it?" answers** (AI, paid). | Monarch's AI and Weekly Recap. | Widget L, Sunday card | Built from your data. | M | Should |
| 11 | **Pace alert** ("you will pass the food limit on the 24th"). | PocketGuard. Needs only our data. | Notification, widget | Fires on its own. | S | Should |
| 12 | **Split by percent and more than two people** (flatmates, up to 5). | Splitwise. Two-person is hard-coded. | Transaction sheet | Remembers the usual split per category. | M | Should |
| 13 | **Envelope or zero-based option with rollover.** | YNAB, Goodbudget, EveryDollar. Couples like it. | Category sheet | Unspent rolls on its own. | M | Should |
| 14 | **Export CSV and backup**, and receipt attach. | Splitwise Pro, YNAB. Also a data-rights need. | Settings | One tap. | S | Should |
| 15 | **Debt payoff with interest and a payoff date**; net worth history line. | Rating partials. | Debts and accounts screens | Date computed. | M | Later |
| 16 | Payment-app settle (Venmo, PayPal), comments on an expense, Card-style sandbox. | Splitwise, YNAB. | | | M | Later |

Make the existing UI honest first: 11 tabs on a phone, a second near-copy at root `budget.html`, 209 KB against an 80 KB budget, 24 reads on open against 20.

---

## 3. What we do differently

1. **Budget feeds Diet.** Budget's food limit becomes the "$ a day" slider in Diet. The meal plan is priced and kept under it, and the plan's cost shows in Budget as planned food spend.
2. **Spending appears from the life apps.** Grocery trips (AUT-036), bills ticked as tasks (AUT-011), and later gym or app subscriptions land as expenses with no typing. No rival has any life app to read from.
3. **"What did that week of meals cost?"** Diet plan plus Grocery trips plus eating out give cost per meal and per day, and waste in dollars from expired stock.
4. **Two people, private by choice.** Mine and Shared on every item, split and settle for two, and no bank logins needed. Monarch and YNAB send bank credentials through an aggregator; we can offer a manual-first path as a privacy feature.
5. **Needs you, in one place.** Bills due, unsettled shared money, and unconfirmed transactions in one line across apps.
6. **Plans you can use.** Tax estimate, CD maturity and 90-day forecast with bills and debts, which no leader has.

---

## 4. Sharing inside Budget

| Who | Can see | Can do | Default |
|---|---|---|---|
| Household (two people) | Shared items; personal items at the chosen level | Mine and Shared, split, settle | Shared: edit. Personal: none or view, by choice. |
| **Buddy** | Goal status only (On track), never amounts | Cheer | Off |
| **Group** (up to 5, flatmates) | Shared bills and splits | Add, split by percent, settle | Off. Needs the two-person limit removed. |
| **Advisor or accountant** (read only) | Chosen categories, tax summary | Export | Off. Time-limited. |
| Child allowance (add only) | Own balance | Add own spending | Later |

We provide access only. We are not a financial adviser and make no claim that an advisor is qualified.

---

## 5. AI

Included in the paid app, behind the server door. Rules first.

| Job | What AI does | Fallback with no AI |
|---|---|---|
| Categorise | Suggests the category from store and note | Keyword and past-choice rules |
| Receipt reading | Store, date, total, lines | Type the total; CSV import |
| Weekly recap | A few sentences on where money went | Charts and a fixed template |
| Ask ("can we afford a trip in May?") | Answers from the forecast | Forecast chart |
| Detect subscriptions | Finds repeats | Repeat-amount rule |

Guards: AI never moves money, never posts without a confirm, and its numbers are recomputed by our code. Every answer carries "estimate, not financial advice".

---

## 6. Risks and limits

- **Financial claims.** No investment, tax or legal advice. The tax estimate is an estimate with yearly rules by region and must say so. Forecasts are not promises.
- **Bank connection.** Needs an aggregator (cost, coverage and rules not researched here), a privacy decision, store of credentials by the provider, and clear consent. Connections break. A bank link also changes App Store and privacy review.
- **PWA limits.** No background capture of purchases, no reading of bank texts, no push without an installed iPhone app. The Wallet or Shortcut route needs a proof on a real iPhone.
- **Receipts.** Contain personal data. Read on the server, keep totals and lines, delete the photo.
- **Money handling.** We hold no money. Settling is a record only; payment apps are links out.
- **Currency.** Amounts in whole minor units with a currency code. Never convert silently.
- **Public repo.** Docs and tests must carry no real balances, incomes or names.
- **Data safety.** Budget adds ids before saving but edits can still clash. Undo and a changes log are designed, not built.
- **Under 18.** Child roles need parent control and local law checks.

---

## 7. Open questions for the CEO

1. **Bank connection: yes, no, or later?** It is the biggest automation and the biggest privacy and cost decision. My advice: not at launch. Ship receipts, Shortcut and CSV first, and ask after real use.
2. **Which countries and currencies at launch?** Shared with Diet and Grocery. It decides tax tables, price packs and the currency work.
3. **Is Diet's "food limit" a Budget category or a separate setting?** My advice: a Budget category, so spend and limit live in one place.
