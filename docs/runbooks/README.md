# Runbooks

What to do, step by step, when something goes wrong in production. Each one starts with **how you know** and **the first 15 minutes**.
Written 2026-12-22 (launch builder B) against the code as built; none has been rehearsed on the real project yet: rehearse each on staging
before launch and write the real times in.

| Runbook | When |
|---|---|
| [incident.md](incident.md) | Anything that hurts users: the common steps every other runbook uses (roles, severity, status, notes, the review after) |
| [outage.md](outage.md) | The site or the server does not answer, or a release broke it |
| [data-restore.md](data-restore.md) | Data was lost or damaged; the restore drill; backups failing |
| [ai-cost-spike.md](ai-cost-spike.md) | AI spend, Firestore reads/writes or the bill jump |
| [security-report.md](security-report.md) | Someone reports a vulnerability, a key leaks, or personal data may have been exposed |

Alerts reach the CEO by email from the server (`functions/ops/alert.js`, address `OPS_ALERT_EMAIL`): subject `[Wrenna ops] …`. Setup:
[RELEASE.md](../RELEASE.md) sections G–K. Logs: Google Cloud console → Logging → Logs Explorer, query `severity>=ERROR`.
