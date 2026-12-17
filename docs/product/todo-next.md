# To-Do (with Up next): what we must build next

Date 2026-12-17. Product review. Sources: `ratings/todo.md`, `ratings/market/todo.md`, `ratings/market/upnext.md`, `design-system/core-jobs.md` §3 and §16 (core-jobs-2 §16 for Up next), `architecture/17-automations-2.md`, `architecture/10-ai.md`, `DATA-MODEL.md` §3.2 and §3.4, `ceo-requests-2026-12-17.md`.

Scores (our own docs): To-Do Old 6.1, New drawn 5.0, New planned 8.2. Todoist 8.0, TickTick 7.5. Up next Old 5.3, drawn 5.9, planned 8.3. Tiimo 7.8, Structured 7.6.

## 1. Verdict

- **To-Do:** Today we are a solid household task list that loses to Todoist and TickTick on capture, saved filters, reminders that ring when the app is closed, and trust (sync, backups). The new design is not yet a to-do app: 14 of 18 core jobs are still undrawn, so "5.0 drawn" is honest.
- **Our one real edge:** tasks that create and close themselves from Budget, Grocery, Chores and Calendar, with Undo, and a hand-over to a partner. No rival has that. It only counts if the plain jobs (details, subtasks, search, views) are finished first.
- **Up next:** The right idea (one list across apps) but a glance only. Structured and Tiimo let you act in place and replan. We can't do a lock-screen Live Activity in a PWA, so the widget must win by acting in place and by feeding from more apps than any rival.

## 2. Missing, ranked

Effort: S under a week, M one to three weeks, L over three weeks. Priority: Must, Should, Later.

### To-Do

| # | Feature | Why it matters | Lives in | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Task sheet**: edit title, date, time, priority, repeat, list, link, notes; subtasks; dependencies; attach to a Schedule block; delete; Focus 25 (core jobs 2, 8–11, 14, 15) | Tapping a task and getting nothing is the first thing a new user hits | Sheet from the To-Do widget | Fields prefilled by the parser; attach-to-block suggests the block whose name matches the task | L | Must |
| 2 | **Views and list chips**: Today, Upcoming, Week; chips per list and tag (core jobs 6, 7) | Todoist and Things users live in Upcoming | L widget tabs; Tall shows week | Opens on Today; overdue sits in a "Needs you" group | M | Must |
| 3 | **Reminders that ring with the app closed**, with Done and Snooze on the lock screen (AUT-060, AUT-062) | A task with a time is useless if nothing rings. Our Old reminders only fire while a page is open | Server push + Settings sheet | Reminder set from the task's time; default lead time per priority | L | Must |
| 4 | **Morning "move overdue to today?" digest** and "Can't do it" choices (AUT-053) | Rescheduling by hand every morning kills the habit | Today "Needs you" card + row menu | One card: "4 overdue. Move to today / spread this week / pick". One tap confirms | S | Must |
| 5 | **Give to partner** and "who ticked it"; inbox message on the partner's phone (core job 13, TODO-063) | Core household job. Sharing across two logins is broken in Old | Row menu; partner's inbox card | Suggests the owner from past hand-overs; chores and groceries pre-assign | M | Must (CEO: sharing) |
| 6 | **Search** all tasks (core job 16) | First thing missing at 200 tasks | Search tab (Hub-wide) | Recent searches as chips | S | Must |
| 7 | **Saved filters and smart lists** (#8 in our market list) | Todoist and TickTick users cite them first | Chips row; built-ins first | Ship 5 built-ins: Overdue, High priority, No date, Waiting on partner, This week. User-saved ones later | M | Should |
| 8 | **Brain-dump capture**: speak or paste a paragraph, get many tasks (Todoist Ramble) | Capture in one breath | Add field "More" and voice button | AI splits and dates it; you confirm a list with checkboxes | M | Should (paid AI) |
| 9 | **Sections / headings** inside a list | Long lists (move house, trip) need structure; small data change | Task sheet and list view | Grocery stores become sections on trip tasks | S | Should |
| 10 | **Photo attachment and comments** on shared tasks ("photo of the quote") | Shared household tasks need proof and context | Task sheet | None; camera one tap | M | Should |
| 11 | **Bulk select, templates apply, drag to reorder** (jobs 17, 18; exist in Old) | Parity with Old; must not lose features (standing rule) | Tall size; header menu | Template applied from a trip or event | S | Should |
| 12 | **Suggest a repeat** after the third identical title | Typing the same task weekly | Toast on the third add | Confirm once | S | Later |
| 13 | **Capture from outside**: share sheet, Siri, email-in | Fastest capture wins daily use | Native app, or iOS Shortcut that opens `/do?cmd=` (AUT-070) | Shortcut runs the command box | M (Shortcut) / L (native) | Later |
| 14 | **Location reminders** | Todoist, Reminders and TickTick have them | Native app only | Arrive-at Shortcut (AUT-071) as a stopgap | L | Later |
| 15 | **Board and Eisenhower views** | TickTick, Todoist | none | none | M | Later, probably never (low value for two people) |

### Up next

| # | Feature | Why it matters | Lives in | Automation | Effort | Priority |
|---|---|---|---|---|---|---|
| U1 | **Do the next item in place**: tick, "Ate it", "Drank it", Pay (core job 3) | Structured's interactive widget is the benchmark | Action circle on each row | One tap; Undo toast | S | Must |
| U2 | **Later** on a row: push to the next free slot or tonight | Plans slip every day | Row menu | Uses AUT-050 next-free-slot rule; confirm | S | Must |
| U3 | **Choose which apps feed it** | Some people never want Training here | Settings sheet | Defaults to the apps the person has bought | S | Must |
| U4 | **Tomorrow's first items** (core job 5) | Closes the day; the evening check | Tall size | Appears after 18:00 | S | Should |
| U5 | **Partner's next thing** under yours, when shared | Two-person household: "who is home when?" | Wide size | Only kinds the partner shares | S | Should |
| U6 | **Leave-now and prep time** ordering | Tiimo has travel time | M | From Calendar location; needs a maps service (cost, licensing) | M | Later |
| U7 | **Lock-screen or Live Activity of the next item** | Structured's best feature | Native iPhone app (CEO: native later) | none | L | Later |

CEO requests for this app: (a) sharing inside one app, see 4 and `sharing-model.md`; (b) reliable alarms and widgets in the native app, items 3, 13, U7; (c) "for each app: what is missing and what we do differently", this file.

## 3. What we do differently

1. **Tasks write themselves from the house.** A bill due makes "Pay electricity" with a reminder; ticking it marks the bill paid in Budget and logs the expense (AUT-010, 011). A grocery trip makes one task with the items left, by store (AUT-012). A friend's birthday makes a gift task (AUT-013). Running low on rice makes one "Restock" task (AUT-032). Todoist and TickTick make you type all four.
2. **A day that is not too full.** Tasks with an estimate are fitted into Schedule's free time (AUT-052, SCH-120). If the day holds more than the free minutes, the To-Do widget says "Too much for today. Move two?" with the two it would move. Motion does this for work only; we count chores and meals too.
3. **Blocked by the real thing.** "Cook dinner" stays greyed until the Grocery trip it depends on is ticked. Dependencies exist in Old; we tie them to other apps.
4. **Hand-over that learns.** "Give to partner" suggests who usually does this kind of task. The Chores person without a login can be the assignee too. Every tick shows who did it.
5. **Focus that counts.** Focus 25 on a task logs minutes into the Schedule block and, if linked, the Pledge (AUT-006, AUT-044).
6. **One list for the day.** Up next merges tasks, blocks, events, meals and the workout. Moving something later also moves its Schedule block (one change, not two).

## 4. Sharing inside this app

Full model: `sharing-model.md`. For To-Do:

- **Household** (existing levels): Not shared / Can view / Can view and edit on `tasks`, `taskLists`. The household list is always visible to both.
- **Buddy list**: one named list shared with one other person who is not in the household (a friend, a parent). Roles: Viewer, Editor. Buddy sees only that list.
- **Group list, up to 5**: a trip, a flat, a school project. Roles: Owner, Editor, Viewer. Editors can assign to anyone in the group. Comments and photos live here.
- **Delegate**: assign a task to someone; the task shows in their Up next with "from {name}". They can mark it Done or "Can't do it".
- No trainer or coach role here. A coach can be an Editor on a "Plan" list (for example a homework list), so no new role is needed.
- Privacy: a task title can hold a medical or money detail. Group lists show a warning when you add a person. Push text never repeats the title on a lock screen unless the person turns that on.

## 5. AI (included in the paid app)

- **Brain dump** to a checklist of dated tasks (`command.interpret`), shown for review (principle: AI proposes, the person accepts).
- **Break this task down** into subtasks; **what should I do first** (one line with a reason).
- **Unusual dates and repeats** ("every second Friday except holidays") via `schedule.parseRepeat`.
- **Photo of a paper list** to tasks (later).
- **Fallback with no AI** (always there): the built-in parser (dates, `#list`, `@tag`, `!priority`); paste several lines to get several tasks; templates; sort by priority then due date; "move overdue" works without AI.

## 6. Risks and limits

- **iPhone PWA push** works only for apps added to the Home Screen (iOS 16.4+), and each icon has its own subscription (DATA-MODEL §3.7). Say this plainly in onboarding. Not as reliable as a native alarm.
- **No share sheet, Siri, widgets on the lock screen** in a PWA. Do not promise them before the native app.
- **Data safety:** Old writes the whole task array back, so two devices can lose tasks (DATA-MODEL §2.3). Do not ship new features on that. One record per task with soft delete and history comes first.
- **Attachments:** photos cost storage and are user content. They need size caps, deletion with the account, and a rule for shared lists (App Store 1.2 applies once groups exist; see `app-store-readiness.md`).
- **Sounds and cheers:** use our own or licensed audio only.
- **AI:** tasks can contain health or money words. Send only what the task needs, with names removed (AI principle 4). Say it is a suggestion.
- **Up next across apps** inherits Today's slow open (65 reads, 1,471 KB). Do not add reads for it.

## 7. Open questions for the CEO

1. Do we keep the random cheer toast on completing a task (TODO-005 marks it open)? It is delight, but it adds a sound licence and an accessibility setting.
2. Is a **group list (up to 5)** worth building before the household basics (items 1–6) are done? I say no: build 1–6 first.
3. Is "Later" for location reminders and Siri capture acceptable until the native app, or is one of them a launch must?
