# The landing site (site/)

The public landing page at `/` (Firebase Hosting; the app is at `/app/`), built from section modules so the admin site can change it
without code. The three approved concepts (`design/landing-c1.html`, `-c2`, `-c3`) were split into sections on 2026-12-22; those files
stay as the record of the approved designs.

| Path | What |
|---|---|
| `index.html` | the live page: the bundled default (`landing/default-config.json`, variant `mix`) built in, then `landing/landing.js` |
| `landing/c1/`, `c2/`, `c3/`, `mix/` | the four variants as fixed pages (design review; they never read the config) |
| `landing/sections/<id>/` | one section: `section.html`, `section.css` (scoped to `.ls-<id>`), `section.js` (`export function mount(root)`) when it has behaviour |
| `landing/sections/registry.json` | every section (family, role, copy fields and their limits, anchors, params) and every variant's section list |
| `landing/kits/<family>/` | what a concept's sections share: `kit.css` (tokens and shared components, scoped to `.lp-<family>`), `kit.js` (c1, c2, c3) |
| `landing/assemble.js` | builds a page from sections (Node and browser, strings only) |
| `landing/config.js`, `config.schema.json` | the page config: validator and schema (they must agree: `test/config.test.mjs`) |
| `landing/landing.js`, `boot.js`, `head.js` | the live page's config step, the mount step, the pre-paint classes |
| `landing/unify.css` | the mix's seams: one container, gutter ladder and heading voice across concepts |

Families: `c1` (one day, the scroll is the clock), `c2` (the live playground and one sample household), `c3` (Wren builds the nest), `sh`
(shared closing sections: pricing, faq, signup, footer, announcement).

## Sections

`c1-nav`, `c1-day-story` (six hours, with the hero), `c1-day-story-3h` (6:30 am, 5:10 pm, 10:30 pm, no hero; same folder, params),
`c1-apps-table`, `c1-pricing`, `c1-footer`, `c2-nav`, `c2-hero-playground`, `c2-tiles`, `c2-two-screens`, `c2-vault`, `c2-pricing`,
`c2-footer`, `c3-nav`, `c3-nest-film`, `c3-scenes`, `c3-hey-wren`, `c3-share`, `c3-pricing`, `c3-footer`, `pricing`, `faq`, `signup`,
`footer`, `announcement`.

How a section stays independent:
- **CSS** every selector starts at the section root (`.ls-<id>`) or its kit root (`.lp-<family>`); keyframes carry the family prefix.
  Tokens are set on the root, so two concepts on one page never see each other's values. The root is `display:flow-root`, so margins stay inside.
- **Ids** are `<id>--<name>`, except page anchors (`price`, `faq`, `signup`, `hey`, `day`, ...). A second section with the same anchor keeps
  a prefixed id (assembler). Links to an anchor that is not on the page hide themselves (nav and footer).
- **JS** `mount(root)` queries inside `root`. Sections of one concept share their kit module (the c2 household, the c3 animation loop and
  pause, the c1 helpers), so they cooperate in any order and work alone. A section that fails to start is logged and skipped.
- **Assets** are written `@root/…` in `section.html`; the assembler puts the path to the site root there.

## The config (`site/landing` in Firestore)

Readable by anyone, writable only with the custom claim `admin:true` (`firestore.rules`, tested in `test/rules/landing.test.js`).
Keys (full rules: `config.schema.json`):

| Key | Meaning |
|---|---|
| `variant` | `c1`, `c2`, `c3`, `mix` or `custom` |
| `sections` | for `custom`: section ids in order (unknown or repeated ones are dropped; at least one main section) |
| `abTest` | `{variants:[2-4], split:[whole %, sum 100], key?}`; sticky per browser (localStorage `wrenna.landing.ab.<key>`, the pick only) |
| `copy` | `{<section id>: {headline?, subline?, cta?}}`, only the fields the registry lists, within its limits (over the limit: the section keeps its text) |
| `prices` | `{free?, app?, all?: {amount (24), note (60)}}`, display text only |
| `announcement` | `{text (140), link?: {href (site path or https), label (40)}, until?}` |
| `signup` | `waitlist` (the default while the site says coming soon: buttons go to the email form, `POST /api/landing-waitlist`, and the page says it opens soon) or `open` (buttons go to the app; also turn on "Open sign-up", `config/flags.signupsOpen`, or the server refuses new accounts) |

The build writes the default mode into the live page (`assemble.js` `modeHtml`): `[data-mode="open"|"waitlist"]` blocks hidden or shown,
create and join buttons pointed at the form with their own address and text kept in `data-open-href` / `data-open-text`, so a published
`open` config puts them back. Sections write `@site/` for a page of the landing site itself (`@site/leave/`, the waitlist's remove-me page).
The waitlist answers the same `{"status":"ok"}` for a new and a listed address (the page tells "already" from `joined.js`, a short hash per
address in this browser only); it and `POST /api/landing-waitlist-leave` (`site/leave/`) need an Origin of ours and JSON, and are limited per
caller IP (the trusted X-Forwarded-For hop, hashed, `LIMITS.waitlistIp`). The four design pages are written in waitlist mode too. All config text is set with `textContent`. Order of trust: localStorage copy from the last visit, else Firestore (REST, 450 ms), else the
bundled default; the page is complete before any of it.

Counting: one `view` per variant per visit, and a `signup` (create clicked in open mode, or a waitlist email kept), sent as
`{"variant","event"}` to `POST /api/landing-event` (function `landingEvent`, `functions/ops/landing.js`). Stored per UTC day in ten shards,
`siteStats/<YYYY-MM-DD>_<0-9>` = `{day, shard, variants: {<variant>: {view, signup}}, updatedAt}`; the admin site reads and sums a day's
shards (`sumDays` in the same file). No IP, user agent, cookie or id is read or kept. `?variant=c1` previews a variant without counting.

## Name, search and sharing, legal

- **The name** comes from `core/brand.js` (`BRAND.name`). Sections and `registry.json` write `@brand`; the assembler puts the name in
  (`wrap(..., {brand})`), the build writes it into `registry.js` (`brand`) and on `<html data-lp-brand>`, where section scripts read it.
  A test fails if a section spells the name out.
- **Search and sharing**: the live page has a canonical address, Open Graph and Twitter tags and the picture `landing/og.png` (1200 x 630,
  the mix's first screen, real app on sample data: `tools/landing/og-image.mjs`); the four design pages are `noindex`. `robots.txt` and
  `sitemap.xml` (the live page and `app/legal/*`) are written by the build. The public address is `registry.json` `site.origin`
  (wrenna.app until the domain is confirmed, LG-21). Every page opts out of forced dark mode (`color-scheme: only light`): each section
  paints its own paper.
- **Legal**: every footer links Privacy, Terms, Cookies, Accessibility, the health notice and Refunds (`app/legal/`).

## Working on it

```
node tools/landing/build-pages.mjs                 # after any section change: the four pages, site/index.html, registry.js, default-config.js
node --test site/landing/test/*.test.mjs           # config, schema, registry, scoping, ids, assembler
NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/landing/config-check.mjs --base http://127.0.0.1:8941   # the live page in a browser
NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/landing/compare.mjs --pairs c1,c2,c3                    # originals vs sections, frame by frame
```
Heavier checks (run them on GitHub, `node tools/ci/submit.js`, with a static server on 8941 in the same command):
```
node tools/landing/sections-check.mjs --widths 390,1440   # every section alone and all of them shuffled: shown, started, no error, no repeated id, nothing wider than the screen; banner end date, ?preview=1, c3 waitlist
node tools/landing/soon-check.mjs --shots DIR          # coming soon: every design at 390 and 1440, light and dark: every create/join button lands on the form, the form posts to a stub, the leave page
node tools/landing/a11y-check.mjs                         # keyboard (every stop on screen with a ring, reaches the footer), reduced motion, axe WCAG 2.1 AA, dark setting changes nothing
node tools/landing/perf.mjs --runs 3                      # LCP / CLS / FCP on slow 4G with a 4x slower CPU, gzipped, Firestore blocked (budget LCP 2.5 s, CLS 0.1)
node tools/test/ui-check.js site/landing/mix/index.html --widths 390,1440 --no-toast   # overlap, text size, targets, contrast
LOOK=precision node tools/test/buttons.js site/index.html site/landing/mix/index.html   # button colours from real pixels
```
`tools/landing/split.mjs` is the one-time migration that made the c1/c2/c3 sections from the concept pages (markup and CSS); rerunning it
overwrites their `section.html`/`section.css` (not the `section.js` files, which were rewritten by hand).
The release build copies `site/` to the root of `dist/` (`tools/release/site.js`).
