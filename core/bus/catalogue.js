// The event contract (docs/architecture/05-event-bus.md §5.5), as data.
// Each line: type : required data keys (comma separated; "?" suffix = optional).
// Adding an event means adding a line here and updating page 5 (rule O-1).
// Payloads carry ids and numbers only; tx.added has no amount, voice.heard no text (5.2).
const LINES = `
session.changed: uid
household.changed: hid, partnerUid
profile.changed: uid
share.changed: owner, kind, level
viewing.changed: uid
inbox.received: id, type
settings.changed: area, keys
locale.changed: language, units, currency, weekStart
entitlement.changed: plan, status
flags.changed: names
app.updateRequired: minVersion
sync.status: online, pendingCount
sync.failed: actionId, step, reason
sync.caughtUp: kind
history.added: changeId, kind, docId, by
history.undone: changeId, kind, docId, by
backup.exported: counts
backup.imported: counts
account.deletionRequested:
route.changed: door, screen
app.visible:
app.hidden:
layout.sizeChanged: size
layout.changed: size
media.uploaded: path
media.removed: path
bus.loop: type, chain
time.dayChanged: date
time.zoneChanged: from, to
routine.changed: weekday
block.ticked: date, blockId, done, source
event.saved: ref
event.removed: ref
agenda.changed: dates
tick.changed: ref, done, by, source
reminder.scheduled: ref, fireAt
reminder.fired: ref
push.statusChanged: door, on
alarm.fired: id
timer.done: id
focus.ended: minutes, source
weather.updated: place
product.saved: productId
pantry.moved: productId, delta, reason
stock.low: productId
shop.lineAdded: lineId, productId
shop.lineBought: lineId, productId
shop.weekCompleted: week, actual
meal.logged: diaryId, date, mealId
meal.skipped: diaryId, date, mealId
recipe.saved: recipeId
nutrition.goalsChanged:
checkin.saved: date
water.logged: date, ml, totalMl
body.statsChanged:
workout.saved: date, dayKey
workout.finished: date, durationSec
cardio.saved: id, date
training.planChanged:
skin.stepTicked: date, stepId
skin.productLow: skinProductId
skin.reviewSaved: kind, period
task.added: ref
task.done: ref
task.reopened: ref
task.handedOver: ref, to
note.saved: ref
checklist.changed: ref
chore.done: choreId, date
chore.undone: choreId, date
chore.passed: choreId
chore.snoozed: choreId
tx.added: scope
bill.paid: billId
bill.unpaid: billId
budget.exceeded: categoryId
pledge.dayMarked: pledgeId, date
pledge.completed: pledgeId, date
pledge.failed: pledgeId, date
pledge.claimed: pledgeId, date?
pledge.restDay: pledgeId, date
streak.changed: kind, days
insights.updated: date
ai.proposed: task, source
ai.capped: resetsAt
ai.failed: task, reason
command.ran: name, ok
voice.heard:
automation.ran: ruleId, ref
automation.proposed: ruleId, proposalId
automation.undone: runId
automation.modeChanged: ruleId, mode
bill.due: billId
occasion.upcoming: id, date
block.missed: date, blockId
day.shapeChanged: date, wake, sleep
mealPlan.changed: from, to
chore.cantDo: ref, reason
chore.assigned: choreId, to
task.cantDo:
budget.foodLimitChanged: limit
invite.changed: ref
occasions.changed: id
focus.requested: title?, label?, minutes?, blockId?, eventId?, taskId?, from?
notes.changed: refs, source
lists.reset: ref, count?
alarm.snoozed: id, minutes
focus.started: source?
cook.step: text, recipeId?
trip.changed:
day.offChanged: date?
skin.planChanged:
skin.nightSaved: date
`;

// Events every late listener receives once with the current value (5.3 rule 7).
export const STICKY = new Set(['session.changed', 'household.changed', 'entitlement.changed', 'locale.changed', 'sync.status']);

export const CATALOGUE = new Map();
for (const line of LINES.trim().split('\n')) {
  const [type, keys] = line.split(':'), all = keys.split(',').map((k) => k.trim()).filter(Boolean);
  // a trailing "?" marks an optional field: it may be left out but is still part of the contract
  CATALOGUE.set(type.trim(), { v: 1, keys: all.map((k) => k.replace(/\?$/, '')), optional: all.filter((k) => k.endsWith('?')).map((k) => k.slice(0, -1)) });
}
// Generic "<kind>.changed" emitted by Data for every kind.
export const KIND_CHANGED = { v: 1, keys: ['refs', 'source'] };

export const MAX_PAYLOAD_BYTES = 1024;

export function specFor(type) {
  return CATALOGUE.get(type) || (type.endsWith('.changed') ? KIND_CHANGED : null);
}

// Returns an error string, or null when the payload fits the contract.
// A name like `settings.changed` or `occasions.changed` is both a kind (Data emits the generic {refs, source} for every write) and an event of its own
// ({area, keys}, {id}); either shape is valid.
export function check(type, data) {
  let spec = specFor(type);
  if (type.endsWith('.changed') && data && typeof data === 'object' && 'refs' in data) spec = KIND_CHANGED;
  if (!spec) return `unknown event type "${type}" (add it to core/bus/catalogue.js and page 5)`;
  if (data === null || typeof data !== 'object') return 'data must be an object';
  for (const k of Object.keys(data)) if (!spec.keys.includes(k)) return `field "${k}" is not in the contract of ${type}`;
  for (const k of spec.keys) if (!(k in data) && !(spec.optional || []).includes(k)) return `missing field "${k}" for ${type}`;
  if (JSON.stringify(data).length > MAX_PAYLOAD_BYTES) return `payload of ${type} is over 1 KB`;
  return null;
}
