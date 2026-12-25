// Every query the app can make must have its index in firestore.indexes.json. Firestore answers a missing one with `failed-precondition`,
// which the engines read as "nothing there": the list is silently empty. So the query shapes are checked here, two ways:
//   1. a scan of the source: every range filter or orderBy written in the app must be declared below (a new one fails until it is);
//   2. each declared shape, and every query the engines really make while loading, must be served by the index file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const INDEXES = JSON.parse(fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf8')).indexes.filter((i) => i.queryScope === 'COLLECTION');
const RANGE = new Set(['>', '>=', '<', '<=', '!=', 'not-in']);

// The composite index a query needs (null: the automatic single-field indexes serve it). `q.where` includes the store's deleted == false.
export function needed(q) {
  const order = q.orderBy || [], range = [...new Set(q.where.filter(([, op]) => RANGE.has(op)).map(([f]) => f))], eq = [...new Set(q.where.filter(([, op]) => !RANGE.has(op)).map(([f]) => f))];
  if (!range.length && !order.length) return null;
  const sorted = order.map(([f, d]) => [f, d === 'desc' ? 'DESCENDING' : 'ASCENDING']), dir = sorted.length ? sorted[sorted.length - 1][1] : 'ASCENDING';
  const tail = [...sorted, ...range.filter((f) => !order.some(([o]) => o === f)).map((f) => [f, dir])];
  return !eq.length && tail.length < 2 ? null : { eq, tail };
}
export const served = (kind, q) => { const n = needed(q); return !n || INDEXES.some((i) => i.collectionGroup === kind && i.fields.length === n.eq.length + n.tail.length
  && n.eq.every((f) => i.fields.slice(0, n.eq.length).some((x) => x.fieldPath === f)) && n.tail.every(([f, d], k) => i.fields[n.eq.length + k].fieldPath === f && i.fields[n.eq.length + k].order === d)); };
const shape = (where, o = {}) => ({ where: o.includeDeleted ? where : [...where, ['deleted', '==', false]], orderBy: o.orderBy });

// file -> the range reads in it, as [kind, field] (data/sync watches updatedAt on every synced kind)
const dated = (...kinds) => kinds.map((k) => [k, 'date']);
const DECLARED = {
  'data/sync/sync.js': [['(every synced kind)', 'updatedAt']],
  'engines/budget/cache.js': dated('transactions'),
  'engines/calendar/engine-more.js': [['events', 'start.date']],
  'engines/calendar/engine.js': [['events', 'start.date'], ['events', 'repeat.freq']],
  'engines/chores/engine-more.js': dated('choreLog'),
  'engines/chores/engine.js': dated('choreLog'),
  'engines/diet/engine-energy.js': dated('checkins'),
  'engines/diet/engine-library.js': dated('water', 'diary'),
  'engines/diet/engine-setup.js': dated('checkins'),
  'engines/diet/engine.js': dated('checkins'),
  'engines/diet/read.js': dated('diary'),
  'engines/grocery/engine.js': [['shopLines', 'week'], ['shopLines', 'boughtAt']],
  'engines/insights/adapters/index.js': [...dated('workouts', 'checkins', 'diary', 'water', 'choreLog', 'skinCheckins', 'skinDone', 'transactions'),
    ['shopLines', 'boughtAt'], ['focusSessions', 'startedAt'], ['tasks', 'doneAt'], ['events', 'start.date']],
  'engines/pledge/readers.js': dated('checkins', 'workouts', 'skinDone', 'choreLog', 'diary', 'water', 'cardio'),
  'engines/schedule/engine.js': [['blockDone', 'date'], ['blockDone', 'moveTo']],
  'engines/skin/engine-more.js': dated('skinDone'),
  'engines/skin/engine.js': dated('skinDone'),
  'engines/skin/read.js': dated('skinDone'),
  'engines/todo/engine.js': [['tasks', 'completedOn']],
  'engines/training/engine-tools.js': [...dated('checkins', 'workouts', 'cardio'), ['checkins', 'weight']],
  'engines/training/engine.js': [...dated('cardio'), ['checkins', 'weight']],
  'engines/training/read-goals.js': dated('checkins', 'workouts', 'cardio'),
  'engines/training/read-more.js': dated('checkins'),
  'engines/training/read.js': dated('workouts', 'cardio'),
  'engines/water/engine.js': dated('water'),
  'engines/water/friends.js': dated('water'),
  'engines/water/older.js': dated('water'),
  'features/chores/peek.js': dated('choreLog'),
  'features/today/day-cards.js': [['healthInbox', 'start']],
  'features/today/week-view.js': dated('diary'),          // Today's Week: the planned meals of the week
  'features/training/health.js': [['healthInbox', 'start']],
  'features/training/model-day.js': [['checkins', 'weight']],
  'features/water/peek.js': dated('water'),
};
const SYNC_KINDS = async () => Object.values((await import('../kinds.js')).KINDS).filter((k) => ['window', 'all'].includes(k.sync)).map((k) => k.kind);

function sources(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'test', 'check', 'vendor'].includes(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) sources(f, out); else if (/\.js$/.test(e.name) && !/\.test\.js$/.test(e.name)) out.push(f);
  }
  return out;
}
function scan() {
  const found = {};
  for (const top of ['engines', 'features', 'core', 'data', 'doors', 'app']) for (const f of sources(path.join(ROOT, top))) {
    const rel = path.relative(ROOT, f), src = fs.readFileSync(f, 'utf8'); if (rel === 'data/store/query.js') continue;
    const fields = [...src.matchAll(/\[\s*'([\w.]+)'\s*,\s*'(>|>=|<|<=|!=|not-in)'\s*,/g)].map((m) => m[1]);
    if (/orderBy:\s*\[\[/.test(src)) fields.push('orderBy');
    if (fields.length) found[rel] = [...new Set(fields)].sort();
  }
  return found;
}

test('every range filter and orderBy in the source is declared, and its index exists', async () => {
  const found = scan();
  assert.deepEqual(Object.fromEntries(Object.entries(found).sort()), Object.fromEntries(Object.entries(DECLARED).map(([f, l]) => [f, [...new Set(l.flatMap(([, field]) => field === 'weight' ? ['weight', 'orderBy'] : [field]))].sort()]).sort()),
    'a query changed: declare it in DECLARED and add its index in functions/scripts/make-indexes.js');
  const missing = [];
  for (const list of Object.values(DECLARED)) for (const [kind, field] of list) {
    if (field === 'updatedAt') { for (const k of await SYNC_KINDS()) if (!served(k, shape([['updatedAt', '>', 0]]))) missing.push(`${k} updatedAt`); continue; }
    const q = field === 'weight' ? shape([['weight', '>', 0]], { orderBy: [['date', 'desc']] }) : shape([[field, '>=', '']]);
    if (!served(kind, q)) missing.push(`${kind} ${field}`);
  }
  assert.deepEqual([...new Set(missing)], [], 'no index for: run node functions/scripts/make-indexes.js');
});

test('the checker notices a missing index', () => {
  assert.equal(served('events', shape([['start.date', '>=', '']])), true);
  assert.equal(served('events', shape([['nothing', '>=', '']])), false);
  assert.equal(served('events', shape([['date', '==', '']])), true);                                   // equality only: no composite index needed
});
