# Rules

Numbered so that every review, check and sign-off can name the rule it applies. The owner of each area is in
[TEAM.md](TEAM.md). "Check" says how the rule is enforced: **script** (automatic, in `tools/check/`), **review**
(a lead or reviewer), or **verifier** (independent testing). Rules marked *(target)* apply to the new structure;
until it exists, the current code follows them where possible.

## The goal above every rule (CEO, 2026-12-15)

**Make people's lives simple.** Home Hub should feel as natural as an app that came with the phone, so people build it into their day without thinking. The end goal is the user experience; every rule below serves it. When a rule and the experience disagree, raise it with the CEO.

What that means in practice (checked by the design critic, U-9, and the verifier):
- **Daily jobs take one or two taps** from Today; weekly jobs at most three. Count the taps for every core job (core-jobs.md).
- **Nothing to learn:** a first-time user can do each daily job without help; controls say what they do.
- **The app does the remembering:** sensible defaults, smart suggestions and reminders, so people type and decide as little as possible.
- **Calm, not crowded:** each widget shows the one or two things that matter now; everything else waits in a sheet.
- **Always forgiving:** every change can be undone, nothing is lost, nothing surprises.
- **Fast:** Today opens and responds instantly, on and offline.

## P: Process (owner: Program lead)

| # | Rule | Check |
|---|---|---|
| P-1 | Never lose a feature, function, control or link. A feature may move but must not disappear unless the owner decides so (logged in DECISIONS.md). If a feature makes no sense any more, do not port it silently and do not drop it silently: explain it to the owner in plain words and ask; he may remove it (CEO, 2026-12-17). | verifier |
| P-2 | Mockup before any layout or behaviour change; wait for the owner's OK. Bug fixes that restore intended behaviour may ship with before/after screenshots. | review |
| P-3 | Every task is on BOARD.md with one owner, its rules and a done-checklist. | review |
| P-4 | Every hand-off is signed in SIGNOFF.md. A task is Done only with all sign-offs and the owner's confirmation. | auditor |
| P-5 | The builder never verifies their own work. | auditor |
| P-6 | Report honestly, including what was not tested. | auditor |
| P-7 | Keep messages to the owner short; send files or push, then say what changed in a line or two. | review |
| P-8 | At the end of every session, update MEMORY.md, BOARD.md and STATUS.md. | auditor |
| P-9 | The repo is public: no personal data (emails, weights, health, money details) in docs or new files. | script + review |

## A: Architecture (owner: Architecture lead) *(target)*

| # | Rule | Check |
|---|---|---|
| A-1 | One app, many doors: one codebase and one data model; each home-screen icon is an entry page into it. | review |
| A-2 | No file over 400 lines (HTML, JS, CSS). Split by feature, not by size. | script |
| A-3 | Load on demand: an entry page loads only the shell and its landing screen; every other screen and widget loads when opened. | script (budget) |
| A-4 | Folders: `core/` (shared), `design/` (system), `data/` (one module per data type), `features/<app>/` (screens, widget, landing), `doors/` (entry pages, icons, manifests). | review |
| A-5 | Features only talk to other features through `data/` modules or `core/` events, never by reaching into another feature's files. | script (imports) |
| A-6 | Source is plain HTML/CSS/JS modules that run as written, with no local build. A release step in CI may only minify, hash file names and write preload lists (owner, OD-1, 2026-12-13); the unprocessed source must still run. | review |
| A-7 | Each phone app has its own manifest, icon, name, colour and a scope that covers only itself. | script |

## D: Data (owner: Data lead) *(target)*

| # | Rule | Check |
|---|---|---|
| D-1 | Each kind of data is stored once, in one place; other features refer to it by ID, never copy it. | review + script |
| D-2 | Only its `data/` module reads or writes a data type. No Firestore path anywhere else. | script |
| D-3 | Small records, not whole-state documents: one record per item (a meal eaten, a set, a chore done). | review |
| D-4 | Every write records who and when, so two devices can't silently overwrite each other. | review |
| D-5 | Any change to stored data has a migration plan: backup, dry run, conversion, before/after counts, rollback. The owner approves before it runs. | verifier |
| D-6 | Reads are cached (`core` cache); an app open costs at most the read budget (S-4). | script |

## C: Code (owner: Core engineer)

| # | Rule | Check |
|---|---|---|
| C-1 | No duplicate helpers: dates, formatting, toasts, escaping, profile picker, sign-in and Firestore access exist once in `core/`. | script (duplicate finder) |
| C-2 | Each app is switched to its new version only after the new version passes verification; until then its current version keeps working as it is (no half-switched apps). There's no long side-by-side period (see DECISIONS.md). | verifier |
| C-3 | Every user action that saves data shows success or a clear error, and never fails silently. | verifier |
| C-4 | Every bug fix gets a regression check in `tools/test/`. | review |

## U: Design (owner: Design lead)

| # | Rule | Check |
|---|---|---|
| U-1 | A finished, professional product, at the level of an Apple app: calm, clear, consistent. | review |
| U-2 | Only design-system tokens: no colour, font size, radius or shadow written by hand. | script |
| U-3 | Only design-system components (card, list row, tabs, sheet, button, field, widget); no one-off versions. | review |
| U-4 | Each app has one accent colour; the navigation takes on the open app's colour. All apps use the light theme except **Training, which uses the dark theme**. Both themes come from the same design system (same components, type, spacing), so Training looks uniform with the rest, just dark. | review |
| U-5 | Real icons (one icon set), never emojis in navigation or buttons. | script + review |
| U-6 | No up/down stepper arrows. | script |
| U-7 | Show amounts the way people use them (for example grams of cooked food per plate for big-pot recipes). | review |
| U-8 | Shared things sit side by side for both people (Cook together, shared budget, shared tasks). | review |
| U-9 | **No slop** (CEO, 2026-12-14). Nothing reaches the CEO until a separate design critic, who did not make it, has reviewed real screenshots at 390, 820 and 1440 against the reference apps (Things 3, Apple's own apps) and found nothing that looks cheap, generic, template-like or unfinished. The critic checks every screen for: overlaps and clipping; misalignment (labels, baselines, icon centres); uneven or empty spacing; type hierarchy and weights; button and control craft; icon consistency; colour used with intent; motion that feels real, not decorative; empty states. "Works and passes contrast" is not enough. A failed critique goes back to the designer, never to the CEO. | design critic |
| U-10 | **Few words** (CEO, 2026-12-17: "they don't read it"). No paragraphs on any screen. An option shows its name only (plus a number if it is the point); no hint line under every option. A screen gets at most one short line of help (one sentence, about 12 words). Anything longer sits behind an info tap or "Why?". Warnings: one short line on screen, details behind the tap; legally required text may be longer but only behind the tap or on its own confirm sheet. Insights and messages talk like a friend to someone with zero background: advice first, one idea, everyday words, no percentages or jargon in the headline (e.g. "Sleep 6+ hours before gym days. You lift more when you do."); numbers only behind "Why?". The design critic checks this. | design critic |

## L: Layout (owner: Design lead)

| # | Rule | Check |
|---|---|---|
| L-1 | Four sizes, decided by available width: Compact < 600, Medium 600–1023, Expanded 1024–1439, Large ≥ 1440. | script |
| L-2 | Compact: bottom tab bar (four main + More), one column, details as bottom sheets. Medium (tablet): **side rail**, two columns, side sheets. Expanded: sidebar, card columns, and a right panel the **user can show or hide** (remembered per device). Large: content capped and centred. | review |
| L-3 | Nothing has a fixed width; every width from 320 to 2560 px works. | script (resize sweep) |
| L-4 | Components adapt to their own space (container queries), not the window. | review |
| L-5 | Same features at every size; only the arrangement changes. | verifier |
| L-6 | No sideways scrolling; wide tables scroll inside their own box. | script |
| L-7 | Respect the notch and home bar (safe areas); no bar floats mid-screen. | script + verifier |
| L-8 | Widgets: grid of 4 / 8 / 12 columns (Compact / Medium / Expanded+); small 2×2, medium 4×2, large 4×4; bigger widgets show more. | review |
| L-9 | One widget per feature, written once, used on Today, the laptop board and the app's landing page. | review |

## X: Accessibility (owner: Accessibility reviewer)

| # | Rule | Check |
|---|---|---|
| X-1 | Contrast ≥ 4.5:1 for text, ≥ 3:1 for large text (≥ 24 px, or ≥ 18.66 px bold), in both profiles and every theme. | script |
| X-2 | Phone body text **17 px** by default, with a "Larger text" setting for 18 px; never below 13 px anywhere; titles never wrap mid-word. | script |
| X-3 | Touch targets ≥ 44 px; nothing works only on hover. | script |
| X-4 | Every control has a label; icon-only buttons have `aria-label`. | script |
| X-5 | No text clipped, hidden behind bars or cut off in dropdowns. | script (clipping scan) |

## I: Languages (owner: Localisation lead) (CEO 2026-12-26: 12 languages; Wrenna launches in English and the languages follow after launch, app by app)

| # | Rule | Check |
|---|---|---|
| I-1 | Every word people read (screens, labels, toasts, errors, notifications, emails) comes from the message catalogue through `t('area.key', 'English', vars)` (core/i18n). No hard-coded words; files still outside t() may only shrink (tools/check/i18n-baseline.json). Report only until `LANGUAGES_ON` (core/i18n/current.js), strict after; `--strict` shows the real verdict now. | script (`i1-strings.js`) |
| I-2 | One message per sentence, ICU style: placeholders `{name}` and plurals `{n, plural, one {…} other {…}}`. Never build a sentence by joining pieces or by adding "s". | script + review |
| I-3 | Dates, times, numbers, money, units and the first day of the week go through core/region (Intl), with the locale's own digits where it uses them. | review |
| I-4 | Right-to-left: logical CSS (`margin-inline-start`, `inset-inline-end`, `text-align: start`), never left/right for layout; arrows that mean back/next mirror, play and check do not. | review + ui-check in Arabic |
| I-5 | Every translation is checked by a paid native speaker before its language ships (`needsReview` until then); health and money strings first. "Wren" is never translated. | review |

## S: Performance (owner: Performance engineer)

| # | Budget | Check |
|---|---|---|
| S-1 | Code loaded to show Today ≤ 150 KB (today 1,471 KB, see PERFORMANCE.md). | script |
| S-2 | Code loaded to open an app's landing page ≤ 80 KB (today 100–480 KB). | script |
| S-3 | First screen on a phone over 4G ≤ 1.0 s. | script |
| S-4 | Firebase reads to open an app ≤ 20. | script (trace) |
| S-5 | One Firebase connection per page; SDK loaded once. | script |

## W: Widgets (owner: Build lead)

| # | Rule | Check |
|---|---|---|
| W-1 | Every widget works in sizes S, M and L and shows more as it grows. | verifier |
| W-2 | A widget uses the same `data/` module and maths as its app, so numbers always match. | script (imports) |
| W-3 | Layouts are saved per screen size; widgets themselves are identical everywhere. | review |

## F: Features (owner: Quality lead)

| # | Rule | Check |
|---|---|---|
| F-1 | Every feature, control and cross-app link is listed in FEATURES.md with an ID before work on its app starts. | review |
| F-2 | A port is done only when every FEATURES.md entry of that app is ported and verified. | verifier |
| F-3 | Removing or merging a feature needs the owner's decision in DECISIONS.md. | auditor |

## Q: Quality (owner: Quality lead)

| # | Rule | Check |
|---|---|---|
| Q-1 | Before every push, all `tools/check/` scripts pass, including the security scan. | script |
| Q-2 | Verifiers test phone (390), tablet (820) and laptop (1440), both profiles, and the resize sweep. | verifier |
| Q-3 | No JavaScript errors on any screen. | script |
| Q-4 | Verifiers compare against the old app until it is retired. | verifier |

## K: Security (owner: Security lead)

| # | Rule | Check |
|---|---|---|
| K-1 | Firestore rules allow a signed-in user: their own `users/{uid}/…`; the other member of their household only the kinds of data the owner shares with them, at the level the owner set (*Not shared* / *Can view* / *Can view and edit*), never the never-shareable kinds; and their household's shared records. Membership, invites and `householdId` are changed only by Cloud Functions (admin SDK), never by a client. Every partner write is logged in the owner's edit history. Every write is stamped with the writer and server time, `owner` never changes, and old-model paths are read-only. The rules have automated emulator tests, and any change to them is reviewed by the security lead. (Amended 2026-12-13, owner's sharing decision; membership and history wording, data model revision 4.) | script + review |
| K-2 | No secrets in the repo: no passwords, private keys or personal AI keys. (The Firebase web config is public by design and is protected by K-1 and K-3.) | script (secret scan) |
| K-3 | The Firebase browser key is restricted to the site's domain and to the Identity Toolkit, Firestore and Token Service APIs. | review (console) |
| K-4 | Personal AI keys (Gemini) are stored only under the user's own data or on the device, never in code, and are never logged. | review |
| K-5 | All user text is escaped before it goes into the page; no `eval` or `new Function` on data; `innerHTML` only through the core's safe helpers. | script |
| K-6 | Outside scripts are pinned to exact versions from known CDNs; the content security policy allows only those. | script |
| K-7 | Only same-site redirects (for example `?open=` accepts this site's pages only). | script + review |
| K-8 | Sign-in: email and password through Firebase Auth only; no custom password handling; signed-out pages show only the sign-in. | verifier |
| K-9 | Imports (backups, JSON files, label photos) are validated before use and can't overwrite another person's data. | verifier |
| K-10 | Security review for every change that touches sign-in, data access, rules, imports or outside services. | review |

## G: Legal and compliance (owner: Legal and compliance lead)

The legal team flags risks and records the owner's decisions. It is not legal advice: anything serious goes to a real lawyer.

| # | Rule | Check |
|---|---|---|
| G-1 | Every library, font, icon set and image has a licence that allows this use, with the required credit, listed in THIRD-PARTY.md. | review |
| G-2 | Outside services (Firebase, Open Food Facts, Google Gemini, GitHub Pages, weather) are used within their terms; required attributions are shown (for example Open Food Facts data is under ODbL and must be credited). | review |
| G-3 | No copyrighted or trademarked material that we don't have rights to (real film or TV characters, brand logos, product photos) on the public site. The current Today banners featuring film/TV characters and brand cars are a flagged risk for the owner to decide on. | review |
| G-4 | Personal data stays out of the public repo (P-9). What's already public is listed in the privacy notes for the owner's decision. | review |
| G-5 | Health and nutrition numbers are estimates; screens that show AI or label-based nutrition say so. | review |
| G-6 | The app is for the two of us; if it is ever offered to anyone else, privacy policy, terms and data-protection duties must be in place first. | review |

## O: Documentation (owner: Documentation lead)

| # | Rule | Check |
|---|---|---|
| O-1 | Every change updates the docs it touches; the system map is regenerated. | script |
| O-2 | Every decision goes into DECISIONS.md with date and reason. | review |
| O-3 | MEMORY.md always says where we are, what's open and what's next. | auditor |

## R: Release (owner: Release manager)

| # | Rule | Check |
|---|---|---|
| R-1 | Bump `CACHE_NAME` in `sw.js` and the `?v=` of every changed file in the same commit. | script |
| R-2 | Commit from a terminal with a clear message; push to `main`; check the live site afterwards. | review |
| R-3 | Undo with `git revert`, never `reset --hard` + force push. | review |

## Open decisions (waiting for the owner)

- **W-OPEN-1:** Widget sizes shared across screens, or set separately per screen? Owner undecided; default until decided: each screen size keeps its own layout, the phone layout starts as a copy of the laptop one, and both can be edited. Revisit after the Today mockup.
- **P-OPEN-1:** Work list in the repo (BOARD.md, current) or GitHub Issues?
- **Q-OPEN-1:** Run the automatic checks on GitHub after every push?
- **G-OPEN-1:** The Today banners with film/TV characters and brand cars (assets/banners/): keep (private use only, and risky on a public site), replace with original artwork, or move off the public repo?
