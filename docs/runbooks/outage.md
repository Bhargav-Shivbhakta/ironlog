# Outage: the site or the server does not answer

**How you know:** `[Wrenna ops] A check failed` (the 15-minute `uptimeCheck`, `functions/ops/uptime.js`: each key callable, the error
endpoint, the site's `/app/` page and one Firestore read; it mails after two failed runs in a row and again when it is back), users,
or the deploy workflow's last step "Check the live site" failing.

## First 15 minutes
1. Open the email: which checks are down and the last HTTP status.
   - **site** down, functions fine → Hosting or DNS. **All callables** down → Cloud Functions or the region. **firestore** down → Firestore.
   - Status 0 / `timeout` = no answer; **404** = the function is not deployed; **5xx** = it runs and fails.
2. Check Google's status first: https://status.firebase.google.com and https://status.cloud.google.com. If Google is down: tell users
   (see [incident.md](incident.md)) and wait; nothing to fix on our side. The app keeps working offline on phones that opened it before.
3. **Was there a release in the last hours?** Actions → *Deploy (manual)* history, `git log -5`.
   - Yes → **roll back first**: Firebase console → Hosting → Release history → the release before → *Rollback*. For functions: redeploy
     the previous commit (`git checkout <good-sha> -- functions && firebase deploy --only functions --project <P>`, then restore your tree),
     or delete the one failing function.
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
