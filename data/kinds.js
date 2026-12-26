// The kind registry: where each kind lives, who may share it, how its id is made, how it syncs.
// Source of truth for the list: docs/DATA-MODEL.md §3.3 and docs/architecture/07-data-access.md §7.2, §7.8.
//   scope: U personal (users/{uid}/…), H household (households/{hid}/…), UH either (caller chooses)
//   share: S follows the owner's share level; never = never shareable; hh = household (both members, no levels);
//          ref = one named reader: the record says who may read it and firestore.rules checks that (pledgeProofShares only)
//   id:    random | fixed (one record per day or per plan: written with merge, never overwritten whole)
//   sync:  window | all | single (7.2)
const TABLE = `
workouts U S fixed window
cardio U S random window
checkins U S fixed window
water U S fixed window
trainingPlan U S fixed single
body U S fixed single
waterPlan U S fixed single
foods H hh random all
recipes UH S random all
meals U S random all
diary U S random window
goals U S fixed single
products H hh random all
pantry H hh fixed all
pantryMoves H hh fixed window
shopWeeks H hh fixed all
shopLines H hh random window
chores H hh random all
choreLog H hh random window
routines U S fixed single
blockDone U S fixed window
scheduleCategories U S fixed single
events UH S random all
occasions H hh random all
occasionCategories H hh random all
tasks UH S random all
taskLists UH S random all
taskTemplates U never random all
notes U S random all
lists UH S random all
listItems UH S random all
skinDone U S fixed window
skinProducts U S random all
skinCheckins U S random window
skinTracking U S fixed window
skinReviews U S fixed all
skinPlan U S fixed single
skinPhotos U never fixed all
skinVault U never fixed single
pledges U never random all
pledgeShares U S fixed all
pledgeProofs U never fixed all
pledgeProofShares U ref fixed all
alarms U S random all
clockLog U never random window
focusSessions U S random window
focusPresence H hh fixed all
dailyScores U S fixed window
transactions UH S random window
budgetCategories UH S random all
bills UH S random all
recurring UH S random all
debts UH S random all
accounts UH S random all
investments UH S random all
incomeSources UH S random all
taxReturns UH S fixed all
settings UH never fixed single
layouts U never fixed single
photos U never random all
automations U never fixed single
proposals U never random window
automationRuns U never random window
reminders U never random all
pushSubscriptions U never random all
changes U never random window
inbox U never random all
healthInbox U never random window
shares U never fixed single
private U never fixed single
personalPlan U never fixed single
`;

// Settings: personal (`clock`, `appearance`, ...) and household (`grocery`, `theme`), so UH (DATA-MODEL §3.3 Grocery, Pledge/clock/hub).
// Budget kinds are UH: household budget in `households/{hid}`, personal budget in `users/{uid}` (DATA-MODEL §3.3 Budget).
// listItems = one record per item of a Notes list (kind `lists` holds the head); healthInbox = what the health ingest function wrote (functions write, the person reads, marks imported, deletes; never shared).
// clockLog = Clock's history of alarms, timers and snoozes beyond the 200 kept on the device (personal, never shared).
// skinPhotos = sealed progress photos (the image bytes are in Storage `skinPhotos/{uid}/`); skinVault = the wrapped photo key and its recovery data (end-to-end: the server never holds the key). Both owner only, never shared.
// pledges = the owner's whole pledge records (notes, numbers, sources, prize photo): owner only. pledgeShares = one redacted record per shared pledge (id = the pledge id: status, streak, "A pledge" unless the owner shows names), the only Pledge data a partner reads; the partner's reply fields are written into it. It never holds a photo (review M3).
// pledgeProofs = the owner's proof photos, one record per pledge and day ({pledgeId}_{date}), the last 7 days only (review M4: never inside the pledge).
// pledgeProofShares = the one proof photo a pledge's agreed referee may see (id = the pledge id, `referee` names them): read by that person only.
// private = the AI key (never shared); personalPlan = the phased plan and personal values (docs/PLAN-DATA.md; owner only).

export const KINDS = Object.freeze(Object.fromEntries(TABLE.trim().split('\n').map((l) => {
  const [kind, scope, share, id, sync] = l.split(' ');
  return [kind, Object.freeze({ kind, scope, share, id, sync })];
})));

export const kindInfo = (kind) => KINDS[kind] || null;

// Kinds a person can share with their partner, with their level (DATA-MODEL §3.4).
export const SHAREABLE = Object.freeze(Object.values(KINDS).filter((k) => k.share === 'S').map((k) => k.kind));

// Collections that only Cloud Functions write (or that no client may touch). Not kinds: the store never opens them.
// path: where; who: who reads. Checked against firestore.rules, the tests and DATA-MODEL §5 by tools/check/rc-data.js.
export const SERVER_TABLE = `
account users/{uid}/account/{id} person
grants users/{uid}/grants/{grantee}__{kind} owner+grantee
circleRefs users/{uid}/circleRefs/{cid} person
busySlots users/{uid}/busySlots/{id} owner+grantee
households households/{hid}(/members,/people) members
circles circles/{cid}(/members,/changes) members
comments circles/{cid}/comments/{id} members
entitlements entitlements/{uid} functions
billingEvents billingEvents/{provider}_{eventId} functions
billingLinks billingLinks/{provider}_{linkId} functions
invites invites/{codeHash} functions
blocks blocks/{uid} functions
reports reports/{id} functions
limits limits/{uid} functions
jobs jobs/{id} functions
bankFeed users/{uid}/bankFeed/{id} person
userSecrets userSecrets/{uid} functions
bankItems bankItems/{id} functions
bankStates bankStates/{id} functions
healthTokens healthTokens/{hash} functions
healthLinks healthLinks/{provider}_{ref} functions
healthAccounts healthAccounts/{uid} functions
caches caches/{id} functions
idem idem/{key} functions
deletions deletions/{uid} functions
config config/flags functions
choreHelpers choreHelpers/{id} functions
skinShares skinShares/{id} functions
helperTicks helperTicks/{id} members
`;
export const SERVER_KINDS = Object.freeze(Object.fromEntries(SERVER_TABLE.trim().split('\n').map((l) => {
  const [kind, path, who] = l.split(' ');
  return [kind, Object.freeze({ kind, path, who })];
})));
