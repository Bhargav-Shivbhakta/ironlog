# Security review

Task **T-011**, Security lead, 2026-12-13. Scope: the live app as it is in the repo today (`fit-hub-v119`), plus
requirements for the rebuild (one app with many doors, separate logins, shared household, web push).
Rules: K-1..K-10 in [RULES.md](RULES.md). This file is public: it names files, functions and categories, never
secret values or personal data.

**How this was checked:** code reading of every page and shared script, pattern scans (HTML sinks, URL sinks,
message listeners, storage, outside scripts, secrets), and one live proof in the offline harness (`tools/test/`,
Firebase stubbed) for SEC-001. **Not checked:** the live Firebase console (rules, key restrictions, auth settings),
the Google Cloud console, the full git history (the local clone is shallow, 6 commits), and real devices.

## Summary

| Severity | Count | Findings |
|---|---|---|
| Critical | 1 | SEC-001 |
| High | 2 | SEC-002, SEC-003 |
| Medium | 10 | SEC-004 … SEC-013 |
| Low | 9 | SEC-014 … SEC-022 |

**Fix first:** SEC-001 (one-click script injection through the Hub's `#app=` link), SEC-002 (confirm the live
Firestore rules), SEC-003 (Training shows Diet's food and recipe names without escaping), SEC-010 + K-3 (lock down
sign-up and the browser key), SEC-008 (restrict the Gemini key).

What is already good: `hubOpenNext` only accepts this site's app pages; most apps validate `?profile=`; Diet escapes
Open Food Facts and Gemini output in its own screens; Training's and Chores' backup restores validate input and ask
first; the service worker ignores other origins; outside scripts are pinned to exact versions; no `eval` or
`new Function` anywhere; the only key in the current tree is the public Firebase web config.

---

## 1. Threat model

### What is worth protecting

| Asset | Where it lives | Why it matters |
|---|---|---|
| Health data: body weight, training logs, diet diary, targets, skin routine, supplements | Firestore `users/{uid}/…`, device `localStorage` (`fscache:*`, `nourish-state`), Firestore offline cache (IndexedDB) | Sensitive personal data; embarrassing or harmful if leaked |
| Money data: transactions, bills, categories | Firestore `budget-profiles/…`, `budget-shared/…` | Financial privacy |
| Schedule, calendar, to-dos, chores, birthdays | Firestore | Reveals routines, when the home is empty, contacts |
| The account itself | Firebase Auth (email + password), refresh token in IndexedDB on the site's origin | Whoever holds the token can read, change or delete everything, indefinitely |
| The Gemini API key | `localStorage` `nourish-gemini-key` and Firestore `apps/nourish-diet-v2/data/aiKey` | Quota theft; billing exposure if its project has billing |
| The codebase and deploy path | Public GitHub repo, GitHub Pages, push access (owner + Claude GitHub app) | Anyone who can push to `main` runs code in both people's sessions |
| Integrity of data | Whole-state documents (Diet, Grocery, Pledge, Checklists) | One bad write or import replaces everything |

### Who could attack, and how

| Attacker | Realistic routes |
|---|---|
| **Anyone on the internet** (the repo is public, the site is public) | Sends a crafted link to the site (SEC-001); reads the code for weak spots; uses the public Firebase key to create accounts or hammer quotas (SEC-010, SEC-021); probes Firestore if the live rules differ from the intended rule (SEC-002) |
| **Poisoned outside data** | Open Food Facts product names are community-edited; Gemini answers are grounded in web search, so a web page can steer them; both reach the page (SEC-003, SEC-020) |
| **Compromised third party** | gstatic / unpkg / cdnjs scripts load without integrity hashes (SEC-007); another site on the same `*.github.io` origin (SEC-009) |
| **Someone with the phone or laptop** | Signed-in session never expires; signing out leaves health data and the AI key on the device (SEC-011) |
| **The other household member, later** | Today both people share one login, so there is no boundary to cross. After the rebuild (separate logins, shared space) every unescaped field becomes a way for one account to run code in the other's session (SEC-004, SEC-005) |
| **A mistaken change** | A push to `main` without review, a stale page, a new file in `apps/` that the Hub auto-discovers (SEC-017, SEC-022) |

### Trust boundaries today

- Firestore rules are the **only** server-side control. Everything else (profile choice, "private" vs "shared",
  who did what) is decided in the browser.
- Both people sign in with **one shared account** (DATA-FLOW.md §1). "Bhargav" and "Anusha" are labels in the UI,
  not identities. Any script that runs in the origin can read and write both people's data.
- Every page runs on the same origin, so a script bug in any page (including old, unlinked pages) exposes all of it.

---

## 2. Findings

Format: **ID · severity · rule** — evidence, impact, fix.

### SEC-001 · Critical · K-5, K-7 — `#app=` link runs script in the Hub and frames outside sites

- **Status (verifier, 2026-12-13): fixed in `assets/app.js`** by commit `dbc98cc` (`hubSafeAppUrl`, cache
  `fit-hub-v120`); regression check `tools/test/sec-001-app-hash.js` passes 6 of 6. Still open: the old copy
  `apps/app.js` keeps the unfixed code (SEC-017). The evidence below describes the code before the fix.
- **Evidence:** `assets/app.js` `restoreAppFromHash()` (around line 5466) reads `location.hash` `#app=<url>`, parses
  it with `new URL(…)` and passes it straight to `openAppFrame()` (around line 5389), which sets
  `#app-frame-iframe.src` and `#app-frame-open.href` to it. There is no origin or path check. It runs on every sign-in
  (`loadDashboard`, around line 470) and on every `hashchange` (around line 5313). The old unused copy
  `apps/app.js` (around line 2332) has the same code.
- **Proof (harness):** opening `index.html#app=<javascript: URL>` while signed in ran the script with the Hub's
  origin, both on load and on hash change. Because the frame was just reset to `about:blank` (same origin), a
  `javascript:` URL executes as the Hub.
- **Impact:** one click on a link (chat, email, QR code) while signed in gives an attacker full read/write of all
  data for both people, the Firebase refresh token (lasting access until the password is changed) and the Gemini key.
  An `https://` URL instead shows an outside page inside the Hub's own frame and title bar, which is an easy
  "you've been signed out, enter your password" trap. A meta CSP with `'unsafe-inline'` would **not** stop this.
- **Fix (quick win, restores intended behaviour):** in `openAppFrame` (so every caller is covered) and in
  `restoreAppFromHash`, accept only same-origin URLs whose path matches the same allowlist `hubOpenNext` uses
  (`apps/[a-z-]+.html` or `gym/index.html` under the site's base path); drop anything else and show Today. Delete
  `apps/app.js`. Add a regression test in `tools/test/` that loads `#app=javascript:…` and `#app=https://example.com`
  and asserts nothing runs and nothing is framed (C-4).

### SEC-002 · High · K-1 — The live Firestore rules are unverified and untested

- **Evidence:** the intended rule is in `HUB_SETUP.md`; nothing in the repo proves the console matches it, and there
  are no rule tests. A project created in "test mode" starts with an allow-all rule that has an expiry date; an
  extra `match` block added in the console for a quick fix would silently widen access. Storage and Realtime
  Database rules (the config names a Storage bucket) are also unverified, although the app uses neither.
- **Impact:** if the live rules differ, every person's health, money and schedule data may be readable or writable by
  anyone who has the public config, which is in the repo.
- **Owner checks (Firebase console):**
  1. Firestore Database → Rules: the text is exactly the rule below, nothing else; no `request.time <` rule; no
     other `match` blocks. Note the date of the last publish.
  2. Firestore → Rules → Rules Playground: unauthenticated `get` on `users/<any>/apps/hub/data/theme` is denied; signed
     in as one uid, `get` on another uid's path is denied.
  3. Storage → Rules (if Storage was ever enabled): `allow read, write: if false;`.
  4. Realtime Database (if a database exists): rules `{".read": false, ".write": false}`, or delete it.
- **Rule for today (store as `firestore.rules` in the repo so changes are reviewed, K-1):**

  ```
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /users/{userId}/{document=**} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
      // Anything not matched above is denied by default. Do not add a catch-all.
    }
  }
  ```

  Optional hardening until sign-up is closed (SEC-010): also require `userId` to be one of the known uids
  (keep the list in the console, not in the repo).
- **Emulator tests to write (`tools/test/rules/`, `@firebase/rules-unit-testing` + Firestore emulator, run by
  `tools/check/`):**

  ```js
  // firestore.rules.test.js  (node --test)
  const {initializeTestEnvironment, assertSucceeds, assertFails} = require('@firebase/rules-unit-testing');
  const fs = require('fs');
  let env;
  before(async () => { env = await initializeTestEnvironment({projectId: 'demo-hub',
    firestore: {rules: fs.readFileSync('firestore.rules', 'utf8')}}); });
  after(() => env.cleanup());
  const as = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

  test('signed out: no read, no write', async () => {
    await assertFails(as(null).doc('users/A/apps/hub/data/theme').get());
    await assertFails(as(null).doc('users/A/apps/hub/data/theme').set({x: 1}));
  });
  test('owner: read and write at any depth', async () => {
    await assertSucceeds(as('A').doc('users/A/profiles/p/workoutLogs/2026-12-13').set({x: 1}));
    await assertSucceeds(as('A').doc('users/A/apps/nourish-diet-v2/data/state').get());
  });
  test('other user: denied', async () => {
    await assertFails(as('B').doc('users/A/apps/nourish-diet-v2/data/aiKey').get());
    await assertFails(as('B').doc('users/A/budget-shared/transactions').set({x: 1}));
  });
  test('cannot list all users or use other top-level paths', async () => {
    await assertFails(as('A').collection('users').get());
    await assertFails(as('A').doc('apps/hub').set({x: 1}));
  });
  ```

  Household and push-subscription tests are listed in §4.

### SEC-003 · High · K-5 — Training renders Diet's names and recipe text without escaping

- **Evidence:** `gym/index.html` `renderDiet()` (around lines 3969–4040) builds the Diet tab with `innerHTML` from
  live Diet state: `m.icon`, `m.name` (meal), `i.name` (recipe), ingredient strings built from `f.name` (food),
  `i.instructions` (recipe method) and `m.rule`, all unescaped. Food names can come from **Open Food Facts**
  (`apps/diet.html` `usePackaged` copies `product_name` and `brands` into the food name) and from **Gemini**
  (`geminiCard` → saved food). Diet itself escapes these, so the problem only shows up in Training.
- **Impact:** a product name in Open Food Facts (anyone can edit it) or a Gemini answer steered by a web page can carry
  markup that runs as the site as soon as Training's Diet tab opens. Same result as SEC-001: full data access,
  token and AI-key theft. Also reachable through a Diet backup file (SEC-012).
- **Fix (quick win):** wrap every interpolated value in `renderDiet` with the existing `escHtml()`; treat
  `instructions` as text (escape, then turn newlines into `<br>`). Regression test: seed a food named with markup and
  assert no element is created.

### SEC-004 · Medium · K-5 — Other unescaped user text in HTML

Self-inflicted today (one shared login), but each becomes a way for one person to run code in the other's session
once logins are separate and data is shared (U-8).

| File | Function / line (approx.) | Field |
|---|---|---|
| `gym/index.html` | preview list, line 2476 | custom exercise `ex.name`, `ex.cue` |
| `gym/index.html` | lift card, line 2807 | custom exercise `ex.name` (typed in the "new exercise" form, line 3380) |
| `gym/index.html` | cardio history row, line 3295 | cardio `e.notes` (typed in `cardio-notes`), `e.avgPace` |
| `gym/gym-v2.js` | suggestions, line 335 | exercise `e.name`, `e.summary`, `e.tip` |
| `assets/phone-home.js` | `fillEl`, line 751 | phone folder name `it.name` (typed in the folder title field, line 847) |
| `apps/schedule.html` | event row, line 2005 | `ev.link` inside `href="…"` with no escaping |
| `apps/grocery.html` | product row, line 319 | `p.id` inside an inline `onclick` string |

The rest of the sampled sinks that carry user text (To-Do, Budget, Schedule, Calendar, Chores, Grocery, Skin, Pledge,
Checklists, Clock, Hub widgets, Diet) use their local `esc` / `escapeHtml` helper. That was a pattern search plus
reading, not proof for all 795 `innerHTML` uses (+7 `insertAdjacentHTML`, +7 `outerHTML`, 1 `document.write`).

**Fix:** escape the fields above now. In the rebuild, one `core` helper (`html\`…\`` tagged template that escapes by
default, plus `text()` and `attr()`), and a `tools/check/` script that fails on `innerHTML` outside it (K-5, C-1).

### SEC-005 · Medium · K-5 — Link fields accept `javascript:` URLs

- **Evidence:** values are HTML-escaped but the scheme is not checked: `apps/calendar.html` (`e.link`,
  `e.meetingLink`, lines 1401, 2053–2107), `apps/todo.html` (`t.link`, line 2197), `apps/grocery.html` (`p.link`,
  line 319), `apps/schedule.html` (`blockLink.url` line 2127, `ev.link` line 2005), `apps/skin.html` (`it.url`,
  line 1589), `apps/diet.html` (Gemini source `s.uri`, line ~1632). `apps/pledge.html` and
  `assets/pledge-widget.js` already have a `safeUrl()` that allows only `http(s)`.
- **Impact:** a saved or imported link like `javascript:…` runs as the site when tapped.
- **Fix:** reuse Pledge's `safeUrl` (allow `https:`, `http:`, `mailto:`, `tel:` and same-origin relative paths) at
  save time and at render time.

### SEC-006 · Medium · K-6 — No Content Security Policy, and the code can't take a strict one yet

- **Evidence:** no page has a CSP. There are 31 inline `<script>` blocks and 159 inline event-handler attributes
  (`onclick="…"` etc.), plus inline styles everywhere.
- **Impact:** nothing limits where an injected script can send data or what it can load.
- **Fix now (quick win, test every page in the harness first):** add a meta CSP that still needs `'unsafe-inline'`
  for scripts, so it does **not** stop XSS, but it does block plugins, `<base>` hijacks, form posts elsewhere, framing
  of outside pages and `fetch` to unknown hosts:

  ```html
  <meta http-equiv="Content-Security-Policy" content="
    default-src 'self';
    script-src 'self' 'unsafe-inline' https://www.gstatic.com https://unpkg.com https://cdnjs.cloudflare.com;
    style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
    font-src 'self' https://fonts.gstatic.com;
    img-src 'self' data: blob: https:;
    connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com
      https://securetoken.googleapis.com https://generativelanguage.googleapis.com
      https://world.openfoodfacts.org https://api.open-meteo.com https://geocoding-api.open-meteo.com
      https://api.github.com;
    media-src 'self' blob:; worker-src 'self'; frame-src 'self'; manifest-src 'self';
    object-src 'none'; base-uri 'self'; form-action 'self'">
  ```

  Limits of a meta CSP: `frame-ancestors`, `report-uri` and report-only mode don't work in a meta tag, so it can't
  stop other sites framing the app (SEC-009). Check `img-src` against wallpapers, pledge prize images and banners
  before narrowing it.
- **Target:** see §4 (no inline script, `script-src 'self'`, Trusted Types where the browser supports them).

### SEC-007 · Medium · K-6 — Outside scripts load without integrity hashes

- **Evidence:** Firebase compat 10.12.2 (app, auth, firestore) from `www.gstatic.com` on 14 pages; Lucide 0.468.0
  from `unpkg.com` on `index.html`, `apps/budget.html`, `apps/clock.html`, `budget.html`; Chart.js 4.4.1 from
  `cdnjs.cloudflare.com` on `apps/diet.html`, `gym/index.html`. Versions are exact (good), but there is no
  `integrity` or `crossorigin`.
- **Impact:** if any of those CDNs serves a changed file, it runs with full access to the account.
- **Fix (quick win):** add `integrity="sha384-…" crossorigin="anonymous"` to each tag. Make the hash from the
  exact file: `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`. Better (rebuild): copy these files
  into the repo (`core/vendor/`) and load them from `'self'`, which also removes three hosts from the CSP. Google
  Fonts CSS can't take SRI (it changes per browser); self-host the fonts too.

### SEC-008 · Medium · K-4 — Gemini key: exposed to any script, probably unrestricted, and personal data goes to Google

- **Evidence:** `apps/diet.html` `saveAiKey` / `loadAiKey` / `dropAiKey` (lines ~1479–1495) and `assets/voice.js`
  `voiceAiGetKey` (line ~242) keep the key in `localStorage` and in Firestore under the user's tree (allowed by
  K-4; never logged — good). It is sent from the browser in the `x-goog-api-key` header. `assets/voice.js`
  `voiceAiContext` sends open task titles, chores, today's schedule blocks, checklists and water totals with each
  voice request; Diet sends food and label photos.
- **Impact:** any script bug (SEC-001, SEC-003) or another site on the same origin (SEC-009) can read the key. An
  unrestricted key works from anywhere, and if its Google Cloud project has billing, someone else's use costs money.
  On the free tier, Google's terms allow it to use prompts to improve its products (privacy; for T-012 / G-2).
- **Fix (owner, console):** in Google AI Studio / Cloud console → Credentials → that key: **API restrictions:**
  Generative Language API only; **Application restrictions:** websites, the site's `https://…github.io/ironlog/*`
  address only; keep the key in its own project with no billing (or set a hard quota and a budget alert). Code (quick
  win): clear the key from `localStorage` on sign-out (SEC-011). Rebuild: call Gemini from a Cloud Function so the
  key never reaches the browser (§4).

### SEC-009 · Medium · K-7 — The site shares its origin with every other GitHub Pages site on the account

- **Evidence:** the app is served from `https://<owner>.github.io/ironlog/`. The browser's security boundary is the
  origin `https://<owner>.github.io`, not the `/ironlog/` folder. `localStorage`, IndexedDB (the Firebase sign-in
  token and Firestore cache) and cookies are shared with every other Pages site of the same account. A
  `<owner>.github.io` user-site repo could register a service worker at `/` that controls `/ironlog/`. GitHub Pages
  can't send response headers, so `frame-ancestors` / `X-Frame-Options` can't be set (any site can frame the app).
- **Impact:** any other repo's page on that account (a demo, an experiment, an AI-generated test page) runs with full
  access to Home Hub's session and the AI key.
- **Fix:** owner to confirm there are no other Pages sites on the account and to keep it that way (quick check: GitHub
  → each repo → Settings → Pages). Rebuild: move to its own origin (a custom domain, or Firebase Hosting, which also
  allows real headers: CSP, `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`).

### SEC-010 · Medium · K-8, K-3 — Anyone can create accounts; one shared login for two people

- **Evidence:** `apps/clock.html` has a "Create an account" toggle that calls `createUserWithEmailAndPassword`
  (line ~387); `migrate.html` can create accounts too. Even without UI, the public key lets anyone call the sign-up API
  directly unless sign-up is turned off in the console. Both people use one account (DATA-FLOW.md §1).
- **Impact:** strangers can create accounts and store data under their own uid (allowed by the rule), using quota.
  Harmless in cost on the free plan; **costs money once the project is on Blaze**. A shared password means no
  per-person audit trail and nothing stops one profile from changing the other's data.
- **Fix (owner, console):** Firebase → Authentication → Settings → **User actions: turn off "Enable create
  (sign-up)"** (create the two accounts by hand in the Users tab); turn on **email enumeration protection**; in
  **Authorized domains** keep only the site's domain and `<project>.firebaseapp.com`. Code (quick win): remove the
  sign-up toggle from Clock. The separate logins come with the rebuild (§4).
- **K-3 key restriction (owner, Google Cloud console → APIs & Services → Credentials → "Browser key (auto created by
  Firebase)"):** Application restrictions → **Websites** → `https://<owner>.github.io/ironlog/*` (add
  `http://localhost:*/*` only on a separate dev key); API restrictions → **Restrict key** → Identity Toolkit API,
  Token Service API, Cloud Firestore API (add Firebase Installations / FCM only when push needs them). The referrer
  check stops other websites using the key in a browser; it does not stop scripts that fake the header, which is why
  App Check matters (SEC-021).

### SEC-011 · Medium · K-8 — Signing out leaves health data and the AI key on the device

- **Evidence:** the Hub's sign-out (`assets/app.js`, `#signout` handler, line ~5606) removes only the profile key and
  calls `auth.signOut()`. Left behind: `fscache:*` (full training and daily-log history, `assets/fscache.js`),
  `nourish-state` (`apps/diet.html` line ~341), `nourish-gemini-key`, appearance and weather caches, and the Firestore
  offline cache in IndexedDB (every app calls `enablePersistence`). Sessions use `Persistence.LOCAL` and never time out.
- **Impact:** anyone using the device afterwards (or anything on the same origin, SEC-009) can read history and the AI
  key without signing in.
- **Fix (quick win):** a shared `signOutEverywhere()` that removes known keys (`fscache:*`, `nourish-*`,
  `hub-appearance:*`, `hub-weather-*`, AI key), then `firebase.firestore().terminate()` →
  `clearPersistence()`, then `auth.signOut()`. A lost device is handled by changing the password (which ends other
  sessions); write that down in HUB_SETUP.md.

### SEC-012 · Medium · K-9 — Backup imports: uneven validation, no undo for some

- **Evidence:**
  - `apps/diet.html` `importData` (line ~674): replaces the whole Diet state after checking only that `foods`,
    `recipes` and `profiles` exist. No confirm, no safety copy, no size check (a whole-state document must stay under
    1 MiB, or the save fails).
  - `apps/skin.html` `importBackup` (line ~1969): no confirm, no shape check; missing parts become empty and are saved
    over 10 stores.
  - `apps/todo.html` `importTodoBackupFile` (line ~2839): merges by id after a confirm, but items are not checked.
  - Good: `gym/index.html` `parseBackup` (allowed collections, `isSafeDocId`, profile check, confirm) and
    `apps/chores.html` `validateBackup` (confirm + safety copy).
- **Impact:** a wrong or tampered file wipes data, or carries markup into the unescaped sinks (SEC-003, SEC-004).
- **Fix (quick win):** for Diet and Skin, confirm with before/after counts, save a safety copy first, check types and
  sizes, keep only known keys. Rebuild: one import module in `core` with a schema per data type.

### SEC-013 · Medium · K-10 — Push to `main` deploys to both people immediately

- **Evidence:** GitHub Pages serves whatever is on `main`; the owner and the Claude GitHub app can push directly
  (DECISIONS.md). There is no branch protection or required check (Q-OPEN-1).
- **Impact:** one bad or hijacked push is live in both people's signed-in sessions within a minute.
- **Fix:** 2-factor sign-in on the GitHub account; limit the GitHub app to this repo only; when `tools/check/` exists,
  require it on `main` (branch protection with status checks), including the secret and unsafe-pattern scans (Q-1).

### SEC-014 · Low · K-5 — Message listeners don't check who sent the message

- **Evidence:** listeners without an `origin` / `source` check: `gym/index.html` line 2574 (`hub-flush`),
  `apps/grocery.html` line 219, `apps/diet.html` line 811 (`hub-flush`), `apps/diet-v2.js` line 33 (`hub-back`),
  `assets/phone-home.js` `appBack` line 798 (`hub-back-handled`), and the 9 pages in `assets/banners/custom/`
  (`ironlog-banner-context`). Senders use `'*'` as target: `assets/app.js` line 5444, `assets/phone-home.js` line 799,
  `apps/diet-v2.js` line 33. `index.html` itself has no listener (its logic is in `assets/app.js` and
  `assets/phone-home.js`).
- **Impact:** small today: a framing site can only trigger a save flush, close a sheet, or change banner text (the
  banners use `textContent`). Becomes real once messages carry data.
- **Fix:** `if (e.origin !== location.origin || e.source !== window.parent) return;` (or the iframe's
  `contentWindow` for the Hub side), and post with `location.origin` instead of `'*'`.

### SEC-015 · Low · K-7 — `?profile=` and `?open=` handling

- `hubOpenNext` (`assets/app.js` line 232) allows only `apps/[a-z-]+.html` or `gym/index.html` and builds the target
  itself: correct, same-site only. Keep this exact check in the new router.
- Every app accepts only `Bhargav` / `Anusha` from `?profile=` except **Chores** (`apps/chores.html` line ~1953),
  which takes any string as `whoAmI`, saves it in `localStorage` and records it as the person in shared history
  (it is escaped when shown). Fix: same two-name check as the other apps.
- Note: `?profile=` is a UI choice, not a security control; with one login, it can't protect one person's data from
  the other.

### SEC-016 · Low — Service worker caches everything it fetches

- **Evidence:** `sw.js` fetch handler stores every same-origin GET response without checking `response.ok` (404s and
  error pages are cached and served offline), keeps every `?v=` variant, and has no size limit. `ASSETS` lists files
  that don't exist (`apps/diet-habits.js`, `apps/schedule-v2.css` and others), so they quietly fail. `apps/app.js`
  registers `sw.js` relative to `apps/`, a file that doesn't exist.
- **Impact:** poisoning by another site isn't possible (other origins are ignored); the realistic risks are a bad
  response staying cached offline and the root-scope worker from another repo (SEC-009).
- **Fix:** cache only `response.ok && response.type === 'basic'`; strip or limit query variants; trim old entries.

### SEC-017 · Low — Old and spare pages are live

- **Evidence:** `apps/app.js` (old Hub copy, not loaded, has the SEC-001 bug), `budget.html` at the root (old Budget
  copy; signed-out redirect points to `../index.html`), `migrate.html` (signs in to any Firebase project typed into it
  and can create accounts; refers to the removed MIGRATION.md). The Firebase web config is repeated in four files
  (`assets/firebase-config.js`, `apps/app.js`, `budget.html`, `migrate.html`), which makes rotation error-prone. The
  Hub auto-discovers any `.html` in `apps/` through the GitHub API (`assets/app.js` line 285) and opens it with full
  access.
- **Fix:** remove `apps/app.js`, root `budget.html` and `migrate.html` (owner decides, P-1/F-3: check nothing links to
  them); switch auto-discovery to a fixed list in the rebuild.

### SEC-018 · Low · K-8 — No password reset, no password rules, no second factor

- **Evidence:** the Hub sign-in (`assets/app.js` `#auth-form`) has no "forgot password"; Firebase's error text is
  shown as is.
- **Fix:** add `sendPasswordResetEmail` with a neutral message ("if this email has an account, a link is on its way");
  set a password policy in Authentication → Settings if the plan offers it; consider TOTP second factor in the rebuild
  (needs the Identity Platform upgrade).

### SEC-019 · Low · P-9, G-4 — Personal data in the public code

Categories only (no values here). For the owner's decision with the privacy reviewer (T-012):

| Category | Files |
|---|---|
| Body-weight targets per phase, calorie and macro targets, training plan with dates | moved to Firestore (see Status below); the seed files stay only for Release 1 |
| Health notes, condition flags (e.g. the knee-comfort field, `showKnee`), supplement list | moved to Firestore (the Training profile values); the code keeps only neutral defaults (`showKnee:false`) |
| Skin treatment products and routine | `assets/skin-plan.js`, `apps/skin.html`, `apps/schedule.html` |
| Home city (weather fallback) | moved to Firestore; the code keeps a neutral place |
| Daily routine (the day's blocks) | moved to Firestore (`assets/day-blocks.js`, `apps/schedule.html` keep only logic) |
| Preferred stores and product links | `apps/grocery.html`, `assets/waterpantry.js`, `apps/diet.html` |
| First names, account owner's GitHub name, a local folder path with a user name | many files; `HUB_SETUP.md`, `docs/MEMORY.md`, `docs/STATUS.md` |

No email addresses or phone numbers were found in the current tree. Removing what is already public needs a history
rewrite, which conflicts with R-3; the realistic option is to move personal plans into Firestore in the rebuild.

**Status (2026-12-17):** the plan (`users/{uid}/apps/hub/data/plan`) and every other personal value in the table above
(`users/{uid}/apps/hub/data/personal`) now load from Firestore after sign-in; shapes only in [PLAN-DATA.md](PLAN-DATA.md).
Still in the code: the skin routine and its product names, the account owner's GitHub name in the repo address, workout and
meal-plan content. Still in git history: everything that was public before the move.

### SEC-020 · Low · K-2 — Secret scan: current tree clean, history not fully scanned

- **Current tree:** the only key-shaped string is the Firebase web API key (one value, in the four files named in
  SEC-017; public by design, protected by K-1 and K-3). No Gemini keys, private keys, tokens, passwords or emails
  (base64 images ignored).
- **History:** this clone is shallow (6 commits). The same scan over those commits found nothing new. **Not done:** the
  full history. Owner or scanner: run `gitleaks detect --log-opts="--all"` on a full clone. If a Gemini key ever
  appears in history, revoke it (removing it from history is not enough).

### SEC-021 · Low (Medium on Blaze) — No App Check, no spending guard

- **Evidence:** no App Check; quotas are the free plan's daily caps.
- **Impact:** once on Blaze, scripted abuse with the public key (sign-ups, reads, writes) turns into cost instead of
  hitting a cap.
- **Fix:** before moving to Blaze: App Check (reCAPTCHA Enterprise for web; enforce for Firestore and Auth after a
  week in monitor mode), a budget alert, and the rules hardening in §4.

### SEC-022 · Low — AI and Open Food Facts output is trusted for numbers

- **Evidence:** Diet escapes AI and Open Food Facts text in its own screens (good) and warns when macros don't add up
  (`nutritionWarnings`, good). Gemini's web search grounding means a web page can steer the answer.
- **Impact:** wrong nutrition numbers saved as facts; the text side is SEC-003.
- **Fix:** keep the "check before saving" step; label AI and Open Food Facts values as estimates (G-5); store the
  source with each food (already done for AI: `pendingFoodMeta`).

---

## 3. Fix list for now (before the rebuild)

Bug fixes that restore intended behaviour (P-2 allows them with before/after proof). Each needs a regression check
in `tools/test/` (C-4), a security re-review (K-10), and a `CACHE_NAME` + `?v=` bump (R-1).

| # | Fix | Finding | Who | Effort |
|---|---|---|---|---|
| 1 | Allowlist URLs in `openAppFrame` / `restoreAppFromHash`; delete `apps/app.js` | SEC-001, SEC-017 | Security engineer | S |
| 2 | Check the live Firestore, Storage and Realtime Database rules; save `firestore.rules` in the repo; add emulator tests | SEC-002 | Owner (console) + Security engineer | S |
| 3 | Escape `renderDiet` in Training | SEC-003 | Security engineer | S |
| 4 | Console: restrict the Firebase browser key (K-3); turn off sign-up; email enumeration protection; authorized domains | SEC-010 | Owner | S |
| 5 | Console: restrict the Gemini key (API + website), no billing or a hard quota | SEC-008 | Owner | S |
| 6 | Escape the SEC-004 fields; add `safeUrl` to every link field | SEC-004, SEC-005 | Security engineer | M |
| 7 | Add SRI hashes to the outside scripts | SEC-007 | Security engineer | S |
| 8 | Sign-out clears device data and the Firestore cache | SEC-011 | Security engineer | S |
| 9 | Diet and Skin imports: confirm, safety copy, type checks | SEC-012 | Security engineer | M |
| 10 | Remove the sign-up toggle in Clock; fix Chores `?profile=` check; origin checks on messages | SEC-010, SEC-015, SEC-014 | Security engineer | S |
| 11 | Meta CSP from SEC-006 on every page, tested in the harness on every screen | SEC-006 | Security engineer + verifier | M |
| 12 | GitHub: 2-factor, app limited to this repo; confirm no other Pages sites on the account | SEC-013, SEC-009 | Owner | S |
| 13 | Service worker: cache only good responses | SEC-016 | Security engineer | S |
| 14 | Full-history secret scan | SEC-020 | Security scanner | S |

## 4. Requirements for the new architecture

These are binding for T-007 (data model), T-008 (structure) and T-101 (core). The security lead reviews each (K-10).

### 4.1 Page and code

- **No inline script or handlers.** All JS in module files; events bound in code. Then the CSP can be strict:
  `script-src 'self'` (plus a hash for any small bootstrap), `object-src 'none'`, `base-uri 'none'`,
  `form-action 'self'`, a `connect-src` allowlist per §SEC-006, and `require-trusted-types-for 'script'` where the
  browser supports it. One CSP string in `core/`, the same on every door page.
- **Safe HTML helper in `core/`** (`core/html.js`): a tagged template that escapes every value by default, `attr()`
  for attributes, `url()` that applies `safeUrl`, and `raw()` only for constants in code. `innerHTML`,
  `insertAdjacentHTML`, `outerHTML` and `document.write` anywhere else fail `tools/check/` (K-5).
- **Outside code** vendored into `core/vendor/` with the version in the file name; if any stays on a CDN, it has SRI
  and the CDN is in the CSP (K-6). Fonts self-hosted.
- **Router:** one allowlist of door and screen names; `?open=`, `#…` and any "return to" value are looked up in it,
  never used as URLs (K-7).
- **Messages between frames:** avoid frames; if kept, check `origin` and `source`, typed messages only.
- **Hosting:** its own origin (custom domain or Firebase Hosting) with headers: CSP, `frame-ancestors 'none'`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera and microphone only for the
  pages that scan or listen), `X-Content-Type-Options: nosniff`.

### 4.2 Sign-in (one per door)

- Email + password through Firebase Auth only (K-8); sign-up closed in the console; accounts created by the owner.
- Each door page shows only the sign-in while signed out and loads no data code before `onAuthStateChanged` gives a
  user.
- Password reset with a neutral message; email enumeration protection on; optional TOTP second factor.
- `signOutEverywhere()` in `core` (SEC-011).
- App Check enforced on Firestore and Auth (and Functions).

### 4.3 Firestore rules for separate logins and a shared household

*Updated 2026-12-13 to match the agreed data model (DATA-MODEL.md §3.2–3.6, revision 6) and the owner's sharing
answers (DECISIONS 2026-12-13, "Household and sharing"). The earlier inline sketch is replaced by the draft rules file
**`tools/data/firestore.rules`** and its emulator tests **`tools/data/rules.emulator.js`**, so there is one copy to review.*

**K-1 change (copied into RULES.md K-1, 2026-12-13; membership wording and history updated in revision 4):**

> K-1 · Firestore rules allow a signed-in user: their own `users/{uid}/…`; the other member of their household only
> the kinds of data the owner shares with them, at the level the owner set (*Not shared* / *Can view* /
> *Can view and edit*), never the never-shareable kinds; and their household's shared records. Membership,
> invites and `householdId` are changed only by Cloud Functions (admin SDK), never by a client. Every partner
> write is logged in the owner's edit history. Every write is stamped with the writer and server time,
> `owner` never changes, and old-model paths are read-only. The rules have automated emulator tests, and any change
> to them is reviewed by the security lead.

What the rules enforce:

- **Membership** is `households/{hid}/members/{uid}`. Clients can't write it, the household doc, `people/{pid}`,
  `invites/*` or `users/{uid}.householdId`. In-app invite, join and leave are callable Cloud Functions (App Check,
  ID token, admin SDK) with one-time invite codes stored only as a hash, valid 24 h, single use, rate-limited
  (DATA-MODEL §3.2.1).
- **Personal space** `users/{uid}/{kind}/{id}`: the person has full access. The **partner** (a uid that is a member of
  the same household as the owner; both memberships are checked, using the admin-set `users/{uid}.householdId`)
  may read when `users/{uid}/shares/{kind}.level` is `view` or `edit`, and add, change or soft-delete when it is
  `edit`; only the owner hard-deletes. **Each partner write must come with an entry in the owner's append-only edit
  history** (`users/{uid}/changes`), created in the same request (new before, `createdAt == request.time`, checked
  with `exists()` / `getAfter()`), and a partner's entry is only accepted with its record write in the same request; each partner write is its own
  batch (record + entry, ≤ 11 rule calls, limit 20); kept 30 days,
  readable only by the owner.
  A missing share doc means **Not shared** (fail closed). The owner's default (everything at `edit`) is written as
  explicit share docs by the join function, and `data/sharing.js` creates any missing ones at sign-in.
- **Inbox** `users/{uid}/inbox`: a household partner may create a message (`from` = themselves); only the owner
  reads, marks or deletes it.
- **Share docs** are written only by their owner (`level` ∈ none / view / edit) and can't be deleted (stop sharing
  = `none`); the partner can read them so their app knows what is shared.
- **Never shareable**, whatever the setting: `private` (AI key), `pushSubscriptions`, `reminders`, `settings`
  (sign-in, device and app preferences only; plan data such as training plan and body stats are shareable kinds),
  `layouts`, `photos`, `automations`, `taskTemplates`, and the owner-only `changes` and `inbox`.
- **Household space** `households/{hid}/{kind}/{id}`: members read and write a fixed list of household kinds;
  `owner` is `null` or a household person.
- **Stamps on every write** (D-4): `createdBy` / `updatedBy` = the caller and `createdAt` / `updatedAt` = server time on
  create; on update `updatedBy` = the caller (the partner, when they edit), `updatedAt` = server time, and `createdBy`,
  `createdAt` and `owner` unchanged. `owner` is read with `data.get('owner', 'MISSING')`, so a missing field never
  errors or opens access. Exceptions without `owner`/stamps: `users/{uid}` and the admin-written household docs.
- **Size:** at most 60 fields per document.
- **Offline day records:** for fixed-id (one-per-day) kinds, and for the owner's own fixed-id `settings`, `layouts`
  and `automations` docs, an update may carry fresh creation stamps, so a second device's queued create isn't lost;
  random-id kinds keep `createdBy`/`createdAt` fixed.
- **Old-model data** (`users/{uid}/apps/…`, `profiles/…`, `*-profiles/…`, `todo-shared`, `budget-shared`) is
  read-only for its owner after the switch-over: the new file has no `{document=**}` write rule, and today's rule is
  **replaced**, not added to (Firestore grants access if any rule allows it). It is deleted after the 30-day fallback.
- Per-kind field rules (types, allowed values) are added per data module in T-102, each with tests.

**Emulator tests** (27, in `tools/data/rules.emulator.js`, in addition to SEC-002's; list in DATA-MODEL §3.5): share
levels none / view / edit; partner writes need a matching history entry; partner can't hard-delete; Cook together and
inbox messages; plan data shareable; never-shareable kinds closed; share docs and kinds added later; history
append-only; inbox owner-only; offline late create for day records only; user doc; no client access to invites or
membership; household read, owner, stamps and size; old-model paths read-only. **Not yet run** (the emulator download was blocked in the sandbox); the security
engineer runs them before the rules are accepted (T-108).

### 4.4 Push reminders

- **Subscriptions** are stored at `users/{uid}/pushSubscriptions/{subId}`, private to that person (covered by the
  private-space rule; never in the household space). One record per device and per door (each home-screen app on
  iPhone has its own). Fields: endpoint, keys, door, created/last-used time, user agent family. The endpoint is a
  bearer address: treat it like a secret, never show or log it. Delete on 404/410 from the push service and on sign-out.
- **Reminder content** stays short and generic on the lock screen ("Training at 6:30"), never weights, amounts or
  health details.
- **VAPID private key** lives only in Secret Manager, read by the function; the public key may be in code.

### 4.5 Cloud Functions

- Prefer a **scheduled** function (Cloud Scheduler) that reads due reminders and sends pushes; no public HTTP endpoint.
- If an HTTP or callable function is needed (for example a Gemini proxy so the AI key never reaches the browser):
  callable functions with App Check enforced, verify the Firebase ID token, check that the caller is allowed for the
  data it names, validate the input shape and size, rate-limit per uid, no `Access-Control-Allow-Origin: *`.
- Own service account with only the roles it needs (Firestore user, Secret Manager accessor), not the default editor
  account. `maxInstances` capped (for example 2) and short timeouts so a loop or abuse can't run up cost.
- Logs never contain push endpoints, keys, tokens or personal data.
- Deployed from the repo with the rules, reviewed by the security lead (K-10).

### 4.6 Cost and recovery guards (Blaze)

- Budget alert (Cloud Billing → Budgets) at a small amount with email at 50/90/100 %; optionally a function that
  disables billing at 100 % (it stops the app, so the owner decides).
- Gemini key in its own project with a quota cap, or behind the function in §4.5.
- Firestore point-in-time recovery (7 days) and a scheduled weekly export; database delete protection on.
- App Check and closed sign-up (§4.2) so the public key can't be used to run up usage.

### 4.7 Imports, AI and outside data

- One import module in `core` with a schema per data type; imports go only into the signed-in person's own space or
  into the household they belong to; confirm with counts, safety copy and undo (K-9).
- Everything from Open Food Facts, Gemini, weather and the GitHub API is treated as untrusted text: escaped when shown,
  checked for type and size before saving, URLs through `safeUrl`.
- Voice and Diet requests to Gemini send only what the request needs; the owner decides (with T-012) whether the free
  tier's data terms are acceptable.

## 5. What the owner needs to do in the consoles

1. Firestore, Storage, Realtime Database rules: check as in SEC-002 and tell the security lead what you see.
2. Google Cloud → Credentials → Firebase browser key: website and API restrictions (SEC-010, K-3).
3. Firebase → Authentication → Settings: sign-up off, email enumeration protection on, authorized domains trimmed.
4. Gemini key: API and website restrictions, no billing or a hard quota (SEC-008).
5. GitHub: 2-factor on, Claude app limited to this repo, no other Pages sites on the account (SEC-013, SEC-009).
