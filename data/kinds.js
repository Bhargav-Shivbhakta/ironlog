// The kind registry: where each kind lives, who may share it, how its id is made, how it syncs.
// Source of truth for the list: docs/DATA-MODEL.md §3.3 and docs/architecture/07-data-access.md §7.2, §7.8.
//   scope: U personal (users/{uid}/…), H household (households/{hid}/…), UH either (caller chooses)
//   share: S follows the owner's share level; never = never shareable; hh = household (both members, no levels)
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
skinDone U S fixed window
skinProducts U S random all
skinCheckins U S random window
skinTracking U S fixed window
skinReviews U S fixed all
skinPlan U S fixed single
pledges U S random all
alarms U S random all
focusSessions U S random window
dailyScores U S fixed window
transactions UH S random window
budgetCategories UH S random all
bills UH S random all
recurring UH S random all
debts U S random all
accounts U S random all
investments U S random all
incomeSources U S random all
taxReturns U S fixed all
settings U never fixed single
layouts U never fixed single
photos U never random all
automations U never fixed single
reminders U never random all
pushSubscriptions U never random all
changes U never random window
inbox U never random all
shares U never fixed single
`;

export const KINDS = Object.freeze(Object.fromEntries(TABLE.trim().split('\n').map((l) => {
  const [kind, scope, share, id, sync] = l.split(' ');
  return [kind, Object.freeze({ kind, scope, share, id, sync })];
})));

export const kindInfo = (kind) => KINDS[kind] || null;

// Kinds a person can share with their partner, with their level (DATA-MODEL §3.4).
export const SHAREABLE = Object.freeze(Object.values(KINDS).filter((k) => k.share === 'S').map((k) => k.kind));
