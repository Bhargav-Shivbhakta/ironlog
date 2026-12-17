# Calendar: the spec for a 10

Date 2026-12-17. Brief: CEO "reach 10" (`/home/claude/work/ten-brief.txt`). Method: `ratings/METRICS.md`. Starts from `calendar-next.md`, `ratings/calendar.md`, `ratings/market/calendar.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`.

Today's scores: Old 5.9, drawn 5.9, planned 7.9. Target: 10 on every metric.

Prices are estimates from list prices the author knows. Not re-checked today. Confirm before budget sign-off.

## 0. Decisions that change the older docs

- **Panchang is retired from the public app** (tithi, lunar day, festivals, auspicious timing). It is not in this spec. It does not count for or against any score. The older files still list it: `calendar-next.md` §1, §2 row 1, §3 item 2, §7 question 2; `ratings/calendar.md` market row 19; CAL-090…093; `today-parity-1.md`. Those must be updated by their owners. Parity rule: this is an explicit CEO decision, so removing it is not "losing a feature". Log it in `DECISIONS.md`.
- **Public holidays** (a government holiday for a country) stay as a subscribed calendar. They are not a festival layer. If the CEO wants them removed too, say so (no work lost).
- **The CEO's preferred calendar app:** the feature list has not arrived. Every M1 number below is **provisional**. When it arrives, extend the market table, and every feature he calls a favourite becomes a Must. Section 7 has the first question.

## 1. What a 10 feels like

- Morning. Today shows the day in one line: "3 things. First: Dentist 15:00, leave 14:35." The weather icon sits on the day only because the dentist trip is outdoors.
- Anusha's work meetings from Google are already there. She set that up once, in two taps, on day one. Nothing is copied by hand.
- She says "Lunch with Sam Friday at noon at Park Place". The preview shows Friday 12:00, Park Place, reminder 30 minutes before. She taps Add. Sam is not on the app, so a link invite goes to Sam's email.
- Bhargav and she need a date night. "Find a time for both" shows three slots from both calendars. She taps one. He gets a card: Accept, or Suggest another.
- A friend sends a screenshot of a party invite. She shares it to the app. The event is built from it. She checks the date and taps Add.
- A birthday is a week away. A gift task and a card suggestion appear by themselves.
- A flight to London is on her calendar. The app shows the event in both time zones, and the Clock shows London.
- Public holidays and school terms are there without typing. Every alert rings with the app closed.

## 2. Per metric: what must be true for a 10

### M1 Feature completeness (25%)
- **10 =** all 27 features of the market list (the 28 in `ratings/calendar.md` minus the retired lunar row) are Y, plus every feature in the CEO's preferred app once known, plus every old control still works. OS widgets, watch, menu bar and device-calendar sync (EventKit) are Y only in the native app.
- **Gap:** planned 17/28 (6.0). Missing from the plan: time zones, sync, invitees and RSVP, find a time, subscribed calendars (partial), email and screenshot detection, weather, travel time, scheduling links, AI help.
- **Work:** C-02 to C-24 in section 3. Booking links (#15) are Y as a small, one-person feature (C-21), to complete the list. Honest cap before native: 9.5.

### M2 Automation (20%)
- **10 =** all 18 core jobs have a no-typing path. In a 4-week trial: at least 80% of events come from sync, subscriptions, rules, voice, natural language or pictures; at least 95% of birthdays arrive with no typing (contacts or one question); default reminder is right for at least 90% of events (nobody changes it). Parser golden test at least 98%.
- **Gap:** planned 8.5. Missing: sync, subscription defaults, birthdays by import, screenshot add, travel blocks.
- **Work:** C-03, C-05, C-07, C-10, C-12, C-13.

### M3 Ease of use (15%)
- **10 =** from Today: view the day 0 taps; open an event 1; add by voice 2; add by form 3 at most; month, week, day, agenda switch 1; jump to a date 2; accept an invite 1; find a time 2. A new person has an event on screen in under 30 seconds. Views and settings need no explanation.
- **Gap:** planned 8.5. Old has Grid and Classic modes, 7 spinner inputs. Month and day views are undrawn.
- **Work:** mockups first, then C-02, C-04.

### M4 Cross-app links (10%)
- **10 =** everything with a date or time from other apps shows by reading in place, no copies (AUT-018, 022): tasks, chores, bills, Schedule blocks, birthdays, workouts planned. Birthday to gift to wish fires by itself (AUT-013). Trip makes a packing list (Notes) and clears chores (proposal). Event with a location makes a travel block in Schedule. Dinner out tells Diet one meal is outside (asks first). All fire with the app closed and have Undo.
- **Gap:** planned 9.0. Travel block, packing list, dinner-out ask are new.
- **Work:** C-11, C-14, C-15 and the engine.

### M5 Reliability and data safety (10%)
- **10 =** one record per event, shared events are one record, soft delete, 30-day Undo, history. Offline 72 hours with queued edits. 1,000 random edits across 3 devices lose zero events. External sync never overwrites or deletes the source calendar by mistake (write-back is opt-in, with a preview and Undo). Time zone and DST tests pass. Nightly backup; export as .ics; restore tested.
- **Gap:** planned 8.5. Old copies shared meetings (DUP-4) and has reminders in five places (DUP-5).
- **Work:** C-01, C-25.

### M6 Speed (5%)
- **10 =** Calendar code at most 80 KB raw; at most 3 reads on open (month snapshot plus listener); first screen at most 1.0 s on 4G; repeat open at most 0.4 s; month view draws in under 100 ms; no long task over 50 ms (Old has one of 91 ms); sync runs on the server, never on open.
- **Gap:** Old 180 KB, 18 reads, one 91 ms task.
- **Work:** server month snapshot; code split; server-side sync.

### M7 Accessibility and readability (5%)
- **10 =** WCAG 2.2 AA; 4.5:1 text, 3:1 icons; 44 px targets (month cells too, or a day list under them); 0 serious axe issues; 200% text with no clipping at 320 px; the month grid is a labelled table for screen readers ("Friday 18, 2 events"); event colours also have names; no spinner inputs; no emoji icons.
- **Gap:** planned 8.0. Calendar is not in the checks, so Old 4.5 is a guess.
- **Work:** add Calendar to checks first (C-26).

### M8 Sharing and household (5%)
- **10 =** Both / Me / partner view; one shared record; busy-only for outsiders; buddy calendar; group calendar of up to 5 with Owner, Editor, Viewer and RSVP; coach adds sessions, person can decline; invite by link for people without the app (view and RSVP only); live under 2 seconds; plain words on who sees what.
- **Gap:** planned 8.5. Group and RSVP are "later".
- **Work:** C-16 to C-19.

### M9 Design quality (5%)
- **10 =** critic at least 9 of 10; the month, week and day views feel like Fantastical or Apple Calendar; smooth drag and swipe at 60 fps; one colour language; no screen with two primary actions. Both owners say "premium".
- **Gap:** planned 8.5; only the widget is drawn.
- **Work:** mockups for month, week, day, add sheet, invite card, find-a-time.

## 3. The complete feature list for a 10

Effort: S under 1 week, M 1–3 weeks, L over 3. **N** = native app needed.

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| C-01 | One record per event, shared as one, history, Undo, Bin | Engine | none | Firestore | L |
| C-02 | Add and edit event sheet: all fields, repeat, reminder, link, shared, conflict, delete | Sheet | Default reminder by type | own | M |
| C-03 | Natural-language add with preview | "+" field | Confirm | chrono-node + todo-core | S |
| C-04 | Month, week, day, agenda, mini month, jump to date | Widget L, Tall | Opens on today | own | M |
| C-05 | Alerts with app closed; defaults by type (meeting 15 min, birthday morning, flight 3 h) | Push | Auto | Web Push / APNs | L (N for reliable) |
| C-06 | Show/hide sources, colour categories | Filter sheet | Remembers | own | S |
| C-07 | Subscribe to iCal URLs and public holidays; suggest by country | Settings | Suggested at onboarding | Nager.Date, official feeds | M |
| C-08 | Search events | Search tab | Recents | on-device | S |
| C-09 | Drag to move and resize (parity) | Wide | Shows conflicts | pointer events | M |
| C-10 | Birthdays and yearly reminders: add, edit, import | Add sheet | Ask once when a name appears; native reads Contacts | own; Contacts N | S (N for import) |
| C-11 | Birthday to gift task and wish, card suggestion (AUT-013) | Engine | Auto | own | S |
| C-12 | External calendars: Google, Microsoft, iCloud (CalDAV), read first, then two-way | Settings | Starts read-only | Google Calendar API, Graph, CalDAV | L |
| C-13 | Event from a screenshot, picture, pasted message or forwarded email | Add sheet, share target, email-in | AI proposes; you confirm | Claude vision; Cloudflare Email Worker | M |
| C-14 | Travel time and leave-now; travel block in Schedule | Event sheet | From location | Maps routing | M |
| C-15 | Trip makes packing list; clears chores (proposal) | Engine | Confirm | own | S |
| C-16 | Find a time for both: three slots | Add sheet | Overlay | own | M |
| C-17 | Invitees, RSVP, link invite to non-users | Event sheet | Link, no sign-up to answer | own + email | L |
| C-18 | Buddy and group calendar (up to 5), roles | Share sheet | Invite by code | own | L |
| C-19 | Coach adds sessions; person can decline | Share sheet | none | own | S |
| C-20 | Time zones: event zone, two-zone display, Clock cities | Add sheet | Zone suggested from a Clock city | IANA via Luxon | M |
| C-21 | Booking link (one person, one page) | Settings | Shows free slots | own | M |
| C-22 | Weather on the day (only when relevant) | Day header | Auto | Open-Meteo paid plan or WeatherKit | S |
| C-23 | AI help: plain words to repeats, suggest times, summarise the week | Add sheet | Proposals | Claude | M |
| C-24 | Merge duplicate events from sync | Engine | Auto, Undo | own | M |
| C-25 | Nightly backup; export .ics; private .ics feed | Settings | Scheduled | own | S |
| C-26 | Accessible month table; checks | UI, checker | none | own | S |
| C-27 | OS widgets, watch, menu bar, device calendar (EventKit), Contacts | Native | none | WidgetKit, EventKit | L, N |
| C-28 | Dinner-out tells Diet (asks first) | Engine | Confirm | own | S |

## 4. Best-in-world choices

| Hard part | Best choice | Licence | 3 | 1,000 | 100,000 |
|---|---|---|---|---|---|
| Natural language | chrono-node plus rules; AI for odd phrases | MIT | $0 | $0 | $0 |
| Recurrence, iCal parse | rrule.js, ical.js | BSD-3, MPL-2.0 | $0 | $0 | $0 |
| Time zones | Luxon on IANA | MIT | $0 | $0 | $0 |
| Google and Microsoft sync | Direct APIs. Google calendar scopes need app verification and a privacy page (sensitive scope; confirm whether a paid security review applies). Microsoft needs publisher verification | free APIs | $0 | $0 | $0 plus upkeep |
| iCloud sync | CalDAV with an app-specific password, server side (works without native). EventKit in the native app for device calendars | free | $0 | $0 | $0 |
| Unified API alternative | Nylas, Cronofy or similar. Priced per connected account; get quotes. Use only if direct upkeep costs more than it | paid | not needed | $200–1,000 | $5,000+ (unverified) |
| Public holidays | Nager.Date (open source, many countries); official feeds as backup | MIT | $0 | $0 | $0 |
| Weather | Open-Meteo is used now; its free tier is non-commercial, so a paid plan or Apple WeatherKit (native, free allowance with the developer account) is needed before launch | paid plan | $0 | about $30 | $30–200 (confirm) |
| Travel time | Google Routes or Mapbox; cache per route | pay as used | $0 | $5–30 | $800–3,000 |
| Picture and email to event | Claude vision; Cloudflare Email Worker for forwarding | pay as used | <$1 | $15–40 | $1,500–4,000 |
| Invite emails | Postmark or Resend | paid | $0 | $15 | $100–400 |
| Reminders | Web Push through FCM; APNs | free | $0 | $2–5 | $150–400 |
| Data | Firestore with a month snapshot | pay as used | $0 | $3–10 | $400–1,200 |
| Native shell | Capacitor plus WidgetKit | MIT | $8 | $8 | $8 |

Total, rough: $10 at 3, $80–200 at 1,000, $9,000–15,000 at 100,000.

Do not use: another calendar app as our store (we need the house links), and scraped holiday sites (terms).

## 5. Quality bar and tests

1. **Parser golden test.** 250 event phrases in English with times, places, "every second Tuesday", zones. At least 98% exact.
2. **Sync test.** Two real test accounts per provider (Google, Microsoft, iCloud). Create, edit, delete both ways; recurring exceptions; all-day across zones; 500 events. Zero loss, no duplicates after 10 re-syncs. Delete in our app never deletes from the source unless write-back is on.
3. **Time zone test.** DST spring and autumn in two zones; a flight crossing midnight; all-day events.
4. **Sync torture.** 3 devices, 1,000 random edits, zero lost events.
5. **Control parity.** Old Grid and Classic controls vs new: no row missing (lunar excluded by decision).
6. **Tap test.** Playwright clocks each job; none over 2 taps except the add form (3).
7. **Performance.** S-1..S-5 on throttled 4G mid phone; month renders under 100 ms.
8. **Accessibility.** axe, contrast, touch, 200% text, VoiceOver and TalkBack read the month.
9. **Push.** 20 alerts on a real iPhone (installed) and an Android, at least 95% within 60 s.
10. **Picture test.** 40 screenshots (invites, tickets, chats), at least 90% right date and time; every wrong one shows in the preview before saving.
11. **Compare with the CEO's app.** When the list arrives: one pass, every favourite feature has a test.
12. **Owner test.** Both owners use it as their only calendar for 14 days. Both say yes to "Would you pay $20 for this alone?"

State plainly what was not tested.

## 6. Risks that could stop a 10

| Risk | Removal |
|---|---|
| Google verification takes weeks and may need a paid security review | Start the application now; keep read-only scope first; launch iCloud and Microsoft meanwhile |
| Sync bugs corrupt a person's real calendar | Read-only first; write-back opt-in with preview; test accounts only until clean |
| Holiday and school feeds change terms | Use open or official feeds; show source; keep a fallback |
| Weather licence | Move to a paid plan or WeatherKit before launch |
| Time zones and DST | Test matrix above; no custom date maths |
| Invites to outsiders bring spam and App Store 1.2 duties | Invite only on request; report and block; rate limits |
| Push on iPhone is not an alarm | Say so; native app for reliable alerts |
| Screenshot add sends a picture to AI | Consent every time (5.1.2(i)); delete after; show the result before saving |
| Removing Panchang breaks old data or links | Hide it, keep data until the owner confirms; check Today and Hub widgets |
| CEO's app has a feature we did not plan | Section 0: provisional until list arrives |

## 7. Questions for the CEO

1. Please send the feature list of your preferred calendar app. Until then M1 is provisional. Which three features do you use every day?
2. External sync: import Google, Microsoft and iCloud (two-way later) at launch, or wait for the native app?
3. Keep public holidays (a plain country holiday calendar) now that festivals are retired?
