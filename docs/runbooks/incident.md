# Incident (the common steps)

**How you know:** an `[Wrenna ops]` email, many error reports for one fingerprint (Firestore `opsErrors`, sorted by `count`), users writing to
support, or something you see yourself.

## First 15 minutes
1. **Say it out loud.** Write one line in the incident note (a private doc, never the public repo): time (UTC), what you see, who is on it.
   One person leads (decides) and one person fixes; with two people the CEO leads.
2. **Pick the severity**:
   | Sev | Meaning | Examples | Answer within |
   |---|---|---|---|
   | 1 | Many people cannot use the app, or data is lost or exposed | site down, a bad release, a leak | now, until fixed |
   | 2 | One app or one paid feature is broken for many | AI off, sign-in slow, sync failing | same day |
   | 3 | A few people, or a workaround exists | one screen broken | next working day |
3. **Stop the harm first, fix second.** The quick levers, all instant and all undoable:
   - A bad release: Firebase console → Hosting → Release history → previous → *Rollback* ([outage.md](outage.md)).
   - A broken released app for the owners: take its id out of `RELEASED` in `app/config.js` ([RELEASE.md](../RELEASE.md) C).
   - A runaway cost: Firestore `config/flags` → `killSwitch.ai = true`, or `degradeStep` 2–3 ([ai-cost-spike.md](ai-cost-spike.md)).
   - One misbehaving function: `firebase functions:delete <name> --project <P>` (it comes back with the next deploy).
   - Possible data exposure: go straight to [security-report.md](security-report.md); the legal clock may have started.
4. **Tell users** (Sev 1–2): a short note on the status page or the landing page, and in the help centre if it lasts: what is affected, that
   you are on it, when the next update comes. No guesses about the cause.

## While it lasts
- Update the note every 30 minutes (Sev 1) or at each change: what you tried, what you saw.
- Change one thing at a time; write down each change so it can be undone.
- Do not delete data, logs or backups while investigating.

## Afterwards (within 5 days)
A short, blameless review in the incident note: timeline, impact (how many people, how long), cause, what stopped it, and 1–3 actions with an
owner each (a test, an alert, a runbook fix). Put the actions on docs/BOARD.md. Copy the times into the runbook that was used.
