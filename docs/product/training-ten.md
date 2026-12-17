# Training: the plan for a 10

Written 2026-12-17. Follows `ten-brief.txt` (CEO: "reach 10 on every metric; paid is fine"). Inputs: `ratings/training.md`, `ratings/market/training.md`, `product/training-next.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`. Today: 5.5 old, 6.8 on paper. Cost figures marked **est.** are my planning numbers, not quotes. Things I did not check on a page say "unverified". **[N]** = needs the native app.

Effort: S under 3 days, M 1–2 weeks, L more.

## 1. What a 10 feels like

- 06:40. The phone shows "Leg day, 52 min, gym". Sleep, weight and steps already arrived from the watch and scale. One tap on Confirm. Zero typing.
- At the gym the phone is on Guided mode. Warm-ups are listed from the first working weight. Weights are prefilled: "+2.5 kg, you hit 3×10 last time". Each set is one tap.
- The rest timer starts when the set is ticked. It shows on the lock screen and the watch. [N]
- The squat rack is busy. Tap Swap. Five like-for-like moves appear, only with gym equipment, best first. One tap. The weight carries over.
- A new 1RM shows in the PR toast. The gym buddy sees the session; the trainer sees the plan was kept.
- Evening: Diet's calories and protein were raised for leg day without a word from the person. Chores moved vacuuming to tomorrow, with one tap to undo.
- Sunday: the next week is already set. The person only reads a three-line summary.

## 2. Per metric: what 10 means, the gap, the work

Weights are from METRICS.md. "Plan" = `training-next.md`.

| M | A 10 means (testable) | Gap vs the plan | Work to close |
|---|---|---|---|
| **M1 Features (25%)** | All 32 market rows Have, except rows the CEO signs off as "won't" (stranger social feed). Counted as Have only when it works for a real user. Watch app and Live Activity done in native. | Plan reaches about 24/32. Missing in the plan: warm-up generator as full feature, plate calc using owned plates, CSV import, programme library at 15+, Watch, Live Activity, Health write-back, AI form check (not needed). | Do plan items 1–17. Add: CSV import from Strong and Hevy [S]; warm-ups generated [S]; Watch app and Live Activity [N, L]; write finished workouts back to Health [N, M]. |
| **M2 Automation (20%)** | 100% of daily jobs (log set, rest, warm-up, weight, sleep, steps, cardio, readiness) need no typing. Share of jobs with no typing ≥ 95%. Typed jobs happen less than once a week and have a voice option. | Plan: sets prefilled, check-in prefilled from the Health bridge. Not covered: cardio from the watch for users with no bridge, waist, new exercise names. | Health bridge plus Strava and Withings; cardio import; weekly waist nudge with camera-free input (tape reading by voice [M]); custom exercise created from a pasted name with AI fill [S]. |
| **M3 Ease (15%)** | Start workout: 1 tap from Today. Log a set: 1 tap. Swap exercise: 2 taps. Check in: 1 tap. Every daily job ≤ 2 taps from Today. New user reaches a first logged set in ≤ 90 s and ≤ 6 taps, using a programme picked for them. 5 of 5 test users name every label correctly without help. | Old app: about 5 taps and typing to log a set. New design: 1-tap Start and Check-in on paper. Onboarding and first run are not designed. | Time every job on a real phone (tap counter in the test build). Design a 4-question first run (goal, days, equipment, level) that picks the programme. |
| **M4 Links (10%)** | Every link in the automation map fires with no user action (or one confirm where money or privacy is involved) and can be undone: Diet targets (AUT-040), Skin routine (AUT-043), Schedule block tick, Water, Pledge sources, Chores heavy-job shift, Budget cost per session, Clock rest and wake. 100% have an automated test. | Plan lists these. Chores shift and Budget cost-per-session are ideas only. | Specify and build both; add a link test per row; add undo to each. |
| **M5 Reliability (10%)** | Zero data loss in a 1,000-run chaos test (kill the app, drop network, two devices editing). Works offline for 7 days. Every change undoable for 30 days. Full export and restore round-trip tested. An unsaved session survives a crash (stored in IndexedDB, not only localStorage). Plain error text, never a code. | The unsaved session is only in localStorage. Stale write risk on the Diet state ("High" in DATA-MODEL). Backups exist. | One record per session; merge-safe writes; IndexedDB queue; restore test in CI. |
| **M6 Speed (5%)** | First load ≤ 80 KB raw (S-2 budget), ≤ 20 reads on open (today 28), largest paint ≤ 1.5 s on a mid-range phone on 4G, set tick responds ≤ 100 ms. Library loads on demand. | Today 495 KB raw, 28 reads, LCP 2.7 s. Both budgets fail. | Split the 6,011-line page into lazy modules; read only today's session and last 3 per exercise; exercise index of 100 KB loaded on first search. |
| **M7 Accessibility (5%)** | Text contrast ≥ 4.5:1 (≥ 7:1 for main text). Body text ≥ 16 px; works at 200% text size with no clipping at 10 test widths. Every target ≥ 44 px. 100% of controls have a screen-reader name. No emoji icons. Exercise photos have alt text. | 145 controls under 44 px; clipping at 10 widths; emoji icons. | Design-system sweep; automated contrast, size and clipping checks in CI; screen-reader pass on iPhone and Android. |
| **M8 Sharing (5%)** | Partner view, buddy, group of 5 and trainer all work live (update ≤ 2 s). Nothing is shared unless chosen. Rules tests: 100% pass, including "buddy cannot read weight". Revoke takes effect at once. | Designed in `training-next.md` §4; not built. Outsider sign-up closed. | Build `circles` plus rules tests; invite-code sign-up (CEO Q1). |
| **M9 Design (5%)** | Design critic score ≥ 9 on the U-9 checklist. Both owners say "feels like a native app" (≥ 9/10 in the user test). 60 fps on scroll and rest timer. Real icons only. | Dense old page under a phone layer. | Rebuild screens on the design system; motion pass; illustrated exercises. |

## 3. Complete feature list for a 10

Everything in `training-next.md` §2 (items 1–18) stays. Added items are marked **new**. Home: W = widget, S = sheet, A = app.

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| 1 | Auto progression (double, linear, %1RM, RPE) | W, S, A | Prefill on open; tick confirms | Own logs | M |
| 2 | Set types and RPE/RIR | W, S | Last type copied forward | Own | M |
| 3 | Supersets and circuits | W, S, A | Suggested after 3 repeats | Own | M |
| 4 | Exercise library with photos and how-to | S, A | Opens from any name | free-exercise-db, then own art | L |
| 5 | Equipment library and profiles | S, A | Place from Schedule block | Own list | M |
| 6 | Swap and pick | W, S | Ranked by readiness and equipment | Library | M |
| 7 | Estimated 1RM and strength score | A, S | Computed on save | Own logs | S |
| 8 | Apple Health Shortcuts bridge | A, W | Daily run; confirm | Apple Health | L |
| 9 | Strava, Withings, Oura, Polar, Fitbit, Garmin | A | Imports merge by time | Provider or aggregator | L |
| 10 | Buddy, group, trainer sharing | S, W, A | Invite code; one-tap accept | Own | L |
| 11 | Progress photos with compare | A, S | Monthly nudge | Camera | M |
| 12 | Programme library (15+ written by us, reviewed by a qualified coach) | A, S | Picks by equipment and days | Own | M |
| 13 | Generated "Quick workout" | W, S | From time, equipment, recovery | Own rules | M |
| 14 | Rest-end push; lock-screen timer and Watch logging | W | Push at rest end | FCM; native [N] | S; L [N] |
| 15 | Plate calc with owned plates | S | From profile | Profile | S |
| 16 | Body measurements and 7-day weight trend | A | From bridge | Bridge | S |
| 17 | CSV export in Strong's order | A | none | Own | S |
| 18 | **new** CSV import from Strong, Hevy, JEFIT | A | Maps names by AI or table | User file | S |
| 19 | **new** Warm-up generator as set rows | W | From first working weight | Own | S |
| 20 | **new** Deload and plateau detector with a plain reason | W, S | After 2 stalls or low readiness | Own | S |
| 21 | **new** Voice logging ("bench, 60 for 8") | W | Hands-free | Device speech | M |
| 22 | **new** Weekly summary and next-week plan, auto | A | Sunday | Own + AI | S |
| 23 | **new** Training together (live shared session, two phones) | W | Join by tap | Own | M |
| 24 | **new** Cost per session from Budget | A | Reads Budget | Budget | S |
| 25 | **new** Injury flag that removes moves from swaps | S | Set once | Own | S |
| 26 | **new** Apple Watch app (log sets, rest, heart rate) [N] | Watch | Logs without phone | HealthKit | L |
| 27 | **new** Live Activity and Dynamic Island rest timer [N] | Lock screen | Starts with set | ActivityKit | M |
| 28 | **new** Write workouts to Apple Health and Google Health Connect [N] | Native | After each session | HealthKit | M |
| 29 | **new** Offline-first library (cached for used moves) | A | Auto cache | Own | S |

## 4. Best-in-world choices

Costs per month. "est." = my planning figure; ask for quotes before promising. Cloud prices (Firebase) change; check the live price list.

| Hard part | Best choice | Why | Cost at 3 / 1,000 / 100,000 users | Licence |
|---|---|---|---|---|
| Exercise data | free-exercise-db for text and metadata, then our own edits | Free, 800+ moves, public domain per its README | $0 / $0 / $0 | Unlicense. Legal must confirm each photo's origin |
| Exercise visuals | Commissioned line art for the top 150 moves, then 300 | We own them; one style; no licence risk | one-time est. $4k–10k, then est. $5–20k for 300 | Work-for-hire contract |
| Exercise video (paid option) | MuscleWiki API or similar, only if a written licence allows in-app and offline use | Real demos at scale | est. $0 / $50–300 / $1k–5k (unverified; get a quote) | Quote needed |
| Health from iPhone | Shortcuts bridge now, native HealthKit later | Only route for a PWA | $0 / $0 / $0 plus function calls | Apple terms |
| Wearables and scales | One aggregator (Terra, Rook, Spike or Vital) for Garmin, Oura, Polar, Fitbit; direct OAuth for Strava and Withings | Garmin needs a business; Fitbit needs a security review; one contract is simpler | est. $0 / $200–1,000 / $15k–60k (aggregators bill per connected user; unverified) | DPA needed; Strava data is private-only |
| Push | Firebase Cloud Messaging; APNs in native | Free, already planned | $0 / $0 / $0 | – |
| Backend | Firebase Blaze (functions, Firestore, Storage) | Already in use | est. $0–2 / $20–80 / $3k–9k (mostly reads and images) | – |
| AI (progression text, swaps, quick workout) | A small Claude model behind rules; cache by exercise | Rules decide numbers; AI explains | est. $0.10 / $20–100 / $2k–10k | API terms |
| Native wrapper | Capacitor for the shell, Swift for Watch, widgets, Live Activity | Reuses the web core | Apple $99/yr, Google $25 once; est. 2–4 months of build | Apple and Google rules |
| Charts | Own SVG (no library) | Keeps the size budget | $0 | – |

## 5. Quality bar and tests

- **Golden tests (automated):** progression engine with 200 fixed histories (including break, deload, low readiness) must give fixed outputs. 1RM formulas. Warm-up ladder. Swap ranking. Health import de-duplication (same sample twice = one record).
- **Rules tests:** every sharing role against every data kind, 100% pass.
- **Chaos test:** 1,000 random kill, offline and two-device runs; zero lost sets.
- **Performance gate in CI:** size ≤ 80 KB, reads ≤ 20, LCP ≤ 1.5 s.
- **Accessibility gate:** contrast, 44 px targets, clipping at 10 widths, screen-reader names.
- **Real devices:** 3 iPhones on different iOS versions and 2 Android phones. Health bridge 7-day soak test (locked phone, Low Power, Focus on). Rest-end push timing in 20 runs.
- **Content review:** a qualified coach checks all programmes and the 150 how-to texts. Legal checks every media file's licence.
- **User test with both owners:** one week of real training each. Pass: all daily jobs ≤ 2 taps, no typed set, both rate every metric area ≥ 9, zero data loss.
- **Tap and time log:** an in-app test mode counts taps and seconds per job. We publish the table.

## 6. Risks that could stop a 10, and the fix

| Risk | Fix |
|---|---|
| PWA cannot read Health, run a Watch app or show Live Activities | Native wrapper is part of the plan, not optional, for M1 and M2 to reach 10 |
| Shortcuts bridge fails on a locked phone (unproven) | Soak test first; fall back to run-at-charge, then a manual Sync tap; native HealthKit is the real fix |
| Media licence uncertainty | Licence column per file; replace doubtful photos with our art before launch |
| Strava terms bar showing data to others | Mark "private source"; excluded from every share |
| Fitbit needs a security review; Garmin needs a business | Use an aggregator; budget review time |
| Wrong coaching advice or injury | "Suggestion, not medical advice"; hard caps on jumps; coach is responsible for their advice; no minors with coaches until Legal says |
| Size and reads budget | Lazy modules; gate in CI |
| Public repo | No body data or plans in `assets/` |

## 7. Questions for the CEO

1. **Native app timing.** Both M1 and M2 can only reach 10 with the native app (Health, Watch, Live Activity). Do we plan it as a must for launch, at about $99/yr plus 2–4 months of build?
2. **Aggregator.** May we pay an aggregator (est. up to $1,000 a month at 1,000 users) for Garmin, Oura, Polar and Fitbit rather than build each?
3. **Exercise art.** Approve a budget of about $4k–10k for our own illustrations of the top 150 moves?
