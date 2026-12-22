# Grocery: confirm re-check of the verify-2 fail, 2026-12-21

Verifier (P-5, fresh agent, Opus 5.5). Brief: `docs/briefs/app-verifier-brief.txt`, the cost rule for a re-check. I checked only the verify-2 fail (Products route), the 50 ms long-task check that verify 2 could not run, and the automated checks.

The code is commit `c9738f1`. HEAD `41ac12e` has no Grocery changes after it. I ran everything from a **clean clone of HEAD** (`/tmp/cvc`), so the other builders' uncommitted Grocery and door edits in the shared tree (`engines/grocery/*`, `features/grocery/*`, `doors/*`, `core/router/routes.js`) were **not** included. I ran it on GitHub via `tools/ci/submit.js`. I changed no app code and committed nothing.

- Scripts: `/home/claude/work/review/confirm/scripts/gdoor.js`, `glong.js`, `glong2.js`
- Shots: `/home/claude/work/review/confirm/shots/grocery-door-*.png`
- Runs: `/tmp/ci/cf-gt-clicks-*`, `cf-gro-*`, `cf-long-*`

## Verdict: FAIL (1: the 50 ms long-task budget)

Products works now. The router test passes, and every automated check is green. The long-task check now gives real numbers, and it fails.

## The listed items

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | More → Products opens and stays open in the real door at 1440 (real click) | **PASS** | `app/grocery/index.html` at 1440, real mouse clicks on More and then Products:<br>• Right after the click, the hash is `#grocery-products` and the heading is "Products" with 9 product rows.<br>• 3 s later it is still open, with the same hash and 9 rows.<br>• The direct link `#grocery-products` opens the page with 9 rows.<br>• At 390, a real tap opens Products as a sheet and it stays open (9 rows).<br>• 0 JS errors.<br>(`cf-gt-clicks/1.log`, `grocery-door-products-1440.png`, `-direct-1440.png`, `-390.png`) |
| 2 | Router test passes | **PASS** | `core/router/router.test.js`: "every Grocery and To-Do page is a route of its door" passes.<br>• The 3 apps' tests together: 287/287 on GitHub.<br>• rules-check Q-1: 1582/1582 (it was 1580/1581). |
| 3 | 50 ms long-task check on the Grocery door | **FAIL** | See below. |

### The long-task check

`tools/perf/profile.js --only grocery` still can't measure. It now reports "ready -", the same 621 KB and "0 / 0" for **every** door it is given (grocery, schedule and todo in one run, `cf-gro-perf/2.log`), even on a clean tree. So the tool is broken, not Grocery, and its "0 long tasks" means nothing.

I measured it myself instead (`glong.js` / `glong2.js`):
- A `longtask` observer and a ready hook (`window.__today`), the same ones profile.js uses.
- A real reload of the Grocery door.
- Then More → Products with real taps and clicks.
- At 390 (touch) and 1440, with the CPU at 1x and at 4x (the S budget uses 4x).
- I ran it 5 times in a row (`cf-long-g5/1.log`), plus 2 earlier runs.

| Grocery door | Ready | Long task at boot | Long task on More → Products |
|---|---|---|---|
| 390, 4x CPU | 705–736 ms | **77–86 ms**, in 5 of 5 runs | none |
| 1440, 4x CPU | 661–763 ms | **74–88 ms**, in 5 of 5 runs | **68–78 ms**, in 5 of 5 runs |
| 390 and 1440, 1x CPU | 354–492 ms | none in 9 of 10 runs; one run had 119 ms at t=4 ms | none |

- **Ready is within budget** (≤ 1.5 s cold).
- The 50 ms long-task budget is **broken** at 4x CPU: one task of about 80 ms about 0.55 s after load, and one of about 70 ms when Products opens on the laptop.
- One earlier run (`cf-long-doors`) showed no long tasks, but the 5-run repeat shows them every time.
- **Shell or Grocery?** In the same harness, the Schedule door also has one task of 78–81 ms at 4x (at about 2 s). The To-Do and Diet doors have none. So the boot task may be partly shared shell work, but it is not in every door.

## Fail

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **The Grocery door has one task of about 80 ms at boot (4x CPU, phone and laptop). Opening Products on the laptop has one of about 70 ms.** Both are over the 50 ms budget (DONE.md §3). | `/tmp/ci/cf-long-g5-mxxwu8ye/1.log` (5 of 5 runs) | First fix `tools/perf/profile.js`: it reports the same 621 KB and no ready for every door, so it is not loading the door pages it names. Then use its long-animation-frame output (`loaf`, script and function) to find the task. Most likely the first full render after `__today` is set, or the Products list build. Break it up, or defer it with `requestIdleCallback` or a chunked render. |

## Automated checks (clean tree, GitHub)

**ui-check: PASS, warnings only.**
- `grocery:L,cook:L` in 3 looks at 390/820/1440 with Larger text: PASS. The 4 warnings are the old daylight "Supermarket" 0 px clip.
- `grocery-products.json` in 3 looks at 390/1440 with Larger text: jobs 3/3 PASS.

**Tap counter: 0 fails.**

| Job file | Runs passed |
|---|---|
| S | 5/5 |
| M | 8/8 |
| L | 16/16 |
| Tall | 16/16 |
| Wide | 16/16 |
| products | 6/6 |
| extras | 7/7 |
| Cook dinner | 2/2 |
| Cook S | 3/3 |
| Cook M | 3/3 |
| Cook L | 6/6 |
| Cook Tall | 6/6 |
| Cook Wide | 7/7 |

- Daily jobs take at most 2 taps.
- Weekly jobs take at most 3 taps, apart from the known Products "once" jobs (4 taps).
- **A note for the tool:** `extras` needs `&fake=1&on=receipts,ai,offers,photo`, and the Cook jobs need `&hour=12`. `tapcount-all.js plan` adds neither. Without them, I got 5 extras fails and 3 Cook fails, which were false. With them, everything passes. This is the same kind of gap as the Schedule banner and review hints that 41ac12e fixed.

**rules-check** on the clean tree:
- Q-1 passes.
- P-1: 0 lost.
- Overall FAIL from other areas (P-9, R-1, A-2, C-1, U-2, D-2, K-2, K-5, K-6). Grocery's rows are as they were in verify 2.

## Not tested
- The other builders' uncommitted Grocery work: it was left out on purpose.
- A real phone.
- Dark mode in this round.
- Undo of a product delete by a real click.
- Which script makes the 80 ms task: profile.js's attribution is broken (see fail 1).
- Areas that passed in verify 2 were not sampled again.
