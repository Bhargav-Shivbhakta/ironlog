# Legal and privacy review

Owner: Legal and compliance lead, with the Licence/terms reviewer and the Privacy reviewer.
Task **T-012**, rules **G-1 … G-6** and **P-9**. Review date: 2026-12-13. Library and service
details are in [THIRD-PARTY.md](THIRD-PARTY.md).

> **Not legal advice.** The legal team is not made up of lawyers. This page flags risks and options so
> the owner can decide. Anything serious (a takedown notice, a letter from a rights holder, sharing the
> app with other people, or anything involving money or health data of others) should go to a real
> lawyer.

> **No personal values in this file.** The repo is public (P-9). Personal data is described by
> *category and file only*, never by value.

## Risk levels

| Level | Meaning |
|---|---|
| **High** | Likely to break someone's rights or a rule on the public site today; a takedown or complaint is realistic. Act soon. |
| **Medium** | A terms or privacy gap, or a cost exposure; unlikely to cause trouble for a two-person app, but should be fixed. |
| **Low** | Good practice; small chance of any consequence. |
| **Info** | Nothing wrong; recorded so the owner knows. |

## Summary

| ID | Finding | Rule | Risk |
|---|---|---|---|
| LEG-001 | Film/TV character banners: photorealistic likenesses, studio characters, film lines | G-3 | **High** |
| LEG-002 | Porsche car photos of unknown source, with the Porsche crest and model names | G-1, G-3 | **High** (copyright) / Medium (trademark) |
| LEG-003 | Personal data is published in the code (health, body, diet, skin, names, location) | G-4, P-9 | **High** |
| LEG-004 | Making the repo private does not make the site private | G-4 | Info (affects options) |
| LEG-005 | Deleting files does not remove them from git history, forks or caches | G-3, G-4 | Medium |
| LEG-006 | Gemini: free-tier data use, grounding display and storage rules, medical-advice limit | G-2, G-5 | Medium |
| LEG-007 | Health and nutrition estimates: disclaimers are partial | G-5 | Medium |
| LEG-008 | Missing attributions: Open Food Facts (ODbL), Open-Meteo / GeoNames (CC BY 4.0) | G-2 | Medium |
| LEG-009 | Push notifications and the Blaze plan: billing exposure, lock-screen privacy | G-2 | Medium (cost) |
| LEG-010 | Firestore security rules and API-key restrictions are not in the repo, so not reviewable | G-4 | Medium |
| LEG-011 | What sharing the app with anyone else would require | G-6 | Info (blocking if it happens) |
| LEG-012 | No licence file for our own code | G-1 | Info |
| LEG-013 | Gemini key kept in browser storage | G-2 | Low |
| LEG-014 | This review saw only a shallow clone: older history not checked | G-4 | Medium (unknown) |

---

## LEG-001: Film/TV character banners (High)

**What we have.** Eight animated Today banners in `assets/banners/custom/`, offered in the banner picker
as 17 presets by `assets/banners.js` (`BANNER_CHARACTER_PACK`). Two of the presets (Frank Underwood, *House of
Cards*) point to `09-frank-underwood.html`, which is not in the repo, so they are broken today but still name the
character:

| File | Character | Rights holder (owner of the film/series, to our knowledge) | What is in the banner |
|---|---|---|---|
| `01-don-vito.html` | Don Vito Corleone | Paramount (*The Godfather*) | Photoreal portrait in the film's look (tuxedo, rose, cat); famous film line |
| `02-michael-corleone.html` | Michael Corleone | Paramount | Photoreal portrait; famous film line |
| `03-thomas-shelby.html` | Thomas Shelby | BBC / production company (*Peaky Blinders*) | Photoreal portrait in the show's costume; series name in script text |
| `04-harvey-specter.html` | Harvey Specter | NBCUniversal (*Suits*) | Two photoreal portraits; a paraphrased character line; "Suits" in title |
| `05-jon-snow.html` | Jon Snow | HBO / Warner Bros. Discovery (*Game of Thrones*) | Photoreal figure with the character's sword and costume; cavalry army image; episode title "Battle of the Bastards" |
| `06-james-bond.html` | James Bond | Danjaq / Eon, MGM-Amazon | Photoreal portrait with an Aston Martin-style car; film title "Die Another Day" and a line from it |
| `07-john-wick.html` | John Wick | Lionsgate | Photoreal portrait firing a pistol, the films' gold coins, hotel-corridor backdrop |
| `08-rocky-balboa.html` | Rocky Balboa | MGM-Amazon | Photoreal boxer in the character's trunks; boxing-ring backdrop |

**Evidence.** Each file embeds one or two large PNG images (1.2–2.2 MB each). Their embedded C2PA
"content credentials" name **OpenAI / ChatGPT**, so they are AI-generated. They are clearly made to look
like these characters *as played by the original actors*. File titles, `alt` text and config objects
name the characters. Some banners also hard-code the first name of one of us in the greeting.

**Why it is a risk.**

| Right | Who holds it | Why it applies |
|---|---|---|
| Copyright in characters and their look | Studios | Well-known characters with a distinctive look are protected; an AI image that copies them is still a copy. |
| Right of publicity / personality rights | The actors or their estates | A recognisable likeness of a real person, made without consent. In many US states this right is strongest for commercial use; our use is personal, which lowers but does not remove the risk, because the images are published to the world. |
| Trademark | Studios, and the car maker in the Bond image | Character names, film titles and the car design are registered marks for some of these. Low risk without commercial use. |
| Short film lines | Studios | Very short phrases are rarely protected by copyright; low risk on their own. |

AI generation does not help: OpenAI's terms give us whatever rights OpenAI has in the output, which do
not include the studios' or the actors' rights. Hosting on GitHub Pages means anyone can fetch the files
at a public URL, and GitHub removes content on a valid DMCA notice and can disable the repo or the site.

Realistic outcome for a two-person app: a takedown notice rather than a lawsuit. But a takedown could
take down the whole site the two of us depend on.

**Options for the owner (G-OPEN-1).**

| Option | What it means | Risk after | Effort |
|---|---|---|---|
| A. Keep as is | Accept the risk on a public site | High | None |
| B. Replace with original artwork (recommended) | Same mood and quotes rewritten in our own words, with generic, non-identifiable figures (no actor likeness, no film costume, no titles, no brand cars). The banner engine and every preset slot stay. | Low | Medium (new art for 8 banners) |
| C. "Bring your own banner", kept only on the device | Remove the files from the site; let each person load a personal image that is stored only in their browser (IndexedDB) and never published. What they put there is their private copy. | Low on the site | Medium (new feature: mockup first) |
| D. Move behind sign-in | Serve the banners from Firebase Storage readable only by our two accounts. Not public, but still a copy we hold; new Storage buckets may need the Blaze plan. | Medium-low | Medium |
| E. Remove and also purge from history | B, C or D, plus a history rewrite (see LEG-005) | Lowest | High; needs an exception to rule R-3 |

Whatever is chosen, the standing rule "never lose a feature" means the banner picker, its presets,
animations and replay controls must keep working, with a control-by-control check.

---

## LEG-002: Porsche car images (High / Medium)

**Evidence.** `assets/banners/porsche-911gold.png`, `porsche-black.png`, `porsche-gold.webp`,
`porsche-grey.png`, `porsche-showroom.jpg`, used by `assets/banners.js` (presets "Desert Showroom",
"Blacked Out", "911 Turbo Flex", "Grey Ghost", and the default car image of the car scene). They show
real Porsche models; the crest is visible on at least one, and a preset title uses a model name.
Unlike the other banner art, these files have **no provenance metadata**, and `porsche-black.png` has a
fake "transparent" checkerboard baked into the pixels, which is typical of images copied from free-PNG
websites.

**Why it is a risk.**
- **Copyright (higher):** the photos are almost certainly someone else's (Porsche press images or a
  photographer's), and we have no licence on record.
- **Trademark (lower):** the crest and model names are Porsche trademarks, and Porsche enforces its
  marks actively. Personal, non-commercial use with no suggestion of endorsement is a low trademark
  risk, but the crest on a public site adds to it.

**Options.**

| Option | Risk after |
|---|---|
| A. Keep | High (copyright) |
| B. Replace with AI or original art of a generic sports car with no badge and no model name (recommended) | Low |
| C. Replace with a properly licensed photo (Porsche's media site has terms for editorial use only; a stock licence would be needed), crest kept only if the licence allows | Low-medium |
| D. Move to device-only or behind sign-in (as LEG-001 C/D) | Low on the site |

The AI-made lifestyle images (`chess-king.png`, `gold-vault.png`, `private-jet.png`, `luxury-yacht.png`,
etc.) carry OpenAI credentials and look generic. Low risk; a quick look for badges or logos on each is
still worth doing.

---

## LEG-003: Personal data published in the code (High)

The site and repo are public, so everything below can be read by anyone. Values are deliberately not
repeated here.

| Category | Sensitivity | Files |
|---|---|---|
| First names of both users | Low | throughout (`gym/index.html` `PROFILES`, `apps/pledge.html`, `assets/app.js`, banner greetings, file name `assets/bhargav-plan.js`) |
| First name of a **third household member** (not a user of the app) | Medium (someone who has not agreed) | `apps/chores.html` (`DEFAULT_PEOPLE`) |
| Owner's full name, via the GitHub account in the repo URL | Low (inherent to GitHub) | `assets/app.js`, `apps/app.js` (`GITHUB_REPO`) |
| **Body weight**: start weight, target weight, programme dates, for **both** people | High (health) | Private Firestore data since 2026-12-17 (`apps/hub/data/personal`, read by `assets/app.js`, `apps/pledge.html`, `apps/diet.html`, `gym/index.html`); seed file `assets/owner-personal.js` until Release 2 |
| **Body-fat targets** and phase weight ranges | High (health) | Private Firestore data (`apps/hub/data/plan`, `apps/hub/data/personal`); seed files until Release 2 |
| **Diet targets**: daily calories and macros per phase; meal plans and recipes | Medium-high (health) | Goals and phase targets: private Firestore data; meal plans and recipes still in `apps/diet.html` and `gym/index.html` |
| **Training programme** (weekly split, exercises, sets, loads) | Medium | `assets/bhargav-plan.js`, `assets/phone-home.js` (`TRA_SCHED`, `TRA_W`), `gym/index.html` |
| **Skin routine and treatments**, including medicated products that reveal skin conditions | High (health) | `assets/skin-plan.js`, `apps/skin.html`, `apps/schedule.html` |
| Shopping habits (specific grocery and skincare products, stores) | Low | `apps/grocery.html`, `apps/skin.html` |
| Approximate home location: a fixed fallback city | Medium (location) | `assets/app.js`, `apps/app.js` (`WEATHER_FALLBACK`) |
| Religious and cultural calendar presets (festivals and observances), which can suggest religious affiliation | Medium (special category in EU/UK law) | `apps/calendar.html`, `assets/calendar-core.js` |
| Budget | Info: only generic category names found, no amounts | `apps/budget.html` |
| Email addresses | Info: none found in the working tree | — |
| Firebase project identifiers | Info: public by design, not personal | `assets/firebase-config.js`, `apps/app.js` |
| Docs (`docs/`, `docs/system-map/`) | Info: no weights, emails or amounts found | — |

**Why it matters.** Nothing here is a legal breach for two adults choosing to publish their own data,
but health data is the most sensitive kind, and once public it can be copied for good (search engines,
archives, forks, AI training crawls). The third household member and the partner's data are not only
the owner's to publish. This is the gap P-9 and G-4 exist for.

**Options.**

| Option | What it means | Fixes the problem? | Cost |
|---|---|---|---|
| A. Accept | Keep as is, recorded as the owner's informed choice | No | None |
| B. Move personal plans into Firestore (recommended) | Plans, goals, routines and fallback city become data in each person's profile, readable only after sign-in. Code keeps only empty or generic defaults. Fits the planned data model (T-007, T-102). | Yes, going forward | Medium; part of the rebuild |
| C. Private repo | Hides the source on GitHub. **The Pages site stays public** (LEG-004), so the same files are still downloadable. Needs a paid plan. | No, on its own | GitHub Pro subscription |
| D. B + purge history | B, then rewrite history to remove the old values (LEG-005) | Yes, mostly | High; R-3 exception |
| E. Generic placeholders now | Replace values with neutral examples until B is built | Partly (history keeps old values) | Low |

---

## LEG-004: A private repo does not make the site private (Info)

GitHub Pages from a private repository needs a paid plan, and **the published site is still public on
the internet** (only GitHub Enterprise Cloud offers access-controlled Pages). Every file the site serves
(banners, `assets/*.js` with plans) can still be fetched by URL. A private repo hides history, docs and
issues, which is still worth something, but it is not a fix for LEG-001 or LEG-003. Also, the app's
auto-discovery call to the GitHub API (`assets/app.js`) would stop working from a private repo without a
token, and a token must never be put in browser code; it would need a static list instead.

---

## LEG-005: Removal does not remove history (Medium)

Deleting a file in a new commit leaves it in every earlier commit on GitHub, in any forks, and in
caches (search engines, archive sites). Fully removing it needs a history rewrite (for example
`git filter-repo`), a **force push**, and a request to GitHub Support to clear cached views. Our rule
R-3 forbids force pushes, so this needs an explicit, written exception from the owner, logged in
DECISIONS.md, done once by one person, with everyone re-cloning afterwards. It cannot reach forks or
outside copies.

The banners make the repo large (about 47 MB in `assets/banners/`), so a rewrite also shrinks clones.

---

## LEG-006: Gemini terms (Medium)

**Evidence.** `apps/diet.html` (Ask AI, label photo, grounding with Google Search), `assets/voice.js`.
Each person uses their own Gemini API key.

| Term (Gemini API Additional Terms, checked 2026-12) | Us today | Gap |
|---|---|---|
| Users must be 18 or older | Two adults | None |
| On the **free tier**, Google may use prompts, photos and answers to improve products, and **human reviewers may read them**; do not send personal or sensitive information | Food names and label photos are sent; voice commands may carry personal context | Users are not told. Low risk for food data; higher if photos show anything personal. |
| Not to be used **to give medical advice** or in clinical practice | Used for nutrition facts of foods, not advice | OK, provided screens do not present AI output as health advice (LEG-007) |
| Grounded answers must be shown **with Google's Search Suggestions**; no interstitials on links | Source links are shown; Search Suggestions are **not** | Gap: render `searchEntryPoint.renderedContent` |
| Grounded text may only be stored for limited periods; no caching | Accepted values are saved permanently into the food library | Grey area: the person reviews, edits and saves numbers as their own entry. Safer: save only the numbers, not the grounded text or links, and mark them as the user's entry. |
| EEA/UK/Switzerland: only paid services may be offered to users there | Not relevant now | Relevant if shared (LEG-011) |

**Options.** (a) Stay on free keys, add a one-line notice on the key screen and render Search
Suggestions; (b) move to a paid key (billing on the Google Cloud project) so prompts are not used for
training or reviewed; (c) turn grounding off and label all answers as estimates.

---

## LEG-007: Health and nutrition estimates (G-5) (Medium)

**What is already good.** Diet labels AI results ("Official data", "Similar published item",
"Estimate", "From label photo", "treat as a rough guess", notes when web search was unavailable);
Open Food Facts foods carry "Community data — verify against the package"; Skin says capacities are
estimates and advises seeing a clinician for significant issues.

**Gaps.**

| Screen | Shows | Missing |
|---|---|---|
| Diet daily balance / burn (`apps/diet.html`, `estimateLiftKcal`, `estimateCardioActiveKcal`) | Calories burned and deficit from simple formulas | A visible "estimate" label on the numbers themselves (it is in the explainer text only) |
| Hub Insights and Pledge weight paths (`assets/app.js`, `apps/pledge.html`) | Projected weight lines and targets | "Projection, not a prediction or medical target" |
| Training/Diet phase plans (`assets/bhargav-plan.js`, `gym/index.html`) | Calorie, protein, body-fat and weight targets per phase | Who set them and that they are not medical advice |
| Skin routine (`apps/skin.html`, `assets/skin-plan.js`) | Medicated products and doses | "Follow the product label or your clinician" near doses |
| Voice assistant logging food via Gemini (`assets/voice.js`) | Logged nutrition values | Same estimate label as Diet |

**Option.** One short, consistent line (design rule-compliant, readable size) wherever these numbers
appear, for example: "Estimates only. Not medical advice." Wording and placement need a mockup and OK.

---

## LEG-008: Missing attributions (Medium)

Details and exact text in [THIRD-PARTY.md §6](THIRD-PARTY.md#6-credits-to-add-to-the-app-summary).

| Source | Required | Today |
|---|---|---|
| Open Food Facts (ODbL) | Visible credit with link where the data is shown; identify the app in requests | Source is stored on the food, but no visible credit; no app identifier |
| Open-Meteo (CC BY 4.0) + GeoNames (CC BY 4.0) | "Weather data by Open-Meteo.com" link next to the data | Only an HTML comment |
| Gemini grounding | Search Suggestions with grounded answers | Not shown (LEG-006) |

Also, Open-Meteo's free API is for **non-commercial** use only. Fine now; if the app ever has ads or
subscriptions, a paid Open-Meteo plan is needed.

---

## LEG-009: Push notifications and the Blaze plan (Medium, cost)

Decided 2026-12-13: real push reminders via a Cloud Function and web push, on Firebase's pay-as-you-go
**Blaze** plan, with a budget alert. Billing notes (not legal or financial advice; check Google's
current pricing pages):

| Point | Note |
|---|---|
| Budget alerts do not cap spending | A Google Cloud budget only sends emails. To stop charges automatically you need a budget + Pub/Sub + small function that disables billing, or per-API quota limits. Decide which. |
| Security rules become a money issue | On the free plan, abuse hits a quota and stops. On Blaze, anyone who can read or write Firestore because of loose rules (LEG-010) can run up the bill. Confirm rules before switching. |
| Free allowances | Cloud Functions, Firestore and Cloud Messaging have monthly free allowances that a two-person app should stay well inside; Cloud Messaging itself is free. Scheduler jobs and outbound network may have small charges. |
| Card on file | Blaze needs a billing account with a payment card; the account owner is liable for charges. Decide whose card and who receives alerts. |
| iPhone web push | Works only for web apps added to the Home Screen (iOS 16.4 and later), with permission asked per app icon. With 10 icons planned, each may need its own permission. |
| Lock-screen privacy | Push text appears on lock screens and passes through Apple's/Google's push services. Keep messages generic ("Time for your evening routine"), no weights, medicine names or money amounts. |
| Storage of tokens | Push tokens are device identifiers; store them only under each user's own profile, delete on sign-out. |

---

## LEG-010: Firestore rules and key restrictions not reviewable (Medium)

The Firebase web config is public by design, which is fine **only if** Firestore Security Rules lock all
data to the two signed-in accounts and the API key is restricted (HTTP referrer = the Pages domain) in the
Google Cloud console. The rules are not in this repo (no `firestore.rules` or `firebase.json`), so this
review could not confirm either. Hand-off to the Security lead (K-rules): confirm, and consider keeping
the rules file in the repo (it contains no secrets) so it is reviewed with every change.

---

## LEG-011: If the app is ever shared with anyone else (G-6)

Today: two adults, using their own data, no money changes hands. If even one other household uses it,
the owner becomes responsible for other people's health data. Before that happens, at least:

| Need | Why | Notes |
|---|---|---|
| Lawyer review | Health data, possibly several countries | Required by G-6 in spirit |
| Privacy policy | Says what is collected (health, body, diet, skin, location, voice, photos), why, where it is stored (Google Firebase, US), who else gets it (Google Gemini, Open Food Facts, Open-Meteo, Google Fonts, browser speech services), how long, and how to delete it | Must match the code exactly |
| Terms of use | No medical advice, estimates only, no warranty, acceptable use, age limit (18+ if Gemini is used) | |
| Data-protection duties | EU/UK users: GDPR lawful basis and explicit consent for health data, data-subject rights, data-processing terms with Google, possibly a DPIA. US: state consumer-health-data laws (for example Washington's My Health My Data Act) and the FTC Health Breach Notification Rule can apply to health apps; children under 13 trigger COPPA. | Which apply depends on where users live |
| Product features | Account deletion and data export; per-user isolation in rules; breach plan; consent for location and notifications | |
| Service terms that change | Gemini: paid tier only for EEA/UK/CH users; Open Food Facts: ODbL share-alike applies to any shared database we build; Open-Meteo: paid plan if commercial; Google Fonts: self-host or ask consent (EU) | |
| Content | LEG-001 and LEG-002 must be resolved first; any personal plans removed from code (LEG-003) | |

---

## LEG-012: No licence file (Info)

The repo has no `LICENSE`, so our code is "all rights reserved"; GitHub's terms still let people view
and fork a public repo. That is fine. Do not add an open-source licence while the repo contains content
we have no rights to.

## LEG-013: Gemini key in browser storage (Low)

The key is stored in `localStorage` (`nourish-gemini-key`) on each device and in Firestore under the signed-in
account (`apps/nourish-diet-v2/data/aiKey`, see DATA-MODEL.md and SECURITY.md SEC-008), and is sent only to Google.
Reasonable for personal use. Any script injection bug could read it, so safe-HTML rules (C/K rules) also
protect the key. Each person can restrict their key in Google Cloud console (API restriction to the
Generative Language API; HTTP referrer to the Pages domain) and set a quota.

## LEG-014: History not reviewed (Medium, unknown)

This review ran on a shallow clone (6 commits). Older commits on GitHub may hold personal data that has
since been removed, other images, or commit author emails. Next step for the Privacy reviewer: scan the
full history on a full clone (file contents and author emails) and add the categories found to LEG-003.
Commit with GitHub's "noreply" email address from now on.

---

## Decisions needed from the owner

| # | Decision | Options | Team recommendation |
|---|---|---|---|
| 1 | **G-OPEN-1** Character banners (LEG-001) | Keep / original artwork / device-only "bring your own" / behind sign-in / plus purge history | Original artwork in the same slots; consider device-only for anything personal |
| 2 | Porsche images (LEG-002) | Keep / generic unbadged car art / licensed photos / device-only | Generic unbadged car art |
| 3 | Personal data in code (LEG-003) | Accept / move into Firestore / private repo / placeholders now | Move into Firestore as part of T-007/T-102; placeholders now |
| 4 | History rewrite (LEG-005, LEG-014) | No / yes, with a one-time written exception to R-3 | Decide after 1–3; do it once, after the full-history scan |
| 5 | Gemini tier and grounding (LEG-006) | Free keys + notice / paid keys / grounding off | Free keys + notice + Search Suggestions; save numbers only |
| 6 | Estimate wording and credits (LEG-007, LEG-008) | Approve a mockup of the credit lines and "Estimates only. Not medical advice." | Approve one mockup covering all |
| 7 | Blaze billing (LEG-009) | Alert only / alert + automatic billing cut-off; whose card; who gets alerts | Alert + cut-off; rules confirmed first (LEG-010) |
| 8 | Sharing beyond the two of you (LEG-011) | Never / maybe later | Record "never without a lawyer review" in DECISIONS.md |
