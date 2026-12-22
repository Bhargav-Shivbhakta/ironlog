# Release build (A-6)

`npm i` then `npm run build` (or `node tools/release/build.js`). esbuild bundles and minifies into `dist/`. Nothing in the source tree changes: development still needs no build step.

- One entry, `doors/boot.js`, with code splitting. Every `import()` (dev seed, app widgets, engines, sheets, app pages) is its own chunk, so a door downloads the shell and only the widgets it draws. Every door shares the shell chunks, so the second door opens from cache.
- CSS: `design/kit/index.css` and each `features/**/*.css` are minified and hashed separately. Door pages carry the kit and Today CSS; `lazy.js` links an app's CSS when its widget first draws, through `window.__assets` (written into every page).
- Pages: `dist/app/**/index.html` point at the hashed files and `modulepreload` the shell chunks (Today's own code only on the Today door).
- `dist/app/sw.js`: the service worker with `PRECACHE` = the exact shell list and a `VERSION` that follows the files. Everything else is cached the first time it is used.
- `dist/manifest.json`: source path to built path, raw and gzip sizes.
- Test: `node --test tools/release/build.test.js` (builds to a temp folder and checks pages, shell size, the Service Worker list, hashes).
- Measure: `node tools/perf/profile.js --vp phone --query seed=0 --root dist` (and without `--root` for the dev tree). `--query seed=0` skips the dev sample data, as a shipped door does.
- `--lenient` turns a missing import into an empty module with a warning. For measuring while another builder is mid-edit only; never for release.
- Known: `features/calendar/calendar.css`, `schedule.css` and `notes.css` contain stray `<style>` tags (esbuild warns). Their owners should remove them.

## Releasing apps one by one (docs/RELEASE.md)

| File | What |
|---|---|
| `owner-setup.js` (+ `owner-setup-core.js`) | once: users docs, household, shares, partner edit, owner grant, people without a login. Admin SDK with your own Google login (ADC). Dry run unless `--apply` |
| `migrate-app.js` (+ `migrate-core.js`, `apps.js`) | per app: copy old -> new as the signed-in owners (web SDK, the rules check every write); dry run, `--run`, `--verify` |
| `legacy-paths.js` | every old Home Hub path (the rules replay and its static check) |
| `secrets-check.js` | which function secrets are missing (names only) |
| `routing-check.js` | browser check, 390 and 1440: every way the old Hub opens a released app lands in its new door, every unreleased one in its old page (`app/old-routing.js`) |
| `e2e-emulator.js` | the runbook end to end on the Auth + Firestore emulators |
| `rollback/` | the rule that was live before, for an emergency rules rollback |
| `rules-diff.js` | compares the live rules text (copied from the console) with `rollback/` before the first rules deploy |
| `migrate-admin.js` | `migrate-app.js --admin`: the same copy with the Admin SDK (no passwords), every write checked against the limits the rules put on an owner |
| `release-ops.js` | the release workflow's logic (`.github/workflows/release.yml`, docs/RELEASE-BROWSER.md): inputs, owners secret, index-deletion guard, RELEASED, cache versions, the held routing patch (`pack` for the lead; applied from memory in the runner), privacy check |
| `live-rules.js`, `sa-preflight.js`, `live-probe.js` | the published rules vs rollback / this file; missing service-account permissions; the live site after a release or rollback |

`npm ci --prefix tools/release` installs the web SDK for `migrate-app.js`. Tests: `node --test tools/release/*.test.js test/migration/*.test.js` (the workflow: `release-ops.test.js`, the admin copy: `migrate-admin.test.js`; on the emulator both modes run in `e2e-emulator.js`).

## End-to-end runbook test (emulators, on GitHub)
```
node tools/ci/submit.js --name rel-e2e --minutes 20 --cmd "npm ci --prefix tools/release --no-audit --no-fund && (cd functions && npm ci --no-audit --no-fund) && cd test/rules && npm ci --no-audit --no-fund && cp ../../firestore.rules . && printf '{\"firestore\":{\"rules\":\"firestore.rules\"},\"emulators\":{\"firestore\":{\"host\":\"127.0.0.1\",\"port\":8080},\"auth\":{\"host\":\"127.0.0.1\",\"port\":9099},\"ui\":{\"enabled\":false}}}' > firebase.e2e.json && npx firebase emulators:exec --config firebase.e2e.json --only auth,firestore --project demo-hub-e2e \"node ../../tools/release/e2e-emulator.js\""
```

## Launch platform (launch builder B, 2026-12-22; docs/RELEASE.md G–L)

- `hosting-config.js`: writes/checks `firebase.json` hosting (production + staging targets, headers, cache), makes the deploy config with each
  page's full CSP (`deploy --target`), and points a build at another project (`retarget`). Used by `.github/workflows/deploy.yml`.
- `help-pages.js`: writes the help centre `app/help/*.html` (the build copies `app/help/help.css`); `--check` in CI.
- `restore-drill.js`: restores a daily backup into a scratch database and compares counts (dry run by default).
- Tests: `node --test tools/release/launch-ops.test.js`.
