# Status

Last updated: 2026-12-13. Live version: `fit-hub-v118`.

## Do these first

0. **Next: the new structure plan and a design-system preview**, for Bhargav's OK before anything is rebuilt.
   Phone apps are final: Today, Training, Diet, To-Do, Schedule, Grocery, Budget, Skin, Chores, Pledge (DECISIONS.md, 2026-12-13).
   The two-icon test passed; each icon needs its own sign-in.
1. **Push two missing files from Bhargav's laptop.** `apps/diet.html` loads `apps/diet-habits.js` (the Habits page)
   and `../assets/ink.js`, and `apps/clock.html` also loads `ink.js`. Neither file is in the repo: they were copied
   into the local folder on Nov 12 but never committed (`git status` showed them as `??`). On the live site, Diet has
   no Habits page. From `C:\Users\Bharg\ironlog`:
   ```
   git pull
   git add apps/diet-habits.js assets/ink.js
   git commit -m "Add Diet habits page and ink.js"
   git push
   ```
   If they are gone from the laptop too, they must be rebuilt (Habits page: weekly habit ticks, streaks and dots,
   styled by `#habits` rules in `apps/diet-v2.css`).
2. **Confirm Diet** as finished (especially big-pot recipes with a real khichdi recipe), so Schedule can start.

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

The repo is public and served on GitHub Pages. The code already contains some personal plan data (for example
weight goals in `assets/app.js` and the plans in `assets/bhargav-plan.js`). Making the repo private would need a paid
GitHub plan (Pages from a private repo) or another host; that is Bhargav's call.
