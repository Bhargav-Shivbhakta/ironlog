# Languages: catalogue, check and translation pipeline

CEO 2026-12-26: Wrenna ships in 12 languages: English, Spanish, French, German, Portuguese (Brazil), Italian, Hindi, Telugu, Japanese,
Korean, Chinese (Simplified) and Arabic. AI writes the first draft, and paid native speakers check every string before a language ships.
**Wrenna launches in English.** The other languages come after launch, one app at a time. Until then `LANGUAGES_ON` is `false`
(`core/i18n/current.js`): everyone gets English, and every screen and date is exactly as it is at launch. Rules: docs/RULES.md section I.

| Piece | Where | What it does |
|---|---|---|
| Runtime | `core/i18n/` | `t('area.key', 'English', vars)`, ICU messages (`icu.js`: placeholders, plurals with every CLDR form, select), `list()` (Intl.ListFormat), the 12 languages (`langs.js`), the current language and locale (`current.js`, small enough for core/region) |
| Formats | `core/region/region.js` | Dates, numbers, money, units, month and day names, and the first day of the week, from Intl for the language plus region (`de-AT`, `ar-SA`). Native digits are a choice (`digits`). English output is unchanged (`region.test.js`); the other languages are covered by `languages.test.js` |
| Catalogue | `i18n/en/<area>.json`, `i18n/meta.json` | Every word people read, one file per area, with stable keys. `meta.json` holds where each word comes from, its kind, and whether it is a health or money string (high priority) |
| Finder | `tools/i18n/extract.js` (`lexer.js`, `classify.js`) | Rebuilds the catalogue from the code: `node tools/i18n/extract.js`. A message keeps its key |
| Check | `tools/check/i1-strings.js` (rule I-1) | Fails on a word that is not in the catalogue, on a file with more words outside `t()` than `tools/check/i18n-baseline.json` allows (a new file allows none), on bad `t()` calls, and on translations with other placeholders, tags or quotes. **Report-only until `LANGUAGES_ON`**; run it with `--strict` to see the real verdict |
| Migration | `tools/i18n/wrap.js` | Rewrites a file's words into `t()` calls with the catalogue's keys. It folds `'Pay ' + x.name` chains and `${n} item${n === 1 ? '' : 's'}` into one ICU message each, turns `.join(', ')` into `list()`, and lists the sentences it cannot rewrite safely so a person can |
| Glossary | `i18n/glossary.json` | Wren and Wrenna are never translated. It also holds the app names per language (proposals, `needsReview`), fixed terms and the tone per language |
| Drafts | `tools/i18n/translate.js` | `ANTHROPIC_API_KEY=… node tools/i18n/translate.js --lang=de --area=settings`. It sends batches to Claude with the glossary and checks every answer (placeholders, plural forms, tags, quotes, Wren kept). A bad answer is retried once and then refused. It writes `i18n/<lang>/<area>.json` and marks each string `needsReview: true` in `i18n/review/<lang>.json`. If the English changes, the string is drafted again. `--dry` gives counts only |
| Review packs | `tools/i18n/review-pack.js` | `--out=<dir>` writes one CSV per language (key, area, priority, flags, English, translation, screenshot, notes, words), with health and money strings first, plus `summary.csv` (the reviewer cost). `--build` writes `i18n/<lang>.json`, the merged table the app loads |

Tests: `node --test core/i18n/*.test.js core/region/*.test.js tools/i18n/*.test.js`.

## After launch, app by app (in this order)

1. Shell, navigation and sign-in. 2. Paywall and Settings. 3. Today. 4. The apps, smallest first. For each area:
   `node tools/i18n/wrap.js <files> --left` (dry run), then `--write`. Rewrite each listed sentence as one message by hand. Run the
   node suite, `node tools/i18n/extract.js` and `node tools/check/i1-strings.js --update-baseline`. Then translate the area, write its
   review pack and take its screenshots in Arabic, Hindi, Japanese and German at 390 and 1440.
2. The app hooks (kept out of the repo until then): `doors/look-boot.js` sets `lang`, `dir` and `data-script` before the first paint.
   `doors/boot.js` awaits `core/i18n` `load()` and then imports the door dynamically, so words built when a module loads are translated
   too. `core/ui/icon.js` marks direction icons (`icon--dir`). `design/kit/i18n.css` adds the script fonts (system fonts, no download),
   line height for Devanagari, Telugu and Arabic, and mirroring. `tools/release/build.js` copies `i18n/<lang>.json` into the build.
3. Right-to-left: convert physical left/right CSS to logical properties, app by app, and check every app in Arabic at 390 and 1440.
4. Settings: the Language row, with the 12 languages named in their own language. It defaults to the device language, and the choice is
   saved per person in `settings/region` and synced. Turn `LANGUAGES_ON` on once the first language has passed review.
5. Wren answers in the person's language: the client sends `locale`, and `functions/ai/prompt.js` `system(task, locale)` adds one
   uncached line ("Write every text field in …"). The safety rules in prompt.js and safety.js are not changed.
6. Server texts (push notifications and emails) read the person's language from their settings, with a CJS twin of `t()` reading
   `i18n/<lang>/server.json`.
7. Static pages (help pages, the legal page titles, 404/500/offline) get one copy per language at release.
