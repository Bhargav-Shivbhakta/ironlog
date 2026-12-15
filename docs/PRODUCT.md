# Product plan (T-501, draft)

> Status: draft. **The plans table below is superseded (2026-12-13): pricing is per app.** Everyone gets **Today free**; each other app is bought separately, **with its AI included**; an **all-apps bundle** costs less; when one app links to another the user doesn't own, a **basic version** still works. Proposed prices: about $1.99–2.99 per app per month, all apps about $7.99. Trials and household pricing to settle in T-501.

## What it is

**The goal: make people's lives simple**, so naturally that Home Hub feels like part of the phone. The user experience is the end goal (RULES.md, "The goal above every rule").

Home Hub: one app for a person's (or a couple's) day: training, diet, schedule, to-do, grocery, budget,
skin, chores and pledges, with AI help to plan and repeat. Sold worldwide as a **web app** (installable to the
home screen, works offline). **No App Store** (owner decision).

## Plans

| Plan | Price (proposal) | What's in it |
|---|---|---|
| **Free** | $0 | Every app and feature, **no AI**. Rules-based helpers still work (repeats, reminders, grocery from low stock, macros from the food database). |
| **Plus** | $4.99 / month or $39.99 / year | Everything in Free, plus AI: plan my week, repeating schedules from plain words, rescheduling, meal plans, label reading, training suggestions. Fair-use cap per day. |
| **Household** | $7.99 / month or $64.99 / year | Plus for two people in one household. |

Free trial of Plus: 14 days, no card needed (proposal).

## Cost per user (from current Google and Anthropic prices; see DECISIONS 2026-12-13)

| | Free user | Plus user (typical) | Plus user (heavy, at cap) |
|---|---|---|---|
| Hosting, database, sign-in | ~$0.01 | ~$0.01 | ~$0.02 |
| AI (Claude Haiku) | $0 | ~$0.06 | ~$0.25 |
| Payment fees (merchant of record, ~5% + 50¢) | — | ~$0.75 | ~$0.75 |

Free users cost money with no revenue, so the free plan needs light limits that keep it cheap (proposal:
history kept 12 months, photo storage capped, fewer live-sync listeners). To decide in T-504.

## Worldwide: what it adds

- **Sales tax and VAT everywhere:** sell through a *merchant of record* (for example Paddle or Lemon Squeezy),
  which collects and pays tax in every country. Choice in T-506.
- **Privacy law:** EU and UK GDPR (health data is a special category: explicit consent), US state laws,
  others. Privacy policy, terms, consent screens, data export and deletion (T-507).
- **Data location:** decide whether EU users' data must live in an EU region (T-504, T-507).
- **Localisation from day 1:** a **Locale engine** (language, units kg/lb and cm/in, currency, date and time
  formats, first day of the week, time zones). English first; text kept in translation files.
- **Age:** 16+ (EU default) or 18+ for diet and training features (T-507).

## Day-1 experience (T-502, mockup first)

1. Sign up (email, Apple, Google) and pick Free or the Plus trial.
2. "What do you want help with?": only the chosen apps appear.
3. About you (each skippable, private): wake and sleep times, work hours, goals, diet style, training experience, units, language.
4. Starter plan: rules build it on Free; AI builds and explains it on Plus. Preview, edit, accept.
5. Invite a partner (optional, household sharing).
6. Add to home screen and turn on reminders (guided).

## AI features (Plus) and safety (T-503)

- Schedule: plan my week; plain words to repeating events; move missed items.
- Diet: meal plans from goals, pantry and budget; grocery list from the plan; read a food label from a photo; swaps.
- Training: programme suggestion, progression, swaps for skipped days.
- Safety: one AI door with per-user caps; no medical advice; health estimates labelled as estimates;
  eating-disorder safeguards (minimum calories, no extreme targets, gentle wording); privacy filter before
  anything leaves the device.
