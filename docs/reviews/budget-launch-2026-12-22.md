# Budget: launch check, lines A3, A6, A9, A11, A15 (2026-12-22)

Verifier P-5, Opus 5.5, a fresh agent. I did not build this. I tested a clean worktree of HEAD `d5f0fcd`. The release build (`node tools/release/build.js`, `dist/`) was served over real HTTP so the service worker runs. Every probe used real pointer clicks and real key presses at 390 (touch) and 1440. The other launch lines passed earlier (docs/reviews/budget-verify3-2026-12-21.md). I did not re-check them here.

Probes: `tools/test/launch1222/probe.js`, `probe2.js` and `a9-rules.test.js`. They sit untracked in the worktree `/home/claude/work/wt-launch-1222`, not in the shared tree. They ran on GitHub runners through `tools/ci/submit.js`. Logs and screenshots are in `/home/claude/work/review/launch/` (`*.log`, `budget/`).

The release build ends with "Build failed: a widget is over its first-paint budget". That fail is Training at 16.8 KB; Budget's peek is 3.2 KB. It still writes `dist/`. This is a B1 matter, listed under Notes.

## Verdict: FAIL (A3, A6, A9, A11, A15). Budget fails all five lines.

| Line | Result | One line |
|---|---|---|
| A3 Phone and laptop | **FAIL** | At 1440 the door is the Wide widget card. All 11 original tabs are 420 px side sheets, and nothing is a full-width page. |
| A6 Accessible | **FAIL** | Labels, reading order, Tab ring and reduced motion pass. Closing any Budget sheet drops focus to `<body>`, at 390 and at 1440. |
| A9 Sharing | **FAIL** | The rules emulator passes 9 of 9 Budget kinds. But a view-only partner is offered Add, Settle, Add to every section, and the tax and import fields, and the quick add **saves**. |
| A11 Offline | **FAIL (not proven)** | It opens and works offline from the release build: 27 of 27 sections and quick add. No test shows a change syncing after reconnecting with real Firestore. |
| A15 Best in class | **FAIL** | At launch, competitors still win on bank sync, live investments and net worth, credit score, alerts with the app closed, native apps and widgets, multi-currency, receipt itemising and partner chat. Details below. |

## A3: full-width desktop page, the whole app. FAIL

Evidence: `budget/budget-a3-1440.png`, `budget-a3-1440-dataactbmenu.png`, `budget-a3-390.png`, log `l1222b-budget-*.log`.

- **1440:** `app/budget/index.html` draws one widget, `data-type="budget"`, size W, 1104 × 710 px beside the 304 px nav. That is full width, not a phone cut-out. But it is the Wide **widget card**, and its lower third is empty. It has no page links: `.door-pages` is empty, while Training, Diet, To-Do and Chores have them. `doors/app-entry.js` `PAGE_LINKS` has no `budget` entry.
- **The rest of the app is behind "…" (All of Budget).** That sheet has 30 entries. Each one opens as a 420 px side sheet over the dimmed card. No section has a full-width page or a route.
- **390:** the L widget fills the phone. That is fine.

**Each tab of the original `apps/budget.html`, and where it is now on the laptop:**

| Original tab (full page, `showTab`) | On the 1440 door now | Missing as a laptop page |
|---|---|---|
| Today (quick add Mine/Shared, who paid, "Needs you now", "Next 14 days") | Quick add, "2 things need you" line and Latest 2 rows on the card. Needs-you opens a sheet. | The "Next 14 days" list is not on the page; it is in the Needs-you sheet. |
| Overview (accounts table with spendable ticks and editable balances, this month against budgets, Your/Shared categories with Manage, spending-by-category chart, 6-month chart, Customise this page) | 3 "closest to budget" meters and a 30-day spark on the card. The rest is in the **Overview**, **Categories** and **Insights and charts** sheets. | The whole Overview page: accounts table, all category meters, both charts and Customise. |
| Transactions (full add form with date, note, repeat, split, and a filterable list: All/Mine/Shared, category, recurring) | Card: amount, category and whose, plus "More details" (Add spending sheet). List: **History and search** sheet. | A full-width transaction table with filters. The card shows only the latest 2 rows. |
| Bills (add form and list) | Bills tab on the card, and the **Bills** sheet | A Bills page |
| Accounts & CDs (add form, list, projected value at maturity) | **Accounts and CDs** sheet | An Accounts page |
| Investments (holdings, cost basis against value) | **Investments** sheet | An Investments page |
| Income (sources, frequency, next date) | **Income** sheet | An Income page |
| Debt (balance, APR, minimum, payoff strategy) | **Debt** sheet | A Debt page |
| Shared money (unsettled and settled, settle up) | Shared tab on the card, and the **Shared money** and **Settle up** sheets | A Shared money page |
| Forecast (30-day **and 90-day** assumption cards) | A 30-day "Projected balance" spark on the card | A Forecast page. The **90-day breakdown (BUD-210) is not found anywhere**: in `features/budget` and `engines/budget`, `computeForecast` is only called with 30 days (`engines/budget/whatif.js:13`). This may also be an A1 gap. |
| Tax calculator (1040-style form) | **Tax estimate** sheet (11 fields) | A Tax page |
| Tab bar (BUD-011) | none on the laptop | No tab bar and no page links |

New things not in the original (Goals, Net worth, Food limit, What if, Reviews, Subscriptions, Advisor, Assistant, Import/Export, Receipt, Bank, Recap, Automations, Connections) are also sheets only.

**Smallest fix:** give Budget laptop pages the way To-Do does it (`PAGE_LINKS.budget` plus routed `#budget-<section>` pages drawn full width). Start with Overview, Transactions (History), Bills, Accounts, Debt, Shared, Forecast (with the 90-day card) and Tax. The mockup must be OK'd first, because this is a layout change.

## A6: labels, reading order, keyboard, reduced motion. FAIL

| Check | 390 | 1440 |
|---|---|---|
| Controls without a screen-reader name (DOM and Playwright aria tree) | 0 of 28 | 0 of 46 |
| `data-act` controls the keyboard cannot reach | 0 | 0 |
| Tab walk (90 presses): visible focus ring / focus on hidden or inert elements | ring on all, 0 hidden | ring on all, 0 hidden |
| Reading order (`budget-a6-390-aria.txt`) | sensible: month button, needs-you, panel radios, Search, All of Budget, amount, Add, category group, whose radiogroup | same |
| Sheets by keyboard (month, needs-you, history, All of Budget, Add spending): Enter opens, focus goes in, Tab stays in, Escape closes | 5 of 5 | 5 of 5 |
| **Focus after the sheet closes** | **`<body>` for all 5** | **`<body>` for all 5** |
| Reduced motion (`reducedMotion: 'reduce'`) | 0 running animations (normal: scrim-in 220 ms, look-grow 480 ms) | same |

**Fail:** after Escape (or Close) on any Budget sheet, focus is lost to `<body>`. The next Tab starts at the top of the page. The shell's own Add sheet, opened on the same door, returns focus to its button (`focusAfter: button quick.open`). So this is Budget's redraw after close, not the sheet kit. `core/ui/sheet.js:73` only refocuses the opener if it is still connected, and Budget redraws the card, which replaces the opener. Smallest fix: after a redraw, refocus the element with the same `data-act` as the opener. To-Do does this in `redrawSheet`.

Not tested: a real screen reader (VoiceOver or TalkBack). The 30 sections behind All of Budget were opened by click (A9 and A11 runs), not each one by keyboard.

## A9: view-only partner. FAIL

**Rules emulator (GitHub, `l1222-a9rules`, 16 of 16 pass).** My test file `tools/test/launch1222/a9-rules.test.js` covers every Budget kind: transactions, budgetCategories, bills, recurring, debts, accounts, investments, incomeSources and taxReturns. For each kind it checks:
- With no share doc, or with `none`, the partner can read neither the doc nor the list.
- With `view`, the partner can read the doc and a query, but cannot create, update, soft-delete, hard-delete or overwrite without a history entry.
- With `edit`, the partner can update and create when a history entry is written, can never hard-delete, and cannot update without the history entry.
- A stranger is refused.

The full rules suite also passes: 202 of 202 (`launch-a9-rules`). Household-scope budget records (`households/{hid}`) are open to both members by design. R-9 levels apply to personal records only.

**Screens (dist, Switch person to Sam, `?partneredit=0`, so the bar says "Showing Sam's day. You can only view it.").** At both 390 and 1440, a view-only partner is offered:
- On the card: the **Add panel**, with the amount field, 6 category chips, Mine / "Shared, I paid" / "Alex paid", and **Add**. A real click typed 7 and pressed Add. The toast said **"$7 added to Groceries" with Undo**, so the change was saved (`BUDGET view 390/1440` in `l1222c-pages-*.log`; `budget-view-quickadd-390.png`).
- **Needs you:** "Settle all".
- **Add spending** sheet ("More details"): every field and **Save**.
- Sections: **Add** in Accounts, Income, Bills, Debt, Investments and Categories; **Add a goal**; the Food limit fields; the What-if fields; 11 Tax fields; Import (file and paste box); and in Shared money, "Settle all", "Settle up" and three single Settle buttons.
- The race probe shows the change controls appear about 2 s after load, once the full app replaces the peek. They stay on reload, so this is not a timing glitch.

With edit, the same controls show, as they should. In production the rules above would refuse these personal-record writes, so the partner would see a failed save. On the dev door it saves.

**Smallest fix:** gate Budget's add, edit, settle and save controls on the share level, as To-Do does (`features/view-only.js`). Cover it in `features/integration/partner-view.test.js`.

## A11: offline from the release build, and sync. FAIL (sync not proven)

- **Opens offline:** after one online visit with no taps, the service worker controls the page (`ready controller=true`, caches `hub-app-shell-r8ce6e2e1` and `hub-app-lazy-r8ce6e2e1`, 209 and 210 entries). Then `context.setOffline(true)` and a fresh navigation. The door opens with the widget ready, no JS errors and no failed requests, at 390 and 1440 (`budget-a11-*-offline.png`).
- **Works offline:** quick add 12 gives "$12 added to Fun" with Undo (390) and "$12 added to Health" with Undo (1440). All **27 sections** behind All of Budget opened offline with content and no error text, including ones never opened online: Overview 382 characters, Tax 575, Insights 699, Automations 618 (`OFFLINE budget` in `l1222c-offline-*.log`).
- **Sync when back online: not proven.** The release doors run the dev memory store (`app/config.js` `RELEASED = []`), so a browser test has no server to sync with. What is proven is unit level only: `data/store` tests 35 of 35. These include "offline: writes show at once, status counts them, they reach the server when back online" (memory backend) and the Firestore backend against a fake SDK. No test runs the real Firestore offline cache from a door against the emulator. **Smallest fix:** an emulator journey: a door in firebase mode on the emulator, offline add, back online, then check the record on the server.

## A15: against every competing app. FAIL

Competitors checked: the market file (YNAB, Monarch, Copilot) plus Rocket Money, Simplifi, PocketGuard, EveryDollar, Goodbudget, Honeydue, Splitwise, Empower, NerdWallet, WalletHub, Zeta and Origin. Sources: Engadget's 2026 roundup, NerdWallet's 2026 list, the Splitwise App Store page and useorigin.com's couples list.

Where a competitor still wins at launch:

| # | Where they win | Who | Ours today |
|---|---|---|---|
| 1 | **Automatic bank import with auto-categorising** | YNAB, Monarch (Plaid, MX, Finicity), Copilot, Rocket Money, Simplifi, PocketGuard, EveryDollar Premium, Goodbudget Premium, Honeydue, Empower, NerdWallet | Client built but switched off (README "Needs native / paid": bank link, provider keys, contract and privacy review). Everything is typed or imported from a file. |
| 2 | Live investment and net-worth tracking, with home and car values | Monarch (Zillow, car value), Copilot (Zillow, investment performance), Empower | Holdings and net worth are typed by hand |
| 3 | Credit score monitoring | NerdWallet, WalletHub, Rocket Money | none |
| 4 | Cancel subscriptions for you, negotiate bills | Rocket Money | Subscriptions are found, nothing more |
| 5 | AI that learns categories, and a chat over your money | Copilot (Intelligence), Monarch assistant | Recap and "Can we afford it?" sit behind a key that is off at launch |
| 6 | Alerts with the app closed (bill due, low balance, over pace) | Rocket Money, PocketGuard, Honeydue, YNAB, Monarch | Push needs the server and native (README) |
| 7 | Native apps, home and lock-screen widgets, Apple Watch, Face ID lock | Copilot (iOS and Mac), YNAB, Monarch, Rocket Money, Simplifi | A PWA; Face ID listed as native |
| 8 | Group splitting outside the household, 100+ currencies with conversion, simplified debts across a group | Splitwise | Household of 2 to 5, one currency (exchange rates need a paid service) |
| 9 | Receipt OCR with itemising, and 10 GB of receipt photos | Splitwise Pro | Receipt reading is AI behind a key that is off |
| 10 | Partner chat and comments on a transaction, per-account privacy | Honeydue; Monarch (roles) | No comments on transactions (no "comment" anywhere in `features/budget` or `engines/budget`); Mine/Shared split only |
| 11 | Desktop layout: a full web app with pages | YNAB, Monarch, Simplifi, PocketGuard, Empower | Wide card plus side sheets (A3) |
| 12 | Proven reliability: years of uptime, millions of ratings | all the large ones | not launched |

Where Budget matches or beats them (for the record): links to Diet and Grocery (the food limit), tasks from bills, settle links (Venmo, PayPal.me and Cash App), a real debt payoff plan, a US tax estimate, What-if, Undo on every change, and no ads or upsell inside one household.

A fresh rater scoring every METRICS.md measure at 10 was not part of this pass.

## SIGNOFF

`| 2026-12-22 | Launch check A3/A6/A9/A11/A15: Budget (d5f0fcd, clean worktree, dist) | Verifier (P-5) | Opus 5.5 | FAIL (5 of 5) | docs/reviews/budget-launch-2026-12-22.md. A3 laptop = Wide card + 30 side sheets, no page for any of 11 original tabs, 90-day forecast not found; A6 focus to body after every Budget sheet; A9 rules 9/9 kinds pass but view-only partner offered Add/Settle/Save and quick add saved; A11 offline open + 27 sections + add work, sync not proven end to end; A15 bank sync, investments, credit, alerts, native, Splitwise-style groups still win |`

## Notes (outside A3/A6/A9/A11/A15)

- `node tools/release/build.js` at HEAD exits with "Build failed" (Training first paint 16.8 KB, over its recorded debt). That is B1.
- The 90-day forecast missing may be an A1 parity gap (BUD-210). It is worth a look by the builder.
