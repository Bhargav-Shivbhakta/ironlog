# Third-party software, services and assets

Owner: Legal and compliance lead (rule **G-1**, **G-2**). Written for task T-012 on 2026-12-13.
Every library, font, icon set, outside service and image the app uses, with its licence or terms,
the credit it needs, whether we meet that today, and what to add.

> **Not legal advice.** This is a team review by a non-lawyer, made from the code and the providers'
> public pages. Terms change: check the linked terms again before relying on a row. Anything that could
> lead to a claim, a takedown or a bill should go to a real lawyer.

How to read the "Today" column: **Yes** = we comply, **Partly** = something is missing, **No** = a
required credit or condition is not met, **Check** = could not be verified in this review.

## 0. Processors of the new app (Wrenna), updated 2026-12-22

Sections 1 to 6 below describe the OLD Home Hub (2026-12-13). This section is the processor list of the new app and its server
(`functions/`), from `functions/runtime/groups.js` SECRETS, each adapter's header, the door CSP (`app/index.html`) and the client code.
It feeds the privacy policy draft (`app/legal/privacy.html`, LAUNCH-READINESS LG-2, LG-11). **Not legal advice; transfer basis and DPAs
are for the lawyer and the CEO (LG-12).** "Region" is what our own config or docs say; "[confirm]" means it comes from the provider and is not checked.

| Processor | Used for | Data it receives | Region | On at launch? | Where in code |
|---|---|---|---|---|---|
| Google: Firebase Auth, Cloud Firestore, Cloud Functions, Cloud Storage, Cloud Tasks, Secret Manager, FCM | Sign-in, all app data, files, server code, jobs, keys, push | Email, password hash, every record, files, push tokens, IP and request data | US: Firestore `nam5`, functions `us-central1` (DECISIONS 2026-12-18) | Yes | `core/identity/firebase-adapters.js`, `data/store/firestore-backend.js`, `functions/runtime/ctx.js` |
| Google reCAPTCHA Enterprise (App Check) | Blocks abuse of the callables | Browser signals, may set cookies | Google [confirm] | Not yet (site key empty, OP-11) | `doors/backends.js`, `app/config.js` |
| Anthropic (Claude API) | AI tasks, receipt and label reading | Only the task input (text, numbers, photos) after AI consent; no email | US [confirm; a US-only processing option exists, docs/architecture/10-ai.md] | Yes, once `ANTHROPIC_API_KEY` is set | `functions/ai/anthropic.js`, `functions/ai/door.js` |
| OpenAI (speech to text) | Voice input where the device cannot transcribe | The audio clip (not stored) after AI consent | US [confirm] | When `VOICE_API_KEY` is set | `functions/adapters/voice.js` |
| Paddle (merchant of record) | Web checkout, plans, refunds, cancel portal | What the buyer gives at checkout; a random `billingId`; subscription ids. No health data | UK and others [confirm] | When the account exists (BL-1) | `functions/billing/paddle.js` (incl. `cancelForDeletion`) |
| Apple App Store, Google Play | Store purchases (phone apps, later) | Purchase records | Their regions | No (no store app in v1) | `functions/billing/apple.js`, `google.js` |
| Resend | Email (data export link; ops alerts) | Email address, message | US [confirm] | When `RESEND_API_KEY` is set | `functions/adapters/resend.js` |
| Kroger Public API | Grocery "send to my store" (Home plan) | Product names and amounts, ZIP code, store id, OAuth tokens (sealed) | US | When keys and flag are set | `functions/grocery-kroger.js` |
| Plaid | Bank link (US, CA) | Bank sign-in via Plaid Link; accounts and transactions back | US, CA | **No** (needs two-step sign-in; `bankStatus` says so) | `functions/adapters/plaid.js` |
| TrueLayer | Bank link (UK) | As Plaid | UK | **No** (same) | `functions/adapters/truelayer.js` |
| Mapbox | Travel times, place lookup | Start/end points, place text | US [confirm] | When `MAPBOX_TOKEN` is set | `functions/adapters/mapbox.js` |
| Open-Meteo | Weather | Location rounded to 2 decimals (about 1 km) | Europe [confirm] | Needs the commercial plan (LG-24) | `functions/adapters/openmeteo.js` |
| Open Food Facts, Open Beauty Facts, Open Products Facts | Food and beauty barcodes and search | Barcode or search words; from the browser also the IP | France | Yes (no key) | `functions/adapters/openfoodfacts.js`, `openbeautyfacts.js`, `features/diet/food-db.js` |
| USDA FoodData Central | Food search | Search words, from the browser (IP) | US | Yes | `features/diet/food-db.js` (`api.nal.usda.gov`) |
| FatSecret | Food database (Premier) | Search words, barcode | [confirm] | When keys are set | `functions/adapters/fatsecret.js` |
| Junction, Terra | Wearable aggregators | Link ids, health readings they send | US or EU per account [confirm] | When keys are set | `functions/adapters/junction.js`, `terra.js` |
| Strava | Pledge activity days | OAuth token; activity dates only | US | When keys are set | `functions/adapters/strava.js` |
| Google Calendar, Microsoft Graph (Outlook), Apple iCloud (CalDAV) | Calendar sync, busy times | Chosen events, OAuth tokens or app password | Provider | When keys are set | `functions/calendar/sync.js` |
| Nager.Date | Public holidays | Country and year (no personal data) | Europe | Yes | `functions/calendar/sync.js` |
| Web push services (FCM, Apple, Mozilla) | Notifications | Push endpoint, generic notification text | Browser maker | When VAPID keys are set | `functions/push/` |
| Stripe | Pledge money stakes | Card details (held by Stripe) | [confirm] | **No** (locked off, `docs/legal/pledge-stakes.md`) | `functions/pledge/stakes.js` |
| Recipe sites (any) | "Recipe from a link" | Our server fetches the one page the person typed; the site sees our server, not the person | — | Yes | `functions/grocery-recipe.js` |
| GitHub Pages | Hosting today | IP and request data of every page view | US | Yes (until OP-1) | whole site |

Not processors: the self-hosted fonts (`design/kit/fonts`, OFL), the vendored Firebase SDK (`vendor/firebase`, Apache-2.0), the icon sprite
(Lucide ISC, Tabler MIT). The new app loads no Google Fonts and no analytics script (`app/csp.test.js`).

## 1. Libraries loaded in the browser

| Library | Version | Loaded from | Used in | Licence | What the licence needs | Today | To add |
|---|---|---|---|---|---|---|---|
| Firebase JS SDK (app, auth, firestore, *compat*) | 10.12.2 | `www.gstatic.com/firebasejs/` | Every page (`index.html`, `apps/*.html`, `gym/index.html`, `budget.html`, `migrate.html`) | Apache-2.0 | Keep the licence and NOTICE with copies we distribute. We do not redistribute (Google serves the files), so nothing is required on screen. | Yes | List here (done). If we ever bundle or self-host it, ship its `LICENSE`/`NOTICE`. |
| Firebase JS SDK (app, app-check, auth, firestore, functions; modular) | 10.14.1 | our own origin, `vendor/firebase/10.14.1/` (made by `tools/release/vendor-sdk.js`) | the new app's doors, admin, the grocery helper page (`doors/sdk-pins.js`, checked by SHA-384 before import) | Apache-2.0 | Keep the licence and NOTICE with the copy: `vendor/firebase/10.14.1/NOTICE.txt`. | Yes | Audited in CI (`checks.yml` audit job, `tools/release/sdk-audit.js`). |
| Chart.js | 4.4.1 | `cdnjs.cloudflare.com` | `apps/diet.html`, `gym/index.html` | MIT | Keep the copyright and licence notice with the code. The CDN file normally carries the MIT banner. | Yes (via CDN file; **Check**: banner not re-read in this review, CDN blocked) | List here (done). If self-hosted, keep the banner comment. |
| Lucide icons (UMD build) | 0.468.0 | `unpkg.com` | `index.html`, `apps/budget.html`, `apps/clock.html`, `budget.html` | ISC (parts derived from Feather Icons, MIT) | Keep the copyright and permission notice with copies. No on-screen credit needed. | Yes (via CDN file; **Check** as above) | List here (done). If icons are copied into our own SVG sprite, add the ISC + MIT notice in a `LICENSES/` file. |

Notes for the security lead (not a licence issue): none of the CDN `<script>` tags carry `integrity=`
(Subresource Integrity) hashes, so a compromised CDN could change what runs. Pinned versions help but
are not the same thing. See rules K-*.

Development-only tools in `tools/` (not shipped to users): Playwright (Apache-2.0) and pngjs (MIT),
used by the test and screenshot scripts. No notice is needed on the site.

## 2. Fonts (Google Fonts)

All fonts are loaded from `fonts.googleapis.com` / `fonts.gstatic.com`.

| Font | Weights used | Used in | Licence | What the licence needs | Today |
|---|---|---|---|---|---|
| Inter | 400–800 | Every page; banners fall back to it | SIL Open Font License 1.1 | Free to use on websites. Notice only needed if we bundle/redistribute the font files; may not sell the font by itself. | Yes |
| Manrope | 500–800 | Most `apps/*.html`, `gym/index.html`, `budget.html` | SIL OFL 1.1 | Same as above | Yes |
| Fraunces | 400–800 (opsz) | `apps/pledge.html` | SIL OFL 1.1 | Same as above | Yes |
| JetBrains Mono | 500–700 | `apps/clock.html` | SIL OFL 1.1 | Same as above | Yes |
| Barlow, Barlow Condensed | 400–800 | `gym/index.html` + `gym/gym-v2.css`, `apps/diet.html`, `apps/todo.html`, `apps/clock.html` | SIL OFL 1.1 | Same as above | Yes |

Privacy note: every page view sends the visitor's IP address and browser details to Google to fetch the
fonts. That is fine for two people, but if the app is ever offered to others (G-6), especially in the
EU/UK, a German court has treated this as a data transfer that needs consent. Self-hosting the font
files (still OFL; then include the OFL text) removes the issue.

## 3. Outside services and APIs

| Service | Used for | Where in code | Licence / terms | Key conditions that matter to us | Credit required | Today | To add |
|---|---|---|---|---|---|---|---|
| **Firebase Auth + Cloud Firestore** (Google), project `iron-log-bfc55` | Sign-in and all app data | `assets/firebase-config.js` (plus an older copy at top of `apps/app.js`), every page | Google APIs Terms, Firebase/Google Cloud terms, Firebase data-processing terms | The web config (incl. `apiKey`) is meant to be public: it identifies the project, it is not a password. Protection comes from **Firestore Security Rules**, an API-key **HTTP-referrer restriction** in Google Cloud console, and optionally **App Check**. The rules file is **not in this repo**, so this review could not see them. Spark (free) plan has daily quotas; Blaze is pay-as-you-go (see LEGAL.md LEG-009). | None on screen | **Check** (rules and key restrictions not visible) | Security lead to confirm rules allow only the two accounts, and that the key is referrer-restricted to the Pages domain. |
| **Open Food Facts** | Diet: product search and barcode lookup | `apps/diet.html` (`offFetch`, `cgi/search.pl`, `api/v2/product`) | Database: **ODbL 1.0**; individual contents: **DbCL 1.0**; product images: **CC BY-SA 3.0**. API usage conditions. | 1. **Attribution**: say the data is from Open Food Facts, with a link, where it is shown. 2. **Share-alike**: if we *publicly* offer a database that mixes their data with ours, it must also be open (ODbL). Two people's private Firestore copy is not "public use", but this changes if the app is shared (G-6). 3. Send a **custom User-Agent** naming the app (browsers may not let us set it; the documented fallback is `app_name` / `app_version` query parameters). 4. Rate limits per IP: about 15 product reads/min, 10 searches/min; no search-as-you-type. 5. Data is user-contributed, no accuracy guarantee. 6. API v2 is deprecated; v3 is recommended. | "Data from Open Food Facts" with a link to `https://world.openfoodfacts.org`, plus a licence mention (ODbL) | **Partly**: the app saves `source:'Open Food Facts'` and the note "Community data — verify against the package" on the food, but no visible credit link or licence mention in the search results; no app identifier sent. | Add a one-line credit under the search results and on foods whose source is Open Food Facts: "Data from Open Food Facts (ODbL)" linking to their site and licence. Add `app_name=HomeHub` to calls. Keep search on button press only (already so). |
| **Google Gemini API** (Google AI for Developers) | Diet "Ask AI": food lookup with **Grounding with Google Search**, nutrition-label photo reading; voice assistant | `apps/diet.html` (`generativelanguage.googleapis.com`, `google_search` tool), `assets/voice.js` | Google APIs Terms + **Gemini API Additional Terms**; Generative AI Prohibited Use Policy | Each user brings their **own API key**, stored in that browser (`localStorage` key `nourish-gemini-key`) and in Firestore under the signed-in account (`apps/nourish-diet-v2/data/aiKey`), sent straight to Google. Must be **18+**. On the **free (unpaid) tier**, Google may use prompts, photos and answers to improve its products and **human reviewers may read them**; Google says not to send sensitive or personal information. The terms say not to use the service **to give medical advice** or in clinical practice. **Grounding with Google Search**: grounded answers must be shown **with the Search Suggestions** Google returns (`searchEntryPoint`), links must go straight to their pages, and grounded text may only be stored for limited periods (about 30 days; chat history up to 6 months); no caching or training on it. Users in the EEA/UK/Switzerland may only be served via **paid** services. | Show Google's Search Suggestions chip with grounded answers | **Partly**: answers are labelled ("Official data / Similar published item / Estimate", "From label photo", "treat as a rough guess") and source links are shown; **Search Suggestions (`searchEntryPoint.renderedContent`) are not shown**, and grounded values are **saved permanently** into the food library. | Render `searchEntryPoint.renderedContent` under grounded answers. Treat saved values as the user's own entry (they edit and confirm). Add a short note in the key screen: "Free keys: Google may review what you send; don't send personal details." Owner decision on storage: see LEGAL.md LEG-006. |
| **Open-Meteo** forecast API | Hub weather widget | `assets/app.js` and `apps/app.js` (`api.open-meteo.com/v1/forecast`) | Free API for **non-commercial** use; data under **CC BY 4.0** | Non-commercial only (private apps without ads/subscriptions qualify). Under 10,000 calls/day, 5,000/hour, 600/min per IP. **Attribution required** next to where the data is shown. | Link "Weather data by Open-Meteo.com" to `https://open-meteo.com/` | **No**: credited only in an HTML comment in `index.html`, nothing visible. | Add the visible credit link in the weather widget (expanded view is enough). |
| **Open-Meteo Geocoding** API | City search for the weather widget | `assets/app.js`, `apps/app.js` (`geocoding-api.open-meteo.com/v1/search`) | Open-Meteo terms; place data from **GeoNames, CC BY 4.0** | Same as above | Credit GeoNames (can sit in the same line: "Weather data by Open-Meteo.com · places: GeoNames") | **No** | Add with the line above. |
| **GitHub REST API** | App auto-discovery (lists files in `apps/`) | `assets/app.js`, `apps/app.js` (`api.github.com/repos/<owner>/ironlog/contents/apps`) | GitHub Terms of Service, API terms | Unauthenticated: 60 requests/hour per IP. No token is used or exposed (good). The call reveals nothing new because the repo is public. | None | Yes | Nothing. Note: if the repo goes private (LEGAL.md LEG-004), this call fails without a token; replace it with a static list. |
| **GitHub Pages** | Hosting the site | whole repo | GitHub Terms of Service, Acceptable Use Policies, GitHub Pages limits | Not meant for commercial sites or e-commerce. Content must not infringe others' rights; GitHub acts on **DMCA takedown notices** (can disable the repo/site). Soft limits: 1 GB published site, 100 GB/month bandwidth; files over 100 MB rejected. **Pages from a private repo needs a paid plan (Pro or higher), and the published site is still public** unless on Enterprise Cloud with access control. | None | Yes for use type and size (banners ~47 MB in total). **Risk** for content rights (LEGAL.md LEG-001, LEG-002). | Decisions in LEGAL.md. |
| **Browser speech recognition** (Web Speech API) | Voice assistant | `assets/voice.js` (`SpeechRecognition`) | Browser vendor terms (Google for Chrome, Apple for Safari) | In Chrome, the audio is sent to Google's servers to be transcribed; Safari may use Apple servers. Nothing for us to credit. | None | Yes | Mention it in a privacy note if the app is ever shared (G-6). |
| **Browser notifications** (Notification API) | Water and reminder alerts while a tab is open | `assets/app.js` | Browser feature, no terms | Permission is asked first (good). | None | Yes | Real push later needs Firebase Cloud Messaging + Blaze (LEGAL.md LEG-009). |
| Retailer links (Costco Same-Day, Target, Sephora) | Grocery and Skin "buy again" links | `apps/grocery.html`, `apps/skin.html`, `apps/schedule.html` | Plain hyperlinks; brand names used only to name products | Naming a product to link to it is ordinary (nominative) use. No logos or product photos are copied. | None | Yes | Nothing. |

## 4. Images, icons and other assets in the repo

Provenance was checked from the files' embedded metadata (C2PA "content credentials").

| Asset | Files | What it is | Source / licence | Today | To do |
|---|---|---|---|---|---|
| App icons | `icon-192.png`, `icon-512.png`, `icon-maskable-*.png` | Original house mark | `icon-192/512` carry C2PA data (AI-made); maskable versions have none. Original artwork, no third-party marks seen. | Yes | Record the source in this table when known. |
| Hub tile icons | `tile-icons/*.png` (8) | Flat original icons (calendar, broom, basket, dumbbell, droplet, tick...) | C2PA data present (AI-made). No brand marks seen. | Yes | None. |
| Diet/Training home-screen icons | `apps/icons/*.png` (6) | Ring and dumbbell marks | No metadata; same style as tile icons. | Yes | Confirm source. |
| Lifestyle banner art | `assets/banners/` chess-king, gold-vault, leather-briefcase, luxury-yacht, mansion-gates, penthouse-office, private-jet, rotary-telephone, speedboat, tailored-suit, vintage-sedan | Generic luxury objects | All carry **OpenAI / ChatGPT C2PA** credentials (AI-generated). OpenAI's terms give the user the output; no real brands seen in the chess king image; other files not inspected one by one. | Yes (low risk) | Spot-check each for logos or badges (e.g. on the jet, yacht, sedan). |
| **Porsche car images** | `assets/banners/porsche-911gold.png`, `porsche-black.png`, `porsche-gold.webp`, `porsche-grey.png`, `porsche-showroom.jpg` | Real Porsche models; the Porsche crest is visible on at least one; banner titles reference "911 Turbo" | **Unknown source**, no metadata. `porsche-black.png` has a fake "transparent" checkerboard baked into the image, typical of pictures copied from free-PNG websites. Likely someone else's photos. | **No** (no licence on record) | See LEGAL.md **LEG-002**. |
| **Film/TV character banners** | `assets/banners/custom/01-…08-*.html` (each embeds 1–2 large PNGs) | Photorealistic portraits of Don Vito Corleone, Michael Corleone, Thomas Shelby, Harvey Specter, Jon Snow, James Bond (with an Aston Martin-style car), John Wick, Rocky Balboa, with film lines and titles | Images carry **OpenAI / ChatGPT C2PA** credentials (AI-generated), made to look like the characters as played by the original actors. Characters, titles and some lines belong to the studios; actors' likenesses carry personality rights. **No licence.** | **No** | See LEGAL.md **LEG-001**. |
| Emoji / symbol characters | e.g. warning sign in Diet results, timer in Skin toast | Rendered by the user's system font | No licence needed (system fonts). | Yes | Design rule says real icons, not emojis (U-rules), not a legal issue. |

## 5. Our own code

There is **no `LICENSE` file** in the repo. That means the code is "all rights reserved" by default:
people can view and fork it on GitHub (GitHub's terms allow that for public repos) but have no licence
to reuse it. That is fine for a personal app. Do **not** add an open-source licence while the repo
contains third-party content we have no rights to (LEG-001, LEG-002), because a licence file could be
read as offering those too.

## 6. Credits to add to the app (summary)

| Where | Text | Why |
|---|---|---|
| Diet, under Open Food Facts results and on foods sourced from it | "Data from Open Food Facts (ODbL)" with links to the site and licence | ODbL attribution (G-2) |
| Diet, under grounded "Ask AI" answers | Google's Search Suggestions chip (`searchEntryPoint.renderedContent`) | Gemini grounding terms (G-2) |
| Hub weather widget (expanded view) | "Weather data by Open-Meteo.com · places: GeoNames" with links | CC BY 4.0 (G-2) |
| Settings / About page (new, one screen) | List of libraries and fonts with licences, pointing to this file | Good practice; makes G-1 visible |

Each of these is a small visible change, so per the standing rules it needs a mockup and the owner's OK
before it is built.
