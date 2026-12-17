# Home Hub — read this first

Home Hub (repo `ironlog`) is a personal life app for two people, **Bhargav** and **Anusha**:
training, diet, to-do, schedule, calendar, clock, chores, grocery, budget, skin, pledge and
checklists, all inside one installable web app (PWA). It is plain HTML/CSS/JS with no build step,
hosted on GitHub Pages, with Firebase (project `iron-log-bfc55`) for sign-in and data.

The full handbook is in [`docs/`](docs/README.md). Start with:

0. **[`docs/MEMORY.md`](docs/MEMORY.md): read first**, then [`docs/PLAN.md`](docs/PLAN.md) (the order of all work). Where we are, what's decided, what's open, how Bhargav works.
   Then [`docs/BOARD.md`](docs/BOARD.md) (every task and its owner), [`docs/RULES.md`](docs/RULES.md) (numbered rules)
   and [`docs/TEAM.md`](docs/TEAM.md) (roles, models, the pipeline every change follows).
1. [`docs/STATUS.md`](docs/STATUS.md): what is done, what is next, open problems.
2. [`docs/WORKFLOW.md`](docs/WORKFLOW.md): how we work, test and ship.
3. [`docs/DESIGN.md`](docs/DESIGN.md): the design rules every screen must follow.
4. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/SYSTEM-MAP.md`](docs/SYSTEM-MAP.md),
   [`docs/DATA-FLOW.md`](docs/DATA-FLOW.md), [`docs/FEATURE-MAP.md`](docs/FEATURE-MAP.md).
   Every control, function, data store and cross-app link, generated from the code:
   [`docs/system-map/`](docs/system-map/README.md). Regenerate it after changes (`python3 tools/docs/build_system_map.py`).
5. [`docs/DECISIONS.md`](docs/DECISIONS.md) and [`docs/HISTORY.md`](docs/HISTORY.md): why things are the way they are.

## Memory protocol (every session)

- **Start:** read MEMORY.md, BOARD.md and STATUS.md, and `git pull`.
- **Work:** follow the pipeline in TEAM.md, cite rule numbers from RULES.md, and log every hand-off in SIGNOFF.md.
  The builder never verifies their own work; use a fresh agent as verifier.
- **Agent briefs** used by the program lead are kept in `docs/briefs/` so a new session can relaunch the same work.
- **End:** update MEMORY.md ("Where we are", "Next", session log), BOARD.md and STATUS.md; log any decision in DECISIONS.md; push.

## Standing rules from Bhargav (do not break these)

- **Never lose a feature, function or link.** Every redesign keeps every original control working.
  Prove it with a control-by-control comparison against the original before shipping.
- **Show a mockup before any layout or behaviour change**, and wait for an OK. Bug fixes that
  restore intended behaviour can go straight in, with a before/after screenshot.
- **Phone first, then laptop**, one app at a time. Bhargav confirms an app before the next one starts.
- **Test rigorously and report honestly**: functional checks, parity with the original, readable
  text (contrast), no JS errors, phone (390px) and laptop (1440px). Say plainly what was not tested.
- **All text must be readable**: big enough, high contrast, never clipped. Real icons, not emojis.
  No up/down arrow controls.
- **Each app has its own colour**, and the Hub's navigation takes on the colour of the open app.
- **Keep messages short.** Send updated files or push, then say in a line or two what changed.
- **Pushing:** Claude may commit and push to `main` when Bhargav asks for it. Bump the cache
  version (`sw.js` `CACHE_NAME`) and the `?v=` query of any changed file in the same commit.
- **The repo is public.** Do not commit personal data (emails, weights, health or money details)
  into docs or new files.

## Quick facts

- Phone layout ≤ 700px wide, laptop layout ≥ 701px.
- Redesigns are layers on top of the original app: `apps/<app>-v2.css` and `apps/<app>-v2.js`
  (Training: `gym/gym-v2.*`). The original HTML and its handlers stay untouched.
- Shared logic for an app and its Hub widget lives in `assets/<app>-core.js`, so both calculate the same way.
- The test harness is in [`tools/test/`](tools/test/README.md): it serves the repo offline with Firebase stubbed.
