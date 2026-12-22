# Security report, key leak, possible data breach

**How you know:** an email to the security address (help centre → Contact), a GitHub secret-scanning or push-protection alert, a CodeQL
alert, an unusual sign-in or admin action, or a user who sees someone else's data.

## First 15 minutes
1. **Thank the reporter** within one working day; say you are looking at it and will reply with what you find. Do not argue about severity.
   Never take legal action against good-faith research (help centre wording).
2. **Can someone see or change other people's data right now?** If yes: Sev 1 ([incident.md](incident.md)). Stop it first: Firestore
   rules rollback ([RELEASE.md](../RELEASE.md) D), delete the function, take the feature's door out of `RELEASED`, or `killSwitch`.
3. **Start the clock note**: when you learned of it (UTC). If personal data may have been exposed, the law may require notices
   (GDPR: the authority within **72 hours** of becoming aware; many US states: affected people without delay, often within 30–60 days;
   HIPAA-like health rules and the FTC Health Breach Notification Rule may apply to health data: **60 days**). Call the lawyer now;
   the notice text is the lawyer's (LAUNCH-READINESS SU-4).

## A key or secret leaked
1. **Rotate first, investigate second.** For a Secret Manager secret: create the new key at the provider, `firebase functions:secrets:set <NAME>`,
   redeploy the functions that use it (`functions/runtime/groups.js` lists which group reads which secret), then revoke the old key at the
   provider. For the encryption keys (`ENC_KEY_1/2`, `functions/lib/crypto.js`): put a new key in the other slot and switch `ENC_CURRENT_KID` to it; new writes use it and old records still decrypt. Remove the old key only after every record has been rewritten (there is no bulk re-encrypt script yet: ask engineering).
2. A key in the public repo: rotating is the fix (history is public forever; a history rewrite does not un-leak it). Then GitHub → Security →
   Secret scanning → close the alert as revoked.
3. The Firebase web `apiKey` in `assets/firebase-config.js` is public by design (it identifies the project; rules and App Check protect data).

## Investigate
- Logs: Logging, filter by `fn` and time; the logs carry uids and outcome codes, never content. Firestore rules denials: Cloud Monitoring →
  Firestore → security rules evaluations.
- Who was affected: list uids and which collections. Keep the list in the private incident note, never in the repo.
- Reproduce on **staging**, never with real accounts.

## Fix and tell
1. Fix with a test that fails before the fix (rules test in `test/rules/`, function test in `functions/test/`). Ship through the normal
   pipeline, faster.
2. Tell the reporter it is fixed; credit them if they want it.
3. Notices, if the lawyer says so: authority, affected people (plain words: what happened, what data, what we did, what they can do),
   and payment/store partners if their terms require it.
4. Review ([incident.md](incident.md)); add a check so it cannot come back unseen.
