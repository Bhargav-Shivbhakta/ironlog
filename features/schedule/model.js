// The model between the Schedule engine and the widget: loads the week once (days, linked items, free time, cards, automations), answers the
// widget's questions synchronously, and wraps each action so it returns {msg, undo}. No UI here.
import { iconOf } from '../../engines/schedule/categories.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { createInsights } from '../../engines/insights/engine.js';
import { SCHEDULE_DEFS, insightData } from '../../engines/schedule/insights.js';
import { dueNow } from '../../engines/schedule/review.js';
import { toMin, hm } from '../../engines/schedule/clock.js';

export const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dom = (key) => +key.slice(8);
export const monthOf = (key) => MONTHS[+key.slice(5, 7) - 1];
export const longDate = (key) => DAY_LONG[weekday(key)] + ' ' + dom(key) + ' ' + monthOf(key);
export const LINK_LABEL = { training: 'Training', diet: 'Diet', todo: 'To-Do', tasks: 'To-Do', chores: 'Chores', skin: 'Skin', grocery: 'Grocery' };
export const LINK_ICON = { tasks: 'circle-check-big', chores: 'spray-can', skin: 'sparkles', diet: 'apple', training: 'dumbbell', grocery: 'shopping-basket' };
export const LINK_HEAD = { tasks: 'Tasks', chores: 'Chores', skin: 'Skin steps', diet: 'Meals', training: 'Training', grocery: 'Grocery' };

export function createModel({ engine: S, today, hhmm, kv, deps = {}, names = {}, nameOf = (x) => x }) {
  const m = { engine: S, kv, ui: { view: 0, hidePast: false, q: '' }, b: null, today, nameOf, apps: deps.apps || {} };
  const dayName = (key, t) => (key === t ? 'Today' : key === addDays(t, 1) ? 'Tomorrow' : DAY_LONG[weekday(key)]);
  m.dayName = (key) => dayName(key, m.b ? m.b.today : today());
  m.longDate = longDate;
  const rn = () => S.rnow();

  m.load = async () => {
    const r = rn(), t = r.date, days = [];
    for (let i = 0; i < 7; i++) days.push(await S.day(addDays(t, i)));
    const linked = {};
    for (const i of [0, 1]) for (const b of days[i].blocks) { const L = await S.linkedOf(days[i].date, b.id); if (Object.values(L).some((a) => a.length)) linked[days[i].date + '|' + b.id] = L; }
    const settings = await S.settings(), modes = await S.automations.modes();
    const free = await S.freeWindows(t).catch(() => []);
    const rp = await S.replan(t).catch(() => ({ moves: [], card: null }));
    const wd = weekday(t), cards = [];
    const lastDay = days[0], noon = r.minutes;
    if (settings.review.morning && dueNow('morning', noon, wd) && !(await kv.get('sch.rev.morning.' + t))) { const c = await S.morning(t); if (c) cards.push({ ...c, kind: 'morning' }); }
    if (settings.review.evening && dueNow('evening', noon, wd) && !(await kv.get('sch.rev.evening.' + t))) { const c = await S.evening(t); if (c && (c.move.length || c.letGo.length || !c.yes)) cards.push({ ...c, kind: 'evening' }); }
    const proposals = await S.automations.proposals(), runs = await S.automations.runs();
    const fs = S.focusState(); let banner = null; try { await S.noticeSync(t); banner = await S.banner(); } catch { banner = null; }
    for (const d of Object.keys(m.extra || {})) { const r = await S.dayOn(d); if (r.day) m.extra[d] = r.day; }
    let tray = []; try { tray = m.apps.tasks && m.apps.tasks.unplaced && m.apps.tasks.fit ? ((await m.apps.tasks.unplaced()) || []) : []; } catch { tray = []; }      // To place, on the day's timeline
    m.b = { fs, banner, today: t, now: r.minutes, days, linked, settings, modes, free, replan: rp, cards, proposals, runs, focus: { minutes: await S.focusToday().catch(() => 0) }, lastDay, tray };
    return m.b;
  };

  // ----- reads -----
  m.dayAt = (i) => m.b.days[i];
  m.hidden = () => new Set(m.b.settings.hidden || []);
  m.catMeta = (k) => { const c = m.b.days[0].cats.find((x) => x.key === k); return c || { key: k, label: k, color: 'var(--color-graphic)' }; };
  m.catColor = (k) => m.catMeta(k).color;
  m.catIcon = (k) => iconOf(m.catMeta(k));
  m.items = (i, all) => { const d = m.b.days[i], h = m.hidden(); return d.items.filter((x) => x.type !== 'source' || true).filter((x) => all || !h.has(x.cat)).filter((x) => !(i === 0 && m.ui.hidePast && !all && ['done', 'missed', 'past'].includes(x.state))); };
  m.extra = {};
  m.focus = () => { const f = m.b && m.b.fs; return f ? { left: String(Math.floor(f.left / 60)).padStart(2, '0') + ':' + String(f.left % 60).padStart(2, '0'), paused: f.paused, label: f.label } : null; };
  m.find = (id, date) => { for (const d of [...m.b.days, ...Object.values(m.extra)]) { if (date && d.date !== date) continue; const x = d.items.find((q) => q.id === id); if (x) return { ...x, dayIndex: m.b.days.indexOf(d) }; } return null; };
  m.current = () => m.b.days[0].blocks.find((x) => x.state === 'now') || null;
  m.nextUp = () => m.b.days[0].items.filter((x) => x.type !== 'travel' && x.start > m.b.now && x.cat !== 'sleep')[0] || null;
  m.linkedOf = (date, id) => m.b.linked[date + '|' + id] || {};
  m.linkedList = (date, id) => Object.entries(m.linkedOf(date, id)).filter(([, a]) => a.length);
  m.openMin = () => m.b.free.reduce((a, w) => a + w.end - w.start, 0);
  m.counts = (i) => { const L = Object.entries(m.b.linked).filter(([k]) => k.startsWith(m.b.days[i].date + '|')).flatMap(([, v]) => v); const c = (k) => L.filter(() => true).length; const by = (k) => Object.entries(m.b.linked).filter(([kk]) => kk.startsWith(m.b.days[i].date + '|')).flatMap(([, v]) => v[k] || []).filter((x) => !x.done).length; return { tasks: by('tasks'), chores: by('chores') }; };
  m.setView = (v) => { m.ui.view = v === 'week' ? 'week' : +v; };
  m.proposalOf = (id) => m.b.proposals.find((p) => p.ruleId === id);

  // ----- actions: each returns {msg, undo?} -----
  m.tick = async (date, id, force) => {
    const it = m.find(id, date); if (!it) return null;
    const done = force == null ? !it.done : force, r = await S.tick(date, id, done);
    return { msg: done ? it.title + ' done' : it.title + ' not done', undo: r.undo };
  };
  m.tickLinked = async (app, id, done, label) => { const a = m.apps[app]; if (!a || !a.tick) return { msg: 'Open ' + (LINK_LABEL[app] || app) + ' to change this', noUndo: true }; await a.tick(id, done); return { msg: label + (done ? ' ticked in ' : ' unticked in ') + (LINK_LABEL[app] || app), undo: async () => { await a.tick(id, !done); } }; };
  m.kvDone = async (k) => kv.set(k, 1);
  m.insights = async () => createInsights(SCHEDULE_DEFS).run(await insightData(S), { today: m.b.today, viewer: 'me', owner: 'me' });
  m.timeOf = hm; m.minOf = toMin;
  return m;
}
