# To-Do (with Up next): the spec for a 10

Date 2026-12-17. Brief: CEO "reach 10" (`/home/claude/work/ten-brief.txt`). Method: `ratings/METRICS.md`. Starts from `todo-next.md`, `ratings/todo.md`, `ratings/market/todo.md`, `ratings/market/upnext.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`.

Today's scores: To-Do planned 8.2, Up next planned 8.3. Target: 10 on every metric for both.

Scope note: this file covers To-Do and the Up next widget. Panchang (tithi, festivals, auspicious timing) is retired from the public app and is not part of any list here.

How to read prices: all costs are estimates from list prices the author knows. Not re-checked today. Confirm each quote before budget sign-off.

## 1. What a 10 feels like

- 07:30. The phone shows one notice: "6 today. 3 are overdue from yesterday. Move them to today?" Bhargav taps Yes. Done. No app opened.
- On the bus he holds the mic on Today and says: "Call the plumber Thursday at 4, buy rice, and ask Anusha about the parcel." Three tasks appear with dates. He taps Add all. No typing.
- Electricity bill is due Friday. A task "Pay electricity" already exists. Up next shows it with a Pay button. One tap pays it, ticks the task and logs the expense. Undo is on screen for 10 seconds.
- Anusha gives him "Pick up the parcel". His phone rings with Done and Snooze on the lock screen. He taps Snooze 1 hour.
- At 18:00 Up next shows tomorrow's first three items. At 20:00 one card says "2 left. Move to tomorrow?" One tap.
- Once a week the app says "You add 'Water plants' every Sunday. Make it repeat?" One tap.
- He has never been told how to use it. He has never lost a task. The list opens before he finishes the tap.

## 2. Per metric: what must be true for a 10

Standard for every app, all numbers measured on a mid phone (390 px) on 4G and a laptop (1440 px).

### M1 Feature completeness (25%)
- **10 =** every one of the 32 market features in `ratings/todo.md` is Y, or has a named, shipped stand-in. Plus the 9 Up next features. Plus every control of the old app still works (control-by-control proof, rule "never lose a feature"). Features that need a phone OS (#13, #24, #25, U7) are Y only in the native app, and we say so.
- **Gap:** planned 24/32 (7.5). Missing from the plan: saved filters (#8), comments (#15), location reminders (#13), widgets (#24), capture from outside (#25), sections (#26), board and matrix (#27), attachments (#28).
- **Work:** build T-14, T-16, T-17, T-22, T-25, T-26, T-27 in section 4. Native for #13, #24, #25. Scored 10 only when the native app ships; before that, honest cap is 9.4 (30/32 plus two native stand-ins).

### M2 Automation (20%)
- **10 =** every core job has a path with no typing (tap, auto, confirm, or voice). Typing is always optional, never required. In a 4-week owner trial, at least 70% of tasks are created without the keyboard (voice, engine rules, suggestions, imports). At least 90% of overdue tasks are resolved with one tap on a digest card.
- **Gap:** planned 8.5. Missing: voice brain dump is paid-only and unbuilt, morning digest, suggest-a-repeat, suggest-the-block, owner suggestion, rule-created tasks only partly designed.
- **Work:** T-03, T-04, T-05, T-12, T-13, T-18, T-19 and the rules AUT-010/012/013/032/053.

### M3 Ease of use (15%)
- **10 =** from Today: tick 1 tap; voice add 2 taps (mic, confirm); open a task 1 tap; edit date 2; give to partner 2; move overdue 1 (card); search 1 tap plus typing, or 1 tap on a recent chip. No daily job over 2 taps. A new person adds and ticks a task in under 30 seconds with no tutorial. Every icon has a text label or an accessible name. No "who is this?" picker on open.
- **Gap:** planned 8.5. Old has a first-open picker and sub-44 px controls. Task sheet and Upcoming are undrawn.
- **Work:** mockups first (standing rule), then T-01, T-02, T-06. Time five new users on a phone.

### M4 Cross-app links (10%)
- **10 =** every link in the automation map (AUT-005, 007, 010–013, 018, 032, 053, 006, 044, 050, 052) fires by itself on the server with the app closed. Each shows a one-line "why" and Undo. A tick in To-Do updates Budget, Grocery, Chores, Schedule and Pledge within 5 seconds, and the reverse.
- **Gap:** planned 9.0. Rules are designed but not built. Task to Schedule block link (suggest by name) and "blocked by a Grocery trip" are not in the map.
- **Work:** server engine (Cloud Functions), T-19, T-20, T-21.

### M5 Reliability and data safety (10%)
- **10 =** one record per task, soft delete, edit history, Undo for 30 days on every change. Two phones plus a laptop editing at once for 10 minutes (1,000 random edits, script) lose zero tasks. Works offline for 72 hours and syncs in order on return. Nightly backup, one-tap export (JSON and CSV) and a tested restore. Plain error messages with a retry. Old data migrated with a count check (old count equals new count).
- **Gap:** planned 8.5. Old writes the whole task array (DATA-MODEL §2.3). Offline untested. Backup is a manual JSON.
- **Work:** per-record model first, before any new feature. T-30, T-31.

### M6 Speed (5%)
- **10 =** To-Do code at most 80 KB raw (S-2), widget code at most its share of Today's 150 KB (S-1). At most 3 reads on open (one "today" snapshot document plus live listener). First screen at most 1.0 s on 4G mid phone; repeat open from cache at most 0.4 s. Tick shows the result in at most 100 ms (optimistic). No long task over 50 ms on open.
- **Gap:** Old 278 KB, 10 reads. Today 1,471 KB, 65 reads.
- **Work:** split code by widget, daily snapshot document written by the server, service worker precache. Add S-1..S-5 to the checker for To-Do.

### M7 Accessibility and readability (5%)
- **10 =** WCAG 2.2 AA everywhere: text 4.5:1, icons and borders 3:1, targets 44 px, 0 serious axe issues. Text at 200% size does not clip or scroll sideways at 320 px. VoiceOver and TalkBack complete every core job. Reduced motion respected. No emoji icons, no arrow buttons, no spinner number inputs. Colour never the only signal (priority also has a word or shape).
- **Gap:** planned 8.0, not measured. To-Do has 145 sub-44 px controls on first screens.
- **Work:** add To-Do and Up next to the contrast, touch and axe checks; fix to zero; a real screen-reader pass.

### M8 Sharing and household (5%)
- **10 =** hand-over in 2 taps with a suggested person. Partner sees the change in under 2 seconds (live). Household list, buddy list (1 friend) and group list (up to 5) work with Viewer, Editor, Owner. Comments and photos on shared tasks. The person sees "who can see this" in plain words before sending an invite. Pause sharing in 1 tap. Chores person without a login can be an assignee.
- **Gap:** planned 8.5. Hand-over undrawn; buddy and group lists are "later"; comments and photos unplanned.
- **Work:** T-23, T-24, T-25 and `sharing-model.md` Shape B. App Store 1.2 report and block before groups.

### M9 Design quality (5%)
- **10 =** design critic scores at least 9 of 10 on the U-9 rubric; both owners say "feels like a paid iPhone app". One icon set, one motion language, 60 fps on a mid phone, haptics on tick (native), completion sound off by default and licensed. No screen with more than one primary action. Empty states that teach in one line.
- **Gap:** planned 8.5. Only the widget is drawn.
- **Work:** mockups for task sheet, Upcoming, filters, hand-over, digest card; critic pass on each.

## 3. Up next: what a 10 needs (extra rules)

- **M1:** all 9 features plus U1–U7 below. Live Activity and lock-screen next item are Y only natively.
- **M2:** all 5 core jobs no typing. Order is automatic. Sources are chosen by default from the apps the person uses.
- **M3:** "do in place" 1 tap; Later 2 taps (row menu, choice); tomorrow's items visible without a tap after 18:00.
- **M6:** Up next adds 0 reads. It reads the same daily snapshot as Today.
- **M4:** Later on a row also moves the Schedule block or Calendar reminder. One change, not two.
- **M5:** every in-place action has Undo. A source app that is offline shows "may be out of date", never an empty list.

## 4. The complete feature list for a 10

Effort: S under 1 week, M 1–3 weeks, L over 3. **N** = needs the native app. Automation column says what the person does not type.

### To-Do

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| T-01 | Task sheet: title, date, time, priority, repeat, list, link, notes, delete | Sheet from widget | Parser prefills; block suggested by name | own | L |
| T-02 | Views: Today, Upcoming, Week; chips per list and tag | Widget tabs | Opens on Today; "Needs you" group | own | M |
| T-03 | Reminders with the app closed, Done and Snooze on lock screen | Push + Settings | Lead time by priority; quiet hours | Web Push / APNs | L (N for reliable alarm) |
| T-04 | Morning digest: move overdue to today / spread / pick | Today card, push | One tap | own | S |
| T-05 | "Can't do it" choices (AUT-053) | Row menu | Three choices, confirm | own | S |
| T-06 | Search with recents | Hub search | Recent chips | on-device index | S |
| T-07 | Subtasks, with "break this down" | Task sheet | AI suggests; confirm | Claude | M |
| T-08 | Dependencies, incl. "blocked by Grocery trip" | Task sheet | Auto link when a trip task exists | own | M |
| T-09 | Estimate + Focus 25 on a task, minutes logged to block and Pledge | Task sheet | Starts Clock | own | S |
| T-10 | Templates, bulk select, drag to reorder (parity) | Header menu, Tall | Template applied from trip or event | own | S |
| T-11 | Natural-language quick add (`#list @tag !p`, "every second Friday") | Add field | Preview, confirm | chrono-node + rules + AI | S |
| T-12 | Voice brain dump → checklist of tasks | Mic on Add | Speech to text, AI splits, you confirm | Whisper / device + Claude | M |
| T-13 | Suggest a repeat after 3 identical titles | Toast | One tap | own | S |
| T-14 | Saved filters and smart lists; 5 built-ins; user-saved; Eisenhower as a built-in | Chips row | Built-ins first | own | M |
| T-15 | Sections / headings in a list; grocery stores become sections | List view | Auto from trip | own | S |
| T-16 | Comments on tasks | Task sheet | Notifies the other person | own | M |
| T-17 | Photo and file attachment | Task sheet | Camera 1 tap | Cloud Storage | M |
| T-18 | Suggest the owner from past hand-overs | Hand-over menu | Pre-selected | own | S |
| T-19 | Tasks from the house: bill, grocery trip, birthday gift, low stock | Engine | Fully automatic, Undo | AUT-010/012/013/032 | M |
| T-20 | Fit tasks into free time; "Too much for today. Move two?" | Widget line | Proposal card | AUT-052, SCH-120 | M |
| T-21 | Attach task to a Schedule block | Task sheet | Suggested by name | own | S |
| T-22 | Board view | Tall size | none | own | M |
| T-23 | Give to partner, "who ticked it", inbox message | Row menu, partner inbox | Suggested person | own | M |
| T-24 | Buddy list (1 friend) | Share sheet | Invite by code | own | M |
| T-25 | Group list up to 5 with roles and assign | Share sheet | Suggested assignee | own | L |
| T-26 | Share sheet, Siri, email-in capture | Android share target (PWA); iOS Shortcut `/do?cmd=`; email-in | Voice "add X" | Cloudflare Email Worker | M (S for email-in); full share sheet and Siri N |
| T-27 | Location reminders | Native | Arrive/leave | iOS Core Location | L, N |
| T-28 | OS widgets, lock screen widget, watch | Native | none | WidgetKit | L, N |
| T-29 | Completion cheer (sound optional, off by default) | Toast | none | own audio | S |
| T-30 | Per-record model, history, 30-day Undo, Bin | Engine | none | Firestore | L |
| T-31 | Backup nightly, export JSON/CSV, import from Todoist, TickTick, Things CSV, Reminders | Settings | Scheduled | own | M |
| T-32 | Karma-style streak and weekly recap | Widget, Sunday card | Auto written | own | S |

### Up next

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| U1 | Do in place: tick, Ate it, Drank it, Pay | Row action | One tap, Undo | own | S |
| U2 | Later: next free slot or tonight; moves block too | Row menu | AUT-050 | own | S |
| U3 | Choose feeding apps | Settings | Defaults from apps in use | own | S |
| U4 | Tomorrow's first items after 18:00 | Tall | Appears by time | own | S |
| U5 | Partner's next thing (shared kinds only) | Wide | Auto | own | S |
| U6 | Leave-now and prep time ordering | Row | From Calendar location | Maps routing | M |
| U7 | Live Activity and lock screen next item | Native | Starts before the item | ActivityKit | L, N |
| U8 | Delegated items "from {name}" with Done / Can't do it | Row | Auto | own | S |
| U9 | Why is this here? (one line) | Row long press | none | own | S |

## 5. Best-in-world choices

Costs per month at 3 / 1,000 / 100,000 users. Estimates.

| Hard part | Best choice | Licence | 3 | 1,000 | 100,000 |
|---|---|---|---|---|---|
| Date parsing | chrono-node plus our rules; AI only for odd phrases | MIT | $0 | $0 | $0 |
| Repeat rules | rrule.js (RFC 5545); AI turns words into a rule | BSD-3 | $0 | $0 | $0 |
| Reminders, app closed | Web Push (VAPID) through FCM; Cloud Scheduler plus Functions. Native: APNs, time-sensitive notifications | FCM free | $0 | $2–5 | $150–400 |
| Voice to text | Device speech first; paid fallback Whisper API (about $0.006/min) | pay as used | <$1 | $5–15 | $500–1,500 |
| AI (split, break down, odd dates) | Claude small model, short prompts, names removed | pay as used | <$1 | $20–50 | $2,000–5,000 |
| Search | MiniSearch on device | MIT | $0 | $0 | $0 |
| Reorder | SortableJS (touch and mouse) | MIT | $0 | $0 | $0 |
| Data, sync, offline | Firestore with offline cache and a daily snapshot doc | pay as used | $0 | $3–10 | $400–1,200 |
| Attachments | Cloud Storage, resized on device, 5 MB cap | pay as used | $0 | $1–3 | $130–300 |
| Email-in | Cloudflare Email Worker | free tier | $0 | $0–5 | $20–50 |
| Native shell and widgets | Capacitor plus Swift WidgetKit extension | MIT | $8 (Apple $99/yr) | $8 | $8 |
| Errors | Sentry | free / Team | $0 | $26 | $80–300 |

Total, rough: $10 at 3 users, $70–150 at 1,000, $3,500–9,000 at 100,000. AI is the largest line. Per active user about $0.04 to $0.09 a month.

Not recommended: Todoist or TickTick API as a backend (we own the data and the cross-app rules); location through a paid geofence service (use the phone's own).

## 6. Quality bar and tests

Before launch, all must pass. Rules checker runs them on every change.

1. **Parser golden test.** 300 phrases (dates, times, `#`, `@`, `!`, repeats, "next Friday", DST day) with expected output. At least 98% exact. Every failure listed.
2. **Repeat golden test.** 120 cases across a DST change and month ends. 100% correct.
3. **Sync torture test.** 3 simulated devices, 1,000 random edits and offline gaps, 10 runs. Zero lost tasks. Final states equal.
4. **Migration test.** Old data copied to new model: count and every field equal on both owners' real accounts (dry run first, backup taken).
5. **Control parity.** Control-by-control table old vs new: no row missing.
6. **Tap test.** Playwright script clocks each core job. None over 2 taps.
7. **Performance.** S-1..S-5 pass on a throttled 4G mid phone, 5 runs, median.
8. **Accessibility.** axe 0 serious, contrast script 0 failures, touch 0 under 44 px, 200% text, VoiceOver and TalkBack pass.
9. **Push test.** On a real iPhone (installed) and a real Android: 20 reminders, 95% arrive within 60 seconds. We publish the real number.
10. **Real devices.** iPhone SE size, iPhone 15, a low-end Android, a laptop. Screenshots at 390 and 1440.
11. **Owner test.** Bhargav and Anusha use it 14 days. We log taps, errors and skipped suggestions. Ask: "Would you pay $20 for this app alone?" Both must say yes. Any "no" has a written reason and a fix.

Say plainly in the sign-off what was not tested (for example, push on old iOS).

## 7. Risks that could stop a 10

| Risk | Removal |
|---|---|
| iPhone PWA push is not a real alarm | Say so in onboarding; build the native app; time-sensitive notifications |
| Whole-array writes lose tasks | T-30 first; no feature ships on the old model |
| AI cost grows | Rules first; cache; cap calls per day; AI off by default |
| Voice quality in noisy places or accents | Always show the text before saving; test with both owners' voices |
| Task titles hold medical or money words | Remove names before AI; push text hides title unless turned on |
| Groups bring abuse and App Store 1.2 duties | Report, block, contact before launching groups |
| Up next slow because it reads four stores | Server snapshot; zero extra reads |
| Native features promised too early | Label every N item; no marketing before the app ships |
| Rule-made tasks feel spammy | Each rule has a switch and a daily cap of 3 new tasks |

## 8. Questions for the CEO

1. Is a 10 for To-Do allowed to wait for the native app (location, widgets, share sheet, Live Activity), with an honest 9.4 until then?
2. Approve a daily AI budget of about $0.05 per active user, with AI off by default and a clear switch?
3. Keep the random cheer on completion (sound off by default), or drop it?
