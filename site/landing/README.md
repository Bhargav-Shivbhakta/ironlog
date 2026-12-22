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
| `signup` | `open` (buttons go to the app) or `waitlist` (buttons go to the email form; `POST /api/landing-waitlist`) |

All config text is set with `textContent`. Order of trust: localStorage copy from the last visit, else Firestore (REST, 450 ms), else the
bundled default; the page is complete before any of it.

Counting: one `view` per variant per visit, and a `signup` (create clicked in open mode, or a waitlist email kept), sent as
`{"variant","event"}` to `POST /api/landing-event` (function `landingEvent`, `functions/ops/landing.js`). Stored per UTC day in ten shards,
`siteStats/<YYYY-MM-DD>_<0-9>` = `{day, shard, variants: {<variant>: {view, signup}}, updatedAt}`; the admin site reads and sums a day's
shards (`sumDays` in the same file). No IP, user agent, cookie or id is read or kept. `?variant=c1` previews a variant without counting.

## Working on it

```
node tools/landing/build-pages.mjs                 # after any section change: the four pages, site/index.html, registry.js, default-config.js
node --test site/landing/test/*.test.mjs           # config, schema, registry, scoping, ids, assembler
NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/landing/config-check.mjs --base http://127.0.0.1:8941   # the live page in a browser
NODE_PATH=$(npm root -g) bash tools/ci/lock.sh node tools/landing/compare.mjs --pairs c1,c2,c3                    # originals vs sections, frame by frame
```
`tools/landing/split.mjs` is the one-time migration that made the c1/c2/c3 sections from the concept pages (markup and CSS); rerunning it
overwrites their `section.html`/`section.css` (not the `section.js` files, which were rewritten by hand).
The release build copies `site/` to the root of `dist/` (`tools/release/site.js`).
