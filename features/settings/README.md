# Settings v2 (the shared base, stage 1)

Built from the approved design (`/home/claude/work/review/settings-v2/SPEC.md` and its mockup; DECISIONS 2026-12-23).

| Piece | File |
|---|---|
| The row model (label, kind, owner, value, set, opts, rec, syn, show, to, where) and its checks | `rows.js` |
| The whole app's pages: Settings home, Notifications, Language and region, Appearance, Wren and voice, Automations, Privacy and data | `whole.js` |
| The page every app follows: Notifications, Sharing, own groups, Make it yours, Automations, Data, About, Coming soon | `template.js` |
| Each app's own rows | `features/<app>/settings.js` (Today: `features/today/settings-today.js`, because `settings.js` there is the sheets module the release build loads by name) |
| All pages in one list, the app routes, the "…" first row item | `registry.js` |
| What the rows read (notify, sharing, automations, region, prefs) | `state.js` |
| Search in Settings (ranking of the approved mockup) | `search.js` |
| Drawing (kit markup) and the controller (route `#settings?p=&pick=&help=&row=`, Undo, flash, search field) | `render.js`, `page.js`, `settings.css` |
| Language and region: the device copy and the formatters every app reads | `core/region/region.js` (`core/region/now.js` for the first paint) |
| Language and region: the account copy, Undo, `locale.changed`, the old values copied once (A13) | `region-store.js` |

Entry points: Profile › Settings (phone), the profile menu's Settings… and Ctrl , (laptop: inside an app it opens that app's page, `here.js`),
Settings › Apps › the app. An app's "…" first row (`registry.menuItem`) and its laptop Settings tab (`page.tabHTML`) are wired app by app.

A row shows only when it works. Language and region rows whose readers are not built yet stay hidden (`state.js` LIVE): stage 1 has the time
format, date format (the sidebar date, Automations activity), region (locale for every time), time zone (the door's Time engine), measurement,
temperature and wind (Today's weather). First day of the week, the other units, currency and number format join with their apps.

Tests: `node --test features/settings/settings.test.js core/region/region.test.js`; tap jobs `tools/test/jobs/today-settings*.json`.
