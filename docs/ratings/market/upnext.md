# Market rating: Up next

Date 2026-12-17. Method: [METRICS.md](../METRICS.md). Our scores: Up next: Old 5.3, New (drawn) 5.9, New (planned) 8.3. Scope: the phone-home widget that shows the next items across Schedule, Calendar, To-Do and Training (our scores are in docs/ratings/todo.md section 6).

I cannot install apps. Every score is from public pages and reviews (listed at the end). Confidence is high / medium / low.

## Structured: 7.6

Confidence: **high**. Price: Free core; Pro monthly, yearly or $99.99 lifetime (App Store lists ranges).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 8.5 | Timeline, interactive widgets, Live Activities, Replan, calendar and Reminders sync: has what we mark 'act in place', 'snooze', 'lock screen' . |
| M2 Automation | 7.0 | Replan moves missed tasks; Siri AI creates tasks; calendars flow in on their own. |
| M3 Ease of use | 8.5 | Whole day is one drag-and-drop timeline; 1 tap from a widget. |
| M4 Cross-app links | 5.5 | Calendars and Reminders only; no workout, chores, bills or meals. |
| M5 Reliability | 8.0 | Native sync; 4.8 stars from about 170K ratings. |
| M6 Speed | 8.0 | Native and widget-fast. |
| M7 Accessibility | 7.5 | Native text scaling expected; not tested here. |
| M8 Sharing | 6.0 | Sharing arrived in 5.0 and is still rolling out (page says early 2027). |
| M9 Design | 9.0 | Award-level, colourful and clear. |
| **Total** | **7.6** | weighted, rounded down |

**Better than Home Hub because:**
- Live Activity and lock-screen next item: our PWA cannot do this, and neither Old nor New plans it.
- Interactive widgets let you tick or act in place; our core job 'do in place' is Missing.
- Replan reschedules missed items by itself; we have only a designed AUT-050.
- Beats our Old (5.3) and drawn New (5.9) on features, design and reliability.

**Worse than Home Hub because:**
- Next item only from calendars and tasks; ours spans training, chores and meals.
- Sharing is brand new and unfinished; ours has partner view today.
- Replan and calendar sync need Pro; ours has no paywall.
- Apple devices; no web or Android view of the day.

**Verdict:** The reference 'what's next' product; ours is a wider but far less capable glance.

## Tiimo: 7.8

Confidence: **high**. Price: Free with in-app purchases; Pro yearly (7-day trial; listed $7 to $54) (App Store).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 8.5 | Colour timeline, AI Co-Planner, timed subtasks, travel time, widgets, Watch, Google and Apple calendar sync. |
| M2 Automation | 7.5 | AI Co-Planner and priority grouping; still asks you to plan. |
| M3 Ease of use | 8.5 | Built for people who lose track of time; very clear and gentle. |
| M4 Cross-app links | 5.5 | Calendar and Reminders sync only; no house apps. |
| M5 Reliability | 7.5 | Sync and Watch; 4.6 stars from about 23K ratings. |
| M6 Speed | 7.5 | Native; not measured. |
| M7 Accessibility | 8.5 | Designed with ADHD users; highest here on readability by intent. |
| M8 Sharing | 6.5 | Share up to 5 profiles with family. |
| M9 Design | 9.5 | iPhone App of the Year 2025; the most polished here. |
| **Total** | **7.8** | weighted, rounded down |

**Better than Home Hub because:**
- Home and lock-screen widgets for key tasks and timers; we have no OS widgets.
- Timed subtasks and travel time: two items we list as unplanned (#25).
- AI planner groups and prioritises what is next; our AI is paid and off by default.
- Beats Old (5.3) and drawn New (5.9) on design, ease and accessibility.

**Worse than Home Hub because:**
- Sources are calendar and tasks only; no workout, chores or bill items.
- Paid Pro for most AI and sync; ours is free.
- Five shared profiles but not two-person hand-over or chores links.
- Apple-first; the web view is limited.

**Verdict:** Wins on design and accessibility; our only edge is how many Home Hub apps feed the list.

## Fantastical: 7.4

Confidence: **low**. Price: Free; Individual $4.75/mo yearly ($6.99 monthly); Family $7.50/mo yearly (Morgen, Dec 2026).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 7.5 | Agenda, widgets (free), travel time and weather; page does not name an Up Next feature, so scored on agenda. |
| M2 Automation | 6.0 | Natural-language entry and travel time; no AI planning (per Morgen). |
| M3 Ease of use | 8.5 | Fast, well-known layouts. |
| M4 Cross-app links | 6.5 | Reads iCloud Reminders, Todoist and Google Tasks; no house apps. |
| M5 Reliability | 8.0 | Mature sync across Apple, Windows. |
| M6 Speed | 8.5 | Native and fast. |
| M7 Accessibility | 7.5 | Native; not tested here. |
| M8 Sharing | 7.0 | Family plan for up to 5 and shared calendars. |
| M9 Design | 9.0 | Very polished. |
| **Total** | **7.4** | weighted, rounded down |

**Better than Home Hub because:**
- Next event and travel time to leave on time: we list travel-aware order as unplanned.
- Home-screen widgets on the free plan; ours has none outside the page.
- Better sync with real calendars and tasks (Todoist, Google, iCloud).
- Beats Old (5.3) on ease and design; roughly level with drawn New (5.9).

**Worse than Home Hub because:**
- Shows events and tasks only; ours also shows workouts, chores and meals.
- Not free for travel time and 10-day weather; ours is free.
- Apple and Windows only; no Android.
- No act-in-place or snooze (not on the page); ours plans both.

**Verdict:** A better calendar glance than ours, but a narrower 'next' than Home Hub aims for.

## Sources
- https://apps.apple.com/app/id1499198946
- https://apps.apple.com/app/tiimo/id1480220328
- https://www.morgen.so/blog-posts/fantastical-pricing
- https://zapier.com/blog/best-calendar-apps/

## Limits
Not installed or run. Structured and Tiimo come from App Store listings. Fantastical was read through a competitor's blog (Morgen) and Zapier; the pages do not name an 'Up Next' feature, so that row is inferred from agenda, widgets and travel time. Structured prices on its page are a range, not mapped to plans.

```json
{"app": "upnext", "competitors": [{"name": "Structured", "price": "Free core; Pro monthly, yearly or $99.99 lifetime (App Store lists ranges)", "confidence": "high", "m": [8.5, 7.0, 8.5, 5.5, 8.0, 8.0, 7.5, 6.0, 9.0], "total": 7.6, "better": ["Live Activity and lock-screen next item: our PWA cannot do this, and neither Old nor New plans it.", "Interactive widgets let you tick or act in place; our core job 'do in place' is Missing.", "Replan reschedules missed items by itself; we have only a designed AUT-050.", "Beats our Old (5.3) and drawn New (5.9) on features, design and reliability."], "worse": ["Next item only from calendars and tasks; ours spans training, chores and meals.", "Sharing is brand new and unfinished; ours has partner view today.", "Replan and calendar sync need Pro; ours has no paywall.", "Apple devices; no web or Android view of the day."], "verdict": "The reference 'what's next' product; ours is a wider but far less capable glance."}, {"name": "Tiimo", "price": "Free with in-app purchases; Pro yearly (7-day trial; listed $7 to $54) (App Store)", "confidence": "high", "m": [8.5, 7.5, 8.5, 5.5, 7.5, 7.5, 8.5, 6.5, 9.5], "total": 7.8, "better": ["Home and lock-screen widgets for key tasks and timers; we have no OS widgets.", "Timed subtasks and travel time: two items we list as unplanned (#25).", "AI planner groups and prioritises what is next; our AI is paid and off by default.", "Beats Old (5.3) and drawn New (5.9) on design, ease and accessibility."], "worse": ["Sources are calendar and tasks only; no workout, chores or bill items.", "Paid Pro for most AI and sync; ours is free.", "Five shared profiles but not two-person hand-over or chores links.", "Apple-first; the web view is limited."], "verdict": "Wins on design and accessibility; our only edge is how many Home Hub apps feed the list."}, {"name": "Fantastical", "price": "Free; Individual $4.75/mo yearly ($6.99 monthly); Family $7.50/mo yearly (Morgen, Dec 2026)", "confidence": "low", "m": [7.5, 6.0, 8.5, 6.5, 8.0, 8.5, 7.5, 7.0, 9.0], "total": 7.4, "better": ["Next event and travel time to leave on time: we list travel-aware order as unplanned.", "Home-screen widgets on the free plan; ours has none outside the page.", "Better sync with real calendars and tasks (Todoist, Google, iCloud).", "Beats Old (5.3) on ease and design; roughly level with drawn New (5.9)."], "worse": ["Shows events and tasks only; ours also shows workouts, chores and meals.", "Not free for travel time and 10-day weather; ours is free.", "Apple and Windows only; no Android.", "No act-in-place or snooze (not on the page); ours plans both."], "verdict": "A better calendar glance than ours, but a narrower 'next' than Home Hub aims for."}]}
```
