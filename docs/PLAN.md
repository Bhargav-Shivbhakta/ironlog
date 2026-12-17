# Plan

The order of everything we've decided, from now to the finished app. Each step says what it needs before it can
start (**needs**), who does it (see TEAM.md), and the **gate**: what must be true to move on. ⛳ marks an owner
decision or approval. Task IDs refer to BOARD.md. Update this file whenever the order changes.

## Where we are
**Step 1 (Phase 0: foundation)** is under way. Security quick fix SEC-001 is done (2026-12-13).

---

## Step 0: Urgent fixes on the live app (now, in parallel with everything)

| # | What | Who | Needs |
|---|---|---|---|
| 0.1 | ✅ SEC-001: block crafted `#app=` links (done, `dbc98cc`) | Security engineer | — |
| 0.2 | Push the two missing files `apps/diet-habits.js`, `assets/ink.js` (T-001) | Owner | — |
| 0.3 | SEC-003/004/005: escape Diet data shown in Training's Diet tab, other unescaped names, block `javascript:` links | Security engineer → verifier | — |
| 0.4 | Console steps (security): turn off new sign-ups, email-enumeration protection, restrict the Firebase key and the Gemini key, confirm the Firestore rules | Owner (guided) | SECURITY.md |

**Gate:** critical and high security findings closed or accepted by the owner.

## Step 1: Foundation (Phase 0): facts before decisions

| # | What | Who | State |
|---|---|---|---|
| 1.1 | Data audit + proposed data model + migration plan (T-006/T-007 draft) | Data lead | audit verified ✅; rules + migration sent back for fixes |
| 1.2 | Security review (T-011) | Security lead | ✅ verified |
| 1.3 | Legal review (T-012) | Legal lead | ✅ verified |
| 1.4 | Automatic checks + baseline (T-005) | Quality lead | ✅ verified |
| 1.5 | Master feature list (T-004) | Feature-list keeper | ✅ verified (1,226 features) |
| 1.6 | Performance baseline (T-010) | Performance engineer | ✅ verified |
| 1.7 | Independent verification of 1.1–1.6 | Verifier (fresh) | after each |
| 1.8 | First audit (T-013) | Auditor | after 1.7 |

**Gate:** all six reports verified and pushed; the owner has seen the summary.

## Step 2: Decisions ⛳ (owner, with the team's recommendations)

| # | Decision | Input |
|---|---|---|
| 2.1 | ✅ (answered: two logins, household, per-kind sharing) Logins: own login each + shared household space (recommended), or one shared login | DATA-MODEL.md |
| 2.2 | ✅ (answered D-OWN-1…8) Data-model questions Q-1..Q-7 (DATA-MODEL.md §5) | DATA-MODEL.md |
| 2.3 | ✅ (38 engines approved, docs/architecture/) Engines and the event list (Data, Identity, Time, Agenda, Reminders, Nutrition, Inventory, Progress, Command, UI); add, merge or drop any | Engines discussion |
| 2.4 | ✅ (yes, $5 alert + cut-off) Push reminders: switch Firebase to the Blaze plan, budget alert + cut-off, whose card | LEGAL.md, SECURITY.md |
| 2.5 | ⛳ (banners: keep for now, original art to review; Gemini dropped) Legal: character banners, Porsche images, personal data in code, Gemini settings, credits and "estimates" wording | LEGAL.md |
| 2.6 | ✅ (checks on every push; board stays in BOARD.md) Open process questions: work list in BOARD.md or GitHub Issues; automatic checks on GitHub after every push | RULES.md |
| 2.8 | ⛳ (web only, worldwide, free tier without AI decided; prices to confirm) Product: plans and prices, free trial, platforms (web app, App Store), launch countries, household pricing | PRODUCT.md (to write) |
| 2.9 | ⛳ Onboarding and AI features: the sign-up flow, what AI does in Schedule, Diet and Training, safety limits | PRODUCT.md, mockups |
| 2.7 | (later) Widget sizes shared or per screen (W-OPEN-1), decided after seeing the Today mockup | Step 3 |

**Gate:** every ⛳ answered and logged in DECISIONS.md; RULES.md updated.

## Step 3: Design the new app (plans and previews only, no rebuild yet)

| # | What | Who | Needs | Gate ⛳ |
|---|---|---|---|---|
| 3.1 | Final data model + Firestore rules + rule tests + migration plan (T-007) | Data lead + Security lead | 2.1, 2.2 | Owner approves |
| 3.2 | Structure plan: folders, engines, the event contract, load-on-demand, doors, widget framework (T-008) | Architecture lead | 2.3 | Owner approves |
| 3.3 | Design system + preview page: tokens (light and Training's dark), components, the four sizes, sample Diet landing (T-009) | Design lead | 3.2 draft | Owner approves the preview |
| 3.4 | Today mockup on phone, tablet and laptop, with all widgets in S/M/L | Design lead + Widget builder | 3.3 | Owner approves; decide 2.7 |
| 3.5 | Push-reminder design (Cloud Function, schedules, web push on the iPhone) | Core engineer + Security lead | 2.4 | Owner approves |
| 3.6 | Per-app landing-page mockups (each app's widget as its first screen) | Design lead | 3.3 | Owner approves each, can run alongside Step 4 |

**Gate:** 3.1–3.5 approved.

## Step 4: Build the core (Phase 1)

| # | What | Who | Needs |
|---|---|---|---|
| 4.1 | `design/`: tokens, components, layouts (all sizes, container queries) | Design-system engineer | 3.3 |
| 4.2 | Engines: Data (+cache, offline, sync), Identity (sign-in per icon, household), Time, UI shell + router | Core engineer | 3.1, 3.2 |
| 4.3 | Event bus + the event contract | Core engineer | 3.2 |
| 4.4 | Engines: Agenda, Reminders (+Cloud Function), Nutrition, Inventory, Progress, Command | Core engineer + Data lead | 4.2 |
| 4.5 | Widget framework (S/M/L, grid 4/8/12, layouts per screen) | Core engineer + Widget builder | 4.1 |
| 4.6 | Doors: entry pages, manifests, icons for the 10 phone apps + the laptop Hub | Core engineer | 4.2 |
| 4.7 | Firestore rules + tests deployed; migration dry run on a copy with counts (T-106) | Data lead + Migration engineer + Data checker | 3.1 |
| 4.8 | All automatic checks green on the new core | Quality lead | 4.1–4.7 |

**Gate:** verifier passes the core; dry-run migration counts match.

## Step 5: Today and widgets (Phase 2)

| # | What | Needs |
|---|---|---|
| 5.1 | Today on phone, tablet and laptop | Step 4, 3.4 |
| 5.2 | All 21 widgets, once each, each in S/M/L | 4.5 |
| 5.3 | Real data migration (backup first), verify counts (T-401) ⛳ owner says go | 4.7 |

**Gate:** owner confirms Today; data migrated and verified.

## Step 6: Apps, one at a time (Phase 3)

The order, each confirmed by the owner before the next:
**Training → Diet → To-Do → Schedule → Grocery → Budget → Skin → Chores → Pledge**, then **Calendar** (inside
Schedule/Today and on the laptop) and **Clock** (laptop).

For every app:
1. Mockup ⛳.
2. Build feature by feature against `docs/features/<app>.md`.
3. Reviews: design, accessibility, security, legal.
4. Checks.
5. Verifier.
6. Docs.
7. Release.
8. Owner confirms ⛳.
9. The icon on the iPhone points to the new app.

## Step 7: Switch-over and clean-up (Phase 4)

| # | What |
|---|---|
| 7.1 | All icons on the new app; the old pages removed (the old data stays read-only for 30 days as a fallback) |
| 7.2 | Retire Checklists and the fake iPhone home screen (after their features are confirmed elsewhere) |
| 7.3 | Legal clean-up as decided in 2.5 (banners, images, personal data out of code, credits) |
| 7.4 | Final audit (T-403) and final report to the owner |

## Always on (every step)

- MEMORY.md, BOARD.md, STATUS.md and SIGNOFF.md updated at the end of every session.
- Every decision goes into DECISIONS.md; the system map is regenerated after code changes.
- The builder never verifies their own work; the auditor spot-checks at every gate.
- Ideas raised along the way go into the **Ideas** list below until the owner decides.

## Ideas (to discuss, not decided)

- **AI engine (decided in part, 2026-12-13):** Haiku through a server function, with a monthly cap (a Max plan's $100/month API credit covers it); rules-only fallback when the cap is hit (laptop model kept for later, owner 2026-12-13); rules first, AI only when needed; AI safety rules to add as K-rules. Gemini dropped. Open: how the laptop model is set up and reached safely from the phone; the Claude connector; voice (Siri Shortcuts, Whisper/Piper).

- Engines idea (2026-12-13): features talk only through shared engines and an event bus. Proposed list in MEMORY.md / DECISIONS.md; to be decided in 2.3.

## Body slice (CEO "go", 2026-12-17): first paid bundle, built end to end

Order (each stage: builder → independent verifier → CEO only where a layout is new):

| # | Stage | Needs | Gate |
|---|---|---|---|
| B1 | App shell: router, doors (entry pages), IndexedDB store, Today page wired to the kit and the core engines | core, kit | verifier |
| B2 | Training engine: port gym logic (plan engine, phases, warm-ups, progression, records) with golden tests against the live app | core | verifier, golden tests equal |
| B3 | Training widget and sheets: the approved mockup made real on the engine | B1, B2 | verifier + ui-check + buttons |
| B4 | Diet onboarding and targets (new layout: mockup first) | kit | **CEO OK on the mockup** |
| B5 | Diet engine + widget and sheets (log, plan from pantry, money slider later) | B1, B4 | verifier |
| B6 | Water engine + widget | B1 | verifier |
| B7 | Health import (iPhone app → engines), entitlements and App Check in the emulator | B2, B5 | verifier + security tests |
| B9 | Skin: 10-plan features, widget and sheets (mockup first, built after) | kit | CEO sees mockup (no waiting) |
| B10 | Pledge: 10-plan features, widget and sheets (mockup first, built after) | kit | CEO sees mockup (no waiting) |
| B11 | Insights engine (approved analytics design) | B2, B5 | verifier |
| B8 | Body slice check: every core job ≤2 taps, golden tests, accessibility, speed budget, both owners try it | all | **CEO OK** |

Efficiency: Sonnet builds, Opus verifies, 3–4 agents at a time, mockups become the UI, old logic is ported with golden tests, one check command (ui-check), small files.

## 36-hour push (CEO, 2026-12-17 11:05, deadline 2026-12-18 night)
All 13 apps rebuilt on the new core: every current feature, the approved widget and sheets, key automations, plain-words insights; Body bundle with its full 10-plan features. Reviewed by fresh verifiers in batches. Remaining 10-plan features follow next week. 8 builders at once; brief: one per app (engines/<app>, features/<app>), registered via features/<app>/register.js and wired by the lead.

| Wave | Apps |
|---|---|
| 1 (running) | Training widget, Water, Insights engine, Skin + Pledge mockups, Diet UI, Grocery + Cook, Budget, Chores |
| 2 (as slots free) | To-Do + Up next, Schedule, Calendar, Notes, Clock, Skin build, Pledge build |
| 3 | Batched verifiers + critics, wiring into Today, Body B8 check, CEO review tomorrow evening |

**Quality rule for the push (CEO, 2026-12-17):** fast never means cutting corners or lowering accuracy, effectiveness or quality. Every app passes golden tests, a fresh verifier, the design critic, rules-check, and security/compliance reviews where relevant. If the deadline and quality clash, quality wins and the CEO is told exactly what is not ready.
