// Settings → Sharing: what the other person may do (CEO 2026-12-22). One level for every app, view only or full edit, with an optional list to set apps one
// by one. It is written to my share records (users/{me}/shares/{kind}); firestore.rules reads them on every request, so a change holds at once.
import { APP_KINDS, readChoice, choiceShares } from '../../data/sharing-choice.js';
import { esc, say, head, list, sw, seg, note } from './settings-ui.js';

const NAMES = { today: 'Today', training: 'Training', diet: 'Diet', water: 'Water', skin: 'Skin', schedule: 'Schedule', calendar: 'Calendar', clock: 'Clock', todo: 'To-Do', notes: 'Notes', pledge: 'Pledge', budget: 'Budget', grocery: 'Grocery list', chores: 'Chores' };
const ORDER = ['grocery', 'chores', 'todo', 'calendar', 'schedule', 'notes', 'training', 'diet', 'water', 'skin', 'budget', 'clock', 'pledge', 'today'];
const LEVELS = [['view', 'View only'], ['edit', 'Full edit']];

export async function readShares(store, uid) { return (await store.query('shares', [], uid ? { owner: uid } : {})).filter((d) => !d.deleted); }
export async function writeChoice(store, uid, choice) {
  const existing = await readShares(store, uid), have = new Set(existing.map((s) => s.kind || s.id));
  const ops = choiceShares(uid, choice, existing).map(({ kind, level, all, own }) => (have.has(kind) ? { op: 'update', ref: { kind: 'shares', id: kind, owner: uid }, fields: { level, all, own } } : { op: 'create', kind: 'shares', id: kind, owner: uid, data: { level, all, own } }));
  if (ops.length) await store.batch(ops);       // one change, saved together
}

// The block on the Sharing sheet. other: the partner's name; starter: they started the household, so the shared lists are always theirs to change.
export function sharingBlock({ other, choice, each, starter, tick = true }) {
  const n = Object.keys(choice.apps).length, who = esc(other);
  return head(`What ${other} can do`) + seg(`What ${other} can do in every app`, LEVELS, choice.all, 's.all') +
    note((choice.all === 'edit' ? `${other} can add, change, tick and delete in every app, the Grocery list and Chores included.` : `${other} can look, but not add, tick or delete. This covers every app, the Grocery list and Chores.`) + (n ? ` ${n === 1 ? 'One app is' : n + ' apps are'} set differently.` : '')) +
    (starter ? note(`${other} started the household, so they can always change the Grocery list and Chores.`) : '') +
    (starter ? '' : list(sw(`Let ${who} tick tasks given to them`, 'Shared tasks, even with view only', 's.tick', tick))) +
    list(sw('Choose app by app', '', 's.each', each)) +
    (each ? ORDER.filter((a) => APP_KINDS[a] && !(starter && (a === 'grocery' || a === 'chores'))).map((a) => `<p class="wsub" data-app="${a}">${esc(NAMES[a])}</p>` + seg(`${NAMES[a]}: what ${who} can do`, [['all', 'Same'], ...LEVELS], choice.apps[a] || 'all', `s.app|${a}`)).join('') : '');
}

export const tickOn = (shares) => !shares.some((s) => (s.kind || s.id) === 'tasks' && s.assigneeTick === false);
export async function setTick(store, uid, on) {
  const have = (await readShares(store, uid)).some((s) => (s.kind || s.id) === 'tasks');
  await (have ? store.update({ kind: 'shares', id: 'tasks', owner: uid }, { assigneeTick: on }) : store.create('shares', { level: 'view', assigneeTick: on }, { id: 'tasks', owner: uid }));
}

// one change on the sheet: saved at once, with Undo
export async function change(store, uid, key, value, s) {
  const was = readChoice(await readShares(store, uid)); let next, what;
  if (key === 's.all') { if (value === was.all) return; next = { all: value, apps: was.apps }; what = value === 'edit' ? 'Full edit for all apps' : 'View only for all apps'; }
  else {
    const i = value.indexOf('|'), app = value.slice(0, i), level = value.slice(i + 1), apps = { ...was.apps };
    if ((apps[app] || 'all') === level) return;
    if (level === 'all') delete apps[app]; else apps[app] = level;
    next = { all: was.all, apps }; what = `${NAMES[app]}: ${level === 'all' ? 'same as all apps' : level === 'edit' ? 'full edit' : 'view only'}`;
  }
  await writeChoice(store, uid, next);
  say(what, async () => { await writeChoice(store, uid, was); s.draw(); });
}
