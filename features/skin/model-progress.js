// Progress: start date, milestones, month-end reviews, the symptom trend, and a product's size and amount left. State on the app's A, actions return {msg, undo}.
import { currentPeriod } from '../../engines/skin/milestones.js';

export function progressActions({ E, m, A, say }) {
  A.pg = { metric: null, trend: null, miles: [], periods: [], reviews: {}, start: null, editStart: false, period: null, draft: {} };
  const G = A.pg;
  async function load() {
    G.start = (await E.plan()).start || null; G.miles = await E.milestones(); G.periods = await E.monthPeriods(); G.reviews = await E.monthReviews(); G.trend = await E.trend(G.metric);
  }
  const back = () => async () => { await E.undo(); await m.load(); await load(); };
  const done = async (msg, extra) => { await m.load(); await load(); return say(msg, back(), extra); };
  const cur = () => G.periods.find((p) => p.key === G.period) || currentPeriod(G.periods);
  // the review being edited: what was saved, with what the person has changed on top
  const draft = () => { const p = cur(); if (!p) return null; const s = G.reviews[p.key] || { results: {}, score: 5, note: '' }, d = G.draft[p.key] || {}; return { results: { ...s.results, ...d.results }, score: d.score != null ? d.score : s.score, note: d.note != null ? d.note : s.note }; };
  const touch = (patch) => { const p = cur(); if (p) G.draft[p.key] = { ...(G.draft[p.key] || {}), ...patch }; };
  const val = (id) => { const x = typeof document !== 'undefined' && document.getElementById(id); return x ? x.value : ''; };
  G.cur = cur; G.draftOf = draft;
  const act = {
    async metric(v) { G.metric = v; G.trend = await E.trend(v); return null; },
    stedit: () => { G.editStart = true; return null; }, stcancel: () => { G.editStart = false; return null; },
    async stsave() { const d = val('sk-start'); if (!d) return say('Pick a date', null); if (d === G.start) { G.editStart = false; return say('Start date not changed', null); } await E.setStart(d); G.editStart = false; return done('Start date moved'); },
    async mstick(arg) { const [id, on] = String(arg).split('~'); await E.tickMilestone(id, on === '1'); return done(on === '1' ? 'Milestone done' : 'Milestone unticked'); },
    async msadd() { const r = await E.addMilestone({ date: val('sk-msd'), text: val('sk-mst') }); if (!r.ok) return say(r.say, null); return done('Milestone added'); },
    async msdel(id) { await E.removeMilestone(id); return done('Milestone removed'); },
    mrper: (v) => { G.period = v; return null; },
    mrres: (arg) => { const [f, v] = String(arg).split('~'), d = draft(); if (d) touch({ results: { ...d.results, [f]: d.results[f] === v ? '' : v } }); return null; },
    mrscore: (v) => { touch({ score: +v }); return null; }, mrnote: (v) => { touch({ note: v }); return null; },
    async mrsave() { const p = cur(), d = draft(); if (!p) return null; await E.saveMonth(p.key, { results: Object.fromEntries(Object.entries(d.results).filter((x) => x[1])), score: d.score, note: d.note }); delete G.draft[p.key]; return done('Month review saved', { close: true }); },
    async psave(id) {
      const cap = Number(val('sk-cap')), left = Number(val('sk-left')); if (!(cap > 0)) return say('Enter a number above zero for a full one', null); if (!(left >= 0) || val('sk-left') === '') return say('Enter how many uses are left', null);
      await E.updateProduct(id, { capacity: cap, remaining: Math.min(left, cap), size: val('sk-size').trim() }); return done(left > cap ? 'Saved. Left is now ' + cap + ', a full one.' : 'Amounts saved');
    },
  };
  return { load, act };
}
