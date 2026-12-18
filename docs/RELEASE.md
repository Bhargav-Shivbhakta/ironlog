# Releasing a new app (runbook)

CEO decision 2026-12-18: each new app goes live for the two owners as soon as it passes its fresh verifier. The **old Home Hub stays
the fallback** (index.html, apps/*.html, gym/, its data under `users/{uid}/apps/…`, `profiles/…`, `*-profiles/…`, `todo-shared`,
`budget-shared`) until all 13 apps are in. Firestore: nam5. Functions: us-central1.

Three promises every step keeps:

1. **The old app is never touched.** The migration only *reads* the old documents and *copies* into the new paths. The new rules keep
   every old read and write working (test/rules/legacy.test.js).
2. **Nothing unreleased touches real data.** A door runs on Firebase only if its id is in `RELEASED` in `app/config.js`; every other
   door is the dev demo (memory store, made-up people).
3. **Roll back = take the id out of the list.** The old app and its data are as they were; nothing is deleted.

Placeholders below: `<UID_OLD>` = the account that holds the old data (it keeps its uid), `<UID_PARTNER>` = the partner's own new
account, `<old-name>` / `<partner-name>` = the old app's profile names in lower case. Find uids in the Firebase console → Authentication →
Users → "User UID". Never write uids, emails or names into the repo.

---

## A. Once, before the first release

### A0. Your Mac

```
node --version                      # 22.x
npm i -g firebase-tools             # then: firebase --version
firebase login
gcloud auth login                   # Google Cloud SDK: https://cloud.google.com/sdk/docs/install
gcloud auth application-default login            # lets owner-setup.js use YOUR account (no key file)
gcloud auth application-default set-quota-project iron-log-bfc55
cd ~/ironlog && git pull
(cd functions && npm ci)            # admin SDK for owner-setup.js, and the functions deploy
npm ci --prefix tools/release       # web SDK for migrate-app.js
```

The project must be on the **Blaze** plan (Cloud Functions and Secret Manager need it). The first functions deploy asks to switch on
the Cloud Functions, Cloud Build, Artifact Registry, Eventarc, Cloud Tasks, Cloud Scheduler and Secret Manager APIs: answer yes.

### A1. Backup (DATA-MODEL 4.1 step 1)

```
gcloud firestore export gs://<your-private-bucket>/pre-release-$(date +%F) --project iron-log-bfc55
gcloud firestore databases update --database='(default)' --enable-pitr --project iron-log-bfc55     # point-in-time recovery, 7 days
```

### A2. The partner's own account

Firebase console → Authentication → Users → **Add user** (the partner's email and a password they choose). Sign-up stays off.
Both accounts need a **verified email** for the server functions (`auth.emailUnverified` otherwise); A4 can mark them.

### A3. Secrets and deploy

```
gcloud secrets list --project iron-log-bfc55 --format='value(name)' | node tools/release/secrets-check.js
#   for each missing name it prints:  firebase functions:secrets:set <NAME> --project iron-log-bfc55   (type `off` for a service with no key yet)
firebase deploy --only firestore:rules,firestore:indexes,storage,functions --project iron-log-bfc55
```

- If the CLI asks to **delete indexes** that are not in `firestore.indexes.json`: answer **No**.
- Do **not** turn on App Check *enforcement* for Firestore or Authentication in the console while the old Hub is in use (it has no
  App Check). Callable functions enforce App Check themselves: to use them from the new app, register the web app in App Check
  (reCAPTCHA Enterprise) and put the **site key** (public) in `APP_CHECK_SITE_KEY` in `app/config.js`. Until then Firestore works and
  callables (AI, food search, sharing switches, push) answer `appcheck.required`.
- **Right after the deploy, check the old Hub** on your phone: open it, tick a block or a task, reload: the tick is still there.
  If not: roll back the rules (section D) and tell the CTO.

### A4. Owner setup (once; safe to repeat)

```
node tools/release/owner-setup.js --owner <UID_OLD> --partner <UID_PARTNER> --person <Name-without-login>     # dry run: prints the steps
node tools/release/owner-setup.js --owner <UID_OLD> --partner <UID_PARTNER> --person <Name-without-login> --apply   # type APPLY
```

Add `--mark-verified` if it says an email is not verified (your own two accounts only). It creates, only where missing: each owner's
`users/{uid}` doc, one household with both owners, the share docs, the partner **edit** switch for every app (today's two-owner
household keeps what it has, DECISIONS 2026-12-18), the owner grant (every app; plan claims and the household plan) and the household
people without a login (Chores). It ends with `OWNER SETUP COMPLETE`. Then both owners sign out and in again in the new app.

---

## B. Each release (app N)

1. **Gate:** the app's fresh verifier passed and is logged in `docs/SIGNOFF.md`. `git pull`.
2. **Dry run** (reads only, writes nothing; asks the old account's email and password):
   ```
   node tools/release/migrate-app.js <app> --people <old-name>=<UID_OLD>,<partner-name>=<UID_PARTNER>
   ```
   Read the table (records to copy per kind and person, *already copied*, *in the way*) and the **gaps** list (what this script does
   not copy yet; those items stay in the old app only).
3. **Copy** (asks both owners to sign in, then `COPY`; ends with the verify table):
   ```
   node tools/release/migrate-app.js <app> --people <old-name>=<UID_OLD>,<partner-name>=<UID_PARTNER> --run --accept-gaps
   ```
   It must end with **VERIFY PASS**. If it stops halfway (network, a refused batch), run the same command again: copied records are
   skipped. To check again later: the same command with `--verify` instead of `--run --accept-gaps`.
4. **List it:** in `app/config.js` add the door id to `RELEASED` (e.g. `var RELEASED = ['schedule'];`), bump `?v=` of `app/config.js`
   in `index.html` and `CACHE_NAME` in `/sw.js`, commit and push (or ask Claude to). Pages updates in about a minute.
5. **Check on both phones:** the old Hub's Today page shows **"Try the new <App>"**; it opens the new app, which has **its own
   sign-in** (each owner with their own account; the old Hub keeps the shared old login, both stay signed in side by side); your data
   is there; the old app still opens and saves as before.

| `<app>` | Door id for `RELEASED` | Status |
|---|---|---|
| `schedule` | `schedule` | ready, gaps: categories, alternating Saturday, ticks past the day |
| `todo` | `todo` | ready, gaps: lists, templates, sticky notes |
| `chores` | `chores` | ready, gap: chores linked from Schedule |
| `diet` | `diet` | ready, gaps: pantry/progress (archive by design), AI key (re-enter) |
| `training` | `training` | ready, gap: training plan and settings (meta) |
| `today` | `today` (also Calendar, Clock) | water only; layouts, settings, occasions, alarms not converted |
| grocery, budget, skin, pledge | same name | **not ready**: no converter; the script refuses them |

Anything typed into a released app is in the **new** paths only; the old app does not see it (and the other way round, until the
next copy). Released apps share household data with each other (e.g. events), so release order matters little; Schedule's events
also feed Calendar.

---

## C. Roll back app N

1. Remove its id from `RELEASED` in `app/config.js`, bump `?v=` in `index.html` and `CACHE_NAME` in `/sw.js`, push.
2. At the next online open the door is the demo again and the "Try the new" entry is gone. `app/config.js` is always fetched fresh
   (network first in both service workers), so no app update is needed.
3. Nothing else: the old app and its data were never changed. The copied records stay in the new paths, unused; a later copy skips
   them. **Records typed into the new app while it was released stay in the new paths**; tell the CTO if they must be carried back.

## D. Roll back the rules (only if the old Hub fails after A3)

```
firebase deploy --only firestore:rules --config tools/release/rollback/firebase.json --project iron-log-bfc55
```

This puts back the single rule that was live before (HUB_SETUP.md): the old Hub works exactly as before; the new app stops working
until the new rules are deployed again. (Firebase console → Firestore → Rules also keeps the history; "restore" there does the same.)

## E. If something is wrong

| You see | Do |
|---|---|
| `VERIFY FAIL` | Do not list the app. The old app is untouched. Send the table (counts only) to the CTO. |
| `write refused for …` | Usually the plan claim: run A4 again, sign out and in, run the copy again. |
| `In the way` > 0 | The new app already had records with those ids (made by hand): they are kept, not overwritten; verify will flag the count. |
| `not ready: …` | That app has no converter yet: it cannot be released. |
| The door says "Could not start: Firebase settings …" | `assets/firebase-config.js` was not reachable; reload online. |
| A released door shows demo people | `?backend=dev` is in the address, or the id is not in `RELEASED`. |

## F. When all 13 are in: retire the old Hub

After the CEO's OK and the 30-day window (DATA-MODEL 4.1 step 12): remove the `legacyTop` block from `firestore.rules` (the old tree then
becomes read-only), deploy the rules, and later delete the old tree with an admin script (step 13). Not before.

---

## How this was tested (2026-12-18)

- Rules: `node tools/ci/submit.js --name rel-rules --preset rules` on GitHub (Firestore emulator): the old app's real paths and shapes
  (legacy.test.js), every other rules test, and the migration under the real rules (migrate.test.js).
- The commands above end to end on the Auth + Firestore emulators with made-up accounts (`tools/release/e2e-emulator.js`).
- Unit tests: `test/migration/release-migrate.test.js`, `tools/release/*.test.js`, `app/config.test.js`, `app/sw.test.js`.
- The old Hub entry in a browser at 390 and 1440 (`node tools/release/hub-link-check.js`).
- **Not tested:** anything against the real project (no deploy, no real data), the real reCAPTCHA / App Check, the CLI on macOS.
