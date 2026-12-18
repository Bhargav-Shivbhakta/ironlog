# Integration: how the apps work together

One shared store and one bus; every app's engine is made lazily by the **hub** (`hub.js`); one **adapter** per app (`adapters/`) answers the other apps in the exact
shape of `contract.js` (`PROVIDES`: what an app gives, `NEEDS`: what each app asks for). The apps never import each other.

| Piece | File | Notes |
|---|---|---|
| Hub | `hub.js` | `createHub({bus, store, kv, today, …})`: `engine(app)`, `adapter(app)`, `shims` (consumer shapes, `needs.js`), `automations`, `start()` |
| Adapters | `adapters/*.js` | training, diet, water, grocery, budget, chores, todo, schedule. `adapters.contract.test` side: `contract.test.js` |
| Rules | `packs/*.js` | every cross-app rule as one contract: `{id, app, when, needs, default, input, plan, apply, undo}`; host: `engines/automations` |
| Lazy widgets | `lazy.js` | a stand-in per Today kind; the real widget (and its CSS) loads on first draw, once |
| Server names | `server.js` | client name → server callable (functions/ names win), `MISSING` lists client names without a callable |
| Dev data | `dev-store.js`, `seed.js`, `harness.js` | memory store behind the real Data store, made-up household, test household |

Tests: `node --test features/integration/*.test.js engines/automations/test/*.test.js app/sw.test.js doors/register-sw.test.js`;
browser journeys (10, real clicks): `NODE_PATH=$(npm root -g) node tools/test/journeys.js [n …]`.

## Automations (decision c)
`engines/automations` listens on the bus at the shell (the door boots it, `doors/door.js`), so rules run with every app closed. Each rule has a mode
(Do it / Ask me / Off), a chain cap of 3, one Undo per chain, sharing levels, a master switch and Pause today. Time rules (`time: true`) run from
`checkNow()` each minute, on visibility and at midnight; the server's `dailyPlan` covers the phone when the app is closed. Proposals and runs live on the device
until the data kinds `proposals` and `automationRuns` are wired into the store (the kinds exist: `data/kinds.js`).

## Left open
- `MISSING` in `server.js`: `adapters.status`, `push.status/schedule/cancel` (reminders are `reminders` records sent by `onReminderWrite`), `grocery.status`, `offers.list`, `adapters.emailin.address`: no callable yet. Mapped since round 2: storage upload/get/remove, voice transcribe, maps geocode, helper link create/revoke, skin share create/revoke/opens.
- `adapters.ai.parseRepeat` unwraps the server's `rules[0]`: To-Do gets `{freq, every, weekday?}`; Calendar passes `shape:'calendar'` and gets `{freq, every, days?}`. No repeat found: `{ok:true, none:true}`.
- Skin, Calendar, Pledge, Clock have no engine: AUT-003, AUT-037 and the rules that need them wait.
- Diet's own widget hooks for AUT-031/033/040 still exist next to the host rules (AUT-040 writes the widget's `diet.trainday.<date>` key so they agree).
- Real Firebase store, sign-in and `serverCall(httpsCallable)` replace `createDevStore` and the dev callables at the door.
