# Pledge: fresh verifier review, round 6 (after fix round 5), 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this or the fix. Brief: `docs/briefs/app-verifier-brief.txt`. Round 5: `docs/reviews/pledge-verify5-2026-12-21.md`. Fix commit: `52df2ef`. Approved mockup: `design/pledge-10.html`.
Evidence is in `/home/claude/work/review/pledge6/`: `probe.js` (change-a-pledge route, light and dark, 390 and 1440), `parity.js` and `parity2.js` with `parity.txt`, the screenshots `today-390.png`, `today-1440.png`, `today-dark-390.png`, `today-dark-1440.png` and `parity-end-390.png`, plus `rules-check.txt` and `ci-app.log`. The remote runs were `pledge-v6-app-mxxexioo` and `pledge-v6-misc-mxxexr0o` (logs in `/tmp/ci/`). They use the real Inter font. Local browser runs went through `tools/ci/lock.sh`. No app code was changed and nothing is committed. `git diff HEAD -- features/pledge engines/pledge` is empty.

## Verdict: PASS

## Round 5 fail: is it fixed?

| Round 5 fail | Now | Evidence |
|---|---|---|
| "Change a pledge" took 4 taps from Today. The job hid one tap with `setup`. | **Fixed** | `app.js:40`: each Today row now has the same pencil as the Pledges tab (`ibtn('sheet\|edit~'+id)`, labelled "Change <title>"). `probe.js` used real taps at 390 and real clicks at 1440, in light and dark, starting where the app opens (Today). Pencil, then a field (3 misses), then Save = **3 taps**, and the toast says "No sugar after 8 pm saved · Undo". Undo gives "Undone". All 4 rows have the pencil, each 44×44 px and inside its row. The row's own tick still works: `p.check\|pl1` gives "Checked in · 12-day streak · Undo". 0 JS errors. `pledge-app.json` has no `setup` flags left (`grep -c '"setup"'` = 0). Remote app #1 and #2 report "real max daily 2 (limit 2), weekly 3 (limit 3)" with no setup step. |

**Judgement on the widget route (4 taps: ticket, Change it, field, Save).** The weekly limit is now met by a route people really use. The app always opens on Today (`app.js:60-61`), and the pencil is on that screen, so 3 taps is what a person does in the app. A weekly job only needs one honest route of 3 or fewer. The widget is a glance-and-tick surface (its daily jobs are 1 tap). Its 4-tap change route is a second way in, not the only one, so I do not count it as a fail. One more pencil on the widget would cost space on S/M for a weekly job, which is not worth it.

## Fails

None.

## Notes (not fails)

- **The Today pencil is not in the approved mockup** (`design/pledge-10.html` has no pencil on Today rows). It reuses the Pledges-tab pencil that is already approved, and it fixes a tap-count fail. Still, under the standing rule (mockup before layout changes), Bhargav should see it when he confirms the app. Screenshot: `today-390.png`.
- **Test gap: rest days per month.** I changed `restsLeft` (`engines/pledge/remind.js:47`) to count rest days per year instead of per month, and all 62 tests still passed. A small test would close the gap: two rest days in November and one in December, then expect December to have `restPerMonth - 1` left. Restored.
- PLG-085 "Start over" works (toast "Started again today · day 1 of 30 · Undo"). My script did not click its Undo because of a selector mismatch, so Undo on that toast was not proven by click this round. Round 4 covered it.
- Earlier notes still stand: Remove photo saves at once (with Undo), the prize photo shows on the widget only when the prize has a name, and the day chips have no `aria-pressed`.

## Passed (with evidence)

- **Tests:** 62 pass, 0 fail, locally and remotely (misc #1). **Breaks:** (a) I removed the one-idea-per-app check in `ideas()` (`app.js:30`). The new `ideas.test.js` failed, so it bites (round 5's gap is closed). (b) `restsLeft` counted per year: 0 failed (see Notes). Both were restored.
- **Parity, 10 seeded-random ids** (seed 20261223), real taps at 390, 0 JS errors:
  - PLG-005: "Rest day · 1-day streak" shows on Read 20 minutes.
  - PLG-007: the header shows "11-day streak", and checking in moves it to 12.
  - PLG-022: the title and the "Why does it matter?" reason were saved. The ticket shows the reason ("ticket shows why: true").
  - PLG-053: "Any step" (Skin) can be chosen from the full source list.
  - PLG-056: "All chores due" can be chosen from the full source list.
  - PLG-080: tapping today's chip on the ticket gives "Checked in · 4-day streak · Undo", and Undo gives "Undone".
  - PLG-085: Start over works (see Notes).
  - PLG-086: a "Times a week" pledge's ticket shows "3 times a week · 0 of 3 this week".
  - PLG-100: the widget's L size has 3 check buttons, and a tap gives "Checked in · 12-day streak · Undo".
  - PLG-101 (Hub Insights) cannot be tested here.
- **Look, remote, real fonts, 3 looks × 390/820/1440 × Larger:**
  - App with 11 jobs, light (#1) and dark (#2): all PASS, contrast 0 low.
  - Recap (#3): PASS.
  - Pledges tab with `many=30` (#4): PASS.
  - Pledges tab in dark (#5): PASS.
  - Widgets: L setup (12 of 12 PASS), S, M and Tall with jobs: all PASS.
  - `pledge-form-tap.js`: PASS.
- **By eye:** in `today-390.png` and `today-dark-1440.png`, the pencils line up on the right of each row. Nothing is clipped, and the row text keeps its full width.
- **Words (U-10):** the pencil's label is "Change <title>". It is plain.
- **Speed:** `build.js` gives `pledge (peek)` 3.3 KB gz (budget 8 KB). The fix adds 1 line.
- **Privacy:** the fix adds no fetch calls, keys or personal data.

## rules-check (`pledge6/rules-check.txt`)

No finding names `features/pledge/` or `engines/pledge/`. The tree-wide FAILs and WARNs (P-9, C-1, R-1, A-2, U-2, D-2, P-1 with 5 HUB UNHOMED) belong to other apps or to the old `apps/pledge.html`, as before. The tree has other agents' uncommitted work in it (todo, today, schedule).

## Could not test

- PLG-101 (Hub Insights) and PLG-089 sync.
- The theme inside the real Hub (dev page only).
- Reminders on a real phone.
- A real OS file picker.
- Real Firestore or Storage.
- Offline use on a device, and two real accounts.
- The PLG-087 weight meter (no weigh-ins in the dev store).
