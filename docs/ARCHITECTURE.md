# Architecture

## In one paragraph

Home Hub is a static, installable web app (PWA) with no build step and no server of its own.
GitHub Pages serves the files from this repo. Firebase provides sign-in (email and password) and
the Firestore database. The Hub page (`index.html`) is a shell: a sidebar and Today board on the
laptop, an iPhone-style home screen on the phone. Each app (Training, Diet, To-Do…) is its own
full HTML page that the Hub opens in a frame. Each app can also run on its own and talks to
Firestore directly. Shared logic lives in `assets/*-core.js`, so an app and its Hub widget
calculate the same way. A service worker (`sw.js`) caches everything for offline use and makes
devices pick up new versions.

## Layers

| Layer | Files | Job |
|---|---|---|
| Delivery | GitHub Pages, `sw.js`, `manifest.json`, icons | Serve the files, cache for offline, install as an app |
| Hub shell | `index.html`, `assets/app.js`, `assets/app.css` | Sign-in, profiles, themes, navigation, widget board, settings, opening apps |
| Phone home screen | `assets/phone-home.js/.css` | Pages, folders, widgets, dock and app library, ≤ 700px only |
| Laptop look | `assets/laptop-look.js/.css` | Dark-glass Mac-style look, ≥ 701px (per-device switch: new / classic) |
| Apps | `gym/index.html`, `apps/*.html` | One full page per app |
| Redesign layers | `gym/gym-v2.*`, `apps/<app>-v2.*` | New look and extra features on top of the untouched original |
| Shared cores | `assets/diet-core.js`, `todo-core.js`, `calendar-core.js`, `skin-core.js`, `notes-core.js` | Logic shared by an app and its widgets |
| Widgets | `assets/*-widget.js`, widget code in `app.js` and `phone-home.js` | Cards on the Today board and the phone home screen |
| Plans | `assets/bhargav-plan.js`, `assets/skin-plan.js` | Built-in training, diet and skin programmes |
| Data | `assets/firebase-config.js`, `assets/fscache.js` | Firebase setup, local read cache |
| Extras | `assets/banners.*`, `motion.*`, `voice.js`, `ticklog.js`, `theme.js`, `waterpantry.js`, `schedcats.js` | Today banners, animation, voice input, the cross-app tick log, theme for apps, water and pantry helpers, schedule categories |

## Repo layout

```
index.html            Hub shell
sw.js                 service worker (CACHE_NAME = fit-hub-vNNN)
manifest.json         PWA manifest
migrate.html          one-off tool to copy data between Firebase accounts (not in use)
budget.html           OLD copy of Budget, not linked by the Hub (apps/budget.html is the live one)
HUB_SETUP.md          setup: Firebase rules, hosting, adding an app
CLAUDE.md             entry point for AI assistants
gym/                  Training app (index.html + gym-v2.css/js)
apps/                 every other app + their -v2 layers
assets/               Hub code, shared cores, widgets, plans, banners
tile-icons/           app tile images
docs/                 this handbook
tools/test/           offline test harness (Playwright + Firebase stub)
```

## The v2 layer pattern (how every redesign is done)

Originals are large single-file apps (100–370 KB) with years of features. Redesigns never rewrite them:

1. The original `<app>.html` stays as it is. Its IDs, handlers and data code are not changed,
   except for small, targeted edits when a new feature truly needs one (for example Diet's big-pot recipes).
2. `<app>-v2.css` restyles it, and `<app>-v2.js` adds new controls and features. New buttons call
   the original functions or `.click()` the original buttons, so behaviour stays identical.
3. On the laptop, v2 JS may move original DOM nodes into a new layout, and puts them back when
   the window shrinks to phone size.
4. Both are linked at the end of the app with a `?v=N` query, bumped on every change.

Done with this pattern so far: Training, To-Do, Clock, Diet.

## Phone and laptop

- Breakpoint: phone ≤ 700px, laptop ≥ 701px, used in every v2 layer and the Hub.
- The Hub decides phone vs laptop by width. On the phone, Today becomes the home screen.
- Apps inside the Hub frame use the same breakpoints, based on the frame's width.

## Profiles

Two people: `Bhargav` and `Anusha`. One Firebase login holds both. The active profile is stored per device
(`localStorage` key `hub-active-profile`), and each app also asks "who's training / whose list?".
Data is mostly per person, with a few shared stores (shared budget, shared to-dos, Cook together reads both).

## Theming

- **Per-app colour:** each app has a colour (`--th: R,G,B` in `assets/app.css`, set through
  `data-app-theme` on `<html>`). The Hub's sidebar, bars and glow take on the colour of the open app.
  Current colours: Training lime `#C6F24E`, Clock blue `56,208,240`, Diet tomato `240,87,58`,
  To-Do coral `217,120,110`, Schedule `139,123,255`, Chores `178,107,255`, Grocery `245,184,61`,
  Budget `52,201,143`, Skin `255,122,182`, Pledge `232,91,214`, Calendar `255,138,76`, Checklist `124,138,165`.
- **Hub theme:** each person picks a mode (light, dark, midnight, sepia, glass or one of ~50 generated
  palettes), an accent colour and a wallpaper. These are stored per profile.
- **Laptop look rule:** the laptop look is always dark glass. A light palette's dark text would vanish on it,
  so on the laptop a light palette switches to its own "Night" version (same hue, light text).
  The phone keeps the light palette.

## Offline and updates

- `sw.js` pre-caches the Hub, every app and shared asset. A missing file only loses itself (`allSettled`).
- Pages and scripts are **network-first**: online you always get today's file, and the cache is only a fallback.
- Every release bumps `CACHE_NAME` (`fit-hub-v117` at the time of writing) and the `?v=` of changed files,
  so old caches are deleted.

## Known weak spots

- `assets/app.js` (~460 KB) and the app pages are very large single files, so every change needs careful testing.
- Each app loads its own copy of the Firebase SDK inside the Hub frame.
- Some files referenced by the apps are not in the repo yet (see STATUS.md).
