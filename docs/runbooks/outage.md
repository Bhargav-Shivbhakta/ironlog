# Outage: the site or the server does not answer

**How you know:** `[Wrenna ops] A check failed` (the 15-minute `uptimeCheck`, `functions/ops/uptime.js`: each key callable, the error
endpoint, the site's `/app/` page and one Firestore read; it mails after two failed runs in a row and again when it is back), users,
or a GitHub issue **"Smoke test failed after deploy to …"** / **"… after a release run"**: the deploy and release workflows run
`door-probe.js --live` and `live-probe.js` against `LIVE_URL` after every applied run and open that issue when a check fails (the issue lists
the failed checks and links the run).

## First 15 minutes
1. Open the email: which checks are down and the last HTTP status.
   - **site** down, functions fine → Hosting or DNS. **All callables** down → Cloud Functions or the region. **firestore** down → Firestore.
   - Status 0 / `timeout` = no answer; **404** = the function is not deployed; **5xx** = it runs and fails.
2. Check Google's status first: https://status.firebase.google.com and https://status.cloud.google.com. If Google is down: tell users
   (see [incident.md](incident.md)) and wait; nothing to fix on our side. The app keeps working offline on phones that opened it before.
3. **Was there a release in the last hours?** Actions → *Deploy (manual)* history, `git log -5`.
   - Yes → **roll back first**, whichever is quicker:
     - Hosting, from the browser: Firebase console → Hosting → Release history → the release before → *Rollback* (seconds; no build).
     - Hosting, from GitHub: Actions → *Deploy (manual)* → Run workflow with **ref** = the last good commit (or tag), same target. It builds
       and tests that commit, deploys it and runs the smoke test again.
     - The new apps on the old Hub (GitHub Pages): Actions → *Release (manual)* → action **rollback-apps** (or **rollback-routing**), mode
       apply ([RELEASE-BROWSER.md](../RELEASE-BROWSER.md), [RELEASE.md](../RELEASE.md) C). Its live checks run after it.
     - Functions: redeploy the previous commit (`git checkout <good-sha> -- functions && firebase deploy --only functions --project <P>`, then
       restore your tree), or delete the one failing function.
   - After a rollback, close the smoke-test issue with the run that passed.
4. Still down: Logging → `severity>=ERROR` around the start time; Cloud Functions → the function → Logs and Metrics (instances at
   `maxInstances`? memory? cold starts?). Firestore → Usage (quota hit?). Billing (a hard budget action or an unpaid account stops everything).

## Common causes
| Sign | Likely cause | Do |
|---|---|---|
| Every callable 401→ suddenly 404 | functions deleted or a deploy half-failed | `firebase deploy --only functions --project <P>` |
| Callables 503, logs say `maxInstances` | a traffic spike or a loop | raise `OPTIONS` in `functions/runtime/groups.js` for that group, or find the loop; see [ai-cost-spike.md](ai-cost-spike.md) |
| site 404 on `/app/` | wrong `public` folder deployed, or an empty `dist` | redeploy with the workflow; Hosting rollback |
| site OK, app says "Could not start" | a bad build or `app/config.js` | Hosting rollback; error reports in `opsErrors` show the message |
| all fine but users cannot sign in | Auth or App Check | console → Authentication → usage; App Check → metrics (a wrong site key refuses every callable) |

## Afterwards
Write the review ([incident.md](incident.md)), and if the alert came late or not at all, fix the check in `functions/ops/uptime.js`.
