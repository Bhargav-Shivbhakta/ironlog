# Status

Last updated: 2026-12-17. Live version: `fit-hub-v125`.

## Done (2026-12-16 and 2026-12-17)

- Ratings and market ratings for 14 apps; 13 next-plans and 13 ten-plans; cost model and 10M sheet.
- Security plan, entitlements design, compliance doc, analytics spec (approved), Diet setup (approved).
- Core engines and UI kit; B1 Today shell; B2 Training engine (golden tests equal).
- Rules map (87 rules), `rules-check`, pre-push hook and CI.
- Personal plan moved to private Firestore (release 1 live). Panchang retired.
- Native iOS personal app code written (JS tests pass; Swift not built).

## Checks on main: plan to green (updated 2026-12-22, lead decision)

A-2, C-1, U-2, D-2, K-5 and K-6 now measure the **new app only** (`tools/check/config.json` `scope`: not the live old Hub, tests and test tools, design
mockups, generated or vendored files, or the paused landing site; each check lists what it left out). They ratchet from the numbers of 2026-12-22
(`tools/check/baseline.json`, scope id in the file): any increase fails. After a pay-down, run
`node tools/check/all.js --static --baseline=tools/check/baseline.json --tighten` and commit the file, so the number can only go down.
The old whole-repo baseline (2026-12-13) was almost all the live old Hub; measured the same way, the new app had 0 of everything then.

| Check | New app 2026-12-22 | Target | By | How |
|---|---|---|---|---|
| A-2 files over 400 lines | 0 | 0 | done 2026-12-22 | today.css split (today-layout.css, imported first, same rule order) |
| D-2 Firestore outside data/ | 0 | 0 | done 2026-12-22 | `app/old-writes-*.js` exempt as the named release bridge (reason in config `D-2.bridges`); goes with the old Hub |
| K-5 unescaped HTML writes | 0 | 0 | done 2026-12-22 | Training set-row value escaped; the rest reviewed with reasons (`k5-reviewed.json`) |
| K-6 pages without CSP | 0 | 0 | done 2026-12-22 | every new-app page has one; landing fragments use their host page's |
| U-2 hand-written values | 151 | 0 | 2027-01-05 | nav.css and sky.js done (kit tokens, sky palette generated from tokens.json). Next: `engines/budget/core.js` 16, `doors/signin.js` 13, `helper/index.html` 12. nav.css keeps 14, 24 and 52 px: no type token has those sizes (a new token or the nearest size is a design decision, mockup first) |
| C-1 duplicate names | 1039 | helper families first | 2027-01-05 | done: one `escHtml`/`escIcs` in `core/text/escape.js` (server: `functions/lib/html.js`). Next: the date helpers (`day` 20 files, `week` 13, `fmt` 12, `dayName` 11, `dayOf` 8) into `engines/time`, then `who` (10) |

## Do these first

1. Finish the B1 visual parity re-check, then B3 Training widget and B5 Diet engine (B6 to B8 follow).
2. CEO: check Firebase so Release 2 and 2b can go, then the history rewrite. Push the personal values release.
3. R-1 is a commit gate now (2026-12-22): the 8 `apps/*-v2.css` entries missing from the live `sw.js` are known debt (WARN); a push that deletes a listed file, or edits `sw.js` and leaves missing entries, FAILs.
4. K-1 Firestore rules tests run in the GitHub job again (263 pass, 2026-12-22).
5. Build the native iPhone app on the CEO's Mac.
6. The two missing files `apps/diet-habits.js` and `assets/ink.js` never existed (T-001): the dead links are removed. Diet's Habits page is rebuilt in the Diet phase.

## Redesign progress

| App | Phone | Laptop | Status |
|---|---|---|---|
| Training | ✅ | ✅ | Live. Dec 13: one exercise open at a time on the laptop. |
| To-Do | ✅ | ✅ | Live. |
| Clock | ✅ | ✅ | Live (blue). |
| Diet | ✅ | ✅ | Live (cream and tomato, big-pot recipes). Waiting for Bhargav's final OK. |
| Schedule | | | **Next.** Start with a phone mockup. |
| Chores | | | Planned |
| Grocery | | | Planned |
| Budget | | | Planned |
| Skin | | | Planned |
| Calendar | | | Planned |
| Pledge, Checklists | | | Only if asked |

Expected pace: about one or two sessions per app (mockup, phone build, laptop build, testing, ship).

## Open issues

- **rules-check FAILs:** A-2, C-1, D-2, K-5, K-6 and U-2 are above the 2026-12-13 baseline (old-app debt, retired as each app is rebuilt; the bar is not lowered). R-1 fails: `apps/*-v2.css` files are missing from `sw.js`. K-1 fails: the Firestore rules tests have never run (emulator blocked here).
- Swift for the native app has never been compiled. Nothing is tested on a real iPhone.
- Release 2 and 2b wait for the CEO's Firebase check. Git history still holds the old personal data until the approved rewrite.
- The skin routine and product names are still in the public code (SEC-019); the CEO has not yet decided.
- B1 Today shell passed function but failed visual parity; the re-check is running.
- The Hub's Cook together widget still uses the old green and gold colours, not Diet's tomato.
- Anusha's avatar and the "H" logo sit just under the contrast target (about 4.3–4.5:1).
- The world map in Clock shows small line artefacts (old).
- `sw.js` pre-caches `-v2.css` files for apps that aren't redesigned yet (Schedule, Calendar, Skin, Chores, Grocery,
  Budget, Pledge, Checklist). They don't exist yet; harmless, because missing files are skipped.
- Diet's Pantry, History and Progress pages were only recoloured and resized, not redesigned.
- Not tested on a real iPhone in Safari. Laptop layouts mostly tested at 1440×900.

## Clean-up candidates (confirm before deleting)

- `budget.html` at the repo root: an old copy; the Hub uses `apps/budget.html`.
- `apps/app.js`: an old file that nothing seems to load.
- `migrate.html`: the Firebase copy tool; not needed now that migration is off.
- `apps/checklist.html`: not linked from the Hub (Notes replaced it).

## Parked ideas

- To-Do: notification banners when the browser blocks notifications; the notifications system itself.
- Hub: sorting options on the board.
- Notes: strikethrough, search, a Lists tab.
- Hub profile avatar colour.

## Privacy note

The repo is public and served on GitHub Pages. The plan and the other personal values now load from private Firestore
data after sign-in (see PLAN-DATA.md); until Release 2 two seed files still carry them, and git history keeps what was public before. Making the repo private would need a paid
GitHub plan (Pages from a private repo) or another host; that is Bhargav's call.
