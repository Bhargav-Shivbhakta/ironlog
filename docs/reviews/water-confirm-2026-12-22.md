# Water: confirm re-check, 2026-12-22

Verifier (P-5), Opus 5.5, brief `docs/briefs/app-verifier-brief.txt`. COST RULE: this is a confirm-only re-check. I confirmed only the fails listed in `water-verify-2026-12-21.md`, the extra items in the request, and the automated checks. Areas that passed before were not sampled again.

- **Code checked:** commit `89f297a` in a clean worktree, `/tmp/wc89`. The main checkout has other people's uncommitted work, so it was not sent.
- **No changes:** I did not change app code and did not commit.
- **Temporary runner:** two untracked files existed only in the worktree: `features/water/_vconfirm.html` and `tools/test/_vc-water.js`. `_vconfirm.html` is `dev.html` with three changes:
  - its clock can be moved;
  - its notify function is a spy that counts rings;
  - its `requestPermission` is the hub's own `createNotifyHost(h).notifier('water').requestPermission`.
- **Evidence:** in `/home/claude/work/review/water/confirm/`:
  - `gh/`: screenshots taken on GitHub;
  - `scripts/`: the Node checks;
  - `submits.txt`;
  - the GitHub logs, in `/tmp/ci/wc-*`.

## Verdict: PASS

Every listed fail is fixed. I clicked through each one with real pointer clicks at 390 px and at 1440 px on GitHub Chromium (`ci/wc-click`: 45 checks at 390 and 49 at 1440, 0 fails, 0 JS errors). The automated checks are green.

## Per item

| # | Item (12-21 ref) | Evidence | Result |
|---|---|---|---|
| 5 | Custom "When did you drink it?" time | Typed 2,500 ml at 9:10, logged as 2500 at 550. Toast Undo removes it. | PASS |
| 4 (note) | Custom over 2,000 ml | 2,500 ml logged in one drink | PASS |
| 11 | Tick on a missed drink logs the planned time | 12:30 missed drink, logged `at 750` | PASS |
| 12 | "Now" | logged at 780 (13:00) | PASS |
| 13 | Skip, then Un-skip, without logging | skipped=true, button reads "Un-skip", back to unskipped, sip count unchanged | PASS |
| 14 | Untick a part-filled drink | Untick button shown, fill back to 0 | PASS |
| 16 | Bell on one drink | `remind` false, then on again | PASS |
| 18 | Status words | "Missed", "Drank at 8:00", "Planned · reminder on" at 13:00. "Due now" at 12:35. | PASS |
| 19 | Plan any amount | 425 ml at 16:20 | PASS |
| 20 | Enter submits Plan it | Enter added the drink | PASS |
| 23 | Past day view | On 30 Nov: logged 2900 → 3150, Undo back to 2900, today unchanged. ‹ › go to the next and previous day. Today closes the view. | PASS |
| 25 | "When you drink" chart | bars drawn, "Busiest around 18:00" | PASS |
| S1 | Typed goal | 2,700 and 7,000 saved | PASS |
| S13 | Notifications ask permission (stubbed `Notification`) | **Denied:** asked once, switch stays off, toast says "Notifications were blocked". **Granted:** asked once, saved on. In Node, `h.notifier('water').requestPermission` on `makeHousehold` with `askNotify` gives granted→granted and denied→denied, each asked once, and no Notification→none (`scripts/notifier.mjs`). | PASS |
| S14 | Snooze minutes, any value | 20 and 120 saved | PASS |
| S15 | Auto-plan every N hours | 12 saved | PASS |
| S18-22 | Show switches: Plan, 30-day chart, When you drink, Streak, animation | All 5 saved. Plan, bars and streak hidden. No drops when animation is off. The "When you drink" button is hidden. | PASS |
| S23 | Reset | goal 7000 → 2000, snooze 120 → 15, every 12 → 2, the Show switches back on | PASS |
| B | Streak cap | 5 years of goal-hit days: streak 1825, then 1826 after today hits (`scripts/streak5y.mjs`). Load takes 52 ms. | PASS |
| C | 7-day bars fill the button | GitHub: 328/328 px at 390 and 431/431 px at 1440, `align-items: stretch` (`gh/vc-widget-*.png`) | PASS |
| D | U-10 words | Settings show 0 hint lines and no "24-hour" or "Turned off in Water settings". The info button shows its explanation on tap. Insights have no ISO dates and no "Plain advice first" sub-title. | PASS |
| Banner | Drank it | logs the drink and clears the banner (L, 390 and 1440) | PASS |
| Banner | Snooze | Checked on M and L at 390, and on L, W and T at 1440. The banner hides, the drink keeps 12:30 and the toast says "Snoozed 5 min". Undo brings the banner back. | PASS |
| Banner | Snooze quiets the reminder | `due()` is null at +4 min and back at +5. Through the widget's own 30 s clock, the notifier rings 0 times during the snooze and 1 time after it. | PASS |
| Banner | Skip | skips that drink and hides the banner | PASS |
| Banner | Move later (clock button) | next drink 750 → 755 (snooze 5) | PASS |
| Banner | Fits in every size | M, L, W and T: no overflow in the body or the row. Screenshots in `gh/`: `vc-banner-T-1440.png` (Tall), `vc-banner-W-1440.png` (Wide), `vc-banner-L-390.png`, `vc-banner-M-390.png`, `vc-banner-L-1440.png`. | PASS |
| Auto | Golden tests (Water, Water features, notify, integration round3/round4) | GitHub `ci/wc-tests`: 160/160 pass. Same result locally. | PASS |
| Auto | ui-check | S, M and L at 390/820/1440 with Larger text. W and T at 820/1440 with Larger. Dark L at 390/1440. L with the banner (12:35) at 390/1440. All PASS. | PASS |
| Auto | buttons.js | L at 390 and 1440: PASS | PASS |
| Auto | Tap counter, one GitHub request per size | S 1/1. M 3/3. Wide 7/7 (4 daily ≤2, 3 weekly ≤2). Tall 10/10 (7 daily ≤2, 3 weekly ≤2). L 22/22 (10 daily ≤2, 12 weekly ≤3). | PASS |

## Notes (not fails)

- **A 15-minute snooze outlasts the due window.** The default snooze is 15 min and the due window is 15 min. A drink snoozed at 12:35 is "missed" by the time the snooze ends, so it does not ring again. The live Hub behaves the same way (`assets/app.js` 839 and 800), so this is parity. I tested the ring with a 5-minute snooze.
- **A drink rings once.** A drink that has already rung is not rung again after a snooze, because of the `notified` set. The live Hub does the same with `waterNotified`.
- **Known rounding warning.** ui-check still gives "clipped 173>173" (S, daylight 390) and "788>788" (W, daylight 820). These are equal sizes, the same warning as on 12-21.
- **Release build.** The release-build failure from the Training peek is known and not counted here.

## Not tested

- Real phones, Safari and real web fonts.
- The real browser permission prompt. `Notification` was stubbed.
- The phone plugin path (`HHReminders.requestPermissions`).
- Water reached through a real door. Only `dev.html` and the confirm page were used.
