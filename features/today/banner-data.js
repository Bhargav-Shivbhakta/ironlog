// The banner, Now, the day thread and the day rings show the same numbers as the widgets under them (review 12-21 High 5):
// Schedule's day, Diet's target and diary, Training's sets, Water's day and To-Do's list. readDay() reads them through the apps'
// own read paths; fillBanner() writes them over the drawn frame.
import { timeText } from '../../core/ui/time-text.js';

const safe = async (f) => { try { return await f(); } catch { return null; } };
export async function readDay(hub, { owned = () => true } = {}) {
  const today = hub.today(), has = (a, f) => (owned(a) ? safe(f) : Promise.resolve(null));
  const [schedule, diet, sets, water, tasks] = await Promise.all([
    has('schedule', async () => { const d = await (await hub.engine('schedule')).day(today); return { done: d.progress.done, total: d.progress.total, now: d.now.minutes, blocks: d.blocks.map((b) => ({ title: b.title, startHM: timeText(b.startHM), endHM: timeText(b.endHM), start: b.start, end: b.end, done: !!b.done })) }; }),
    has('diet', async () => {
      const R = await import('../../engines/diet/read.js'), [b, ex] = await Promise.all([R.readBase(hub.store, { today }), R.readExtras(hub.store)]);
      const v = R.dayView(R.withPlan(b.S, b.me, today, today), b.me, { today, off: 0, targets: b.targets, habits: ex.habits, trainday: hub.kv ? await safe(() => hub.kv.get('diet.trainday.' + today)) : null });
      return { eaten: Math.round(v.t.calories || 0), goal: v.hasTargets ? Math.round(v.goals.calories || 0) : 0 };   // no target set: no made-up one (the widget says the same)
    }),
    has('training', async () => {
      const [{ createRead }, { trainingReaders, viewOf }, { baseProfile }] = await Promise.all([import('../../engines/training/read.js'), import('../training/model-read.js'), import('../training/profile.js')]);
      const R = createRead({ store: hub.store, today: hub.today, kv: hub.kv });
      const S = await trainingReaders({ engine: R, deps: { store: hub.store, profileId: hub.me(), partnerStreak: async () => null }, kv: hub.kv, today: hub.today, now: hub.now, profile: baseProfile(today), units: {}, light: true }).readState({});
      const [done, total] = viewOf(() => S, { now: hub.now }).setsDone(); return { done, total };
    }),
    safe(async () => { const w = await hub.engine('water'); return { ml: w.total(today), goal: w.goal(today) }; }),
    has('todo', async () => { const t = await hub.engine('todo'), open = t.todayOpen().length, done = t.doneToday().length; return { open, done, total: open + done }; }),
  ]);
  return { schedule, diet, sets, water, tasks };
}

// which block is on now and which come next
export function placeInDay(s) {
  if (!s || !s.blocks.length) return { cur: null, next: [] };
  const cur = s.blocks.find((b) => s.now >= b.start && s.now < b.end) || null, next = s.blocks.filter((b) => b.start > s.now && !b.done);
  return { cur, next };
}
const left = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min ' : ''}left` : `${m} min left`);
export function sentence(d) {
  const out = [], s = d.schedule;
  if (s && s.total) { const { next } = placeInDay(s); out.push(`${s.done} of ${s.total} blocks done`); if (next[0]) out.push(`next ${next[0].title} at ${timeText(next[0].startHM)}`); }
  if (d.tasks) out.push(d.tasks.open ? `${d.tasks.open} ${d.tasks.open === 1 ? 'task' : 'tasks'} left today` : 'no tasks left today');
  if (!out.length) return 'Nothing planned today.';
  const t = out.join(' · '); return t[0].toUpperCase() + t.slice(1) + '.';
}
const litres = (ml) => String(Math.round(ml / 100) / 10);
const fr = (a, b) => (b > 0 ? Math.max(0, Math.min(1, a / b)) : 0);
export function ringRows(d) {
  return [
    ['diet', 'Eat', d.diet ? (d.diet.goal ? `${d.diet.eaten} / ${d.diet.goal} kcal` : d.diet.eaten ? `${d.diet.eaten} kcal` : 'No target') : '—', d.diet ? fr(d.diet.eaten, d.diet.goal) : 0],
    ['training', 'Move', d.sets ? (d.sets.total ? `${d.sets.done} / ${d.sets.total} sets` : 'Rest day') : '—', d.sets ? fr(d.sets.done, d.sets.total) : 0],
    ['water', 'Water', d.water ? `${litres(d.water.ml)} / ${litres(d.water.goal)} L` : '—', d.water ? fr(d.water.ml, d.water.goal) : 0],
    ['todo', 'Tasks', d.tasks ? `${d.tasks.done} / ${d.tasks.total}` : '—', d.tasks ? fr(d.tasks.done, d.tasks.total) : 0],
  ];
}
const set = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };

function fillThread(el, s) {
  const { cur, next } = placeInDay(s), n = s ? s.total : 0;
  set(el.querySelector('.wh .m'), `${n} ${n === 1 ? 'block' : 'blocks'}`);
  const li = el.querySelector('ol.thr li.cur'); if (!li) return;
  const head = cur || next[0];
  set(li.querySelector('.lb'), cur ? 'Now' : head ? `Next · ${timeText(head.startHM)}` : 'Now');
  set(li.querySelector('.tt2'), head ? head.title : n ? 'Day done' : 'Nothing scheduled');
  set(li.querySelector('.s'), cur ? `${left(cur.end - s.now)} · until ${timeText(cur.endHM)}${cur.done ? ' · done' : ''}` : head ? `${timeText(head.startHM)} to ${timeText(head.endHM)}` : n ? 'No more blocks today.' : 'Add a block in Schedule.');
  const bar = li.querySelector('.bar6 i'); if (bar) bar.style.width = cur ? `${Math.round(fr(s.now - cur.start, cur.end - cur.start) * 100)}%` : '0%';
  const rest = next.filter((b) => b !== head);
  el.querySelectorAll('ol.thr li.fut').forEach((f, i) => { const b = rest[i]; f.toggleAttribute('aria-hidden', !b); f.hidden = !b; set(f.querySelector('.nm'), b ? b.title : 'Free'); set(f.querySelector('.tm'), b ? timeText(b.startHM) : '—'); });
}
function fillNow(el, s) {
  const { cur, next } = placeInDay(s), head = cur || next[0];
  set(el.querySelector('.t'), head ? head.title : s && s.total ? 'Day done' : 'Nothing scheduled');
  set(el.querySelector('.s'), cur ? `${left(cur.end - s.now)} · until ${timeText(cur.endHM)}` : head ? `Starts at ${timeText(head.startHM)}` : 'No more blocks today.');
  const bar = el.querySelector('.pb i, .ln i'); if (bar) bar.style.width = cur ? `${Math.round(fr(s.now - cur.start, cur.end - cur.start) * 100)}%` : '0%';
  el.querySelector('[role="img"]')?.setAttribute('aria-label', cur ? `Current block ${Math.round(fr(s.now - cur.start, cur.end - cur.start) * 100)} % through` : 'No block now');
}
function fillRings(box, rows) {
  const by = new Map(rows.map((r, n) => [['diet', 'training', 'water', 'todo'][n], r])), items = [...box.querySelectorAll('ul li')];
  box.setAttribute('aria-label', items.map((li) => { const r = by.get(li.dataset.k); return `${r[1]} ${r[2]}`; }).join(', '));
  items.forEach((li) => set(li.querySelector('span'), by.get(li.dataset.k)[2]));
  const svg = box.querySelector('svg'); if (!svg) return;
  svg.querySelectorAll('circle.ring-v').forEach((c) => c.remove());
  [...svg.querySelectorAll('circle')].forEach((t) => {
    const row = by.get(t.dataset.k); if (!row || !row[3]) return;
    const v = t.cloneNode(), r = +t.getAttribute('r'), len = 2 * Math.PI * r;
    v.setAttribute('class', 'ring-v'); v.setAttribute('style', `stroke:var(--app-${row[0]}-graphic)`); v.setAttribute('stroke-linecap', 'round');
    v.setAttribute('stroke-dasharray', `${(len * row[3]).toFixed(1)} ${len.toFixed(1)}`); v.setAttribute('transform', `rotate(-90 ${t.getAttribute('cx')} ${t.getAttribute('cy')})`);
    svg.append(v);
  });
}
function fillSkyRings(box, d) {
  const rows = { todo: d.tasks ? [String(d.tasks.open), d.tasks.open === 1 ? 'to-do' : 'to-dos', fr(d.tasks.done, d.tasks.total)] : ['—', 'to-dos', 0],
    diet: d.diet ? [String(d.diet.eaten), 'kcal eaten', fr(d.diet.eaten, d.diet.goal)] : ['—', 'kcal eaten', 0],
    water: d.water ? [litres(d.water.ml) + ' L', 'water', fr(d.water.ml, d.water.goal)] : ['—', 'water', 0] };
  box.querySelectorAll('.rg').forEach((g) => { const r = rows[g.dataset.k]; if (!r) return; set(g.querySelector('b'), r[0]); set(g.querySelector('span'), r[1]); g.querySelector('.vl')?.setAttribute('stroke-dashoffset', (119.4 * (1 - r[2])).toFixed(1)); });
}
export function fillBanner(root, d) {
  if (!d) return;
  root.querySelectorAll('.thr-w').forEach((el) => fillThread(el, d.schedule));
  root.querySelectorAll('.card.now').forEach((el) => fillNow(el, d.schedule));
  root.querySelectorAll('.rings').forEach((el) => fillRings(el, ringRows(d)));
  root.querySelectorAll('.c-rings').forEach((el) => fillSkyRings(el, d));
}
