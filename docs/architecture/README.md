# New architecture (T-008)

The plan for the rebuilt Home Hub: a public, paid, worldwide web app (installable, no App Store), designed to scale
to 10 million users. It also covers the architecture parts of T-503 (AI), T-504 (scale) and T-505 (hosting and
release). The app as it is **today** is described in [../ARCHITECTURE.md](../ARCHITECTURE.md).

> **Status:** draft by the Architecture lead, 2026-12-13. Awaiting independent verification (P-5) and the owner's
> approval (PLAN 3.2). Nothing here is built. No app code was written.

## The plan in ten lines

1. **One app, many doors.** Ten phone icons and the laptop Hub are entry pages into one codebase. Each door loads a
   small shell and its landing screen; everything else loads when opened.
2. **38 engines in 5 layers** carry all shared logic. Screens and widgets sit on top and never talk to each other.
3. **Engines talk through one event bus** with a written contract, and plug into each other through small
   provider files, so there are no cycles and nothing loads before it is needed.
4. **Local first.** Every screen draws from the device's copy, then reads only what changed. A warm app open costs
   a handful of reads.
5. **Firestore is called in exactly one folder** (`data/store/`). The verified data model (revision 7) is unchanged.
6. **The server is small:** household, entitlements, the AI door, reminders, export, deletion, purges. No server
   code runs on everyday writes.
7. **One AI door** with fixed tasks, plan check, caps, a privacy filter and health limits in code. Rules first;
   AI proposes and the person accepts.
8. **Payments through a merchant of record;** a webhook writes the entitlement; the client is never trusted.
9. **Three environments,** a deploy pipeline with the owner's approval for production, hashed files, flags,
   one-step roll-back, monitoring and cost alerts.
10. **A free user costs about one cent a month;** one Plus user pays for several hundred. Nothing in the design
    has a shared hot spot.

## Pages

| # | Page | Answers |
|--:|---|---|
| 1 | [Principles and constraints](01-principles.md) | Which rules bind the design? What changes in the rules? Is Firebase still right? |
| 2 | [Layers and engines](02-layers-engines.md) | What are the 38 engines? Who may import whom? What are provider slots? |
| 3 | [Engines: Foundation and Time & planning](03-engines-foundation.md) | Job, API, events, data and users of engines 1–20 |
| 4 | [Engines: Domains, Intelligence, Presentation](04-engines-domains.md) | The same for engines 21–38; which door uses which engine |
| 5 | [Event bus and contract](05-event-bus.md) | Event names, payloads, ordering, the no-cycle guards |
| 6 | [Structure: folders, doors, router, widgets, sizes](06-structure.md) | Where does a file go? How does loading on demand work? What is a door? |
| 7 | [Data access layer](07-data-access.md) | How do reads, writes, caching, batches and the offline queue work? Budgets per screen |
| 8 | [Server side](08-server.md) | Which Cloud Functions exist? App Check, rate limits, secrets, reminders queue |
| 9 | [Scale to 10 million](09-scale.md) | Limits, hot spots, cost per user with formulas, what changes at 100 k / 1 M / 10 M, EU data, load tests |
| 10 | [AI architecture](10-ai.md) | The one AI door, caps, caching, privacy, health safety, fallback |
| 11 | [Billing, localisation, accessibility](11-billing-locale-a11y.md) | Entitlements, plan limits, the Locale engine, WCAG targets |
| 12 | [Environments and release](12-release.md) | Projects, hosting, the release step, pipeline, versions, flags, roll-back, monitoring |
| 13 | [Testing](13-testing.md) | Unit, rules, functions, harness, checks in CI, new checks, load |
| 14 | [App mapping and build order](14-app-mapping.md) | Where each current app's features land; the order of the build |
| 15 | [Open decisions](15-open-decisions.md) | What the owner must decide, with recommendations |
| 16 | [Sources](16-sources.md) | Every limit and price, its official source, and what was not checked |
| 17 | [Automations](17-automations.md), [catalogue](17-automations-2.md) | How the app does the work and the person confirms: safety, undo, the 46 automations, new homes of INT/HUB rows, bring your own AI |

## How to read it

| You are | Read |
|---|---|
| The owner | This page, then [15](15-open-decisions.md); [2](02-layers-engines.md) for the engines; [9](09-scale.md) section 9.4 for money |
| A verifier | Everything; start with [16](16-sources.md) and the "Not verified" section at the end of each page |
| Core engineer | 1, 2, 5, 6, 7, 13 |
| Data lead | 7 (requests DR-1 to DR-8), 9.6 |
| Security lead | 1.4, 6.4 (sign-in per icon), 7.6, 8, 10 |
| Legal lead | 9.6, 10.6, 11 |
| Design lead | 6.6, 6.7, 11.5 |
| App builder | 2.4–2.6, the engine blocks your app uses (3, 4), 6.2, 14 |

## Words used

| Word | Meaning |
|---|---|
| Door | A home-screen entry page with its own manifest, icon, colour and scope |
| Engine | A named piece of shared logic with one job, one `api.js`, declared events and owned data kinds |
| Feature | The screens, landing and widget of one app (`features/<app>/`) |
| Kind | One type of record in the data model (`diary`, `tasks`, …) |
| Provider | A small file by which one engine fills a slot offered by a lower engine |
| Slot | A plug-in point an engine offers (agenda sources, tick providers, search sources …) |
| Warm / cold open | Opening with / without a local copy of the data on the device |
| MAU / DAU | People active in a month / on a day |

## What this plan does not do

- It does not change the data model, the security rules or the sharing design (it lists requests to their owners).
- It does not design any screen (mockups come first, P-2).
- It does not fix prices, caps or legal texts; it shows where they plug in.
- It has not been tested: every budget is a target and every "Not verified" note is real.
