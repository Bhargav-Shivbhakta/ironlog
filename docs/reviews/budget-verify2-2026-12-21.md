# Budget: second fresh verifier check, 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build Budget. Brief: `docs/briefs/app-verifier-brief.txt`. Checked at `1ce3149` (Budget fix round) against `docs/reviews/budget-verify-2026-12-18.md`.
Evidence is in `/home/claude/work/review/budget2/` on the review machine: the click driver (`x.js`), the break script and its output (`mutate.sh`, `mutate.txt`), local screenshots (`shots/`), `rules-check.txt` and the remote run list (`ci/runs.txt`). Remote logs: `/tmp/ci/b2-*`.
Layout checks were run only on GitHub. Local runs were only real-click checks, and each went through `tools/ci/lock.sh`. No app code was changed and nothing was committed.

## Verdict: PASS for the widget, sheets and app sections (the door is still open, see below)

All 7 fails from 12-18 that Budget owns are fixed, and I checked each with real clicks. The new code (OFX import, currency, split by percent, envelope carry, repeat edit) works. Long content passes in light and dark. All five of my deliberate breaks were caught by the tests. All jobs pass on GitHub at 390, 820 and 1440. What is left is small (the table below). None of it loses a feature or shows a false number.

## The 12-18 fails

| # | 12-18 fail | Now | Evidence |
|---|---|---|---|
| 1 | Repeats: no edit or delete | **Fixed** | Real clicks: More → Repeats → Gym opens "Edit repeat" (amount, category, what for, how often, next, until). I changed it to $23.50 weekly and saved: the row says "$23.50 · Every week on Sun" and the toast "Saved Gym · Undo". Delete gave "Repeat deleted · what it already logged stays · Undo", and Undo brought it back. `shots/rep-form-390.png`. 0 JS errors. |
| 2 | Insight cards say false things | **Fixed** | `sec=charts`: no "Needs" card, and no id appears anywhere. B1 says "on plan, behind the pace you set", which matches the widget ("On pace · $68 under"). The job "Insight cards: Why?" passes at all 3 widths. |
| 3 | Musts missing (OFX, currency, percent, envelope, receipt) | **Fixed** (see minor 1 and 2) | OFX: the file picker takes `.csv,.ofx,.qfx,.qif`. My own OFX gave "2 new, 0 already here, 1 skipped". Importing it again gave "0 new, 2 already here". A EUR file says "This file is in EUR; your budget uses USD. Amounts are not converted." The refund came in as income (+$50 in History). Currency: switching to EUR gives € on the widget, the month sheet and the categories, and Undo works. JPY also works. Percent: 50/30/20 on $100 adds $50 to Spent and $50 to owed. A total of 50% gives a plain error. Envelope: "Carry what is left to next month" saves and the row says "carries over". Categories shows "$100 left to give a job". |
| 4 | U-10 hint line under every hub row | **Fixed** | The hub has 5 groups and shows names only. Values appear only for "USD" and "N waiting". |
| 5 | Broken words | **Fixed** (minor 3 remains) | "Edit account" / "New account". Income says "next Thu 31 Dec". Debt says "Debt free in 34 months (Oct 2029)". The row is now "New from bank or file" and the other is "Subscriptions". The Settle up footer names both buttons. The month button is "More". |
| 6 | Two "Spent" numbers | **Fixed** | History's December header says "Spent $1,029 · In $2,100", the same as the month sheet and the widget. |
| 7 | S/M number ≠ mockup | **Fixed** | S shows "$971 left · On pace". M shows "$971 left of $2,000 · on pace", "You are owed $43.87" on one line, and keeps the category line "Transport $128 of $160" (`shots/M-390.png`). |
| 8 | Door placeholder | **Still open (lead's work)** | HEAD `features/views.js` still has "This app is built in a later stage…". The dev lock is fixed in HEAD: `devOwned` locks only with `?own=none` (`doors/dev-backends.js:18-19`). The working tree has an uncommitted `landingView` (real widget, no stand-in text) in `features/views.js` and `doors/door.js`, which is the integration builder's work in progress. I did not test it, and the owned door has not been profiled. |

## New small fails (none block the app; smallest fix in each row)

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | "Use this split for Eating out from now on" does not make it the default. On the next shared Eating out entry, Split is still **Equal**. The kept 50/30/20 fills in only after you tap "By percent", so you need an extra tap and nothing tells you. | Real clicks (x.js run): after saving with the chip on, the next add shows `Equal:true`, inputs `tx-amt,tx-n` only; after tapping By percent: `50,30,20`. Code: `features/budget/widget.js:125` applies `splitUsual` only when `split === 'percent'`. | When the category has a kept split and the entry is shared, set `D.tx.split = 'percent'` and fill in the kept parts. |
| 2 | The percent fields' running total ("0% of 100%") does not update while you type. It changes only after Save. The total error then shows at the top of the sheet, under Amount, far from the fields and the Save button. | TXT after filling 50/33.3/16.7 still says "0% of 100%". After Save: "The percentages add up to 50%…" is placed under "Amount spent". `shots/pct-390.png`. | Redraw the total on input. Put the error next to the split fields, or scroll to it. |
| 3 | Leftover words. Import says "They wait in **Review**" (the screen is now "New from bank or file"), and it says this even when nothing is new ("0 new, 2 already here… They wait in Review"). Insight "Why?" numbers have no currency ("Under plan 68", "Groceries 312 329"). In a currency other than USD, the quick-add aria-label is "Amount in money". The envelope switch has a 20-word help line (U-10). | Import TXT, `sec=charts` Why? TXT, `#q-amt` aria-label after EUR, category form TXT | "They wait in New from bank or file" only when new > 0. Format Why? values with `money()`. Use "Amount" as the label. Shorten the help to "Unspent money moves to next month." |
| 4 | A note, not a regression: category rows count only your own spending (they add up to $975), while Spent counts your part of shared spending too ($1,029). The chart lists "Groceries $64" (the shared category, whole amount) next to "Groceries $312" with no Mine/Shared label. After an edit, the category list order changes (Groceries moved to the end). | Month sheet and `sec=charts` TXT | Label the shared rows "(shared)", keep the list sorted, and if "Spent" is meant to add up, say "your part" on the shared rows. |

## Deliberate breaks of the new code (each restored and confirmed with `cmp`; `git status engines/budget features/budget` is clean)

`node --test engines/budget/test/*.test.js features/budget/*.test.js`: 92 pass before (with `engines/insights/test`: 162/162).

| Break | Caught |
|---|---|
| OFX: money out read as income (`ofx.js` `amt < 0` → `amt > 0`) | 1 fail |
| Currency: `setCurrency` always keeps USD (`core.js:29`) | 1 fail |
| Percent: parts given to people in reverse order (`model.js:64`) | 2 fail |
| Envelope: carry not added month to month (`rollover.js` drop `+ bal`) | 1 fail |
| Repeat edit drops "until" (`app-sections.js` recurring build) | 1 fail |
| Repeat delete removes the wrong id (`app-acts.js:45`) | 1 fail |

## Taps, counted myself with real clicks at 390 (and quick add at 1440)

Quick add (chip, Add) 2 · Undo 1 · Pay a bill (Needs you, Pay) 2 · Settle all (Needs you, Settle all) 2 · Edit a recent (Recent, row, Save) 3 · Month view 1 · Set currency 4 (setting) · Open a repeat to edit 4, edit and save 6 (setup screens) · Shared entry by percent 6 (more details form). Daily ≤ 2 and weekly ≤ 3 hold. GitHub, real clicks: `budget-core.json` 14/14 at each of 390, 820 and 1440 (6 daily, at most 2 taps; 8 weekly, at most 3). `budget-app.json` 19/19 at each width (at most 5 taps), which includes the new edit repeat, delete repeat, currency and OFX jobs (`b2-jc-*`, `b2-ja-*`).

## Look (GitHub, real fonts)

- ui-check with `long=1`, 3 looks, Larger text: recurring, categories, currency and charts at 390/820/1440, import at 390/820/1440, overview at 390/1440 (`b2-sec`): PASS. S, M and L at rest and with long content at 390/820/1440, and the month sheet at 390/1440 (`b2-sm`): PASS. Dark: categories, import, recurring, S and M with long content at 390/1440 (`b2-dark`): PASS. The only warnings are long-name ellipsis ("Außergewöhnliche Belastungen…", "Pay Gebäud…").
- contrast.js: categories, M, and import in dark at 390/1440: PASS (0 low). buttons.js: Repeats and M at 390/1440: PASS.
- Mockup: S and M now match `design/widgets/budget.html` (fail 7). L is unchanged from 12-18, where it matched.

## Other checks

- Privacy: no emails, keys or personal names in the fix commit. P-9 and K-2 have no Budget hits. Receipts stay behind the `storage` port, off by default.
- Speed: `node tools/release/build.js`: `budget (peek) 3.2 KB` gzip (limit 8).
- rules-check (whole repo, verbose, `rules-check.txt`): Budget lines are unchanged from 12-18. U-2: `engines/budget/core.js` 16 (colour data), `sample.js` 6, `budget.css` 2. K-5 (heuristic): `widget.js` 2, `extras.js` 0. The new C-1 duplicate `detectFormat` is in both `engines/budget/ofx.js` and `engines/training/csv.js`. A-2: 0 over the cap. Q-1: 1545/1545.
- Node suite on GitHub (`b2-misc`): 1 file fails, `tools/release/build.test.js`. It passes locally (6/6). It is not Budget code, and the snapshot also carried other builders' uncommitted files.

## Could not test

- The owned door: the landing is uncommitted lead work, so I did no profile and no taps.js run on it.
- Envelope carry shown in a later month through the UI. The sample is rebuilt for each day, so I could not move time forward. Only the unit test and my break cover it.
- ui-check on screens that open only after clicks (the repeat edit form, percent split fields, the import result). I have local screenshots only, without Inter.
- Receipt on a transaction with a real file store. The real bank, AI and Shortcut (fakes only). Two devices. Screen reader. Offline.
- I did not re-run the 10 random parity ids. This round re-proved by clicks BUD-070, 076, 077, 078, 092, 113 and 190, plus the new Musts.
