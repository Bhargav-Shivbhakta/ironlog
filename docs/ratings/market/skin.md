# Market check: Skin

Written 2026-12-17 against `docs/ratings/METRICS.md` (same M1-M9 weights and rules). Our Skin scores: Old 6.1, New 7.2 (New is designed, not built). I cannot install apps, so every score rests on official pages, App Store listings and reviews, and each competitor has a confidence. Totals are cut down, never rounded up. M6 and M7 are not measured for any competitor.

## Skin Bliss (total 6.4, confidence medium)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 8.0 | Routine Player with timers, ingredient compatibility checker, expiry tracker, barcode, photo timeline, shelf analysis (App Store). No widget found. |
| M2 Automation | 20% | 6.5 | AI photo comparison, checker and shelf scan reduce manual work. |
| M3 Ease of use | 15% | 7.0 | Step-by-step Player with mirror mode; easy for a new user. |
| M4 Cross-app links | 10% | 2.0 | None found; no sleep, diet or training link. |
| M5 Reliability | 10% | 6.0 | Account and sync mentioned only in notes; backup unknown. |
| M6 Speed | 5% | 6.5 | Not measured. |
| M7 Accessibility | 5% | 6.0 | Not measured. |
| M8 Household | 5% | 5.0 | Boards and friend invites; not private pair view. |
| M9 Design | 5% | 7.5 | Strong store rating (4.7 from 940). |
| **Total** | 100% | **6.4** | Old 6.1, New 7.2 |

**Better than Home Hub because:**
- Ingredient clash checker, expiry tracking, barcode and photo timeline; we have none of the four.
- AI photo comparison against your first scan; we store no photos.
- Routine Player with timers and tips is more guided than ours.

**Worse than Home Hub because:**
- No link to sleep, water, diet, workouts, Schedule or Grocery.
- Add-ons cost extra, up to $44.99 for bundles.
- No Hub widget with tick-all, partner plans or stock use-up by step.

**Verdict:** Beats our Old and New Skin on features, but sits alone and sells add-ons.

**Price:** Free with limited trial; Pro $6.99/mo or $34.99/yr plus paid add-ons (App Store, Dec 2026)

## FeelinMySkin (total 5.9, confidence medium)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 7.5 | Routines, photo diary with comparison, INCI checker, 150,000+ products, expiry reminders, wishlist, forum, home widget (App Store). Triggers not mentioned. |
| M2 Automation | 20% | 5.5 | Checkbox steps and product database lookup; most logging is manual. |
| M3 Ease of use | 15% | 7.0 | Widget ticks steps and switches days; routines are simple. |
| M4 Cross-app links | 10% | 2.0 | None found. |
| M5 Reliability | 10% | 5.5 | Release notes mention improved sync; no backup detail; 292 ratings. |
| M6 Speed | 5% | 6.5 | Not measured. |
| M7 Accessibility | 5% | 6.0 | Not measured. |
| M8 Household | 5% | 4.0 | Community posts; no household features. |
| M9 Design | 5% | 6.5 | Decent look; not standout. |
| **Total** | 100% | **5.9** | Old 6.1, New 7.2 |

**Better than Home Hub because:**
- Photo comparison diary, expiry reminders and a 150K product database; we have none.
- INCI ingredient checker; we have no clash check.
- Home widget with day switching; ours has a Hub widget but fewer jobs there.

**Worse than Home Hub because:**
- No usage-based stock, no Schedule, Grocery, Pledge or Training links.
- Triggers not found; our insights use sleep, water and workouts.
- Public forum, no private two-person plans like ours.

**Verdict:** More skincare features than we have, but a standalone product with no automation behind it.

**Price:** Free with PRO: monthly $8.99 or $4.99, annual $29.99 or $18.99 (App Store lists both; current price unclear)

## TroveSkin (total 5.2, confidence low)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 6.5 | Product and routine recommendations, stash tracking, expiry reminders, photo comparison, community, trigger finder (App Store text). |
| M2 Automation | 20% | 5.0 | Trigger finder correlates stress, sleep and diet, but those are logged by hand. |
| M3 Ease of use | 15% | 6.0 | Not tested; limited review evidence. |
| M4 Cross-app links | 10% | 2.0 | None found; no Health or other-app link listed. |
| M5 Reliability | 10% | 4.5 | A reviewer says old photo logs became paid-only after the 2.0 update. |
| M6 Speed | 5% | 6.5 | Not measured. |
| M7 Accessibility | 5% | 5.5 | Not measured. |
| M8 Household | 5% | 3.5 | Community only; no household. |
| M9 Design | 5% | 6.5 | Not measured; assumed average. |
| **Total** | 100% | **5.2** | Old 6.1, New 7.2 |

**Better than Home Hub because:**
- Photo comparison, expiry reminders and recommendations; we have none.
- A trigger finder aimed at sleep, stress and diet; ours is a partial insight card.
- Product recommendations and community.

**Worse than Home Hub because:**
- A reviewer says past photos were locked behind payment; ours stay free.
- No Schedule, Grocery, stock use-up or partner plans.
- Pricier: $64.99 a year; I found no widgets or Health link.

**Verdict:** Features a little ahead of our Old app on paper, but the weakest evidence and weakest value of the three.

**Price:** Free with in-app: $8.99/mo or $64.99/yr (App Store listing)

## What I could not verify

I could not install any app. All three are rated from App Store text only; no review sites or help docs were opened. TroveSkin's evidence is thinnest. Vela (weather and UV adaptation, vendor-written source) was not rated. About 15 skin apps exist; I scored the three with the most evidence, so a stronger one may exist.

```json
{
 "app": "skin",
 "competitors": [
  {
   "name": "Skin Bliss",
   "price": "Free with limited trial; Pro $6.99/mo or $34.99/yr plus paid add-ons (App Store, Dec 2026)",
   "confidence": "medium",
   "m": [
    8.0,
    6.5,
    7.0,
    2.0,
    6.0,
    6.5,
    6.0,
    5.0,
    7.5
   ],
   "total": 6.4,
   "better": [
    "Ingredient clash checker, expiry tracking, barcode and photo timeline; we have none of the four.",
    "AI photo comparison against your first scan; we store no photos.",
    "Routine Player with timers and tips is more guided than ours."
   ],
   "worse": [
    "No link to sleep, water, diet, workouts, Schedule or Grocery.",
    "Add-ons cost extra, up to $44.99 for bundles.",
    "No Hub widget with tick-all, partner plans or stock use-up by step."
   ],
   "verdict": "Beats our Old and New Skin on features, but sits alone and sells add-ons."
  },
  {
   "name": "FeelinMySkin",
   "price": "Free with PRO: monthly $8.99 or $4.99, annual $29.99 or $18.99 (App Store lists both; current price unclear)",
   "confidence": "medium",
   "m": [
    7.5,
    5.5,
    7.0,
    2.0,
    5.5,
    6.5,
    6.0,
    4.0,
    6.5
   ],
   "total": 5.9,
   "better": [
    "Photo comparison diary, expiry reminders and a 150K product database; we have none.",
    "INCI ingredient checker; we have no clash check.",
    "Home widget with day switching; ours has a Hub widget but fewer jobs there."
   ],
   "worse": [
    "No usage-based stock, no Schedule, Grocery, Pledge or Training links.",
    "Triggers not found; our insights use sleep, water and workouts.",
    "Public forum, no private two-person plans like ours."
   ],
   "verdict": "More skincare features than we have, but a standalone product with no automation behind it."
  },
  {
   "name": "TroveSkin",
   "price": "Free with in-app: $8.99/mo or $64.99/yr (App Store listing)",
   "confidence": "low",
   "m": [
    6.5,
    5.0,
    6.0,
    2.0,
    4.5,
    6.5,
    5.5,
    3.5,
    6.5
   ],
   "total": 5.2,
   "better": [
    "Photo comparison, expiry reminders and recommendations; we have none.",
    "A trigger finder aimed at sleep, stress and diet; ours is a partial insight card.",
    "Product recommendations and community."
   ],
   "worse": [
    "A reviewer says past photos were locked behind payment; ours stay free.",
    "No Schedule, Grocery, stock use-up or partner plans.",
    "Pricier: $64.99 a year; I found no widgets or Health link."
   ],
   "verdict": "Features a little ahead of our Old app on paper, but the weakest evidence and weakest value of the three."
  }
 ]
}
```
