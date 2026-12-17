# engines/chores

The Chores logic with no screen: what is due, doing and undoing, Later, Can't do it, plan my time, the starter library with room setup, fair share and
fair rotation (everyone agrees), reminders, fitting chores into free time, automations (Do it / Ask me / Off, one Undo), merging the old lists, backup.
Plain ES modules, no build. Data goes only through `data/store` (kinds `chores`, `choreLog`, `settings`); events through `core/bus`.

| Module | What it holds |
|---|---|
| `rules.js` | `nextDueFor`, `statusFor` (+ vacation hold), `freqLabel`, `statusPillInfo`, `dueSorter`, weekday parity. Ported from `apps/chores.html`; all take `today` |
| `infer.js` | category, minutes and how-to guess from a name; `normalizeChore` |
| `plan.js` | smart plan (plan my time), room health, stats, workload |
| `actions.js` | done / undo / later / can't do / take over / pass, validators, backup check (pure) |
| `library.js` | starter library: 10 rooms, 4 toggles, 54 chores in original wording; `preview` splits the work fairly and staggers first due dates |
| `fair.js` | fair-share view, next turn, the rotation agreement (any household size: every member must agree, anyone can go back at once) |
| `remind.js` | reminders before and after due, evening line, quiet hours; fixed keys so two devices send once |
| `fit.js` | fit chores into free time, the morning list, the three "can't do it" choices |
| `merge.js` | merge Schedule's older chore list into the household list (undoable, no double counting) |
| `extras.js` | hold (pause), room meter, learned minutes, supplies to Grocery lines |
| `automations.js`, `engine-more.js` | the rule frame and the rules AUT-004/022/052/053/054, CHR-A01..A06 |
| `history.js` | completion log filter, heat map, edit, export |
| `insights.js` | cards C1 (is the load fair), C2 (what keeps slipping), C3 (home on top of things) for `engines/insights` |
| `points.js`, `season.js`, `weather.js`, `helper.js`, `services.js`, `engine-ext.js` | points, rewards and leaderboard (off by default); seasonal chores and projects; weather-aware chores (rule CHR-A07); helper links; the client side of the outside services with a switch each, off until the server has the key; the store glue (`engine.points`, `season`, `weather`, `proof`, `helper`, `services`) |
| `engine.js`, `engine-more.js`, `index.js` | `createChores({store, bus, today, hhmm, me, people, nameOf, kv, sync, deps})` |

## Tests
```
node --test "engines/chores/test/*.test.js"
```
Golden tests run the LIVE functions out of `apps/chores.html` (`test/live.js`, a `vm` sandbox with a pinned clock) and the engine on the same inputs:
rules 68,763 checks (40 chores x 40 days x 2 times, UTC / Pacific / Auckland / Los Angeles), actions 6,268 (UTC / Kolkata / New York), hub widget 3,600. 60 known differences are listed in `golden-hub.test.js`.
Engine tests: two phones, 500 random done/later/pass steps end the same; setup, merge, rotation, reminders, automations and backup round trips. Made-up names only.

## Needs (requests to core and data)
- Bus catalogue: add `chore.cantDo` and `chore.assigned`; `settings.changed` in the catalogue (`area, keys`) differs from what the store emits (`refs, source`), so a strict bus throws.
- Data kinds `proposals` and `automationRuns` (R-19): until then proposals, runs and Undo tokens live in the device `kv`.
- Routines `tick/untick` and free-slot reads, `training.dayType` read (R-5), Calendar `trips`, Grocery `add/remove/onList`: injected through `deps`; absent means the rule does nothing.
