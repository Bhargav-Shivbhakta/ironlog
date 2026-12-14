# 1. Principles and constraints

What the new architecture must obey. Every later page cites these by number. Rules are in
[RULES.md](../RULES.md); owner decisions are in [DECISIONS.md](../DECISIONS.md) (2026-12-13, binding).

## 1.1 What we are building

| Fact | Source |
|---|---|
| A public, paid, worldwide web app. Installable (PWA). No App Store. | DECISIONS "Launch shape" |
| Designed to scale to 10 million users. | DECISIONS "public, paid product" |
| Free plan has every app, no AI. Plus and Household plans add AI. | PRODUCT.md |
| One app, many doors: 10 phone icons plus the laptop Hub. | DECISIONS, A-1 |
| Two logins, one household, per-kind sharing at three levels. | DECISIONS "Household and sharing" |
| Backend: Firebase (Auth, Firestore, Cloud Functions, FCM, Storage). | Task brief; no blocking reason found (section 1.6) |
| AI: Claude Haiku through one server-side door with per-user caps. Gemini dropped. | DECISIONS |
| Existing data is converted once. No side-by-side period. | DECISIONS |

## 1.2 The owner's standing rules (never broken)

| # | Rule | How the architecture keeps it |
|---|---|---|
| O-1 | Never lose a feature, function or link (P-1). | Every app is rebuilt against `docs/features/<app>.md`. Page 14 maps each app and every cross-app link (INT-001…066) to an engine. A feature without an engine home is a defect in this plan. |
| O-2 | Mockup before any layout or behaviour change (P-2). | This plan fixes structure only. No screen is designed here. |
| O-3 | Phone first, then laptop; one app at a time. | Build order (page 14) follows PLAN step 6. Compact layout is built and verified first in every feature. |
| O-4 | All text readable (X-1, X-2, X-5). | Text sizes and colours exist only as design tokens. Checks run in CI on every door. |
| O-5 | Each app has its own colour; navigation takes the open app's colour (U-4). | One `accent` token per door, set by the door page and by the router on the Hub. |
| O-6 | Only Training is dark. | Theme is a property of the door (`data-theme`), not of a person. Two token sets, one component set. |
| O-7 | Real icons, no emojis, no up/down stepper arrows (U-5, U-6). | One SVG sprite in `design/`. A number field component with no spinner. |
| O-8 | Report honestly, including what was not tested (P-6). | Every page here ends with "Not verified" where that applies. [16-sources.md](16-sources.md) says which numbers were checked against official pages. |
| O-9 | The repo is public: no personal data (P-9). | No names, plans or targets in code. Starter content is generic templates; personal content is data. |

## 1.3 Architecture rules (A)

| Rule | Text (short) | Status in this plan |
|---|---|---|
| A-1 | One app, many doors. | Kept. Page 6. |
| A-2 | No file over 400 lines. | Kept, for code and for these docs. |
| A-3 | Load on demand: a door loads the shell and its landing screen only. | Kept. Native `import()`. Page 6. |
| A-4 | Folders `core/ design/ data/ features/ doors/`. | Kept, plus **`engines/`**, **`locales/`** and **`functions/`**. Proposed amendment A-4a. |
| A-5 | Features talk through `data/` modules or `core/` events only. | Kept and made stricter: a declared-dependency manifest, checked by script. Page 2. |
| A-6 | Plain HTML/CSS/JS modules, no build step; works on GitHub Pages. | **Changed** (A-6a, owner answer OD-1, 2026-12-13; RULES A-6 reworded): the source still runs with no build. A small *release step* in CI hashes file names, minifies and writes the preload lists. Hosting leaves GitHub Pages. Page 12. |
| A-7 | Each phone app has its own manifest, icon, name, colour and a scope that covers only itself. | Kept for the nine app doors. **The Today door's scope `/` covers all of them**, which A-7's wording does not allow: needs the owner's OK as an exception (OD-12, page 15) (and an exemption in `a7-doors`), or Today moves to `/today/`. Decided after the device test (6.9). Page 6. |

Proposed new architecture rules (for the owner to approve with this plan):

| New | Rule | Check |
|---|---|---|
| A-8 | Every engine is listed in `engines/manifest.js` with its layer, what it uses, and the events it emits and listens to. An import or event not in the manifest fails the check. | script |
| A-9 | An engine may import only engines in lower layers, or same-layer engines it declares, and the graph has no cycle. | script |
| A-10 | Events are facts in the past tense. A handler never calls back into the engine that emitted the event during the same delivery. | script + review |
| A-11 | The only place the Firestore SDK is imported is `data/store/`. The only place `fetch` leaves our origin is `core/net.js`. | script |
| A-12 | Nothing personal, per-person or per-country is written in code. People, plans, prices, languages and limits are data or config. | script + review |

## 1.4 Data, layout, performance and security rules that shape the structure

| Rule | What it forces |
|---|---|
| D-1 stored once | Engines own kinds. Other engines refer by id. Page 7 has the ownership table. |
| D-2 only `data/` touches a path | One `data/<kind>.js` per kind, all going through `data/store/`. |
| D-3 small records | Listeners and caches work per record; no whole-state documents. |
| D-4 who and when | `data/store/` adds the five stamp fields on every write. No engine sets them. |
| D-6 reads cached, open ≤ budget | Cache-first reads with delta sync (page 7). |
| L-1 four sizes | Compact < 600, Medium 600–1023, Expanded 1024–1439, Large ≥ 1440. One layout module per size class, loaded by width. |
| L-4 container queries | Components and widgets size to their own box, so the same widget works in every grid cell. |
| L-8, L-9, W-1…3 | One widget per feature, S/M/L, grid 4/8/12, layouts saved per screen size. Page 6. |
| S-1 Today ≤ 150 KB | Door shell + landing only; everything else by `import()`. |
| S-2 app landing ≤ 80 KB | Same. Budgets per door in page 6. |
| S-3 first screen ≤ 1.0 s on 4G | Paint from the local cache before the Firebase SDK finishes loading. |
| S-4 ≤ 20 reads to open an app | Warm open reads only what changed. Page 7. |
| S-5 one connection, one SDK | One SDK copy in `core/vendor/`, one Firestore instance per page. |
| K-1 rules | Unchanged from DATA-MODEL revision 7. Clients never write membership, entitlements or caps. |
| K-2 no secrets in the repo | Secrets live in Secret Manager; CI uses identity federation, not key files. |
| K-5 safe HTML | `core/html.js` tagged template is the only way to make HTML. |
| K-6 pinned outside code | Vendored into `core/vendor/` with the version in the file name. Strict CSP on every door. |
| K-7 same-site redirects | The router resolves names from an allowlist. It never navigates to a string from the URL. |

Rules that need a wording change because the product went public (for the rule owners to amend):

| Rule | Today's text | Needed |
|---|---|---|
| K-4 | Personal AI keys (Gemini) stored under the user's data. | No personal AI keys at all. The only AI key is the server's, in Secret Manager. |
| K-8 | Email and password only; sign-up closed. | Public sign-up: email + password, Apple, Google; email verification; optional second factor. |
| G-6 | "The app is for the two of us." | Replaced by the launch legal work (T-507). |
| R-1 | Bump `CACHE_NAME` and `?v=` by hand. | Done by the release step: content-hashed file names; the cache name is the version. |
| SECURITY §4.5 | `maxInstances` capped at about 2. | Caps per function and per environment (page 8). |
| DECISIONS "No Firebase migration" | Stay on the current project. | **Kept** (owner answer OD-4, 2026-12-13): the current project becomes production; dev and staging are separate projects. An EU database can be added to it later if needed (page 9, 9.6). |

## 1.5 Design principles (how we decide when rules do not)

| # | Principle | Why |
|---|---|---|
| 1 | **Local first.** Every screen draws from the device's copy, then syncs. | Speed (S-3), offline, and far fewer billed reads. |
| 2 | **The server is small.** Cloud Functions do only what a browser can't be trusted to do or can't do while closed: membership, entitlements, AI, push, exports, deletes, purges. | Cost per user stays near zero for free users. |
| 3 | **No server code runs on ordinary writes.** No Firestore trigger on the data kinds people write all day. | At 10 million users a trigger per write is the single biggest avoidable cost. |
| 4 | **Nothing shared is hot.** No document, counter or index that every user writes to. | Firestore scales by spreading load; a shared hot spot does not scale (page 9). |
| 5 | **Rules first, AI second.** Every AI feature has a plain-rules version that always works. | Free plan, offline, caps, and safety. |
| 6 | **AI proposes, the person accepts.** The AI door returns a proposal. Only the person's own app writes data. | Safety, undo, and no server writes into user data. |
| 7 | **Plug-in points, not cross-calls.** Lower engines offer slots (agenda sources, tick providers, search sources, commands, widgets, export kinds). Higher engines fill them through small provider files. | No cycles, and each piece loads only when used. |
| 8 | **One of everything.** One sign-in, one router, one store, one toast, one date helper, one sharing check. | C-1; the old app had 13 copies of `addDays`. |
| 9 | **Boring technology.** Web standards first: ES modules, `import()`, import maps, container queries, `Intl`, service worker, IndexedDB. No framework. | Small, long-lived, easy for any agent to read. |
| 10 | **Measured, not assumed.** Budgets are numbers with a script behind each. | Q-1. |

## 1.6 Is Firebase still the right backend? (the "blocking reason" question)

| Concern | Finding | Verdict |
|---|---|---|
| Throughput at 10 million users | Estimated peak about 3,500 writes per second (page 9). Firestore's guidance is about ramp-up and key spread, not a fixed ceiling, and it supports up to 100 databases per project for splitting load. | Not blocking |
| Hot spots | Our paths are per user and per household with random ids. No global documents are written by clients. | Not blocking |
| Cost | About 1 cent per free user per month (page 9), dominated by sign-in and App Check fees, not the database. | Not blocking |
| Security rules for partner sharing | Already designed and reviewed (revision 7). Rule lookups are billed as reads; custom claims can cut them (page 7). | Not blocking |
| Data location (EU) | The database location is fixed at creation. One named database per region is possible; rules can't look across databases, so a household lives in one database. | Not blocking; a constraint (page 9) |
| Lock-in | All Firestore calls sit behind `data/store/`. Moving later means rewriting one folder and the rules. | Accepted |
| Web push on the iPhone | Works only for apps added to the Home Screen (iOS 16.4+), one subscription per icon. Same on any backend. | Not blocking |

**Verdict: stay on Firebase.** Hosting moves to Firebase Hosting (page 12).

## 1.7 Not verified

- No code exists yet; every budget here is a target.
- Device behaviour of nested PWA scopes (page 6) must be re-tested on a real iPhone, like the two-icon test.
