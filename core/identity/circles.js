// Circles as a DATA SHAPE ONLY (docs/product/sharing-model.md). Nothing here reads or writes the database, sends an
// invite or enforces a rule: it defines the record shapes, the role templates and the checks the functions and rules will
// reuse. Household sharing (two people) is unchanged and lives in data/sharing-levels.js.
import { effective } from '../../data/sharing-levels.js';
import { kindInfo } from '../../data/kinds.js';

export const MAX_MEMBERS = 5, MAX_PER_APP = 5, MAX_TOTAL = 10, MIN_AGE = 16, INVITE_HOURS = 72;
const SENSITIVE = ['checkins', 'body', 'water', 'waterPlan'];            // opt-in by name, with a warning each time
// Per app: shape A (your data stays yours) or B (a shared space), the kinds it shares, plan kinds a coach may change.
const APPS = {
  training: { shape: 'A', kinds: ['workouts', 'cardio'], plan: ['trainingPlan'], sensitive: SENSITIVE, coach: 'Trainer' },
  diet: { shape: 'A', kinds: ['diary'], summaryOnly: ['diary'], propose: ['goals'], sensitive: [], coach: 'Coach' },
  schedule: { shape: 'A', kinds: ['routines', 'blockDone'], plan: ['routines'], sensitive: [], coach: 'Coach' },
  pledge: { shape: 'A', kinds: ['pledgeShares'], sensitive: [], coach: 'Coach' },
  clock: { shape: 'A', kinds: ['focusSessions'], sensitive: [] },
  todo: { shape: 'B', kinds: ['tasks'] }, notes: { shape: 'B', kinds: ['lists', 'listItems', 'notes'] }, calendar: { shape: 'B', kinds: ['events'], coach: 'Coach' },
  chores: { shape: 'B', kinds: ['choreLog'] }, grocery: { shape: 'B', kinds: ['shopLines'] },
  water: { shape: 'B', kinds: ['comments'] },     // water friends: percent of goal and pokes only
};
const NOT_SHAREABLE = ['skin', 'budget'];
export const ROLES = ['owner', 'editor', 'viewer', 'coach'];

const app = (name) => {
  if (NOT_SHAREABLE.includes(name)) throw new Error(`${name} is not shareable in circles (very private)`);
  if (!APPS[name]) throw new Error(`unknown app "${name}"`);
  return APPS[name];
};
export const roleLabel = (name, role) => (role === 'coach' ? app(name).coach || 'Coach' : role[0].toUpperCase() + role.slice(1));

// {id, app, name, shape, ownerUid, members:[{uid, role, joinedAt}], editorsCanInvite, blocked:[uid], createdAt, v}
export function createCircle({ id, app: name, name: title, ownerUid, now }) {
  const a = app(name);
  return { id, app: name, name: title, shape: a.shape, ownerUid, members: [{ uid: ownerUid, role: 'owner', joinedAt: now }], editorsCanInvite: false, blocked: [], createdAt: now, v: 1 };
}
export function addMember(c, uid, role, now) {
  const a = app(c.app);
  if (!ROLES.includes(role) || role === 'owner') throw new Error(`role "${role}" cannot be given by invite`);
  if (role === 'coach' && !a.coach) throw new Error(`${c.app} has no coach role`);
  if (c.members.some((m) => m.uid === uid)) throw new Error('already a member');
  if (c.blocked.includes(uid)) throw new Error('this person is blocked');
  if (c.members.length >= MAX_MEMBERS) throw new Error(`a circle has at most ${MAX_MEMBERS} people`);
  return { ...c, members: [...c.members, { uid, role, joinedAt: now }] };
}
export function removeMember(c, by, uid) {
  const m = c.members.find((x) => x.uid === uid); if (!m) throw new Error('not a member');
  if (by !== uid && by !== c.ownerUid) throw new Error('only the owner can remove someone');
  if (uid === c.ownerUid) throw new Error('the owner cannot leave: close or transfer the circle');
  return { ...c, members: c.members.filter((x) => x.uid !== uid) };
}
export function changeRole(c, by, uid, role) {
  if (by !== c.ownerUid) throw new Error('only the owner can change a role');
  if (role === 'owner' || !ROLES.includes(role)) throw new Error('role must be editor, viewer or coach');
  if (role === 'coach' && !app(c.app).coach) throw new Error(`${c.app} has no coach role`);
  return { ...c, members: c.members.map((m) => (m.uid === uid ? { ...m, role } : m)) };
}

// What a role gets, as per-kind levels in the same vocabulary as household sharing (none | view | edit).
// mode 'summary' = totals only; mode 'propose' = may leave a proposal in the owner's inbox, writes nothing.
export function grantsFor(name, role, { optIn = [] } = {}) {
  const a = app(name); const out = [];
  for (const k of optIn) {
    if (kindInfo(k)?.share !== 'S') throw new Error(`${k} cannot be shared`);
    if (!(a.sensitive || []).includes(k)) throw new Error(`${k} is not opt-in for ${name}`);
  }
  if (a.shape === 'B') return a.kinds.map((kind) => ({ kind, level: role === 'viewer' ? 'view' : 'edit' }));
  const write = role === 'owner';
  for (const kind of a.kinds) out.push({ kind, level: write ? 'edit' : 'view', ...(a.summaryOnly?.includes(kind) && !write ? { mode: 'summary' } : {}) });
  for (const kind of a.plan || []) out.push({ kind, level: write || role === 'coach' ? 'edit' : 'view' });
  for (const kind of a.propose || []) out.push({ kind, level: write ? 'edit' : 'none', ...(role === 'coach' ? { mode: 'propose' } : {}) });
  for (const kind of a.sensitive || []) out.push({ kind, level: optIn.includes(kind) ? 'view' : 'none' });
  return out;
}
export function preview(name, role, { name: who = 'They' } = {}) {
  const a = app(name); const g = grantsFor(name, role);
  const LABEL = { workouts: 'workouts', cardio: 'workouts', diary: 'daily food summary', routines: 'day plan', blockDone: 'day plan', pledgeShares: 'pledges', focusSessions: 'focus time' };
  const see = [...new Set(a.kinds.map((k) => LABEL[k] || k))];
  const plan = role === 'coach' && (a.plan || []).length ? ' and set your plan' : '';
  return { can: `${who} can see your ${see.join(' and ')}${plan}.`, cannot: `${who} cannot see your ${[...(a.sensitive?.length ? ['weight', 'photos'] : ['photos'])].join(' or ')}.`, grants: g };
}

// {codeHash, circleId, role, createdBy, createdAt, expiresAt, usedBy}: the code itself is never stored.
export function createInvite({ circleId, role, createdBy, codeHash, now }) {
  if (!ROLES.includes(role) || role === 'owner') throw new Error(`role "${role}" cannot be given by invite`);
  return { codeHash, circleId, role, createdBy, createdAt: now, expiresAt: now + INVITE_HOURS * 3600_000, usedBy: null };
}
export const inviteState = (inv, now) => (inv.usedBy ? 'used' : now > inv.expiresAt ? 'expired' : 'open');

export function canJoin(uid, appName, circlesOfUid, { age = MIN_AGE } = {}) {
  const mine = circlesOfUid.filter((c) => c.members.some((m) => m.uid === uid));
  if (age < MIN_AGE) return { ok: false, why: `circles are for people ${MIN_AGE} and over` };
  if (mine.filter((c) => c.app === appName).length >= MAX_PER_APP) return { ok: false, why: `at most ${MAX_PER_APP} circles per app` };
  if (mine.length >= MAX_TOTAL) return { ok: false, why: `at most ${MAX_TOTAL} circles in total` };
  return { ok: true };
}
// Household first: if the same person is your partner and in a circle, the higher level applies.
export const effectiveFor = (kind, { household, circles = [] }) => effective(household, ...circles);
