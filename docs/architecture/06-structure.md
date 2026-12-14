# 6. Folders, modules, doors, router, widgets and screen sizes

## 6.1 Folder layout

```
/                      repo root = the site root in development
├─ index.html          Today / laptop Hub door
├─ app.webmanifest     Today manifest (scope "/")
├─ sw.js               the one service worker
├─ <door>/             training/ diet/ todo/ schedule/ grocery/ budget/ skin/ chores/ pledge/
│   ├─ index.html      the door page (≤ 60 lines: head, shell mount, one module script)
│   ├─ app.webmanifest name, icon, colour, scope "/<door>/"
│   └─ icons/
├─ doors/              door.js (shared boot), doors.config.js (name, accent, theme, landing per door)
├─ core/               Foundation and Presentation engines (bus, identity, settings, …, ui, widgets, media)
│   └─ vendor/         outside code with the version in the file name (Firebase SDK build)
├─ data/               store/ (the only Firestore code), sync/, sharing.js, one <kind>.js per kind
├─ engines/            layers 2–4, one folder per engine; manifest.js
├─ features/           <app>/ screens, widget, landing; onboarding/, account/, settings/
├─ design/             tokens (light, dark), components, layouts for the four sizes, icon sprite
├─ locales/            <lang>/<namespace>.json
├─ config/             flags.json, env.<name>.js (public Firebase config per environment)
├─ functions/          Cloud Functions source (page 8)
├─ firestore.rules, firestore.indexes.json, storage.rules, firebase.json
├─ tools/              check/, test/, data/, perf/, release/, load/
└─ docs/
```

Why door folders sit at the root: a manifest's scope must cover its start page, and each phone app needs a scope
that covers **only itself** (A-7). `/diet/` does that. Shared code is fetched from `/core/`, `/data/` and so on;
scope limits navigation, not script loading.

## 6.2 File naming

| Thing | Rule | Example |
|---|---|---|
| Folders and files | lower-case, hyphens | `engines/nutrition/logic/pot-share.js` |
| Screen | `features/<app>/screens/<name>.js` + `.css` | `features/diet/screens/diary.js` |
| Screen part (when a screen passes ~300 lines) | `<screen>.<part>.js` | `diary.totals.js` |
| Widget | `features/<app>/widget/<size>.js` + `widget.js` (shared) | `features/diet/widget/m.js` |
| Landing | `features/<app>/landing.js` | |
| Data module | `data/<kind>.js`, the kind name from DATA-MODEL | `data/diary.js` |
| Engine public face | `api.js`, `events.js` | |
| Provider | `engines/<e>/providers/<slot>.js` | `engines/chores/providers/agenda-source.js` |
| Test | next to the file, `<name>.test.js` | `pot-share.test.js` |
| Size-specific layout | `<name>.compact.css`, `.medium.css`, `.expanded.css` | loaded by width |

Every code file ≤ 400 lines (A-2). Split by job, never "part 2".

## 6.3 Modules and loading on demand

| Topic | Decision |
|---|---|
| Module system | Native ES modules. Static `import` inside an engine; **`import()` at every boundary**: screen, widget, engine, provider, locale namespace, size layout. |
| Paths | Bare names resolved by one **import map** (`core/`, `data/`, `engines/`, `features/`, `design/`). In development the map points at the plain files. In a release it points at content-hashed files (page 12). |
| First paint | The door page inlines critical CSS (tokens + shell, ≤ 8 KB) and a tiny script that paints the last known landing from the device cache. Then it loads `doors/door.js`. |
| Boot order | 1 shell paint from cache → 2 `core` (bus, flags, locale, identity session) → 3 Firebase SDK and `data/store` → 4 landing screen module → 5 idle: service worker, next likely screens. |
| Preload | The release step writes a `modulepreload` list per door for steps 2–4, so the browser fetches them in parallel instead of discovering them one import at a time. |
| Prefetch | On idle and on pointer-down of a navigation item, `import()` the target screen. |
| CSS | One file per component and per screen, loaded with the module that needs it (constructable stylesheets or `<link>`), tokens first. |
| Firebase SDK | Modular SDK, built once into `core/vendor/firebase-<version>.js` with only what we use (app, auth, firestore, app-check; messaging and storage as separate lazy files). One copy per page (S-5). |
| Charts | Small SVG chart components in `design/`. No chart library on any landing page. |
| Icons | One SVG sprite of the icons we use (PERFORMANCE rec. 5). |

Size budgets (raw, own code, checked by `s1-size.js` per door):

| Load | Budget | Contents |
|---|--:|---|
| Shell (every door) | ≤ 45 KB | door page, critical CSS, `door.js`, bus, flags, locale core, identity session, router, UI basics |
| Data core | ≤ 25 KB | `data/store`, sync, sharing (without the SDK) |
| App landing | ≤ 80 KB total with the two rows above (S-2) | the landing screen and its engine's landing path |
| Today first screen | ≤ 150 KB total (S-1) | shell, data core, widget frame, the widgets visible on the first screen |
| Any other screen | ≤ 40 KB each | loaded on open |
| Vendor (Firebase) | reported separately; target ≤ 110 KB gzip | cached immutably |

## 6.4 The doors

| Door | URL and scope | Theme | Notes |
|---|---|---|---|
| Today (phone) and Hub (laptop) | `/` | light | Scope is the whole site, so it can open any app inside itself. This is also the single-icon way to use everything. |
| Training | `/training/` | **dark** | The only dark door (U-4). |
| Diet | `/diet/` | light | |
| To-Do | `/todo/` | light | |
| Schedule | `/schedule/` | light | Calendar lives inside it on the phone. |
| Grocery | `/grocery/` | light | |
| Budget | `/budget/` | light | |
| Skin | `/skin/` | light | |
| Chores | `/chores/` | light | |
| Pledge | `/pledge/` | light | |

Laptop-only apps without a phone icon (Calendar, Clock) are routes of the Hub door: `/#/calendar`, `/#/clock`.

What a door is:

| Part | Content |
|---|---|
| `index.html` | The same ≤ 60-line page everywhere; only `data-door`, title, manifest link and theme differ. One strict CSP (SECURITY §4.1). No inline handlers. |
| `app.webmanifest` | `id`, `name`, `short_name`, `start_url` (`/<door>/`), `scope`, `display: standalone`, `theme_color` = the app's accent, icons (any + maskable), `shortcuts` for its top actions. |
| Boot | `doors/door.js` reads `doors.config.js` for that door: accent, theme, landing module, navigation items. |
| Sign-in | The shared sign-in screen from `core/identity`. No data code loads before a session exists (SECURITY §4.2). Each icon signs in once and stays signed in. |
| Landing | The app's own widget at size L, plus its main actions (L-9). |
| Leaving scope | A link to another app opens that app's door URL. On the phone that leaves the icon's scope, so the router shows it as "Open Diet" (the system switches app or opens the browser). Inside the Hub door every app opens in place. |

**Ten sign-ins is a real cost for new users.** The owner chose no hand-off code (OD-6, 2026-12-13): each icon signs in separately. Two measures:

| Measure | How | Status |
|---|---|---|
| One icon is enough | The Today door can open every app. Extra icons are optional, offered one at a time in onboarding. | In this plan |
| Quick sign-in per icon | The sign-in screen remembers the email, offers a passkey and the Apple/Google buttons, so a second icon takes one or two taps. No code is passed between icons. | In this plan (OD-6). Whether Today may open every app is OD-12 |

## 6.5 The router

| Rule | Detail |
|---|---|
| One table | `core/ui/routes.js`: `name → {door, loader, title, needs}`; `needs` lists flags or plan features. |
| Names, not URLs | `router.go('diet.diary', {date})`. `?open=`, hash values and "return to" values are looked up in the table; unknown names go to the landing (K-7). |
| URL shape | `/<door>/#/<screen>/<params>`. Hash routing needs no server rewrites and works offline from one cached page per door. |
| Guards | Signed out → sign-in. Missing plan feature → the upgrade sheet. Flag off → landing. |
| Back | `router.back()` closes the top sheet first, then goes one screen back, then to the landing. The system back gesture does the same. |
| State | Scroll position and open tab per screen are kept in memory; the last screen per door is kept per device. |
| Focus | On every route change, focus moves to the screen's heading and the title is announced (page 11). |
| Deep links | Reminders and shortcuts carry a route name and params only, never data. |

## 6.6 Screen sizes

Decided by the available width of the shell (L-1), with one layout module per size loaded on demand:

| Size | Width | Navigation | Layout | Details open as |
|---|---|---|---|---|
| Compact | < 600 | bottom bar: four main + More | one column | bottom sheets |
| Medium | 600–1023 | side rail | two columns | side sheets |
| Expanded | 1024–1439 | sidebar | card columns + right panel (the person can show or hide it; remembered per device) | panel or dialog |
| Large | ≥ 1440 | sidebar | as Expanded, content capped and centred | panel or dialog |

- The shell picks the size with a `ResizeObserver` and sets `data-size` on the root. Crossing a boundary swaps the
  layout module; the screen and its state stay (L-5: same features at every size).
- Components and widgets use **container queries**, so they adapt to their own box, not the window (L-4).
- A phone never downloads the Expanded layout and the laptop never downloads the Compact one.

## 6.7 The widget framework

| Topic | Decision |
|---|---|
| One widget per feature (L-9, W-2) | `features/<app>/widget/` exports `{meta, load(size)}`. It reads through the same engine API as the app, so numbers always match. |
| Sizes (L-8, W-1) | S = 2×2, M = 4×2, L = 4×4 grid cells. Each size is its own small file showing more as it grows; shared parts in `widget.js`. |
| Grid | 4 columns Compact, 8 Medium, 12 Expanded and Large. Row height from a token. |
| Layouts (W-3) | Saved per size class in `layouts/{compact, medium, expanded, large}`: `widgets: [{id, type, size, col, row, settings}]`. Default until W-OPEN-1 is decided: each size keeps its own layout. |
| Where widgets appear | Today board, the laptop board, and each app's landing (the app's widget at L with its actions). |
| Loading | Only widgets inside or near the viewport load their code and attach listeners (`IntersectionObserver`). Off-screen widgets show their last cached picture. |
| Frame | `core/widgets` gives the card, header (opens the app, INT-064), loading, empty and error states, the Me/partner badge, and edit mode. A widget draws only its body. |
| Data | A widget asks its engine for a **view** (`nutrition.totals(today)`), and re-renders on that engine's events. It never queries Firestore. |
| Settings | Per widget instance, stored in the layout record; schema declared in `meta`. |
| Old sizes | The old phone "xs" widgets become S. FEATURES WID rows are checked size by size in the Today build (P-1). |
| Catalogue | `core/widgets/catalog.js` lists the 21 widgets with their loader; flags and plan can hide some. |

## 6.8 The service worker

| Topic | Decision |
|---|---|
| One file | `/sw.js` at the root. On the iPhone each icon has its own copy of the cache, so each caches only what it uses. |
| Precache | The shell and that door's landing only (target ≤ 300 KB gzip). **Filled at run time, in two steps**, because one root `sw.js` can't know at install time which door installed it: (1) the install step caches only the door-neutral shell; (2) on its first load the door page tells the worker its door and version, and the worker then fetches that door's list (`precache.<door>.json`, written by the release step) in the background. Until step 2 finishes, files come from the network and are cached as they are used. |
| Shared storage | On Android and desktop all doors share one origin, one worker and one cache: each door adds its list on first use and shared files are stored once. On the iPhone each icon has its own storage, so the same two steps run per icon. |
| Run-time cache | Hashed files: cache-first, kept for good. Door pages, manifest, import map, `flags.json`: network-first with a short time-out, then cache. Firebase and function calls: never cached. Images: capped cache. |
| Updates | A new version is fetched in the background; the shell shows "Update ready" and applies it on the next navigation. `minVersion` in flags can force it. |
| Push | `push` and `notificationclick` handlers open the route named in the message (page 8). On Android and desktop there is **one** push subscription for the whole site, shared by every door; on the iPhone, one per icon (page 8, 8.3). |

## 6.9 Not verified

- Nested scopes (`/` for Today and `/diet/` for Diet) must be tested on a real iPhone and Android phone before the
  doors are built: the first two-icon test failed when two manifests claimed the same scope.
- The two-step precache (door tells the worker) must be proven offline on a fresh install: open a door once
  online, go offline, reopen.
- Import maps and `modulepreload` need Safari 16.4 or later; that is also the minimum for web push on the iPhone.
  Older browsers get a "please update" page.
- The size budgets are targets; `s1-size.js` must be extended to count per door through the import map.
