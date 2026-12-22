// The Skin model: what the widget, the sheets and the app screens draw (the engine's day, shelf, night and week, plus the few screen choices: section, day offset,
// the wait timer), and every action. An action returns {msg, undo?}; the widget shows msg in a toast with Undo, which runs undo(). All data goes through the engine.
import { addDays, daysBetween } from '../../engines/time/civil.js';
import { mmss } from './html.js';
import { viewOf } from './model-read.js';

export { parts, longDate, dayWord, REACT, BACK_DAYS } from './model-core.js';
import { longDate, dayWord } from './model-core.js';

// deps: {engine, today: () => 'YYYY-MM-DD', hhmm?: () => 'HH:MM', now?: () => ms, kv?, training?: {weight(date) -> kg|null}, look?}
export function createModel({ engine: E, today, hhmm = () => '21:40', now = Date.now, kv = null, training = null }) {
  const S = { ready: false, sec: null, rsec: null, off: 0, days: {}, stats: null, shelf: [], night: null, weekly: null, wdraft: null, timer: null, adapt: [], nightPrev: null, empty: false };
  const { dateOf, secs, slotDefault, section, req, doneN, nextStep, prodOf, low, lowOut, grid28, daysComplete, tleft, weeklyDue } = viewOf(S, { today, hhmm, now });
  async function loadDay(off) { S.days[off] = await E.day(dateOf(off)); return S.days[off]; }
  async function load() {
    const plan = await E.plan(); S.empty = !(plan.routines || []).length;
    await loadDay(0); if (S.off) await loadDay(S.off);
    const keys = secs().map((x) => x.key); if (!S.sec || !keys.includes(S.sec)) S.sec = slotDefault(); if (!S.rsec || !keys.includes(S.rsec)) S.rsec = S.sec;
    S.stats = await E.stats(today()); S.shelf = await E.shelf(); S.night = await E.night(today()); S.weekly = await E.weekly(today()); S.wdraft = await E.weeklyDraft(today()); S.clashes = E.stepClashes ? await E.stepClashes() : {};
    S.wdraft.weight = training && training.weight ? await training.weight(today()) : null; S.ready = true; return S;
  }
  const find = (id, off = 0) => { for (const s of (S.days[off] || { sections: [] }).sections) { const st = s.steps.find((x) => x.id === id); if (st) return { sec: s, step: st }; } return null; };
  async function saveTimer() { if (kv) await kv.set('skin.timer', S.timer || null); }
  const after = async (r) => { await load(); return r; };
  const undoOf = (label) => async () => { await E.undo(); await load(); };
  const say = (msg, extra) => ({ msg, undo: E.canUndo() ? undoOf() : null, ...extra });

  const act = {
    sec: (v) => { S.sec = v; return null; }, rsec: (v) => { S.rsec = v; return null; },
    day: async (v) => { v = +v; S.off = v === 0 ? 0 : S.off + v; await loadDay(S.off); return null; },
    async tick(arg) {
      const [id, o] = String(arg).split('~'), off = +(o || 0), f = find(id, off); if (!f) return null; const on = !f.step.done, date = dateOf(off);
      const r = await E.tick(date, f.sec.key, id, on); if (!r.changed) return null; await load(); if (off) await loadDay(off);
      let msg = on ? f.step.name + ' done' : f.step.name + ' unticked'; if (off) msg += ' · ' + dayWord(date);
      if (off === 0) {
        if (on && f.step.wait) { const nx = f.sec.steps.slice(f.sec.steps.indexOf(f.step) + 1).find((y) => y.due && !y.done); if (nx) { S.timer = { id: nx.id, prev: id, secs: f.step.wait * 60, end: now() + f.step.wait * 60000, left: f.step.wait * 60, run: true }; await saveTimer(); return { ...say(f.step.name + ' done · wait ' + f.step.wait + ' min before ' + nx.name), undo: async () => { await E.tick(date, f.sec.key, id, false); S.timer = null; await load(); } }; } }
        if (!on && S.timer && S.timer.prev === id) S.timer = null; if (on && S.timer && S.timer.id === id) S.timer = null; await saveTimer();
      }
      const c = S.days[off].completion, all = c.total > 0 && c.done === c.total;
      if (on && all) msg = off === 0 ? 'Routine complete · ' + S.stats.streakShown + '-day streak' : dayWord(date) + ' complete';
      return { msg, undo: async () => { await E.tick(date, f.sec.key, id, !on); await load(); if (off) await loadDay(off); } };
    },
    async all(arg) {
      const [key, o] = String(arg).split('~'), off = +(o || 0), date = dateOf(off), sec = section(key, off); if (!sec) return null; const every = sec.steps.filter((x) => x.due).every((x) => x.done);
      const r = await E.tickAll(date, key, !every); await load(); if (off) await loadDay(off); if (!every && S.timer && S.timer.id && sec.steps.some((x) => x.id === S.timer.id)) S.timer = null;
      const c = S.days[off].completion; return { msg: every ? sec.name + ': all unticked' : (off === 0 && c.total && c.done === c.total ? 'Routine complete · ' + S.stats.streakShown + '-day streak' : sec.name + ': all ticked'), undo: async () => { await r.undo(); await load(); if (off) await loadDay(off); } };
    },
    async timer(id) {
      const t = S.timer, f = find(id); if (!f) return null;
      if (t && t.id === id) { if (t.run) { t.left = tleft(); t.run = false; await saveTimer(); return { msg: 'Wait paused at ' + mmss(t.left), noUndo: true }; } t.end = now() + t.left * 1000; t.run = true; await saveTimer(); return { msg: 'Wait resumed', noUndo: true }; }
      if (t && t.prev === id) return null; const nx = f.sec.steps.slice(f.sec.steps.indexOf(f.step) + 1).find((y) => y.due);
      S.timer = { id: nx ? nx.id : id, prev: id, secs: f.step.wait * 60, end: now() + f.step.wait * 60000, left: f.step.wait * 60, run: true }; await saveTimer(); return { msg: 'Wait started · ' + f.step.wait + ' min', noUndo: true };
    },
    async treset() { S.timer = null; await saveTimer(); return { msg: 'Wait reset', noUndo: true }; },
    async send(id) { const p = prodOf(id); if (!p) return null; if (p.sentToGrocery) { await E.unsend(id); await load(); return { msg: p.name + ' taken off the Grocery list', noUndo: true }; } const r = await E.sendLowToGrocery([id]); await load(); return { msg: r.sent ? p.name + ' added to Grocery' : 'Grocery is not connected', undo: r.undo ? async () => { await r.undo(); await load(); } : null, noUndo: !r.undo }; },
    async sendall() { const r = await E.sendLowToGrocery(); await load(); return { msg: r.sent ? plural(r.sent, 'product') + ' added to Grocery' : (r.say || 'Nothing to send'), undo: r.undo ? async () => { await r.undo(); await load(); } : null, noUndo: !r.undo }; },
    async refill(id) { const p = prodOf(id); await E.refill(id); return after({ msg: (p ? p.name : 'Product') + ' marked refilled', undo: undoOf() }); },
    async feel(v) { const c = S.night.feel === v ? '' : v; await E.patchNight(today(), { feel: c }); return after({ msg: c ? 'Tonight: ' + c.toLowerCase() + ' · saved' : 'Cleared how it feels', undo: undoOf() }); },
    async pim(d) { const n = Math.max(0, S.night.spots + +d); await E.patchNight(today(), { spots: n }); return after({ msg: 'Spots today: ' + n, undo: undoOf() }); },
    async react(r) { const T = E.T, list = T.toggleReaction(S.night.react, r); await E.patchNight(today(), { react: list }); const c = T.concerning(list); return after({ msg: 'Reaction: ' + (list.length ? list.join(', ').toLowerCase() : 'none'), concerning: c, undo: undoOf() }); },
    async note(v) { await E.patchNight(today(), { note: v }); return after({ msg: 'Observation saved', undo: undoOf() }); },
    async photos(v) { await E.patchNight(today(), { photos: v === '1' }); return after({ msg: v === '1' ? 'Face photos marked as taken' : 'Face photos unmarked', undo: undoOf() }); },
    async begin(id) { await E.startFrom(id); return after({ msg: 'Routine started', undo: undoOf(), close: true }); },
    async wpim(d) { S.wdraft.spots = Math.max(0, (S.wdraft.spots || 0) + +d); S.wcounted = true; return null; },
    wtext(f, v) { S.wtext = { ...(S.wtext || {}), [f]: v }; return null; },
    async wsave() { const t = S.wtext || {}, w = S.weekly || {}; await E.saveWeekly(today(), { improved: t.improved != null ? t.improved : w.improved, unc: t.unc != null ? t.unc : w.unc, spots: S.wdraft.spots, counted: !!S.wcounted }); S.wtext = null; S.wcounted = false; return after({ msg: 'Weekly check-in saved', undo: undoOf(), close: true }); },
    // jump to any date (the live date picker)
    async goto(date) { if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null; S.off = daysBetween(today(), date); await loadDay(S.off); return null; },
  };
  const urls = new WeakMap(); const blobUrl = (bytes, mime = 'image/png') => { if (!bytes || typeof URL === 'undefined' || typeof Blob === 'undefined') return ''; if (!urls.has(bytes)) urls.set(bytes, URL.createObjectURL(new Blob([bytes], { type: mime }))); return urls.get(bytes); };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  return { get concerning() { return S.night ? E.T.concerning(S.night.react) : false; }, goals: E.St.GOALS, blobUrl, S, E, load, weeklyDue, loadDay, act, dateOf, secs, section, find, req, doneN, nextStep, low, lowOut, prodOf, grid28, daysComplete, tleft, longDate, today, hhmm, now,
    canUndo: () => E.canUndo(), undo: async () => { await E.undo(); await load(); } };
}
