# Old-Hub routing: fresh verify (commit 60dfd41 + held patch work/live-hub-routing.patch)

Verifier (P-5), Opus 5.5, 2026-12-21. Scope: CEO decision 2026-12-21 "a released app directly replaces the old one"
(app/old-routing.js, app/config.js, tools/release/routing-check.js, docs/RELEASE.md, and the held live-file wiring for index.html,
sw.js, apps/*.html and gym/index.html). I applied the patch only inside CI checkouts. I changed no code, did not touch the
working tree and committed nothing.

## Verdict: PASS, with two Medium items to fix before the first real release

The routing does what the decision asks. With nothing released, the patched old Hub behaves exactly as it does today
(0 differences in 26 screens and 1,590 controls). With apps released, every entry point I could drive lands in the new door and
no old script runs. Rollback works online, there is no loop, and there is no open redirect. M1 and M2 below are not routing bugs,
but they should be settled before the first app goes on RELEASED.

## Evidence (all on GitHub, patch applied in the CI checkout with `git apply`; the original tree from `git archive HEAD`)

| Check | Result |
|---|---|
| `node --test app/old-routing.test.js` on the patched tree | 5/5 pass (`ci/routing-verify-mxxcjcl0`, cmd 1) |
| `node tools/release/routing-check.js` on the patched tree (RELEASED = budget, training, today, schedule) | **ALL PASS, 101/101** (same run) |
| Parity, RELEASED empty, original vs patched, 390 and 1440: the Hub's 6 routes (Today, Planner, Health, Home, Insights, Settings) and all 12 old pages (11 routed + checklist). For each one: visible-control inventory, window globals (excluding HUB_RELEASE and HUB_ROUTING), load errors, then a click sweep of up to 80 buttons (destructive labels skipped), every phone-home icon, every Hub link to an old page, and voice "open" for 4 apps. URL, viewer src and errors recorded after each | **0 differences**. 26 screens, 1,590 controls. 0 JS errors on load and in the sweeps, in both trees (cmd 2) |
| Real HTTP server and real service worker, true offline (the server drops every connection), RELEASED empty: Hub + 11 old pages, original vs patched | identical: same title, same control count, same errors (Hub has 1 offline error in **both** trees), page visible (`ci/routing-verify-offline-mxxdaktu`) |
| CACHE_NAME / ?v= | `fit-hub-v125` → `v126`. Both new scripts are `?v=20261221a` in all 12 pages and are precached in sw.js |
| Released (real server + SW): apps/budget.html, gym/, gym/index.html, calendar, clock | door, door, door, `app/#/calendar`, `app/#/clock` |
| Voice "open budget" / "open to-do" (unreleased) | door / old page in the viewer |
| Hub reload with a saved `#app=apps/budget.html` | door |
| Old page loaded straight into the Hub viewer iframe (`iframe.src = gym/index.html`) | the whole tab moves to app/training/ |
| No loop | 2 top navigations in 6 s (old page, then door) |
| No old script, no old writes | Firebase SDK marker never set on a forwarded page (routing-check, the real server, and offline). localStorage keys after old page → door are a subset of door-direct keys (only `hub-active-profile`, `hub.auth`) |
| Rollback online (SW controlling) | after RELEASED is emptied, apps/budget.html and the Hub opener show the old Budget again on the next load |
| Rollback, no SW, `Cache-Control: max-age=600` (like GitHub Pages) | old page again on the next load (observed. I did not reproduce GitHub's CDN exactly) |
| Offline, released, door opened once online | door opens from its cache. Old scripts did not run |
| Offline, released, door **never** opened online | browser error page (no old code runs, nothing written). `?old=1` still opens the old page offline |
| Open redirect: `target()` with 21 hostile inputs (`//evil`, other origins, `javascript:`, `data:`, `%2F`, `..`, backslash, `__proto__`, `constructor`, …) | null for all foreign or odd input. Output is only ever a DOOR-table URL on the same origin. `?old=1` matches only as a whole param (`old=10` and `xold=1` still forward: fine) |

## Findings

**M1. The committed unit test is red on main until the patch lands.** On the working tree (no patch), `app/old-routing.test.js`
test 5 fails ("every old app page loads app/config.js…"), so the `node` preset fails for everyone. Either land the patch, or mark
that test as pending until the patch lands.

**M2. The old Hub still writes OLD data for a released app, beyond the widgets.** RELEASE.md (step 5) already warns that widgets
keep changing old data. These also do, and RELEASE.md does not mention them:
- voice "add task …" (`voiceAddTask`, writes `todo-profiles/…/tasks`)
- voice "complete chore …" (`voiceCompleteChore`)
- the title bar's Add task / Quick add (`data-open-quick-add`)

Once To-Do or Chores is released, anything added this way goes to data the new app no longer reads, so the owners will think it
was lost. Ask the CEO to choose before the first release: either route these to the door (or block them, with a short message)
for released apps, or list them in RELEASE.md as known gaps.

**L1. `routing-check.js --patch` no longer works.** It copies only index.html and sw.js. The patch also edits apps/*.html and
gym/index.html, which sit in symlinked folders, and GNU patch refuses to write through a symlink ("File to patch:", hunk
ignored), so the check stops with exit 2. The working tree is safe, because patch refuses to write. To get the 101/101 above I
ran `git apply` in the CI checkout instead. Fix: copy apps/ and gym/ as well when `--patch` is given.

**L2. A Ctrl, Cmd or Shift click on a released app's link opens the door in the same tab.** The routing's capture listener has
no `e.button` or modifier check, unlike the Hub's own interceptor (assets/app.js ~5545). I found this by reading the code. My
browser attempt (`#hub-clock` at 390, which is hidden on phones) proved nothing. Laptop only, and only for released apps.

**N1. Installed home-screen copies of old Diet and Gym.** apps/diet.webmanifest has `scope: "diet"` and gym's manifest has
`scope: "./"`. A forward to app/diet/ or app/training/ leaves that scope, so on a phone it may open with browser bars or in the
browser. Not tested (needs a real iPhone and Android). Check it in RELEASE.md step 5.

**N2. Offline before the first online open of a door: error page.** This is safe (no old code runs) but the app is unusable.
Every CACHE_NAME bump deletes the door caches again (RELEASE.md already says so). Consider making the root sw.js fall back to
the old page for a door it has not cached. That would need a CEO choice: it means old data while offline.

**N3. Releasing `today` routes only Calendar and Clock.** The old Hub's own Today screen (index.html) stays old. This matches
the PAGES table and RELEASE.md, but tell the CEO so "Today replaced" is not expected.

## Not tested

Real phones (iOS standalone PWA, Android), the real GitHub Pages CDN cache, real Firebase, and the `gym/` folder address on the
stub server (the test server has no index fallback; it was checked on my real server). Contrast and layout were not re-checked
because the patch changes no markup or CSS. 0 parity differences cover them.
