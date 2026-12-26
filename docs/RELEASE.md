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

> **The owner's new-app account IS the shared old login (`<UID_OLD>`).** Until the old Hub is retired (section F):
> - **Never delete `<UID_OLD>`** in the Firebase console (Authentication). The server now refuses to erase data while the old Hub's
>   documents exist (`deletion.oldHubInUse`), but the old Hub would still lose its login.
> - In the new app, on that account, do **not** use **Delete account**, **Sign out everywhere** (it also signs the old Hub out on
>   both phones) or **Change password** (it changes the old Hub's shared password too). The partner's own account is not affected.

> **No terminal?** The same steps run from the browser as the GitHub workflow *Release (manual)*: [RELEASE-BROWSER.md](RELEASE-BROWSER.md)
> (Admin SDK, no passwords; dry run by default; every run waits for your approval).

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

- The bucket must be in a **US** location (the database is nam5, US multi-region): e.g. `gsutil mb -l US gs://<your-private-bucket>`.
- Point-in-time recovery only covers the time **after** it is switched on: switch it on now, before anything else.

### A2. The partner's own account

Firebase console → Authentication → Users → **Add user** (the partner's email and a password they choose). Sign-up stays off.
Both accounts need a **verified email** for the server functions (`auth.emailUnverified` otherwise); A4 can mark them.
While tidying accounts here: **never delete `<UID_OLD>`** (see the box above).

### A3. Secrets and deploy, in four steps (check the old Hub after each)

The **old-Hub check** used after each step, on your phone: open the Hub, tick a block or a task, reload: the tick is still there; open
**Training → History → Recently deleted**: the list opens (it needs the index kept in step 3). If a check fails: stop, undo that step
(section D for the rules) and tell the CTO.

1. **Is the rollback file really what is live?** Firebase console → Firestore → Rules: copy the published text into a file outside the
   repo (e.g. `~/live.rules`), then:
   ```
   node tools/release/rules-diff.js ~/live.rules
   ```
   `SAME` = go on. `DIFFERENT` = do not deploy: the live text is the real rollback; save it as `tools/release/rollback/firestore.rules`
   and tell the CTO.
2. **Rules only**, then the old-Hub check. **First** write the old-Hub write allowlist (launch review SC-2, 2026-12-22): the rules let only the
   accounts in `config/legacyHub.owners` write the ten old folders, so without the document the old Hub cannot save. Dry run, then apply
   (prints counts only, never a uid):
   ```
   cd functions && node scripts/legacy-owners.js && node scripts/legacy-owners.js --apply && cd ..
   firebase deploy --only firestore:rules --project iron-log-bfc55
   ```
   Expect "1 account(s) hold old-Hub data" (the shared old login). If the old Hub cannot save after the deploy: Firebase console →
   Firestore → `config/legacyHub` → `owners` must hold that login's uid with the value `true`.
3. **Indexes**, then the old-Hub check (including Recently deleted). If the CLI asks to **delete** indexes that are not in
   `firestore.indexes.json`: answer **No**. Never add `--force`.
   ```
   firebase deploy --only firestore:indexes --project iron-log-bfc55
   ```
   New indexes take a few minutes to build (console → Firestore → Indexes shows "Building"); check the old Hub once they show "Enabled".
4. **Secrets, storage and functions**, then the old-Hub check:
   ```
   gcloud secrets list --project iron-log-bfc55 --format='value(name)' | node tools/release/secrets-check.js
   #   for each missing name it prints:  firebase functions:secrets:set <NAME> --project iron-log-bfc55   (type `off` for a service with no key yet)
   firebase deploy --only storage --project iron-log-bfc55
   firebase deploy --only functions --project iron-log-bfc55
   ```
   `storage` fails if the project has no default Cloud Storage bucket: console → Storage → Get started (US location) first.
   The functions include the account-deletion guard (above), so they are safe for the old login.

- Do **not** turn on App Check *enforcement* for Firestore or Authentication in the console while the old Hub is in use (it has no
  App Check). Callable functions enforce App Check themselves: to use them from the new app, register the web app in App Check
  (reCAPTCHA Enterprise) and put the **site key** (public) in `APP_CHECK_SITE_KEY` in `app/config.js`. Until then Firestore works and
  callables (AI, food search, sharing switches, push) answer `appcheck.required`.
- Undo per step: rules → section D. Indexes: an index the old Hub needs was removed only if you answered Yes to a delete; recreate it
  from console → Firestore → Indexes. Functions: `firebase functions:delete <name> --project iron-log-bfc55` for a misbehaving one.

### A4. Owner setup (once; safe to repeat)

```
node tools/release/owner-setup.js --owner <UID_OLD> --partner <UID_PARTNER> --person <Name-without-login>     # dry run: prints the steps
node tools/release/owner-setup.js --owner <UID_OLD> --partner <UID_PARTNER> --person <Name-without-login> --apply   # type APPLY
```

Add `--mark-verified` if it says an email is not verified (your own two accounts only); it marks them only after you type APPLY. It creates, only where missing: each owner's
`users/{uid}` doc, one household with both owners, the share docs at **view only** (the same default as every household, CEO
2026-12-22: each person sets full edit per app themselves; the setup never does, and running it again never changes a choice), the
owner grant (every app; plan claims and the household plan) and the household people without a login (Chores). **Note:** the new app
has no screen for choosing view or edit per app yet, so until it does, neither person can edit the other's records.
It ends with `OWNER SETUP COMPLETE`. Then both owners sign out and in again in the new app.

- It runs with **your own** Google login, which has full admin rights on the project (fine for this one-time run). For less, make a
  service account with only *Cloud Datastore User* and *Firebase Authentication Admin*, and point `GOOGLE_APPLICATION_CREDENTIALS` at
  its key file **outside the repo**, deleting the key afterwards.
- Writing the plan claim replaces the account's sign-in claims; other claims (e.g. `admin`) are read first and kept. It lists any it
  finds.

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
   It must end with **VERIFY PASS**. It looks again right after you type COPY, and every write is **create-only** (one transaction
   reads each record first): a record that appeared meanwhile, e.g. typed into a released app, is kept and counted, never replaced.
   If it stops halfway (network, a refused write), run the same command again **the same day**: copied records are skipped.
   **Re-run or `--verify` only on the same day as the copy, before anyone uses the old or the new app.** Some old records have no id of
   their own (cardio entries, chore history or tasks without an id are numbered by position): an edit in the old Hub moves the numbers,
   so a later re-run could copy those again, and a later `--verify` fails once anything was edited in either app. A re-run after the
   app is released can only **add** records, never change one.
4. **List it** (and, the first time only, wire the old Hub).
   - **First release only: apply the held live-file change**, `/home/claude/work/live-hub-routing.patch` (on the Claude workspace,
     outside the repo). It is **never committed**: it contains the owners' names. It adds `app/config.js` + `app/old-routing.js` to the
     Hub and to every old app page (at the very top), `app/old-writes.js` to the Hub, the new files to `/sw.js`, and deletes the old
     root copy `budget.html`. From the repo root, on an up-to-date `main`:
     ```
     git apply --check /home/claude/work/live-hub-routing.patch    # prints nothing = it fits; if it fails, stop: it must be rebuilt
     git apply /home/claude/work/live-hub-routing.patch
     node tools/release/routing-check.js                            # without --patch now: the tree has the change
     ```
     Releasing from your own computer: copy the patch file there first (outside the repo). Later releases skip this step.
   - In `app/config.js` add the door ids to `RELEASED`. Release 1:
     `var RELEASED = ['clock', 'pledge', 'chores', 'budget', 'schedule', 'todo', 'water', 'skin', 'diet'];`
   - Bump `?v=` of every changed file that `index.html` or an old page loads (`app/config.js` always; `app/old-routing.js` and
     `app/old-writes.js` if changed since the last release) and `CACHE_NAME` in `/sw.js`; commit and push (or ask Claude to). Pages
     updates in about a minute. Bumping `CACHE_NAME` makes the old Hub's worker delete every other cache on the site, the new app's
     too: each new app needs one **online** open after every release before it works offline again. The old Hub is not affected.
5. **Check on both phones:** the released app now **replaces** the old one (CEO 2026-12-21; `app/old-routing.js`): its tile, the Apps
   list, the phone home screen, a widget tap, a bookmark or home-screen icon of the old page (`apps/<app>.html`, `gym/`) all open the
   new app's door. Every unreleased app still opens its old page, unchanged. Training's **Classic look** is dropped (CEO): it is a choice
   saved on the phone for the old Training page, so once `training` is released those phones open the new Training too. The new app has **its own sign-in**: the first open on
   each phone asks once (each owner with their own account; the partner must not use the shared old login there), then it stays
   signed in; the old Hub keeps the shared old login. Your data is there.
   - The Hub's own **widget** of a released app is hidden (CEO 2026-12-21) on the Today page, the laptop widgets and the phone home
     screen; it is hidden in place, so every other widget and control stays where it was. Unreleased apps' widgets are unchanged.
   - Emergency only: `apps/<app>.html?old=1` still opens the old page of a released app.
   - The old root copy `budget.html` (not linked from the Hub) is deleted with the live wiring (CEO 2026-12-21).

| `<app>` | Door id for `RELEASED` | Status |
|---|---|---|
| `schedule` | `schedule` | ready, gaps: categories, alternating Saturday, ticks past the day |
| `todo` | `todo` | ready: lists and tasks; gap: templates (sticky notes are copied by `notes`) |
| `chores` | `chores` | ready, gap: chores linked from Schedule |
| `diet` | `diet` | ready, plus the owner's private Diet plan: the plan's phases become a Diet programme (`goals/menus`, "Use this phase"), the private daily goals and weight goal go on `goals/targets`; gaps: the old per-phase recipe menus (the new Diet's phases carry numbers only), pantry/progress (archive by design), AI key (re-enter) |
| `training` | `training` | ready, plus the owner's private Training programme (`trainingPlan/plan`, checked day by day against the old app); gap: history trash (archive) |
| `water` | `water` (its own door) | ready: days, drinks, goal, template (the Water part of `today` alone) |
| `today` | `today` (also Calendar) | water, layouts, appearance; gap: photos, insight settings, link rules; not released yet |
| `notes` | `today` (not released yet) | ready for Release 2: sticky notes and Checklists, verified field by field; gap: change history |
| `clock` | `clock` (its own door) | ready: reminders (alarms), focus sessions (each on the day the owners saw it: `--zone`, default this Mac's), timers, stopwatch, world cities, focus goal, history; gaps: a focus session running at copy time, unusable alarms or zones (reported) |
| `calendar` | `today` (a route of it) | ready: birthdays and yearly days (household), their kinds, the oldest birthdays list when nothing newer exists; meetings are Schedule events (copied by `schedule`, in a shape both Schedule and Calendar read) |
| `budget` | `budget` | ready: every list, personal and shared; counts and money totals per person, space and month checked (never printed) |
| `grocery` | `grocery` | ready: the engine's own import (products, pantry, weeks, lines, stock moves, settings with the cycle from the old code); counts, quantities and money (hidden) checked; gap: v1 documents (archive) |
| `pledge` | `pledge` | ready: the engine's own move, one record per owner, deleted ones copied as deleted, prize photos copied as they were (inline); gap: pledges with no title/start or an unknown owner (reported) |
| `skin` | `skin` | ready: stock, check-ins, nightly tracking, weekly reviews, and each owner's routine (`skinPlan/plan`, from the old app's plan code, every day's steps checked); gaps: position-based ticks, month reviews, block links, ledger, milestones (stay in the old app). No photos or vault existed: nothing encrypted is touched |

The owners' plans are copied into each owner's own account at copy time. Where they come from:
- Training programme and Diet plan: the private documents `users/{uid}/apps/hub/data/plan` and `…/personal`, read at copy time.
- Skin routine: the old app's code, `assets/skin-plan.js`, which is **in the public repo** (left in the code on purpose, SECURITY.md SEC-019).

The copier adds no personal content to the repo, and its tests use made-up plans. But personal content **is still public today**:
`assets/bhargav-plan.js` (the plan) and `assets/owner-personal.js` (weight and nutrition goals, routine, water goals) are the Release-1
seed files, and `assets/skin-plan.js` holds the skin routine. Release 2 deletes the two seed files (DECISIONS 2026-12-17); git history
keeps them until an approved history rewrite.

**Release 1** = `clock`, `pledge`, `chores`, `budget`, `schedule`, `todo`, `water`, `skin`, `diet`. Water and Clock have their own
doors (`app/water/`, `app/clock/`): releasing them does **not** release Today or Calendar. Run `calendar` (and `today`) before listing
`today`.

Once an app is released, the old Hub's own ways of writing into it write the new app instead (`app/old-writes.js`), never the old
documents:
- **To-Do:** voice "add task" and "complete task", Quick add, a sticky note made into a task, the Calendar widget's "Task" add and
  ticks, and the automatic link tasks (those made from a released app's old data are dropped: that data is no longer current);
- **Chores:** voice "complete chore" and the widget tick, only for a chore the new Chores shows as due today (it asks when two fit);
- **Water, Schedule, Pledge:** voice "log water", "tick a block", "tick a pledge" and "tick X"; automatic block ticks; events added,
  changed or removed in the old Hub;
- **Diet, Skin:** the voice food and routine commands. **Budget:** a finished Grocery trip's expense (bills are no longer paid from
  the old data);
- voice "undo" takes back the last of these.

Limits: writing for the **other person** from the shared old login needs their edit switch for that app (view only by default, so until they turn it on), else it
is refused in plain words; a pledge can only be ticked from its owner's own sign-in; the old Hub's screens do not show what was
written to the new app (open the new app); the old Calendar page (not released) still writes only the old data; water logged in the old
Training page is not seen by the new Water. Ctrl / Cmd / Shift-click on a released app's link opens a new tab, which also lands in the
new door.

Every copied record carries `deleted: false` and `v: 1` like a record the app makes itself (the app only lists records with
`deleted == false`; the emulator test checks each copied collection that way).

Anything typed into a released app is in the **new** paths only; the old app does not see it (and the other way round, until the
next copy). Released apps share household data with each other (e.g. events), so release order matters little; Schedule's events
also feed Calendar.

---

## C. Roll back app N

1. Remove its id from `RELEASED` in `app/config.js`, bump `?v=` in `index.html` and `CACHE_NAME` in `/sw.js`, push.
2. At the next online open the old app opens again from every entry point (Hub, phone home, bookmarks) and the door is the demo. `app/config.js` is always fetched fresh
   (network first, past the HTTP cache, in both service workers), so no app update is needed. On a door opened for the very first time
   (no worker yet) the browser may keep its copy for up to 10 minutes (GitHub Pages' cache time). Offline, a phone keeps the last copy
   until it is next online.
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
| `write refused for …` | Usually the plan claim: run A4 again, sign out and in, run the copy again (same day). |
| `In the way` > 0, or "appeared meanwhile" | The new app already had records with those ids: they are kept, not overwritten. Verify shows the count as **info** and can still PASS; those old records are simply not in the new app. |
| `deletion.oldHubInUse` | Account deletion was refused because the old Hub's data lives under this login. Expected until section F. |
| `not ready: …` / `unknown app` | That app has no converter: it cannot be released. |
| The door says "Could not start: Firebase settings …" | `assets/firebase-config.js` was not reachable; reload online. |
| A released door shows demo people | `?backend=dev` is in the address, or the id is not in `RELEASED`. |

## F. When all 13 are in: retire the old Hub

After the CEO's OK and the 30-day window (DATA-MODEL 4.1 step 12): remove the `legacyTop` block from `firestore.rules` (the old tree then
becomes read-only), deploy the rules, and later delete the old tree with an admin script (step 13). Only then set
`config/flags.oldHubRetired = true` (console → Firestore), which lets account deletion run again for the old login. Not before.
A deletion that the guard blocked earlier stays blocked (it is never re-tried on its own): after setting the flag, ask for it again
in the app (Delete account), and it runs as usual (`functions/test/deletion-oldhub.test.js`, N2).

---

## G. Production hosting, staging and the deploy workflow (CEO steps, once)

The new app's release build (`dist/`) goes to **Firebase Hosting** with real headers. **GitHub Pages stays** for the old Hub until section F.
What is built (launch builder B, 2026-12-22): `firebase.json` `hosting` (two targets, `production` and `staging`, written by
`tools/release/hosting-config.js`; never edit it by hand, run `node tools/release/hosting-config.js write`), the per-page CSP at deploy time,
and `.github/workflows/deploy.yml` (runs only when you press **Run workflow**; tests and the build run first).

Headers on every response: CSP with `frame-ancestors 'none'` (plus each page's own full CSP), `X-Frame-Options: DENY`, HSTS (2 years,
sub-domains), `Referrer-Policy`, `Permissions-Policy` (camera, microphone and location for this site only; payment off: when Paddle checkout
is added, BL-1, allow its origin there), `nosniff`, COOP. Cache: hashed files a year, everything else `no-cache`. `/` goes to `/app/`.
The hosting targets are not mapped in the repo (no `.firebaserc`), so a plain `firebase deploy` on your Mac **cannot** deploy hosting by
mistake: use `--only firestore:rules`, `--only functions` etc. as in A3, and the workflow for hosting.

1. **Staging project** (OP-2): Firebase console → Add project (e.g. `wrenna-staging`), Blaze plan, Firestore in **nam5**, add a Web app,
   copy its config (the `firebaseConfig` object, public). It has no real data: test there first.
2. **Domain** (LG-21): Hosting → Add custom domain on production (and e.g. `staging.<domain>` on staging); add the DNS records it shows.
3. **Keyless deploy from GitHub (OIDC)**, per project (`<P>` = project id, `<N>` = project number, `<OWNER>/<REPO>` = this repo):
   ```
   gcloud iam service-accounts create github-deploy --project <P>
   gcloud projects add-iam-policy-binding <P> --member=serviceAccount:github-deploy@<P>.iam.gserviceaccount.com --role=roles/firebasehosting.admin
   #   staging only, for the "hosting+backend" choice: also roles/firebase.admin (rules, indexes, storage, functions)
   gcloud iam workload-identity-pools create github --location=global --project <P>
   gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github --project <P> \
     --issuer-uri=https://token.actions.githubusercontent.com \
     --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.environment=assertion.environment \
     --attribute-condition="assertion.repository=='<OWNER>/<REPO>'"
   gcloud iam service-accounts add-iam-policy-binding github-deploy@<P>.iam.gserviceaccount.com --project <P> --role=roles/iam.workloadIdentityUser \
     --member="principalSet://iam.googleapis.com/projects/<N>/locations/global/workloadIdentityPools/github/attribute.repository/<OWNER>/<REPO>"
   ```
   (If you prefer a key instead: create a JSON key for `github-deploy` and paste it into the environment **secret** `GCP_DEPLOY_KEY`; delete
   the file afterwards. Never commit it.)
4. **GitHub environments**: repo → Settings → Environments → New: `staging` and `production`. On **production** tick *Required reviewers*
   (yourself) and *Deployment branches: main only*. In each, add the **variables** `FIREBASE_PROJECT`, `FIREBASE_HOSTING_SITE` (Hosting →
   the site id), `FIREBASE_WEB_CONFIG` (step 1's config as one line of JSON; only needed when the project is not `iron-log-bfc55`),
   `GCP_WIF_PROVIDER` (`projects/<N>/locations/global/workloadIdentityPools/github/providers/github`), `GCP_DEPLOY_SA`
   (`github-deploy@<P>.iam.gserviceaccount.com`) and `SITE_URL` (`https://<domain>`).
5. **Deploy**: Actions → *Deploy (manual)* → Run workflow → target `staging`. Open the site, sign in with a test account. Then `production`
   (it waits for your approval). Production refuses to deploy while the help pages still say `wrenna.example` (section K).
6. **Roll back**: Firebase console → Hosting → Release history → the previous release → *Rollback* (instant).

## H. Backups (CEO steps, once)

Built: the scheduled function `backupFirestore` (daily 02:41 UTC, `functions/ops/backup.js`) exports the whole database to
`gs://<BACKUP_BUCKET>/daily/<date>`, records the document counts in `ops/backups/runs/<date>`, and removes exports older than 30 days; the
restore drill `tools/release/restore-drill.js` (runbook: [runbooks/data-restore.md](runbooks/data-restore.md)).

```
gsutil mb -l US -b on --pap enforced gs://<P>-backups                     # private (public access prevention), US multi-region like nam5
printf '{"rule":[{"action":{"type":"Delete"},"condition":{"age":45}}]}' > /tmp/lc.json && gsutil lifecycle set /tmp/lc.json gs://<P>-backups   # 45: a net behind the function's own 30-day clean-up, which never removes the newest good backup
gcloud projects add-iam-policy-binding <P> --member=serviceAccount:<P>@appspot.gserviceaccount.com --role=roles/datastore.importExportAdmin
gsutil iam ch serviceAccount:<P>@appspot.gserviceaccount.com:objectAdmin gs://<P>-backups
gsutil iam ch serviceAccount:service-<N>@gcp-sa-firestore.iam.gserviceaccount.com:admin gs://<P>-backups    # Firestore's own agent writes the files
firebase functions:secrets:set BACKUP_BUCKET --project <P>                  # the name only, e.g. <P>-backups
gcloud firestore databases update --database='(default)' --enable-pitr --project <P>     # point-in-time recovery, 7 days (also A1)
```
The functions run as the default compute service account on 2nd gen (`<N>-compute@developer.gserviceaccount.com`): if the first run says
`backup.exportRefused (HTTP 403)`, give that account the same two roles. Then run the first drill (below) and write the time it took in
the runbook.

**Signed download links (launch audit B6).** The data export link and `storageGet` file links are signed by that same runtime account
through IAM (`iam.serviceAccounts.signBlob`). It needs `roles/iam.serviceAccountTokenCreator` **on itself**, once per project:
```
bash tools/release/grant-signing.sh <P>                       # finds <N>-compute@developer.gserviceaccount.com; or give the email as 2nd argument
ACCESS_TOKEN=$(gcloud auth print-access-token) node tools/release/sa-preflight.js --project <P> --signing     # "signing: ... may sign"
```
Without it the export ends `failed` in the app (`storage.signingRefused`, logged as an error) instead of mailing a broken link. Test on
staging after the grant: Settings › Account › Export my data (the file link opens), and open one attached file (storageGet).

## I. Cost safety (CEO steps)

Built: a per-person AI day cap (`AI_CAPS.costUsdDay`) next to the month cap; a **global** cap on our AI key (`functions/ops/spend.js`):
every model call adds its real cost, and at the day or month budget the AI kill switch turns on by itself (and off again the next
day/month, only if it turned it on); the degrade ladder (`DEGRADE`) steps by itself at 1.5×, 2× and 3× the expected day. Budgets:
`functions/config/plans.js` `AI_GLOBAL` (placeholders: $40 a day, $600 a month, $10 expected), or without a deploy in Firestore
`config/flags.aiBudget` `{dayUsd, monthUsd, expectedDayUsd}`. The function `spendWatch` (every 10 minutes) mails you when it acts. The hourly
`usageWatch` mails you when Firestore reads or writes in an hour are far above the usual hour (`OPS.firestore`, or `config/flags.firestoreAlert`).

1. **Google Cloud budget**: console → Billing → Budgets & alerts → Create budget → this project → amount (e.g. your monthly limit) →
   alert thresholds **50 %, 90 %, 100 %** (actual) and **100 % forecasted** → email to billing admins. A budget only warns; it never stops spending.
2. **Anthropic spend limit**: console.anthropic.com → the workspace that owns `ANTHROPIC_API_KEY` → Limits → set a monthly spend limit a
   little above `AI_GLOBAL.monthUsd`. This is the hard stop if everything else fails.
3. **Alert address**: `firebase functions:secrets:set OPS_ALERT_EMAIL --project <P>` (your own address; mail needs `RESEND_API_KEY`,
   `MAIL_FROM` and `config/flags.adapters.resend.enabled = true`). Also set `SITE_URL` (`https://<domain>`) and `ERROR_SALT` (any long random
   text, e.g. `openssl rand -hex 32`).
4. **Firestore alert policies** (a second net that does not depend on our code): Monitoring → Alerting → Edit notification channels → add your
   email; then `gcloud alpha monitoring policies create --policy-from-file=tools/ops/monitoring/firestore-reads.json --project <P>` and the same
   for `firestore-writes.json`, and attach the channel in the console. Change the thresholds there after the first busy week.
5. **TTL policies** (every record the server gives an `expireAt`: IP counters, sign-up tickets, invites, caches, stored AI answers, error
   reports, deletion tombstones, billing events after 400 days; the privacy policy's "within three days" and "400 days" depend on them).
   One list, `functions/config/ttl.js`: the indexes deploy (A3 step 3) sets them from `firestore.indexes.json`; to set or re-check them by
   hand: `node tools/release/ttl-policies.js --project <P>` (dry run), then `--run`; `gcloud firestore fields ttls list --project <P>`.
   A new `expireAt` in the code fails `tools/release/ttl-policies.test.js` until it is listed.

## J. GitHub security (CEO steps, once; free for a public repo)

1. Repo → Settings → **Code security** → *Secret scanning*: **Enable**; *Push protection*: **Enable** (a push that contains a key is refused).
2. Same page → *Code scanning* → CodeQL is already set up by `.github/workflows/codeql.yml` (JavaScript and the workflow files, weekly and on
   every push to main); its results appear under Security → Code scanning after the first run. Do not also pick "Default setup" (two setups conflict).
3. Same page → *Dependabot alerts*: **Enable** (alerts only; no automatic pull requests were added).
4. Settings → Actions → General → *Workflow permissions*: **Read repository contents** (workflows ask for more themselves).
5. Settings → Rules → add a rule for `main`: require a pull request or at least the *Checks* status, block force pushes.

## K. Support addresses (CEO)

Create **support@**, **privacy@** and **security@** on the domain (LAUNCH-READINESS SU-2). The help centre (`app/help/`, written by
`tools/release/help-pages.js`) uses placeholders on the reserved domain `wrenna.example` (`SUPPORT`, `PRIVACY`, `SECURITY` at the top of that
file). Put the real addresses there, run `node tools/release/help-pages.js`, commit. The production deploy refuses to run until then.

## K1b. The landing waitlist: its domain and daily cap (coming soon, DECISIONS 2026-12-25/26)

- **Domain:** the waitlist endpoints accept only requests from our own pages. Until the domain is decided they accept the placeholder
  `https://wrenna.app` and `https://www.wrenna.app` plus the project's own `https://<project>.web.app` and `https://<project>.firebaseapp.com`.
  When the domain is chosen, put it in `functions/.env.<project>` as `LANDING_ORIGINS=https://<domain>,https://www.<domain>` (comma
  separated, not secret) and deploy the functions: the list **replaces** the wrenna.app placeholder; the project's own domains stay.
- **First deploy check:** join the waitlist once from the live page and once with `curl` to the function's own address. The first must
  work, the second must answer 403. If the first answers 403, the rewrite adds a different number of X-Forwarded-For hops: set
  `LANDING_XFF_HOPS` in the same file (default 2) and deploy again.
- **Daily caps (security review M1):** joins and leaves each have their own cap, so a flood of joins never stops anyone leaving. Joins stop at
  10,000 a day, leaves at 2,000 (429 until the 24-hour window ends). Change them in Firestore `config/flags.waitlistDayCap` (joins) and
  `config/flags.waitlistLeaveDayCap` (leaves), both numbers. Reaching either cap raises the ops alert **`waitlist.cap`** (ops/alert.js: an
  ERROR log line and one email to `OPS_ALERT_EMAIL`, at most one per instance every 10 minutes). If it fires: check the admin site's
  waitlist for junk addresses, raise the cap for the day if the traffic is real, and see the next point.
- **These caps only limit the damage.** Anyone who calls the function's own address with made-up forwarding headers can still fill the join
  cap and add addresses that are not theirs, or take an address off the list. Real protection needs one of: a challenge on the page
  (reCAPTCHA Enterprise or App Check on the landing page) or a mailed confirmation link (double opt-in: an entry stays `pending` until the
  person clicks the link, and leaving is a mailed link too). Both wait on the email provider, which the CEO has not chosen yet; until then,
  never send launch mail to the list as it is. The landing page itself (site/) is not changed for this.

## K2. Identity Platform: the age step nobody can skip (CEO step, before public sign-up)

The sign-up asks for the date of birth (18 and over) and the consents. A person who calls Firebase Auth directly could skip that screen, so a
**blocking function** (`beforeUserCreated` in `functions/index.js`, logic in `functions/account/account.js` `beforeCreate`) refuses any new
email account that has no live sign-up ticket (`signupTicket`, made only after the server checked the age and the consents; 30 minutes, one use).
Blocking functions exist only with **Firebase Authentication with Identity Platform**, so the function is deployed only when you switch it on:

1. Firebase console → Authentication → Settings → **Upgrade to Firebase Authentication with Identity Platform** (pricing per monthly active
   user above the free tier; read the page before you agree). The same upgrade is needed for two-step sign-in (LAUNCH-READINESS §10).
2. On your Mac: `echo IDENTITY_PLATFORM=on >> functions/.env.iron-log-bfc55` (not secret: it only says the project has Identity Platform; it may be committed).
3. `firebase deploy --only functions:beforeUserCreated,functions:signupTicket,functions:onUserCreated --project iron-log-bfc55`
4. Console → Authentication → Settings → **Blocking functions**: check that "Before account creation" shows `beforeUserCreated`.
5. Test: create an account through the app (works), then try `createUserWithEmailAndPassword` from the browser console without the
   sign-up screen (refused with `account.ageRequired`).

Not covered by it: accounts you make yourself with the Admin SDK or in the console (`tools/release/owner-setup.js`, Authentication → Add user):
blocking functions do not run for those. Until step 3 is done, `completeSignup` and the ticket still record the age and consents, but the raw
SDK route stays open: keep public sign-up closed until then (LAUNCH-READINESS AC-3).

## L. What stays until Release 2 (not touched by the launch work)

The old live files and the owners' personal plan files stay as they are until Release 2 and the approved history rewrite (P-R2, P-HR):
- Old Hub: `index.html`, `sw.js`, `apps/`, `gym/`, `budget.html` (and its assets under `assets/`).
- Third-party art used only by the old Hub: `assets/banners/porsche-*.{png,jpg,webp}`, `assets/banners/custom/01-…08-*.html` (film and TV
  characters) and the other photos in `assets/banners/`, loaded by `assets/banners.js`, `assets/banners.css` and `assets/phone-home.js`.
  None of them is in, or linked from, the new app, the help centre or `dist/` (checked by `tools/release/launch-ops.test.js`), and Firebase
  Hosting serves only `dist/`, so they are never on the production site. The new Today banner is the kit's own drawn sky (Daylight look).
- Personal plan files: `assets/owner-personal.js`, `assets/skin-plan.js`, `assets/bhargav-plan.js`.

---

## How this was tested (2026-12-18; fixes after the release reviews 2026-12-21 and 2026-12-22)

- Rules: `node tools/ci/submit.js --name rel-rules --preset rules` on GitHub (Firestore emulator): the old app's real paths and shapes
  (legacy.test.js), every other rules test, and the migration under the real rules (migrate.test.js).
- The commands above end to end on the Auth + Firestore emulators with made-up accounts (`tools/release/e2e-emulator.js`), then every
  Release 1 door opened in a browser on the copied data (`tools/release/door-probe.js`), in the same `firebase emulators:exec`.
- Unit tests: `test/migration/release-migrate.test.js`, `tools/release/*.test.js`, `app/config.test.js`, `app/sw.test.js`.
- Routing in a browser at 390 and 1440 (`node tools/release/routing-check.js --patch <held live-file patch>`): every entry point of each released app lands in its door, every unreleased one in its old page, voice add / Quick add / voice complete-chore / log water / tick a block / tick a pledge write the new paths only, the Classic look lands in the new Training, Ctrl-click opens a new tab in the door (laptop); unit tests `app/old-routing.test.js`. The old-Hub writes under the real rules: `test/rules/old-writes.test.js`.
- Indexes: `tools/release/legacy-paths.test.js` lists every query the old code runs and checks `firestore.indexes.json` keeps each
  one's index (the emulator does not enforce indexes, so this is a static check, not a live one).
- Account deletion guard: `functions/test/deletion-oldhub.test.js` (in-memory database; not run against the real Admin SDK).
- **Not tested:** anything against the real project (no deploy, no real data), the real reCAPTCHA / App Check, the CLI on macOS.
- Sections G–L (2026-12-22): unit tests on fakes only (`functions/test/ops.test.js`, `doors/error-report.test.js`, `tools/release/launch-ops.test.js`). **Not run:** the deploy workflow, a real export or import, the Monitoring API, Resend, the CodeQL workflow, any header on a live Hosting site.
