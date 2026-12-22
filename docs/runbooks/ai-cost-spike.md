# AI cost spike, Firestore spike, bill spike

**How you know:** `[Wrenna ops] AI spend` (from `spendWatch`, every 10 minutes), `[Wrenna ops] Firestore reads/writes are unusually high`
(from `usageWatch`, hourly, or the Cloud Monitoring policy), a Google Cloud budget email (50/90/100 %), or the Anthropic console.

## What already happened by itself
On our AI key (`functions/ops/spend.js`, budgets in `config/flags.aiBudget`, else `functions/config/plans.js` `AI_GLOBAL`):
- above **1.5×** the expected day → you get the email (`degradeStep` 1);
- **2×** → only paying people get AI, at half their caps (`degradeStep` 2);
- **3×**, or the **day** or **month** budget reached → AI off for everyone on our key (`degradeStep` 3 / `killSwitch.ai`); the app uses its
  rules versions. People with their own key are not affected.
It undoes only what it did itself, when the next day (or month) starts and spend is under the lines. Each person also has their own day and
month caps (`AI_CAPS`), so one account cannot spend more than `costUsdDay`.

## First 15 minutes
1. **Is it real use or abuse?** Logging → `jsonPayload.fn="ai"` grouped by `uid` and `task` (the logs carry ids and token counts, never text).
   One uid with many calls = abuse or a bug in a client loop; many uids = real growth or a viral moment.
2. **Abuse:** block the account (Authentication → disable user) and, if it signed up for a trial, check for a farm of new accounts
   (Authentication → recent sign-ups). Raise nothing else.
3. **A bug** (a client retrying in a loop, a bad prompt making long answers): turn the one task off: `config/flags.killSwitch["ai.<task>"] = true`;
   fix and release; then remove the switch.
4. **Real growth:** decide the budget. Raise `config/flags.aiBudget` (`dayUsd`, `monthUsd`, `expectedDayUsd`) — the switch clears within
   10 minutes — and raise the Anthropic workspace limit to match. Check the price per call is still right (`functions/config/plans.js` MODELS).
5. To keep AI off by hand whatever the numbers: set `config/flags.killSwitch.ai = true` yourself (the automation never clears a switch you set).

## Firestore
1. The email gives the hour's reads or writes and the usual hour. Console → Firestore → Usage, and Key Visualizer, show which collections.
2. Usual causes: a client listener in a loop (a release: roll back, [outage.md](outage.md)), a scheduled function scanning too much
   (`purgeOld`, `entitlementSweep`, `helperTickSweep`), a public link page being hammered (`public` rate group), or one account writing
   without end (the old-Hub rule `legacyTop` has no size check: LAUNCH-READINESS SC-2).
3. Levers: delete or pause the function; lower its `maxInstances`; for one account, disable it; for many, `degradeStep` 4 is meant as
   read-only (not built yet: say so if you need it).
4. Change the alert lines after a normal busy week: `config/flags.firestoreAlert` (`factor`, `floorReads`, `floorWrites`) and the two
   Cloud Monitoring policies.

## The bill
Billing → Reports, group by service and SKU, last 7 days. A Google Cloud budget never stops spending by itself; the hard stops are the AI
kill switch, `maxInstances` per function group and the Anthropic workspace limit. Write the numbers into the incident note.
