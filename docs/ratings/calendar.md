# Rating: Calendar

Date 2026-12-17. Method: [METRICS.md](METRICS.md). Evidence: `features/calendar.md`, `design-system/core-jobs.md` §5, `features/home-map-schedule-calendar.md`, `architecture/17-automations-2.md` (AUT-013, 018, 022), `DATA-MODEL.md` §2 (DUP-4, DUP-5), `PERFORMANCE.md`, `CHECKS-BASELINE.md`.

Columns: *Old* = live app; *New (drawn)* = mockups plus decided rules; *New (planned)* = all home-map homes drawn and built. Core-jobs §5: 6 of 18 jobs done in the widget now, 1 designed, 11 missing.

## 1. Scores

| # | Metric (weight) | Old | New (drawn) | New (planned) |
|---|---|---|---|---|
| M1 | Feature completeness (25%) | 4.8 | 3.2 | 6.0 |
| M2 | Automation (20%) | 7.7 | 5.0 | 8.5 |
| M3 | Ease of use (15%) | 6.5 | 7.0 | 8.5 |
| M4 | Cross-app links (10%) | 7.0 | 8.5 | 9.0 |
| M5 | Reliability and data safety (10%) | 4.0 | 7.5 | 8.5 |
| M6 | Speed (5%) | 6.0 | 5.0 | 7.5 |
| M7 | Accessibility and readability (5%) | 4.5 | 7.0 | 8.0 |
| M8 | Sharing and household (5%) | 6.0 | 8.0 | 8.5 |
| M9 | Design quality (5%) | 5.5 | 8.0 | 8.5 |
| | **Weighted total** | **5.9** | **5.9** | **7.9** |

### Evidence
- **M1.** 28-feature list. Old 13.5/28 (13 Y + offline partial). New drawn 9/28: add-event sheet (designed), shared "Both/Me/partner", tasks and chores shown, lunar line, coming list, conflict engine, undo, offline design; week and month partial. Planned 17/28. Gaps even when planned: external calendar sync, invitees, time zones, weather, scheduling links, widgets.
- **M2.** Old: 14 of 18 jobs need no typing = 78% (typing: add meeting, edit meeting, add and edit reminders). Birthdays already create gift and wish tasks (AUT-013 "parity"). New drawn: 7 of 18 jobs drawn plus AUT-013, 018, 022. Planned adds natural-language add and quick reminder types.
- **M3.** Old: Grid default with sidebar, two modes (Grid/Classic) to learn, drag works; 7 number inputs with visible spinners. New: week strip 0–1 tap; Add sheet 2.
- **M4.** Old: reads Schedule events, To-Do tasks, Chores; writes Schedule's `events`; Hub widget shares `calendar-core.js`. New: everything through Agenda "Show" rules, no copies (AUT-018, 022).
- **M5.** Old: a shared meeting is copied into the partner's list (DUP-4), reminders live in five places (DUP-5); no undo; no external backup. New: one shared record, soft delete, Undo (designed).
- **M6.** Old: 180 KB (55 KB gz), fails S-2 ×2.2; first paint 0.76 s, largest 0.90 s, one 91 ms long task, 18 reads. New: Today (1,471 KB, 65 reads).
- **M7.** Old: not in the five contrast-checked pages (estimate); 7 spinner inputs (CHECKS U-6). New: rules only.
- **M8.** Old: whose-calendar toggle, shared meetings mirrored. New: Both/Me/partner view, shared field in the Add sheet, share levels.
- **M9.** Old: Grid view is clean but dense. New: premium widget drawn.

## 2. Feature list from the whole market (calendars)

| # | Feature | Seen in | Tag | Old | New drawn / planned |
|---|---|---|---|---|---|
| 1 | Natural-language event entry | Fantastical, Apple | C | N | N / Y |
| 2 | Month, week, day, agenda views | all | C | Y | P / Y |
| 3 | Events with repeat, reminder, location, link, notes | all | C | Y | Y (sheet designed) / Y |
| 4 | Drag to move and resize | Google, Fantastical, Apple | C | Y (grid) | N / Y |
| 5 | Sync Google, iCloud, Outlook, CalDAV | Fantastical, Apple, Proton | C | N | N / N |
| 6 | Invitees, RSVP, email invites | Google, Outlook | C | N | N / N |
| 7 | Shared calendar with a partner | Google, Apple | C | Y | Y / Y |
| 8 | Filter or toggle calendars and sources | Fantastical sets, Google | C | Y | N / Y |
| 9 | Tasks shown on the calendar | Fantastical, Apple, Google Tasks | C | Y | Y / Y |
| 10 | Birthdays and yearly reminders | Apple, Google | C | Y (circle rules) | P (shown; add is Missing) / Y |
| 11 | Alerts before events | all | C | Y | Y / Y |
| 12 | Time zones | all | C | N | N / N |
| 13 | Weather in the calendar | Fantastical | R | N | N / N |
| 14 | Travel time and leave-now alerts | Apple, Tiimo | R | N | N / N |
| 15 | Scheduling links, booking pages | Fantastical Openings, Google, Cal.com | R for a household | N | N / N |
| 16 | Find a time across people | Outlook Scheduling Assistant, Google | C | N | N / N |
| 17 | Events detected from email, posters, screenshots | Apple, Google | R | N | N / N |
| 18 | Conflict warning | all | C | Y | N / Y |
| 19 | Lunar day, festivals, auspicious timing | none in the mainstream; regional apps | R | Y | Y / Y |
| 20 | Agenda glance of what is coming | all | C | Y | Y / Y |
| 21 | Mini month, jump to a date | all | C | Y | N / Y |
| 22 | OS widgets, watch, menu bar | all | C | N | N / N |
| 23 | Subscribe to iCal or holiday calendars | Google, Apple, Proton | C | N | N / N |
| 24 | Colour categories | all | C | Y | N / Y |
| 25 | AI scheduling help | Google Gemini, Morgen, Outlook Copilot | R | N | N / N |
| 26 | Undo | Apple, Fantastical | C | N | Y / Y |
| 27 | Works offline | all | C | P | Y / Y |
| 28 | Search events | all | C | N | N / Y (Search tab) |

## 3. Top 5 missing features, ranked
1. **Natural-language add** (#1): the reason people buy Fantastical; To-Do already has the parser in `todo-core`, so re-use it.
2. **Time zones** (#12): the Clock already holds cities; a household with family abroad needs events in two zones.
3. **Subscribed calendars and holidays** (#23): public holidays and school terms without typing.
4. **Find a time for both** (#16): the one real two-person scheduling job; overlay free/busy of both people.
5. **External sync** (#5): large effort and a privacy decision; without it, work meetings must be typed.

## 4. Manual-entry jobs that could be automated
- Typing events: natural language, plus "add to calendar" from a pasted message or screenshot (AI).
- Entering each birthday: import from phone contacts (needs permission) or ask once when a name appears in Chores or Grocery.
- Meeting reminders: default reminder by type (set once).
- Festival and tithi data: built-in table; "Anchors need yearly refresh" and "table ends at year end" (CAL-090, 092) are manual upkeep today; generate by computation.
- Travel time before events with a location: suggest a block in Schedule.

## 5. Standout features from the wider market

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Fantastical | Natural language ("Lunch with Casey at noon at Park Place"), calendar sets, weather, task integration, merge duplicate events ([Morgen](https://www.morgen.so/blog-posts/fantastical-vs-google-calendar), [Zapier](https://zapier.com/blog/best-calendar-apps/)) | Fastest entry; one view of everything | Natural language and calendar sets fit; weather fits (Hub has a weather widget) |
| Apple Calendar | Natural-language entry, Siri, events detected from Mail, posters and screenshots, Reminders in the calendar (Zapier) | Zero typing | AI screenshot-to-event fits the paid AI path |
| Google Calendar | Shared calendars, appointment slots, work-hours tools, Gemini creates events and suggests times; Tasks beside events (Zapier, Morgen) | Sharing and defaults | Shared view exists; "suggest times" fits find-a-time |
| Outlook | Scheduling Assistant finds open times across attendees (Zapier) | Solves "when are we both free" | **Fits** as a two-person overlay |
| Morgen | AI builds a time-blocked day from to-do lists; Frames; booking slots (Zapier) | Calendar and tasks together | Overlaps Schedule |
| Proton Calendar | Privacy first: no ads, no data sale, subscribe to other calendars on free plan | Trust | Subscription yes; encryption no |
| Cal.com | Public booking link, Stripe, reminders for invitees (Zapier) | Replaces back-and-forth | No for a household |

## Sources
- Fantastical vs Google Calendar: https://www.morgen.so/blog-posts/fantastical-vs-google-calendar
- Best calendar apps (Google, Outlook, Apple, Fantastical, Morgen, Proton, Cal.com): https://zapier.com/blog/best-calendar-apps/

## Limits
Fantastical and Google Calendar official pages were not opened; the first source says travel time, time zones, invitees and widgets were not covered, so those rows rely on the Zapier roundup and general knowledge of the apps and are tagged accordingly. Calendar contrast and accessibility were not machine-checked. New scores are design scores.
