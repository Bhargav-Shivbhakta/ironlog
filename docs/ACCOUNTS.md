# Accounts and sign-in: the whole answer (2026-12-26)

For the CEO: every way a person makes, uses, changes, shares and ends a Wrenna account, how it works today, and what is still open.
Read the **Short version** and **Decisions**; the tables are the detail. File:line points into the code at HEAD plus today's changes.

Status key: **Works** (built and tested here; not yet run against the real Firebase project unless it says so) · **Fixed today** · **Owner
setting** (one click in the Firebase console, steps in [RELEASE-BROWSER.md](RELEASE-BROWSER.md) step 13) · **Not built**.
"Tested" names the automatic test. Nothing here has run against the live Firebase project: all tests use fakes, stubs or the emulator.

## Short version

- People sign up with an **email and a password** (10 characters or more), a **date of birth** (18 and over) and **three ticked boxes**
  that record four consents. Sign-up is **closed** ("opens soon") until you turn it on.
- Every error now has **plain words**, and **no message says whether an email has an account**.
- The links in Firebase's emails (confirm email, reset password, change email) now open **our own page** in the app, in Wrenna's look,
  once you set the action URL in the console.
- In Settings → Account a person can now **change email** and **change password** (both ask for the current password first), **resend the
  confirmation link** (once a minute) and **sign out everywhere**.
- **No phone number, no SMS.** Confirmation is an email link. Decided: optional 2-step sign-in (passkey or authenticator app) after launch.
- You have **four console settings** to make (step 13 of RELEASE-BROWSER.md): email enumeration protection, the action URL, the password
  policy and the authorised domains.

## 1. Sign up

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Email and password | One form: email, password, date of birth, three boxes ([doors/signin.js:33-40](../doors/signin.js)). The password needs 10+ characters ([core/identity/auth-errors.js:10](../core/identity/auth-errors.js)); the check runs before anything is sent ([core/identity/account.js:36](../core/identity/account.js)); if you set a password policy in the console, the app checks it too (`validatePassword`, [firebase-adapters.js](../core/identity/firebase-adapters.js) `checkPassword`) and Firebase enforces it on its server | **Fixed today** (was 8) + **Owner setting** (policy) | `core/identity/identity.test.js` "accounts", `tools/test/auth-action.js` (sign-up form) |
| 18+ gate | Date of birth checked on the device ([core/identity/account.js:6](../core/identity/account.js)), then again on the server before the account exists (`signupTicket`, [functions/account/account.js:89](../functions/account/account.js)) and after (`completeSignup`, :42). Under 18: no account, nothing stored, the tab does not offer sign-up again ([doors/signin.js:17](../doors/signin.js)). If the server refuses, the seconds-old account is deleted ([account.js:53](../core/identity/account.js)) | Works | `core/identity/identity.test.js`, `functions/test/launch-account.test.js` |
| The 4 consents | Terms, privacy policy, "not medical advice" (W1), storing health data (C1). **Three boxes**: terms and privacy share one box ([doors/signin.js:38](../doors/signin.js), :100). All must be ticked; the server records each with the legal version and time ([functions/account/account.js:56-58](../functions/account/account.js)) | Works | `identity.test.js`, `launch-account.test.js` |
| Verification email | Sent right after the account is made ([firebase-adapters.js](../core/identity/firebase-adapters.js) `signUp`); a failed send does not undo the account. Its link now opens our page (section 4) | Works; link page **Fixed today** | `firebase-adapters.test.js` |
| A duplicate email | Firebase refuses an address that already has an account. We say "We could not create an account with that email. If you already have one, sign in or reset your password." ([auth-errors.js:39](../core/identity/auth-errors.js)). Sign-up cannot fully hide this (see section 10) | **Fixed today** (was "That email already has an account") | `core/identity/auth-errors.test.js` |
| Sign-up closed (coming soon) | "Create an account" shows "Wrenna opens soon" and the waitlist link ([doors/signin.js:43](../doors/signin.js), [doors/signup-open.js](../doors/signup-open.js)); the server refuses new accounts and households while `config/flags.signupsOpen` is off ([functions/account/gate.js:12-20](../functions/account/gate.js); firestore.rules `joinedOrOpen`) | Works | `tools/test/signin.js`, `tools/test/signin-soon.js`, `functions/test/signup-gate.test.js` |

## 2. Sign in

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Wrong password | "That email and password don't match. Check them, or reset your password." | **Fixed today** (same words as below) | `auth-errors.test.js`, `tools/test/signin.js` |
| Unknown email | The **same** words as a wrong password ([auth-errors.js:21](../core/identity/auth-errors.js), `BY_PLACE.signin`) | **Fixed today** | `auth-errors.test.js` ("read the same") |
| Disabled account | The **same** words again, so a switched-off account cannot be told from a wrong password. Support explains by email | **Fixed today** | `auth-errors.test.js` |
| Too many tries | Firebase's own throttle (it blocks the device or account for a while; we cannot set the length). We say "Too many tries. Wait a few minutes, then try again." There is no lockout of our own on sign-in | Works (Firebase's) | `auth-errors.test.js` |
| No connection | "No connection. Try again when you are online." | Works | `tools/test/signin.js` |

## 3. Password reset

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| The email link | "Forgot password?" asks for the email only and always answers "If an account uses this email, a link … is on its way" ([doors/signin.js:90-93](../doors/signin.js); unknown addresses are swallowed in [core/identity/account.js:20](../core/identity/account.js)) | Works | `tools/test/signin.js` "forgot password" |
| The reset page | Was Firebase's default page on its own domain. Now **our own page** in the app ([doors/auth-action.js](../doors/auth-action.js), opened by [doors/door.js](../doors/door.js) when the address has `oobCode`): logo, "Choose a new password", the email it is for, one password field (new-password, 10+ characters, the policy), "Save new password" | **Fixed today** + **Owner setting** (action URL) | `tools/test/auth-action.js` at 390 and 1440 |
| An expired or used link | "This link has expired. Ask for a new one." / "…already been used…", and "Go to sign in" (where "Forgot password?" is) | **Fixed today** | `tools/test/auth-action.js` |
| Redirect back | "Continue" goes to the address the email carried only if it is one of the app's own pages on this site (rule K-7, `safeNext`: same origin and under `/app/`), else to the app. The code is removed from the address bar at once (not kept in history) | **Fixed today** | `tools/test/auth-action.js` |
| Branding of the email itself | Firebase sends it from its default sender and domain. A Wrenna sender name, subject and our own domain are console settings (needs the domain, LAUNCH-READINESS LG-21) | **Owner setting** | — |

## 4. Verify email

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Resend | "Send again" on the banner and "Send the link again" in Settings → Account. Now **once a minute** (`VERIFY_COOLDOWN_MS`, [core/identity/identity.js:83-87](../core/identity/identity.js)): too soon says "Sent already. You can send it again in a minute." Firebase also limits sends | **Fixed today** | `identity.test.js` "accounts", `doors/account.test.js` |
| The link | Opens our page: "Email confirmed"; a signed-in tab takes a new token at once, so the server sees it ([doors/auth-action.js](../doors/auth-action.js)) | **Fixed today** + **Owner setting** | `tools/test/auth-action.js` |
| What waits until verified | Every server call needs a confirmed email ([functions/lib/entitled.js:32](../functions/lib/entitled.js)) **except** sign-up steps, consents, sign out everywhere, export, deletion and stopping it, leave/remove household, billing id/portal/restore, push, food search, maps, weather, status checks, stop helper and skin links, report and block. So **AI help, starting or joining a household, invites, the free trial and Kroger** wait. Records on the device and in Firestore work at once | Works | `functions/test/launch-account.test.js` |

## 5. Change password, change email, sign out

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Change password | Settings → Account → Change password: current password, new password (10+), "Change password". Re-authentication first (Firebase `reauthenticateWithCredential`); a wrong current password says so. Firebase ends the other devices' sessions; this one stays signed in ([firebase-adapters.js](../core/identity/firebase-adapters.js) `changePassword`, [doors/account.js](../doors/account.js) `acc.pw.go`) | **Fixed today** (was not built) | `firebase-adapters.test.js`, `identity.test.js`, `doors/account.test.js` |
| Change email | Settings → Account → Change email: new email + password. Re-authentication, then Firebase emails a link to the **new** address (`verifyBeforeUpdateEmail`). The address changes only when that link is opened; then Firebase emails the **old** address a notice with an undo link (our page handles the undo, `recoverEmail`, and offers a password reset). A change of email signs the person out everywhere: the page signs this browser out at once, and any open tab whose session ends elsewhere reloads to sign-in ([doors/door.js](../doors/door.js) `session.changed`); they sign in with the new address | **Fixed today** (was not built) | same, plus `tools/test/auth-action.js` |
| Sign out on this device | Profile → Sign out: the kept screen, peeks, saved look and the local database copy are cleared ([doors/session.js](../doors/session.js); [data/store/store.js:214](../data/store/store.js) `clearCache`) | Works | `data/store/store.test.js` |
| Sign out everywhere | Settings → Account → Sign out everywhere → confirm. The server revokes every refresh token (`revokeSessions`, [functions/account/account.js:72](../functions/account/account.js)), our functions refuse older tokens at once ([entitled.js:28](../functions/lib/entitled.js)); if the server cannot be reached nothing is signed out and it says so. **Limit:** Firestore accepts a token already issued for up to an hour; the screen says so | Works | `doors/account.test.js`, `firebase-adapters.test.js`, `identity.test.js` |
| Unsent changes at sign-out | Every sign-out first checks for changes the server does not have yet (this visit's writes in flight, or an offline queue that does not empty within 1.5 s: Firestore `waitForPendingWrites`). If there are any: "Changes not sent yet. You have changes that haven't synced. Stay signed in until they're sent?" **Yes, wait** (also Escape) sends them, then signs out by itself; **Sign out and lose them** is the only way to drop them. After a wait it checks again (changes made meanwhile are asked about too), and a check that fails counts as unsent (it asks). Sign out everywhere runs through the same sign-out, so it asks before it revokes anything, marks the tab before Firebase signs out, and waits for every clear (kept screen, peeks, the Firestore cache, the look) before the reload ([doors/unsent.js](../doors/unsent.js), [doors/session.js](../doors/session.js), [core/identity/identity.js](../core/identity/identity.js) `unsentChanges`) | **Fixed today** | `doors/unsent.test.js`, `tools/test/signout-unsent.js` (390, 1440) |

## 6. Sessions and devices

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Several devices | Each device signs in on its own and stays signed in (Firebase keeps the session on the device). No device limit and no list of signed-in devices | Works; device list **Not built** (SECURITY-PLAN §3.5) | — |
| Token expires while offline | The ID token lasts an hour. Offline the app keeps working from its local copy and queues changes ([firestore-backend.js:11](../data/store/firestore-backend.js)); when the device is online again Firebase takes a new token and sends the queue. If the account was signed out everywhere, or the password or email changed meanwhile, the device is signed out at that moment (changes it could not send by then are lost: the server no longer accepts them from a signed-out device) | Works (by Firebase) | the expiry is **not tested** |
| Slow start, no connection | A signed-in device opens after at most 4 s even with no profile yet ([identity.js:13](../core/identity/identity.js)) | Works | `identity.test.js` |

## 7. Delete account

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Request | Settings → Privacy and data → Delete account → confirm. Deletes after **14 days** (stop any time), or at once with a sign-in from the last 10 minutes ([functions/data-rights/deletion.js:12](../functions/data-rights/deletion.js), :36). Works with an unconfirmed email | Works | `functions/test/data-rights.test.js` |
| What is deleted | The whole `users/{uid}` tree, the person's files and sealed skin photos, Skin community posts, circles they own or joined, server records by uid (bank, health links, billing links, helpers, calendar and Strava tokens …, :14-15), limits, entitlements, and last the Firebase Auth account (:66-76). A web plan is cancelled in Paddle first; a store plan must be cancelled in the store (the app says so) | Works | `data-rights.test.js`, `deletion-oldhub.test.js` |
| Kept on purpose | Reports about other people's content; billing events without personal fields (400 days); a tombstone with no personal data (30 days) | Works | `data-rights.test.js` |
| Household owner vs partner | The same for both: the person leaves the household first ([functions/sharing/household.js:85](../functions/sharing/household.js) `detach`). The other member keeps the household and its shared lists; if the starter left, the "starter decides" rule falls away (firestore.rules `householdMay`). Shared household items the deleted person added **stay** with the household (stamped with their user id). The last member out deletes the household | Works | `functions/test/sharing.test.js` |
| The data export first | Delete account first asks "Download your data first?": **Download my data** starts the export and stops there; **Continue to delete** (or Escape) goes on to the final "Delete account?" question ([features/settings/delete-offer.js](../features/settings/delete-offer.js), [features/settings/page.js](../features/settings/page.js) `run`). Stopping a deletion asks nothing | **Fixed today** | `features/settings/delete-offer.test.js`, `tools/test/delete-offer.js` (390, 1440) |
| Old Hub login | Refused while the shared old login still holds old-Hub data | Works | `deletion-oldhub.test.js` |

## 8. Household and the partner

| Flow | What happens | Status | How it's tested |
|---|---|---|---|
| Invite | Settings → Sharing → Invite someone: an 8-character code, 24 hours, one use, a household of 2 at most, invites limited per day ([household.js:61](../functions/sharing/household.js)) | Works | `sharing.test.js`, `identity.test.js` |
| Join | Type the code. 5 wrong codes in an hour lock joining for an hour ([functions/sharing/invites.js:21-26](../functions/sharing/invites.js)). A person who blocked the inviter cannot join | Works | `sharing.test.js` |
| Leave, remove | Both wait 8 seconds with Undo ([features/today/settings-account.js](../features/today/settings-account.js) `later`), then the server removes the member; never need a confirmed email | Works | `sharing.test.js` |
| Owner (starter) leaves | The partner stays with the household; starter-only controls open to them; household plan grants end ([household.js:85-99](../functions/sharing/household.js)) | Works | `sharing.test.js` |
| Partner's view-only access | New partners see each shareable kind **view only** by default (`PARTNER_DEFAULT`, functions/config/sharing.js:10); the owner can switch an app to edit, or a kind off, or pause sharing 24 h. Some kinds are never shareable (skin photos and the sealed skin vault, pledges and their proofs, settings, reminders, your private plan; data/kinds.js `never`). Every partner edit is logged in the owner's history | Works | `test/rules/*` (emulator), `data/sharing-levels.test.js` |

## 9. Profile changes

| What | How | Status |
|---|---|---|
| Name | Settings → Account → Your name (saves on Done, Undo) | Works |
| Colour | Appearance → People colours | Works |
| Email | Re-authentication, a link to the new address, a notice with undo to the old one (section 5) | **Fixed today** |
| Password | Re-authentication; other devices signed out (section 5) | **Fixed today** |
| Date of birth / age band | **Cannot be changed** by the person: written once by the server (`ageBand`, `birthYear`; firestore.rules `users/{uid}` update allows only name and colour). A mistake is fixed by support | Works (by design) |

## 10. Safety of sign-in

| Topic | What happens | Status | How it's tested |
|---|---|---|---|
| Account enumeration (messages) | No message on sign-in or reset says whether an email exists (section 2, 3). Sign-up must refuse a taken address; its words also fit a typo | **Fixed today** | `auth-errors.test.js` |
| Email enumeration protection (Firebase) | When on, Firebase itself answers the same for unknown and wrong (`auth/invalid-credential`), sends reset emails only to real accounts without saying so, and turns off the old "which sign-in methods does this email have" lookup. New Firebase projects have it on; this one may predate that | **Owner setting** (step 13) | — |
| Password rules | 10+ characters in the app (sign-up, reset page, change password); the console's password policy adds Firebase's own enforcement | **Fixed today** + **Owner setting** | `auth-errors.test.js`, `identity.test.js`, `tools/test/auth-action.js` |
| Breached passwords | Not checked. Firebase has no breached-password check; it would mean a k-anonymity lookup (Have I Been Pwned) from the browser | **Not built** (decision) | — |
| 2-step sign-in (MFA) | None today. Bank linking stays off because the server demands a second factor for it | **Not built** (decided for after launch, see Decisions) | `functions/test/bank-status.test.js` |
| Passkeys | None | **Not built** (decided for after launch) | — |
| Google and Apple sign-in | None; email and password only (rule K-8) | **Not built** (decision) | — |

## 11. Phone number and one-time codes

**We do not collect a phone number**, anywhere. **Verification is a link in an email, not a one-time code.** Nothing in the app sends or
reads SMS. The options are in Decisions below.

## 12. Accessibility and password managers

| Topic | What happens | Status | How it's tested |
|---|---|---|---|
| Labels | Every field sits in its own label; the error line is `role="alert"`, and the email and password fields point to it (`aria-describedby`); the date of birth's spoken name now includes its visible label "Born" (WCAG 2.5.3) | **Fixed today** (describedby, Born) | `tools/test/auth-action.js` |
| Autofill | Sign-in: `username` + `current-password`; sign-up: `new-password` with `minlength` and `passwordrules` (Safari and Chrome then suggest a strong password that fits); date of birth `bday`; email `inputmode="email"`, no auto-capital or spell check. The reset page and the Account changes carry a hidden `username` with the account's email, so password managers save the new password to the right entry | **Fixed today** | `tools/test/auth-action.js`, `doors/account.test.js` |
| Size and contrast | 17 px body text, 52 px fields and buttons, 44 px links; no sideways scroll at 390 | Works | `tools/test/signin-soon.js`, `tools/test/auth-action.js` |

## 13. How data syncs

| Case | What happens | Where |
|---|---|---|
| Your own devices | Every device reads and writes Firestore directly and keeps a local copy (100 MB, all tabs share it). A change on one device reaches the others' open screens in about a second, live, no reload | [data/store/firestore-backend.js:7-11](../data/store/firestore-backend.js), :51-58 (`onSnapshot`) |
| Offline | The app opens from the local copy and works. Changes are queued on the device and sent when the connection is back; the app counts what is waiting ("pending") | [firestore-backend.js:69-70](../data/store/firestore-backend.js), [data/store/store.js:120-122](../data/store/store.js), [data/sync/sync.js:14](../data/sync/sync.js) |
| Conflicts | **Last write wins per field**, not per record: two devices changing different fields of the same item both keep their change. Same field: the later one to reach the server wins; `updatedBy`/`updatedAt` show who. Counters add up (`increment`), lists of ids merge (`arrayUnion`). One-record-per-day items (water, a workout) started offline on two devices merge rather than replace | [data/store/stamps.js:42-43](../data/store/stamps.js), [data/store/fieldops.js](../data/store/fieldops.js), [docs/DATA-MODEL.md](DATA-MODEL.md) §3.6 |
| What is kept | Deleting goes to a bin for 30 days (undo). A partner's change to your records also writes the old value into your edit history (30 days). A write the server refuses is kept and offered again ("resend or refusal") | [store.js:103-110](../data/store/store.js), [sync.js:60](../data/sync/sync.js), [functions/data-rights/purge.js](../functions/data-rights/purge.js) |
| Between household members | The partner sees each shared kind at the level you set: none, view, or edit (per app). The level is read live from your share settings, so a change (or Pause sharing) applies within about a second, and their open screens close what they may no longer see | [data/sharing-levels.js:39-50](../data/sharing-levels.js), [store.js:209](../data/store/store.js); firestore.rules (checks every request) |
| Shared household lists | Grocery, chores and shared to-dos live in the household, one copy for both, same live sync | firestore.rules `householdMay` |

## 14. Data we collect about a person

| Data | Where it lives | Why | Kept |
|---|---|---|---|
| Email, password (as a hash), email confirmed or not, account created and last sign-in times | Firebase Authentication | Sign-in | Until the account is deleted (deleted last) |
| Name and colour in the app | `users/{uid}` (`displayName`, `color`), copied to `households/{hid}/members/{uid}` | Shown to you and your partner | Until deleted, or until you leave (member copy) |
| Age band and birth year (never the full date) | `users/{uid}` (`ageBand`, `birthYear`); before the account exists, 30 minutes in `signupTickets/{hash of email}` | 18+ rule; the AI door's safety checks read it | Until deleted; the ticket is removed when used (TTL a day after expiry) |
| Household state | `users/{uid}` (`householdId`, `wasMember`) | Sharing; lets a former member back in while sign-up is closed | Until deleted |
| Consents (terms, privacy, not medical, health data, AI on/off), with legal version and time, and a log of the last 50 changes | `users/{uid}/account/consent` | Proof of consent (GDPR) | Until deleted |
| Sign-out-everywhere time; deletion request; export status | `users/{uid}/account/sessions`, `…/deletion`, `…/export` | The features themselves | Until deleted |
| Deletion tombstone (no personal data) | `deletions/{uid}` | Finish and prove the deletion | 30 days after (TTL) |
| Try counters (sign-up, invites, join lockout, other limits) | `limits/{uid}`; sign-up tries per IP in `ipLimits/{keyed hash of IP and day}` (HMAC with the server secret `LOG_SALT`, so it cannot be rebuilt by hashing every address; the same key for every `ipLimits/` counter, `functions/lib/limit.js` `ipKey`. **Owner:** `LOG_SALT` must be set in production; without it each function logs a startup WARNING, LAUNCH-READINESS OP-13) (was `limits/ip_…`, which never expired; moved today, [functions/account/account.js](../functions/account/account.js) `signupTicket`) | Stop abuse | `limits/{uid}` until deleted; `ipLimits` gone within 3 days (expiry at the end of its day + 1 hour, `lib/limit.js` `ipExpire`, then the TTL policy `ipLimits.expireAt`) |
| What you enter in the apps | `users/{uid}/{kind}/…`, household records, files in Storage | The app | Until you delete it (bin 30 days) or the account |
| Your partner's view of you | Share levels `users/{uid}/shares/*`, edit history `users/{uid}/changes/*` | Sharing | Shares until deleted; history 30 days |
| Invite codes (stored as a hash) | `invites/{hash}`: household, who made it, who used it | Joining | TTL after expiry |
| People without a login (a label, e.g. a child's first name) | `households/{hid}/people/*` | Chores | Until removed or the household ends |
| Plan and billing link | `entitlements/{uid}`, `billingLinks`; Paddle holds the payment details | Paid plans | Until deleted; billing events 400 days, no personal fields |
| Push device tokens | `users/{uid}/pushSubscriptions` | Notifications | Until turned off or deleted |
| Server logs | Cloud Logging: function, outcome, a keyed hash of the user id (never the id, email or what you typed) | Fixing faults | Cloud Logging's retention (default 30 days; **owner setting**) |
| Error reports from the app | `opsErrors` (scrubbed message, file:line, route name) | Fixing faults | TTL (RELEASE.md step 5) |
| Screen counts | `featureStats/{day}` by screen name only, no id, IP or cookie; off by the person's switch | Which screens are used | Aggregates only |
| App Check (reCAPTCHA) | Google checks the browser | Block abuse | Google's terms |

### Privacy policy (app/legal/privacy.html) against the code: the 10 mismatches, all fixed in the policy today

1. **Rate-limit and lockout records** (`limits/{uid}`, kept until the account is deleted) were not mentioned, nor the sign-up try counter per IP (now in `ipLimits/`, gone within three days; it used to sit in `limits/ip_…` with no expiry. Records left there from before today can be deleted by hand: Firestore console → `limits` → any document whose name starts with `ip_`).
2. **The sign-up ticket** (age band and birth year under a hash of the email, 30 minutes, before the account exists) is not mentioned.
3. **Consent log**: the policy says we keep "when you agreed"; we also keep each consent's legal version and a log of up to 50 changes, and the AI on/off history.
4. **Firebase Authentication's own records** (account created and last sign-in times, confirmed or not) are not listed.
5. **Your partner sees your name and colour** (the member record); the policy only says partners see "what you share".
6. **After deletion, shared household items you added stay** with the household (stamped with your user id); the policy says "your account, your data and your files are erased" without this exception.
7. **Server logs**: the keyed hash of the user id and the log retention period are not stated.
8. **The deletion tombstone** (30 days, no personal data) is not listed under "We keep a few things after deletion".
9. **Section 7, Export:** the note "the Settings screen for it is still to be added" is out of date: Export all my data is in Settings → Privacy and data.
10. **Changing your email**: the policy does not say that a notice goes to the old address (it is a safety feature; one line).

Each one is now said in the policy (sections 2, 4, 6, 7 and 10; Delete account also mentions the offer of a copy first). The log retention stays "[30 days, to confirm]" until the owner checks Cloud Logging. The lawyer still reviews the wording.

## 15. Decisions

**Decided (CEO, 2026-12-26):** no phone number; keep the email-link confirmation for launch; after launch add **optional** 2-step sign-in
with a **passkey or an authenticator app**, never SMS (BOARD.md AC-9).

The options that were weighed:

| Option | For | Against |
|---|---|---|
| Emailed 6-digit code instead of a link | Works when the email opens on another device | Needs our own code sender and checks (Firebase sends links only); same safety as a link |
| SMS code | Familiar | Costs per message, and SIM-swap attacks make it the weakest second step; needs a phone number (more personal data) |
| Authenticator app (TOTP) | Strong, free, Firebase supports it (needs the Identity Platform upgrade) | A setup step; lost phone needs recovery codes |
| Passkeys | Strongest and easiest (Face ID, fingerprint), no password to steal | Not native in Firebase Auth yet: needs a server piece of our own |

**Still open for the CEO:**

1. **Google and Apple sign-in.** Fewer passwords, faster sign-up. Apple's rule: an iPhone app that offers Google must also offer Apple.
   Changes rule K-8. Recommendation: add both before the iPhone app; not needed for the web launch.
2. **Breached-password check** at sign-up and reset (a private lookup against known leaked passwords; one more outside service in the
   policy). Recommendation: yes, after launch.
3. ~~Two small screens~~: built today at the lead's request (the unsent-changes question and "Download your data first?"); the design
   critic still reviews them (U-9).

## 16. What the owner sets in the console

[RELEASE-BROWSER.md](RELEASE-BROWSER.md) step 13: email enumeration protection on; the action URL (`https://<your site>/app/`); the password
policy (10 characters, enforce); the authorised domains (the live site, and the production domain when there is one); the email
templates' sender name. Until the action URL is set the links keep opening Firebase's own page, and everything still works.

## 17. How this was tested, and what was not

- Node: `core/identity/*.test.js` (auth-errors, adapters, identity), `doors/account.test.js`, `doors/backends.test.js`, the full node
  suite, `functions` tests.
- Browser (Playwright, offline harness, fake auth): `tools/test/signin.js`, `tools/test/signin-soon.js`, `tools/test/auth-action.js`
  (390 and 1440), `tools/test/signout-unsent.js`, `tools/test/delete-offer.js` (390 and 1440).
- Rules: the emulator run on GitHub (`--preset rules`).
- **Not tested:** anything against the real Firebase project (the action URL, Firebase's real error codes and throttles, the password
  policy, email enumeration protection, the old-address notice); the Account sheet's new rows in a real browser session (unit tests and a
  kit-styled render only; no design-critic review yet, rule U-9); token expiry while offline.
