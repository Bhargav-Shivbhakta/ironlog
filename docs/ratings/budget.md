# Rating: Budget

Rated 2026-12-17 by the product analyst, method in [METRICS.md](METRICS.md). **Old** = the live app today; **New** = the approved design as specified (core-jobs, automation map, home map, Today mockup rev 4). Scores are 0-10, floored to one decimal, never rounded up. No code was run: Old scores come from the feature docs, the data-model audit, PERFORMANCE.md and CHECKS-BASELINE.md; New scores come from the design documents, so they are promises, not measurements.

## Summary

| Metric | Weight | Old | New |
|---|---|---|---|
| M1 Features | 25% | 5.1 | 5.7 |
| M2 Automation | 20% | 5.5 | 5.9 |
| M3 Ease of use | 15% | 5.5 | 9.0 |
| M4 Cross-app links | 10% | 7.7 | 8.3 |
| M5 Reliability / data safety | 10% | 5.0 | 7.5 |
| M6 Speed | 5% | 5.5 | 5.5 |
| M7 Accessibility | 5% | 4.5 | 8.0 |
| M8 Sharing / household | 5% | 6.0 | 7.0 |
| M9 Design quality | 5% | 4.0 | 7.5 |
| **Weighted total** | 100% | **5.4** | **6.9** |

**Reading the result.** Budget is wide (tax, CDs, debt, forecast, split and settle) but entirely manual: leaders import transactions, categorise them and detect subscriptions on their own. Neither Old nor New has bank sync, rules, goals or receipts, so the biggest gap is untouched by the redesign. New wins on undo, tap counts and reliability design.

## Evidence per metric

**M1 Features.** Market list below has 35 features from YNAB, Monarch Money, Copilot, Splitwise, plus PocketGuard, Honeydue, Goodbudget, EveryDollar, Empower (NerdWallet roundup). Have = 1, Partial = 0.5, Missing = 0. Old 18/35, New 20/35. Leaders are bank-connected; Home Hub Budget is manual entry. Features that Home Hub has and no leader has (tax estimate, CD maturity, 30/90-day forecast with bills and debts) are counted as Have.

**M2 Automation.** Core jobs weighted by how often they happen (weight in the table). A job scores 1 if it needs no typing (automatic, suggest-then-confirm or one tap), 0.5 if typing is only sometimes needed, 0 if always typed. Old 5.5, New 5.9. Capturing each purchase is the highest-frequency job and is 100% typed in both Old and New (no bank connection in either), so it carries weight 4. This is the main reason both scores are low.

| Job | Weight | Old | New | Note |
|---|---|---|---|---|
| Record every purchase or income (weight 4: daily, all typed) | 4 | 0 | 0 | no bank sync in Old or New |
| See money left and the pace | 1 | 1 | 1 |  |
| Quick add (amount, category) | 2 | 0 | 0 | amount typed |
| Mine or Shared and who paid | 1 | 0 | 0 | typed with the amount |
| Undo | 1 | 0 | 1 | Old: no Undo |
| Full transaction: split, repeat, note | 1 | 0 | 0 | typed |
| See recent | 1 | 1 | 1 |  |
| Filter All / Mine / Shared | 1 | 1 | 1 |  |
| Edit, delete, repeat a transaction | 1 | 0.5 | 0.5 | repeat is a tap; edit typed |
| See what is coming (bills, paydays) | 1 | 1 | 1 |  |
| Needs-you list | 1 | 1 | 1 |  |
| Pay or unpay a bill | 2 | 1 | 1 | BUD-092; AUT-011 ticks it |
| Who owes whom, settle | 1 | 1 | 1 |  |
| Category progress | 1 | 1 | 1 |  |
| 30-day forecast | 1 | 1 | 1 |  |
| Bills become tasks and reminders | 1 | 1 | 1 | AUT-010 parity |
| Trip spending lands in Budget | 1 | 1 | 1 | AUT-036 |
| Regular income and rent appear on their own | 1 | 1 | 1 | recurring |
| Categorise a transaction | 2 | 0.5 | 0.5 | pick from a list; no suggestion |
| Keep account balances right | 1 | 0 | 0 | typed |

**M3 Ease of use.** Taps from Today to finish each core job (estimated from the tab structure and the widget design; **not clocked on a device**). Score = 7 x share of jobs at 2 taps or fewer (3 taps = half) + up to 3 for label clarity and first-use steps. Old 57% of jobs within 2 taps, New 93%. Clarity: Old 1.5/3, New 2.5/3. Old: the Hub Budget widget gives quick add and pay-bill; most other jobs are in an 11-tab app. New: sheets and panels in the widget (7 of 14 jobs drawn or sheet-designed today).

| Job | Old taps | New taps |
|---|---|---|
| See money left | 1 | 1 |
| Quick add | 2 | 2 |
| Mine / Shared and who paid | 3 | 2 |
| Undo | 5 | 1 |
| Full transaction | 4 | 3 |
| Recent | 3 | 1 |
| Filter | 3 | 2 |
| Edit / delete / repeat | 3 | 2 |
| Coming bills | 1 | 1 |
| Needs-you | 3 | 1 |
| Pay a bill | 1 | 1 |
| Settle up | 3 | 2 |
| Category progress | 3 | 2 |
| Forecast | 3 | 3 |

**M4 Cross-app links.** Each natural link: automatic = 1, one-tap confirm = 0.5 (Old) or 0.75 (New, suggested-then-confirm), none = 0. Old 7.7, New 8.3.

| Link | Old | New | Evidence |
|---|---|---|---|
| Bills become Pay tasks and reminders | 1 | 1 | AUT-010 parity |
| Task ticked marks the bill paid and logs expense | 1 | 1 | AUT-011 parity; Budget L Pay / Unpay |
| Grocery trip spending lands as an expense | 1 | 1 | AUT-036 parity |
| Bills show in Today and Schedule | 1 | 1 | AUT-021 parity |
| Overdue bills in the evening nudge | 1 | 1 | AUT-017 |
| Shared expense unsettled appears in Needs you | 0.5 | 1 | BUD-032 queue; New: Needs you line |
| Paydays and bills in Calendar | 0.5 | 0.5 | BUD-031 in Budget only; Calendar link not specified |
| Gym or diet costs from other apps | 0 | 0 | none |
| Insights uses spend | 1 | 1 | BUD-271 |

**M5 Reliability / data safety.** Old 5.0, New 7.5. Old: Budget adds ids it has not seen before saving (low-medium conflict risk; edits and deletes can still clash). Personal and shared scopes are separate documents, never trimmed (about 0.3-0.5 MB per year per scope). A second root-level `budget.html` near-copy still exists (DATA-MODEL, FEATURES). No Undo (the toast has none); delete asks to confirm. Export is the tax summary only. Offline not tested. New: every change has toast Undo and a changes log; offline queue specified; unbuilt, so 7.5.

**M6 Speed.** Old 5.5, New 5.5. `apps/budget.html` is 209 KB raw / 52 KB gzip (S-2 80 KB: FAIL x2.6), 24 reads on open (budget 20: FAIL), first paint 0.76 s, largest 0.98 s, no long tasks (PERFORMANCE.md). Root `budget.html` is 163 KB. New is unmeasured, so it gets the Old score.

**M7 Accessibility.** Old 4.5, New 8.0. Old: unmeasured for Budget (not in the contrast sweep); 11 tabs on a phone, ✎ ✕ glyph controls. New: design-system rules and white-on-accent labels; not yet tested on Budget.

**M8 Sharing / household.** Old 6.0, New 7.0. Old: Mine and Shared on each item, split and settle, who-paid per person; shared balance for exactly two people (`otherProfile()` hard-coded). New: household budget visible to both, personal budget by Me/partner switch (BUD-001 in DATA-MODEL section 6).

**M9 Design quality.** Old 4.0, New 7.5. Old: original look, 11-tab bar, glyph icons. New: widget in the design system; critic sign-off pending.

## Category feature list (whole market)

Kind: **C** common (in most leaders), **R** rare but great (in one or two, or in none of the big names). Have / Part (partial) / Missing.

| # | Feature | Kind | Seen in | Old | New | Note |
|---|---|---|---|---|---|---|
| 1 | Bank sync / transaction import | C | YNAB, Monarch, Copilot, PocketGuard, Empower | Missing | Missing | All entry is typed |
| 2 | Auto-categorisation and rules | C | Copilot, Monarch, YNAB | Missing | Missing | Category picked by hand |
| 3 | Category budgets with progress | C | YNAB, Monarch, Copilot, EveryDollar | Have | Have | BUD-053, 250 |
| 4 | Zero-based or envelope method | C | YNAB, EveryDollar, Goodbudget | Missing | Missing | Plain monthly category limits; no 'give every dollar a job' |
| 5 | Rollover of unspent money | C | Copilot, YNAB | Missing | Missing | Not designed |
| 6 | Savings and payoff goals with status | C | Monarch Goals (On track, Ahead, At risk), YNAB Targets | Missing | Missing | No goals |
| 7 | Recurring transactions | C | YNAB, Monarch, Copilot | Have | Have | BUD-072, 077 |
| 8 | Bill tracker: due, paid, overdue, autopay | C | PocketGuard, Honeydue, Monarch | Have | Have | BUD-090-095; AUT-010, 011 |
| 9 | Bill reminders and nudges | C | Honeydue, PocketGuard | Have | Have | AUT-010 (3 days), AUT-017 |
| 10 | Subscription detection and cancel help | R | Copilot, PocketGuard | Missing | Missing | Not designed |
| 11 | Shared plus private money per person | C | Honeydue (choose what to share), Monarch household | Have | Have | Mine / Shared scopes on every item (BUD note) |
| 12 | Split expenses: equal and exact | C | Splitwise | Have | Have | BUD-071 |
| 13 | Split by percentage / shares, several payers | C | Splitwise | Part | Part | Only 50/50 and exact |
| 14 | Who owes whom, settle up | C | Splitwise, Honeydue | Have | Have | BUD-190, 191 |
| 15 | Simplify debts across a group | R | Splitwise | Have | Have | Only two people, so not needed |
| 16 | Settle through payment apps (Venmo, PayPal) | R | Splitwise (US) | Missing | Missing | Not designed; manual |
| 17 | Multiple currencies | C | Splitwise (100+) | Missing | Missing | Not designed |
| 18 | Net worth over time | C | Monarch, Copilot, Empower, YNAB reports | Part | Part | Accounts and holdings listed; no history line |
| 19 | Investments and holdings | C | Monarch, Copilot, Empower | Have | Have | BUD-130-132 (manual values) |
| 20 | Debt payoff planner (avalanche, snowball) | C | YNAB loan calculator, PocketGuard | Part | Part | BUD-170, 171 order only; no interest or date saved |
| 21 | Cash-flow forecast (30 / 90 day) | R | Monarch (coming), Copilot predictions | Have | Have | BUD-210 with bills, income, debts |
| 22 | Left-to-spend snapshot and pace | C | PocketGuard (Pace alert), Copilot | Have | Have | BUD-030, 051; widget pace bar |
| 23 | Spending reports and charts | C | YNAB, Monarch, Copilot | Have | Have | BUD-054; stays in app |
| 24 | AI assistant, insights, weekly recap | R | Monarch (AI, Insights, Weekly Recap), Copilot (assistant) | Part | Part | Hub Insights is a weekly score; no money Q and A |
| 25 | Receipt photo attach and itemised split | R | YNAB Photo Upload, Monarch Receipt Scanning, Splitwise OCR (Pro) | Missing | Missing | Not designed |
| 26 | Review queue / Card Mode (swipe one at a time) | R | YNAB Card Mode | Missing | Missing | Not designed |
| 27 | What-if sandbox for the plan | R | YNAB Plan Reset | Missing | Missing | Not designed |
| 28 | Comments and edit history on an expense | R | Splitwise | Missing | Part | New: changes log (T-112) records who and when |
| 29 | Undo | C | modern apps | Missing | Have | Old: confirm on delete only; New: toast Undo |
| 30 | Home widget with quick add | C | Copilot, Monarch | Have | Have | Hub widget (BUD-271) |
| 31 | Export (CSV, JSON) and backup | C | Splitwise Pro, YNAB | Part | Part | Tax summary download only |
| 32 | API / assistant connector | R | YNAB (API, MCP), Monarch | Missing | Part | Claude connector designed (17.10 C); money kinds need scopes |
| 33 | Tax estimate | R | none of the leaders | Have | Have | BUD-230-233; needs yearly rule update |
| 34 | Account types incl. CD maturity and APY | R | none of the leaders | Have | Have | BUD-110-113 |
| 35 | Offline entry that syncs later | C | Splitwise | Part | Part | Not verified in Old; New: designed offline queue |

## Top 5 missing features, ranked

1. **Bank import and auto-categorisation**: every leader does it; typing each purchase is why budget apps get abandoned. Needs a data aggregator (a paid, external service) and a privacy decision, so it needs the CEO's OK.
2. **Goals and targets with status**: savings and payoff goals with 'on track' state are the main reason people stay (Monarch Goals, YNAB Targets).
3. **Receipt photo to transaction (and split)**: fastest capture without bank access; Monarch, YNAB and Splitwise Pro have it. Works with the existing Mine/Shared split.
4. **Subscription detection from recurring transactions**: finds money to save with no typing; Copilot and PocketGuard lead. Can run on our own recurring list first.
5. **Rollover and zero-based option**: unspent money carries forward; the method that fits couples who 'give every dollar a job'.

## Manual-entry jobs that could be automated

| Job done by typing today | Could become | How |
|---|---|---|
| Every purchase typed | Bank import, or receipt photo, or Apple Pay / notification capture | needs a connector decision; receipts is the no-bank path |
| Choosing a category | Suggest from the note and past choices; one-tap confirm | local rules first, AI later (paid) |
| Who paid and Mine/Shared | Default from who is logged in and the usual split | remember the last choice per category |
| Rent, subscriptions, salary | Detect repeats and offer 'make recurring' | use existing recurring engine |
| Entering balances | Update from import or a monthly confirm prompt | one tap 'still correct' |
| Settling up | Mark settled when a matching transfer is logged | needs import; else one tap |

## Standout features from the wider market

Beyond the named leaders: roundups, indie and newer apps. "Fit" is my judgement for Home Hub (two people, one household, PWA, no bank access today).

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| YNAB | Card Mode (swipe one transaction at a time), Plan Reset sandbox, MCP server and public API, Loan calculator showing interest saved | Makes review a 10-second habit | High: Card Mode suits a needs-review queue |
| Monarch | Goals with On track / Ahead / At risk, Weekly Recap, receipt split, Insights flags on unusual spending, household members page, forecasting coming | Guidance, not just records | High: goals and weekly recap |
| Copilot | Automatic categorisation, predictions, subscription detection, rollover; Apple-only | Does the work | High for categorisation ideas; bank access needed |
| PocketGuard | 'Left after bills, debts and savings', Pace alert, subscription tracker with cancel help | One honest number | Medium: we have left-to-spend; add Pace alert (needs only our data) |
| Honeydue | Couples choose what to share; in-app chat; bill reminders; spending-limit alerts | Privacy by choice | High: matches our sharing model |
| Goodbudget | Envelope budgeting with no bank sync, balances entered manually | A manual-entry app people still love | High: fits our no-bank reality |
| EveryDollar | 'Margin finder' to find spare money; zero-based | Teaches the method | Medium |
| Splitwise | Simplify debts, Venmo/PayPal settle, itemised receipts, offline entry, comments, edit history, restore deleted bills | Best-in-class shared expenses | Medium: comments and restore fit; simplify not needed for two |
| Empower | Free dashboard with net worth and portfolio | Free net worth view | Low |

## What was not checked

- YNAB features page does not mention scheduled transactions or Age of Money, so they were not used. Copilot's own pages could not be fetched (the App Store page failed); its features come from the NerdWallet roundup only. Monarch comes from its Winter release post.
- No device test. Budget's offline behaviour and accessibility were not measured.
- Prices and plans were not compared.

## Sources

- YNAB features: https://ynab.com/features
- Monarch Winter release: https://www.monarch.com/blog/winter-release
- NerdWallet best budget apps 2026 (Monarch, YNAB, Goodbudget, Empower, PocketGuard, Honeydue, EveryDollar, Copilot): https://www.nerdwallet.com/finance/learn/best-budget-apps
- Splitwise App Store listing: https://apps.apple.com/us/app/splitwise/id458023433
- Copilot Money (search results, pages not opened): https://www.copilot.money/faq
- Repo: docs/features/budget.md, core-jobs.md section 7, 17-automations-2.md (AUT-010, 011, 017, 021, 036), DATA-MODEL.md (budget stores, write risk), PERFORMANCE.md, CHECKS-BASELINE.md
