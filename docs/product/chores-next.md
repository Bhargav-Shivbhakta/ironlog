# Chores: what comes next

Written 2026-12-17. Inputs: `ratings/chores.md`, `ratings/market/chores.md`, `design-system/core-jobs-2.md` §9, `architecture/17-automations-2.md` (AUT-004, 022, 052, 053, 054). Rival facts come from App Store text and listing pages; none installed, OurHome's own page was not reachable. Effort: S under 3 days, M 1–2 weeks, L more.

## 1. Verdict

- Today 6.5 (7.9 on paper). Sweepy scores 6.7, Flatastic 6.4, Tody 6.2. Chores is our strongest app and the only one already ahead of its market on paper.
- We are ahead on can't-do, pass, snooze, how-to steps, history and Schedule links. We are behind on two things people buy these apps for: a list that builds itself each morning, and a first-run setup that is not 13 typed fields.
- Brutal: the designed automations (AUT-052 to 054) are the point. Until they are built, Sweepy's morning list beats us. We have no reminder at all (0 in the rating).

## 2. Missing, ranked

| # | Feature | Why it matters | Where | Automation | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Chore reminders** at the right time, quiet if done | Rating: no reminder in Old; weight 2 in the core jobs | W, push | Reminder at the slot time (or 9:00); skipped if done or snoozed. Evening "still needs you" already exists (AUT-017) | S | Must |
| 2 | **Morning list built for each person** (AUT-052, 054): who does what today, fitted to free time, split fairly | Sweepy's promise; our design only proposes it | W (Today list), S (confirm) | At 07:00 a proposal: "4 chores, 45 min, fits after lunch". One tap confirms or Undo | M | Must |
| 3 | **Fair-share view**: weekly balance of effort between people, 4-week trend | Family Fair Play, Sweepy workload split. Both must agree before rotation starts (CEO, 2026-12-16) | A (Balance), W line | Weighted by time and effort you set per chore; no typing | S | Must |
| 4 | **Ready-made chore library and room setup**: pick rooms and who lives there; get 40–60 chores with frequency, time, effort and how-to steps (our own text) | Setup is the worst job (13 typed fields, never automated). Tody and Sweepy start from templates | A (first run), S | One screen: tick rooms, tick "has a pet, has kids, has a balcony"; chores appear, then confirm all | M | Must |
| 5 | **Room cleanliness meter** (Tody-style): each room fades from clean to due as time passes; do the most overdue first | Tody's signature; replaces rigid due dates for floors and surfaces | W (bar per room), A | Computed from last done and frequency. "Do the kitchen next" | M | Should |
| 6 | **Supplies link**: a chore with "needs: dish soap, bin bags" adds to Grocery when low; done chore uses stock | CHR-056 shows supplies already; no link to stock | S | Low supply → Grocery proposal (like AUT-037). Ticked chore reduces pantry quantity if tracked | S | Should |
| 7 | **Helper** (cleaner, child or relative, no full account): a simple link shows only their chores and a Done button | Chores already has a third member without a login. Needed for kids and a cleaner | S, A | Chore done by the helper ticks for the household | M | Should |
| 8 | **Optional points and rewards**: effort points, a weekly total, an agreed reward (for children, optional for adults) | Sweepy and the "Chores, Rewards and Allowance" apps lead with it | A | Points awarded on tick. Reward claim goes to Pledge-style prize or Budget "allowance" line | M | Should (off by default) |
| 9 | **Cleaner or service cost**: record a paid cleaner's visit and cost | Budget link | S | Visit creates a Budget expense proposal | S | Later |
| 10 | **Seasonal and one-off projects** (deep clean, garage, windows) with a checklist that spreads over weeks | Tody-style "bigger tasks" | A | Auto-spread into free weekend slots | M | Later |
| 11 | **Leaderboard** | Sweepy. Two adults may not want it | W | Off by default | S | Later |
| 12 | **Watch complication and native widgets** | Sweepy has them. PWA cannot | – | – | L | Later (native wrapper) |
| 13 | **Photo proof** for a chore | Child chores | S | Optional | S | Later |

CEO requests that touch Chores: sharing limited to one app (§4). Nothing else is named.

## 3. What we do differently

1. **Chores that know your day.** The list fits into free time from Schedule (AUT-052). A sick day or heavy workout moves the heavy jobs: "Leg day done, bins and vacuuming go to the partner, offered with one tap."
2. **Can't-do in three ready choices** (next free slot, pass to partner, skip this time), best first. No rival offers this (AUT-053).
3. **Supplies and cost close the loop.** A chore that needs bleach adds it to Grocery when low; the cleaner's cost goes to Budget; both with a one-tap confirm.
4. **Fair rotation both people agreed to.** Effort-weighted over 4 weeks, started only when both accept, with a plain "this week you did 58 %" view.
5. **One list across tasks and chores.** Chores show in Schedule blocks and in To-Do's Up next, so there is one answer to "what do I do now".

## 4. Sharing inside Chores

On top of household levels (Not shared, Can view, Can view and edit). Chores are household data by nature (DATA-MODEL §3.1 rule 5): both members read and write.

| Who | Can see | Can do | Notes |
|---|---|---|---|
| **Household members** | All chores | Add, edit, tick, pass | As today |
| **Helper** (no full account; child, cleaner, relative) | Only chores assigned to them | Tick done, add a note, "can't do" | Via a personal link or a PIN on a shared device; links expire and are revocable; no access to other apps |
| **Flat group** (2–5 people in a share house, in addition to the household) | The shared chores of that group | Tick, pass, swap | Reuses `circles` from Training. Separate from the two-person household; useful for flatmates. Later |
| **Property manager / landlord** | Not offered | – | Out of scope |

Privacy: a helper never sees budget, schedule details or other chores. Names only.

## 5. AI

Included in the paid app.

- Builds the room setup: from "2-bedroom flat, dog, balcony" proposes the chore list with times and frequencies.
- Writes the how-to steps for a chore the person adds and lists supplies.
- Explains the day's proposal in a line ("Short day, so only the 3 shortest jobs").
- **No AI**: the library has fixed templates, how-to steps come from our own text, the morning list comes from the rotation and free-time rules, and the fair-share maths is plain arithmetic.
- Limits: AI never assigns a chore to someone without the fair-rotation setting both people accepted.

## 6. Risks and limits

- **Notifications on a PWA**: web push on iPhone works only after adding to the Home Screen (iOS 16.4 or later) and is not guaranteed. Reminders are the top Must, so set expectations; the later native app fixes it.
- **Relationship friction**: fairness numbers can start arguments. Show effort, not "who is lazy"; allow either person to hide the Balance view; start only with both agreeing (decided).
- **Children**: if a child uses a helper link, privacy law for minors applies (COPPA in the US and similar elsewhere). Keep no personal data, no accounts for under-13s, parents control the link. Ask Legal before shipping rewards for children.
- **Rewards and money**: allowance is a plain Budget line, not payments. We hold no money.
- **Templates and text**: our own writing only; no copying Tody's or Sweepy's lists or wording.
- **Data**: Chores keeps its own older list inside Schedule (DATA-MODEL, duplicate `chores`). Merge before the new automations, or the morning list will double count.
- **Speed**: not measured separately; the app has no photo or large-media load.

## 7. Open questions for the CEO

1. **Helpers**: do we want a link-only helper (cleaner or child) with no account, accepting the privacy work, or keep Chores to the two people plus the existing third member?
2. **Points and rewards**: build them (off by default), or leave Chores adult-only with no points?
3. **Flat groups**: is a share-house group of up to 5 in scope, or is Home Hub strictly one household of two?
