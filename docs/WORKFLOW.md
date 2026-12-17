# Workflow

How changes are made, tested and shipped. Follow this for every change.

## 1. Start of a session

1. `git pull` (or fetch) to get the latest `main`.
2. Read `docs/STATUS.md` for what's next and what's open.
3. Check `docs/DESIGN.md` before touching any screen.

## 2. Redesigning an app (the per-app loop)

1. **Look at the original** on phone (390px) and laptop (1440px); list every control.
2. **Phone mockup** → Bhargav's OK.
3. **Build the phone version** in `apps/<app>-v2.css` / `apps/<app>-v2.js`. Leave the original HTML alone unless a new feature needs a small, targeted edit.
4. **Build the laptop version** (≥ 701px) in the same files.
5. **Test** (see section 4).
6. **Ship** (section 5). Bhargav confirms, then the next app starts.

Order still to do: Schedule → Chores → Grocery → Budget → Skin → Calendar (Pledge and Checklists only if asked).

## 3. Fixing a bug

1. Reproduce it in the test harness (`tools/test/`) and take a "before" screenshot.
2. Fix it in the v2 layer where possible.
3. Add a small regression check in `tools/test/` (example: `training-one-open.js`).
4. "After" screenshot, ship, and tell Bhargav in a line or two.

## 4. Testing checklist

- **Functional:** every tab, button, pop-up and save path still works (log, edit, delete, export and import where the app has them).
- **Parity:** every visible control of the original exists in the new version (it may move, but must not disappear).
- **Readability:** contrast scan of every page and pop-up, both profiles (`node tools/test/contrast.js <page> <width>`).
- **Sizes:** no clipped or off-screen text, and no sideways scroll at 360, 390, 430, 768, 1024, 1280 and 1920px.
- **Errors:** no JavaScript errors (the harness prints them).
- **Hub:** the app inside the Hub frame, its widgets, and the Hub navigation colour.
- **Report honestly:** list what was not tested (real iPhone Safari, real data, live Firebase sync).

## 5. Shipping

1. Bump `?v=N` on every changed CSS/JS link in its HTML page (and `index.html` for assets).
2. Bump `CACHE_NAME` in `sw.js` (`fit-hub-vNNN` → +1).
3. Regenerate the system map: `python3 tools/docs/build_system_map.py` (after `node tools/docs/trace_firestore.js` if data access changed).
4. Update `docs/STATUS.md`, and add an entry to `docs/DECISIONS.md` for any decision.
5. Commit with a clear message and push to `main`. GitHub Pages redeploys in about a minute.
6. Hard-refresh the Hub (Ctrl+Shift+R); phones update on their next open.

### Git notes
- Commit from a terminal, not the GitHub website (the website once uploaded a whole other project into this repo).
- Check `git status --short` before committing. On Windows, line endings can make files look changed when they
  aren't (phantom "M"); don't commit those.
- To undo a bad commit safely: `git revert <commit>`, then push. Avoid `reset --hard` + force push.

## 6. Test harness

`tools/test/` serves the repo at `http://hub.test/` inside Playwright, with Firebase, Chart.js and Lucide replaced by
small stand-ins, so every page runs offline, signed in as a test user with an empty database. See
[tools/test/README.md](../tools/test/README.md).

## Build method: fast, reuse what we have, no corners cut (CEO, 2026-12-16)

1. **Mockups become the real UI.** The 16 widget pages and the Today mockup are working HTML, CSS and JS. Their components are lifted into the shared kit (`ui/`), split into small files, and wired to the engines; sample data is swapped for real data. Nothing is redrawn from scratch.
2. **Old logic is ported, not rewritten.** The maths and rules already in the repo (`assets/*-core.js`, Training's programme and progression code, Diet's calories and macros, repeat rules, chores) move into the engines. **Golden tests** run the old function and the new one on the same inputs and must give the same answer, unless a decision changed it.
3. **Tests first, from what already exists.** Each engine's API (docs/architecture) gets its tests before the code. The real-click job scripts the reviewers wrote for every widget, and `ui-check.js`, become acceptance tests in CI.
4. **The feature home map is the checklist.** Every feature ID must have a passing test or check before its app ships (P-1).
5. **One thin slice first.** Core, then Training end to end (data, engine, widget, app, sharing, offline), to prove the pipeline. Then the other apps run 3 or 4 at a time.
6. **CI on every push.** Unit tests, golden tests, `ui-check.js`, real-click jobs, and the Firestore rules tests in the emulator (GitHub's runners can download it, which closes T-115).
7. **Review the change, not the file.** Gates run automatically; reviewers read the diff and the failing checks only.
8. **Context packs.** Each task gets a short brief that lists exactly the docs and sections to read, so no agent reads the whole repo. Files stay at 400 lines or fewer.
9. **Models and pacing** as in TEAM.md "Efficiency rules": Sonnet builds, Opus reviews, Haiku runs checks; 3 or 4 agents at a time.
10. **Decisions batched.** Questions for the CEO are collected and asked together at the end of each wave, so no one waits.
