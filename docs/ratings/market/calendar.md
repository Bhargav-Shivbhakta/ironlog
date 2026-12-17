# Market rating: Calendar

Date 2026-12-17. Method: [METRICS.md](../METRICS.md). Our scores: Calendar: Old 5.9, New (drawn) 5.9, New (planned) 7.9.

I cannot install apps. Every score is from public pages and reviews (listed at the end). Confidence is high / medium / low.

## Google Calendar: 8.3

Confidence: **high**. Price: Free with Google account; Workspace from $7/user/mo (Zapier, 2026).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 9.0 | All views, repeats, invitees and RSVP, time zones, shared and subscribed calendars, Tasks, Meet, appointment slots, Gemini. |
| M2 Automation | 7.5 | Gemini creates events and suggests times; quick add; email events auto-detected. |
| M3 Ease of use | 8.5 | Everyone knows it; add and share are 1 to 2 taps. |
| M4 Cross-app links | 8.0 | Gmail, Tasks, Meet and Maps; no house apps. |
| M5 Reliability | 9.0 | Cloud, offline, version history by Google; very reliable. |
| M6 Speed | 8.0 | Fast on every device. |
| M7 Accessibility | 8.0 | Mature accessibility. |
| M8 Sharing | 9.0 | Best sharing: per-person permissions, find-a-time, invitees. |
| M9 Design | 7.5 | Clear, functional, not premium. |
| **Total** | **8.3** | weighted, rounded down |

**Better than Home Hub because:**
- Time zones, invitees, subscribed holiday calendars and external sync: all missing in ours, Old and New.
- Gemini suggests times and creates events; our NL add is only planned.
- Find-a-time and appointment slots for both people; ours has none.
- Beats Old (5.9) and drawn New (5.9) on features, reliability and sharing.

**Worse than Home Hub because:**
- No lunar day, festival or tithi line; ours has it.
- No chores, grocery, meals or workouts on the calendar; ours shows them.
- Data lives with Google and is ad-funded; ours is a private two-person hub.
- Needs a Google account; ours uses its own sign-in.

**Verdict:** Beats every column of our Calendar except lunar data and house links.

## Fantastical: 8.0

Confidence: **medium**. Price: Free basic; Individual $4.75/mo yearly; Family $7.50/mo yearly for 5 (Morgen, 2026).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 9.0 | Natural language, calendar sets, tasks, weather, travel time, Openings, sync with iCloud, Google, Exchange. |
| M2 Automation | 7.0 | Natural-language entry and travel time; no AI planning (Morgen). |
| M3 Ease of use | 8.5 | Entering an event by typing a sentence is fastest. |
| M4 Cross-app links | 6.5 | iCloud Reminders, Todoist, Google Tasks; no house apps. |
| M5 Reliability | 8.5 | Mature sync across Apple and Windows. |
| M6 Speed | 8.5 | Native and quick. |
| M7 Accessibility | 7.5 | Native; not tested here. |
| M8 Sharing | 7.0 | Family plan for 5; shared calendars. |
| M9 Design | 9.0 | Highly polished. |
| **Total** | **8.0** | weighted, rounded down |

**Better than Home Hub because:**
- Natural-language add: our #1 missing calendar feature.
- Calendar sets, 3-day weather free and travel time; ours has none.
- Syncs Google, iCloud, Exchange, Yahoo and CalDAV; ours cannot.
- Beats Old (5.9) and drawn New (5.9) on features and design.

**Worse than Home Hub because:**
- Paid for scheduling, travel time and 10-day weather; ours is free.
- No lunar calendar or house events (chores, meals).
- Apple and Windows only; no Android (Morgen).
- No AI help; ours plans paid AI later.

**Verdict:** Far ahead on entry and sync; ours leads only on lunar data and house links.

## TimeTree: 6.6

Confidence: **medium**. Price: Free; Premium $4.49 or $44.99 (App Store; period not stated).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 6.5 | Shared calendars, memos and to-dos, chat inside events, photos, widgets, web, sync with device calendars. |
| M2 Automation | 4.5 | Little automation; entry is manual; no natural-language add named. |
| M3 Ease of use | 8.5 | Built for couples and families; very simple. |
| M4 Cross-app links | 5.0 | Imports other calendars; no wider app links. |
| M5 Reliability | 7.5 | Cloud sync with web; backup not described. |
| M6 Speed | 7.5 | Mobile and web; not measured. |
| M7 Accessibility | 7.0 | Not verified. |
| M8 Sharing | 9.5 | Built around sharing: many calendars, chat, shared albums. |
| M9 Design | 8.0 | Friendly, clean; 4.9 stars from 95K ratings. |
| **Total** | **6.6** | weighted, rounded down |

**Better than Home Hub because:**
- Event chat, shared memos and photos on events; ours has none.
- Syncs with Google and device calendars; ours has no external sync.
- Web and mobile with widgets; ours has no OS widgets.
- Beats Old (5.9) on sharing and design; roughly level overall with drawn New.

**Worse than Home Hub because:**
- No lunar day, festivals or tithi; ours has them.
- No links to chores, tasks, bills or meals as items on the calendar.
- Weaker automation and fewer power features (no NL, weather named).
- Premium removes ads and adds files; ours has no ads.

**Verdict:** A better two-person calendar than our Old; ours wins on lunar data and links.

## Sources
- https://zapier.com/blog/best-calendar-apps/
- https://www.morgen.so/blog-posts/fantastical-pricing
- https://apps.apple.com/app/952578473
- https://support.timetreeapp.com/hc/en-us/articles/360000290802-How-much-does-TimeTree-cost

## Limits
Not installed or run. Google Calendar and Fantastical features come from a Zapier roundup and a Morgen blog (a competitor), not their own pages. TimeTree from its App Store page; its support page gave no prices. Time zones, weather and invitee features of TimeTree were not confirmed. Two-person pairing is the test case.

```json
{"app": "calendar", "competitors": [{"name": "Google Calendar", "price": "Free with Google account; Workspace from $7/user/mo (Zapier, 2026)", "confidence": "high", "m": [9.0, 7.5, 8.5, 8.0, 9.0, 8.0, 8.0, 9.0, 7.5], "total": 8.3, "better": ["Time zones, invitees, subscribed holiday calendars and external sync: all missing in ours, Old and New.", "Gemini suggests times and creates events; our NL add is only planned.", "Find-a-time and appointment slots for both people; ours has none.", "Beats Old (5.9) and drawn New (5.9) on features, reliability and sharing."], "worse": ["No lunar day, festival or tithi line; ours has it.", "No chores, grocery, meals or workouts on the calendar; ours shows them.", "Data lives with Google and is ad-funded; ours is a private two-person hub.", "Needs a Google account; ours uses its own sign-in."], "verdict": "Beats every column of our Calendar except lunar data and house links."}, {"name": "Fantastical", "price": "Free basic; Individual $4.75/mo yearly; Family $7.50/mo yearly for 5 (Morgen, 2026)", "confidence": "medium", "m": [9.0, 7.0, 8.5, 6.5, 8.5, 8.5, 7.5, 7.0, 9.0], "total": 8.0, "better": ["Natural-language add: our #1 missing calendar feature.", "Calendar sets, 3-day weather free and travel time; ours has none.", "Syncs Google, iCloud, Exchange, Yahoo and CalDAV; ours cannot.", "Beats Old (5.9) and drawn New (5.9) on features and design."], "worse": ["Paid for scheduling, travel time and 10-day weather; ours is free.", "No lunar calendar or house events (chores, meals).", "Apple and Windows only; no Android (Morgen).", "No AI help; ours plans paid AI later."], "verdict": "Far ahead on entry and sync; ours leads only on lunar data and house links."}, {"name": "TimeTree", "price": "Free; Premium $4.49 or $44.99 (App Store; period not stated)", "confidence": "medium", "m": [6.5, 4.5, 8.5, 5.0, 7.5, 7.5, 7.0, 9.5, 8.0], "total": 6.6, "better": ["Event chat, shared memos and photos on events; ours has none.", "Syncs with Google and device calendars; ours has no external sync.", "Web and mobile with widgets; ours has no OS widgets.", "Beats Old (5.9) on sharing and design; roughly level overall with drawn New."], "worse": ["No lunar day, festivals or tithi; ours has them.", "No links to chores, tasks, bills or meals as items on the calendar.", "Weaker automation and fewer power features (no NL, weather named).", "Premium removes ads and adds files; ours has no ads."], "verdict": "A better two-person calendar than our Old; ours wins on lunar data and links."}]}
```
