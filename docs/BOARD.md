# Board

Every task, its owner, its rules and its state. States: **To do · Doing · Review · Verify · Done · Blocked**.
A task reaches Done only with every sign-off in [SIGNOFF.md](SIGNOFF.md) (rule P-4). The program lead keeps this
page current; update it at the end of every session (P-8).

## Body slice (CEO "go", 2026-12-17; order in PLAN.md)

| ID | Task | Owner (model) | State |
|---|---|---|---|
| B1 | App shell, doors, IndexedDB store, Today from the kit | Builder (Sonnet) → Verifier (Opus) | Review: function PASS, visual parity FAIL, fixes in (82cc95a), parity re-check running |
| B2 | Training engine, ported with golden tests (~43k equal) | Builder (Sonnet) → Verifier (Opus) | Done |
| B3 | Training widget and sheets on the engine | Widget builder (Sonnet) | Doing |
| B4 | Diet setup (mockup) | Design lead (Opus) → CEO | Done (CEO approved) |
| B5 | Diet engine, widget and sheets | Builder (Sonnet) | Doing |
| B6 | Water engine and widget | Builder (Sonnet) | To do (needs B1) |
| B7 | Health import, entitlements, App Check in the emulator | Builder (Sonnet) + Security engineer (Opus) | To do (needs B2, B5; emulator blocked here) |
| B8 | Body slice check: core jobs ≤ 2 taps, accessibility, speed, both owners try it | Quality lead (Opus) → CEO | To do |

## Quality, privacy and native

| ID | Task | Owner (model) | State |
|---|---|---|---|
| Q-G1 | Rules gate: rules map (87 rules), `rules-check`, pre-push hook, CI | Quality lead (Opus) | Done (CEO approved). Fails on A-2, C-1, D-2, K-5, K-6, U-2 debt and R-1; the old-app debt is retired as each app is rebuilt |
| Q-G2 | Fix R-1: add `apps/*-v2.css` files to `sw.js` | Build lead (Opus) | To do |
| P-R1 | Privacy release 1: plan to private Firestore | Build lead → Verifier | Done (live, verifier PASS) |
| P-R1b | Privacy: personal values to private Firestore (verifier PASS with notes) | Build lead | Waiting for push |
| P-R2 | Privacy releases 2 and 2b: delete the seed files and the seed code | Build lead | Blocked: CEO's Firebase check |
| P-HR | History rewrite and force push (approved by the CEO, one exception) | Build lead + CEO | Blocked: after releases 2 and 2b |
| N-1 | Native iOS personal app: Swift build, HealthKit, widget, reminders (JS code done, 17 tests pass) | Native engineer (Opus) + CEO | Blocked: needs the CEO's Mac; Swift never compiled |
| T-115 | Run the Firestore rules tests (57 now) in the emulator | Security engineer (Opus) | Blocked: emulator download blocked here; needs a machine with internet |

## Phase 0: Foundation (before any rebuild)

| ID | Task | Owner (model) | Rules | State | Done when |
|---|---|---|---|---|---|
| T-001 | `apps/diet-habits.js` and `assets/ink.js` never existed (Bhargav confirmed): remove the dead links; rebuild Diet's Habits page in the Diet phase (T-30x) | Build lead | P-1 | Done (links removed, v121) | Diet and Clock load with 0 errors; Habits page goes on the Diet rebuild list |
| T-002 | Decide the open questions in RULES.md (L-OPEN-1..3, U-OPEN-1, W-OPEN-1, P-OPEN-1, Q-OPEN-1, G-OPEN-1) | Bhargav | — | To do | Each answer logged in DECISIONS.md and rule updated |
| T-014 | Move personal data out of the code (LEG-003): defaults become each person's private settings in the new data model; decide on cleaning git history (needs owner OK, R-3) | Data lead + Legal lead | G-4, P-9 | Doing (plan and values moved, releases P-R1 to P-HR above; history rewrite approved) | No names of non-users, weights, body-fat, diet targets, skin treatments or home city in any tracked file |
| T-003 | Team, rules, board, sign-off log, memory | Program lead (Opus) | P, O | Done | Files in docs/, linked from CLAUDE.md |
| T-004 | **FEATURES.md**: full inventory of every feature, control and cross-app link, with IDs | Feature-list keeper (Sonnet) + Build lead (Opus) | F-1 | Verified, waiting for owner | Every control in docs/system-map/ maps to a feature ID; verifier spot-checks 10% |
| T-005 | **Automatic checks** `tools/check/`: line cap, duplicates, tokens, data paths, resize sweep, contrast, clipping, JS errors, budgets, secret scan, docs regenerated | Quality lead (Opus) + Test runner (Haiku) | Q-1, A-2, C-1, U-2, D-2, L-3, X-1, S-1..5, K-2 | Verified, waiting for owner | `node tools/check/all.js` runs on the current code and reports a baseline |
| T-006 | **Current data audit**: every store, size, record counts, duplicates, risks | Data lead (Opus) | D-1..6 | Verified (revision 7); owner answers D-OWN-5..7 still open | DATA-MODEL.md "today" section; owner reviewed |
| T-007 | **New data model + migration plan** (backup, dry run, convert, counts, rollback) | Data lead (Opus) + Migration engineer (Opus) | D-1..6, D-5 | To do | Owner approves |
| T-008 | **New structure plan**: folders, modules, load-on-demand, doors, widget framework | Architecture lead (Fable/Opus) | A-1..7, L-9, W-1..3 | Verified (fixes re-checked 2026-12-14); approved (all OD decisions closed) | Owner approves |
| T-009 | **Design system + preview page** (tokens, components, the four sizes, sample Diet landing) | Design lead (Opus) + Design-system engineer (Sonnet) | U-1..8, L-1..9, X-1..5 | Done (owner locked it 2026-12-14; verified rev 2 with notes) | Owner approves the preview |
| T-010 | **Performance baseline**: KB, time to first screen, Firebase reads per app | Performance engineer (Sonnet) | S-1..5 | Verified, waiting for owner | Numbers in STATUS.md |
| T-011 | **Security review** of today's app: Firestore rules + tests, key restriction, AI-key storage, the ~795 `innerHTML` uses, no content security policy yet, outside scripts not pinned with integrity hashes | Security lead (Opus) + Security engineer (Opus) | K-1..10 | Verified, waiting for owner | Findings + fixes listed; owner confirms the key restriction in the Google Cloud console |
| T-012 | **Legal review**: THIRD-PARTY.md (Chart.js, Lucide, Firebase, fonts, Open Food Facts ODbL credit, Gemini terms), banner content (film/TV characters, brand cars), what personal data is public in the repo | Legal lead (Opus) + Licence reviewer (Sonnet) + Privacy reviewer (Sonnet) | G-1..6, P-9 | Verified, waiting for owner | Findings to the owner; G-OPEN-1 decided |
| T-013 | First audit of Phase 0 | Auditor (Opus) | all | To do | Audit report to the owner |

## Phase 1: Core (after T-007, T-008, T-009 are approved)

| ID | Task | Owner (model) | Rules | State |
|---|---|---|---|---|
| T-101 | `core/`: sign-in screen (one per icon), profile, router, cache, helpers, safe HTML, toasts | Core engineer (Opus) | C-1, K-5, K-8 | To do |
| T-102 | `data/` modules for every data type, per the new model | Core engineer (Opus) + Data lead (Opus) | D-1..6 | To do |
| T-103 | `design/` tokens + components + layouts | Design-system engineer (Sonnet) | U, L, X | To do |
| T-104 | Widget framework (S/M/L, grid 4/8/12, per-screen layouts) | Core engineer (Opus) + Widget builder (Sonnet) | L-8, L-9, W-1..3 | To do |
| T-105 | `doors/`: entry pages, manifests, icons for the 10 phone apps + the laptop Hub | Core engineer (Opus) | A-1, A-7 | To do |
| T-107 | Sharing design spec: kinds of data, 3 levels (Not shared / Can view / Can view and edit), defaults (all shared), never-shareable list, what each level allows per kind (view, add, edit, delete, tick), live effect when changed | Data lead (Opus) + Security lead (Opus) | D-1, K-1 | Draft verified (rev 7); emulator tests not run |
| T-108 | Firestore rules + emulator tests for the 3 levels (partner edit allowed only with "edit"; stamps updatedBy/updatedAt; owner never changes; non-members denied) | Data lead (Opus) → Security engineer (Opus) | K-1, K-3 | Draft verified (rev 7); emulator tests not run |
| T-109 | (Build notes from rev 7 verifier, DATA-MODEL §3.5: resend check = exists and createdBy is me; on readable-but-not-mine read the share doc; editing a cooked plate needs a new source id.) `data/sharing.js`: read and write share settings, listen live, answer "can I view / edit X of person Y?" for every app (one place, no per-app logic) | Core engineer (Opus) | C-1, D-2 | To do |
| T-110 | Household setup: create household, invite the second person by code or link, join, leave, remove a member, the Chores member without a login (household person) | Core engineer (Opus) | K-1, K-10 | To do |
| T-111 | Settings screen "Sharing": one row per kind with the 3 levels, "Stop sharing everything" switch, what the other person shares with you (read-only list) — mockup first | Design lead (Opus) + builder (Sonnet) | P-2, U, X | To do |
| T-112 | Edit history: every change by the other person shows who and when; undo the last change | Core engineer (Opus) + builder (Sonnet) | D-4 | To do |
| T-113 | App behaviour when access changes: hide or grey out edit buttons for "Can view", hide partner data for "Not shared", no errors, live update without reload — checked in every app | Quality lead (Opus) + test runner (Haiku) | Q-1, Q-2 | To do |
| T-114 | Cook together direct logging into the partner's diary under "edit"; falls back to a "served to you" prompt when edit is off | Builder (Sonnet), Diet phase | P-1 | To do |
| T-115 | Run the 27 Firestore rules tests (`tools/data/rules.test.js`) in the emulator, on a machine with internet (blocked in the cloud workspace); fix any failure | Security engineer (Opus) | K-1 | Blocked (see T-115 above) |
| T-106 | Data migration dry run on a copy, with counts | Migration engineer (Opus) + Data checker (Haiku) | D-5 | To do |

## Phase 2: Today and widgets

| ID | Task | Owner (model) | State |
|---|---|---|---|
| T-010b | Three themes in the design system: tokens.json gets theme sets precision / almanac / daylight (colour, type, radius, surfaces, banner style, motion), each matching design/directions.html exactly; preview.html shows all three; contrast build for each | Design lead (Opus) → Design critic | U-1..9, X-1 | Done (critic ship-ready, verified 2026-12-15) |
| T-201 | Today dashboard (phone, tablet, laptop) with every widget | Build lead (Opus) + Widget builder (Sonnet) | Mockup ready for CEO review (critic + verifier passed 2026-12-15) |
| T-202 | Port all 21 widgets once each | Widget builder (Sonnet) | Paused 2026-12-14 (16 pages built; reviews part-done, see MEMORY.md PAUSED) |

## Phase 3: Apps (one at a time, each owner-confirmed before the next)

| ID | App | Phone icon | Builder (model) | State |
|---|---|---|---|---|
| T-301 | Training | ✅ | App builder (Sonnet) | Doing (B2 engine done, B3 widget in progress) |
| T-302 | Diet | ✅ | App builder (Sonnet) | Doing (B4 setup approved, B5 engine in progress) |
| T-303 | To-Do | ✅ | App builder (Sonnet) | Doing (engine, widget, Up next built; re-check, dark, icons, import left) |
| T-304 | Schedule | ✅ | App builder (Sonnet) | Doing (engine, widget built; focus pill, any date, category editor, URL, banner left) |
| T-305 | Grocery | ✅ | App builder (Sonnet) | Doing (Grocery + Cook built; perf fixes left) |
| T-306 | Budget | ✅ | App builder (Sonnet) | Doing (31 screens; filters, repeats, what-if, net worth, reviews left) |
| T-307 | Skin | ✅ | App builder (Sonnet) | Doing (B9 build running) |
| T-308 | Chores | ✅ | App builder (Sonnet) | Doing (engine built; app screens, points, seasonal, photo proof left) |
| T-309 | Pledge | ✅ | App builder (Sonnet) | Doing (B10 build running) |
| T-310 | Calendar (inside Schedule/Today, laptop) | — | App builder (Sonnet) | Doing (finish round running: hour grid, birthdays, milestones) |
| T-311 | Clock (laptop) | — | App builder (Sonnet) | Doing (finish round running) |
| T-313 | Notes and lists | — | App builder (Sonnet) | Doing (engine, widget, 16 sheets, 94 tests; lazy load, speed, tag/backlink screens, Wide clip left) |
| T-312 | Retire Checklists and the fake phone home screen (after their features are confirmed elsewhere) | — | Build lead (Opus) | To do |

Every Phase 3 task follows the full pipeline in TEAM.md: plan, mockup, owner OK, build, reviews (design,
accessibility, security, legal), checks, verifier, docs, release, owner confirms.

## Product and launch (public, paid; decided 2026-12-13)

| ID | Task | Owner (model) | State |
|---|---|---|---|
| T-501 | (Draft written; prices to confirm) PRODUCT.md: who it's for, plans and prices, free trial, cost per user, AI allowance per plan | Program lead (Opus) + Architecture lead | Doing (draft in PRODUCT.md, prices to confirm) |
| T-502 | Onboarding flow: sign up, choose apps, about you, AI starter schedule / diet / training, invite partner, install and notifications (mockup first) | Design lead (Opus) | To do |
| T-503 | AI features spec: plan my week, repeating schedules from plain words, reschedule missed items, meal plans from pantry and goals, label reading, training progression; caps, privacy filter, health-safety limits | Architecture lead (Opus) + Security lead + Legal lead | To do |
| T-504 | Scale design: read/write budget per screen, no shared hot documents, listener limits, queued push fan-out, App Check, rate limits, load test plan to 10M users | Architecture lead (Fable/Opus) + Performance engineer | To do |
| T-505 | Production hosting and release: Firebase Hosting or CDN, staging + production projects, deploy pipeline, rollback, monitoring, error reports, cost alerts per service | Release manager + Build lead | To do |
| T-506 | Payments: subscriptions (web checkout; App Store in-app purchase if we ship there), plan limits enforced on the server | Build lead (Opus) + Legal lead | To do |
| T-507 | Legal for launch: privacy policy, terms, health-data and age rules, US and EU privacy, data export and deletion, original art only (LEG-001/002) | Legal lead (Opus) | To do |
| T-509 | Per-app entitlements: Entitlements engine and rules per app (not per plan), bundle, Paddle products, the basic cross-app fallbacks (list each one), Today always free; update architecture page 11 and PRODUCT.md | Architecture lead + Build lead | Design written (docs/security/ENTITLEMENTS.md); build is B7 |
| AC-9 | After launch: optional 2-step sign-in with a passkey or an authenticator app (TOTP; needs the Identity Platform upgrade), never SMS, with recovery codes; then bank linking can use it (docs/ACCOUNTS.md §15; CEO 2026-12-26). Mockup first (P-2) | Security lead + Build lead | To do (after launch) |
| AC-10 | Accounts and sign-in pass (docs/ACCOUNTS.md): plain error words with no account enumeration, 10-character password, our own email-link page, resend cooldown, change email and password with re-authentication. Needs an independent verifier (P-5), the design critic for the Account rows and the link page (U-9), and the owner's console step 13 | Builder → Verifier | Verify |
| T-508 | Multi-user clean-up: remove every hard-coded person, goal and plan from the code (supersedes T-014) | Build lead + Data lead | To do |

## Phase 4: Switch-over

| ID | Task | Owner (model) | State |
|---|---|---|---|
| T-401 | Run the data migration for real (backup first), verify counts | Data lead (Opus) + Data checker (Haiku) | To do |
| T-402 | Point every icon at the new app; keep the old app read-only for 30 days | Release manager (Haiku) | To do |
| T-403 | Final audit and retirement of the old code | Auditor (Opus) + Program lead (Opus) | To do |
| T-404 | C-1 debt: merge real helper copies into core/ — withTimeout x5, emit x6, tileNum x4, strip x3, plural x3, mmss, b64, qtyText, btn, ibtn, seg, chips x2; recheck sv and setJSON once their builders commit (baseline raised to 1085 on 2026-12-26 by verifier review) | Core engineer (Opus) | C-1 | To do |
