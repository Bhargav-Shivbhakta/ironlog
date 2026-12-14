# 15. Open decisions for the owner

Each has a recommendation. Answers go into [DECISIONS.md](../DECISIONS.md) and the rule or page named is updated.

| # | Decision | Options | Recommendation | Why | Affects |
|---|---|---|---|---|---|
| **OD-1** | A small **release step** in CI (hash file names, minify, preload lists), while the source still runs with no build | (a) Yes · (b) No build at all, hand-kept versions | **Answered 2026-12-13: (a) yes**, as recommended | Hand-bumping versions can't work for hundreds of small files; without preload lists the 1-second first screen is out of reach. The source stays plain and runs as written. Rule A-6 is reworded | Pages 6, 12; rules A-6, R-1 |
| **OD-2** | The **engine list**: 38 engines in 5 layers (PLAN 2.3) | (a) Approve as on page 2 · (b) Change | **Answered 2026-12-13: approved as recommended.** **(a) Approve** | It covers every data kind and every cross-app link, with one owner each. It can still grow: adding an engine is a manifest entry | Page 2; PLAN 2.3 |
| **OD-3** | **Payment provider** (merchant of record) | (a) Paddle · (b) Lemon Squeezy · (c) Stripe and do tax ourselves | **Answered 2026-12-13: (a) Paddle**, as recommended | It handles tax, fraud and chargebacks worldwide for 5 % + $0.50 per sale. The architecture is the same for (b). Legal confirms terms in T-506 | Page 11 |
| **OD-4** | **New production Firebase project**, with the database in an **EU multi-region** location; the current project becomes the read-only fallback | (a) New project, EU · (b) New project, US · (c) Keep the current project | **Answered 2026-12-13: (c) keep the current project** (add an EU database to it later if needed; dev and staging as separate projects). The recommendation was (a) | Reason given for (a): a database's location can never be changed, and the product needs clean dev, staging and production projects. This replaces the earlier "no Firebase migration" note, which was written before the product went public | Pages 9, 12; DECISIONS |
| **OD-5** | **AI model and caps** | Model: the cheapest Haiku that passes our test cases, per task · Caps: page 10 table (Plus 20 a day, 200 a month, plus a cost ceiling) | **Answered 2026-12-13: approved as recommended.** **Approve the approach; fix numbers after the staging test** | Two Haiku models are on the price list, ten times apart in price. Quality per task is unknown until tested. The cost ceiling protects the margin either way | Page 10; PRODUCT.md |
| **OD-6** | **Ten sign-ins on the iPhone** (one per icon) | (a) Today icon opens everything; other icons optional; **plus** a one-time hand-off code when adding an icon · (b) Only the first part · (c) Accept ten sign-ins | **Answered 2026-12-13: (c) each icon signs in separately**; make sign-in fast (remembered email, Apple/Google, passkeys); no hand-off code, so `mintDoorToken` is dropped. OD-12 still decides whether Today can open everything. The recommendation was (a) | Reason given for (a): ten sign-ins would lose new customers at the door. The hand-off is a known technique but touches sign-in, so it needs review (K-7, K-10) | Page 6 |
| **OD-7** | **App Check provider cost** (reCAPTCHA is about $1 per 1,000 checks and may be the largest cost per free user) | (a) reCAPTCHA with long-lived tokens now; re-decide with real numbers at 100 k users · (b) Build our own provider now | **Answered 2026-12-13: approved as recommended.** **(a)** | Unknown until measured; (a) is the standard, lowest-risk start | Pages 8, 9 |
| **OD-8** | **What happens when costs run away in production** | (a) The degrade ladder (alerts → pause sign-ups → AI off → read-only), owner paged · (b) Automatic billing cut-off as decided for the two-person app | **Answered 2026-12-13: approved as recommended.** **(a) for production, (b) for dev and staging** | Cutting billing stops the product for every paying customer | Page 8 |
| **OD-9** | **Languages at launch** | (a) English only, built for more · (b) English + one more | **Answered 2026-12-13: approved as recommended.** **(a)** | The Locale engine makes a second language a translation job later; units, currencies, dates and time zones work worldwide from day 1 either way | Page 11 |
| **OD-10** | **Feature removals and changes that follow from decisions already made** (each needs your OK under rule F-3) | See the list below | **Answered 2026-12-13: approved as recommended.** **Approve each, or say which to keep** | Nothing may disappear silently | Page 14 |
| **OD-11** | **Free plan limits** | (a) No history limit; photo storage capped; same live sync as paid · (b) History limited to 12 months (PRODUCT.md proposal) | **Answered 2026-12-13: approved as recommended.** **(a)** | A year of one person's records costs about a twentieth of a cent a month to store; deleting or hiding people's history saves almost nothing and risks trust | Page 11; PRODUCT.md |
| **OD-12** | **Today's scope covers every door** (rule A-7 says each phone app's scope covers only itself) | (a) Allow the exception for the Today/Hub door (`/`), so one icon can open everything and the laptop Hub works; the nine app doors keep their own scope · (b) Give Today its own folder and scope; it can then only link out to the other apps | **Answered 2026-12-13: approved as recommended.** **(a), after a device test of nested scopes** | One icon that opens everything is the answer to ten sign-ins (OD-6), and the laptop Hub needs it anyway. A-7 gets an exception line and the check an exemption | Pages 1, 6; rule A-7 |

## OD-10 in detail

| Item | What changes | Recommendation |
|---|---|---|
| "Save, change and remove the AI key" (DIET-107; key part of HUB-071, INT-020) | No personal AI key exists once Gemini is dropped | Remove |
| Label photo, "Ask AI" and free-form voice (DIET-105, DIET-106, HUB-071) | Become Plus features (free plan has no AI). The two current users get the Household plan, so they keep them | Accept |
| Appearance choices: about 50 palettes, modes, glass, wallpapers (HUB appearance rows) | "Only Training is dark, every other app light" and one design system leave little room for free palettes | Decide row by row with the design-system preview (T-009) |
| Phone home screen settings (HUB-075 and the phone-home rows) | The fake home screen is retired; its rows need "moved to Today" or "removed" | Decide with the Today mockup |
| Built-in personal plans in code (HUB-103, Training phases, skin programme; D-OWN-7) | Code may hold only generic templates; your own plans become your data in the migration | Accept; answers D-OWN-7 |
| App tiles discovered from GitHub (HUB-102, HUB-042): a page dropped into `apps/` appeared by itself | The app list becomes a fixed catalogue shipped with each release; no outside call | Remove the discovery; keep the "new app" banner for apps added by a release |
| Sign-up was to be closed (SECURITY §4.2) | A public product needs open sign-up with email verification, Apple and Google | Accept; K-8 reworded |

## Already decided, and assumed by this plan

| Decision | Source |
|---|---|
| Web app only, worldwide, free plan without AI, paid plans with AI | DECISIONS 2026-12-13 |
| Firebase stays; hosting leaves GitHub Pages | Task brief; page 1.6 |
| Two logins, one household, three share levels, default "can view and edit" | DECISIONS; DATA-MODEL revision 7 |
| No household member without a login | D-OWN-6 |
| Haiku through one server door; Gemini dropped; laptop model later | DECISIONS |
| 10 phone icons; Calendar and Clock on the laptop; Checklists retired | DECISIONS |
| Sizes Compact, Medium, Expanded, Large; tablet side rail; right panel optional | DECISIONS, L-1, L-2 |
| Widget layouts per screen size until W-OPEN-1 is decided | RULES |

## For other leads (not owner decisions)

| To | Item |
|---|---|
| Data lead | Requests DR-1 to DR-8 on page 7 (new `account` kind, reminder queue fields, claims, index policy, schema version) |
| Security lead | Household id in a custom claim; quick sign-in per icon (passkeys; no hand-off code, OD-6); the function list and limits (page 8); CSP for the checkout screen. **DR-3 (reminders through Cloud Tasks and FCM tokens) needs SECURITY §4.4 and §4.5 amended**: token in place of endpoint and keys, where the push key lives, a trigger plus task handlers in place of the scheduled function, one shared subscription on Android and desktop |
| Legal lead | EU data location; AI provider's data terms and regions; age rule; consent wording for AI and telemetry; the payment provider's terms |
| Design lead | Tokens for two themes and per-door accents; the four size layouts; widget S/M/L; logical CSS properties; reduced motion |
| Quality lead | Ten new checks and the seeded harness (page 13); T-115 before anything depends on the rules |
| Performance engineer | Extend `s1-size` and `s4-reads` to doors, import maps and seeded data; own the cost model check (page 9) |
