# Budget (feature): widget, sheets, server contract

Widget S / M / L / Wide / Tall and its sheets, from the approved mockup `design/widgets/budget.html`, on the Budget engine (`engines/budget/`).
Register only through `register.js` (`registerBudget({registry, bus, today, engine?, partnerName?, services?, ownerHousehold?})`). `features/today/catalog.js` is not touched.

| File | What |
|---|---|
| `register.js`, `widget.js` | registry entry (`type:'budget'`, app colour gold), draw, delegate click router (`data-act="b.<name>|<arg>"`), toast with one Undo per change |
| `model.js` | state + actions; one `engine.derived()` read; writes return `{msg, undo}` |
| `views.js`, `sheets.js` | widget bodies and sheets: `tx`, `month`, `needs` (mockup) + `menu`, `review`, `import`, `autos`, `services` (added, see below) |
| `budget.css` | lifted from the mockup (+ long-content rules); `fit.js` = the mockup's `fill()` |
| `dev.js`, `sample.js`, `long-sample.js`, `preview.html` | in-memory store with made-up data. `preview.html?widgets=budget:L&look=daylight&long=1&sheet=needs` |
| `extras.js` | finish round sheets (lazy): `history`, `reviews`, `networth`, `whatif`, `settleup`, `advisor`, `assistant` (opened from the hub; History also from the Recent tab's Search chip) |
| `model.test.js`, `automations-wire.test.js`, `open-link.test.js` | 12 tests: all sizes × 3 looks, quick add, 3-member split and edit, bill pay, settle, empty book, automations in 3 modes, bank link window |

Run: `node --test engines/budget/test/*.test.js features/budget/*.test.js` (all pass). Proof commands are at the end.

## Finish round (2026-12-17)
Engine (pure, 13 tests in `engines/budget/test/finish.test.js`, 7 deliberate breaks caught by `engines/budget/test/mutate-finish.sh`):
`find.js` filters and search (one pass, paged, month headers), `whatif.js` (changes: for good / months / one-off, never saved to the book), `settleup.js` (your payments, Venmo / PayPal.me / Cash App links, copy text, per-person "I paid"), `networth.js` + `engine.recordNetWorth()` (one snapshot a month in the settings record), `reviews.js` (advice first, numbers behind Why?, `.cmpt` tables, shared counts only your part), `advisor.js` (snapshot of chosen categories only, token hash, 7 days default, 30 max, revoke, escaped page), `assistant.js` (read-only scopes, no write tool, sync copy), `services/links.js`, `cache.js`.
Server contract added (adapters `advisor`, `assistant`, off until they answer `enabled`): `advisor.config {}` -> `{enabled}`; `advisor.publish {linkId, tokenHash, expiresAt, snapshot}` -> `{url}` (we append `#token` on the device, the server never sees it; it serves `advisor.viewHtml(snapshot)` and checks `advisor.check`); `advisor.revoke {linkId}`; `assistant.config {}`; `assistant.publish {grantId, tokenHash, scopes, expiresAt}` -> `{endpoint}`; `assistant.sync {grantId, payload}` (server answers the assistant from this copy, deletes it on revoke or expiry); `assistant.revoke {grantId}`. The assistant switch needs an AI feature (`aiRecap` or `aiAsk`) turned on first.
Settings record additions (no new kind): `netWorth`, `whatif`, `payHandles` (how to pay each person, typed by you), `advisorLinks`, `assistantGrants`.
Widget change to approve: a "Search" chip in the Recent tab; hub rows for History, Reviews, What if, Net worth, Settle up, Advisor link, Assistant connector; Repeat on the form is chips (Never, Weekly, Every 2 weeks, Monthly, Every year) plus Until.

## Peek (first paint) and open questions from the finish round
`peek.js` (0.5 KB gzip, `peekBudget(h, registry, c)`): the first paint on Today draws the widget body the real widget stored last time on this device (key per person, size, look), with no engine, views or sheets; a tap on a Budget control calls `c.ensure('budget')` and repeats the tap. The real widget refreshes the stored body after every load and change. Budget's first-paint total in `node tools/release/build.js` is still 34.6 KB because `features/integration/lazy.js` (not mine) loads `register.js`: the lead must add `peeks.budget = peekBudget` and let the `budget` loader section use `peek.js` for the first paint. Nothing was re-recorded with `--write-budget`.
Questions: (1) peek needs the signed-in person's id: it reads `h.uid()`, `h.me()` or `c.uid`; which does the hub give? Without one it shows "Opening…", never a cached body. (2) `c.ensure` is passed to the peek (the lazy registry's `ensure`). (3) Sign-out should clear keys starting `budget.peek.`. (4) Kit icons missing: `copy`, `sliders-horizontal` (used `list-filter`; Copy buttons are text only). (5) Server builder: adapters `advisor` and `assistant` (below). (6) Security: Firestore rules unchanged, the new data lives in the existing Budget settings record (`netWorth`, `whatif`, `payHandles`, `advisorLinks`, `assistantGrants`); the hashes are stored, never the tokens.

## Server contract

The client calls `call(name, body)` (a Firebase callable in the app, a fake in tests) and always gets `{ok:true, ...}` or `{ok:false, error:{code, detail?}}`.
A thrown network error becomes code `network`. Plain messages for every code live in `engines/budget/services/errors.js` (the client owns the words; the server only sends the code).
Every endpoint: requires sign-in (`unauthenticated`), checks the paid plan (`not-entitled`), returns `off` while its key is missing (the Settings toggle stays off and shows why), rate-limits (`rate-limited`). Server code lives in `functions/adapters/bank` and `functions/adapters/receipts` (and `ai`, `rates`).
Secrets (provider keys, access tokens) never reach the client. The server stores the bank access token; the client only holds `connectionId`.

### `functions/adapters/bank` (Plaid for US/CA, TrueLayer for UK, GoCardless for EU)
| Call | Request | Response |
|---|---|---|
| `bank.config` | `{}` | `{enabled, providers:['plaid'..], regions:['US'..], connections:[{id, provider, institution, accounts:[{id,name,mask,type}], cursor, consentExpiresAt?:ISO, error?:code, syncing?, syncedAt?}]}` |
| `bank.linkToken` | `{region:'US', provider}` | `{linkToken?, authUrl?, state}` (Plaid: `linkToken`; TrueLayer/GoCardless: `authUrl` + `state`) |
| `bank.exchange` | `{provider, publicToken?, code?, requisitionId?, institution?, state}` | `{connectionId, institution, accounts:[{id,name,mask,type,balance?}], consentExpiresAt?}` (`no-accounts` if none shared) |
| `bank.setAccounts` | `{connectionId, accountIds:[..], map:{bankAccountId: budgetAccountId}}` | `{}` |
| `bank.sync` | `{connectionId, cursor}` | `{added:[B], modified:[B], removed:[bankId], cursor, balances:[{accountId,balance}]}`; `B = {id, accountId, date:'YYYY-MM-DD', amount (negative = money out), name, merchant?, pending?, pendingId?}` |
| `bank.reauthToken` | `{connectionId}` | `{linkToken?, authUrl?}` |
| `bank.reauthDone` | `{connectionId, code?, requisitionId?}` | `{}` |
| `bank.disconnect` | `{connectionId, deleteData}` | `{}` (server revokes at the provider and deletes its token) |

`openLink({provider, token, authUrl, mode:'create'|'update'})` is the browser half (Plaid Link script, or a redirect/popup for TrueLayer/GoCardless); it resolves `{publicToken|code|requisitionId, institution}`, `{cancelled:true}` or `{failed:true}`. It is app glue, not built here (needs the provider's script and keys).
Codes: `off not-entitled unauthenticated network rate-limited provider-down institution-down login-required consent-expired cancelled invalid-link no-accounts not-supported unknown`.

### `functions/adapters/receipts`
| Call | Request | Response |
|---|---|---|
| `receipts.config` | `{}` | `{enabled, capLeft?}` |
| `receipts.read` | `{image: base64, mime, currency}` | `{receipt:{store, date, total, currency, lines:[{name,amount,qty}], confidence}}` (photo deleted after reading) |
Codes: `off not-entitled ai-cap ai-key unreadable too-large bad-type rate-limited network`. The client checks type (JPEG/PNG/WebP/HEIC) and size (8 MB) first; lines that do not add up to the total show a warning, never a silent fix.

### `ai` and `rates`
`ai.config {}` → `{recap, ask}`; `ai.recap {facts}` → `{text}`; `ai.ask {question (≤300), facts}` → `{text}`. The client shows AI text only if every number in it is in `facts`; otherwise the plain recap. `rates.get {}` → `{rates:{USD:1, EUR:0.9..}}` (display only, nothing converted or stored).

### Apple Pay Shortcut endpoint (`engines/budget/shortcut.js`, pure handler)
`POST {token, amount, merchant, card?, currency?}` → `200 {ok, queued}` (record lands in Review), `200 {duplicate}`, `400`, `401` (same for every bad token), `405`, `429`. Server supplies `find(tokenHash)`, `recent`, `dupes`; only the SHA-256 of the token is stored. Not proven on a real iPhone.

## What is in the Budget app (all sheets, opened from the month sheet's "More")
Overview (money left to spend, accounts counted, what shows), Categories (Mine/Shared, income too, colour, budget), Bills (add, edit, pay), Repeats (pause, resume, delete), Accounts and CDs (interest preview, maturing), Investments, Income, Debt (real payoff plan: highest rate first, smallest first, minimums only, extra a month), Goals (add money, status), Food limit (read by Diet and Grocery from the `budget` settings record: `food.limit`, `food.cats`), Repeats found (subscriptions), Tax estimate (US 2025; other countries say "not available"), Insights and charts (cards with Why?), Shared money (per member, settled list with Not settled), Receipt photo, Bank connection (consent, account picker, sync, sign in again, disconnect), Recap and "Can we afford it?", Review, CSV import and export, Automations, Connections. Every one has Undo where it changes something.
People: the widget and every sheet use all household members (`core/identity` `household().members`, 2 to 5): Paid by, equal or exact split among everyone, who owes whom per member. `registerBudgetFor({registry, bus, store, today, identity, call})` is the door's call; `open-link.js` is the browser half of the bank link (Plaid Link, or a popup that returns `{type:'bank-return', code, state}` from the door's return page).
S and M show the budget left (limit − spent) with its bar, as the approved mockup. The live "left to spend" (accounts you count + pay still to come − bills and repeats still to pay) is in Overview and the month sheet.
Automations fire from events (`automations-wire.js`): repeats and auto-pay on open, a ticked "Pay…" task (`task.done`), a finished trip (`tripFinished()`), pace after each new expense (`tx.added`), overdue bills at 20:00; each in Do it / Ask me / Off with one Undo (4 tests). AUT-010 needs the door's `addTask`.
Tax tables: `reference/tax-rules.json` (entry `tax-us-2025`, source, `lastVerified` null until a person reads the IRS page, review every 365 days) and `engines/budget/tax.js` `tablesFor(country, year)`; a test keeps them equal.

## Done (docs/DONE.md): not every line is ticked, so Budget is NOT done
- [~] §1 Every BUD id has a home: all 31 "App" ids now have a screen (above). Not run: a fresh verifier's id-by-id check. Finish round closed BUD-076 (History: search, category, dates, amount, who, settled), BUD-078 (month headers) and BUD-072 (every 2 weeks / every year / until). Still different: live `Log payment` prefill (replaced by Pay + Undo).
- [x] Golden tests: 42,697 comparisons vs `apps/budget.html`, 3 zones; 4 deliberate breaks caught (`engines/budget/test/mutate.sh`, run before the shares change; the live-rule paths are unchanged and the golden tests still pass).
- [x] Parity with the mockup: every `bud.*` action has a `b.*` twin; differences listed below.
- [x] Core jobs, real clicks (re-run in the finish round): 14 jobs × 3 widths (390/820/1440) pass, 42 of 42; finish jobs `budget-finish.json` (search 2 taps, filter 5, repeat every 2 weeks until 3, what-if 4, month review 4, year review 4, net worth 4, settle up 4, advisor 6, assistant 5): all pass at 390, 820 and 1440 for the first 6, Year review at 390; Year at 820/1440, net worth, settle, advisor and assistant passed at 390 one by one (a shared-machine browser kill stopped the batch). daily max 2 taps, weekly max 3. App jobs: `budget-app.json` now has 19 jobs (the verifier saw 42/45 remote; "Insight cards: Why?" failed for the wrong card text, fixed; new: edit and delete a repeat, currency, OFX import). Re-run on GitHub is still to do.
- [~] Must/Should of budget-ten (re-checked 2026-12-18 after the verifier's FAIL; the earlier "all built" was wrong): built client side: rules, CSV **and OFX / QFX / QIF import** (`engines/budget/ofx.js`, same duplicate check, a file in another currency says so), **household currency** (Currency screen; one per household in the household's own settings record, symbol, grouping and decimals everywhere; nothing converted), split among 2 to 5, **split by percent** (whole minor units, the usual split kept per category), **envelope categories** ("carry what is left to next month", from the month it is switched on; Categories also says what is left to give a job), **receipt on a transaction** (behind the file store port; off until the door passes `storage` and the switch in Connections is on), food limit, goals, repeats found, pace, review, Shortcut handler, bank, receipts, AI, tax, payoff, and (finish round) filters and search, repeat every 2 weeks / every year / until, what-if, advisor link, settle-up links, assistant connector, net-worth history, month and year reviews. Not done: exchange-rate conversion (display only, by design); the usual split is per category name, not per member pair; a category's carry uses today's budget for past months. Still open: Shortcut has only the pure handler (no deployed function, no token setup screen); advisor, assistant and bank need the server adapters and keys (toggles off).
- [~] Automations: wired and tested with modes and Undo; the shared Automations engine does not exist yet, so they run from this widget (only while Budget is open), not in the background.
- [~] Insight cards: shown from the Insights engine with my B1 to B4 (engines/budget/insights.js). `engines/insights/defs/budget.js` has its own B1 to B4 with other inputs and plainer words: both exist, see Questions.
- [ ] Cross-app links, sharing levels per `sharing-model.md`, security rules, compliance, privacy and design-critic reviews, "people" lines: not done (other roles).
- [x] ui-check (finish round): the 7 new sheets on L with `?long=1`, 3 looks × 390/820/1440 × Larger: PASS (only the old long-name ellipsis warnings); L and M and Wide `?long=1` PASS; dark: History PASS, What if started, result not read. Earlier: S, M, L, Wide, Tall × 3 looks × 390/820/1440 × Larger text: PASS; with `?long=1` also PASS; dark: L and Wide PASS (and the L sheets tx, charts, debt). Warnings only: ellipsis on very long names and a one-pixel "widget clipped" note. The 15 sheets and sections (L, 390/1440, Larger, long content) PASS.
- [x] No overflow: long-content pass (`?long=1`: German-length names, 6-digit amounts, 40 rows) at 390/820/1440 + Larger. Long names end in an ellipsis in widgets and wrap in sheets; amounts wrap in the month line.
- [~] `buttons.js` NOT re-run for the new sheets. Earlier: `buttons.js` on L plus the tx, debt, charts and menu sheets (390, light, precision, default state): 0 below target. Not run: hover/pressed, dark, 1440, every section.
- [~] Speed (REPORT §4 Budget items 3 and 4 applied): the book is cached and patched one record per write (`engines/budget/cache.js`); the widget reads only this and last month plus unsettled and review rows (166 rows for 5 years instead of 5,619); History, Reviews and the app sections read the rest once. Eager files from `register.js`: 63.7 KB gzip, 37 files (was 87.7 KB; dev store and the outside-service clients now load lazily). `node engines/budget/test/perf.bench.js` at 5 years: derived() warm 3 ms phone, add 2 ms, search per keystroke 10 to 27 ms, reviews 19 ms, all under budget; the cold first screen is 210 ms phone in node, spread over async reads. Not measured: browser long tasks with `profile.js` (sandbox shared and slow), real device, real Firestore reads.
- [~] Offline: the widget works with the network off (add, recent, hub open: tested in a browser). Real offline needs `sw.js` to cache the lazily loaded files (list below), and the data layer's offline queue, which is not Budget's.
- [x] `rules-check` FRESH for the new reference file: PASS. The full run was started; see Questions for what it reported.

## Parity with the mockup (control by control)
`panel filter qcat qwho quick new more edit month needs d save del again bill settle settle1` = `b.<same>` (`qwho` now lists every member: `m:<uid>`). S (3 looks), M, L, Wide, Tall; tabs Add/Recent/Bills/Shared; needs line; month meter; projection sparkline; `tx`, `month`, `needs` sheets. Differences: repeat offers Weekly/Monthly in the sheet; Paid by lists all members; the month sheet adds the hub button and the income/spent/saved line.

## Live ids: where they stand
Widget and sheet: BUD-012 013 030 031 032 051 053 070–075 076 (All/Mine/Shared) 078 (no month headers) 091 092 094 095 190 191 210 271.
App screens (sheets): BUD-001 (people from the household) 011 050 052 054 055 077 090 093 110–113 130–132 150–153 170–173 192 211 (explanation text in the 30-day card) 230–233 250. Background: 010 014 015 251 270 (per-record store replaces the merged save).
Added: goals, food limit, repeats found, review, CSV, rules, shares among 2 to 5, bank, receipts, AI, payoff plan.

## Added beyond the mockup (CEO to approve)
The hub ("More"), all the app screens above, Review, CSV import/export, Automations and Connections sheets, member chips in the Add panel when there are more than two people (the Whose control becomes wrapping chips). The widget layout is unchanged.

## P-1 (live things that make no sense, one line each)
Fixed names Bhargav/Anusha → household members. Debt "strategy" was only a label and "months at minimum" ignored interest: ported as is, real payoff plan added. Tax tables are US 2025 only (now in `reference/`). Amounts stay float for parity (`split.js` has minor units). Live `prompt()`/`confirm()` replaced by a choice and Undo. Live "Log payment" prefill replaced by one-tap Pay with Undo. Root `budget.html` near-copy not ported. The eleven tabs became sheets.
## Generalised for any user (CEO 12-17)
Two fixed people → 2 to 5 household members everywhere (shares per member; old two-person records still read the same). Hard-coded category lists → editable defaults. Pace/food limit/goals → settings anyone sets. Tax tables by country and year in `reference/`. No personal data in `sample.js` (made-up Alex, Sam, Priya).

## Needs native / paid
Bank link (provider keys + contract + privacy review; Plaid script and a return page for TrueLayer/GoCardless in the door), receipt reading and AI (key + cap), exchange rates, Shortcut deployment: client done, toggles off. The server builder's callables are named `bankExchange`, `receiptRead` …, not the `bank.exchange` names in this contract: the door needs a one-line map from my names to theirs (see Questions). Native: Face ID lock, bill and pace push, lock-screen/Watch "left today".

## Requests for others
Kit: none. Bus catalogue (not added; the engine tolerates their absence): `tx.removed`, `bill.due`, `budget.paceAlert`, `budget.reviewAdded`, `budget.foodLimitChanged`, `shared.settled`.
`sw.js` must cache (lead): `features/budget/{app,app-sections,app-acts,automations-wire,lazy,open-link,dev-server}.js`, `engines/budget/**`, `budget.css`. Core could take over: `registerBudgetFor`, `open-link.js`.
Questions: (1) Server callables are `bankExchange`, `bankAuthExchange`, `receiptRead`… but this contract says `bank.exchange`, `receipts.read`: which names win? I can add a map in `registerBudgetFor`. (2) Two B1 to B4 sets exist (mine in `engines/budget/insights.js` with numbers in the headline; `engines/insights/defs/budget.js` generic): keep which? (3) Who runs the automations when Budget is closed (the Automations engine)? (4) `lastVerified` for `tax-us-2025` needs someone to read the IRS page. (5) Plaid Link loads a third-party script: security reviewer to allow it.

## Proof commands
`node --test engines/budget/test/*.test.js features/budget/*.test.js` · `sh engines/budget/test/mutate.sh` ·
`node tools/test/training-taps.js tools/test/jobs/budget-core.json --page "features/budget/preview.html?widgets=budget:L" --widths 390,820,1440` ·
`node tools/test/ui-check.js "features/budget/preview.html?widgets=budget:L&long=1" --widths 390,820,1440 --larger --no-toast` (also `:S :M :W :T`, `&theme=dark`, `&sec=debt`, `&sheet=tx`) · `node tools/test/training-taps.js tools/test/jobs/budget-finish.json --page "features/budget/preview.html?widgets=budget:L&keys=1&svc=advisor,assistant,aiRecap" --max-weekly 9` · `sh engines/budget/test/mutate-finish.sh` · `node engines/budget/test/perf.bench.js` · `node tools/test/training-taps.js tools/test/jobs/budget-app.json --page "features/budget/preview.html?widgets=budget:L" --max-weekly 9` · `WIDTHS=390,1440 node tools/test/buttons.js "features/budget/preview.html?widgets=budget:L"`

## Fix round 2026-12-18 (verifier FAIL, all eight items)
1. Repeats: tap a row to edit amount, category, what for, how often, next date, until; Delete with Undo; what it already logged stays. Tests: `features/budget/musts.test.js`; jobs "Edit a repeat", "Delete a repeat".
2. Insight cards: `engines/insights/adapters/home.js` reads Budget's real fields (`budget`, `dueDay` / `lastLoggedMonth`, goals, category names). `dataFromBook(book, today, {me, goals})` counts only your part of shared spending. No id is ever shown. Home (store-based) cards still lack goals: `loadRecords` does not read the settings record (not mine to change).
3. Musts: see Done above. Storage contract for receipts: the door passes `storage` ({put, get, remove}); files go to `budget/receipts/<txnId>-<rand>`; the server must allow that prefix.
4. The hub has five groups and no hint lines (a number only for "2 waiting" and the currency code).
5. Words: "Edit account", "Subscriptions", "New from bank or file", "Reviews", friendly dates (`niceDate`, `monthYear`), the Settle up footer names both buttons, month sheet button is "More".
6. "Spent" is your part everywhere (History headers now use `groupByMonth(rows, locale, me)`).
7. S and M show budget left of the budget with its bar; M's owes line is one short line so the category line stays. The accounts-based "left to spend" is in Overview and the month sheet.
8. Door: `app/budget/index.html` is the same page as every door; the placeholder text comes from shared `features/views.js` and the dev lock from `doors/dev-backends.js` (lead). Not changed here, see the report.

## Fix rounds 2 and 3 (2026-12-21)

**Round 2 (polish):** "Use this split from now on" becomes the category default; live percent total with the error beside the percent fields; currency sign in Why? numbers and "Amount in euros" labels; short envelope help; category rows add up to Spent (shared ones labelled "(shared)").

**Round 3 (tap counter).** Real taps are counted by `tools/test/lib/taps.js`; every Budget job is run without `--max-weekly`. Limits: daily 2, weekly 3.
- `once` is only on true one-time setup: add a category with a budget, add an account, add income, add a goal, change the currency, saving a percent split as a category's usual, connect a bank, advisor link, connect an assistant. Undo clicks are marked `undo`.
- Shortcuts added (no hint lines, U-10): a Search icon and an "All of Budget" icon beside the four tabs; the Bills tab lists your repeats (tap one to edit or delete) and has "Add a bill"; month-sheet category meters open that category; History shows Category and When chips directly (the Filters button keeps only the rarer ones); the import checks the file as you paste or choose it (no "Check the file" step); Settle all is on the Shared tab.
- Known limit: a percent split for a category with no saved usual split takes 4 taps (More, Shared, By percent, Save). With a saved usual it is 3.
- Not tested: layout of the new tab row with real fonts on every size beyond the ui-check runs listed in the report.
- After verify 3: two or more repeats show as one sideways-swiping row of chips on the Bills tab (all of them, one tap to open), with "See all repeats" when there are more than two; month-sheet meters carry a chevron; the bad-paste message says "text". The sample has five repeats.

## Launch round 2026-12-22
- **Laptop pages** (design/laptop-pages-a.html): `laptop.js` + `features/pages-a.{js,css}` (shared with Schedule). Routes `#budget-today … #budget-tax`, registered in `doors/app-entry.js`; the phone keeps the widget. Every change goes through the same `b.*` actions; forms are the existing sheets. View-only: `features/view-only.js` lists the page's look-only actions. Check: `node features/budget/laptop-check.js`.
- **New screens** (`more.js`): 30 and 90 day forecast, Groups (your own list; any currency), Alerts (sent by `functions/push/daily.js`). Another currency on an expense keeps what was paid and the rate. Check: `node features/budget/new-screens-check.js`, `node features/budget/view-only-check.js`.
- **Bank import** (`engines/budget/services/bank-{server,import}.js`): off until a server key is set (`firebase functions:secrets:set PLAID_CLIENT_ID PLAID_SECRET ENC_KEY_1`, flag `config/flags` `adapters.plaid`). Not tried against a real bank. There is no `/bank-return.html` page yet (needed for TrueLayer).
- Not built: credit score (no public API); a "keep or delete what came in" question on disconnect (disconnect keeps the transactions).

## Subscriptions (CEO 2026-12-22)
Engine: `engines/budget/subscriptions.js` (find, totals, shares, alerts, dated push notices, savings, copy of old repeats) and `subscriptions-text.js` (cancel letter, lower-bill scripts).
Screens: `subs.js`, one set of views for the phone sheet (All of Budget, Subscriptions) and the laptop page (`#budget-subs`). Cancel steps: `reference/cancel-guides.json` (103, our own words, CC0, **unverified**: nobody has opened each page yet).
Record: `settings/budget.subs` = `{items, notices, saved:{year,count,yearly,mineYearly}, copied}`; `dismissed` as before. Insights can read `subs.saved`.
Push: `functions/push/daily.js` sends today's `notices` (generic words); Budget > Alerts > Subscriptions turns it off. Notices reach 90 days ahead and are refreshed when Budget opens.
Limits: "not used lately" goes by what you mark here (no app can tell whether another app was opened); price rises and charges after cancelling are seen when the charge reaches Budget.
Checks: `node --test engines/budget/test/subscriptions.test.js`, `node features/budget/subs-check.js`.

## Door parity: the phone door as a page (CEO 2026-12-23)
The phone door was the widget card; it is now the Budget page with 6 tabs on top (Today, Spending, Bills, Money, Shared, Plan) and a second row inside
Spending, Money and Plan (laptop the same). Every `data-act` of the old door (the widget L with its four panels), clicked in a browser at 390 px
against every tab of the new page (script: each tab opened by its address, then the ⋯ menu), 2026-12-24:

| Old door control | New page |
|---|---|
| quick add: amount, Add (`form:b.quick`), category chips `b.qcat`, whose `b.qwho`, More details `b.more` | the same controls on Today |
| Needs you `b.needs`, pay a bill `b.bill`, settle `b.settle`, `b.settle1` | the same, on Today and Shared |
| panel tabs `b.panel` Add · Recent · Bills · Shared | tabs Today · Bills · Shared (Recent is Today's list and Spending › Transactions) |
| Recent filter `b.filter` All · Mine · Shared | the header's Mine · Shared · Both (`b.lps`) |
| a recent row `b.edit` | the row opens it (`b.lpopen`), its panel has Change (`b.edit`) |
| Add a bill `b.addbill`, all repeats `b.allrepeats`, a repeat row `b.rrow` | Bills tab: Add a bill (`b.lpadd`), every repeat (`b.lprow`) |
| month summary `b.month` | Today's hero and Spending › Overview; Plan the budget and Forecast in ⋯ and Plan |
| the ⋯ hub `b.menu`, History `b.history` | ⋯ (`b.lpmore`): Everything in Budget (`b.menu`), History |
| the head's name link `open|budget` | not needed: this is the Budget page |

The widget on Today keeps all of its controls; nothing was removed there.

## A1 parity: every original control, phone and laptop
One row per id in `docs/features/budget.md`. An action name means the code has that control; **the rows were matched in the source, not clicked one by one**, and nobody else has checked them. GAP = not there.

| Id | Original | Phone | Laptop |
|---|---|---|---|
| BUD-001 | Choose whose budget (the two people); remembered; switch any time | Mine/Shared is per item; the person is the signed-in account | same, plus b.lps |
| BUD-010 | Back to the Hub | app navigation | app sidebar |
| BUD-011 | Eleven tabs: Today, Overview, Transactions, Bills, Accounts & CDs, Inv | `b.menu`, `b.sec` | `b.lptab` |
| BUD-012 | Quick add an expense: Mine or Shared, amount, category, who paid (Bhar | `b.quick`, `b.new` | `b.new` |
| BUD-013 | Toast messages for actions | toast with Undo | same |
| BUD-014 | Money formatting and month labels (consistent across tabs) | money and month formats | same |
| BUD-015 | Theme follows the Hub | theme follows the app | same |
| BUD-030 | Today snapshot: money left to spend this month | `b.month` | `b.lptab` |
| BUD-031 | What is coming up (bills, debt minimums, paydays, maturing accounts) f | `b.needs`, `b.more` | `b.lptab` |
| BUD-032 | Queue of things needing action: bills due, shared expenses not yet set | `b.needs`, `b.settle` | `b.lptab`, `b.review` |
| BUD-050 | Choose what shows on the Overview page (Money snapshot, Your accounts, | `b.ovtog` | GAP the laptop Overview shows every section; the hide choice is under b.menu |
| BUD-051 | Money snapshot (left to spend) with stats: income, spending, saved | `b.sec` | `b.lptab` |
| BUD-052 | Your accounts list (empty state prompts adding one) with per-account i | `b.inc` | `b.inc` |
| BUD-053 | Budgets and categories: progress per category against its monthly budg | `b.catedit`, `b.sec` | `b.sec` |
| BUD-054 | Category chart (spend by category) and trend chart (months) | `b.sec` | `b.sec` |
| BUD-055 | Manage categories (Mine and Shared) | `b.sec` | `b.sec` |
| BUD-070 | Add a transaction: Mine or Shared; Expense or Income; amount; date; ca | `b.new`, `b.save` | `b.new` |
| BUD-071 | Split a shared expense: 50 / 50 or "Exact amount owed" | `b.new`, `b.d` | `b.edit` |
| BUD-072 | Repeat a transaction: does not repeat, every week, every 2 weeks, ever | `b.new`, `b.d` | `b.edit` |
| BUD-073 | Edit a transaction; Cancel edit | `b.edit` | `b.edit`, `b.lpopen` |
| BUD-074 | Repeat a past transaction again on a new date | `b.again` | `b.again` |
| BUD-075 | Delete a transaction | `b.del` | `b.del` |
| BUD-076 | List filters: scope (All, Mine, Shared), category, search notes | `b.history`, `b.hopen` | `b.history`, `b.lptab` |
| BUD-077 | Recurring items list: summary, pause/resume, edit, delete | `b.rrow`, `b.pause` | `b.pause`, `b.lprow` |
| BUD-078 | Month grouping and totals | `b.history` | `b.history` |
| BUD-090 | Add a recurring bill: Mine or Shared; name; amount; frequency (every m | `b.addbill`, `b.sec` | `b.lpadd` |
| BUD-091 | Bill status: paid, due soon, overdue, upcoming, with days away | `b.sec` | `b.lptab` |
| BUD-092 | Mark a bill paid (creates a transaction to review and save; bill marke | `b.bill` | `b.bill` |
| BUD-093 | Edit and delete a bill ("Delete this bill?") | `b.sec`, `b.fdel` | `b.lprow` |
| BUD-094 | "No recurring bills yet." empty state | empty state | empty state |
| BUD-095 | Hub Today list can pay or un-pay a due bill (writes the same bill and | Today's card pays and unpays (b.bill) | same |
| BUD-110 | Add an account: name, type (Checking, Savings, HYSA, CD, Credit card, | `b.sec`, `b.add` | `b.lpadd` |
| BUD-111 | Interest preview while typing | `b.sec` | `b.lpadd` |
| BUD-112 | Account list with stats; CDs maturing soon flagged | `b.sec` | `b.lptab` |
| BUD-113 | Edit or delete an account | `b.sec`, `b.fdel` | `b.lprow` |
| BUD-130 | Add a holding: account, name, cost basis, current value, Mine or Share | `b.sec`, `b.add` | `b.lpadd` |
| BUD-131 | Holdings list with totals and gain/loss | `b.sec` | `b.lptab` |
| BUD-132 | Edit or delete a holding | `b.sec`, `b.fdel` | `b.lprow` |
| BUD-150 | Add an income source: name, amount, frequency (Monthly, Biweekly, Week | `b.sec`, `b.add` | `b.lpadd` |
| BUD-151 | Income categories (add, manage) | `b.sec` | `b.sec` |
| BUD-152 | Income list with next dates and monthly totals | `b.sec` | `b.lptab` |
| BUD-153 | Edit or delete an income source | `b.sec`, `b.fdel` | `b.lprow` |
| BUD-170 | Add a debt: name, balance, APR, minimum payment, due day, payoff strat | `b.sec`, `b.add` | `b.lpadd` |
| BUD-171 | Debt list with payoff order by chosen strategy and total | `b.sec` | `b.lpplan` |
| BUD-172 | Debts due soon feed Today upcoming | debts due show in needs (b.needs) | same |
| BUD-173 | Edit or delete a debt | `b.sec`, `b.fdel` | `b.lprow` |
| BUD-190 | Who owes whom: shared balance computed from shared expenses and who pa | `b.settle` | `b.lptab` |
| BUD-191 | Settle up: mark one expense settled, or settle all; "All settled up", | `b.settle`, `b.settle1`, `b.unsettle` | `b.settle`, `b.settle1` |
| BUD-192 | List of settled expenses ("No settled expenses yet") | `b.sec`, `b.unsettle` | `b.lptab` |
| BUD-210 | 30-day projected balance (headline) and a 30-day and 90-day breakdown: | `b.forecast` | `b.lpfc` |
| BUD-211 | Explanation text of how each projection is built | `b.forecast` | `b.lptab` |
| BUD-230 | Estimate a tax return: year, filing status (Single, Married filing joi | `b.sec`, `b.taxsave` | `b.lptab` |
| BUD-231 | Save a calculation as filed; reopen or delete saved returns | `b.taxsave`, `b.taxdel` | `b.lptaxsave`, `b.lptaxdel`, `b.lptaxload` |
| BUD-232 | Download a summary file | `b.taxfile` | `b.lptaxfile` |
| BUD-233 | Tax rules (brackets, thresholds) built in per year; must be reviewed e | reference/tax-rules.json | same |
| BUD-250 | Category manager: add category with colour and monthly budget, rename, | `b.sec`, `b.add` | `b.sec` |
| BUD-251 | Default categories created on first use | defaults on first use | same |
| BUD-270 | Merged saving so two devices do not overwrite each other | one record per item in the store | same |
| BUD-271 | Hub Budget widget (spend, bills, quick add) and Insights read these st | widget and Insights read the same records | same |
