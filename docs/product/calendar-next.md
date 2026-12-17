# Calendar: what we must build next

Date 2026-12-17. Sources: `ratings/calendar.md`, `ratings/market/calendar.md`, `design-system/core-jobs.md` §5, `features/calendar.md` (CAL-090…093), `architecture/17-automations-2.md` (AUT-013, 018, 022), `architecture/10-ai.md`, `DATA-MODEL.md` §3.4, `ceo-requests-2026-12-17.md`.

Scores: Old 5.9, New drawn 5.9, New planned 7.9. Google Calendar 8.3, Fantastical 8.0, TimeTree 6.6.

## 1. Verdict

- A calendar people trust has to hold their real meetings. Ours cannot sync Google, Apple or Outlook, cannot parse "lunch Friday at noon", has no time zones and no invitees. Against Google and Fantastical we lose on every column except lunar data and house links. TimeTree, the shared-calendar app for couples and families, is better than our Old.
- What is ours alone: festival and lunar days, and everything with a date from the other apps (tasks, chores, bills, birthdays) in one place. That is a real reason to open it, but only after the basics (add, edit, alerts) are done.
- **Urgent:** the built-in lunar and auspicious tables need yearly refresh and "end at year end" (CAL-090, CAL-092). Today is 17 December 2026. Check 2027 coverage this week.

## 2. Missing, ranked

| # | Feature | Why it matters | Lives in | Automation (no typing) | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Lunar, festival and auspicious data computed, not typed** (CAL-090…092) | Tables end at year end; manual refresh breaks our only unique feature | Engine (`calendar-core`) | Computed by formula for any year; festivals from a maintained list | M | Must (now) |
| 2 | **Add and edit event sheet**: all fields, repeat, reminder, link, shared toggle, conflict warning, delete (jobs 9–15) | Today the meeting form is a designed sheet, not built | Sheet from "+" and a tap on a row | Default reminder by type; conflict check on save | M | Must |
| 3 | **Natural-language add** ("Lunch with Sam Friday at noon at Park Place") | The reason people buy Fantastical | "+" field | Re-uses the To-Do parser in `todo-core`; confirm the preview | S | Must |
| 4 | **Month, week, day, agenda** with prev/next and Today (jobs 3, 4) | Basic navigation missing in the widget | Widget L and Tall | Opens on today | M | Must |
| 5 | **Alerts that ring when the app is closed**; default by event type | An event without an alert is a note | Server push | Meeting 15 min, birthday morning, flight 3 h | L | Must |
| 6 | **Subscribe to calendars** (iCal URL): public holidays, school terms, sports fixtures | Removes typing for the biggest source of events | Settings sheet | Suggest holidays for the person's country at onboarding | M | Must |
| 7 | **Show or hide sources** and colour categories (job 7) | Exists in Old; must not be lost | Filter sheet | Remembers per person | S | Must |
| 8 | **Find a time for both** (Outlook Scheduling Assistant for two people) | The one real two-person scheduling job | Add sheet | Overlays both Schedules and calendars (where shared); proposes three slots | M | Should |
| 9 | **Time zones**: event in its own zone, Clock cities in the day | Family abroad, flights, calls | Add sheet; Clock | Suggests the zone of a city already in Clock | M | Should |
| 10 | **Two-way sync with Google, iCloud, Outlook** | Work meetings must be typed otherwise | Settings sheet | Starts read-only (import), then edits | L | Should. Privacy and cost decision (open question 1) |
| 11 | **Events from a screenshot, message or email text** (Apple, Google do this) | Zero typing | Add sheet "From a picture or text" | AI proposes event(s); you confirm | M | Should (paid AI) |
| 12 | **Birthdays and yearly reminders**: add, edit, import (jobs 14, 15) | Circle rules exist; the add form is not drawn | Add sheet type "Reminder" | Ask once when a name appears in Chores, Grocery or a gift task; native app can read Contacts | S | Must |
| 13 | **Search events** | Gap in Old | Search tab | none | S | Should |
| 14 | **Drag to move or resize** (Wide day grid) | Works in Old grid; keep in New | Wide size | Snaps; shows conflicts | M | Should |
| 15 | **Weather on the day** | Fantastical; Hub already has weather | Day header | Shows only when an event is outdoors | S | Later |
| 16 | **Travel time and leave-now** | Apple, Tiimo | Event sheet | Needs a maps service (cost, licence) | M | Later |
| 17 | **Invitees, RSVP, email invites** | Google, Outlook | Group calendar only | Link invite inside the app | L | Later (groups only) |
| 18 | **OS widgets, watch, menu bar** | All rivals | Native app (CEO: later) | none | L | Later |
| 19 | **Booking pages, scheduling links** | Cal.com | none | none | L | Never for a household |

CEO requests for this app: compare against his preferred calendar app (section 8, waiting for his list); sharing inside one app (4 below); native app later for widgets.

## 3. What we do differently

1. **A calendar of the whole house.** Meetings, tasks with dates, chores due, bills, birthdays and lunar days in one place, read where they live (AUT-018, 022), not copied.
2. **Lunar day and festivals as a first-class layer.** Computed for any year, shown as a line and in Today. Google and Fantastical add it only through third-party subscriptions, if at all.
3. **Birthday to gift to wish, automatically.** A birthday makes a gift task and a wish task a week ahead (AUT-013). Add a "Get a card?" suggestion with Grocery.
4. **Two-person day in one view.** Both / Me / partner switch, one shared event record, "find a time for both". TimeTree is close on sharing; it does not know the chores, bills and workouts.
5. **Event to the rest of the day.** An event with a location suggests a travel block in Schedule and a leave-time reminder; an all-day trip moves chores and grocery runs out of the way (proposal, confirm).
6. **Meal and training aware.** A dinner event tells Diet that one meal is eaten out (it asks, never assumes).

## 4. Sharing inside this app

- **Household:** `events` (personal) at Not shared / Can view / Can view and edit; household events are visible to both.
- **Busy only** (new level for time data): a friend, parent or colleague sees time blocks with no titles. Good default outside the household. See `sharing-model.md`.
- **Buddy calendar:** one shared calendar with one other person, roles Viewer or Editor.
- **Group calendar, up to 5:** a family, a team, a trip. Roles Owner, Editor, Viewer; Editor can add and move events; RSVP yes/no/maybe inside the app (item 17).
- **Coach role:** a coach (Editor on one calendar) puts sessions on the person's calendar; the person sees "added by {coach}" and can decline. Same model as the Training trainer.
- A shared event is one record, never copied (Old copies it into the partner's array, DUP-4).

## 5. AI (included in the paid app)

- **Add from a picture, message or email text**, with the event(s) shown for review.
- **Suggest times** for "find a time for both" with reasons.
- **Plain words to repeating events** (`schedule.parseRepeat`).
- **Fallback with no AI:** the rules parser (dates, times, "every Tuesday", "next Friday"); iCal subscriptions; default reminders; find-a-time works by overlaying free and busy.

## 6. Risks and limits

- **Sync with Google, Apple and Outlook:** OAuth scopes need Google verification for sensitive calendar scopes and a security review; ongoing cost and privacy duty (their data on our server). Apple calendars are reachable by EventKit only from a native app, not a PWA.
- **Subscribed calendars** are third-party data. Use only feeds whose terms allow it; show the source name.
- **Lunar data accuracy:** regional traditions differ. Label which tradition and method is used; do not present auspicious timing as advice.
- **Time zones and daylight saving** are a bug source; test across a DST change.
- **Push on iPhone** needs the Home Screen install (DATA-MODEL §3.7).
- **Travel time and weather** need a licensed maps and weather service; Hub weather source and its terms must be checked first.
- **Calendar contrast and accessibility** were not machine-checked.

## 7. Open questions for the CEO

1. **External sync:** do we build read-only import of Google, Apple and Outlook calendars first (cheaper, safer), or wait for the native app and EventKit?
2. Is lunar and festival data a headline feature (then compute it well and show it on Today) or a quiet extra?
3. Should the group calendar (up to 5) come before sync, or after?

## 8. To compare with the CEO's app

Status: **waiting for the CEO's feature list.** Nothing below is a finding yet.

When it arrives, do this in one pass:

1. Name the app and the version, and how each feature was learned (store page, help page, trial). Say what was not checked.
2. Extend the 28-feature table in `ratings/calendar.md` with one column "CEO's app". Mark Y / P / N.
3. Re-score the nine metrics for his app (method: `ratings/METRICS.md`), and add it to `ratings/market/calendar.md`.
4. Mark every feature his app has that we lack as **Must** here if he calls it a favourite. His preference outranks the market score.
5. Write three lines: what he loves in it, what it does better than our plan, what we do that it cannot (lunar data, house links, two-person day).

Table to fill:

| Feature in the CEO's app | Have today | New planned | Gap | Priority | Notes |
|---|---|---|---|---|---|
| (waiting) | | | | | |

Questions for him when the list comes: which three features he uses every day; which it does that no other calendar does; whether he wants his own calendar imported or replaced.
