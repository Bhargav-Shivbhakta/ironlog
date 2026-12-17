# Training: what comes next

Written 2026-12-17 by the product manager. Inputs: CEO requests 2026-12-17, `ratings/training.md`, `ratings/market/training.md`, `design-system/core-jobs.md` §1, `architecture/17-automations*.md`, `DATA-MODEL.md` §3. Facts about outside services were checked on the pages named in §6. Anything not checked says "unverified".

Scale: S = under 3 days, M = 1–2 weeks, L = more. Effort is for one builder plus a verifier.

## 1. Verdict

- Today we score 5.5 (6.8 on paper after the redesign). Hevy and Alpha Progression score 7.2. We lose on the basic vocabulary of lifting: no demos, no supersets or set types, no real RPE, no 1RM, no auto weights, no Health sync.
- We win on everything around the gym: readiness, cardio, floor mode, diet and skin links, a partner view. No rival links training to food, sleep, chores or a household.
- Brutal summary: today it is a good private diary, not yet a good lifting app. The Must list below closes the gap on "log a set fast and know what to lift next". Without it, the links do not matter.

## 2. Missing, ranked

Rank is build order. "Where" = widget (W), sheet (S) or app screen (A).

| # | Feature | Why it matters | Where | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Auto progression**: the next session's weights and reps are prefilled. Rules first: double progression (hit top of rep range on all sets, add weight), %1RM, RPE target. Deload after 2 stalled sessions or low readiness. | Fitbod, Hevy Trainer and Alpha Pro do it. It removes the biggest typing job (every set). | W (set rows prefilled, one tap to confirm), S (why this weight), A (rule per exercise) | Prefill on opening a session. Tick = confirm. A weight change shows "+2.5 kg, you hit 3×10" | M | Must |
| 2 | **Set types and RPE/RIR**: warm-up, working, drop, failure; RPE 6–10 or RIR 0–4 per set. Keeps today's Easy/Good/Hard as a quick mode that maps to RPE. | Basic vocabulary; Strong, Hevy, Boostcamp, Alpha all have it. Progression needs real effort data. | W set row (type chip, RPE chips), S (type picker) | Warm-up sets generated from the first working weight (bar, 50 %, 70 %, 85 %). Last set's type and RPE copied forward | M | Must |
| 3 | **Supersets and circuits**: group 2–4 exercises; rest timer runs after the last one; floor mode steps through them in order. | Common in every leader; real programmes use them. | W (link icon on an exercise, grouped rows), S (group picker), A (programme editor) | Suggest a superset when two exercises were done back to back 3 times | M | Must |
| 4 | **Exercise library** with photos or demos and how-to steps (see §2b). Search, filter by muscle, equipment, level. | CEO request. Needed to learn a move or swap one. Fitbod 1,000+, Alpha 795 with video. | S (exercise card from any exercise name), A (Library screen) | Card opens from the exercise name in one tap. "Last time" and PR shown on the card | L | Must |
| 5 | **Equipment library and profiles** (see §2c): which equipment each place has (Home, Gym, Hotel). | CEO request. Makes swaps honest: no cable machine at home, no suggestion for it. | S (equipment checklist), A (Library tab) | Place chosen from the Schedule block location or the last place used. Confirm, do not pick | M | Must |
| 6 | **Pick and swap exercise**: swap button on any exercise. Shows 5 like-for-like options (same muscle and movement, available equipment, not hurting a flagged joint), best first. Choices: "Just today" or "Change the programme". | CEO request. Busy machine, no equipment, sore knee. Fitbod's best trick. | W (swap in the exercise menu), S (swap list with photo), A (programme editor) | The list is ranked by readiness, recent volume, equipment present. Swap keeps the sets and carries over the weight by a safe ratio | M | Must |
| 7 | **Estimated 1RM and strength score** per lift, with a chart. | The number lifters follow. Easy: we hold the logs. | A (Progress), S (exercise card) | Computed after every save. New 1RM shows in the PR toast | S | Must |
| 8 | **Health bridge, Apple Shortcuts** (see §2e): steps, sleep, weight, workouts arrive daily. | CEO request. Biggest typing job left after sets. | A (Connections), W (check-in prefilled "Confirm") | Daily run. Check-in opens prefilled; one tap Confirm | L | Must |
| 9 | **Cloud sign-ins**: Strava, Withings, Oura, Polar, Fitbit (Google Health API), Garmin (see §2e). | CEO request. Weight from the scale, sleep from the ring, runs from the watch. | A (Connections) | Imports arrive on their own; duplicates merged by time and type | L | Must (Strava, Withings first); Should (Oura, Polar, Fitbit); Later (Garmin) |
| 10 | **Sharing in Training** (see §4): gym buddy, group of up to 5, coach role with assign. | CEO request. | S (Share sheet), W (buddy line), A (Coach screen) | Invite by link or code; accepted with one tap | L | Must (buddy, coach); Should (group) |
| 11 | **Progress photos** (front, side, back) with side-by-side compare and a monthly nudge. | Strong has it; rows 20 in the rating. Photos are never shared by default (DATA-MODEL §3.1 rule 4). | A (Progress), S (compare) | Monthly nudge on the day set. Camera opens in one tap; date is automatic | M | Should |
| 12 | **Programme library**: 10–15 of our own written programmes (full body, upper/lower, push/pull/legs, 5×5, home dumbbells), each with the equipment it needs. | Boostcamp's strength. Starts a new user in under a minute. | A (Programmes), S (preview, "Use this") | Picks the programme that fits your equipment profile, days per week and readiness | M | Should |
| 13 | **Generated session** for today: if no plan fits (travel, 30 minutes), build one from equipment, time, recovery. | Fitbod core. We already hold recovery and readiness. | W (button "Quick workout"), S (preview and swap) | Built from a rules table; AI only polishes (§5) | M | Should |
| 14 | **Lock-screen timer and watch logging**: not possible in a PWA. Use a push notification when rest ends; build the core so a native wrapper can add Live Activities. | Row 31 and 21. Honest limit. | W rest pill | Push at rest end (Blaze plan already decided) | S (push), L (native, later) | Should (push); Later (native) |
| 15 | **Plate and warm-up improvements**: plate calc with the plates you own (equipment profile). | Small; uses #5. | S | Plates come from the profile | S | Should |
| 16 | **Records of body and measurements with trend**; weight trend as 7-day average. | Fits #8. | A | From bridge | S | Should |
| 17 | **Export**: CSV in Strong's column order, so lifters can import and leave. | Trust. We have backup already. | A | none | S | Later |
| 18 | Social feed, leaderboards across strangers | Hevy's feed. Needs moderation and a public layer. Not wanted for a private household product. | – | – | – | Won't (group of 5 replaces it) |

### 2b. Exercise library: sources, licence, cost

Goal: about 800 exercises, each with: name, aliases, primary and secondary muscles, equipment, level, movement type (push/pull/hinge/squat/carry/core/cardio), 2 photos or one loop, 4–8 how-to steps, 2–3 common mistakes, tips, a "swap with" list. Steps and mistakes are stored in our own words.

| Option | What you get | Licence | Cost | Verdict |
|---|---|---|---|---|
| **free-exercise-db** (GitHub, `yuhonas`) | 800+ exercises as JSON, 2 still photos each, instructions, muscles, equipment, level | Unlicense (public domain), checked on its README | Free; we host the files ourselves (about 2,600 files; host on GitHub Pages or Firebase Storage) | **Start here** for text, muscles and equipment. Risk: the README says public domain but I could not verify where each photo came from. Legal must confirm before launch; if in doubt, replace the photos with our own (below) |
| **wger** (open source workout manager and public API) | Exercises in many languages, muscles, equipment, images | Code is AGPL-3.0; exercise data is Creative Commons, **licence given per entry** (wger README). Most such data is share-alike, so we would owe credit and must keep the data open | Free | **Use only as a cross-check or for translations.** Per-entry licence checking is more work than it saves. Do not copy its code (AGPL) |
| **ExerciseDB** and similar hosted APIs (RapidAPI, 1,300+ exercises with GIFs) | GIF demos | Unverified. Terms differ by plan; GIF ownership is unclear in the listings I saw | Unverified; paid tiers by request count | **Do not build on it** until we read the terms and see who owns the GIFs |
| **MuscleWiki API** | Video demos, many exercises | Unverified. Commercial API, paid | Unverified | A candidate for a licensed video layer later. Ask for a quote and a written licence for in-app display and offline caching |
| **Our own illustrations** (commissioned line art, 2 poses per move, one style) | Full control; matches the design system; no licence risk | We own it (work-for-hire contract) | Estimate only: a freelance illustrator at a few dollars to tens of dollars per image; 300 core moves × 2 poses is a four-figure project. Get 3 quotes | **Do for the 100–150 most used moves** after launch, then widen |
| **Our own short loops** (filmed by us or the household, phone camera, plain background) | Real demos, 5–10 s, muted | We own it (people filmed sign a release) | Time plus a trainer if we want correct form. Free otherwise | Good for the top 30. Needs a qualified person to check form |
| **Wikimedia Commons** photos of equipment | Only for the equipment library | Each file has its own licence (CC0, CC-BY, CC-BY-SA); attribution needed | Free | Use CC0 and CC-BY only, record author per file |

Plan: Phase 1 free-exercise-db (text, muscles, equipment, photos once Legal agrees) plus our own edits. Phase 2 our illustrations for the top 150. Phase 3 licensed video, only if the paid app earns it.

Storage: ship the index (name, muscles, equipment, id) in one small JSON of about 100 KB; fetch the card details and images when opened; cache what you have used for offline. Never load 800 images up front (the app already fails the size budget, PERFORMANCE.md).

### 2c. Equipment library

- About 40 items: barbell, EZ bar, dumbbells, kettlebell, bench (flat, incline), squat rack, pull-up bar, cable stack, lat pulldown, leg press, smith machine, resistance bands, TRX, rowing machine, treadmill, bike, sled, plates, and so on.
- Each item: a name, photo or icon, what it trains, 3 usage steps, a safety line, and the exercises that use it.
- **Profiles**: "Home", "Gym", "Hotel/travel", each a checklist. One profile is active. Swaps, generated sessions and the plate calculator only use what the profile has.
- Source: our own list and icons, photos from Wikimedia (CC0 or CC-BY only). No licensed dataset needed.
- Link: the "Gym" profile attaches to the Gym block in Schedule; "Home" to home blocks.
- Link to Budget and Grocery: "Buy list" for equipment (not food) is a plain list in Notes. Later.

### 2d. Auto progression in detail

1. Per exercise a **rule**: double progression (default), linear (+x each session), %1RM wave, or RPE-based. Default for beginners: double progression.
2. **Input**: the last 3 sessions of that exercise, set types (warm-ups never count), RPE, and readiness.
3. **Output**: weight and reps for each working set, a one-line reason ("You did 3×10 at the top of the range. Add 2.5 kg.").
4. **Safety**: never more than a set jump per session (cap 5 % or one plate step); after a break of 2+ weeks, start at 90 %; if readiness is Recovery, hold weights, drop one set; if the Diet app is in a calorie deficit, do not add weight twice in a row. All limits are numbers in code, and the person can switch auto progression off per exercise.
5. **Honest copy**: "Suggestion, not medical advice. Stop if it hurts."
6. Works without AI. AI may explain or tune the rule (§5).

### 2e. Health bridge and cloud sign-ins

**Apple Shortcuts bridge (CEO request: build a test shortcut and prove it on a real iPhone before we promise it)**

- How it works: we publish a ready-made shortcut. The person adds it once (from an iCloud link on a page in the app), adds one personal automation "every day at 06:30", and turns off "Ask before running". It reads steps, sleep, body weight and workouts from Apple Health with the Find Health Samples action, and sends them with Get Contents of URL (POST, JSON) to a Cloud Function.
- Server: HTTPS function `healthIngest`. Each person has a long random **bridge token** in the shortcut, stored hashed, shown once, revocable in one tap. It can only write health samples for that person. It is not a Firebase login, because Shortcuts cannot do our sign-in.
- Data: steps (day total), sleep (start, end, asleep minutes), weight (last value), workouts (type, start, minutes, energy, average heart rate if present). Each record has the sample id from Health so a second run never duplicates.
- Rules: rate limit per token, size cap, schema check, reject anything else. Logs keep ids and counts only (SECURITY F6). Nothing from this feed is shown to buddy, group or coach unless the person turns that category on.
- Unproven, must test on real devices before we promise: does the automation run with the phone locked? Is Health data readable while locked (iOS protects it, so it may fail)? Behaviour in Low Power Mode and Focus. Whether "Run Immediately" is available on the person's iOS version. How many days it can fetch in one run. We need 3 real iPhones on different iOS versions and a 7-day soak test.
- Fallback if locked-phone reads fail: the automation fires "when I open the Home Hub app" or "when I charge the phone at night" (usually unlocked or readable). If it still fails: a manual "Sync now" shortcut on the home screen; and the typed check-in stays.
- PWA limit: a web app cannot read Apple Health at all. The native wrapper (later) replaces the shortcut with live HealthKit sync.

**Cloud sign-ins**

| Service | What we checked | Needs | Notes |
|---|---|---|---|
| **Strava** | Strava's API update says third-party apps can no longer show a person's Strava data to anyone but that person (support.strava.com) | OAuth, developer app registration | Imported Strava workouts must be **hidden from buddy, group, coach and the partner view**. Mark them "private source" in the data. Rate limits and a review for apps with many users: check before launch (unverified) |
| **Fitbit** | The Fitbit Web API stops working on 2 Nov 2026 (HTTP 410); the Google Health API replaces it. All its scopes are "Restricted", which needs a privacy and security review. Personal Google accounts only; Workspace accounts cannot authorise (developers.google.com/health/about) | Google OAuth, security review | Do **not** build against the old Fitbit Web API. The review has a cost and lead time; ask Legal and Security (SEC team) first |
| **Garmin** | The developer programme is for **business use only**; approval within about 2 business days after a request; typical integration 1–4 weeks; no licence fee, but some metrics may need a fee (developer.garmin.com FAQ) | A registered business and approval | Not possible as a private hobby project. Either register a business, or go through an aggregator that already holds the approval. **Later** |
| **Oura** | Not checked on a page this session. From memory: OAuth2 API, personal tokens retired. Unverified | OAuth2 | Verify before planning |
| **Withings** | Not checked. From memory: free developer account, OAuth2, scale, blood pressure, sleep. Unverified | OAuth2 | Verify terms. A good first source for weight |
| **Polar** | Not checked. From memory: AccessLink, free, OAuth2. Unverified | OAuth2 | Verify terms |

Alternative: one aggregator (Terra, Rook, Spike, Vital and similar) gives all of these behind one contract and holds the vendor approvals. Cost is per connected user per month (unverified; ask for quotes). Trade-off: one more company sees health data, so it needs a processing agreement and a line in the privacy policy.

Server rules for every provider: tokens are stored only on the server (Secret Manager or an encrypted server-only collection); refresh tokens never reach the browser; one "Disconnect and delete imported data" button per service; webhooks where the provider has them, a daily poll where not; each imported item keeps its source and a "from Garmin" tag; the person chooses which source wins for weight, sleep and steps when two disagree.

## 3. What we do differently

1. **Readiness that really moves the workout.** Sleep (from Health or a ring), last night's water, yesterday's volume and the Diet app's deficit set today's weights: "Slept 5 h, deficit week: weights held, one set dropped." No rival sees sleep, food and training together.
2. **Training day changes the whole house.** A heavy leg day raises Diet's calories and protein (AUT-040), moves Chores' heavy jobs to the partner or tomorrow (new), shifts the Skin routine to the workout variant (AUT-043), adds a post-workout meal to Grocery's list when the fridge is short.
3. **Equipment profile drives everything.** Swaps, generated sessions and the plate calculator know what is in your garage or your gym, and the Schedule block location picks the profile on its own.
4. **Two-person progression.** The partner view shows both people's lifts side by side without leaking numbers: "Anusha's squat is up 5 %, yours 3 %", with weights hidden unless she allows them. A shared "Train together" session lets two people log on one plan at the same time on two phones.
5. **Money-aware.** Gym or class fees from Budget are shown next to sessions attended ("cost per session this month"), a plain way to see if a membership is worth it.
6. **Coach that works inside a household app.** A coach can assign a week and see adherence; the same assignment also lands in Schedule and Diet targets, if the person agrees, so no one has to copy a plan by hand.

## 4. Sharing inside Training

Today's household levels stay (Not shared, Can view, Can view and edit, per kind; DATA-MODEL §3.1). This adds three circles **limited to Training**. Being in one never shows anything from Diet, Skin, Budget, Chores, Pledge or Schedule.

| Role | Who | Can see | Can do | Cannot |
|---|---|---|---|---|
| **Partner** (household) | The other person | Per household levels | As today | – |
| **Gym buddy** | One person, both agree (mutual) | Workouts you pick: dates, exercises, sets, PRs, streak. Weights only if you allow | Join a shared live session ("Train together"), cheer, copy a workout into their plan | Edit your plan; see body, check-in, photos, diet, sleep |
| **Group** (2–5 including you) | Friends or a gym club | Streak and sessions this week, challenge standings, PR badges you share | Start a challenge (most sessions, most volume as a percent of own best), post a thumbs-up | See anyone's weights, body data, or imports from Strava |
| **Coach** | One or more trainers; one person can coach many athletes | Only the categories the athlete ticks: plan, logged workouts, effort/RPE, check-in energy and soreness, optional body weight and photos (off by default) | **Assign** a programme or a week; comment on a workout; change targets in the plan the athlete accepted; see adherence | See Health imports, Strava data, or Diet, Skin and Budget unless explicitly added; delete history |

How it works:

- **One Share sheet** in Training: rows Partner, Buddy, Group, Coach. Each row opens: who, what is shared (toggle per category), since when, "Stop sharing" (immediate, live; past comments stay with the author).
- **Invites**: a link or a 6-character code that expires in 7 days and works once. The existing `invites` collection and Cloud Function pattern is reused (DATA-MODEL §3.2). The person accepts on a card that says exactly what will be shared. The athlete always starts the share; a coach can also request, and the athlete approves.
- **Coach assignments** arrive as "From coach" workouts in the plan, marked as such. The athlete taps Accept, Change or Decline. Edits by the coach appear in the change history (`changes`, DATA-MODEL §3.2) with name and time. The athlete can undo.
- **Privacy defaults**: nothing is shared until chosen. Body weight, photos, check-in notes and Health imports are off by default and are separate toggles. Strava-sourced data can never be shared (Strava terms). Every share shows its "last viewed by" line. Leaving a circle removes the other side's access at once.
- **Data model**: a new `circles/{id}` document (`kind`: buddy, group, coach; `members` with roles; `scopes`). A small `data/sharing.js` extension answers "can X see kind K of person P". Rules read the circle through one `get()`. Cap of 5 keeps rules and reads cheap. Needs rules tests before launch (T-108 pattern).
- **Accounts**: today sign-up is closed and the CEO creates accounts (SECURITY §4.2). Buddies, groups and coaches outside the household need their own accounts. See open question 1.
- **Coach notes**: minors. A coach for anyone under 18 is blocked until Legal decides. An adult coach cannot see a minor's data.

Same model for other apps later (§4 of the Pledge doc reuses `circles`).

## 5. AI

Included in the paid app (the plan in `architecture/10-ai.md`: small model, rules first, laptop and connector fallbacks).

- Writes **why** a weight was suggested; explains the swap choice; summarises a week ("3 of 4 sessions, squat up, sleep low on Thursday").
- Builds a **Quick workout** and a **programme** from equipment, time, goal and recovery, then the rules engine checks the sets, rep ranges and volume limits before it is shown. The AI never sets a weight alone.
- Reads a coach's free-text note and turns it into a plan draft the coach confirms.
- Cleans up exercise names when importing from another app's CSV.
- **No AI**: everything works from rules. Progression, swaps (ranked by muscle, movement and equipment), warm-ups, generated sessions from templates, and the weekly summary from a fixed sentence template.
- Limits: no diagnosis, no injury or medication advice; every screen keeps "estimates, not medical advice" (LEG-007, architecture/10-ai §10.6). Health values go to the model only after the person turns AI on.

## 6. Risks and limits

- **PWA**: cannot read Apple Health, no Watch app, no Live Activities, background sync is weak on iOS, web push needs the app added to the Home Screen. All of this is solved only by the later native wrapper. The brief for that wrapper: keep the core free of browser-only code.
- **Photos and videos**: a "public domain" label is not proof. Keep a licence column for every media file (source, author, licence, date checked). No hotlinking to third-party hosts. Wikimedia items need credit.
- **AGPL**: do not copy wger code or data into our repo without Legal. The repo is public, so any AGPL mix would also oblige us to publish more.
- **Strava**: terms bar showing a person's data to others. Our sharing must exclude it. Rate limits and review before more than a few users (unverified).
- **Fitbit**: the old API is gone since 2 Nov 2026. Google Health API needs a security review (restricted scopes). Budget time and money.
- **Garmin**: business only. Not available as a hobby app.
- **Health data**: App Store rules and state laws treat it as sensitive. Needs explicit consent, a privacy policy, a delete-my-data button, no use for ads, and Legal's review (LEGAL.md; the lawyer review is flagged as required there). A coach seeing data is the person's own choice and must be logged.
- **Medical and safety claims**: no "will fix your back". Progression copy is a suggestion. Add a short "talk to a doctor" line in onboarding and for injury flags. Coach role: the coach, not us, is responsible for advice; the terms must say so.
- **Public repo**: the programme tables and plans that exist in `assets/` hold real people's body numbers (LEGAL.md). They must be removed before we add shared data. No weights in any example in these docs.
- **Reads and speed**: Training already makes 28 reads on an empty database (budget 20). Library, coach views and group feeds must load on demand.
- **Cost**: Cloud Functions, Storage for photos and exercise images, and any aggregator or licensed video are the only new running costs. Put real numbers in the pricing work before promising.

## 7. Open questions for the CEO

1. **Accounts for outsiders.** Buddies, groups and a coach need their own sign-in, but sign-up is closed today. May we open sign-up by invite code only (no public sign-up)? And is a buddy's account free, with the paid plan only for the person who owns the programme?
2. **Exercise media.** Start with the free public-domain dataset (text and photos, Legal to confirm the photos), then pay for our own illustrations for the top 150 moves? Or hold the library until we have a licensed video source?
3. **Garmin and Strava.** Garmin needs a registered business, and Strava data can never be shown to buddies or coaches. Accept both limits, and use one aggregator for Garmin, Oura, Polar and Fitbit if its price is fine?
