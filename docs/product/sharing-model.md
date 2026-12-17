# Sharing model: one idea for every app

Date 2026-12-17. Requirement: `ceo-requests-2026-12-17.md` ("Sharing inside one app"). Builds on the household levels in `DATA-MODEL.md` §3.2 and §3.4 and the rules in §3.5 (`tools/data/firestore.rules`, draft). Proposal for approval. Nothing here is built.

## 1. The idea in five lines

1. **Household sharing stays as it is.** Two people, one household, per kind: Not shared / Can view / Can view and edit.
2. **Anyone can also share one app, or one thing in an app, with a few people.** We call that a **circle**: 2 to 5 people, including you. A buddy is a circle of 2.
3. **A circle has roles, not switches.** Owner, Editor, Viewer, Coach. A role is a ready-made set of per-kind levels, so you pick a person and a role, and you see what they will see before you send the invite.
4. **Privacy by default.** A circle sees only what you put in it. Weight, money, health notes, photos and settings stay out unless you add them by name.
5. **One set of functions and one rule shape for all apps.** Training, Diet, To-Do, Notes, Calendar, Chores and the rest use the same invite, leave, remove and delete.

## 2. Words used in the app

| Word | Meaning |
|---|---|
| Household | The two logins that share the default levels. Existing. |
| Circle | A named group of 2 to 5 people sharing something inside **one app**. |
| Owner | Made the circle. Can add, remove, change roles, close it. Always sees everything in it. |
| Editor | Can add, change and tick things in the circle. |
| Viewer | Can see, not change. |
| Coach | A Viewer who can also **set the plan**: write the plan kinds (for example workouts in Training), leave comments. Shown as **Trainer** in Training, **Coach** elsewhere. Not verified by us. |

Shown to the person as plain sentences: "Sam can see your workouts and set your plan. Sam cannot see your weight or photos."

## 3. What a circle can share, by app

Two shapes of sharing, chosen by the kind of thing shared.

- **Shape A, your data stays yours.** You grant a person access to some of your own kinds (workouts, plan, diary). Used when the data is about **you**: Training, Diet, Skin, Pledge, Clock focus.
- **Shape B, a shared space.** The circle owns a list, a calendar or a plan, and members work in it. Used when the thing is **made together**: a shared list, a group calendar, a chores rota, a trip list.

| App | Buddy (2) | Group (up to 5) | Coach / other role | Shape |
|---|---|---|---|---|
| Training | Work out together: see each other's sessions and streaks, optional shared session | Group streak and weekly goal, no weights | **Trainer** sees workouts and sets the plan | A |
| Diet | See each other's daily summary (calories, protein, adherence), not photos or weight | None at launch | **Coach** sees the summary and *proposes* targets; the person accepts | A |
| To-Do | One shared list with a friend or parent | A group list (trip, flat, project) | Editor on a plan list | B |
| Notes and lists | A shared list | A shared list or note | none | B |
| Schedule | View my day, or busy only | Share one category (study group) | **Coach** can add a block, you can remove it | A (busy-only: A with a derived kind) |
| Calendar | Shared calendar of 2 | Group calendar with RSVP | **Coach** adds sessions | B |
| Chores | Shared rota with a friend | A flat or family of up to 5 (**fits well**: more than two people) | none | B |
| Grocery | Shared list | Shared list per flat | none | B |
| Pledge | Accountability buddy sees check-ins | Group challenge | **Coach** sees progress | A |
| Clock | Focus together | Focus room (who is focusing, total minutes) | none | A |
| Skin | Not at launch | No | No | none (very private) |
| Budget | Household only. Group expense splitting is a separate feature, later | No | No (no advisor role at launch) | none |

## 4. What each role can see and do

Roles are templates. The list of kinds is from `DATA-MODEL.md` §3.4. "Own data" means Shape A.

| | Owner | Editor | Viewer | Coach |
|---|---|---|---|---|
| **Training** (`workouts`, `cardio`) | all | log a set or a session for you (buddy only, off by default) | see sessions, PRs, streaks | see |
| `trainingPlan` | all | change | see | **change** (swap a day, add or remove an exercise) |
| `checkins`, `body` (weight, sleep, steps) | all | no | **no, unless the owner adds it** | see only if the owner adds it by name |
| `water`, `waterPlan` | all | no | no | no |
| **Diet** `diary` | all | no | summary only | summary only |
| `goals` (targets) | all | no | no | **propose** to the owner's inbox; the owner accepts. Health limits (G-5) are enforced when accepted |
| **Shape B** list, calendar, rota | all | add, change, tick, delete (soft) | see | same as Editor, plus comments |
| Comments | yes | yes | no | yes |
| Invite others | yes | only if the owner turns on "Editors can invite" (groups) | no | no |
| Remove a member, change a role | yes | no | no | no |
| Photos, `private`, `settings`, `layouts`, `pushSubscriptions`, `reminders`, `automations` | never shared with anyone (same as today) | never | never | never |

Rules that never bend:

- A coach's changes are **stamped and written to the owner's edit history**, and the owner can **Undo** them for 30 days (same mechanism as partner edits, §3.4 "Edit history and undo").
- A coach role does not mean a verified professional. The app says so on the invite screen and in the privacy text. No medical advice (G-5, App Store 1.4.1).
- Payments between a coach and a client are **not handled by us** at launch. See `app-store-readiness.md` (3.1.1, 3.1.3(d)) before that changes.
- A person can be in at most 5 circles per app and 10 in total (cost and abuse limit). Open question below.
- Only people 16 and over can join a circle (`PRODUCT.md` age line). A child in the household is a "person without a login" and is never in a circle.

## 5. The life of a circle

### Invite

1. The owner picks the app, what to share (the role template), and the role.
2. A **preview screen** shows exactly what the person will see and not see, with a **See what they will see** button (view-as).
3. The app makes an invite code (link, text or QR), valid **72 hours**, single use, tied to a role. We never read contacts and never send email ourselves; the owner shares the link with the phone's share sheet (App Store 5.1.2(iv), (v)).
4. The invited person must have an account. Before they accept, they see: who invited them, which app, the role, what they will see, and that the owner can see their name and picture.
5. The owner gets "Sam joined". Nobody gets "Sam looked at it".

Limits (copy the household's): 5 invites per owner per day; 5 failed code tries per person per hour, then a 1 h lock; max 5 members per circle; unused invites are revoked when the circle closes.

### Leave

- Any member leaves in two taps; the owner is told "Sam left". Their access ends **at once** (the grant or membership is deleted by a function; the rules check it on every request).
- Things they added to a shared space (Shape B) **stay** with the circle, with their name, because a list with holes is useless. On the leave screen they can tick **"Delete what I added"**.
- In Shape A their view of your data ends and nothing of theirs remains in your space except edit-history entries (which you own).

### Remove

- The owner removes a member, or changes a role down, in two taps with one confirm. Effect is immediate. The member sees "You no longer have access to {circle}", with no reason.
- The owner can **Block** a person: they cannot be invited again, and cannot invite the owner.

### Close or transfer

- The owner can **close** the circle (everyone loses access, 14 days to export what they can see), or **transfer** it to an Editor (Shape B).
- If the owner **deletes their account**, a Shape A circle simply ends. A Shape B circle is offered to the Editors for 14 days: first to accept becomes owner; otherwise it is deleted.

### Account deletion by a member

Deleting your account removes you from every circle, deletes what you created in shared spaces (**App Store requires that user-generated content shared with others is deleted too**, see the account deletion page in `app-store-readiness.md`), and removes the edit-history entries about you from other people's space after 30 days. Anything you must be able to keep for the law is listed in the privacy policy.

### Report and block

Any member can **Report** a person or an item. The report goes to a support queue with a published contact. Anyone can **Block** a person (App Store 1.2: a way to report content, to block abusive users, and published contact details; filtering of objectionable material for UGC; recommend no photos or free-form chat in circles at launch, which keeps the exposure low).

## 6. Privacy and safety

- **No discovery.** There is no way to search for a person. Only a code you hand over.
- **Names only.** Members see each other's display name and colour. Never email, never other circles, never other apps.
- **No tracking of views.** No "seen" marks. The owner sees only joins, leaves and changes.
- **Pause sharing.** One button on Today and in Settings → Sharing sets every grant to off for 24 hours (and Undo). A list of **everything shared, with whom, with what role**, with a Stop button on each.
- **Sensitive kinds are opt-in by name.** Weight, check-ins, progress photos, money: the owner must add them one by one, with a warning each time.
- **Push text** stays generic. "Sam changed your plan", not the exercise.
- **Health data from a device** (Apple Health, see the CEO's bridge) is never passed to a circle by default, and never used for ads (App Store 5.1.3, 5.1.2(vi)).
- **Edits by others are always visible** to the owner (history) and can be undone.
- **Household first.** If the same person is both your household partner and a circle member, they get the **higher** of the two (rules are OR). The Sharing screen shows the effective access so there are no surprises.

## 7. How it maps to Firestore

Existing structures stay unchanged (`users/{uid}/shares/{kind}`, `households/…`, `invites/…`, `changes`, `inbox`). New structures are added. All names are proposals for the data engineer.

### 7.1 Shape A, grants on your own data

```
users/{owner}/grants/{grantee}__{kind}   { owner, grantee, circleId, role, level: 'view'|'edit', createdAt }
```

- Written **only by Cloud Functions** when an invite is accepted, a role changes or a person leaves or is removed. The owner may lower `level` directly (update `level` only, never above the role template).
- **Read rule for `users/{owner}/{kind}/{id}`**: add one more allow: `get(grants/{me}__{kind}).data.level in ['view','edit']`. **One `get`**, cheaper than the household partner check (4 calls). A missing document means no access (it fails closed, as today).
- **Write rule** for `edit`: same history rule as partners (a `changes` entry in the same batch, stamped by the writer). Estimated 3 calls per record write and 2 for its entry; a batch of record plus entry is about 5 (limit 20). To be confirmed by the rules tests.
- **Kinds that can be granted** = the existing shareable list (§3.4) **minus** anything not shareable. `body`, `checkins`, `photos` need a separate explicit grant, never part of a default role.
- **Busy only** (Schedule and Calendar): a derived kind `busySlots` (`{start, end}` only, no title), rebuilt by a function from `events` and `routines`. A grant of `busySlots: view` shows free and busy and nothing else. Privacy is by construction, not by hiding fields.
- **Proposals** (Diet goals from a Coach): the coach writes `users/{owner}/inbox/{id}` with a new `type: 'proposal'`, an allowed kind and the new values; the owner accepts and the app writes the real record through the normal guardrails (G-5). This reuses the inbox rules (§3.4) and avoids rules that would have to know calorie limits.
- Revocation = delete the grant documents. No cached access remains because the rules read on every request.

### 7.2 Shape B, a shared space

```
circles/{cid}                         { app, name, ownerUid, maxMembers: 5, state: 'active'|'closing', createdAt }
circles/{cid}/members/{uid}           { uid, role: 'owner'|'editor'|'viewer'|'coach', displayName, color, joinedAt }
circles/{cid}/{kind}/{id}             the shared records (list items, events, rota), same stamps as household records
circles/{cid}/changes/{id}            edit history, 30 days, same shape as `changes`
invites/{codeHash}                    existing collection; add { type: 'circle', cid, role }
users/{uid}/circleRefs/{cid}          { app, name, role }   "my circles" list, written by functions
```

- **Read:** `get(circles/{cid}/members/{me})` exists. **Write:** the same member document has role `owner` or `editor` (or `coach` in a plan kind). `viewer` reads only.
- Records are stamped like household records (`createdBy`, `updatedBy`, times = `request.time`). A hard delete is owner only; others soft delete.
- Members cannot write the `members` documents, the `circles` document or `invites`. Everything goes through functions, as for the household (§3.2.1).
- One `get` per request. A large circle is capped at 5, so listeners stay few: at most 5 members × their lists.

### 7.3 Cloud Functions to add (same style as §3.2.1)

| Function | Caller | What it does |
|---|---|---|
| `createCircle(app, name, template)` | signed-in, 16+ | Creates the circle and the owner member; applies the template |
| `createCircleInvite(cid, role)` | owner (editor if allowed) | Code, 72 h, hash only stored, rate limits |
| `acceptCircleInvite(code)` | signed-in, 16+ | Transaction: checks, adds member or writes Shape A grants, adds `circleRefs` |
| `changeCircleRole(cid, uid, role)` | owner | Updates member or grants |
| `leaveCircle(cid)` / `removeCircleMember(cid, uid)` | member / owner | Deletes membership or grants; optional "delete what I added" |
| `closeCircle(cid)` / `transferCircle(cid, uid)` | owner | As above; 14 days to export |
| `blockUser(uid)` / `reportItem(...)` | signed-in | Block list per user (admin-only collection); queue for support |
| `deleteAccount()` | self | Leaves every circle, deletes created shared content, revokes tokens (including Sign in with Apple) |

### 7.4 Rules tests to add

Stranger cannot read or write; Viewer cannot write; Coach can write plan kinds only; a grant cannot be created from the client; revoked access fails at once; grant for `workouts` does not open `body`; busy-only sees no titles; leaving removes access; a history entry is required for every grantee write; limit of 5 members cannot be exceeded by two simultaneous accepts (transaction); blocked users cannot accept.

## 8. How it looks (UI rules)

- One place: **Settings → Sharing** lists household levels, then each circle, each with its role and a Stop button.
- Inside an app: a small **people chip** in the header ("You and 2 others"). Tap opens the circle sheet: members, roles, invite, leave.
- Role names are plain: **Can see**, **Can edit**, **Can set the plan** (Coach). Technical words never appear.
- Every invite starts with the preview and the **See what they will see** button.
- No arrow controls, real icons, large text, as in `DESIGN.md`.

## 9. Order of work

1. Shape B for **lists and Chores** (To-Do, Notes, Grocery, Chores): fits the household already, little privacy risk, proves the invite, leave and delete.
2. Shape A for **Training**: buddy (view) and **Trainer** (plan). This is the CEO's example.
3. **Busy only** for Schedule and Calendar; group calendar with RSVP.
4. Pledge buddy, Clock focus room, Diet summary and Coach proposals.
5. Report and block queue and the support page **before** step 1 ships to anyone outside the household (App Store 1.2; GDPR).

## 10. Open questions for the CEO

1. Does a person invited into a circle have to own the app? I recommend **no**: the owner's purchase covers up to 5 people for that circle, like the "basic version still works" rule in `PRODUCT.md`.
2. Is "Trainer" only a role inside Training, or do you want a trainer who sees Training and Diet together (two circles at once, or one "Coach" circle across apps)? I recommend one circle per app to keep privacy simple.
3. Group size 5 is a limit for cost and abuse. Is 5 right, and is 10 circles in total enough?
