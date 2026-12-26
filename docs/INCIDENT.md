# If something breaks: one page for the CEO

Keep calm, stop the harm first, fix second. Every switch below is instant and can be undone. The detailed steps are in
[runbooks/](runbooks/README.md); this page is the short version. Written 2026-12-26 (release hardening). **Not rehearsed yet:** try each
switch once on staging and write the time it took next to it.

## 1. What is happening? (2 minutes)

| You see | It is probably | Go to |
|---|---|---|
| `[Wrenna ops] A check failed`, or the site does not open | an outage or a bad release | **2a** |
| `[Wrenna ops] AI spend …`, a bill alert, `usage` alert | cost running away, or abuse | **2b** |
| Many people write in about the same thing; `opsErrors` in Firestore shows one error with a high `count` | a bug in a release | **2a** |
| Someone reports a security hole, a key is public, data may have leaked | a security incident (the legal clock may run: 72 hours in the EU/UK) | **2c** |
| Data is wrong or missing for people | data damage | **2d** |
| `waitlist.cap`, a flood of sign-ups or junk | abuse of a public form | **2e** |

Write one line in a private note (never the public repo): the time in UTC, what you see, who is on it.

## 2. Stop the harm

**2a. Site broken or a bad release**
- Firebase console → **Hosting** → Release history → the release before → **Rollback** (seconds).
- The old Hub's apps on GitHub Pages: take the app's id out of `RELEASED` in `app/config.js`, or GitHub → Actions → *Release (manual)* →
  **rollback-apps** ([RELEASE.md](RELEASE.md) C).
- One server function misbehaving: `firebase functions:delete <name> --project <P>` (it comes back with the next deploy).

**2b. Money: AI, reads, the bill**
- Admin site (`/admin/`, sign in, **Flags**) → **Stop all AI**. The apps keep working with their built-in rules.
- Without the admin site: Firebase console → Firestore → `config/flags` → `killSwitch.ai` = `true` (or `degradeStep` = 2: paying users only; 3: AI off).
- Hard stop that always works: console.anthropic.com → Limits → lower the monthly spend limit.
- One account abusing: Firebase console → Authentication → the user → **Disable account**. Their sign-in stops within the hour.
- Details: [runbooks/ai-cost-spike.md](runbooks/ai-cost-spike.md).

**2c. Security**
- A key is public: make a new key at the provider, `firebase functions:secrets:set <NAME> --project <P>`, redeploy functions, then revoke
  the old key. Never paste a key in chat, an issue or the repo.
- Sign-ups must stop: admin site → Flags → **Stop new sign-ups**. Downloads of data must stop: **Stop data downloads** (only while it lasts:
  people have a legal right to their data). Clinician links: **Stop clinician links**.
- Then follow [runbooks/security-report.md](runbooks/security-report.md): who to tell, by when, what to write down.

**2d. Data damage**
- First stop whatever is writing wrongly (2a: roll back, or delete that one function).
- Never import a backup over the live database. Restore into a scratch database, then copy back only what was damaged:
  `node tools/release/restore-copy.js` (dry run first). Steps: [runbooks/data-restore.md](runbooks/data-restore.md).

**2e. Abuse of the waitlist or sign-up**
- Admin site → Waitlist: look at the newest addresses. Raise or lower `config/flags.waitlistDayCap` for the day.
- Do not send launch mail to the list until the addresses are confirmed ([RELEASE.md](RELEASE.md) K1b).

**There is no "read-only" switch yet.** If every write must stop at once, deploy the old one-line rules from
[RELEASE.md](RELEASE.md) D only as a last resort: it also stops the new app. Ask the CTO first.

## 3. Tell people (Sev 1 and 2)

A short note on the landing page or status page: what is affected, that you are on it, when the next update comes. No guesses about the
cause. Personal data exposed → [runbooks/security-report.md](runbooks/security-report.md) decides who must be told.

| Sev | Means | Answer |
|---|---|---|
| 1 | many people cannot use Wrenna, or data is lost or exposed | now, until fixed; update every 30 minutes |
| 2 | one app or one paid feature is broken for many | the same day |
| 3 | a few people, or there is a workaround | the next working day |

## 4. Afterwards (within 5 days)

A short, blameless note: what happened and when, how many people, why, what stopped it, and one to three actions with an owner each.
Put the actions on [BOARD.md](BOARD.md). Turn back on whatever you switched off, and say so in the note.

## Where things are

- Alerts come by email from the server: subject `[Wrenna ops] …` (needs `OPS_ALERT_EMAIL` and mail switched on, [RELEASE.md](RELEASE.md) I).
- Errors from people's browsers: Firestore → `opsErrors` (no personal data). Server logs: Google Cloud → Logging, `severity>=ERROR`.
- Every admin-site change is in Firestore `adminLog` (who, when, before, after).
- Google's own status: status.firebase.google.com and status.cloud.google.com.
