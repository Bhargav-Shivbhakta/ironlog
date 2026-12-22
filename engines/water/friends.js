// Friends: a weekly challenge and pokes, with the household and with water groups (circles).
// Household: nothing new is shared. Each person's week is read through the store (its permit decides; a person who does not share water is left out),
// and a poke is kept on the SENDER's own day record, where the other person reads it. Groups: each member publishes, per day, only the percent of their goal
// and whether they reached it (records of kind `comments` in the group's space). No amounts, drinks or weight ever leave.
import { weekStartOf } from '../time/civil.js';

export const POKES_A_DAY = 3;
const pct = (d) => (d.goalMl > 0 ? Math.min(999, Math.round((d.totalMl || 0) / d.goalMl * 100)) : 0);
const fail = (say) => ({ ok: false, say });

// deps: {store, today, me: () => uid, meName: () => string, members: () => [{uid, name}], goal: (date) => ml,
//        port: () => circle port (data/store/circles.js) | null, client: circle client (create/invite/preview/accept/leave/mine) | null, target: () => days a week}
export function createFriends({ store, today, me, meName = () => 'Me', members = () => [], goal, port = () => null, client = null, target = () => 5 }) {
  let groups = [];
  const week = () => weekStartOf(today());
  const days = async (owner) => store.query('water', [['date', '>=', week()], ['date', '<=', today()]], owner ? { owner, source: 'server' } : {});
  const read = async (cid) => { const p = port(); return p ? p.read(cid, [], { kind: 'comments' }) : []; };
  const put = async (cid, id, data) => { const p = port(), had = (await read(cid)).some((r) => r.id === id); await p.write(cid, [had ? { op: 'update', kind: 'comments', id, fields: data } : { op: 'create', kind: 'comments', id, data }]); };
  async function refreshGroups() {
    if (!client || !port()) return (groups = []);
    const r = await client.mine().catch(() => null); if (r && r.ok) groups = (r.circles || []).filter((c) => c.app === 'water').map((c) => ({ cid: c.cid, name: c.name || 'Group', role: c.role }));
    return groups;
  }
  // my day, in each group: percent and goal reached
  async function publish(totalMl) {
    const t = today(), g = goal(t);
    for (const c of groups) await put(c.cid, `wd-${me()}-${t}`, { type: 'water-day', uid: me(), name: meName(), date: t, pct: pct({ goalMl: g, totalMl }), hit: totalMl >= g }).catch(() => {});
  }
  async function board() {
    const uid = me(), t = today(), mine = await days(null), pokes = [];
    const rowOf = (id, name, list, extra) => ({ uid: id, name, me: id === uid, hits: list.filter((d) => (d.hit != null ? d.hit : d.goalMl > 0 && d.totalMl >= d.goalMl)).length, today: (() => { const d = list.find((x) => x.date === t); return d ? (d.pct != null ? d.pct : pct(d)) : 0; })(), ...extra });
    const byHits = (a, b) => b.hits - a.hits || b.today - a.today || a.name.localeCompare(b.name);
    const home = [rowOf(uid, meName(), mine, { where: 'home' })];
    for (const m of members().filter((x) => x.uid !== uid)) {
      const list = await days(m.uid).catch(() => null); if (!list) continue;
      for (const d of list) if (d.date === t) for (const p of d.pokes || []) if (p.to === uid) pokes.push({ from: m.name });
      home.push(rowOf(m.uid, m.name || 'Member', list, { where: 'home' }));
    }
    const out = [];
    for (const c of await refreshGroups()) {
      const recs = await read(c.cid).catch(() => []), per = new Map();
      for (const r of recs) {
        if (r.type === 'water-day' && r.date >= week() && r.date <= t) { const x = per.get(r.uid) || { name: r.name, list: [] }; x.list.push(r); per.set(r.uid, x); }
        if (r.type === 'water-poke' && r.to === uid && r.date === t) pokes.push({ from: r.name });
      }
      if (!per.has(uid)) per.set(uid, { name: meName(), list: mine.map((d) => ({ date: d.date, pct: pct(d), hit: d.goalMl > 0 && d.totalMl >= d.goalMl })) });
      const ch = recs.find((r) => r.id === 'challenge');
      out.push({ ...c, target: (ch && ch.days) || target(), rows: [...per].map(([id, x]) => rowOf(id, x.name || 'Member', x.list, { where: c.cid })).sort(byHits) });
    }
    return { from: week(), target: target(), home: home.length > 1 ? home.sort(byHits) : [], groups: out, pokes, canGroup: !!(client && port()) };
  }
  // how many times I poked this person today, from the records
  async function pokedToday(uid, cid) {
    const t = today();
    if (cid) return (await read(cid)).filter((r) => r.type === 'water-poke' && r.uid === me() && r.to === uid && r.date === t).length;
    const d = await store.get({ kind: 'water', id: t }); return ((d && d.pokes) || []).filter((p) => p.to === uid).length;
  }
  async function poke(uid, cid = null) {
    if (uid === me()) return fail('That is you.');
    const n = await pokedToday(uid, cid), t = today(); if (n >= POKES_A_DAY) return fail(`Up to ${POKES_A_DAY} pokes a day for each person`);
    if (cid) await port().write(cid, [{ op: 'create', kind: 'comments', id: `wp-${me()}-${uid}-${t}-${n}`, data: { type: 'water-poke', uid: me(), name: meName(), to: uid, date: t } }]);
    else {
      const d = await store.get({ kind: 'water', id: t }), pokes = [...((d && d.pokes) || []), { to: uid, n }];
      if (d) await store.update({ kind: 'water', id: t }, { pokes }); else await store.create('water', { date: t, sips: [], plan: null, goalMl: null, bonusMl: 0, totalMl: 0, pokes }, { id: t });
    }
    return { ok: true };
  }
  const call = async (f) => (client ? f() : fail('Groups need a connection.'));
  const say = (r) => (r && r.ok === false ? { ...r, say: r.say || r.message || 'That did not work. Try again.' } : r);
  return {
    board, poke, publish, refreshGroups, groups: () => groups.slice(),
    async create(name) { const n = String(name || '').trim(); if (!n) return fail('Give the group a name.'); const r = say(await call(() => client.create({ name: n }))); if (r.ok) await refreshGroups(); return r; },
    async invite(cid) { return say(await call(() => client.invite({ cid, role: 'editor' }))); },
    async preview(code) { return say(await call(() => client.preview({ code }))); },
    async join(code) { if (!String(code || '').trim()) return fail('Type the invite code.'); const r = say(await call(() => client.accept({ code }))); if (r.ok) await refreshGroups(); return r; },
    async leave(cid) { const r = say(await call(() => client.leave({ cid, deleteMine: true }))); if (r.ok) await refreshGroups(); return r; },
    async setTarget(cid, n) { await put(cid, 'challenge', { type: 'water-challenge', days: Math.max(1, Math.min(7, Math.round(n))) }); },
  };
}
