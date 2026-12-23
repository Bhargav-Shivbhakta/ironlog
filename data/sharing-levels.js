// Share levels as pure logic (DATA-MODEL §3.4; docs/product/sharing-model.md §4: household and circles are OR-ed).
// The Sharing engine (later) wraps this with listeners and the inbox; the store only ever sees `permit`.
import { SHAREABLE, kindInfo } from './kinds.js';

const ORDER = { none: 0, view: 1, edit: 2 };
export const rank = (l) => ORDER[l] ?? 0;
export const effective = (...levels) => levels.reduce((best, l) => (rank(l) > rank(best) ? l : best), 'none');
export const allows = (action, level) => rank(level) >= (action === 'read' ? 1 : 2);

// One share doc per shareable kind. A missing doc counts as "not shared", so every kind needs one.
// Default VIEW (CEO 2026-12-18, DECISIONS "household partners are view-only by default", replaces DATA-MODEL R-9): edit is given per app by the owner.
export const PARTNER_DEFAULT = 'view';
export const defaultShares = (owner, level = PARTNER_DEFAULT) => SHAREABLE.map((kind) => ({ owner, kind, level }));
export const missingShares = (owner, existing, level = PARTNER_DEFAULT) => {
  const have = new Set(existing.map((s) => s.kind));
  return SHAREABLE.filter((k) => !have.has(k)).map((kind) => ({ owner, kind, level }));
};

// The answer fields of a shared pledge: the named supporter or referee writes them with view only (the rules check who is named; the engine does too).
const REPLY_FIELDS = new Set(['reply', 'claimReply', 'replyBy', 'claimReplyBy']);
const pledgeAnswer = (kind, change) => kind === 'pledgeShares' && change?.op === 'update' && Object.keys(change.fields || {}).every((f) => REPLY_FIELDS.has(f));

// permit(action, kind, ownerUid, change) for the store's plug. Fails closed on anything it cannot prove.
//   partnerOf(): uid of my household partner or null   levelOf(owner, kind): that person's share level for the household
//   circleLevelOf(owner, kind): best level any circle we share gives me for that kind (optional)
export function createPermit({ me, partnerOf, levelOf, circleLevelOf = () => 'none' }) {
  return (action, kind, owner, change) => {
    const k = kindInfo(kind);
    if (!k || k.share !== 'S' || !owner || owner === me()) return false;
    const household = owner === partnerOf() ? levelOf(owner, kind) : 'none';
    if (action === 'write' && pledgeAnswer(kind, change) && allows('read', household)) return true;
    return allows(action, effective(household, circleLevelOf(owner, kind)));
  };
}

// The household partner's share levels, kept current: levelOf(owner, kind) for createPermit. It starts watching an owner the first time it is asked.
// Until the first answer it says the household default (view: reading works, the server rules still decide; writing waits for a real 'edit').
// After that a missing doc is 'none', as the rules read it. A refused or ended watch is 'none'.
export function createShareLevels({ watchShares, bus = null }) {
  const owners = new Map();
  const set = (owner, next) => {
    const had = owners.get(owner).levels; owners.get(owner).levels = next;
    bus?.emit('share.levels', { owner });   // a screen that offers or hides editing redraws
    if (had) for (const [kind, level] of had) if (level !== 'none' && (next.get(kind) ?? 'none') === 'none') bus?.emit('share.changed', { owner, kind, level: 'none' });   // the store ends that listener
  };
  const levelOf = (owner, kind) => {
    let o = owners.get(owner);
    if (!o) {
      o = { levels: null }; owners.set(owner, o);
      try { watchShares(owner, (docs) => { owners.get(owner).tick = !docs.some((d) => (d.kind || d.id) === 'tasks' && d.assigneeTick === false); set(owner, new Map(docs.map((d) => [d.kind || d.id, d.pausedUntil > Date.now() ? 'none' : d.level]))); }, () => { set(owner, new Map()); }); } catch { owners.delete(owner); return 'none'; }
      o = owners.get(owner) || o;
    }
    return o.levels ? o.levels.get(kind) ?? 'none' : PARTNER_DEFAULT;
  };
  levelOf.assigneeTick = (owner) => { levelOf(owner, 'tasks'); return owners.get(owner)?.tick !== false; };       // on until the starter says otherwise
  return levelOf;
}

// Household records (both people's: the Grocery list, chores, shared tasks, lists, events, money, foods and recipes) have no owner's tree to share from.
// They follow the household starter's share doc for that kind (CEO 2026-12-22; Grocery and Chores have one under the app's name). The level and
// override choice that writes all of them is in sharing-choice.js.
const HOUSEHOLD_SHARE = { chores: 'chores', choreLog: 'chores', products: 'grocery', pantry: 'grocery', pantryMoves: 'grocery', shopWeeks: 'grocery', shopLines: 'grocery',
  tasks: 'tasks', taskLists: 'taskLists', lists: 'lists', listItems: 'listItems', events: 'events', occasions: 'events', occasionCategories: 'events', foods: 'recipes', recipes: 'recipes',
  transactions: 'transactions', budgetCategories: 'budgetCategories', bills: 'bills', recurring: 'recurring', debts: 'debts', accounts: 'accounts', investments: 'investments', incomeSources: 'incomeSources', taxReturns: 'taxReturns' };
const HOUSEHOLD_SETTINGS = { chores: 'chores', grocery: 'grocery', budget: 'transactions', notesHousehold: 'lists' };      // the household's own settings records
// which share doc governs a household record ('' = none: both members may change it, e.g. person colours). firestore.rules householdShareKey says the same.
export const householdShareKey = (kind, id) => (kind === 'settings' ? HOUSEHOLD_SETTINGS[id] : HOUSEHOLD_SHARE[kind]) || '';
export const HOUSEHOLD_KEYS = Object.freeze([...new Set(Object.values(HOUSEHOLD_SHARE))]);
// May I change the household records under `key`? Whoever started the household always may; anyone who joined needs edit from them.
export const createHouseholdPermit = ({ me, household, levelOf }) => (key) => {
  const h = household(), by = h && h.createdBy;
  return !key || !by || by === me() || !(h.members || []).some((m) => m.uid === by) || levelOf(by, key) === 'edit';
};

// A task given to someone is theirs to tick (CEO interim 2026-12-22), even with view only, unless the household starter switched it off (assigneeTick on
// their shares/tasks doc). Ticking and un-ticking only; a repeating task's next one, and taking that back, go with it. firestore.rules says the same.
const TICK_FIELDS = new Set(['done', 'completedOn', 'doneBy', 'doneAt', 'spawnedId']);
export function assigneeMay({ me, kind, op, fields = null, data = null, record }) {
  const mine = (t) => !!t && (t.assignees || []).includes(me);
  if (kind !== 'tasks') return false;
  if (op === 'create') { const from = data && data.spawnedFrom && record(data.spawnedFrom); return mine(from) && data.done === false && data.title === from.title && String(data.assignees) === String(from.assignees); }
  const t = record(), keys = Object.keys(fields || {});
  if (!mine(t) || !keys.length) return false;
  if (keys.length === 1 && keys[0] === 'deleted') return !!t.spawnedFrom && !t.done;
  return keys.every((k) => TICK_FIELDS.has(k));
}
