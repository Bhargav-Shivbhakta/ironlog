# Today (the Hub)

Today, the Apps screen, Settings and the day cards of the new Hub. Code: `features/today/`, `features/apps-edit.js`,
`features/apps-model.js`, `features/chrome.js`, `features/shell.js`.

## Control by control: the old Hub against the new one (LAUNCH A1)

IDs are from [`docs/features/hub.md`](../../docs/features/hub.md); widget rows are in `docs/features/widgets.md`.

- **Built**: the control is in the code. It does not mean it was clicked in a browser; see "Not proven" below.
- **Partly**: it works with a stated gap.
- **Missing**: no control yet.
- **Dropped**: decided in `docs/DECISIONS.md`.

| Old control | Where it is now | State |
|---|---|---|
| HUB-001/002 sign in, create account | `doors/signin.js` | Built |
| HUB-003/004 who is here, switch person | sign-in; Switch person (Settings, avatar) | Built |
| HUB-005/006 sign out, profile button | Profile, Settings > Account | Built |
| HUB-007 own layout and look per person | per-account settings and layouts | Built |
| HUB-008/009 collapse sidebar, double-click to reload | brand button in the sidebar | Built |
| HUB-010 search, Ctrl K | Search (sidebar, tab bar), Ctrl K | Built |
| HUB-011 add a task from anywhere, Ctrl Shift N | Ctrl Shift N; Search; voice. No Add button in the nav (decision 2026-12-22) | Built |
| HUB-012/013 full screen, close | profile menu | Built |
| HUB-014 clock in the sidebar | live clock, opens Clock | Built |
| HUB-015/016 navigation, app colour | approved nav; Settings is under Profile | Built |
| HUB-017..024 weather, default place, second city, GPS, city search, remove | Weather row and sheet on Today | Built |
| HUB-025..031 frames, Back, refresh, three-button bar | routes and browser Back; no frames | Dropped (one installable app per door) |
| HUB-032 Clock and Checklists reachable | Apps list; lists are in Notes | Built |
| HUB-033/034 greeting banner, replay | Today banner; Banner sheet > Replay | Built |
| HUB-035/036 stat strip, widget board | day rings and banner line; widget board on every size | Built |
| HUB-037 add widget, Done, Undo, Redo | edit mode | Built |
| HUB-038 bill pay and unpay | Budget widget | Built |
| HUB-039 category grids | Apps screen | Built |
| HUB-040 rearrange tiles | Apps > Edit: left and right buttons | Built |
| HUB-041 edit categories and order | Apps > Edit: rename, add, remove, reorder, reset | Built. Categories, order and hidden apps saved in the old Hub are copied |
| HUB-042 banner for apps in no category | "Not sorted" group | Built |
| HUB-043 hide an app | Apps > Edit > Hide, with Undo; also leaves the sidebar | Built |
| HUB-044 own icon per app | Settings > App icons | Built |
| HUB-045..050 Insights page (missions, inspect, per-app switches, radar, alerts, weekly scores, refresh) | Insights page (Settings > Insights, #insights) and widget: days on plan in a row, weight against the plan (from the Diet goal), balance radar, switches, leaks, advice, each app with its last 14 days as rings, training sessions, weigh-ins and weight lifted, diet days on target and averages, 12-week map, week table, Refresh | Built |
| HUB-051 New look or Classic | none | Dropped |
| HUB-052/053 theme mode, theme gallery | Settings > Appearance: Theme (Light / Dark / Auto), Tint, More themes | Built |
| HUB-054..056 glass colours, opacity, blur, reset | Settings > Appearance > Tint Glass (opacity capped at 14 % for contrast; the old app went to 30 %) | Built |
| HUB-057 profile colours | Settings > Colours | Built |
| HUB-058 wallpaper upload, presets, reset | Settings > Appearance > Background > Wallpaper (phone and laptop), also the Settings page row; Reset to defaults | Built |
| HUB-059 banner sets: All, Originals, Characters, select all | Banner: All, Skies and Your own tabs, add a picture, select all per set; character banners are private to the owner (decision 2026-12-15) | Built. How often it changes is copied; old scenes with a clear time of day become that sky (table below) |
| HUB-060 rotation and Shuffle now | Banner sheet | Built |
| HUB-061 motion | follows the device's reduce-motion setting | Built |
| HUB-062..066 automatic links, rules, needs you, reminders, activity | Settings > Automations | Built |
| HUB-067/068 install, offline | Settings > Install; `app/sw.js` | Built |
| HUB-069 schedule auto-scroll | Settings | Built |
| HUB-070..074 wake word, free-form voice, mic, commands, floating button | Settings > Voice; floating mic | Built. Free-form needs the server |
| HUB-075, 082..094, 096, 097 phone home screen | the paged Today | Dropped (decision 2026-12-14) |
| HUB-076 quick add: due date, time, priority, visibility | the Add sheet | Built |
| HUB-077/078 alarms ring from the Hub | from any screen: Clock loads as soon as something could ring (`alarm-watch.js`, checked at start and each minute) | Built, while the app is open |
| HUB-079..081 water | Water app and widget | Built (Water's own table) |
| HUB-095 badges for To-Do and Chores | counts on the Apps screen tiles | Built; not on the tab bar |
| HUB-098..103 storage, caches, helpers, plan helper | data layer and engines | Internal |

## Old settings in the data copy (needs the CEO's OK for every "Dropped")

| Old setting | Result | Why |
|---|---|---|
| Banner scenes with a time of day (clouds, golden hour, stars, night speedboat, blacked out) | Mapped to the day, evening or night sky | same mood |
| Other banner scenes | Dropped | new skies replaced them; upload one as your own picture |
| Character banners | Dropped | private to the owner (decision 2026-12-15); upload as your own picture |
| Rotation off with one scene | Mapped when the scene has a sky, else Dropped | the new default follows the time of day |
| Your own Gym block words | Mapped: matching blocks are linked to Training | the new workout rule follows the link |
| Your own Focus block words | Dropped | the new rule knows focus, deep work, study; no setting |
| List reminders off / days before | Mapped to each list's reminder (off / day before); a shared list only when both chose the same | the switch is per list now |
| List reminder hour | Dropped | list reminders are at 09:00 |
| Meal reminders (switch, minutes) | Dropped | the new app has no meal reminder |
| Bill, grocery, birthday, nudge and skin-stock times and days | Dropped | fixed now (bills 3 days, trip the evening before, gift a week ahead, nudge 20:00); the old defaults are these, only changed values are lost |
| Where a finished grocery trip is logged (shared or personal) | Dropped | no setting in the new rule |


Widgets the Hub owned (`widgets.md`):

| Widget | State |
|---|---|
| Shortcuts | Built (`own-widgets.js`), follows the Apps order. Its "Apps (up to 8)" choice is not read yet |
| Recent ticks | Built for automatic ticks. "Just mine" and "Show untick events" are not read yet |
| Photos | Photos widget: add, favourite, caption, move, zoom, enlarge, play, shuffle, remove with Undo; old photos are copied | Built. 40 per widget; not shareable |
| Insights | see HUB-045..050 | Built |

Old settings copied by `src/migration/convert-today.js` (copy only): look, wallpaper, icons, weather, layout, colour, categories, photos, insight switches, how often the banner changes, and link rules.

| Old link switch or setting | New home |
|---|---|
| Workout, meals, skin, chores, tasks, focus tick their block | Schedule settings `autoModes` AUT-001..006 (copied with Schedule) |
| Focus minutes | Schedule settings `focusMin` |
| Skin reminder times | Skin settings `reminders` (copied with Skin) |
| Bills, bill paid, grocery trip, birthdays, trip expense, restock, skin reminders, skin stock, nudges: off | `automations/rules` |
| Meal reminders | Dropped: the new app has no meal reminder rule |
| List reminders | Dropped: each list has its own Remind switch |
| Block name words | Dropped: a block names its app |
| Lead days and reminder times of the other rules | Dropped: the new rules have no setting for them |
| Banner scenes; character banners | Dropped: new skies replace the scenes; character banners are private to the owner, who can upload them as pictures |
Not copied: photo widget pictures, insight settings, link rules, app categories.

### Not proven

- The Shortcuts and Recent ticks widgets have unit tests only.
- Ctrl K, full screen, close and the sidebar were read in the code, not clicked by Today's tests.
- Drag with a real finger, a real phone, and sync after reconnecting were not tried.
- Export, delete, sign out everywhere, AI consent and the date of birth prompt were run on the development backend only, never against real Firebase.
- Insights advice was not checked against a real history. Alarms were seen ringing in a desktop browser with the app open, not on a phone.

Day cards and widgets share one repeat filter, `dedupe.js` (LAUNCH A16).

## Day cards (`day-cards.js`, `day-model.js`)

Morning pick, Needs you, capacity, evening review, health strip, partner strip, weekly recap, onboarding.
State: `settings/todayDay` (never shared). Pause sharing: `pause.js`, `data/sharing-levels.js`, `firestore.rules`.
The pause is **not** applied by push, the daily functions or circles, and the rules need a deploy.
Hide private details: `privacy.js`. Account delete: `core/identity/identity.js` and `functions/data-rights/deletion.js`.

## Day / Week (CEO 2026-12-25, the week-on-one-page mockup)
- The Day view's top (beside the weather line; on a laptop in the header) has a Day / Week switch (`board.js` `viewSeg`, act `today.view`, kept on the device as the `view` pref). Edit always shows the Day board.
- Week (`week-model.js`, `week-view.js`, `today-week.css`): this week on one page, no hour rows. Phone: one row per day, three items and "N more"; laptop: seven columns with everything. Items come from Calendar's `range()` (events, tasks with a day, chores due, bills and renewals; routine blocks and busy times stay on the Day view) and planned meals (Diet's diary, `status: planned`, not the seeded ones). A day opens in Calendar (`cal.day`), an item in its own app (`#todo?open=td.task|id`, `#chores?open=c.open|id`, `#calendar?open=cal.item|id`, Budget, Diet). Tests: `week-model.test.js`, `today.test.js`; taps: `tools/test/jobs/today-week.json`.
