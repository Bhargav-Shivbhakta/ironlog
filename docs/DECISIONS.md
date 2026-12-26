# Decision log

Newest first. Each entry gives the decision, why, and where it lives in the code.

## 2026-12-26 CEO: no phone number; email-link confirmation for launch; optional passkey or authenticator 2-step after launch
- Wrenna collects **no phone number** and sends **no SMS**. Confirming an email stays a **link** (Firebase's), not a typed code.
- After launch: **optional** 2-step sign-in with a **passkey or an authenticator app** (BOARD AC-9). SMS is ruled out (cost per message, SIM-swap risk, more personal data).
- Why and the options weighed: docs/ACCOUNTS.md §11 and §15.

## 2026-12-26 Builder: accounts and sign-in pass (docs/ACCOUNTS.md)
- **Passwords: 10 characters at least** (was 8), on sign-up, the reset page and Change password (`core/identity/auth-errors.js` MIN_PASSWORD), plus the console's password policy where set (`validatePassword`).
- **One message table for every auth error** (`core/identity/auth-errors.js`): on sign-in a wrong password, an unknown email and a disabled account read the same, so no message reveals whether an email has an account.
- **Our own page for the email links** (`doors/auth-action.js`, opened by `doors/door.js` when the address has `oobCode`), replacing Firebase's default page once the console's action URL points at the app (RELEASE-BROWSER step 13).
- **Change email and change password** in Settings → Account (re-authentication first; the email changes only when the link to the new address is opened). **Resend confirmation** waits a minute between sends.
- **Sign-out with unsent changes asks first** (`doors/unsent.js`): "Yes, wait" (and Escape) sends them, then signs out; only "Sign out and lose them" drops them. **Delete account offers the data first** (`features/settings/delete-offer.js`). **The sign-up IP counter moved to `ipLimits/`** (TTL 2 days); `limits/ip_*` never expired. The privacy draft now states all ten points ACCOUNTS.md §14 listed (lead's request, 2026-12-26).

## 2026-12-25 CEO: two plans, no trial, no refunds, Wren in actions, household shares, 70 % floor

1. **Two plans, each with all 14 apps.** No free plan, no single-app plans. Personal (1 person) $9.99 a month or $79.99 a year; Household (up to 6 people) $14.99 a month or $119.99 a year. **Founding** offer for waitlist addresses: $59.99 a year Personal, $89.99 a year Household, locked while they stay subscribed. Code: `functions/config/plans.js` `PLANS`, `PRODUCTS` (six product keys, each granting bundles b, d and h, so the rules and the entitlement system are unchanged); `billing/entitlements.js` (only a Household product covers other members, up to 5 besides the payer); founding: `billing/checkout.js` `startCheckout` puts the founding price on a Paddle checkout only for a verified email that is on the waitlist, once per address; a founding price seen on a subscription not made that way is logged (`founding.unlisted`) for review. Owner grants keep working (Household caps, scale 1).
2. **No free trial.** `TRIAL = null`; `startTrial` answers `feature.off`. The landing gets **Try the demo**: `app/?demo=1`, the real app on sample data, memory only, never Firebase (`app/config.js`).
3. **No refunds** except where the law requires: an EU/UK checkout tick box "Start now; I lose my 14-day right to cancel" (kept in `users/{uid}/account/consent.withdrawalWaiver`), and Apple/Google refunds, which the stores handle. Cancelling stops the next charge; access runs to the end of the paid period. `app/legal/refunds.html`, `terms.html` §6, marked "draft, lawyer to review".
4. **Wren allowance in actions**, hard dollar caps behind it: a quick job 1, a photo read 3, a big plan 15 (the Sonnet tasks: schedule.planWeek, diet.mealPlan, training.programme, onboarding.starter, skin.compare, skin.face; `functions/ai/tasks*.js` read the weights from `WREN.weights`). Personal 400 actions/month, $1.00; Household 600 shared, $1.50; voice $0.50 / $0.75 (minutes = dollar cap / `VOICE.usdPerUnit`); at most 60 actions a person a day. Over the allowance the door answers the rules version with a plain `message` ("…This was done without Wren."). Automations never count: an automation's own task (`WREN.autoTasks`, today AUT-051) spends no actions, at most 10 a day, still inside the dollar cap.
5. **Per-person shares in a household** (new). The owner sets each member's share of the 600 in Settings › Wren with chips 0, 50, 100, 200, 300, "All that's left". Defaults: adults split the pool evenly, a child 50, view-only members and helpers 0. The fixed shares never pass the pool. Enforced in `functions/ai/door.js` through `lib/limit.js reserve` (person and pool in one transaction); only the owner may change shares (`setWrenShares` checks `households/{hid}.createdBy`; `firestore.rules` lets no client write `households/{hid}/wren/*`).
6. **At least 70 % profit in the worst case on every plan**: `functions/test/plans-margin.test.js` computes it from config (Paddle 5 % + $0.50 a charge or Apple/Google 15 %, every cap maxed, Firestore and storage at their ceiling for every seat, support $0.20) and fails below 70 %.

**Builder's reading, for the CEO to confirm:**
- Voice is a separate cap from the Wren cap, and the worst case adds both. With that, the CEO's monthly caps hold exactly on the web (Paddle); a plan bought through Apple or Google (15 %) and the yearly and founding prices need smaller **dollar** caps to stay at 70 %: `CAP_SCALE` in `config/plans.js` (Personal: Apple/Google monthly ×0.8, yearly web ×0.85, yearly store ×0.45, founding ×0.6; Household: Apple/Google monthly ×0.65, yearly web ×0.75, yearly store ×0.3, founding ×0.45). The action allowance is the same on every channel. Alternatives: higher store prices, or treating voice as part of the Wren cap.
- Firestore has no per-person quota in the code. The worst case uses a ceiling of 60,000 reads, 12,000 writes and 0.2 GiB a person a month (`COSTS.firestorePerson`). If real use is higher, the margin test must be re-run with measured numbers.
- The household is still limited to 2 members by the sharing model (`functions/config/sharing.js` `LIMITS.household`). Billing covers up to 6; raising the member limit is a separate sharing change.

## 2026-12-22 Lead: only the named supporter or referee answers a pledge, with view only too
Same principle as "assignee may tick". A household partner named on a shared pledge may write only `reply` and `claimReply` (each signed with `replyBy` / `claimReplyBy`) on that pledge's `pledgeShares` record, at view or edit: no other field, no other pledge, and nobody else at any level. The owner's app applies an answer only when the named person signed it. Code: `firestore.rules` `pledgeReplier`, `data/sharing-levels.js` `createPermit`.

## 2026-12-21 CEO: copy the owners' old Training programme and Skin routine into the new app
The copier turns each owner's old programme and skin routine into their own private plan in the new app. The personal content never enters the public repo: it is read at copy time from the owners' private data (users/{uid}/apps/hub/data/plan and .../personal, or the live seed the old app loads), never written into files.

## 2026-12-21 CEO: old Hub voice and Quick add save straight into the new app
For a released app, the old Hub's voice "add task", voice "complete chore" and the title-bar Quick add write directly into the new app's data (not the old data).

## 2026-12-21 CEO: old Hub widgets for released apps are hidden; stray budget.html deleted
Once an app is released, its widget in the old Home Hub is hidden (the new app replaces it). The unlinked root budget.html is deleted.

## 2026-12-21 CEO: Schedule P-1 list approved
All five "Not ported" items in features/schedule/README.md are OK (chore list/streak → Chores; Skin plan and task storage → Skin/To-Do; fixed owner routines/profile picker → routines anyone sets; panel collapse memory, own focus timer → Clock, alarm loop → reminders; Saturday swap → alternate weeks).

## 2026-12-21 CEO: four answers
- Clock M footer (one row for running timers/focus): OK.
- Clock world map: tap adds the nearest city at once, with Undo.
- Chores CHR-114 "reset to demo data": dropped (P-1, CEO).
- Old Hub: no "Try the new" row. A released app directly replaces the old one: in the current Home Hub, opening that app (tile, widget, link) opens the new app. Rollback = take it off the RELEASED list.

## 2026-12-18 CEO: release each app as soon as it passes; Firestore is nam5
Asked 20:40 PT. Each app goes live for the owners as soon as it passes its fresh verifier; the old Home Hub stays as the fallback until all 13 are in. Firestore database: nam5 (US multi-region); functions run in us-central1.

## 2026-12-18 CEO: household partners are view-only by default (replaces DATA-MODEL R-9 default)
Asked 19:00 PT, CEO: "I agree!". Joining a household gives the partner **view** on shareable kinds by default; **edit** is granted per app by the owner (one switch per app in sharing settings), and can be taken back. Money and body data follow the same rule (and body data stays owner-only where the security review says so). Existing two-owner households keep what they have today, migrated as explicit per-app edit grants, so nothing changes for them.

## 2026-12-18 CTO: Clock CLK-001..003 and 008 move to the shell
Sign-in, "who is this", the Hub nav bar and the theme switch are not dropped: the new shell owns them for every app (core/identity, features/app.js, looks). Clock no longer draws its own. Nothing is lost (P-1).

## 2026-12-17 CTO: chore helper ticks
A helper without an account ticks through a signed, rate-limited callable (`choreHelperTick`, token checked, link not expired or revoked). The tick lands as a pending tick on the household's chore; a household member confirms it with one tap (or it auto-confirms after 24 h if the household turns that on). Helpers can never edit, delete or read anything beyond the page.

## 2026-12-13

- **Allergies shared for safe shared meals** (CTO, 2026-12-17): in Diet setup each person is asked once, plainly, "Share your allergies with your household so shared meals stay safe?" (default Yes, can be changed any time). If yes, household members (not circles) see the allergy list only (names and strength, no other health data) inside Cook together, meal plans and Grocery. If no, shared meals ask that person to confirm each meal.
- **Server choices** (CTO, 2026-12-17): `healthIngest` is a public endpoint (exception to F-2) for the Apple Shortcut health bridge: a per-person revocable token, strict rate limit, schema validation, no App Check (Shortcuts cannot send it). Paddle webhook tolerance is 5 seconds (Paddle's docs; stricter than the 5 minutes first written). Account deletion waits 14 days; 'Delete now' needs a sign-in within 10 minutes. Functions region follows the Firestore database region.
- **Everything built; only keys and toggles left** (CEO, 2026-12-17): every feature in the 10 plans is built completely, including bank link, health aggregator, food database, receipt reading, all AI, full sync and push. Outside services are full adapters written to each provider's official docs, server-side only (keys in Secret Manager), tested against the providers' published sample responses and error cases, behind a settings toggle that is off until the key is added. Each is marked 'built, not tested live' until its first live call; switching on includes a one-click live test. Plaid sandbox is used as soon as a free sandbox key exists.
- **Never wait on the CEO** (CEO, 2026-12-17): when a mockup or question is waiting for his answer, keep going with the next work (the next mockup, the next stage) and collect open questions for him in one place; only a decision that cannot be undone stops the work.
- **Security choices** (CEO, 2026-12-17, "choose the options with the most security"; details in docs/product/ceo-requests-2026-12-17.md): locked notes and skin photos end-to-end encrypted by default with a recovery key; rooted or failed-integrity Android phones get paid features only in the web app; passkeys first plus Sign in with Apple, email and password as a fallback with two-factor (RULES K-8 to amend); revenue from subscriptions only, no ads, no data selling; paid features checked on the server every time (docs/security/ENTITLEMENTS.md); minimum age 18.
- **Rules gate** (CEO approved, 2026-12-17): every rule in docs/RULES-MAP.md has a checker; tools/check/rules-check.js runs before every push and in CI. The bar is not lowered: new code must pass every rule; the old app's debt (A-2, C-1, D-2, K-5, K-6, U-2 above the 2026-12-13 baseline) is retired as each app is rebuilt, not by refreshing the baseline. Rules auditor, Security reviewer and Compliance reviewer gates added to TEAM.md.
- **Insights approved; full go on the Body slice** (CEO, 2026-12-17, "good about the insights mockup, and you have full go from me"): design/analytics-mockup.html is the approved insight design (plain advice first, numbers behind Why?, comparison tables, custom insights). The Diet setup mockup (design/diet-setup.html) is approved with the open wording and icon fixes. The team builds stages B3 to B8 without waiting for further OKs; the CEO still sees any new layout before it ships and does the B8 check.
- **Energy card: deficit first** (CEO, 2026-12-17): the card opens with 'Deficit today' (or 'Surplus today') as the big number, with on-track status vs the goal, and the deficit drawn as the dashed gap after the Food eaten bar, labelled with its number; the sum is written out under the bars. The breakdown rows below stay.
- **Energy card: split in plain words** (CEO, 2026-12-17): headline answers 'am I on track?' (e.g. 'On track: 711 kcal under today' + one line vs the goal). Two bars on one scale: Energy used = Body at rest (BMR) + Moving around (daily activity, with steps) + Workouts, in three shades of Training green; Food eaten in Diet orange. Below, one row per part with its number and an info tap that explains it in one sentence. No jargon (no BMR, NEAT, TDEE on screen). 'All numbers are estimates.' The small Today widget keeps the two rings; the card is the tap-through.
- **Cross-app numbers wear their source app's colour and icon** (CEO, 2026-12-17, "works"): any number shown outside its own app uses that app's colour for the number and icon (e.g. Diet orange for eaten, Training green for burned), with the label always present so colour is never the only cue. Layout stays compact: no tinted boxes per number. First use: the Energy card (two rings: eaten outside, burned inside; headline '711 kcal under today'; four numbers in two compact columns), shown in Training and Diet. To add to design/kit.
- **Training clean-up** (CEO, 2026-12-17, rule P-1): dropped: the Tuesday/Saturday rest score, the old floor mode (Guided mode has all its features), the Water and Diet tabs inside Training (they live in their own apps; links stay), the 'Weight down' medal, and the old on-device backup format (old backups are imported once at migration; only the new format is written). The weekly tonnage, split and muscle radar charts merge into one chart with three views. Kept: the energy ring's Eaten / Deficit, and hand-typed watch cardio fields for people who cannot sync (remove once the App Store iPhone app syncs Apple Health). CEO also: in-app analytics are weak in every app today and must be rebuilt.
- **Retired: Panchang features in Calendar** (CEO, 2026-12-17, "they were for personal use"): tithi per day (CAL-090), festivals (CAL-091), auspicious timing (CAL-092) and their filter toggles (CAL-093) are not part of the public app. The 2027 festival data work is stopped. The current personal app keeps them until the new Calendar replaces it.
- **Training uses the same colour scheme as every other app** (CEO, 2026-12-16). This replaces "only Training dark": Training follows the chosen theme (Quiet precision, Almanac or Daylight) like the other apps, with its own green accent (light: #5DB800, text-safe #397E00, graphics #509E00). No forced dark theme anywhere. (A dark mode for all apps, if ever wanted, would be a separate decision.)
- **Automation answers** (CEO, 2026-12-16): **bring your own AI**: users can enter their own Claude API key in the app (stored encrypted server-side only); every error is handled with a clear message (invalid key, out of credit, rate-limited, model unavailable); when their key's limits are used up, the app keeps working without AI, or offers our AI subscription. Money automations (bill ticked = paid, trip = spending): automatic for the two of us, **ask first** for new users. Fair chore rotation: either person can turn it on, **both must agree**. Appearance controls (glass colour/blur, wallpapers, night mode): CEO asked what exists now; pending.
- **Retired** (CEO, 2026-12-16): the laptop "Classic look" switch (WID-014; replaced by the three themes), the app list loaded from GitHub (HUB-102; replaced by a fixed list per release), and the Checklists app (its jobs live in Notes and lists). **Personal AI key: kept for the CEO's account**, and a "bring your own AI" option is proposed for users (own Claude key or the Claude connector); details to settle. Automation map and placing every unhomed feature: approved.
- **Efficiency plan** (CEO, 2026-12-16): same quality bar, far less time and tokens. (1) Close the design phase lean: remaining reviews fix blockers only; polish goes to `docs/design-system/polish-backlog.md` and is fixed once in the real build. (2) One shared kit (sheet, toast, widget frame and sizes, menus) built and reviewed once. (3) One check command (`tools/test/ui-check.js`): contrast, overlaps, sizes, sideways scroll, JS errors, toast rules, real-click jobs; builders must pass it before handover. (4) Models: Sonnet builds, Opus reviews and makes design calls, Haiku runs checks. (5) 3–4 agents at a time, paced to the usage window. (6) Small files, read in parts.
- **Widget sheets approved** (CEO, 2026-12-15, "looks and feels premium"): any app job a widget can't show directly opens as a sheet that slides up over Today (grabber, swipe down to close, Today stays underneath). This is how each widget reaches 100% of its app's core jobs.
- **Widgets run the whole day** (CEO, 2026-12-15, from docs/design-system/widget-coverage.md): all top-10 additions approved: To-Do row menu + task sheet; Diet real log sheet (search, recent, saved, quick numbers) + pick meal option and amount; Training check-in sheet (S/M/L); Schedule block sheet + Today/Tomorrow; Up next ticks; Grocery add field, "running out: add all", finish trip; Calendar event details (edit, delete, link) + reminder/birthday types; Budget Mine/Shared, who paid, Settle all on L; Clock timers tab + pause/end focus; Chores Later menu + chore sheet (pass to partner, can't do it, done with note, steps, supplies). Lost items come back: Diet "Add to my list", 30-day water chart, all pledges in one widget. **Laptop gets wide 8×4 and tall 4×8 widget sizes.** **Clarified by the CEO the same evening: the target is 100% of each app's core jobs** (everything the app was built for) from its widget, directly or through a sheet opened from it; only setup/configuration and deep history may stay in the full app. The list of core jobs per app is in docs/design-system/core-jobs.md (to be written and approved).
- **Character banners: CEO only** (CEO, 2026-12-15): the film/TV character banners stay for Bhargav's own account only, never for other users. To keep the public product clean (G-3, LEG-001): they leave the public code and become his private uploaded banners in his own account storage; public users only get the original themes' banners. **Clock and Calendar are free with Today** (CEO, 2026-12-15).
- **Three themes from day 1** (CEO, 2026-12-14): Quiet precision, Almanac and Daylight are all built from the start as themes of one design system (one set of components and behaviour, three skins), chosen in Settings > Appearance and offered during onboarding. **They must look exactly as shown** in `design/directions.html` (critic-passed revision 2, commit ccd1715): that file is the visual reference spec; any change needs the CEO's OK. The signature banners (day thread, sun arc, sky) are banner styles. Training keeps its dark look in each theme. Every screen passes the design critic in all three themes (U-9). Default theme for first open and screenshots: Quiet precision until the CEO says otherwise; new users pick in onboarding.
- **Our own identity, not an Apple copy** (CEO, 2026-12-14): the Apple-style screens read as "a cheap copy of Apple". Keep native behaviour and quality, but give Home Hub its own premium identity and craft. Reference: **Things 3**. Next: three distinct visual directions (Calm precision, Warm editorial, Luminous depth) for the CEO to pick; banner art and identity work wait for that choice.
- **Today mockup rejected on quality** (CEO, 2026-12-14): not acceptable for a paid product. Redo at Apple-app level: premium abstract wallpaper-style banner art (no cartoon scenes), iOS 26 capsule buttons (white on accent, never black on blue), **no wiggle in edit mode**, nothing overlapping (badges, ring numbers), phone tab bar **Today · Apps · Settings** with Search as the round button on the right.
- **Today direction** (CEO, 2026-12-14): widgets are the heart of Home Hub: the CEO does most app work from them, so every widget keeps all its features (docs/features/widgets.md, 308 rows) and may be upgraded, simplified or given new features. The fake phone home screen is retired for good. The banner gets updated. All proposed Today ideas go into mockups to judge: living banner + Now card, day rings, Smart Stack, Ask or add bar, partner strip, evening review + tomorrow, iPhone-style edit mode, phone tab bar (Today, Apps, Search, You).
- **Roles:** Bhargav is the CEO, Claude (the main session, program lead) is the CTO. "Owner" in older docs means the CEO.
- **Rings and progress bars use a deeper shade** (owner, 2026-12-14, "deeper for sure"): every ring, bar and other graphic that shows a state reaches at least 3:1 against its background (final values, about 5% deeper than first suggested so they also pass on the grey page and the ring track: Diet #E06900, Grocery #299F46, Budget #A98800, Pledge #009D8D, Clock #0098B8, Training's light widget #509E00; rings and bars never sit on the grey fill colour); icons, tints and buttons keep the bright colours.
- **Design system locked** (owner, 2026-12-14: "I like the design very much, lock it"): T-009 revision 2, the Apple-native look with vivid system-style colours, glass on the navigation layer only, system font first, iOS text styles (13 px floor). Colours: Today #0088FF, Training #5DB800 (dark theme #B6F23E), Diet #FF8D28, To-Do #FF383C, Schedule and Calendar #6155F5, Grocery #34C759, Budget #FFCC00, Skin #F2389A, Chores #CB30E0, Pledge #00C8B3, Clock #00C0E8, each with a deeper text-safe shade and an increased-contrast set (design/tokens.json is the source of truth). Any later change to tokens needs the owner's OK. Small questions still open (defaults until answered): laptop Today grid with the right panel open, the font on Android/Windows (default Inter), section-heading capitals (default sentence case).
- **Look and feel: like Apple's own built-in apps** (owner, 2026-12-14). The apps should blend into the iPhone, iPad and Mac as if they were Apple's: device system font first, iOS text styles, large collapsing titles, inset grouped lists, glass tab bar and nav bars, sheets with a grabber, Health/Fitness-style cards and rings, glass materials (owner likes the premium glass feel). Built from Apple's published design guidelines; no Apple proprietary assets (no SF Symbols, logos or app icons). New colours: Grocery fresh green #1E7B3E, Budget bronze gold #8F5F00, Pledge slate #4A5872, Calendar uses Schedule's indigo (superseded the same night by the vivid set in "Design system locked").
- **Architecture approved (owner):** OD-2 the 38 engines in 5 layers (docs/architecture/02); OD-5 AI: cheapest Haiku that passes per-task tests, about 20 requests a day per paid app plus a cost ceiling, numbers fixed after a staging test; OD-8 production cost safety is a degrade ladder (alert, pause sign-ups, AI off, read-only), billing cut-off only in dev and staging; OD-9 English at launch, built for more languages; OD-12 Today's scope covers every door (A-7 exception, after a device test). Then ("okay, let's move to Step 3") also OD-7 (reCAPTCHA App Check, re-decide at 100k users), OD-10 (the listed removals and changes, with appearance palettes and phone-home settings decided at the mockups; the owners get every app free) and OD-11 (no history limit on free, photo storage capped). All architecture decisions closed.
- **Pricing is per app** (owner, late evening): every user gets **Today**; each other app (Training, Diet, To-Do, Schedule, Grocery, Budget, Skin, Chores, Pledge) is **paid for separately**. This replaces the Free / Plus / Household plans in PRODUCT.md. Owner answers: **Today is free**; **AI is included in each paid app** (Diet's AI with Diet, Schedule's with Schedule); **an all-apps bundle** at a discount; **cross-app features keep a basic version** when the other app isn't owned (e.g. a simple shopping list inside Diet; full Grocery is the upgrade). Still to settle: the price per app and bundle (proposal: about $1.99–2.99 per app, all apps about $7.99/month), trials, household pricing. Architecture impact: Entitlements becomes per app (T-506, page 11).
- **Architecture answers (owner, OD-1, OD-3, OD-4, OD-6):**
  - **OD-4: keep the current Firebase project** (`iron-log-bfc55`) for the public app; no new project. Its Firestore location can't change; if EU data residency is needed later, a second database in an EU location can be added to the same project (Firestore allows several databases per project). Dev and staging stay as separate projects.
  - **OD-1: yes to a release step in CI** (minify, hashed file names, preload lists); code is still edited as plain files with no local build. Rule A-6 to be reworded.
  - **OD-3: Paddle** as merchant of record for payments, VAT and sales tax worldwide.
  - **OD-6: each home-screen icon signs in separately** (no hand-off code). The sign-in screen must be quick (remembered email, passkey or Apple/Google button) since it happens once per icon.
  - Still open: OD-2 (38-engine list, after re-verification of the fixes), OD-5, OD-7 to OD-11.
- **Launch shape (owner):** **no App Store**: a web app only (installable, worldwide, no Apple fee). **Sold all over the world.** **A free tier with no AI**; AI is in the paid plans. Prices still a proposal (PRODUCT.md). Worldwide adds: a merchant of record for tax, GDPR-level privacy, localisation from day 1 (new **Locale** engine).
- **Home Hub becomes a public, paid product** (owner, afternoon). Designed from day 1 for many users (target: scales to 10 million), deployed like a real product, and paid by subscription so revenue covers hosting and AI costs. Consequences:
  - Nothing about specific people in the code; real sign-up, onboarding, account deletion, data export (T-014 becomes mandatory).
  - Onboarding asks each new user what they want help with and builds their starting schedule, diet and training with AI help, which they review and edit.
  - AI features in the app from day 1: schedule planning and repeating schedules, diet help, training help; all through the one AI door with per-user caps by plan.
  - Production hosting (not GitHub Pages), App Check, rate limits, monitoring, load tests, privacy policy and terms, health-data rules. Original art only before launch.
  - Engines: owner asked for more than the first nine; the 28-engine, five-layer proposal is the working list (PLAN 2.3, still to confirm).
- **Owner answers (afternoon):**
  - **Chores' third person removed.** The household is just the two of you; no member without a login. Removed from Chores' default list now (v122); a list already saved in the database still shows them until removed in Chores' People settings or by the conversion.
  - **Schedule ticks:** guessing a block during conversion is acceptable, but should be avoided: match by block time and name first, report every guess.
  - **AI: Claude Haiku in the app (through a server function), the laptop's local model as the free fallback. Gemini is dropped.** Diet's current Gemini features keep working until Diet is rebuilt, then move to Haiku (no AI feature lost). The laptop setup must be simple for the owner (to design: one installer, one switch in settings).
  - **Laptop model: not now.** Start with Haiku plus a monthly cap; if the cap is hit, the app runs on plain rules until next month. A laptop model (Ollama + a "Use my laptop's AI" switch, laptop only, step-by-step guide) is kept as a later option.
  - Claude connector (talk to Home Hub from the Claude app): proposed, not yet decided.
  - **Blaze plan: yes**, with a $5 budget alert and an automatic cut-off (a function that turns off billing at the limit). Switched when push reminders or the AI server are built, with guided steps.
  - **Banners: keep the current ones for now**, and make original art in the same mood for the owner to review (LEG-001/002 stay open until replaced).
  - **Automatic checks on GitHub on every push** (`.github/workflows/checks.yml`): static checks plus a quick JS-error run, judged against the baseline (fail only if worse; strict checks must pass).
  - Engines: owner asked for more explanation before deciding (PLAN 2.3).
- **Household and sharing (owner answers to D-OWN-1…4, 8):**
  - **Two logins, one household** ("family"). Each person signs in as themselves; shared data syncs live.
  - **Each person decides what to share**, per kind of data, in their own settings, with three levels:
    **Not shared**, **Can view**, **Can view and edit** (edit includes add and delete).
  - **Default: everything shareable is shared** (nothing private on day one), matching how the app works today.
    Either person can stop sharing any kind at any time; the change applies live.
  - **Cook together logs directly into the other person's diary** (needs their Diet diary set to "Can view and edit", the default).
  - **Budget:** each person chooses whether their personal budget is shared; the household budget is shared.
  - Some data is never shareable whatever the setting: AI key, push subscriptions, sign-in and device settings, photos (safety, K-rules).
  - Every edit made by the other person is stamped with who and when, and shown in the record's history.
- **Layout answers from the owner:** tablets use a **side rail**; on the laptop the **right panel is the user's choice**
  (show or hide, remembered per device); phone body text is **17 px**, with an 18 px "Larger text" option;
  **only Training is dark**, and every other app is light. Training uses the same design system as the rest (uniform), just in its
  dark theme. Widget sizes are undecided: the default is per-screen layouts, revisited after the Today mockup.
- **Architecture answers from the owner:**
  - **Existing data is converted once** to the new data model: backup, convert, verify counts, keep the old data read-only as a fallback.
  - **Real push reminders**, even when the app is closed. This needs Firebase's pay-as-you-go (Blaze) plan with a small
    Cloud Function and web push. A budget alert will be set so costs stay at pennies.
  - **No side-by-side period:** the old app isn't in use, so the new app replaces it directly. Data backup still comes first (D-5).
  - **Sharing must be comfortable and live** between the two people. The old app used one login because To-Do couldn't
    sync between two accounts; that was a limitation of how it was built, not of Firebase. The data lead will propose a
    shared "household" space (each person signs in as themselves; shared data is visible to both, live) in T-007,
    for the owner's decision.
- **The final list of phone apps: 10 home-screen icons.** Today (the Hub as a dashboard: widgets, Insights,
  water, notes), Training, Diet, To-Do, Schedule, Grocery, Budget, Skin, Chores, Pledge.
  **No phone icon:** Calendar (its events show in Schedule and Today), Clock (laptop; the iPhone has its own clock),
  Checklists (Notes replaced it; to be retired). Every app keeps all its features and stays reachable from the laptop Hub.
- **Two-icon test result:** works, but each home-screen icon asked for its own sign-in (the iPhone keeps each web app's
  storage separate). So every phone app needs its own sign-in screen (a shared one in the new core), signs in once
  per icon and then stays signed in. The profile (Bhargav/Anusha) is also chosen once per icon.
- **Direction agreed in principle (plan to follow, nothing built yet):**
  - Retire the fake iPhone home screen. Each app becomes its own home-screen web app with its own URL, name, icon
    and colour, and each app's landing page shows what its Hub widget shows today.
  - Restructure the code into small feature files, each loaded only when needed, with a cap of about 400 lines per
    file, a shared design system, and one shared data layer. The goal is the most efficient app possible.
  - Reason: the app grew without one plan: 241 colours in one stylesheet, 50 text sizes, 893 `!important`
    overrides, a 1.5 MB Hub load and 6,000-line files.
- **Two-icon test:** Diet and Training now have their own web-app manifests and icons (`apps/diet.webmanifest`,
  `gym/gym.webmanifest`, `apps/icons/`). If signed out, they send you to the Hub sign-in with `?open=` and come
  straight back (`hubOpenNext` in `assets/app.js`, which only allows pages inside this site).
  First try: both icons opened Training, because both manifests claimed the whole site (`scope: ../`) so iOS saw one app.
  Fixed: each app's scope covers only itself (Diet `apps/diet…`, Training `gym/`). The test is whether
  each icon needs its own sign-in on the iPhone, and how switching feels.
- **Training (laptop): only one exercise open at a time.** Several cards could be open at once, and on the laptop
  every open card goes into the same middle column, so they stacked on top of each other. Opening one now closes
  the others on the laptop; the phone list still allows several. `gym/gym-v2.js` (`onlyThis`, `wideOne`).
- **Claude may push straight to `main`** when Bhargav asks. The Claude GitHub app was installed on the repo for this.
- **No Firebase migration.** Home Hub stays on project `iron-log-bfc55`; `MIGRATION.md` was removed.
  `migrate.html` (the copy tool) is still in the repo but unused.
- **The handbook lives in the repo** (`CLAUDE.md` + `docs/`), so work can continue from any Claude account.
- **The repo is public:** no personal data in docs or new files.

## 2026-11-17

- **A wrong upload was reverted.** A different project (a study app under `app/`) was uploaded to this repo by
  mistake through the GitHub website. It was reverted with `git revert`, so history was kept. Lesson: commit
  from the terminal, and check `git status` before committing.

## 2026-11-15: Diet, big-pot recipes, readability

- **Diet's look: light cream with tomato.** The first dark-green version was rejected ("colours are worst").
  `apps/diet-v2.css`.
- **Contrast fixes:** tomato darkened from `#DC4A2B` to `#BE3C1E`, and Anusha's pink from `#B8456B` to `#A33A5E`,
  so white-on-colour and colour-on-tint text passes 4.5:1. Leftover dark panels (recipe builder's live nutrition,
  yield result) turned light.
- **Pop-ups:** above the bottom bar, close button top-right, fields full width on the phone, tabs that fit.
- **Screen sizes:** no sideways scroll at any width; Progress charts stack on the phone; the page zooms
  slightly on monitors ≥ 1600px (`zoom` 1.1, and 1.22 from 2100px).
- **"Serve together" tab rejected; big-pot recipes chosen instead.** Bhargav explained that most meals are made
  fresh per plate (oats, eggs), so Cook together's ingredient list is right for them. Only dishes cooked once
  for several days (khichdi) need "how many grams of the cooked food does each person get". Decision: a per-recipe
  setting, "Made fresh for each plate" or "Cooked once in a big pot", with cooked pot weight, days it lasts,
  meals per day and the split between the two (default from calorie targets, adjustable). Pot recipes are
  shared by both profiles. Logging records each person's real share and adds the grams to the diary entry.
  Code: `apps/diet-v2.js` (big-pot module), `assets/diet-core.js` (`isPot`, `potShare`, `servingsFor`, `potPlateG`),
  Hub widgets in `assets/app.js` and `assets/phone-home.js`.
- **Training phone: the Save Workout bar docks to the bottom edge** (it floated 96px up, waiting for a bottom bar
  Training doesn't have), and sits above the guided-session bar when one is running. `gym/gym-v2.css`.
- **Anusha's laptop text:** a light palette's dark text vanished on the dark laptop look. On the laptop, a light palette
  now switches to its "Night" version automatically; the phone keeps the light palette. Secondary text was also
  brightened on the laptop. `assets/app.js` (`applyTheme`), `assets/laptop-look.js/.css`.

## 2026-11-13

- **Clock: dark with blue.** The first gold version was vetoed ("I don't like the gold"). Laptop layout: hero ring,
  inline tabs, three status cards on Now only. `apps/clock-v2.*`.
- **To-Do: the notes area became the advanced Notes** (same as the Notes widget: jot, colours, checklists), placed
  where it makes sense. The streak card became a small pill. The title never wraps on the phone. `apps/todo.html`, `apps/todo-v2.*`.

## 2026-11-12

- **Redesign by layers, not rewrites:** each app gets `-v2.css` and `-v2.js` on top of the untouched original, so
  no feature can be lost and a redesign can be undone by removing two lines.
- **Phone ≤ 700px, laptop ≥ 701px**, everywhere.
- **Per-app colour on the Hub navigation** (`data-app-theme` and `--th`).
- **App order for the redesign:** Training, To-Do, Clock, Diet (done), then Schedule, Chores, Grocery, Budget,
  Skin, Calendar. Pledge and Checklists only if asked.
- **The exam site moved out of the Hub repo** (it has its own home; a `backup-exam-site` branch existed).

## Earlier (August to October 2026)

- **One Hub, many apps.** The Hub signs in once; each tool is its own page under `apps/` (Training under `gym/`),
  and a page dropped into `apps/` can be added as a tile and assigned to Planner, Health or Home.
- **One Firestore rule** protects everything: each user can only read and write `users/{uid}/…`.
- **Read cost cut** (`assets/fscache.js`): Training and Diet read the full history once and then only the last
  14 days, with a weekly full re-check. Without it they would hit the 50,000 reads/day free limit within about a year.
- **Service worker network-first** for our own files, so a deploy is visible on the next load, with a full pre-cache
  for offline (each file cached on its own, so one missing file can't break the rest).
- **Bhargav's diet phase is not auto-applied** (2026-10-26): phase menus are applied by hand.
- **Food deletion checks dependencies** (2026-10-26): an ingredient used by a recipe can't be deleted silently.
- **Schedule is the hub of the day** (September): chores, meals, skin steps, tasks and alarms can all attach to Schedule blocks.

## 2026-12-17 · The owner's plan moves out of the public repo into Firestore (CEO)

- The phased plan (targets, menus, workouts) was a public file, `assets/bhargav-plan.js`. It is now data at
  `users/{uid}/apps/hub/data/plan` (see [PLAN-DATA.md](PLAN-DATA.md)); the repo holds only generic logic
  (`assets/plan-engine.js`) and the loader (`assets/plan-loader.js`).
- Release 1 seeds the document once from the old file (now a seed-only data blob); Release 2 deletes the file and the seed path.
- Pages must work with no plan (other profiles, offline first start) and redraw on the `plan-ready` event.
- Not solved by this: the data stays in git history, and one shared login means the rules cannot hide the document from the second person.

## 2026-12-17 · Every other personal value moves the same way (CEO)

- Weight and nutrition goals, the Training profile values, the daily routine, water goals and the weather fallback place moved to a second private document,
  `users/{uid}/apps/hub/data/personal` (shape in [PLAN-DATA.md](PLAN-DATA.md)), loaded by `assets/personal-loader.js`.
- Same rules as the plan: seeded once from a seed file in Release 1 (`assets/owner-personal.js`, either profile of the shared login may seed it), deleted in Release 2 (`release2b`);
  pages work with no values and redraw on `personal-ready`.
- Left in the code on purpose: workout and meal-plan content, the skin routine and its product names, the repo owner's name in the GitHub address (inherent to a public repo). Listed in SECURITY.md SEC-019.

## 2026-12-21 (CEO, afternoon)
- Calendar keeps Schedule's colour in the navigation (same family).
- "Switch person" stays as an option: off by default, each household turns it on in Settings if they want it (Notes and Today).
- Grocery 10 mockup approved for phone, including cycles anyone can create (replacing the fixed 1–12 weeks). The laptop screens must be redesigned as a real laptop layout, not phone cut-outs; new laptop mockup before building.
- Grocery 10 mockup approved in full (phone + laptop redesign, incl. laptop Meals tab and pantry filters). Build it: every existing Grocery and Cook feature kept, plus the ranked 10/10 gaps from the market research (smart list from meals, staples/cycles, shopping mode with running total, quick capture, fair sharing and kid requests, Send to my store incl. Kroger cart, use-it-up, store-aware lists, busy-week and lunchbox, Siri/fridge photo where the platform allows).
- Cook "create a meal for the other person" is kept ("never lose a feature"); it needs the partner's Diet edit right (R-9).
- 2026-12-22 (CEO): Training "Classic look" (TRN-008) is DROPPED. Old Classic pages redirect to the new app. Remove the setting and any Classic code paths.
- 2026-12-22 (CEO): no "New…"/Add button in the main navigation (sidebar or phone tab bar). Creating stays inside each app; "add anything" lives in Search (type, then "Add milk to Grocery") and in Jarvis voice.
- 2026-12-22 (CEO, nav v2): phone bar = Today · Apps capsule + round Search on the right; "add anything" is the Top Hit in Search ("Add milk to Grocery"). Mockup: design/nav-mockup-v2.html (awaiting final OK).
- 2026-12-22 (CEO): navigation APPROVED as in design/nav-mockup-v2.html (v3: full phone bar Today · Apps · Search · Profile; laptop quiet sidebar with clock/weather line, Today, Search, folding Plan/Health/Home groups, icon rail, profile menu; Spotlight-style search with "add anything" as Top Hit; calm Apple-like motion per design/motion.md; logo slot). Name direction: Homeloom (pending domain and trademark check); assistant name: Mabel (proposed).
- 2026-12-22 (CEO): sharing levels are chosen by each person per app: view-only (default) or full edit, and they can change it any time. Applies to new households and to the owners' copied household (copied as view-only default; owners set edit where they want).
- 2026-12-22 (CEO): app name direction = **Wrenna** (round 2; the wren nests beside homes). Pending: CEO registrar check (wrenna.com / wrenna.app) and USPTO/EUIPO search in classes 9 and 42. Assistant name and mascot still open (Jelly and Mabel not safe; Toffee proposed).
- 2026-12-22 (CEO): the assistant is **Wren**; wake phrase "Hey Wren". Replaces Jarvis everywhere (voice settings, voice-control.md, tests). Mascot = the wren character.
- 2026-12-22 (CEO): access levels are the owner's choice. Settings → Sharing offers ONE level for all apps (view-only or full edit) with a per-app override for anyone who wants it. The level also covers household-shared things (grocery list, household chores): a view-only partner can't add/tick/delete there unless given edit. Default stays view-only.
- 2026-12-22 (CEO): laptop pages APPROVED as drawn: design/laptop-pages-a.html (Budget, Calendar, Schedule, To-Do, Notes, Chores, Clock) and design/laptop-pages-b.html (Today, Training, Diet, Water, Skin, Pledge, Grocery). Each app's builder builds its own (LAUNCH A3).
- 2026-12-22 (lead, per the approved nav): target size by pointer. 44 px for touch (pointer: coarse), and on a mouse/trackpad laptop the approved 32 px rows (WCAG 2.2 AA minimum is 24 px). ui-check measures with the device's pointer type; phone checks are unchanged. Full screen and Close window live in the profile menu.
- 2026-12-22 (CEO): FOCUS = the apps first; landing, admin and other platform work wait until the apps are done.
- Notes app colour = brown; each note/list is colour-coded by the person like Post-it notes (choose any colour per note). Water app colour = teal.
- Minimum age 18. Skin community features: build them. Small laptops (≈ 768–1100 px) are treated as tablets with their own layout. Exercise animations: make our own (no licence budget). Ready programmes get a coach review (CEO to arrange).
- 2026-12-22 (CEO): tablet layout APPROVED (design/tablet-mockup.html: icon rail upright, docked sidebar sideways, Post-it note colours, 44 px rows on small laptops). Each app builds its tablet layout per design/tablet.md.

## 2026-12-22 · Skin: controls that differ from the original, WAITING FOR CEO OK
Skin builder's record for LAUNCH A1 (table: features/skin/README.md, "Control by control"). Not approved yet. All follow from the old fixed, two-owner plan (rule P-1).
1. **Shopping month view** (#28) and the retailer "Buy at …" lists are dropped. What stays: the product list by what is left, Add to Grocery, Send all.
2. **Importing an old backup** (#43) brings stock, nightly tracking, check-ins and reviews, but not the old step ticks (they point at positions in the old fixed plan).
3. **Switch profile** (#2, with the profile cards #1): one owner per account; anyone builds their own routine.
- 2026-12-22 (CEO, "okay to all"): APPROVED the following.
  - To-Do: the place reminder, place radius, calendar link and email capture screens.
  - Chores: the "I have 15/30 min" chips on the laptop Today tab.
  - Skin: the monthly shopping view dropped, old daily ticks not imported, one owner per account.
  - Water and Skin laptop: the duplicate controls removed under A16.
  - Notes: "Leave" asks twice ("Leave for good").
  - Assignee may tick a task given to them (default on, switch in Settings → Sharing).
  - Cook: the step timer button.
  - Today: the old-settings mapping and drops in features/today/README.md (banner scenes, character banners, focus words, list reminder hour fixed at 09:00, meal reminders, fixed times for bills/grocery/birthdays/nudges/skin stock, trip log location).
  - Still open: where the 7 old Appearance settings (HUB-052–058) go.
- 2026-12-23 (CEO): RESUME landing system, mix page and admin site while the app launch check runs (briefs: docs/briefs/landing-brief.txt, admin-brief.txt).
- 2026-12-23 (CEO):
  - Landing: mix top bar fixed (with phone spacing under it). Wording left to the lead: the shorter hero line and the unquoted example scenarios are approved; the price note stays short but keeps the "an app you don't buy still works in a basic version" promise.
  - Settings v2: KEEP a Profile page with a Settings row (not Profile = Settings). Today first in Settings › Apps. Language row hidden until a second language exists. Automations live in the app that starts them. All listed drops OK. Keep Budget "split shared costs", Clock "alarm gets louder slowly" and Diet "diet type".
  - Share into Wrenna opens a "Shared to Wrenna" picker (Notes or Grocery, 1 tap each).
  - Glass strength max 14%.
  - Laptop banner: CEO wants to see it first (screenshot pending).
- 2026-12-23 (CEO): Banners: leave them out of this round. Keep the simple 2D Today banners the new app already has. The 'Your Window' 2D and 3D prototypes are parked in /home/claude/work/review/ (not in the repo).

## 2026-12-23 (CEO answers, evening)
- Notes and To-Do open as a full page on the phone. To-Do gets a Month tab.
- Schedule: the timeline is the main view of the day.
- Keep: Today's first page filled (Set up Today, Needs you), and Training, Diet, Grocery, Chores as full pages on the phone.
- Grocery: List · Meals · Pantry · Cook tabs on top. Budget: full page with 6 tabs (Today, Spending, Bills, Money, Shared, Plan).
- Today: drag a task onto a time, with "Plan a time" chips for people who don't drag.
- Calendar follows Chores: a moved chore shows on its new day, a late chore shows on today.
- Water: suggest a daily goal from body weight, as a general guide, not medical advice. Skin: no product score, facts only.
- Open Food Facts and Open Beauty Facts on by default (only the barcode is sent).
- Restart the laptop opening-speed fix.

## 2026-12-25 (CEO)
- Today gets a Day / Week switch (week on one page).
- Clock phone screen: dial with a ring toward the next reminder, next-reminder pill, world strip, tabs and list below.
- Mockups carry no explanation notes.

## 2026-12-25 (CEO, later)
- Chores phone page: a Coming up list fills the middle; search and the menu move onto the title row.
- Training phone page: no empty band; Check in in the page, Skip/Cardio/Save under the sets, Up next below.
- Diet card: a low-stock warning sits inside its meal row.
- Today: an event Schedule already shows today appears once, in Schedule.
- Launch stage: coming soon. The landing page takes waitlist emails only; for now only the two owners use the platform, and no one else can create an account or household.

## 2026-12-25 · Coming soon, how it is built (builder; follows the CEO's "coming soon" above)

- **Landing:** the default sign-up mode is `waitlist` (`site/landing/default-config.json`, `config.js`, the schema). The live page is built in that mode, so no button points at the create screen even before its script runs; the design pages' create links go to the live page's form. Every create and join button says "Join the waitlist" and goes to the email form. The hero, price note and sign-up say it opens soon; "Sign in" stays for members. A published config with `signup: open` switches the page back.
- **Sign-up is closed on the server until the owner opens it:** new switch `config/flags.signupsOpen` ("Open sign-up" in the admin site, off when missing; `functions/account/gate.js`). While off: no sign-up ticket, the Identity Platform blocking function refuses, `completeSignup` refuses a new account, and nobody can create or join a household from the app. Someone already in a household (the owners) is never refused. The release's owner setup passes `{setup: true}` (Admin SDK only). The kill switch "Stop new sign-ups" still works and wins.
- **firestore.rules:** a person writes their own records only once they are in a household, or while `signupsOpen` is true (`joinedOrOpen`). Households, members and the person's doc were already function-only.
- **App:** `?screen=create` and "Create an account" show "Wrenna opens soon" and a link to the waitlist while the public landing config does not say `open` (`doors/signup-open.js`). To open sign-up, the owner does both: publish the landing with sign-up Open, and turn on "Open sign-up".
- **Waitlist:** rate limited per caller IP like calendarPublic (hashed key, kept two days, `LIMITS.waitlistIp` 20 an hour, join and leave together), plus a hidden box for form-filling bots. The page says "on the list" or "already on the list". New "remove me" page `/leave/` (`POST /api/landing-waitlist-leave`; same answer whether or not the address was there). The privacy policy draft names the waitlist, what is kept, how long and how to leave.
- **No App Check on the waitlist:** the landing loads no Firebase SDK, and App Check would mean the reCAPTCHA script, cookies and a CSP change on the public page. **For the CEO:** keep it this way (rate limit + bot box), or add reCAPTCHA to the landing.
- **Verifier round 1 fixes (2026-12-26):** the gate also covers circles (create, accept), push registration, health tokens and AI calls (`gate.requireMemberOrOpen`), and in the rules the edit history, the inbox and every community create. Someone who leaves or is removed is stamped `wasMember: true` and may start or join a household again while sign-up is closed. The waitlist gives the same answer for a new and a listed address (the page says "already on the list" from a short hash kept in that browser only, `site/landing/joined.js`). Both waitlist endpoints need an Origin of ours and JSON. The rate limit keys on the trusted X-Forwarded-For hop counted from the end (`lib/limit.js forwardedIp`; 2 hops behind the Hosting rewrite, `LANDING_XFF_HOPS` overrides; **check once on the first deploy**). The four design pages are written in waitlist mode too.
- **Verifier round 2 fixes (2026-12-26):** `LANDING_ORIGINS` replaces the wrenna.app placeholder (the domain is not decided; the project's own Hosting domains always stay; docs/RELEASE.md K1b). The waitlist endpoints refuse a request that did not come through our Hosting rewrite (X-Forwarded-Host one of our sites, and at least the forwarding hops Hosting adds). A caller can still write those headers by hand on the function's own address, so all waitlist writes together stop at a cap a day (`config/flags.waitlistDayCap`, default 2,000). The gate also covers saving or turning on an own AI key and connecting a calendar. The cookies page lists the landing's localStorage keys.
- **Open:** the privacy draft promises waitlist addresses are deleted within 30 days after the launch email; there is no automatic job for it yet (the admin waitlist page can export and delete).
- **Known limit:** anyone who knows an address can remove it from the waitlist with the leave page (there is no email to confirm yet). Low harm; a signed link in the launch email can replace it.

## 2026-12-26 · Final security review fixes M1, M3, M4, L2-L4, L6, L10 (builder; review /work/launch/FINAL-SECURITY.md)
- **Pledge proof photos leave the pledge (M3, M4).** Each photo is its own owner-only record, `pledgeProofs/{pledgeId}_{date}`, and only the last 7 days are kept (the app deletes older ones on load and after each new photo). The referee's copy is `pledgeProofShares/{pledgeId}` with a `referee` field: firestore.rules lets only that person `get` it, and only while they can still read the owner's Pledge (household share or circle grant). The household partner and a Pledge-circle viewer who are not the referee are refused. `pledgeShares` now carries only `photo: true/false`, and the rules refuse a non-null `proof` in it. A pledge record may lose days from its old `proofs` map but never gain or change one. On load the app moves **every** old photo to a record marked `kept: true`, which is never trimmed (D-5: dropping data needs the owner's OK, and we don't have it), then removes each moved day from the pledge; a value the rules would refuse stays where it was. Only photos added from now on are trimmed after 7 days, and the Pledge help says so. Every publish sends `proof: delete`, because the store merges fixed ids and a photo left by an older version would otherwise freeze the shared record. `pledgeProofs` is a day kind (a same-day replace and its Undo re-create the record). A refused Pledge write or share is shown (C-3, `onProblem`). A new registry class `ref` ("one named reader") lets the store read such a record from someone else's space; the server rule decides.
- **Waitlist caps (M1):** joins and leaves count against separate caps (10,000 and 2,000 a day, config/flags), and reaching a cap raises the ops alert `waitlist.cap`. This only limits damage: reCAPTCHA/App Check on the page or a mailed confirmation is still needed. It waits on the email provider (CEO). site/ is unchanged.
- **CSV exports (L2):** one neutraliser, `core/text/csv.js` (= + - @, tab, CR, also after leading spaces or quotes; plain numbers stay numbers), used by Grocery, Pledge, Clock, Water, Budget, To-Do and Training.
- **Paprika/AnyList import (L3):** 20 MB file limit, 50 MB of real inflated output (a zip bomb's declared sizes are not trusted), 2,000 recipes.
- **Budget comments and reactions (L4):** rules let a member add, change or remove only entries signed with their own uid; the engine writes with arrayUnion/arrayRemove and `reactions.<me>`, so two people commenting at once both keep theirs.
- **Focus presence (L6):** the rules limit fields, sizes, room code shape and state; the name shown comes from the household member list. Leaving a room no longer writes the store's reserved `deleted` field, which made every leave fail on the real store. `focusPresence` is a household day kind, so the heartbeat and leave (store.create: a merge with fresh create stamps) pass the real rules.
- **Budget refusals (C-3):** an edit never writes the comments and reactions it read, and a refused Budget write shows "Someone changed this. Reload and try again."
