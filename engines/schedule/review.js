// Morning plan, evening shutdown and the weekly review (S-11, S-14). Pure: they take the day's items and give a card (words + the ids a tap acts on).
// items: [{id, title, start:min, end:min, cat, done, movable, type:'block'|'event'}] sorted by start.
import { hm } from './clock.js';
const words = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const rankOf = (it) => (it.type === 'event' ? 0 : it.cat === 'work' || it.cat === 'training' ? 1 : it.cat === 'meal' && /dinner/i.test(it.title) ? 2 : 3);
// "Your day: Gym 07:30, work 09:00-17:00, dinner 19:30. Two chores fit at 18:00. Looks right?"
export function morning(items, { fit = null, max = 3 } = {}) {
  const live = items.filter((i) => i.cat !== 'sleep' && !i.done);
  if (!live.length) return null;
  const top = live.slice().sort((a, b) => rankOf(a) - rankOf(b) || a.start - b.start).slice(0, max).sort((a, b) => a.start - b.start);
  const part = (i) => i.title + ' ' + hm(i.start) + (i.end - i.start >= 120 ? '\u2013' + hm(i.end) : '');
  let text = 'Your day: ' + top.map(part).join(', ') + '.';
  if (fit && fit.count > 0) text += ' ' + (NUM[fit.count] || fit.count) + (fit.count === 1 ? ' chore fits' : ' chores fit') + (fit.at != null ? ' at ' + hm(fit.at) : '') + '.';
  return { id: 'morning', title: 'Your day', text: text + ' Looks right?', items: top.map((i) => i.id), yes: 'Yes', no: 'Change', fit };
}
// "Evening: 7 of 9 done. Move 2 to tomorrow or let them go?"  Only blocks that may move are offered for tomorrow; the rest are let go.
export function evening(items) {
  const blocks = items.filter((i) => i.type === 'block' && i.cat !== 'sleep'), done = blocks.filter((i) => i.done), left = blocks.filter((i) => !i.done);
  if (!blocks.length) return null;
  const movable = left.filter((i) => i.movable), fixed = left.filter((i) => !i.movable);
  if (!left.length) return { id: 'evening', title: 'Evening', text: 'Evening: all ' + blocks.length + ' done. Nice day.', done: done.length, total: blocks.length, move: [], letGo: [], yes: null, no: null };
  const text = 'Evening: ' + done.length + ' of ' + blocks.length + ' done.' + (movable.length ? ' Move ' + movable.length + ' to tomorrow or let ' + (movable.length === 1 ? 'it' : 'them') + ' go?' : ' The rest can go.');
  return { id: 'evening', title: 'Evening', text, done: done.length, total: blocks.length, move: movable.map((i) => i.id), letGo: fixed.map((i) => i.id), yes: movable.length ? 'Move to tomorrow' : null, no: 'Let them go' };
}
// days: [{date, items}]; the week's planned and done minutes by category, the blocks that slipped, and ONE suggestion
export function weekly(days, metaOf = (k) => ({ label: k })) {
  const by = {}, slips = {};
  for (const d of days) for (const it of d.items) {
    if (it.type !== 'block' || it.cat === 'sleep' || it.cat === 'free') continue;
    const o = (by[it.cat] = by[it.cat] || { cat: it.cat, planned: 0, done: 0, blocks: 0, doneBlocks: 0 }), len = Math.max(0, it.end - it.start);
    o.planned += len; o.blocks++; if (it.done) { o.done += len; o.doneBlocks++; } else (slips[it.title] = slips[it.title] || { title: it.title, n: 0, starts: [] }, slips[it.title].n++, slips[it.title].starts.push(it.start));
  }
  const cats = Object.values(by).map((o) => ({ ...o, pct: o.planned ? Math.round((100 * o.done) / o.planned) : 0, label: metaOf(o.cat).label })).sort((a, b) => b.planned - a.planned);
  const planned = cats.reduce((s, c) => s + c.planned, 0), done = cats.reduce((s, c) => s + c.done, 0);
  const slip = Object.values(slips).filter((s) => s.n >= 3).sort((a, b) => b.n - a.n)[0];
  let suggestion = null;
  if (slip) { const common = slip.starts.sort((a, b) => a - b)[Math.floor(slip.starts.length / 2)]; suggestion = { kind: 'slip', title: slip.title, n: slip.n, text: slip.title + ' slipped ' + words(slip.n, 'time', 'times') + ', usually at ' + hm(common) + '. Try a different time?', action: { id: 'schedule.editBlock', label: 'Change its time', params: { title: slip.title } } }; }
  else if (planned && done / planned < 0.6) { const c = cats.filter((x) => x.blocks >= 3).sort((a, b) => a.pct - b.pct)[0]; if (c) suggestion = { kind: 'light', text: c.label + ' had the least done. Plan less of it next week?', action: { id: 'schedule.open', label: 'Open the plan', params: {} } }; }
  else if (planned) suggestion = { kind: 'keep', text: 'A steady week. Keep the same plan.', action: null };
  return { plannedMin: planned, doneMin: done, pct: planned ? Math.round((100 * done) / planned) : null, cats, suggestion, enough: days.filter((d) => d.items.some((i) => i.type === 'block')).length >= 3 };
}
// at most two cards at once, ranked (docs/product/schedule-ten.md risk "too many cards"): replan first, then the one for this time of day, then the weekly review
export function rankCards(cards, max = 2) {
  const order = { replan: 0, morning: 1, evening: 1, weekly: 2, proposal: 3 };
  return cards.filter(Boolean).sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9)).slice(0, max);
}
// when each card is due: morning 05:00-11:00, evening 20:00-23:30 (the person's setting can change these), weekly on Sunday evening
export const WHEN = { morning: [300, 660], evening: [1200, 1410] };
export const dueNow = (kind, nowMin, weekdayNum, w = WHEN) => (kind === 'weekly' ? weekdayNum === 0 && nowMin >= 1080 : nowMin >= w[kind][0] && nowMin < w[kind][1]);
