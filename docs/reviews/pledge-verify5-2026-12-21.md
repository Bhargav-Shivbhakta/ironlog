# Pledge: fresh verifier review, round 5 (after fix round 4), 2026-12-21

Verifier (P-5, U-9 critic, rules auditor): Opus 5.5. I did not build this or the fixes. Brief: `docs/briefs/app-verifier-brief.txt`. Round 4: `docs/reviews/pledge-verify4-2026-12-21.md`. Fix commit: `ee69862`. Approved mockup: `design/pledge-10.html`.
Evidence is in `/home/claude/work/review/pledge5/`: probe scripts (`probe.js`, `probe2.js`, `parity.js`, `parity2.js`, `theme.js`), screenshots, `rules-check.txt` and the remote summaries. The remote runs were `pledge-v5-app-mxxd82dq` and `pledge-v5-misc-mxxd868q` (logs in `/tmp/ci/`). Layout verdicts come from those runs, which use the real Inter font. Local browser runs went through `tools/ci/lock.sh`. No app code was changed and nothing is committed. `git status` shows no changes in `features/pledge`, `engines/pledge` or the Pledge job files.

## Verdict: FAIL (one fail)

Three of the four round-4 fails are fixed and work with real taps. "Change a pledge" still takes 4 taps from wherever a person starts. The 3-tap limit only passes because the job marks the first tap as setup.

## Round 4 fails: are they fixed?

| # | Round 4 fail | Now | Evidence |
|---|---|---|---|
| 1 | PLG-029: the prize photo cannot be removed | **Fixed** | Real taps at 390 and real clicks at 1440 (`probe.js`). The photo was attached with Playwright's `setInputFiles` on the form's own `input[data-chg="p.photo"]`. **New pledge:** the form shows a 64 px preview and "Remove photo" (44 px tall). Remove gives "Photo removed · Undo" and the label goes back to "Add a photo". Undo puts the preview back. **Saved pledge** (ticket, Change it): the preview is shown. Remove calls `clearPhoto` and gives "Photo removed · Undo", and Undo says "Undone" and brings the photo back. `probe2.js`: Remove, then close the form without Save, then reopen the form. It shows "Add a photo", so the removal was saved. 0 JS errors. Screenshot: `form-photo-390.png`. |
| 2 | Today's "Last week" card lost "Open this week's recap" before 8 pm | **Fixed** | On Today at 390 and 1440, the card has Remind (1, primary) and Open recap (1, secondary). Tapping Open recap opens the recap sheet (`probe.js`). |
| 3 | "Change a pledge": 4 taps, marked `once` | **Not fixed**, see the fail below | |
| 3b | The rest-day job was marked `once` | **Fixed** | `pledge-setup.json`: `taps: 3`, the Undo step is marked `"undo": true`, and there is no `once`. Remote misc #3 shows "weekly 3 (limit 3)", 16 jobs, all 12 combinations PASS. |
| 4 | The laptop Recap ideas were all Training | **Fixed** | I looked at `recap-1440.png` myself. It shows Walk 10,000 steps (Training), Stretch (You tick it), Drink my water (Water), Eat every planned meal (Diet) and Full skin routine (Skin): five different apps, each tag in that app's colour, next to the "Your week" card. That matches the mockup's spread. It is the same at 390. |

## "Change a pledge": the tap count (asked to judge)

The new job (`pledge-app.json`, "change a pledge from the Pledges list") counts 3 taps: pencil, a field, Save. The Pledges tab tap is marked `"setup": true`. **That is not honest.** Opening a tab is not a prerequisite. It is part of the job, because the app always opens on Today: `mountApp` defaults to `tab = 'today'` (`app.js:60-61`), it does not remember the last tab, and nothing in the Hub opens it on Pledges. Counted from where a person really starts:

- **From Today in the app:** Pledges tab, pencil, field, Save = **4**. Measured with real taps at 390 and real clicks at 1440 (`probe.js`: "change from Today: taps 4", toast "No sugar after 8 pm saved · Undo").
- **From the widget:** ticket, Change it, field, Save = **4**. There is no pencil on the widget or on the app's Today rows (`grep edit~ features/pledge` finds only `app.js:47`, the Pledges tab).
- **No real route meets the weekly limit of 3.** The remote "weekly 3 (limit 3)" passes only because of the `setup` flag.

## Fails

| # | What | Evidence | Smallest fix |
|---|---|---|---|
| 1 | **"Change a pledge" takes 4 taps from Today and 4 from the widget.** The job hides the 4th tap by marking the tab tap `setup`. | `app.js:40` (Today rows have no pencil), `app.js:47` (the pencil is only on the Pledges tab), `app.js:60-61` (the app always opens on Today), `tools/test/jobs/pledge-app.json` (the last job, `"setup": true` on the tab tap); `probe.js` measured 4 at 390 and 1440. | Put the same pencil `ibtn('sheet\|edit~'+id)` on the app's Today list rows (`app.js:40`). That gives pencil, field, Save = 3 from where the app opens. Then drop `"setup": true` from the job. (Another option is to remember the last tab, but the pencil is simpler.) |

## Notes (not fails)

- **The tests do not cover the ideas spread.** When I put back the old de-dupe by source type, all 61 tests still passed. A small test that expects 5 different apps would catch it.
- **Remove photo in the edit form saves at once**, before Save, with Undo. If the person closes the form without saving, the photo stays removed. That is fine because of Undo, but the other fields wait for Save.
- **The prize photo only shows on the widget when the prize has a name** (`widget-views.js:39`). A photo without a name is kept, but it appears only in the form.
- **On the Pledges tab, each row now ends with a chevron and then a pencil.** Both are 44 px and easy to tell apart (`pledges-390.png`). The row opens the ticket and the pencil opens the form.
- PLG-081: the day chips have no `aria-pressed`. Their state is in the `aria-label` ("Monday 7 December: kept").

## Passed (with evidence)

- **Tests:** 61 pass, 0 fail, locally and remotely (misc #1). **My breaks:** (a) `clearPhoto`'s Undo made to do nothing: 1 test failed (`photo.test.js`), so it bites. (b) `ideas()` de-duped by source type again: 0 tests failed (see Notes). Both were restored, and `git diff HEAD -- features/pledge engines/pledge` is empty. The new 8 pm test (`1199` is still on time, `1200` is late) covers the gap from round 4. `pledge-form-tap.js` passes remotely (misc #2), and 0 lost taps are reported.
- **Parity, 10 new seeded-random ids** (seed 20261222, none from rounds 3 or 4), real taps at 390, 0 JS errors:
  - PLG-008: the theme follows `data-theme` (light gives a white background, dark gives `rgb(14,15,16)`). Checked on the dev page only.
  - PLG-025 and PLG-058: "Finish N tasks" was set to 5 and saved. The store has `{"type":"todon","n":5}`, and the toast is "Five tasks started · Undo".
  - PLG-030: Delete gives "Five tasks deleted · Undo" and removes it from the store. Undo brings it back with the same source.
  - PLG-040: "One block" is chosen (`aria-pressed` true) and has a name field.
  - PLG-051, PLG-059: Protein target and Water goal can be chosen. They take no options, as in the old app.
  - PLG-061: Overall score can be chosen, with a `pct` field set to 80.
  - PLG-081: tapping a day on the ticket strip gives "Monday unticked · 10-minute stretch · Undo".
  - PLG-087: "Reach a weight" saves `{"dir":"down","target":70}`. The "Now X kg / Target" meter (`sheets.js:14`) **could not be seen by click**, because the dev store has no weigh-ins (`meta.now` is null). The engine side is covered by `golden-sources.test.js`.
  - The source picker offers all 24 sources (PLG-024 count held).
- **Look, remote, real fonts, 3 looks × 390/820/1440 × Larger:**
  - The app with 11 jobs, light (#1) and dark (#2): every row PASS, with contrast 0 low, "taps: real max daily 2 (limit 2), weekly 3 (limit 3)". The weekly 3 relies on the `setup` flag (fail 1).
  - The Recap tab (#3): PASS.
  - The Pledges tab with `many=30` (long content, #4): PASS.
  - The Pledges tab in dark (#5): PASS.
  - The widgets: S (#4), M (#5) and Tall (#6) with jobs, all PASS. There was 1 overlap warning on M daylight 390, the same 1 px rounding as in round 4.
  - Setup jobs on L (#3): 12 of 12 PASS.
- **By eye** (the local font is not Inter): `form-photo-390.png` is clean, and the preview and Remove sit on one row. `pledges-390.png`: the pencil is lined up with each row and nothing is clipped. `recap-1440.png`: the two columns line up at the top, and the ideas column matches the mockup.
- **Words (U-10):** "Remove photo", "Photo removed", "Open this week's recap", and the pencil's label "Change <title>". They are plain and short.
- **Speed:** `build.js` gives `pledge (peek) 3.3 KB` gz (budget 8 KB). The largest Pledge file is 153 lines.
- **Privacy:** the new code has no `fetch(`, keys or personal data. The photo is stored through the existing `photo` and `clearPhoto` engine calls.

## rules-check (full tree, `pledge5/rules-check.txt`)

No finding names a file in `features/pledge/` or `engines/pledge/`, except the GATES line. That line asks for a U-9 review of `features/pledge/pledge.css`, and this report is that review. The only other Pledge lines are about the old `apps/pledge.html` (C-1, D-2), as before. P-1 is WARN (5 UNHOMED, none of them Pledge). The tree-wide FAILs (P-9, R-1, A-2, C-1, U-2, D-2, K-2, K-5, K-6) do not name Pledge. The tree has other agents' uncommitted work in it.

## Could not test

- The PLG-087 weight meter by click (the dev store has no weigh-ins).
- The theme inside the real Hub (dev page only).
- The chore picker by click (the dev store has no chores).
- PLG-089 sync and the Hub Insights page (PLG-101).
- Reminders delivered on a real phone (only the port call is checked).
- A real file picker on a phone: the photo went in through `setInputFiles`, not the OS dialog.
- Real Firestore or Storage for photos above the inline limit.
- Offline use on a device, and two real accounts.
