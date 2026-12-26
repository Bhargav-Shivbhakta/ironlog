# Releasing from the browser (no terminal)

The release steps of [RELEASE.md](RELEASE.md) (A1–A4, B and C) run as a GitHub Actions workflow, **Release (manual)**
(`.github/workflows/release.yml`). Everything you do yourself is in a web browser: the Firebase console, the Google Cloud console and
GitHub settings. Nothing runs on your Mac.

How it keeps you safe:
- It runs **only when you press Run workflow**, and every run **waits for your approval** before it starts.
- The default mode is **dry-run**: it reads and checks and writes nothing. Data is copied only in **apply** mode **and** when you type
  `COPY` in the *confirm* box.
- It never deletes an index, never deletes a function, never overwrites a record (create-only), and never touches the old Hub's data.
- The repo and its Actions logs are **public**. The workflow hides the owners' uids and names in the log, and its tools print counts
  only. Never paste a key, uid or password anywhere else (an issue, a commit, a chat).

Time: about 30 minutes of setup (steps 1–9 below), then about 60–90 minutes of runs with phone checks in between (step 10).

---

## 1. Blaze plan

1. Open **console.firebase.google.com** → project **iron-log-bfc55**.
2. Bottom of the left menu: the plan name shows **Blaze**. If it shows **Spark**: click it → **Upgrade** → **Blaze** → pick your
   billing account → **Purchase**. (Cloud Functions and Secret Manager need Blaze.)
3. While here: **⚙ Project settings → General**: note the **Project number** (you need it in step 3).

## 2. Switch on the Google APIs the deploy uses

Google Cloud console (**console.cloud.google.com**), project **iron-log-bfc55** selected at the top → **☰ → APIs & Services →
Library**. Search each name, open it, press **Enable** (skip any that already says *Manage*):

Cloud Functions API · Cloud Build API · Artifact Registry API · Cloud Run Admin API · Eventarc API · Cloud Pub/Sub API ·
Cloud Scheduler API · Cloud Tasks API · Secret Manager API · Firebase Rules API · Cloud Resource Manager API ·
Identity and Access Management (IAM) API · reCAPTCHA Enterprise API.

## 3. Buckets

**Backup bucket** (the export goes here):
1. Google Cloud console → **☰ → Cloud Storage → Buckets → + Create**.
2. Name: `iron-log-bfc55-backups` → **Continue**. Location type: **Multi-region**, **us (multiple regions in United States)** →
   Continue. Storage class: **Standard** → Continue. Access control: tick **Enforce public access prevention**, **Uniform** → Continue →
   **Create**.
3. Open the bucket → **Permissions** → **Grant access**. New principal:
   `service-<project number>@gcp-sa-firestore.iam.gserviceaccount.com` (Firestore's own agent writes the export files), role
   **Storage Admin** → **Save**.

**Default Storage bucket** (the storage rules deploy needs it): Firebase console → **Build → Storage**. If it shows **Get started**,
click it → production mode → location **US** → **Done**. If it already shows files or rules, skip this.

## 4. The release service account (the workflow's Google login)

1. Google Cloud console → **☰ → IAM & Admin → Service Accounts → + Create service account**.
2. Name: `release-deploy`, description "GitHub release workflow" → **Create and continue**.
3. **Grant this service account access to project**: add each role below (**+ Add another role**, type the name, pick it) →
   **Continue** → **Done**.

| Role | Why |
|---|---|
| Firebase Admin | Firestore and Storage rules, indexes, the Admin SDK (owner setup, data copy, legacy owners list), marking the two emails verified |
| Cloud Datastore Import Export Admin | the Firestore export (backup) |
| Cloud Datastore Owner | switching on point-in-time recovery (once; remove this role after the release, step 11) |
| Cloud Functions Admin | the functions deploy |
| Service Account User | functions run as the project's own service accounts |
| Secret Manager Admin | creates each missing function secret with the value `off` and lets the functions read their secrets. *Secret Manager Viewer* only lists them; the deploy also has to grant each function access to its secrets, which needs Admin |
| Artifact Registry Administrator | the cleanup policy for old function images |
| Cloud Run Admin | 2nd-gen functions run on Cloud Run (who may call them) |
| Eventarc Admin | the functions that react to Firestore changes |
| Cloud Scheduler Admin | the scheduled functions (backups, reminders, watches) |
| Cloud Tasks Admin | the task-queue functions |
| Service Usage Consumer | the CLI checks that the APIs of step 2 are on |

4. Back in **Cloud Storage → Buckets → iron-log-bfc55-backups → Permissions → Grant access**: principal
   `release-deploy@iron-log-bfc55.iam.gserviceaccount.com`, role **Storage Admin** (this bucket only) → **Save**.

Every run first checks these permissions and lists any that are missing, with the role to add, in its summary ("Service account").

5. **Signed links (once; launch audit B6).** The functions do not run as `release-deploy`: 2nd-gen functions run as the project's default
   compute account, `<project number>-compute@developer.gserviceaccount.com` (☰ → IAM & Admin → Service Accounts lists it). To sign the
   data-export link and file links it must hold **Service Account Token Creator** (`roles/iam.serviceAccountTokenCreator`) **on itself**:
   Service Accounts → that account → **Permissions** → **Grant access** → principal: the same account's email → role
   *Service Account Token Creator* → **Save**. Or in Cloud Shell: `bash tools/release/grant-signing.sh iron-log-bfc55`.
   When the run deploys functions, its summary says "Signed links: … may sign download links", or "MISSING" with the command to run,
   or "not checked" when `release-deploy` may not read IAM policies (it needs no such right otherwise): then check it yourself with the
   `gcloud iam service-accounts get-iam-policy …` line the summary prints.
   Without it, Export my data ends with "We could not make your file" (`storage.signingRefused`), never a broken link.

## 5. The JSON key (sensitive)

1. **Service Accounts → release-deploy → Keys → Add key → Create new key → JSON → Create**. A `.json` file downloads.
2. **This file is a full admin login to the project's data.** Do not email it, chat it, put it in a note, a cloud drive or the repo.
   Its only home is the GitHub secret in step 6.
3. Right after step 6: **delete the downloaded file** (Finder → Downloads → move to Bin → **Empty Bin**).
4. After the release you **rotate** it (step 11): the key stops working the moment you delete it.

(Optional, no key at all: keyless sign-in from GitHub, OIDC. It takes longer to set up: RELEASE.md section G step 3. Then set the
variables `GCP_WIF_PROVIDER` and `GCP_RELEASE_SA` below instead of the secret `GCP_SA_KEY`.)

## 6. The GitHub environment "release" and its secrets

1. **github.com → the ironlog repo → Settings → Environments → New environment**, name `release` → **Configure environment**.
2. Tick **Required reviewers** → add yourself → **Save protection rules**. (Leave *Prevent self-review* off: you approve your own runs.)
3. **Deployment branches and tags** → **Selected branches and tags** → **Add deployment branch or tag rule** → `main` → **Add rule**.
4. **Environment secrets → Add environment secret** (exact names):

| Secret | Value |
|---|---|
| `GCP_SA_KEY` | open the key file from step 5 in TextEdit → **⌘A**, **⌘C** → paste the whole text |
| `OWNER_UIDS` | `<old-name>=<uid>,<partner-name>=<uid>`: **the shared old login first**. `<old-name>` / `<partner-name>` = the two profile names of the old app in lower case; the uids from Firebase console → **Authentication → Users → User UID** (hover the row → copy icon) |
| `ROUTING_PATCH` | the lead gives you this value (one long line). Paste it as it is |
| `HOUSEHOLD_PEOPLE` | optional: household members without a login, for Chores, as `Name,Name` |

5. **Environment variables → Add environment variable**:

| Variable | Value |
|---|---|
| `BACKUP_BUCKET` | `iron-log-bfc55-backups` (no `gs://`) |
| `LIVE_URL` | the old Hub's address as you open it on the phone, ending in `/` |

6. Check **Settings → Rules → Rulesets** (and **Settings → Branches**): if `main` has a rule that blocks direct pushes (required pull
   request or status checks), the turn-on step cannot commit and says so. Switch the rule to **Disabled** for the release window
   (ruleset → *Enforcement status*), then back to **Active** after run E.

## 7. The partner's own account

Firebase console → **Build → Authentication → Users → Add user** → the partner's email and a password **they** choose (they type it,
or change it at first sign-in) → **Add user**. Copy the new **User UID** into `OWNER_UIDS` (step 6). Sign-up stays off: where the project has Identity Platform, untick *Enable create (sign-up)* in **Authentication → Settings → User actions**; and leave **Open sign-up** off in the admin site (`config/flags.signupsOpen`; while it is off the server and the rules refuse new accounts and households anyway, DECISIONS 2026-12-25). The owner
setup marks both emails verified; you do not need to send a verification mail.
**Never delete the shared old login** in this list (RELEASE.md, the box at the top).

## 8. App Check (reCAPTCHA Enterprise key)

1. Google Cloud console → **☰ → Security → reCAPTCHA** → **+ Create key**.
2. Display name `wrenna-web`; Application type **Web**; Domains: the host of `LIVE_URL` (e.g. `<you>.github.io`) and your production
   domain if you have one; leave the **checkbox challenge off** (score-based) → **Create key**. Copy the **Key ID**: that is the
   **site key**. It is **public** (it is sent to every browser), so it may go in the repo.
3. Firebase console → **Build → App Check → Apps** → the web app → **reCAPTCHA Enterprise** → paste the site key → **Save**.
4. **Do not press Enforce** for Cloud Firestore or Authentication while the old Hub is in use (it has no App Check). The callable
   functions check App Check themselves.
5. The site key goes in `app/config.js`, line `var APP_CHECK_SITE_KEY = '';` (between the quotes). Either send it to the lead, or in
   GitHub: repo → `app/config.js` → **✎ (Edit this file)** → paste it between the quotes → **Commit changes…** → *Commit directly to
   main* → **Commit changes**. Until then Firestore works and the AI, food search, sharing switches and push answer `appcheck.required`.

## 9. Before the first run

Ask the lead to confirm the `ROUTING_PATCH` value fits today's `main` (the workflow also checks it and stops if not).

## 10. The runs

Each run: **Actions → Release (manual) → Run workflow** (branch `main`) → fill the boxes → **Run workflow**. The run shows
**Waiting for review** → **Review deployments** → tick **release** → **Approve and deploy**. When it ends, open the run → **Summary**.

After runs B, C and D do the **old-Hub check** on your phone (RELEASE.md A3): open the Hub, tick a block or a task, reload: the tick
is still there; open **Training → History → Recently deleted**: the list opens. If a check fails: stop and tell the CTO (rules
rollback: Firebase console → Firestore → Rules → history → the previous version → *Restore*).

| Run | action | steps | apps | mode | confirm | zone |
|---|---|---|---|---|---|---|
| A (look only) | release | `all` | `release1` | dry-run | | your zone |
| B | release | `backup,legacy-owners,rules` | | apply | | |
| C | release | `indexes` | | apply | | |
| D | release | `functions,owner-setup` | | apply | | |
| E1 (look only) | release | `copy,turn-on` | `release1` | dry-run | | your zone |
| E2 | release | `copy,turn-on,checks` | `release1` | apply | `COPY` | your zone |

- **A** reads everything and changes nothing: the summary shows missing permissions, the backup bucket, the live rules verdict, the
  index check, the missing function secrets, the owner-setup steps and the turn-on check (routing patch fits, privacy check, routing in
  a browser). The copy tables need the household, which D makes: A says so and E1 shows them. Fix anything red before B.
- **C**: wait until Firebase console → Firestore → **Indexes** shows every index **Enabled** (a few minutes) before the phone check.
- **D**: missing secrets are created as `off`: those services stay off until you set the real key (Secret Manager → the secret →
  *New version*), then deploy functions again (run D again).
- **D** also does the owner setup (household, view-only shares, both emails marked verified): no passwords. Then both owners sign
  out and in again in the new app later (it asks at first open anyway).
- **E1** shows each app's copy table (records to copy, already copied, in the way) and the **gaps** (what stays in the old app only).
  Typing `COPY` in E2 accepts them.
- **E2** copies each app (dry run, then COPY, then verify; it stops at the first app that does not end with VERIFY PASS: nothing is
  turned on then, and the old app is untouched), wires the old Hub (first release only), adds the apps to
  `RELEASED`, bumps the cache versions, commits to `main`, then checks the live site (each old page lands in its new door). Zone is
  your time zone in the form `America/Chicago` (Clock needs it).
- Then on **both phones** (RELEASE.md B step 5): each released app opens the new app; sign in once with your **own** account.
- Later releases (more apps): run E1 and E2 again with those apps (the routing is skipped once it is in). Copy and turn on the
  **same day**, before anyone uses the apps (RELEASE.md B step 3).

## 11. After the release

1. **Rotate the key**: Google Cloud console → Service Accounts → **release-deploy → Keys** → the key → **🗑 Delete**. GitHub → Settings →
   Environments → release → delete the secret `GCP_SA_KEY`. For a later run, make a new key (step 5) and add it again.
2. Delete the secret `ROUTING_PATCH` (it holds the owners' names; it is not needed after the first release).
3. IAM → `release-deploy` → remove **Cloud Datastore Owner** (only needed to switch point-in-time recovery on).

## 12. Roll back

- **One or more apps**: Run workflow → action **rollback-apps**, apps = those apps, mode **apply**. They open their old pages again at
  the next online open (RELEASE.md C). Copied records stay in the new paths, unused.
- **Everything, including the old-Hub wiring**: action **rollback-routing**, mode **apply**: every app out, and the old Hub's files as
  they were before the first release.
- Try either with mode **dry-run** first: it shows what would change and commits nothing.
- **Rules**: Firebase console → Firestore → Rules → history → the previous version → **Restore** (RELEASE.md D).

If a live check fails with "waiting for GitHub Pages", open **Actions → pages build and deployment** and press **Re-run all jobs**, or
**Settings → Pages** to see the last deploy; then run the workflow with steps `checks` only.

## 13. Sign-in settings (Authentication; once, before sign-up opens)

All in **console.firebase.google.com → iron-log-bfc55 → Build → Authentication**. What each one does: [ACCOUNTS.md](ACCOUNTS.md).

1. **Email enumeration protection: on.** **Settings → User actions** → tick **Email enumeration protection (recommended)** → **Save**.
   (Then Firebase answers the same for an unknown email and a wrong password, and only real accounts get a reset email.)
2. **Authorised domains.** **Settings → Authorized domains → Add domain**: the live site's host (the host of `LIVE_URL`, e.g.
   `<you>.github.io`) and the production domain when there is one. Remove any host you do not use. The email links' "Continue" works only
   for these hosts (without it the emails still go, with no Continue link).
3. **The action URL (our own page for the email links).** **Templates** → **Email address verification** → ✎ → **Customize action URL**
   → `https://<the live host>/app/` (the app's own page, ending in `/app/`) → **Save**. It applies to all the templates. Then on the same
   tab, for each template (verification, password reset, email address change): **Sender name** `Wrenna`, the **Subject** as you like it
   → **Save**. Leave **Email address change** switched on: it tells the old address when the email changes, with an undo link.
   Check: send yourself a reset from the sign-in screen; the link opens a Wrenna page "Choose a new password", not a Firebase page.
4. **Password policy.** **Settings → Password policy** (if the console shows it; it may need the Identity Platform upgrade of AC-6) →
   **Require enforcement**, **Minimum length 10** → leave the character rules off (the app's rule is length only) → **Save**.
   The app already refuses fewer than 10 characters; this makes Firebase's own server refuse them too.
5. Later, with the Wrenna domain (LG-21): **Templates → Customize domain** to send from it (Firebase shows the DNS records to add).
