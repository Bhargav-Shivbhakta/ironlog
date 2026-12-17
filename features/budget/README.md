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
| `model.test.js` | 5 tests: all sizes × 3 looks draw, quick add, full form, bill pay, settle, empty book, each with Undo |

Run: `node --test engines/budget/test/*.test.js features/budget/*.test.js` (49 pass). Proof commands are at the end.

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

## Done (docs/DONE.md)
Evidence is a command in the last section. **Not every line is ticked: this app is not done.**
- [ ] §1 Every BUD id has a home and works: 23 Widget/Sheet ids built (gaps below); **31 "App" ids have no screen yet** (engine functions and golden tests exist). 
- [x] Golden tests: 42,697 comparisons vs `apps/budget.html`, 3 zones; 4 deliberate breaks caught (`engines/budget/test/mutate.sh`).
- [x] Parity with the mockup: every `bud.*` action has a `b.*` twin (list below).
- [x] Core jobs, real clicks: 14 jobs × 3 widths pass; daily max 2 taps, weekly max 3.
- [ ] Must/Should of budget-ten: engine built for rules, CSV, split, food limit, goals, repeats, pace, review, Shortcut, bank, receipts, AI; **UI built for review, CSV import/export, automation modes, connections; not built in UI: food limit, goals, repeats-found, receipt capture, bank connect flow, AI recap/ask, split among >2.**
- [ ] Automations: rules, modes, ledger in `automations.js`; mode switch in the Automations sheet. The Automations engine does not exist yet, so nothing fires them (not wired).
- [ ] Insight cards B1–B4 are defined (`engines/budget/insights.js`) but not shown in a sheet yet.
- [ ] Cross-app links, sharing levels, rules, offline, security, speed, compliance, design critic, people: not run (other roles).
- [x] ui-check L and S, 3 looks × 390/820/1440 × Larger: PASS (only warnings: "widget clipped 358>358" in Daylight, a one-pixel frame note). Wide, Tall, M with long content: PASS after the ellipsis fix; warnings only for ellipsis. Light theme only; dark not run.
- [x] No overflow: long-content pass (`?long=1`: German-length names, 6-digit amounts, 40 rows) at 390/820/1440 + Larger: no FAIL; long names end in an ellipsis in widgets and wrap in sheets.
- [x] `buttons.js` on L (390, 1440): 0 below target. **Sheets were not measured** (they open only through clicks).
- [ ] 80 KB size, throttled-phone reads: reads on open measured only in engine test (17 of 20).

## Parity with the mockup (control by control)
`panel filter qcat qwho quick new more edit month needs d save del again bill settle settle1` = `b.<same>`. All present: S (3 looks), M, L, Wide, Tall; tabs Add/Recent/Bills/Shared; needs line; month meter; projection sparkline; the `tx`, `month`, `needs` sheets with Spending/Income, What for, Category, Whose, Paid by, Split 50/50 or Exact, Date, Repeat, Add again, Delete. Differences: repeat offers Weekly/Monthly (live also had every 2 weeks, every year, "until"); the engine supports all.

## Live ids: where they stand
Built (widget/sheet): BUD-012 013 031 032 051 053 070 071 072 073 074 075 076 (All/Mine/Shared) 078 091 092 094 095 190 191 210 271.
Partly: 030 (shows budget left and the 30-day balance; the live "left to spend" snapshot is in `moneySnapshot`, used by the projection), 031/032 (maturing accounts and debt-due are in `needsYou`, not in the widget line), 076 (no category filter or text search), 078 (no month headers).
Engine-only (no screen): BUD-001 011 050 052 054 055 077 090 093 110–113 130–132 150–153 170–173 192 211 230–233 250 (the 11 app tabs: categories, bills editor, accounts, investments, income, debt, tax, charts). Hub/background: 010 014 015 251 270.

## Added beyond the mockup (CEO to approve)
Menu (the "…" in the month sheet), Review queue (confirm, "confirm the sure ones", corrections teach rules), CSV import with duplicates skipped, CSV export, Automations sheet (Do it / Ask me / Off), Connections sheet (toggles off with the reason). No new layout on the widget.

## P-1 (live things that make no sense, one line each)
Fixed names Bhargav/Anusha → `me`/partner. Debt "strategy" was only a label and "months at minimum" ignored interest: ported as is, real payoff plan added. Tax tables are US 2025 only. Amounts stay float for parity (`split.js` has minor units). Live `prompt()`/`confirm()` replaced by a choice and Undo. Live "Log payment" prefill replaced by one-tap Pay with Undo. Root `budget.html` near-copy not ported.
## Generalised for any user (CEO 12-17)
Two fixed people → `me` + partner (names from the household; engine split works for up to 5, **the UI still shows one partner**: two-person limit remains in the widget). Hard-coded category lists → editable defaults. Pace/food limit → settings for anyone. No personal data in `sample.js`.

## Needs native / paid
Bank link (provider keys + contract + privacy review), receipt reading and AI (key + cap), exchange rates, Shortcut deployment: client done, server adapters missing, toggles off. Native: Face ID lock, bill and pace push, lock-screen/Watch "left today", offline queue.
Not built: what-if sandbox, advisor link, payment-app settle, assistant connector, net-worth history, group UI.

## Requests for others
Kit: none needed. Bus catalogue (not added): `tx.removed`, `bill.due`, `budget.paceAlert`, `budget.reviewAdded`, `budget.foodLimitChanged`, `shared.settled`.
Questions: (1) Which door supplies `openLink` and the household partner list? (2) Is "left" in the widget the budget left (mockup) or the live "left to spend" snapshot? Both exist in the engine. (3) Who builds the Budget app screens for the 31 App ids, in this folder or a new one?

## Proof commands
`node --test engines/budget/test/*.test.js features/budget/*.test.js` · `sh engines/budget/test/mutate.sh` ·
`node tools/test/training-taps.js tools/test/jobs/budget-core.json --page "features/budget/preview.html?widgets=budget:L" --widths 390,820,1440` ·
`node tools/test/ui-check.js "features/budget/preview.html?widgets=budget:L&long=1" --widths 390,820,1440 --larger --no-toast` (also `:S :M :W :T`) · `WIDTHS=390,1440 node tools/test/buttons.js "features/budget/preview.html?widgets=budget:L"`
