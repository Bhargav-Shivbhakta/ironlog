# Status

Last updated: 2026-12-17. Live version: `fit-hub-v125`.

## Done (2026-12-16 and 2026-12-17)

- Ratings and market ratings for 14 apps; 13 next-plans and 13 ten-plans; cost model and 10M sheet.
- Security plan, entitlements design, compliance doc, analytics spec (approved), Diet setup (approved).
- Core engines and UI kit; B1 Today shell; B2 Training engine (golden tests equal).
- Rules map (87 rules), `rules-check`, pre-push hook and CI.
- Personal plan moved to private Firestore (release 1 live). Panchang retired.
- Native iOS personal app code written (JS tests pass; Swift not built).

## Checks on main: plan to green (written 2026-12-22)

K-2, K-5 and K-6 are back within the baseline. Four checks stay red on purpose; the baseline is not raised.

| Check | Now / baseline | Why it is red | Fix | Target |
|---|---|---|---|---|
| D-2 | 745 / 721 | `app/old-writes*.js` (16 calls, the old Hub writing into new apps) and the two seed loaders in `assets/` (8) | Move the bridge behind `data/`; remove the seed loaders with Release 2 (LEG-003) | 2026-12-29, after Release 2 |
| A-2 | 53 / 21 files | Design mockups and mockup sources; `vendor/`; `design/tokens.css`, `features/today/today.css`, `test/migration/release-migrate.test.js` | Split the last three; lead decides whether mockups and `vendor/` are out of scope | 2026-12-29 |
| U-2 | 7077 / 6670 | Colour palettes and font sizes in `features/today` and other new code, some in tests | Palettes to a token file, font sizes to type tokens | 2027-01-05 |
| C-1 | 1941 / 502 | The script counts any repeated function name (`row`, `load`, `run`), not only shared helpers | Lead decides: count the helper families C-1 names; then replace the remaining copies | 2027-01-05 |

## Do these first

1. Finish the B1 visual parity re-check, then B3 Training widget and B5 Diet engine (B6 to B8 follow).
2. CEO: check Firebase so Release 2 and 2b can go, then the history rewrite. Push the personal values release.
3. Fix R-1 (add `apps/*-v2.css` to `sw.js`).
4. Run the Firestore rules tests (K-1) on a machine with internet.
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
