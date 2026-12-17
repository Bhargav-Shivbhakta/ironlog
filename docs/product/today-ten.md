# Today (the hub): the spec for a 10

Date 2026-12-17. Brief: CEO "reach 10" (`/home/claude/work/ten-brief.txt`). Method: `ratings/METRICS.md`. Starts from `today-next.md`, `ratings/today.md`, `ratings/market/today.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`, `app-store-readiness.md` (list only).

Today's scores: Old 5.1, New (design only) 7.6. Speed is 2.0 in both. Target: 10 on every metric.

Scope: the Hub's Today screen, its Smart Stack, Needs you, Now card, Ask or add, partner strip, health strip, evening and weekly rituals, search. It holds no data of its own. It shows what the other apps hold. Panchang (tithi, festivals, auspicious timing) is retired and not shown on Today.

Prices are estimates from list prices the author knows. Not re-checked today. Confirm before budget sign-off.

## 1. What a 10 feels like

- She taps the icon. Today is on screen before her thumb lifts. It shows last night's data first, then quietly updates.
- The top card says: "Morning. 5 things matter today." They are chosen: the bill due, the dentist, gym, a task, dinner. She taps Confirm. If she changes one, the rest stay.
- Below, the day in order. One card is Now: "Gym 07:30. Start." Tap Start and Clock begins. After the workout, Gym ticks itself.
- A banner says "Too much for today. Move two?" with the two named. She taps Move.
- She holds the mic: "buy milk and call mum Sunday". Milk goes to Grocery. The call goes to To-Do for Sunday. Today shows both, with Undo.
- The health strip shows steps, sleep and weight from her phone, "Updated 07:12". She set it up once.
- Anusha's strip shows: dinner plan, chores split, a task Bhargav gave her. She sees only what he shares.
- At 20:00: "Evening: 7 of 9 done. Move 2 to tomorrow?" One tap. On Sunday a short recap writes itself.
- She hands her phone to a friend. One tap on "Hide private details" blanks weight and money.

## 2. Per metric: what must be true for a 10

### M1 Feature completeness (25%)
- **10 =** all 29 features in `ratings/today.md` are Y, plus every old Hub control still works (control-by-control proof; `today-parity-1.md` is the list), plus section 3. OS widgets and lock-screen presence (#21) and Live Activity are Y only in the native app. External email in the day (#23) is Y through calendar sync and a forwarding address, not by reading a mailbox (see section 4).
- **Gap:** planned 21/29 (7.2). Missing: morning pick (#6), capacity warning (#10), external calendar (#23), OS widgets (#21), voice and Shortcuts (partial, #24), AI day plan (partial, #25), roulette (#29), focus mode (partial).
- **Work:** D-04, D-08, D-12, D-13, D-15, D-18, D-20. Honest cap before native: 9.5.

### M2 Automation (20%)
- **10 =** the 11 weighted jobs in `ratings/today.md` all score 1 (no typing). Quick capture is voice or Shortcut. In a 4-week trial: at least 90% of days start with a confirmed suggested day (not built by hand); at least 90% of overdue items are resolved from one card; at least 95% of captured phrases land in the right app on the first try (golden test).
- **Gap:** planned 8.1. Capture is typed (0.5), morning pick is not designed (0.5), reschedule 0.75, change layout 0.5, nudges 0.75.
- **Work:** D-04, D-07, D-09, D-10, D-14.

### M3 Ease of use (15%)
- **10 =** every job at 2 taps or fewer: see the day 0; tick or log 1; capture by voice 2 (mic, confirm); pick what matters 1 (confirm the suggestion); reschedule 1; evening review 1; Needs you 1; partner's share 1; open an app 1; change layout 3 at most, and only when wanted. New person: first useful Today in under 60 seconds, with no tutorial; every icon has a label; no profile picker on open (one-time sign-in only).
- **Gap:** planned 8.8 (90% of jobs within 2 taps; not clocked on a device). Old 14 places start with a picker.
- **Work:** D-01, D-03, D-05; clock every job on a real phone.

### M4 Cross-app links (10%)
- **10 =** every link in the automation map shows through Today in one change with Undo and fires with the app closed: bill to task (AUT-010, 011), block ticks (AUT-001, 007), pledge (AUT-044), agenda read in place (AUT-018), low stock (AUT-031), missed block (AUT-050), wake and sleep (AUT-041), chores fit (AUT-052), health data to Training, Diet and Skin (health bridge). Today never copies another app's data.
- **Gap:** planned 9.3. Missing: pantry and budget in the dinner card, health links, Hide private details.
- **Work:** D-11, D-16.

### M5 Reliability and data safety (10%)
- **10 =** Today never writes into other apps' documents; every change goes through the engine with Undo (30 days). Layouts live in per-person per-device documents. Offline 72 hours: Today shows the last snapshot with "Offline, showing 07:12". Wrong or stale data is always labelled with its age. No data lost across 3 devices in the torture test. Partner data never shows beyond what is shared (leak test). Account deletion works end to end.
- **Gap:** planned 7.5. Old: 13 apps write into other apps' documents, ticks stored twice (DUP-6), water three ways (DUP-1).
- **Work:** D-02, D-17, plus the engine and DATA-MODEL fixes.

### M6 Speed (5%)
- **10 =** Today code at most 150 KB raw (S-1; now 1,471 KB). At most 5 reads on open: one day-snapshot document plus a live listener (S-4 allows 20). Largest paint at most 1.0 s on 4G mid phone; repeat open from cache at most 0.4 s; cached day visible within 300 ms. At most 8 requests on open. No long task over 50 ms; DOM under 800 elements at open. Banner images lazy and at most 60 KB each (today 8 images of 1.7–5.4 MB are chosen only on request: keep it that way and resize). Widgets load on demand.
- **Gap:** planned 2.0, no gain credited. This is the biggest gap in the whole product.
- **Work:** D-01 first, before any new Today feature.

### M7 Accessibility and readability (5%)
- **10 =** WCAG 2.2 AA; 4.5:1 text on every banner (check each of the banner images, light and dark; today the Hub has 15 low-contrast texts at 1440); 44 px targets (now 145 under 44 px on first screens); 0 serious axe issues; 200% text with no clipping at 320 px; VoiceOver and TalkBack complete every core job; the Smart Stack and Now card are announced in order; reduced motion respected; Hide private details also hides from screen readers.
- **Gap:** planned 8.0; checked only in the mockup harness.
- **Work:** D-19 and the checker on the built Today.

### M8 Sharing and household (5%)
- **10 =** Me / partner switch without sign-out; partner strip shows only shared kinds, and nothing (not even a count) for Not shared; "Shared with me" lists buddy, group and coach items with their role; Pause sharing for 24 hours in 1 tap with Undo; live under 2 seconds; plain words for each share. Partner's tasks given to you appear in Needs you.
- **Gap:** planned 7.5.
- **Work:** D-06, D-17 and `sharing-model.md`.

### M9 Design quality (5%)
- **10 =** critic at least 9 of 10; Smart Stack and Now card feel alive and calm; three looks consistent; banner scenes never reduce legibility; 60 fps scroll and drag; native haptics; both owners say "this is the best home screen we have used".
- **Gap:** planned 8.0, awaiting the critic.
- **Work:** critic pass on every Today state (empty, full, offline, overload, evening).

## 3. The complete feature list for a 10

Effort: S under 1 week, M 1–3 weeks, L over 3. **N** = native app needed.

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| D-01 | Fast open: split by widget, daily snapshot written by the server, cached paint first | Engine, loader | Cached day at once, then updates | Firestore snapshot doc, service worker | L |
| D-02 | Per-person per-device layout documents; layout remembered | Settings | Remembers | own | M |
| D-03 | Now card and Smart Stack with "Why this is here" and pin | Top of Today | Changes by time of day | own | M |
| D-04 | Morning pick: suggested day, confirm once | Today card, push | Ranked by due, overdue, plan | own | M |
| D-05 | Needs you: overdue across apps | Today card | Resolve in one tap | own | M |
| D-06 | Partner strip; Me / partner switch; Shared with me | Today | Only shared kinds | own | M |
| D-07 | Evening review: done, missed, move all to tomorrow | Card at 20:00 | Prefilled | own | S |
| D-08 | Rollover: unfinished return to Needs you, never lost | Engine | Midnight | own | S |
| D-09 | Capacity warning "Too much for today. Move two?" | Card | Counts planned minutes vs open time | Schedule data | S |
| D-10 | Ask or add: one box routes "buy milk" to Grocery; rules first, AI for free text; voice | Hub box, mic | Preview, confirm | rules + Claude + speech | M |
| D-11 | Search everything (Ctrl K, tab on phone) | Hub search | Recents | on-device index | M |
| D-12 | Reliable nudges and plan with app closed; lock-screen Done and Snooze | Push | Morning 07:30, evening 20:00 | Web Push / APNs | L (N for reliable) |
| D-13 | Calendar in the day: Google, Microsoft, iCloud; email by forwarding address | Today agenda | Auto | see `calendar-ten.md` | L |
| D-14 | Health strip: steps, sleep, weight, workouts, "Updated 07:12"; Connect button | Today card, Settings | Daily from a Shortcut, later native HealthKit | Apple Shortcuts bridge, HealthKit N | M |
| D-15 | Cloud health: Garmin, Fitbit, Oura, Withings, Polar, Strava | Settings | Daily pull | provider APIs or aggregator | L |
| D-16 | Dinner card: pantry plus food budget; Cook and Swap | Today card | Auto from pantry and plan | Diet, Grocery | M |
| D-17 | Pause sharing 24 h; Hide private details; privacy-safe push text | Today, Settings | none | own | S |
| D-18 | Weekly recap written for you | Sunday card | Auto from Insights | own + Claude | S |
| D-19 | Contrast-safe banners; Larger text mode; calm mode | Settings | none | own | M |
| D-20 | Focus mode: only the current item; starts Clock | Toggle | Starts focus | own | S |
| D-21 | AI day plan with reasons | "Plan my day" | Proposal, Undo | Claude | M |
| D-22 | Surprise me: pick one task for me (roulette) | Menu | Random weighted pick | own | S |
| D-23 | Per-device layouts (phone, tablet, laptop) | Settings | Remembers | own | M |
| D-24 | Onboarding: connect apps, partner, health in 5 steps with skip | First run | Defaults by apps in use | own | M |
| D-25 | Account: delete inside app, privacy and support links, demo account, consent screens | Settings | none | own | M (see `app-store-readiness.md`) |
| D-26 | OS widgets, lock-screen widgets, Live Activity, watch, Siri | Native | none | WidgetKit, ActivityKit, App Intents | L, N |
| D-27 | Live HealthKit sync | Native | Background | HealthKit | M, N |
| D-28 | Parity: every old Hub control (weather, greeting, Ctrl K, insights, banners, voice, profile switch) | Today | none | own | M |

## 4. Best-in-world choices

| Hard part | Best choice | Licence | 3 | 1,000 | 100,000 |
|---|---|---|---|---|---|
| Fast open | A server-written daily snapshot (Cloud Functions on write) plus service worker; Firestore listener on one doc | pay as used | $0 | $3–10 | $400–1,200 |
| Nudges, app closed | Web Push through FCM; native APNs; Cloud Scheduler | free | $0 | $2–5 | $150–400 |
| Health, first step | Apple Shortcuts bridge (free; needs one-time setup; can be a day late). Prove it on a real iPhone first (CEO instruction) | free | $0 | $0 | $0 |
| Health, live | HealthKit in the native app (free; needs Apple developer account) | free | $8 | $8 | $8 |
| Health clouds | Oura, Withings, Polar, Strava, Fitbit: direct APIs (free, each needs registration; check commercial terms). Garmin Health API needs an approved business account. An aggregator (Terra, Junction, Rook, Thryve) saves the work but is paid: get quotes | free / paid | $0 | direct: $0; aggregator: quote | aggregator: quote (unverified, likely thousands per month) |
| Calendar in the day | Direct Google, Microsoft, CalDAV | free APIs | $0 | $0 | upkeep |
| Email in the day | A forwarding address (Cloudflare Email Worker) plus AI reads it. Do not read mailboxes: Gmail scopes need a paid third-party security assessment | free tier | $0 | $0–5 | $20–50 |
| Weather | Open-Meteo is used now; the free tier is non-commercial. Move to a paid plan, or WeatherKit in native | paid plan | $0 | about $30 | $30–200 (confirm) |
| AI (Ask or add, plan, recap) | Claude small model; rules first; cap per day | pay as used | <$1 | $20–50 | $2,000–5,000 |
| Search | On-device index per app, merged | MIT | $0 | $0 | $0 |
| Banners | Own or licensed images, resized to 60 KB WebP; no unlicensed photos | own | $0 | $0 | $0 |
| Native shell and widgets | Capacitor plus WidgetKit, ActivityKit, App Intents | MIT | $8 | $8 | $8 |
| Errors, speed monitoring | Sentry plus Firebase Performance | free / Team | $0 | $26 | $80–300 |

Total, rough: $10 at 3, $70–150 at 1,000, $3,500–9,000 at 100,000, without an aggregator.

## 5. Quality bar and tests

1. **Speed gate (blocks release).** S-1 150 KB, S-4 5 reads, LCP 1.0 s, repeat open 0.4 s, on a throttled 4G mid phone, median of 5 runs, signed-in account with realistic data (the old numbers came from an empty database and are a lower bound).
2. **Suggested-day golden test.** 40 sample households (busy, empty, overdue, travel). Expected five items; at least 90% match a human planner's pick; each shows a reason.
3. **Capture golden test.** 300 phrases routed to the right app and fields, at least 95%; wrong ones appear in the preview, never saved silently.
4. **Capacity test.** Planned minutes vs open time correct on 30 days of sample data, including a DST day.
5. **Leak test.** For each kind at Not shared, Can view and Edit: partner's Today shows exactly the right things, no counts, no titles.
6. **Sync torture and offline test.** 3 devices, 1,000 edits, 72 hours offline, zero loss; stale data labelled.
7. **Health test.** Shortcut run on a real iPhone for 14 days: steps, sleep, weight arrive daily, at least 90% of days; time shown is honest. Each cloud provider tested with a real account.
8. **Control parity.** Every old Hub control from `today-parity-1.md` works in the new Today.
9. **Tap test.** Playwright clocks every job on 390 px; none over 2 taps.
10. **Accessibility.** axe, contrast on each banner, touch, 200% text, VoiceOver and TalkBack.
11. **Real devices.** iPhone SE size, iPhone 15, low-end Android, laptop 1440. Screenshots with fictional data.
12. **Owner test.** Both owners use it as their home screen for 14 days. Both say yes to "Would you pay $20 for this alone?" Today is free in the product, but must pass the same test.

State plainly what was not tested.

## 6. Risks that could stop a 10

| Risk | Removal |
|---|---|
| Speed: every new card adds reads and code | Speed gate blocks release; snapshot document; widgets lazy |
| No OS widgets or Live Activity in a PWA | Native app; keep one engine so the shell reuses it; label N |
| Health Shortcut is manual and can be late | Show "Updated" time; prove on a real iPhone; native HealthKit later; never ads or sale of health data (5.1.3, 5.1.2(vi)) |
| Health provider terms (Garmin approval, Strava limits) | Apply early; start with those that allow it; aggregator if needed |
| Suggested day feels wrong | Show a reason; one tap to remove; learn from removals; always confirm |
| Smart Stack seems random | "Why this is here"; pin |
| Sharing leaks through counts or titles | Leak test; no counts for Not shared; push text hides titles by default |
| Phone shown to others reveals weight and money | Hide private details; auto-hide on lock |
| Capacity warning read as advice | "Estimate" wording; no claims |
| Email in the day invites a costly security review | Forwarding address instead of mailbox access |
| Banners reduce text contrast | Contrast check per banner; auto scrim |
| Weather licence | Paid plan or WeatherKit before launch |

## 7. Questions for the CEO

1. Do we do the fast-open work (1,471 KB to 150 KB) before any new Today feature? I say yes; it blocks release.
2. Health: Shortcut first, then native HealthKit, and cloud providers directly for the free ones? Or pay an aggregator now (quote needed, likely thousands a month) for all six at once?
3. Is the morning pick "suggest and confirm" (my advice) or "start empty and choose"?
