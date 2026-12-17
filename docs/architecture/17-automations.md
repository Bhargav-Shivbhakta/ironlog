# 17. Automations: the app does the work, the person confirms

> **Status:** draft by the Architecture lead, 2026-12-17 (T-015). Awaiting independent verification (P-5) and the
> CEO's OK. Nothing here is built. The catalogue of every automation and the new homes of the INT and HUB rows are on
> [17-automations-2.md](17-automations-2.md).

The CEO's goal (2026-12-16): make Home Hub **less user dependent**. The app notices what happened, does the follow-up
work, and the person only confirms: **confirm, don't enter**. Apps are linked through events, so one action updates
everything it touches. Every automation is **visible** ("done for you"), **undoable**, and **switchable off one by
one**. Nothing happens silently.

This page builds on the Automations engine (page [4](04-engines-domains.md), engine 34), the event bus (page
[5](05-event-bus.md)), the AI door (page [10](10-ai.md)) and the server's `dailyPlan` job (page [8](08-server.md)).
It does not change those pages; what it needs from them is listed as requests in section 17.8.

## 17.1 What counts as an automation

Four kinds, each with its own default and its own way of being shown:

| Kind | What it does | Example | Writes data? |
|---|---|---|---|
| **Do** | Writes a follow-up change at once, then says so with Undo | Workout logged → Gym block ticked | Yes, at once |
| **Ask** | Prepares the change and shows it ready to accept in one tap | Low rice → "Add rice to this week's list?" | Only when accepted |
| **Remind** | Puts a reminder or a task in front of the person at the right time | "Pay rent" task three days before the bill | A task or reminder |
| **Show** | Shows data from another app where it is needed; nothing is copied | Timed tasks appear as blocks in Schedule | No (read through a slot) |

Every Do, Ask and Remind rule has **three modes the person can choose: Do it · Ask me · Off**. Show rules have
**On · Off** (they are display settings). AI-backed rules have only **Ask me · Off**: AI never writes on its own
(page 10, principle 3).

## 17.2 Principles

| # | Principle | What it means in code |
|---|---|---|
| AU-1 | **Confirm, don't enter.** The app fills in everything it can; the person's job is one tap | Ask proposals arrive complete (item, amount, time, who); editing is optional |
| AU-2 | **Nothing silent.** Every automatic write leaves a visible note where the person looks next | A "Done for you" note on the item and in the toast; a line in Recent activity |
| AU-3 | **Always undoable.** Every run can be undone as one unit, including the chain it caused | One `actionId` per run; `history.undoAction(actionId)` reverses every write (17.4) |
| AU-4 | **Switchable one by one.** Each rule has its own mode, plus one master switch and "Pause for today" | `automations.setMode(ruleId, mode)`; master in Settings > Automations |
| AU-5 | **Your own choice wins.** If the person undid or reversed what a rule did, the rule never does it again for that item that day | The ledger (today's `linkState.off`) is kept: `{ruleId, ref, date}` |
| AU-6 | **Never surprise the partner.** A rule acts with the rights of the person whose action triggered it, and never writes into the partner's personal data | Household data: allowed, stamped "auto, by your rule". Partner's own data: an inbox request they accept (17.6) |
| AU-7 | **Rules first and free; AI is paid and only proposes** | Every rule is plain code that runs on the device. AI variants go through the AI door, count toward the paid app's cap, and are Ask-only |
| AU-8 | **Works offline.** Device rules run without a network; writes queue in Sync | Time rules catch up on the next open (17.5) |
| AU-9 | **Explain itself.** Every note says why: the rule, the trigger and the item | `automations.explain(runId)` → "Because you logged a workout in Training" |
| AU-10 | **Small and testable.** One rule = one file ≤ 150 lines with a unit test per row of the catalogue | `engines/automations/rules/<id>.js` + `rules/<id>.test.js` |
| AU-11 | **Nothing lost (P-1).** All 17 rules of today's Links engine (`LINK_RULES` in `assets/app.js`) come over with their switches and settings | Marked "parity" in the catalogue |

## 17.3 How a rule runs

```
person acts (tap, widget, voice)             time passes (Time.onMinute, app.visible, server dailyPlan)
      │                                              │
 engine writes, emits fact (source: local)    time rule wakes (device) / reminder or proposal (server)
      │                                              │
      └──────────►  Automations: match rules  ◄──────┘
                     │  1 rule on? mode? apps owned? share level allows? ledger says "not undone"?
                     │  2 conditions (rule file, pure function of engine reads)
                     │  3 plan: the list of engine calls it would make
                     ├── mode Ask  → proposal shown (Needs you, widget line, toast) → accept runs step 4
                     └── mode Do   → step 4 at once
                     4 run the calls as ONE action through sync.runAction (actionId = runId, via: auto:<ruleId>)
                     5 emit automation.ran; write the run to Recent activity; show the "Done for you" note
```

A rule file exports: `id`, `kind`, `when` (event types or a time spec), `needs` (apps and kinds), `test(event, ctx)`
(conditions), `plan(event, ctx)` (the calls, no side effects), `describe(plan)` (the note text) and `defaults`.
The engine runs `plan` the same way in both modes, so **Ask shows exactly what Do would have done**.

## 17.4 Visibility and undo

| Where | What the person sees |
|---|---|
| On the item | A small "Done for you" mark (real icon, the app's colour) with the source: "from Training". Tap: the reason and Undo |
| Toast (Do mode) | One line, at most one toast per action: "Gym block ticked · rice used · Undo". A chain is one toast, not three |
| Widget line (Ask mode) | One line at the top of the widget it concerns: "Running low: rice, eggs · Add all". Dismiss = not this week |
| Today | **Needs you** (Ask proposals, newest first, max 3 shown, rest in a sheet) and the evening review's "Done for you today: 6" |
| Settings > Automations | Master switch, Pause for today, each rule with its mode and settings, grouped by app; **Needs you**, **Coming up** with Check now, and **Recent activity** (30 days) with Undo per run. Replaces Settings > Links (HUB-062…066) |
| Each app's settings | "Automations for this app": the same rules, filtered, so a person in Grocery can switch off "trip logs spending" there |

**Undo** reverses the whole run (all writes with that `actionId`, across kinds), restores the ledger so the rule does
not repeat it today, and emits `automation.undone`. If one of the records was changed since by a person, Undo stops
and says "Rice was changed since; open it" instead of overwriting (no lost edits). Undo works for 30 days from Recent
activity; the toast offers it for 8 seconds. **"Stop doing this"** in the note's sheet sets the rule to Ask or Off.

## 17.5 Time rules, the app closed, and offline

| Situation | What happens |
|---|---|
| App open | Time rules run on Time's minute tick (only those whose next time has come; no polling of data) |
| App opened after a gap | `app.visible` runs `automations.checkNow()`: missed time rules catch up once, and the person sees one summary: "While you were away: 2 done for you, 1 needs you" |
| App closed | The server's `dailyPlan` (page 8) only **queues reminders and proposals**; it never writes the person's data (rule F8). A proposal reaches the person as a push; tapping it opens the Ask sheet; lock-screen actions follow 17.8 R-11 |
| Offline | Device rules run and their writes wait in Sync's pending list; proposals still show. A rule whose plan needs fresh data (the partner's chores) waits for `sync.caughtUp` |
| Two devices | Rules react only to `source: local` events, so the other device never repeats a run. Every automatic write has a fixed id (`{ruleId}_{refKey}_{date}`), so two runs merge into one record (page 5.4) |

## 17.6 Safety: loops, sharing, plans, health and money

**No loops (adds to the four guards of page 5.4):**

| Guard | Rule |
|---|---|
| G-1 Declared graph | Each rule declares `when` and the events its calls can cause. `tools/check/a8-events.js` adds rules to the event graph and fails on a cycle unless the edge is marked `guarded` with a reason (only the pair "block ticked ↔ linked items ticked", AUT-007 with AUT-002…005) |
| G-2 No-op stops | A call that finds the target already in the wanted state writes nothing and emits nothing. This is what ends the guarded pair |
| G-3 Not on itself | A rule never handles an event whose `via` is its own rule id |
| G-4 Chain cap | At most 3 rules in one chain (`actionId`); the 4th is refused, reported as `bus.loop`, and the run shows as "stopped" in Recent activity |
| G-5 Rate cap | One rule runs at most once per item per day unless the rule says otherwise (meal reminders), and at most 50 runs per person per day in total; above that it pauses itself and says so |

**Sharing levels:** a rule reads the partner's data only at "Can view" or higher and writes it only where it is
household data (`H` kinds: chores, pantry, shopping, shared budget). It never writes the partner's personal (`U`)
kinds: passing a chore or handing over a task sends an inbox request the partner accepts (`inbox.received`). When the
partner stops sharing a kind, rules that need it switch to "Needs sharing" and stop, with a line in Settings.

**Plans (per-app pricing):** a rule runs only if the person owns the apps it writes into. If one is not owned, it uses
the basic version (Diet's simple shopping list instead of Grocery) or shows greyed with "Needs Grocery" (no nagging:
shown in Settings only, never as a proposal). Rules cost nothing to run; only AI variants use the paid app's AI cap.

**Health and money:** rules that change targets (calories, water) stay inside the health limits enforced in code
(page 10.6) and never go below the person's floor. Rules that write money (AUT-011, AUT-036) always show the amount in
the note and are one Undo away; for new users they default to Ask (17.9 Q-3). Events stay free of amounts (page 5.2).

**Telemetry:** counts only (rule ran, accepted, undone, switched off), never values. A rule undone or switched off by
many people is a signal to change its default.

## 17.7 Data

| Kind | Owner | Shape | Notes |
|---|---|---|---|
| `automations` (U) | Automations | One doc per person: `{master, pausedUntil, rules: {id: {mode, params}}, ledger: {...}}` | Today's `hub-profiles/{P}/data/linkState` converts into it (`enabled` → master, `rules` → modes, `off` → ledger) |
| `automationRuns` (U) | Automations | `{runId, ruleId, at, refs[], note, undone}` | Recent activity; TTL 30 days. Never shared; the partner sees household changes through History, stamped `via` |
| `proposals` (U) | Automations | `{id, ruleId, plan, expiresAt, state}` | Ask mode; also written by the server's `dailyPlan` (not shareable data, so F8 holds); TTL 7 days |
| Household rule settings | Chores | `settings/chores.rotation` (H) | Fair rotation is a household choice: either person can propose it (an inbox request), it starts only when **both agree** (Q-5); either can switch it back to turns |

## 17.8 Requests to other owners (not edited here)

Events (page 5 owner, Core engineer):

| # | Request | Why |
|---|---|---|
| R-1 | Envelope field **`via`**: `user` / `auto:<ruleId>` / `ai:<task>` / `reminder` | "Done for you" marks, guard G-3, telemetry counts |
| R-2 | `block.missed` `{date, blockId}` from Routines, when a block's end passes untouched (computed on the minute tick and on open) | AUT-050 |
| R-3 | `day.shapeChanged` `{date, wake, sleep}` from Routines (first and last block, or the wake/sleep setting) | AUT-041 |
| R-4 | `mealPlan.changed` `{from, to}` from Nutrition | AUT-033 |
| R-5 | `training.planChanged` gains `{dates[]}`; new `training.dayType` read API (`workout` / `rest`) | AUT-040, AUT-043 |
| R-6 | `chore.cantDo` / `task.cantDo` `{ref, reason}`, and `chore.assigned` `{choreId, to}` | AUT-053, AUT-054 |
| R-7 | `bill.due` `{billId, due}` and `occasion.upcoming` `{id, date}` (time facts, device and `dailyPlan`) | AUT-010, AUT-013 |
| R-8 | Add Automations to the listeners of `stock.low`, `skin.productLow`, `shop.lineBought`, `block.ticked`, `water.logged`, `weather.updated`, `time.dayChanged`, `app.visible` | Catalogue triggers |
| R-9 | `automation.proposed` `{ruleId, proposalId}`, `automation.undone` `{runId}`, `automation.modeChanged` `{ruleId, mode}` | UI, Widgets, Telemetry |

Engine APIs:

| # | Engine (owner) | Request |
|---|---|---|
| R-10 | History | `undoAction(actionId)`: reverse every write of one action across kinds, refusing records changed since |
| R-11 | Reminders + Server | Push with actions **Done** and **Snooze**; `reminders.snooze(ref, minutes)`; a callable `reminderAction(ref, action)` with a fixed list of two actions. Needs a **new F8 exception** ("a person's own tap on a notification") from the Security lead. Where the phone shows no action buttons, a tap opens the item's sheet |
| R-12 | Agenda | `freeSlots(date, {minutes, from, to, category})`, respecting events, blocks, sleep and quiet hours |
| R-13 | Routines | `moveBlock(date, blockId, start)` (that day only, the template untouched), `wakeSleep(date)`, a per-category **Can move** flag |
| R-14 | Chores | `rotation.next(id, {fair})`, `load(range, who)` (effort-weighted), `cantDo(id, option)`; field `plannedAt` on a due chore (Data lead) |
| R-15 | Nutrition | `targetsFor(date, who)` with training-day targets as a day-level override; `planIngredients(range)` for `diet.groceryFromPlan` |
| R-16 | Body | `water.replan(date)` (re-spread what is left), `water.suggestGoal(date)` within limits |
| R-17 | Goals | Per-pledge `proofMode: auto / manual` |
| R-18 | Command + UI | A deep-link door `/do?cmd=…` that runs one registered command behind a confirm toast (Siri Shortcuts, later) |
| R-19 | Data lead | Kinds `automationRuns` and `proposals` (17.7) with TTLs; the `linkState` conversion in the migration |
| R-20 | Server (`dailyPlan`) | Write `proposals` and reminders for time rules with the app closed; never domain data (F8 unchanged) |
| R-21 | Entitlements | `owns(app)` used by each rule's `needs`; greyed state text |

## 17.9 Open questions for the CEO

| # | Question | Recommendation |
|---|---|---|
| Q-1 | **Bring your own AI** (see 17.10): offer users their own Claude API key, the Claude connector, both, or neither? | **Answered (CEO, 2026-12-16):** users can enter their own Claude API key (encrypted, server-side only), with a clear message for every error (invalid key, out of credit, rate-limited, model unavailable); when their key's limits run out the app keeps working without AI, or offers our AI subscription. Option B in 17.10 is now in scope. Still open: does a user's key give AI in apps they have not bought (Q-9)? Connector (C) stays a later option |
| Q-2 | Default mode for **new** rules that move time or add many items (missed block, chores into free time, meal plan → list) | Ask me. After 2 weeks of always accepting, offer "Do this automatically from now on?" once |
| Q-3 | Money rules (bill task → paid, trip → spending) are **on** today. Keep Do for you two, Ask for new users? | **Answered (CEO, 2026-12-16): yes**, automatic for the two of you, ask first for new users (AUT-011, AUT-036) |
| Q-4 | Low stock: keep today's single "Restock" task **and** the new "add to this week's Grocery list", or let the list replace the task? | Replace for new users (one place to look); you two keep both until you switch one off |
| Q-5 | Fair chore rotation (by effort over 4 weeks) instead of strict turns: on for the household? Both must agree? | **Answered (CEO, 2026-12-16):** either person can turn it on, and **both must agree** before it starts (AUT-054, 17.7) |
| Q-6 | Lock-screen Done/Snooze needs a small server exception (a person's own tap may write one tick). OK? | Yes, limited to Done and Snooze |
| Q-7 | Appearance rows still unplaced: light/night/auto mode, glass colours, opacity and blur, reset glass, wallpapers (HUB-052, 054…056, 058) | Retire glass and wallpaper controls (the three themes replace them); keep mode only if a night variant of the themes is wanted. **Pending:** the CEO asked what exists now (2026-12-16) |
| Q-8 | Siri and location triggers through iOS Shortcuts (we store no location): a later phase after launch? | Yes, later; build the `/do` deep links with the core so they are ready |
| Q-9 | With their own API key, does a user get AI in apps they have not bought? | No: a key raises limits in owned apps only, so per-app pricing holds; Today-only users get the "offer our subscription" path |

## 17.10 Bring your own AI: recommendation

**Today's decision:** the personal AI key is kept for the CEO's account (DECISIONS 2026-12-16). The AI door (page 10)
calls Claude (Haiku) with the project's key, capped per paid app.

| Option | How it works | Security | Cost to us | Pricing |
|---|---|---|---|---|
| **A. CEO's own key** | Saved once through a callable `aiKeySave`, encrypted with Cloud KMS into a server-only doc (`secrets/{uid}`, rules deny every client read). The AI door uses it for his account | The browser never stores or receives the key; the screen shows only "saved, ending …a1b2" and Remove. Logs never hold it (F6) | None for his AI use | Not a product feature; an account flag |
| **B. User's own Claude API key** | Same path as A for any user (CEO, 2026-12-16). Same fixed tasks, plan check, privacy filter and health limits; caps become "fair use" instead of our monthly cap. Every error has a clear message: invalid key (test call on save), out of credit, rate-limited, model unavailable. When the key fails or runs out, AI features fall back to no AI (plain rules; the app keeps working) and offer our AI subscription | Same as A, plus a test call on save, rate limits per key, delete on account deletion, and a clear note that their data goes to Anthropic under their own API terms | Function time only; their tokens are billed to them | Keep app prices the same and raise AI limits; do **not** let a key unlock AI in apps not bought (it would undercut per-app pricing and every paid app already includes AI) |
| **C. Claude connector** | Home Hub runs a remote MCP server; the person adds it in Claude with OAuth and talks to Home Hub from the Claude apps on their own subscription | OAuth with scopes per kind; every call checks share levels and runs the same engine rules on the server; writes need a new F8 exception ("acting on your behalf through the connector"); start read-mostly plus a few safe adds (task, water, grocery item, tick) | Small: function calls and reads; no AI tokens on our side | A feature of paid apps (it reads and writes their data); Today-only users get read-only Today |

**Decided (CEO, 2026-12-16):** A and **B** (own Claude API key for users, full error handling, fallback to no AI or
our subscription), built with the AI door. C (connector) stays a later option: it needs no key handling, puts voice
and free-form requests on the user's own Claude plan, and fits "the app does the work". Model cost is small either way: Haiku 5.5
lists **$0.10 input / $0.50 output per million tokens** (prompts up to 100k), so our own AI cost per paid user stays
cents a month at page 10's caps; BYO does not change prices much, it mainly helps heavy users.

Facts checked (2026-12-17): custom remote MCP connectors can be added on Claude's Free (one connector), Pro, Max,
Team and Enterprise plans, with OAuth sign-in, and the server must be reachable on public HTTPS
([Claude help: custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)).
Haiku prices from [Claude pricing](https://platform.claude.com/en/docs/about-claude/pricing).

## 17.11 Not verified

- Whether iPhone web push shows notification action buttons (Done, Snooze); the plan assumes it may not and falls
  back to opening the sheet. Android Chrome and desktop browsers support actions; to test on devices.
- Whether Anthropic's terms allow a consumer app to store users' API keys (option B): a Legal lead question.
- Whether adding a custom connector works from the Claude mobile apps or only from the web settings page.
- The 50 runs per day cap, the 8-second toast and the 30-day Recent activity are first guesses for the mockup.
- The rule-by-rule effect of today's 17 Links rules was read from `LINK_RULES` in `assets/app.js`, not run.
