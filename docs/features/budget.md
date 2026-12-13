# Budget: feature list

App: `budget.html` at the repo root plus `apps/budget.html` (the app page, original look; no v2 layer) and Hub widget `assets/budget-widget.js`. IDs `BUD-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/budget.md](../system-map/budget.md).

Notes:
- Every money item has a scope: Mine (that person's own `budget-profiles/{P}/data/*`) or Shared (`budget-shared/*`): transactions, categories, bills, debts, accounts, investments, income, income categories, recurring, tax returns. Preferences (`prefs`) are per person. Browser key `budget-last-profile`.
- No amounts are listed in this file. All forms below take dollar values entered by the user.
- Phone/laptop: single responsive layout with an 11-tab bar; forms stack on phone.
- A second, root-level `budget.html` (2,419 lines, a near-copy of the app) also exists in the repo; it is not listed separately. See the coverage notes in FEATURES.md.

| ID | Feature (what the user can do, in plain words) | Screen / tab | Controls (labels) | Code (main functions) | Data (store) | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| BUD-001 | Choose whose budget (the two people); remembered; switch any time | Who's this? | profile cards | `showProfilePicker`, `enterProfile` | browser `budget-last-profile` | Hub profile | Phone and laptop |

## Navigation and quick add

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-010 | Back to the Hub | Header | "Home Hub" link | link | none | Hub | Phone and laptop |
| BUD-011 | Eleven tabs: Today, Overview, Transactions, Bills, Accounts & CDs, Investments, Income, Debt, Shared money, Forecast, Tax calculator | Tab bar | tab buttons | `showTab` | none | none | Phone and laptop |
| BUD-012 | Quick add an expense: Mine or Shared, amount, category, who paid (Bhargav paid / Anusha paid), Add | Quick add (Today) | Mine, Shared, "$ amount", category, who, Add | `refreshQa`, `qaScope`, `submitTxnForm` | `transactions` | Hub Budget widget | Phone and laptop |
| BUD-013 | Toast messages for actions | Whole app | toast | `toast` | none | none | Phone and laptop |
| BUD-014 | Money formatting and month labels (consistent across tabs) | Whole app | none | `fmtMoney`, `monthLabel`, `monthKey` | none | none | Phone and laptop |
| BUD-015 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Today

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-030 | Today snapshot: money left to spend this month | Today | snapshot card | `renderTodaySnapshot`, `moneySnapshot`, `renderSnapshotCard` | all stores | Hub Budget widget | Phone and laptop |
| BUD-031 | What is coming up (bills, debt minimums, paydays, maturing accounts) for the next days | Today | upcoming list | `renderTodayUpcoming`, `upcomingEvents`, `evRowHtml` | bills, debts, income, accounts | Hub widget | Phone and laptop |
| BUD-032 | Queue of things needing action: bills due, shared expenses not yet settled ("Resolve"), and more | Today | queue rows | `renderTodayQueue` | bills, transactions | none | Phone and laptop |

## Overview

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-050 | Choose what shows on the Overview page (Money snapshot, Your accounts, Budgets and categories, Spending charts) | Overview | "Choose what shows on this page", Add / edit | `OV_SECTIONS`, `applyOverviewPrefs`, `saveBudgetPrefs` | `prefs` | none | Phone and laptop |
| BUD-051 | Money snapshot (left to spend) with stats: income, spending, saved | Overview | stat tiles | `renderOverviewStats`, `monthIncome`, `monthSpend` | transactions | none | Phone and laptop |
| BUD-052 | Your accounts list (empty state prompts adding one) with per-account include/exclude from the snapshot (checking, savings and HYSA included by default) | Overview | account list, include toggles | `renderOverviewAccounts`, `accountIncluded` | accounts, `prefs` | none | Phone and laptop |
| BUD-053 | Budgets and categories: progress per category against its monthly budget | Overview | category bars, Manage | `renderCatProgress`, `categorySpendThisMonth` | categories, transactions | none | Phone and laptop |
| BUD-054 | Category chart (spend by category) and trend chart (months) | Overview | charts | `renderCategoryChart`, `renderTrendChart` | transactions | none | Phone and laptop |
| BUD-055 | Manage categories (Mine and Shared) | Overview | Manage | `openCatsModal` | categories | none | Phone and laptop |

## Transactions

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-070 | Add a transaction: Mine or Shared; Expense or Income; amount; date; category (with + New category and Manage); who; note | Add a transaction | Mine, Shared, Expense, Income, amount, date, category, who, Optional note, Add transaction | `submitTxnForm`, `refreshTxnForm`, `populateCategorySelect`, `resetTxnForm` | `transactions` | Hub widget | Phone and laptop |
| BUD-071 | Split a shared expense: 50 / 50 or "Exact amount owed" | Add a transaction | 50 / 50, Exact amount owed, owed field | `refreshTxnSplitUI`, `currentTxnSplit`, `myShareOf` | `transactions` | none | Phone and laptop |
| BUD-072 | Repeat a transaction: does not repeat, every week, every 2 weeks, every month, every year; repeat end date | Add a transaction | Repeat, end date | `refreshRepeatUI`, `saveRecurring`, `materializeRecurring`, `runRecurringCheck` | `recurring`, `transactions` | none | Phone and laptop |
| BUD-073 | Edit a transaction; Cancel edit | Transactions | ✎, Cancel edit | `editTxn` | `transactions` | none | Phone and laptop |
| BUD-074 | Repeat a past transaction again on a new date | Transactions | Repeat button | `repeatFromTxn` | `transactions` | none | Phone and laptop |
| BUD-075 | Delete a transaction | Transactions | ✕ | `deleteTxn` | `transactions` | none | Phone and laptop |
| BUD-076 | List filters: scope (All, Mine, Shared), category, search notes | Transactions | filter dropdowns, "Search notes…" | `renderTransactions` | `transactions` | none | Phone and laptop |
| BUD-077 | Recurring items list: summary, pause/resume, edit, delete | Transactions | Pause, ✎, ✕ | `renderRecurring`, `recurSummary`, `toggleRecurPause`, `editRecur`, `deleteRecur`, `recurDate`, `recurNext` | `recurring` | none | Phone and laptop |
| BUD-078 | Month grouping and totals | Transactions | month headers | `monthSpend`, `monthIncome` | `transactions` | none | Phone and laptop |

## Bills

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-090 | Add a recurring bill: Mine or Shared; name; amount; frequency (every month, 3 months, 6 months, year); due day (1 to 31); next due date; category (+ New category, Manage); autopay | Add a recurring bill | fields, Autopay, Add bill, Cancel edit | `submitBillForm`, `refreshBillForm`, `refreshBillFreqUI`, `saveBills` | `bills` | Hub widget | Phone and laptop |
| BUD-091 | Bill status: paid, due soon, overdue, upcoming, with days away | Bills | status chips | `billStatus`, `billStatusLabel`, `billDaysAway`, `billDueDate`, `billOccurrences` | `bills` | Hub widget | Phone and laptop |
| BUD-092 | Mark a bill paid (creates a transaction to review and save; bill marked paid once saved) and Log payment | Bills | Mark paid, Log payment | `markBillPaid`, `logBillPayment` | `bills`, `transactions` | Hub (bills appear as due items in the Hub's to-do list and can be paid or un-paid there) | Phone and laptop |
| BUD-093 | Edit and delete a bill ("Delete this bill?") | Bills | ✎, ✕ | `editBill`, `deleteBill` | `bills` | none | Phone and laptop |
| BUD-094 | "No recurring bills yet." empty state | Bills | text | `renderBills` | none | none | Phone and laptop |
| BUD-095 | Hub Today list can pay or un-pay a due bill (writes the same bill and transaction records) | (Hub) | none | `linkPayBill`, `linkUnpayBill` | `bills` | Hub, To-Do | See widgets.md |

## Accounts and CDs

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-110 | Add an account: name, type (Checking, Savings, HYSA, CD, Credit card, Loan, Investment), balance, APY, compounding per year, CD term (months), maturity date, note, Mine or Shared | Add an account or CD | fields, Add account, Cancel edit | `submitAccountForm`, `resetAccountForm`, `saveAccounts` | `accounts` | none | Phone and laptop |
| BUD-111 | Interest preview while typing | Account form | preview | `accountInterestPreview` | none | none | Phone and laptop |
| BUD-112 | Account list with stats; CDs maturing soon flagged | Accounts | list, stats | `renderAccounts`, `renderAccountsStats`, `accountsMaturingSoon` | `accounts` | none | Phone and laptop |
| BUD-113 | Edit or delete an account | Accounts | ✎, ✕ | `editAccount`, `deleteAccount` | `accounts` | none | Phone and laptop |

## Investments

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-130 | Add a holding: account, name, cost basis, current value, Mine or Shared | Add a holding | fields, Add holding, Cancel edit | `submitInvestmentForm`, `resetInvestmentForm`, `saveInvestments` | `investments` | none | Phone and laptop |
| BUD-131 | Holdings list with totals and gain/loss | Investments | list | `renderInvestments` | `investments` | none | Phone and laptop |
| BUD-132 | Edit or delete a holding | Investments | ✎, ✕ | `editInvestment`, `deleteInvestment` | `investments` | none | Phone and laptop |

## Income

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-150 | Add an income source: name, amount, frequency (Monthly, Biweekly, Weekly, One-time), next date, category, Mine or Shared | Add an income source | fields, Add income, Cancel edit | `submitIncomeForm`, `resetIncomeForm`, `saveIncome` | `income` | none | Phone and laptop |
| BUD-151 | Income categories (add, manage) | Income | categories | `incomeCatsFor`, `saveIncomeCats` | `incomeCats` | none | Phone and laptop |
| BUD-152 | Income list with next dates and monthly totals | Income | list | `renderIncome`, `incomeDates` | `income` | Forecast | Phone and laptop |
| BUD-153 | Edit or delete an income source | Income | ✎, ✕ | `editIncome`, `deleteIncome` | `income` | none | Phone and laptop |

## Debt

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-170 | Add a debt: name, balance, APR, minimum payment, due day, payoff strategy (None set, Avalanche highest APR first, Snowball smallest balance first), Mine or Shared | Add a debt | fields, Add debt, Cancel edit | `submitDebtForm`, `resetDebtForm`, `saveDebts` | `debts` | none | Phone and laptop |
| BUD-171 | Debt list with payoff order by chosen strategy and total | Debt | list | `renderDebt` | `debts` | none | Phone and laptop |
| BUD-172 | Debts due soon feed Today upcoming | Today / Debt | none | `debtsDueSoon` | `debts` | none | Phone and laptop |
| BUD-173 | Edit or delete a debt | Debt | ✎, ✕ | `editDebt`, `deleteDebt` | `debts` | none | Phone and laptop |

## Shared money

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-190 | Who owes whom: shared balance computed from shared expenses and who paid | Shared money | balance card | `sharedBalance`, `sharedExpensesWithOwed` | shared `transactions` | none | Phone and laptop |
| BUD-191 | Settle up: mark one expense settled, or settle all; "All settled up", "Nothing unsettled right now" | Shared money | Settle up, Settled | `settleTxn`, `settleAllShared`, `renderShared` | shared `transactions` | none | Phone and laptop |
| BUD-192 | List of settled expenses ("No settled expenses yet") | Shared money | list | `renderShared` | shared `transactions` | none | Phone and laptop |

## Forecast

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-210 | 30-day projected balance (headline) and a 30-day and 90-day breakdown: current balances plus scheduled income minus bills, recurring expenses and debt minimums | Forecast | forecast hero, two breakdown cards | `computeForecast`, `renderForecast`, `occurrencesWithin`, `occurrencesByDueDay`, `datesByDueDay` | many | none | Phone and laptop |
| BUD-211 | Explanation text of how each projection is built | Forecast | text | `renderForecast` | many | none | Phone and laptop |

## Tax calculator

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-230 | Estimate a tax return: year, filing status (Single, Married filing jointly, Married filing separately, Head of household), wages, freelance, interest, dividends, capital gains, itemised deductions (blank = standard), dependents, other credits, state rate, tax withheld; Mine or Shared | Tax calculator | fields, Calculate estimate | `readTaxForm`, `computeTaxReturn`, `bracketTax`, `ltcgTax`, `childTaxCredit`, `renderTaxResult`, `computeTax` | none until saved | none | Phone and laptop |
| BUD-231 | Save a calculation as filed; reopen or delete saved returns | Tax calculator | Save as filed, Load, Delete | `saveTaxAsFiled`, `loadTaxReturn`, `deleteTaxReturn`, `renderTaxReturnsList`, `saveTaxReturns` | `taxReturns` | none | Phone and laptop |
| BUD-232 | Download a summary file | Tax calculator | Download summary | `exportTaxSummary` | none | none | Phone and laptop |
| BUD-233 | Tax rules (brackets, thresholds) built in per year; must be reviewed every tax year | Tax calculator | none | tax tables in code | none | none | Needs yearly update |

## Categories

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-250 | Category manager: add category with colour and monthly budget, rename, delete (Mine or Shared) | Categories dialog | + New category, Manage, Add category, ✕ | `openCatsModal`, `renderCatsModal`, `modalCats`, `saveModalCats`, `seedCategories`, `saveCats` | `categories` | none | Phone and laptop |
| BUD-251 | Default categories created on first use | Background | none | `seedCategories` | `categories` | none | Background |

## Sync and cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| BUD-270 | Merged saving so two devices do not overwrite each other | Background | none | `mergedSave`, `idsOf`, `loadBudgetData` | all budget stores | none | Background |
| BUD-271 | Hub Budget widget (spend, bills, quick add) and Insights read these stores | (Hub) | none | `budget-widget.js`, `linkBudget` | budget stores | Hub | See widgets.md |
