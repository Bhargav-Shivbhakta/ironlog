# Today (the hub): what we must build next

Date 2026-12-17. Sources: `ratings/today.md`, `ratings/market/today.md`, `design-system/core-jobs*.md`, `design-system/today-parity-1.md` (list only), `architecture/17-automations*.md` (AUT-017, 041, 050–053, 060–062, 070–072), `architecture/10-ai.md`, `PRODUCT.md`, `DATA-MODEL.md` §3.2, `ceo-requests-2026-12-17.md`.

Scores: Old 5.1, New (design, not built) 7.6. Motion 7.1, Sunsama 6.7, Any.do 6.4. Speed is 2.0 in both.

## 1. Verdict

- Today is the product. If Today is calm and does the day's jobs in two taps, the app wins; if it is slow, nothing else matters. It loads **1,471 KB of our own code, 65 reads and 38 requests** (target 150 KB, 20 reads). Old scores 5.1, and the new design scores 7.6 only on paper.
- Against Motion, Sunsama and Any.do we already lead on household links and interactive widgets. We lose on the **daily ritual** (pick what matters, evening shutdown, rollover), on **capacity** (is today too full?), and on **being outside the app** (lock-screen, widgets, calendars from Google). The first two are cheap; the third needs the native app.
- Speed is a feature. A Today that opens slowly will lose to Apple Reminders' Today list no matter how smart it is.

## 2. Missing, ranked

| # | Feature | Why it matters | Lives in | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Fast open**: split code by widget, one read per kind, show cached day first | 1,471 KB and 65 reads make every other feature feel bad | Engine, loader | Cached day paints at once, then updates | L | Must |
| 2 | **Morning pick ("My Day")**: choose what goes on today from overdue and due items | Any.do and Microsoft To Do's ritual; no one has this in Today (not designed) | Today card, one sheet | Suggested day: due, overdue and planned items ranked; confirm once (3 taps → 1) | M | Must |
| 3 | **Evening review** and "move all to tomorrow" | Designed (rev 4); closes the day | Today card at 20:00 | Prefilled: done, missed, move all | S | Must |
| 4 | **Rollover**: unfinished items return automatically | Microsoft To Do My Day resets at midnight | Engine | Overdue moves to "Needs you", never lost | S | Must |
| 5 | **Needs you** (overdue across apps) and **partner strip** | Designed; needs building | Today cards | AUT-017 evening nudge; "Tasks given" from partner | M | Must |
| 6 | **Capacity warning**: "Too much for today" | Motion's strongest idea; Schedule knows blocks, Chores know minutes | Today card; Schedule counts line | Compares planned minutes to open time; offers to move two items | S | Should |
| 7 | **Now card and Smart Stack** (what matters this hour) | Designed; what makes it feel alive | Top of Today | Changes by time of day, no setup | M | Must |
| 8 | **Search everything** and **Ask or add** (one box, routes "buy milk" to Grocery) | Capture with routing | Hub box | Rules grammar first; AI reads free-form (`command.interpret`) | M | Must |
| 9 | **Reliable nudges and a daily plan with the app closed** (AUT-017, 060, 062) | Not seen if the app is closed today | Server push | Morning plan 07:30, evening 20:00, lock-screen Done/Snooze | L | Must |
| 10 | **Calendar and email in the day** (Google, Outlook, Apple) | Sunsama and Motion pull the real calendar; people live there | Today agenda | Needs Calendar sync (see `calendar-next.md`) | L | Should |
| 11 | **Health strip**: steps, sleep, weight, workouts from the Apple Health shortcut (CEO) | CEO requirement; shows on Today and feeds Training and Diet | Today card; Settings: add the shortcut once | Runs daily; shows "Updated 07:12". Hub shows nothing if never connected, with one "Connect" button | M | Must (CEO) |
| 12 | **Weekly recap** written for you | Sunsama weekly, Monarch Weekly Recap | Sunday card | Reads Insights; no typing | S | Should |
| 13 | **Focus mode**: only the current thing | Ellie | Today toggle | Starts Clock focus on the Now card | S | Should |
| 14 | **OS widgets and lock-screen presence** | Apple's benchmark | Native app (CEO: later; build the core so it can be wrapped) | none | L | Later |
| 15 | **AI day plan**, **task roulette** | Morgen, Motion; Beedone | Today | AI proposes; roulette picks one for you | M | Later |
| 16 | **Per-device layout** (phone, tablet, laptop) | Designed | Settings | Remembers | M | Must |

CEO requests for this app: Apple Health bridge shown on Today (11); native iPhone app with widgets and reliable alarms (9, 14); sharing inside one app (4); App Store readiness: Settings needs privacy links, account deletion and a demo account (see `app-store-readiness.md`).

## 3. What we do differently

1. **The day across every area, on one screen.** Tasks, blocks, meals, workout, bills, chores, water, skin and pledges, each with one-tap actions in place. Notion shows dashboards; Sunsama plans work; ours does the life.
2. **A morning that is already filled in.** The suggested day is built from what is due, what the Schedule says, what Training planned, what Diet wants eaten and what Budget needs paid. You confirm, you do not enter.
3. **Everything ticks everything.** Log a workout and the Gym block ticks; pay a bill from the task; eat a meal and the pantry uses its stock (AUT-001, 011, 030). Today shows one change, with Undo.
4. **The household strip.** What the partner shares with you today: dinner plan (Cook together), chores split, tasks given, shared budget. Any.do and Cozi show shared lists only.
5. **A day that follows the food budget and the pantry.** "Dinner uses what is in the pantry and keeps today under the food limit"; Today shows it as one card with "Cook" and "Swap". No rival has pantry, plan and money in one place.
6. **Free, with the rest bought per app.** Today is free; each app brings its own AI (PRODUCT.md). A person with one app still gets a good Today.

## 4. Sharing inside this app

Today itself holds no data. It shows what other apps share, so sharing is set in each app.

- **Me / partner switch** on Today (replaces the profile picker; HUB-004). Shows the partner's widgets only for kinds they share.
- **Partner strip:** only items the partner shares at "Can view" or more. A kind at Not shared simply does not appear (no error shown).
- **Buddy, group and coach views:** a small "Shared with me" section lists each thing another person shared (a trainer's plan, a group list), with the role. Tapping opens the owning app. No separate Today per group.
- **Privacy:** a "Pause sharing" button on Today turns every share to Not shared for 24 hours and back (Undo). A person who feels uneasy can see at once what is shared with whom.
- Full model: `sharing-model.md`.

## 5. AI (included in the paid app)

Rules first, AI second. The person sees the AI proposal and accepts it.

- **Plan my day**: ranks and times the day from Schedule, tasks, Training, Diet and budget (Motion, Morgen idea), with a reason for each placement.
- **Ask or add** free-form sentences, typed or spoken, routed to the right app (`command.interpret`).
- **Evening and weekly summaries** written in plain words.
- **Fallback with no AI:** the suggested day by rules (due date, priority, planned time), the keyword grammar for Ask or add, and a plain evening review.

## 6. Risks and limits

- **Speed:** adding widgets must not add reads. Budget: 150 KB per app, 20 reads at open (S-1, S-2). Today fails both by a wide margin.
- **No OS widgets or Live Activity in a PWA.** The native app is the only way. Today's design must keep one data engine so a native shell can reuse it.
- **Apple Health shortcut** needs a manual one-time set-up by the person and runs at the time iOS allows; data can be a day late. Prove it on a real iPhone first (CEO instruction). Health data must never be used for ads or sold (App Store 5.1.3, 5.1.2(vi)).
- **Smart Stack may feel arbitrary.** Show "Why this is here" and let the person pin.
- **Claims:** the capacity warning is an estimate, not advice. A health strip shows numbers from the device; no diagnosis.
- **Privacy at a glance:** Today shows many private things (weight, money) on a phone screen. Add a "Hide private details" toggle for when the phone is shown to others.
- **Sharing leaks:** Today must not reveal a partner's kind at Not shared, even by a count.

## 7. Open questions for the CEO

1. Is the **morning pick** a good idea for you, or should the day just be filled in and shown (more "confirm, don't enter")?
2. Do we build the **fast-open** work (1,471 KB to about 150 KB) before any new Today feature? I recommend yes.
3. Which comes first for external data: Google/Outlook calendar import or the Apple Health shortcut?
