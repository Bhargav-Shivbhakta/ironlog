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
