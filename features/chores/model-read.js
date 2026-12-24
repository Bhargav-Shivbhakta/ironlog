// The read side of the Chores model: the board for me, the people and their names, how a row reads, the lists and the few screen choices. Everything the Today widget draws
// comes from here (the Today peek builds this and nothing else); the actions are in model.js.
import { fmtTime12 } from '../../engines/chores/rules.js';
import { clockText } from '../../engines/time/clock-text.js';

// who, people and nameOf may each be a function, a plain value, or missing (then the engine's own are used): "who is not a function" came from a door passing a string or nothing.
export const asFn = (v, fallback) => (typeof v === 'function' ? v : v != null ? () => v : fallback);
// hour24: a function or a boolean from the Hub's time-format setting; without one the device's own 12 or 24 hour clock is used
const deviceUses24 = () => { try { return /^h2[34]$/.test(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle || ''); } catch { return false; } };
export function createRead({ engine, who, people, nameOf, today, kv, hour24 }) {
  const use24 = () => (typeof hour24 === 'function' ? !!hour24() : typeof hour24 === 'boolean' ? hour24 : deviceUses24()), fmtT = (t) => clockText(t, { hours: use24() ? '24' : '12' }) || String(t || '');     // the one format every app uses
  const E = engine.d || {};
  who = asFn(who, asFn(E.me, () => null)); people = asFn(people, asFn(E.people, () => [])); nameOf = typeof nameOf === 'function' ? nameOf : (engine.nameOf || ((x) => x)); today = asFn(today, asFn(E.today, () => new Date().toISOString().slice(0, 10))); // utc-ok: only when nobody gives a day
  const S = { b: null, fair: null, setup: true, fit: 0, tab: 'today', filt: 'all', q: '', steps: {}, groc: new Set() };
  const me = () => who();
  const name = (id) => (id === me() ? 'You' : nameOf(id) || 'Someone');
  const real = (id) => nameOf(id) || 'Someone';
  const others = () => people().filter((p) => p !== me());
  const idx = (id) => Math.max(0, people().indexOf(id));
  async function load() { S.b = await engine.board(me(), { fit: S.fit }); S.fair = await engine.fair.view(); S.setup = await engine.setup.done(); S.pts = await engine.points.get(); return S; }
  const live = () => S.b;

  // the engine writes its pills in 12-hour time ("Past 6:00 PM", golden-tested against the old app): shown in the Hub's Time setting instead (LAUNCH A7)
  const localTimes = (t) => String(t == null ? '' : t).replace(/\b(1[0-2]|[1-9]):([0-5]\d) ([AP])M\b/g, (_, h, mm, ap) => fmtT(String((+h % 12) + (ap === 'P' ? 12 : 0)).padStart(2, '0') + ':' + mm));
  const pillText = (r) => localTimes(r && r.pill ? r.pill.text : '');
  // ---- how a row reads (the mockup's status(), from the engine's own pill) ----
  const sub = (r, o = {}) => {
    const parts = [r.room, r.minutes + ' min']; if (o.who && r.who && r.who !== me()) parts.push(name(r.who));
    const d = r.done, early = S.fit && r.status !== 'today' && r.status !== 'overdue';
    if (d) parts.push('Done today'); else if (r.moved) parts.push(pillText(r));
    else if (r.status === 'overdue') parts.push(`<span class="late">${pillText(r)}</span>`);
    else if (r.status === 'today') { if (r.dueTime) parts.push(r.pill.cls === 'overdue' ? `<span class="late">${pillText(r)}</span>` : 'by ' + fmtT(r.dueTime)); }
    else parts.push(early ? 'Early, ' + pillText(r).toLowerCase() : pillText(r));
    if (r.plannedAt && !d) parts.push('planned ' + fmtT(r.plannedAt));
    if (r.passedBy && r.passedBy.by) parts.push('passed on by ' + (r.passedBy.by === me() ? 'you' : name(r.passedBy.by)));
    return parts;
  };
  const doneBy = (h) => { const l = Array.isArray(h.doers) && h.doers.length ? h.doers : [h.by]; return l.filter(Boolean); };
  const doneTxt = (h) => { const w = doneBy(h).map((p) => (p === me() ? 'You' : name(p))).join(' & '); return w + (h.at ? ' · ' + fmtT(h.at) : ''); };

  // ---- lists ----
  const mine = () => (S.fit && S.b.plan ? S.b.plan.rows : S.b.mine);
  const forPerson = (p) => S.b.others.filter((r) => r.assignedTo.indexOf(p) !== -1);
  const doneRows = () => S.b.done.filter((h) => !h.kind);
  const counts = () => ({ ...S.b.counts, done: doneRows().length });
  const rowOf = (id) => S.b.all.find((r) => r.id === id) || null;
  const doneEntry = (id) => doneRows().find((h) => h.choreId === id) || null;
  function allList(q = S.q, f = S.filt) {
    q = (q || '').trim().toLowerCase();
    return S.b.all.filter((r) => (!q || (r.name + ' ' + r.room).toLowerCase().indexOf(q) >= 0) && (f === 'all' || (f === 'mine' ? r.assignedTo.indexOf(me()) !== -1 : r.assignedTo.indexOf(f) !== -1)))
      .sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.status === 'asneeded' ? 1 : 0) - (b.status === 'asneeded' ? 1 : 0) || String(a.nd || '9').localeCompare(String(b.nd || '9')));
  }

  return { use24, fmtT, localTimes, pillText, E, S, kv, who, people, nameOf, today, load, live, name, real, others, idx, me, sub, doneBy, doneTxt, mine, forPerson, doneRows, counts, rowOf, doneEntry, allList,
    get b() { return S.b; }, get ui() { return S; } };
}
