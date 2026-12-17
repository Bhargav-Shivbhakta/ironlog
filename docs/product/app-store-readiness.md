# App Store readiness: what the web app must build now

Date 2026-12-17. Requirement: `ceo-requests-2026-12-17.md` ("App Store readiness", "A native iPhone app comes later. Build the core so it can be wrapped"). This page is product guidance, **not legal advice**. A lawyer reviews privacy, health data and terms before any submission (`LEGAL.md`, G-6).

Note: `PRODUCT.md` still says "No App Store (owner decision)". The CEO's request of 2026-12-17 asks for an iPhone app later, so that line is out of date and should be changed by its owner.

## How sure is each statement

- **Read today (2026-12-16 and 17):** Apple's [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (all numbers quoted below, up to 5.1.4(b); 5.1.5 and later did not load), Apple's [account deletion page](https://developer.apple.com/support/offering-account-deletion-in-your-app), Google's [Play policy update page on US payments](https://support.google.com/googleplay/android-developer/answer/15582165?hl=en), and one news report on the US link-out fee court case.
- **From general knowledge, not re-read now (marked "check"):** privacy labels, privacy manifests, age rating questions, export compliance, Google Play policies other than payments, and the privacy laws. Check each against the official page before building.
- Apple changes the rules often. Re-read the guidelines on the day we submit. Guideline anchors move, so find a rule by its number.

## 1. The build-now list (the short version)

Ranked by how often it makes an app fail review. "Now" means build in the web app, so the iPhone wrapper only adds a shell.

| # | Build now | Rule | Effort | Priority |
|---|---|---|---|---|
| 1 | **Delete account inside the app**, full deletion, with a confirm step and no emails or phone calls | 5.1.1(v), account deletion page | M | Must |
| 2 | **Privacy policy** and **support page** (live, real, easy to find), linked in Settings and on the sign-in screen | 5.1.1(i), 1.5 | S | Must |
| 3 | **Entitlements that do not depend on how someone paid** (web, Apple, Google), so in-app purchase can be added | 3.1.1, 3.1.2, 3.1.3(b) | M | Must |
| 4 | **Consent screens**: AI (third-party AI), Apple Health data, notifications, each at the moment of use, and the app works if the person says no | 5.1.2(i), 5.1.1(ii), 5.1.1(iv), 4.5.4 | M | Must |
| 5 | **Health safety wording**: "estimate, not medical advice", no diagnosis, no false claims, and no use of health data for ads or marketing | 1.4.1, 5.1.3, 5.1.2(vi) | S | Must |
| 6 | **Demo content for the reviewer**: a seeded demo household with every app filled in, a paid state, and a nightly reset | 2.1(a) | M | Must |
| 7 | **Native-grade value list** for the wrapper (widgets, Health, alarms, share sheet, offline) and a bundle the app can ship **inside** the binary | 4.2, 2.5.2 | L (later) | Must (later) |
| 8 | **Sign in with Apple** if any other third-party login is added (Google). Email and password alone is fine | 4.8 | M | Should |
| 9 | **Remove or license third-party images, banners and data**; screenshots with fictional data only | 4.1(c), 2.3.9, 5.2 (not read), `LEGAL.md` LEG-001, 002, 008 | M | Must |
| 10 | **Report, block and contact** in every place users can share with others | 1.2 | M | Must (before groups) |
| 11 | **No personal data in the public repo** | `LEGAL.md` LEG-003, `CLAUDE.md` | M | Must |
| 12 | **Terms of service**, age line (16+), trader details for the EU, GDPR and US state-law pages | 5.1.1, 2.3.6, laws below | M | Must |

## 2. Minimum functionality: a wrapped web app (4.2)

**Rule (4.2):** "Your app should include features, content, and UI that elevate it beyond a repackaged website." Also 4.2.2 (not "a collection of links" or web clippings), 4.2.3 (works on its own).

**Honest view.** A bare PWA in a web view is the classic 4.2 rejection. Home Hub has real utility (a working planner, trackers, links between apps), which helps. It is not enough alone. The wrapper must add things a website cannot do.

**Must build now (so the wrapper can use it):**

- One **data and rules core** that does not depend on the page (the engines in `architecture/02`, `07`): same code in the web app and the native shell.
- **Offline first:** reads from a local copy, a write queue, and a clear "offline" pill. A reviewer in airplane mode must see the app work.
- Web app that behaves like an app: no browser chrome assumptions, safe-area spacing, 44 px targets, no dead links.
- Every screen reachable inside the app; no "open this in Safari".

**Build with the wrapper (list for the native brief):**

| Native value | Why it counts | Matches |
|---|---|---|
| Home-screen and lock-screen **widgets** (WidgetKit) | Cannot be done in a website | Today, Up next, Clock |
| **HealthKit** read (steps, sleep, weight, workouts) | CEO requirement; replaces the Shortcut bridge | Training, Diet, Today |
| **Reliable alarms and reminders** (local notifications) | Web push is weaker on iPhone | Clock, Schedule, To-Do |
| **Share sheet, Siri and App Intents**, Face ID lock | OS capture | To-Do, Notes |
| **Live Activity** for the next item or a timer | Native only | Up next, Clock |

**Do not do:** download new features from the web after install. 2.5.2 forbids code that "introduces or changes features or functionality of the app". Ship the web build **inside the app**, and use the server for data and settings only. A wrapper that loads the live site is the riskiest design (4.2, 2.5.2, and 4.7 on web-based mini apps).

**Check:** how the review team treats a bundled web app with native widgets and Health. Plan one extra review round and keep the "Notes for Review" specific (2.3.1(a)).

## 3. Privacy policy, support and terms (5.1.1(i), 1.5, 2.1(a))

**Rules:** The privacy policy link goes in App Store Connect **and** inside the app, easy to find (5.1.1(i)). It must say what data is collected, how, every use, who else gets it and that they give equal protection, the retention and deletion policy, and how to revoke consent and ask for deletion. The app and its Support URL need "an easy way to contact you" (1.5). Final versions with working URLs, no placeholders (2.1(a)).

**Build now:**

- A static site on **our own domain** (not the repo's GitHub Pages path, and not in the same repo as private data): `/privacy`, `/terms`, `/support`, `/delete-account`, `/health-data`.
- In the app: Settings → About has Privacy, Terms, Support, Delete account. The same links on the sign-in screen and in onboarding.
- The policy names **every processor**: Google (Firebase: sign-in, database, hosting, push), the AI provider, Open Food Facts and any weather source, and says what is sent (AI principle 4: least data). Update `THIRD-PARTY.md` first.
- Support page: contact form or address that is answered, and plain steps for the common problems.
- **Terms:** use Apple's standard EULA or write our own; say plainly: no medical advice, coach is not verified, estimates only, the owner can delete shared content, a person must be 16 or over (`PRODUCT.md`).
- **Retention table** in the policy: what is deleted at once, what stays in backups and for how long (SECURITY says point-in-time recovery 7 days plus a weekly export: set a fixed retention for the export, write it down).

## 4. Privacy labels and privacy manifest (App Store Connect "App Privacy")

**Rule:** the label must be accurate and kept up to date (2.3 intro: privacy information must "accurately reflect the app's core experience"). Check: [App Privacy details](https://developer.apple.com/app-store/app-privacy-details/) and [privacy manifest files](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files). Not re-read now.

**What we would declare today (draft; the real answer comes from an audit of the code):**

| Apple data type | We collect | Linked to the person | Used for tracking |
|---|---|---|---|
| Health and Fitness (health, fitness) | Yes: weight, workouts, sleep, steps, water, diet, skin | Yes | **No** |
| Contact info (name, email) | Yes | Yes | No |
| User content (notes, lists, photos, other) | Yes | Yes | No |
| Financial info (other) | Yes: budget entries (manual) | Yes | No |
| Identifiers (user ID, device push token) | Yes | Yes | No |
| Usage data, diagnostics | **Decide**: none at launch is easiest | | |
| Location | Coarse only if weather needs it; else none | | |
| Sensitive info | Possibly (skin conditions, medicated products) | Yes | No |

**Build now:**

- **No tracking.** No ads, no advertising ID, no data brokers, so no App Tracking Transparency prompt (5.1.2(i)). Keep it that way and say so.
- **No third-party analytics at launch**, or add consent first (5.1.1(ii)) and list it.
- Keep a **data inventory** (a table of each kind, where it is stored, who can read it). `DATA-MODEL.md` and `SECURITY.md` already hold most of it; keep it current.
- Make sure all third-party scripts are listed. For the native shell, each SDK needs a privacy manifest.

## 5. In-app account deletion (5.1.1(v); Apple's page)

**Rules (from the account deletion page):** apps that support account creation must let people **start deletion in the app**; delete the account record and associated personal data the developer isn't legally required to keep; make it **easy to find**, usually in account settings; temporary deactivation alone is not enough; re-authentication or confirmation is fine, but "apps that make it unnecessarily difficult... will not pass review"; if a website is needed, link **directly** to the deletion page; apps not in regulated industries **must not** require a phone call, email or chat; for Sign in with Apple, **revoke tokens** with the REST API; guest or automatic accounts must be deletable; **user-generated content shared with others is deleted too**; if deletion takes time, say how long and confirm when done; say what is **retained**; with an auto-renewing subscription, tell people billing continues through Apple and ask them to cancel first (a scheduled deletion at the subscription end is allowed **if immediate deletion is also offered**).

**Build now:**

1. **Settings → Account → Delete account.** Shows what will be deleted, what is kept and why, how long it takes, and a **Download my data** button first (we already have a JSON backup).
2. A callable function `deleteAccount` (admin SDK) that removes: the `users/{uid}` tree (all kinds), photos in storage, push subscriptions, AI usage records, circle memberships and **content created in shared spaces** (`sharing-model.md` §5), reminders, edit-history entries about the person in other people's space (after 30 days), and the sign-in account **last**. Re-authentication (password or Apple or Google) is the confirm step.
3. **Household:** a person leaves the household first. Shared household records (pantry, chores, shared budget) belong to both. The deletion screen asks: "Keep these shared records for {partner}, with your name removed" (default) or "Delete them too". Say so in the privacy text. **Decision for the CEO.**
4. **Subscriptions:** if the entitlement came from Apple or Google, show a warning and a **Manage subscription** link before the final confirm. Web subscriptions: cancel in the same step through the billing provider.
5. **Backups:** deleted data leaves backups within a fixed time (state it, for example 35 days). Document in the retention table.
6. **Deletion cannot be undone**; offer a 7-day "hold" only with a visible **Delete now** option.
7. **Sign in with Apple:** when it is added, store the token needed to **revoke** it on deletion; add the server-to-server notification endpoint.
8. A matching **web page** (`/delete-account`) for Google Play, which requires a web link as well (section 14).
9. Test: create account, add data in every app, join a circle, delete, and prove nothing remains with an admin script (`tools/`).

## 6. Login rules (4.8)

**Rule (4.8):** if the app uses a third-party or social login (Google, Facebook, and so on) for the primary account, it must also offer an equivalent service that limits data to name and email, lets the user hide their email, and does not track for advertising. **Exempt** if the app "exclusively uses your company's own account setup and sign-in systems".

**Where we are:** email and password only (own system), so exempt today. `PRODUCT.md` day 1 lists "email, Apple, Google".

**Build now:**

- If Google sign-in is added on the web, **add Sign in with Apple at the same time**. Apple's service satisfies 4.8.
- Handle **Hide My Email relay addresses**: any email we send (reset, receipts, invites) must work with Apple's relay; register the sending domain. Do not require a real email.
- **Account linking:** one person, several sign-in methods, one account. Needed for deletion and for switching phones.
- 5.1.1(v): do not require a login for features that do not need one. Today (the free hub) can be explored with a **local demo**, but the real data needs an account. Decide whether a no-account trial exists (guest accounts must also be deletable).
- No social-network sign-in tokens stored off the device (5.1.1(v)).

## 7. Payments (3.1), including current US rules

**Rules read today:**

- **3.1.1:** to unlock features or functionality in the app (subscriptions, premium content, full version) you **must use in-app purchase**. No license keys, QR codes or other own mechanisms. Restore mechanism needed.
- **3.1.2:** subscriptions need ongoing value, last at least 7 days, work on **all the user's devices**, and clearly state what the user gets for the price (3.1.2(c)).
- **3.1.3(b) Multiplatform services:** people may use features they bought on another platform or on your site **provided those items are also available as in-app purchases in the app**.
- **3.1.3(d):** real-time one-to-one person services (for example fitness training) may use other payment methods. One-to-few and one-to-many must use in-app purchase.
- **3.1.1(a) and 3.1.3:** outside the **United States storefront**, the app and its metadata may not carry buttons, links or calls to action to other purchase methods, except under StoreKit External Purchase Link entitlements in certain regions. **In the US storefront, such buttons and links are allowed without an entitlement.**
- **3.2.1(viii):** money-management and investing apps "should be submitted by the financial institution performing such services".

**US link-out fee: still moving.** One report (techtimes, 16 Nov 2026) says that since the 30 April 2025 court order Apple has collected no commission on approved US link-out purchases, that Apple proposed a 15% fee (10% for partner programmes and renewals, 5% for the Small Business Program) in August 2026, that it is pending before the district judge, and that the Supreme Court hears the contempt case on 11 January 2027. I could not confirm this on the court docket, so treat it as **uncertain and re-check before launch**. The guideline text we can rely on is 3.1.1(a) above.

**Our situation.** The plan: Today free, each other app bought separately with its AI included, an all-apps bundle, sold on the web through a merchant of record (`PRODUCT.md`). Paid AI and paid apps are "features or functionality", so on iPhone they fall under 3.1.1.

**Build now:**

- **Entitlements as a separate service.** A server-written `entitlements/{uid}` with `{app, source: 'web'|'apple'|'google', status, expiresAt}`. Every app and every AI call checks the entitlement, never the payment provider. Lets us add Apple and Google later without touching the apps.
- **One product catalog** (apps, bundle, monthly, yearly) with provider-neutral IDs; the later Apple and Google product IDs map to it.
- **Billing screen text is source-aware.** Never hard-code "buy on our website" in shared UI. In the future iPhone app: **in non-US storefronts, no link or price talk about web purchase** (3.1.1(a)); in the US storefront links are allowed (check fee status).
- **A person who bought on the web must still sign in on iPhone** and see their apps (3.1.3(b)); if the app is sold outside the US, the **same items must be buyable in the app**. Plan IAP products for each paid app and the bundle.
- **Restore purchases** button and **Manage subscription** link.
- **Free trial and price wording** must be accurate (3.1.2(c), 2.3.2). The 14-day trial in `PRODUCT.md` becomes an Apple introductory offer on iPhone.
- **Fees:** Apple's cut (15% under the Small Business Program, 30% otherwise, not re-read now) changes the margin in `PRODUCT.md`; price for it.
- **Trainer and coach payments:** do **not** take payments between people in v1. If we do later, 3.1.3(d) covers real-time one-to-one only.
- **Budget app:** keep it a personal tracker. No bank connection, trading or advice in v1. If we add them, the account holder must be a regulated entity (3.2.1(viii), 5.1.1(ix)).
- **Developer account as an organisation,** not an individual (5.1.1(ix) for health and money fields). Needs a legal entity and a D-U-N-S number.

## 8. Health data (5.1.3, 1.4.1, 5.1.2(vi), 2.5.1)

**Rules read today:**

- **5.1.3(i):** no use or disclosure of health and fitness data (HealthKit, Motion and Fitness) to third parties for advertising, marketing or **use-based data mining**; only to improve health management or for research, with permission. Disclose the **specific health data** collected from the device.
- **5.1.3(ii):** do not write false or inaccurate data into HealthKit; **do not store personal health information in iCloud**.
- **5.1.2(vi):** HealthKit data may not be used for marketing, advertising or use-based mining, including by third parties.
- **1.4.1:** apps giving health information may get greater scrutiny; **disclose data and methodology** behind accuracy claims; remind users to **check with a doctor**. Claims such as measuring blood pressure from sensors alone are not allowed.
- **2.5.1:** HealthKit "should be used for health and fitness purposes and integrate with the Health app".
- **5.1.3(iii), (iv):** human-subject research needs consent and an ethics board. We do **no research**.
- **5.1.1(ix):** highly regulated fields (healthcare) should be submitted by a legal entity, not an individual.

**Build now:**

- **Estimates are labelled** (G-5, `LEGAL.md` LEG-007): calories, BMR, macros, body-fat targets. Add the "check with your doctor" line on Diet, Training and Skin onboarding, and in the terms.
- **Safe targets enforced in code** (minimum calories, no extreme loss rates). Coach proposals go through the same checks (`sharing-model.md`).
- **Health data is never used for ads, profiling or sale.** Write it in the policy and the health-data page. The AI call sends only the fields it needs, with identifying details removed (AI principle 4).
- **Health bridge (CEO):** the Shortcuts bridge sends steps, sleep, weight and workouts to our server under the person's own account. For the native app, use the HealthKit permission with **purpose strings that name each data type** and ask only for what the screen needs, at the moment of use. Show **which data was read and when**. A switch turns the bridge off and **deletes** the stored device data.
- **No iCloud for health.** Do not save exports to iCloud Drive by default; a download is the person's choice. Do not use CloudKit.
- **Never write to HealthKit unless it is real data** (workouts logged by the person). Do not write estimates.
- **Skin app:** no diagnosis or treatment claims. Medicated products in a routine are the person's own notes.
- **No eating-disorder harm:** gentle wording, no extreme targets (`PRODUCT.md` safety list).
- Lock-screen text stays generic (4.5.4: push must not carry sensitive or confidential data).

## 9. Not requiring permissions (5.1.2, 5.1.1(ii)–(iv), 4.5.4)

**Rules:** **5.1.2(i):** the app "may not require users to enable system functionalities (such as push notifications, location services, tracking) in order to access functionality, content, use the app". **5.1.1(iv):** respect permission choices and offer alternatives (for example, enter an address if location is refused). **5.1.1(iii):** only request data relevant to the core function; use the picker or share sheet instead of full access to Photos or Contacts. **4.5.4:** push must not be required and not carry sensitive data; no marketing push without opt-in.

**Build now:**

- **Ask at the moment of use** with our own short explanation first, then the system prompt. Never at launch.
- **Everything works if refused:** without notifications the app shows "reminders will only show when the app is open" (Clock, Schedule, To-Do); without Health, manual entry; without camera, type it; without location, choose a city.
- **No permission for contacts** at all in v1 (birthdays are typed or asked once). Photos only through the picker.
- **Push opt-in per kind** (reminders, partner messages), no marketing push; a clear switch in Settings.
- **Withdraw consent** in Settings, in one place (5.1.1(ii)).
- **AI consent** is a separate switch that is off by default (see 10).

## 10. AI and third-party data sharing (5.1.2(i))

**Rule:** "You must clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so."

**Build now:** a plain AI consent screen the first time any AI feature is used ("This sends only: a task title, your goals… to our AI provider to produce a suggestion. It is not used to train models; we keep nothing"). Verify each of those statements with the provider's terms before writing them. The consent can be withdrawn; every AI task has a rules fallback so refusing costs nothing (`architecture/10-ai.md`, principle 1). AI output is a proposal the person accepts, never a diagnosis.

## 11. Demo account and review notes (2.1(a), 2.3.1(a))

**Rule:** include demo account info and turn on the back end; a built-in demo mode needs Apple's prior approval; describe all features specifically in the Notes for Review; placeholder text and empty pages are rejected.

**Build now:**

- A **demo household**: two seeded logins (a pair, so partner features can be tested), every app filled with fictional data, a state where AI and every paid app are unlocked, and **a nightly reset**. No real names, emails or health values (`CLAUDE.md`: the repo is public; keep the credentials in App Store Connect, never in the repo).
- A **sandbox purchase path** so the reviewer can complete an in-app purchase (2.1(b)).
- **Rate-limit and abuse rules do not lock the demo account.**
- A **reviewer note** that explains: what the app is, how Today, widgets and sharing work, how to test sharing between the two demo logins, that Health data is optional, and that AI is optional.
- **Screenshots and previews use fictional data** (2.3.9) and show the app in use (2.3.3, 2.3.4).

## 12. Age rating and age limits (2.3.6)

**Rule:** answer the age rating questions honestly (2.3.6). Metadata images must suit 4+ (2.3.8). Check Apple's current [age ratings](https://developer.apple.com/help/app-store-connect/reference/age-ratings) page for the questionnaire (not re-read now; Apple revised it recently, so read it fresh).

**For us:** health and wellness topics, user-generated content in circles, no web browsing, no gambling, no violence. `PRODUCT.md` proposes 16+ or 18+ for diet and training. **Decide one number** and use it in the terms, the store rating and the join rule for circles. Check whether laws in some US states and in the EU require the store or the app to confirm age; if so, plan the age-range check with Apple's API.

## 13. Export compliance (encryption)

**Rule (check):** on every upload, App Store Connect asks about encryption. Using only HTTPS and the operating system's encryption is the standard exempt case; set `ITSAppUsesNonExemptEncryption` to false in the app's Info.plist. See [Complying with encryption export regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations).

**Build now:** keep to **standard transport encryption**. If we ever add our own cryptography, such as a **locked note with end-to-end encryption** (`notes-next.md` item 12), the answer changes and extra paperwork is needed. Decide that before building it.

## 14. Legal: terms, privacy laws, content rights

- **Privacy laws (check with a lawyer):**
  - **EU and UK GDPR:** lawful basis for each use; **health data is special-category data and needs explicit consent**; data-subject rights (access, export, delete, correct); processor agreements with Google and the AI provider; international transfer terms; decide whether EU users' data must live in an EU region; possibly an EU representative; a data protection impact assessment for health data (`PRODUCT.md`, `LEGAL.md`).
  - **US state laws:** California (CCPA and CPRA): notice at collection, rights to know, delete and correct, limit use of sensitive data, **no sale or sharing** (we say so). **Washington's My Health My Data Act** and similar laws treat consumer health data strictly (separate policy, separate consent, deletion rights); they matter for our health and diet data.
  - **Children:** no one under 16; no COPPA path in v1 (5.1.4 needs care if that ever changes).
- **EU trader details:** distributing commercially in the EU requires showing trader contact details on the store page (check Apple's current rule).
- **Content rights:** `LEGAL.md` rates **film and TV character banners** and **car images** as High risk (LEG-001, LEG-002) and lists missing attributions (LEG-008). They must go before submission: 4.1(c) (another's brand), 2.3.9 (rights to materials in icons, screenshots and previews), 5.2 intellectual property (not read in this pass). Food data (Open Food Facts) needs its licence attribution. Exercise photos and videos for the Training library (CEO) must be **licensed or made by us**, with the licence kept.
- **Developer Code of Conduct and 1.2:** circles are user-generated content: report, block, published contact, and a way to filter objectionable material; keep photos and chat out of circles at launch (`sharing-model.md` §5).
- **Public repo:** `LEGAL.md` LEG-003 (personal data in the code) should be resolved and history reviewed (LEG-005, LEG-014) before a public launch.
- **Terms and refunds:** write what happens to paid apps on deletion, and what a person can export.

## 15. Google Play equivalents (brief)

| Topic | Rule | What to build now |
|---|---|---|
| Account deletion | Play requires an in-app path **and a web link** declared in the Data safety form ([policy](https://support.google.com/googleplay/android-developer/answer/13327111); check, not re-read) | The same `deleteAccount` and `/delete-account` page as Apple |
| Data safety form | Declares what is collected and shared; must match the privacy policy ([policy centre](https://play.google.com/about/developer-content-policy/); check) | Reuse the data inventory (section 4) |
| Health apps | Health apps need a declaration; Health Connect permissions need justification (check) | Same wording as 5.1.3; read only what is needed |
| Payments | **Read today:** since 29 Oct 2025 Google does not require Play Billing for US users on phone and tablet and allows links to outside purchase; the alternative billing and external content links programmes continue; reporting and service fees start 1 Oct 2026, with the external-links report extended to 1 Feb 2027; a March 2026 settlement with Epic is pending court entry ([Google's update](https://support.google.com/googleplay/android-developer/answer/15582165?hl=en)). Outside the US, Play Billing is still needed for digital goods (check) | Same entitlement service as Apple; no Play-specific logic in the apps |
| Minimum functionality, spam | Play also rejects thin web wrappers (check) | A Trusted Web Activity is allowed for PWAs, but add real value (notifications, widgets) |
| Notifications | On recent Android versions a runtime permission is needed (check) | Same just-in-time ask as section 9 |
| New personal developer accounts | Closed testing with a minimum number of testers for a minimum time before production (check the current numbers) | Plan 2 to 3 weeks |
| Target API level | New apps and updates must target a recent Android version (check) | Set when the wrapper is built |

Android is a smaller step than iPhone because the PWA already installs there, but the same privacy, deletion and health rules apply.

## 16. Order of work

1. **Now, in the web app:** items 1 to 6, 9 to 12 of the build-now list. Items 1, 2, 4, 5 and 11 also protect us legally on the web, with no iPhone app at all.
2. **Before the wrapper starts:** entitlements service, bundled-assets build, offline queue, widget-ready data (the core must run without the page).
3. **With the wrapper:** HealthKit, widgets, local notifications, share sheet, Sign in with Apple, IAP products, privacy manifest, the review notes, the demo account.
4. **Before submitting:** re-read the guidelines on the day; run the account deletion test; a lawyer reads the policy, terms and health data page.

## 17. Open questions for the CEO

1. **Household deletion:** when one person deletes their account, do shared household records stay for the partner (with the name removed) or go as well? I recommend "stay, with a clear choice on the deletion screen".
2. **Which login methods at launch:** email only (no 4.8 duty), or email, Apple and Google? I recommend email and Apple first.
3. **Organisation account:** may we register the Apple and Google developer accounts under a company (needed for health and money fields, 5.1.1(ix))? Who is the legal entity?
