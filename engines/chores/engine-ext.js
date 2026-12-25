// The Must features that sit beside the core: points and leaderboard, seasonal chores and projects, weather-aware chores, photo proof, helper links, the services switches.
// Same store and bus as the rest (settings/chores holds the switches; chores and choreLog carry the new fields). Every action returns what is needed to undo it.
import { addDays } from '../time/civil.js';
import { createServices } from './services.js';
import { pointsSettings, standings, balanceOf, newReward, canRedeem, streakOf } from './points.js';
import { inSeason, spreadProject, seasonLabel, backOn, validSeason } from './season.js';
import { suggest } from './weather.js';
import { newRecord, liveLinks, checkTick } from './helper.js';
import { statusFor } from './rules.js';
import { summary as moneySummary } from './allowance.js';
import { badgesOf } from './badges.js';

export function createExt(c) {
  const { store, d, kv } = c, today = () => d.today(), me = () => d.me(), people = () => d.people();
  const hhRef = { kind: 'settings', id: 'chores', owner: null }, myRef = { kind: 'settings', id: 'chores' };
  const ensure = async (r, data) => { if (!(await store.get(r))) await store.create('settings', data, { id: 'chores', owner: r.owner }); };
  const setHH = async (fields) => { await ensure(hhRef, fields); await store.update(hhRef, c.clean(fields)); };
  const setMine = async (fields) => { await ensure(myRef, fields); await store.update(myRef, c.clean(fields)); };
  let svcOn = {};
  const svc = d.services || createServices({ call: d.call || (async () => { const e = new Error('not.found'); throw e; }), kv, flags: d.flags || {}, on: () => svcOn, now: c.now, online: d.online });
  const syncOn = async () => { svcOn = (await c.hh()).services || {}; return svcOn; };
  const uid = (p) => p + '-' + c.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

  // ---- the switches for the outside services (off until the server has the key) ----
  const services = {
    async status() { await syncOn(); return Object.fromEntries(['weather', 'proof', 'helper'].map((k) => [k, svc.status(k)])); },
    async set(k, on) { if (!svc.have(k)) return { error: 'nokey', message: svc.status(k).text }; await syncOn(); await setHH({ services: { ...svcOn, [k]: !!on } }); svcOn = { ...svcOn, [k]: !!on }; return { ok: true, on: !!on }; },
    raw: svc,
  };

  // ---- points, rewards, leaderboard: off by default ----
  const pts = {
    get: async () => pointsSettings((await c.hh()).points),
    async set(patch) { const cur = await pts.get(), nw = { ...cur, ...patch, ...(patch.on === false ? { leaderboard: false } : {}) }; await setHH({ points: nw }); return { ok: true, settings: nw, before: cur }; },
    async standings(period) { const s = await pts.get(); if (!s.on) return { off: true }; const S = await c.load({ days: 400 }); return { ...standings(S.history, S.chores, people(), today(), period || s.period), board: s.leaderboard && !(await c.mine()).hideBoard }; },
    // badges (badges.js): each person's and each helper's, from the history; on whether points are on or not
    async badges() { const S = await c.load({ days: 400 }), helpers = [...new Set(((await c.hh()).helpers || []).map((x) => x.label).filter(Boolean))];
      return [...people().map((p) => ({ id: p, helper: false })), ...helpers.map((l) => ({ id: l, helper: true }))].map((x) => ({ ...x, ...badgesOf(S.history, S.chores, x.id) })); },
    async balance(person) { const s = await pts.get(), S = await c.load({ days: 400 }), p = person || me(); return { ...balanceOf(S.history, S.chores, p, s.redeemed, today()), streak: streakOf(S.history, p, today()) }; },
    async hideBoard(on = true) { await setMine({ hideBoard: on }); return { ok: true, hidden: on }; },
    async addReward(name, cost) { const s = await pts.get(), r = newReward(name, cost, uid('rw')); if (r.error) return { error: r.error, message: r.error === 'name' ? 'Give the reward a name' : 'Cost: 1 point or more' }; await setHH({ points: { ...s, rewards: [...s.rewards, r.reward] } }); return { ok: true, reward: r.reward }; },
    async removeReward(id) { const s = await pts.get(), gone = s.rewards.find((r) => r.id === id); await setHH({ points: { ...s, rewards: s.rewards.filter((r) => r.id !== id) } }); return { ok: true, reward: gone }; },
    async restoreReward(r) { const s = await pts.get(); await setHH({ points: { ...s, rewards: [...s.rewards.filter((x) => x.id !== r.id), r] } }); return { ok: true }; },
    async redeem(rewardId, person) {
      const s = await pts.get(), p = person || me(), r = s.rewards.find((x) => x.id === rewardId), b = await pts.balance(p), bad = canRedeem(r, b);
      if (bad) return { error: bad, message: bad === 'short' ? 'Not enough points yet: ' + (r.cost - b.left) + ' to go' : 'That reward is gone' };
      const rec = { id: uid('rd'), rewardId, name: r.name, cost: r.cost, by: p, date: today(), undone: false }; await setHH({ points: { ...s, redeemed: [...s.redeemed, rec] } }); return { ok: true, record: rec };
    },
    async undoRedeem(id) { const s = await pts.get(); await setHH({ points: { ...s, redeemed: s.redeemed.map((x) => (x.id === id ? { ...x, undone: true } : x)) } }); return { ok: true }; },
  };

  // ---- seasonal chores and projects ----
  const season = {
    async set(choreId, s) { const ch = await c.chore(choreId); if (!ch) return { error: 'missing' }; if (s && !validSeason(s)) return { error: 'season', message: 'Pick a start and an end day' };
      await c.store.update(c.ref(choreId), { season: s || null }); return { ok: true, before: ch.season || null }; },
    async resting() { const S = await c.load(), t = today(); return S.chores.filter((x) => !inSeason(x, t)).map((x) => ({ id: x.id, name: x.name, room: x.room || x.category, label: seasonLabel(x.season), back: backOn(x, t) })); },
    preview: (spec) => spreadProject({ ...spec, who: spec.who && spec.who.length ? spec.who : people() }),
    async addProject(spec) {
      const p = season.preview(spec); if (p.error) return p; const stamp = c.now().toString(36);
      const ids = p.chores.map((x, i) => 'proj-' + stamp + '-' + i);
      await store.batch(p.chores.map((x, i) => ({ op: 'create', kind: 'chores', id: ids[i], data: c.clean({ ...x, lastCompleted: null }) }))); return { ok: true, ids, weeks: p.weeks, count: ids.length };
    },
    async undoProject(ids) { await store.batch(ids.map((id) => ({ op: 'softDelete', ref: c.ref(id) }))); return { ok: true }; },
  };

  // ---- weather-aware chores ----
  const weather = {
    place: async () => { const p = (await c.mine()).place || null; return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null; },
    async setPlace(lat, lng) { lat = Number(lat); lng = Number(lng); if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || Number.isNaN(lat + lng)) return { error: 'place', message: 'Latitude is -90 to 90, longitude -180 to 180' }; await setMine({ place: { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 } }); return { ok: true }; },
    async need(choreId, need) { const ch = await c.chore(choreId); if (!ch) return { error: 'missing' }; await store.update(c.ref(choreId), { weather: need || null }); return { ok: true, before: ch.weather || null }; },
    // {state: 'off'|'nokey'|'place'|'error'|'ok', items[], stale?, message?}
    async suggest() {
      await syncOn(); const st = svc.status('weather'); if (st.state !== 'on') return { state: st.state, message: st.text, items: [] };
      const p = await weather.place(); if (!p) return { state: 'place', message: 'Set your place to see the forecast.', items: [] };
      const f = await svc.weather.forecast(p); if (f.error) return { state: 'error', message: f.message, retry: !!f.retry, items: [] };
      const S = await c.load(), act = S.chores.filter((x) => inSeason(x, today()));
      return { state: 'ok', stale: !!f.stale, items: suggest(act, f, today(), { sync: S.sync }) };
    },
    async move(items) { const prev = []; for (const it of items.filter((x) => x.kind === 'move')) { const ch = await c.chore(it.choreId); if (!ch) continue; prev.push({ choreId: it.choreId, snoozedUntil: ch.snoozedUntil || null }); await c.later(it.choreId, { date: it.to }); } return { ok: true, token: prev }; },
    async undoMove(token) { for (const p of token) await store.update(c.ref(p.choreId), { snoozedUntil: p.snoozedUntil }); return { ok: true }; },
  };
  const rule = { id: 'CHR-A07', title: 'Outdoor chores follow the weather', mode: 'off', modes: ['ask', 'off'], async plan() { const w = await weather.suggest(); const mv = w.items.filter((x) => x.kind === 'move'); return w.state === 'ok' && mv.length ? { ref: 'wx', text: mv.length === 1 ? mv[0].text : 'Move ' + mv.length + ' outdoor chores to better days?', data: { items: mv } } : null; },
    async apply(x) { return (await weather.move(x.items)).token; }, async undo(t) { await weather.undoMove(t); }, lockedOff: async () => (await syncOn()).weather === true && svc.have('weather'), lockText: 'Needs the weather switch' };

  // ---- photo proof (optional) ----
  const proof = {
    async put(entryId, { image, mime }) {
      const e = await store.get({ kind: 'choreLog', id: entryId, owner: null }); if (!e || e.deleted) return { error: 'missing', message: 'That record is gone' }; await syncOn();
      const r = await svc.proof.put({ choreId: e.choreId, entryId, image, mime }); if (r.error) return r;
      await store.update({ kind: 'choreLog', id: entryId, owner: null }, { proof: { path: r.path, at: c.now() } }); return { ok: true, path: r.path };
    },
    async remove(entryId) { const e = await store.get({ kind: 'choreLog', id: entryId, owner: null }); if (!e || !e.proof) return { error: 'missing' }; await syncOn(); const r = await svc.proof.drop(e.proof.path); if (r.error && r.error !== 'nokey' && r.error !== 'off') return r;
      await store.update({ kind: 'choreLog', id: entryId, owner: null }, { proof: null }); return { ok: true, before: e.proof }; },
    async want(choreId, on) { const ch = await c.chore(choreId); if (!ch) return { error: 'missing' }; await store.update(c.ref(choreId), { proof: on ? true : null }); return { ok: true, before: !!ch.proof }; },
  };

  // ---- helper links ----
  const helper = {
    async list() { const l = (await c.hh()).helpers || []; return { all: l, live: liveLinks(l, c.now()) }; },
    // household setting `settings/chores.helperAutoConfirm` (off by default): the server's hourly sweep confirms a helper tick left pending for 24 h only when it is exactly true (functions/chores/helper.js)
    async autoConfirm() { return (await c.hh()).helperAutoConfirm === true; },
    async setAutoConfirm(on) { await setHH({ helperAutoConfirm: on === true }); return { ok: true, on: on === true }; },
    async create({ label, choreIds, days }) {
      await syncOn(); const r = await svc.helper.create({ label, choreIds, days }); if (r.error) return r;
      const cur = (await c.hh()).helpers || [], rec = newRecord({ id: r.link.id, label, choreIds, expiresAt: r.link.expiresAt || c.now() + days * 86400000 }); await setHH({ helpers: [...cur, rec] }); return { ok: true, record: rec, url: r.link.url };
    },
    async revoke(id) { await syncOn(); const r = await svc.helper.revoke(id); if (r.error && r.error !== 'nokey' && r.error !== 'off') return r;
      const cur = (await c.hh()).helpers || []; await setHH({ helpers: cur.map((x) => (x.id === id ? { ...x, revoked: true } : x)) }); return { ok: true }; },
    // parent approval (features/integration/helper-ticks.js): the ticks a helper made that wait for a yes or no, with the chore's name; a chore that is gone is left out
    async waiting() { const p = d.helperTicks; if (!p) return []; const list = await p.pending().catch(() => []); if (!list.length) return []; const S = await c.load();
      return list.map((t) => ({ ...t, chore: (S.chores.find((x) => x.id === t.choreId && !x.deleted) || {}).name })).filter((t) => t.chore); },
    // yes: the chore is done by the helper's name (Undo takes the tick off again); no: the tick is set aside and nothing is marked
    async approve(tick) { const p = d.helperTicks; if (!p) return { error: 'offline', message: 'This needs the household to be in sync.' };
      const dec = await p.decide(tick.id, 'confirmed'); if (dec.error) return dec;
      const r = await helper.accept({ linkId: tick.linkId, choreId: tick.choreId, at: tick.at }); if (!r.error) await p.applied(tick.id).catch(() => {}); return r; },
    async notDone(tick) { const p = d.helperTicks; if (!p) return { error: 'offline', message: 'This needs the household to be in sync.' }; return p.decide(tick.id, 'dismissed'); },
    // a tick from a helper link (the server hands it over): counts as done, with the link's label as who did it
    async accept({ linkId, choreId, at }) {
      const cur = (await c.hh()).helpers || [], link = cur.find((x) => x.id === linkId), chk = checkTick(link, choreId, at || c.now()); if (chk.error) return chk;
      const r = await c.done(choreId, { who: me(), doneBy: [link.label], note: undefined, via: 'helper' }); return r.error ? r : { ...r, helper: link.label };
    },
  };
  // ---- allowance: a record of what was earned and handed over; no money moves ----
  const allowance = {
    get: async () => (await c.hh()).allowance || { rates: {}, carried: {}, paid: [] },
    async summary(person) { const set = await allowance.get(), S = await c.load({ days: 400 }); return moneySummary(set, S.history, person); },
    // a new rate counts from today; what was earned at the old rate is carried, so changing it never rewrites the past
    async setRate(person, rate) { const set = await allowance.get(), before = await allowance.summary(person), t = today(), r = (set.rates || {})[person];
      const same = r && r.since === t, carried = same ? (set.carried || {})[person] || 0 : before.earned;
      await setHH({ allowance: { paid: set.paid || [], rates: { ...set.rates, [person]: { rate, since: t } }, carried: { ...set.carried, [person]: carried } } }); return { ok: true, before: set }; },
    async pay(person, amount) { if (!(amount > 0)) return { error: 'amount', message: 'Enter an amount' }; const set = await allowance.get(), rec = { id: uid('al'), who: person, amount, date: today(), undone: false };
      await setHH({ allowance: { ...set, paid: [...(set.paid || []), rec] } }); return { ok: true, record: rec }; },
    async undoPay(id) { const set = await allowance.get(); await setHH({ allowance: { ...set, paid: (set.paid || []).map((x) => (x.id === id ? { ...x, undone: true } : x)) } }); return { ok: true }; },
    async restore(set) { await setHH({ allowance: set }); return { ok: true }; },
  };

  // ---- family chat as notes on a chore: kept on the chore itself, the last 50 ----
  const notesOf = async (choreId) => { const raw = await c.store.get(c.ref(choreId)); return raw && !raw.deleted ? raw.chat || [] : null; };
  const notes = {
    list: async (choreId) => (await notesOf(choreId)) || [],
    async add(choreId, text) { const t = String(text || '').trim().slice(0, 300), cur = await notesOf(choreId); if (!t || !cur) return { error: 'empty' };
      const note = { id: uid('n'), by: me(), at: c.now(), text: t }; await c.store.update(c.ref(choreId), { chat: [...cur, note].slice(-50) }); return { ok: true, note }; },
    async remove(choreId, id) { const cur = (await notesOf(choreId)) || [], gone = cur.find((n) => n.id === id); if (!gone || gone.by !== me()) return { error: 'notYours' }; await c.store.update(c.ref(choreId), { chat: cur.filter((n) => n.id !== id) }); return { ok: true, note: gone }; },
    async restore(choreId, note) { const cur = (await notesOf(choreId)) || []; await c.store.update(c.ref(choreId), { chat: [...cur.filter((n) => n.id !== note.id), note].sort((a, b) => a.at - b.at) }); return { ok: true }; },
  };
  void statusFor; void addDays;
  return { points: pts, season, weather, proof, helper, services, allowance, notes, rules: [rule] };
}
