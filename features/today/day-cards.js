// Today's cards (D-04…D-09, D-14, D-18, D-20, D-24): reads each app through its own engine, draws the cards and runs their buttons.
// An app that cannot be read (not shared, not owned, offline on a first visit) is left out: no count, no title.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import * as M from './day-model.js';
import { dedupeScreen, without, unique } from './dedupe.js';
import { say, formSheet, list, info, button, note, head } from './settings-ui.js';
import * as P from './prefs-store.js';
import { planSheet, installDrag, slotsFrom, chipTimes } from './plan-time.js';
import { timeText } from '../../core/ui/time-text.js';

const STATE = { kind: 'settings', id: 'todayDay' };
const safe = async (f, fallback = null) => { try { return await f(); } catch { return fallback; } };
const APP = { task: 'todo', bill: 'budget', chore: 'chores', block: 'schedule' };

export async function readState(h) { const r = await safe(() => h.store.get(STATE)); return r && !r.deleted ? r : {}; }
export async function writeState(h, patch) {
  const { id, kind, owner, deleted, createdAt, updatedAt, createdBy, updatedBy, schema, v, ...cur } = await readState(h);
  await h.store.create('settings', { ...cur, ...patch }, { id: STATE.id });
}

export async function gather(h, { owned = () => true, partner = null, hour = 0, nowMin = 0 } = {}) {
  const today = h.today(), me = h.me(), has = (a, f, d) => (owned(a) ? safe(f, d) : Promise.resolve(d));
  const tasks = await has('todo', async () => (await h.engine('todo')).tasks(), []);
  const chores = await has('chores', async () => (await h.adapter('chores')).due(today), []);
  const bills = await has('budget', async () => (await h.adapter('budget')).billsDue(7), []);
  const schedule = await has('schedule', async () => (await h.engine('schedule')).day(today), null);
  const free = await has('schedule', async () => (await h.engine('schedule')).freeSlots(today, { minutes: 5 }), []);
  const workouts = await has('training', async () => (await (await h.engine('training')).lifts({ days: 7 })).map((w) => w.date), []);
  const samples = (await safe(() => h.store.query('healthInbox', [['start', '>=', h.now() - 3 * 864e5]]), [])) || [];
  const history = await has('chores', async () => (await (await h.engine('chores')).load()).history.filter((x) => x.choreId && !x.kind).map((x) => x.date), []);
  const state = await readState(h);
  return { today, me, partner: partner && partner.uid, partnerName: partner?.displayName || '', hour, nowMin, tasks, chores, bills,
    blocks: (schedule?.blocks || []).map((b) => ({ id: b.id, title: b.title, startHM: b.startHM, done: !!b.done, link: b.link, start: b.start, end: b.end })), free, workouts, history, samples, state, owned };
}

// ----- what to show -----
export function model(d) {
  const c = M.candidates(d), st = d.state.date === d.today ? d.state : {};
  const picks = st.confirmed ? M.pickState(st.picks || [], c, st.done || []) : M.morningPick(c, st.dropped || []);
  const showPicks = picks.length > 0 && (st.confirmed ? picks.some((p) => !p.done) : d.hour >= 4 && d.hour < 12);
  const shownPicks = showPicks ? unique(picks) : [], needs = unique(without(M.needsYou(d), shownPicks)), cap = M.capacity({ ...d, now: d.nowMin }), rev = M.review(d), hl = M.health(d.samples), wk = M.recap({ tasks: d.tasks, choreDays: d.history, workoutDays: d.workouts, today: d.today });
  const evening = d.hour >= 18 || d.hour < 4, sunday = new Date(d.today + 'T00:00:00Z').getUTCDay() === 0;
  return { today: d.today, confirmed: !!st.confirmed, picks: unique(picks), showPicks, needs, cap, rev: evening && rev.total && st.reviewed !== d.today ? rev : null,
    health: hl, recap: sunday || evening ? wk : null, week: wk, onboard: !d.state.onboarded, partnerName: d.partnerName, partner: d.partner ? partnerModel(d) : null };
}
function partnerModel(d) {
  const mine = (t) => (t.assignees || []).includes(d.me), theirs = (t) => (t.assignees || []).includes(d.partner), open = d.tasks.filter((t) => !t.done && !t.deleted);
  const given = open.filter((t) => t.givenBy === d.partner && mine(t)).length, gave = open.filter((t) => t.givenBy === d.me && theirs(t)).length;
  const chores = { me: d.chores.filter((x) => x.who === d.me).length, them: d.chores.filter((x) => x.who === d.partner).length };
  const bills = d.bills.filter((b) => !b.paid && b.scope === 'shared').length;
  return { given, gave, chores, bills };
}

export { dedupeScreen };      // LAUNCH A16: the one place is dedupe.js

// ----- drawing -----
const card = (key, app, icon, title, body, extra = '') => `<section class="card day-card" data-app="${app}" data-card="${key}" aria-label="${esc(title)}"><div class="day-head">${ic(icon, 'icon--s')}<h3>${esc(title)}</h3>${extra}</div>${body}</section>`;
const btn = (act, label, cls = 'btn--secondary', aria = '') => `<button type="button" class="btn btn--s ${cls}" data-act="${esc(act)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(label)}</button>`;
const row = (app, title, why, actions = '', done = false, key = '') => `<li class="day-row${done ? ' is-done' : ''}" data-app="${app}"><span class="day-dot" aria-hidden="true">${done ? ic('check', 'icon--s') : ''}</span>${key ? `<button type="button" class="day-text day-open" data-act="day.menu|${esc(key)}" aria-haspopup="menu">` : '<span class="day-text">'}<b>${esc(title)}</b><span>${esc(done ? 'Done' : why)}</span>${key ? '</button>' : '</span>'}${actions}</li>`;
const rows = (x) => `<ul class="day-list" role="list">${x}</ul>`;
const foot = (x) => `<div class="day-foot">${x}</div>`;
// a task row can get a time today: a Plan button (chips of the next free times) and the row can be dragged onto a free time (plan-time.js)
const plannable = (n, html) => (n.kind !== 'task' ? html : html.replace('<li class="day-row', `<li data-pt-task="${esc(n.id)}" class="day-row`).replace(/(<\/span>)?<\/li>$/, (m0, sp) => btn('day.plan|' + n.id, 'Plan', 'btn--plain', 'Plan a time: ' + n.title) + (sp || '') + '</li>'));
const actOf = (n) => (n.kind === 'bill' ? btn('day.done|bill:' + n.id, 'Pay', 'btn--secondary', 'Pay ' + n.title) : btn('day.done|' + n.kind + ':' + n.id, 'Done', 'btn--secondary', 'Done: ' + n.title));
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);

export function cardsHTML(m) {
  const out = [];
  if (m.onboard) out.push(card('onboard', 'today', 'sparkles', 'Set up Today', `${foot(btn('day.onboard', 'Start', 'btn--primary') + btn('day.skip', 'Not now', 'btn--plain'))}`));
  if (m.showPicks) {
    const left = m.picks.filter((p) => !p.done).length;
    out.push(m.confirmed
      ? card('picks', 'today', 'list-checks', 'Today’s picks', rows(m.picks.map((p) => (p.done ? (x) => x : (x) => plannable(p, x))(row(APP[p.kind], p.title, p.why, p.done || p.kind === 'block' ? '' : actOf(p), p.done, p.key))).join('')), `<small>${left} left</small>`).replace('</ul>', '</ul><div class="day-foot"><button type="button" class="btn btn--s btn--secondary" data-act="day.focus">Focus</button></div>')
      : card('pick', 'today', 'sun', `${m.picks.length} ${m.picks.length === 1 ? 'thing matters' : 'things matter'} today`, rows(m.picks.map((p) => row(APP[p.kind], p.title, p.why, `<button type="button" class="btn btn--s btn--plain day-x" data-act="day.drop|${esc(p.key)}" aria-label="Leave out ${esc(p.title)}">${ic('x', 'icon--s')}</button>`, false, p.key)).join('')) + foot(btn('day.confirm', 'Confirm', 'btn--primary') + btn('day.focus', 'Focus'))));
  }
  if (m.needs.length) out.push(card('needs', 'todo', 'bell', 'Needs you', rows(m.needs.slice(0, 5).map((n) => plannable(n, row(APP[n.kind], n.title, n.why, `<span class="day-acts">${actOf(n)}${n.kind === 'task' && n.late ? btn('day.today|' + n.id, 'Today', 'btn--plain', 'Move to today: ' + n.title) : ''}</span>`, false, n.kind + ':' + n.id))).join('')) + (m.needs.length > 5 ? foot(btn('open|todo', `${m.needs.length - 5} more`, 'btn--plain')) : ''), `<small>${m.needs.length}</small>`));
  if (m.cap) out.push(card('capacity', 'schedule', 'timer', 'Too much for today', `<p class="t-subhead">${hm(m.cap.planned)} planned, ${hm(m.cap.open)} open. An estimate.</p><p class="wsub">${esc(m.cap.move.map((t) => t.title).join(', '))}</p>${foot(btn('day.move', m.cap.move.length === 1 ? 'Move 1 to tomorrow' : `Move ${m.cap.move.length} to tomorrow`, 'btn--primary'))}`));
  if (m.rev) out.push(card('review', 'today', 'moon', 'Evening review', `<p class="day-big">${m.rev.done} of ${m.rev.total} done</p>${m.rev.left.length ? `<p class="wsub">${esc(m.rev.left.slice(0, 3).map((t) => t.title).join(', '))}${m.rev.left.length > 3 ? ' and more' : ''}</p>` : ''}${foot((m.rev.left.length ? btn('day.tomorrow', `Move ${m.rev.left.length} to tomorrow`, 'btn--primary') : '') + btn('day.close', 'Close the day'))}`));
  if (m.health) {
    const h = m.health, cell = (v, l) => (v == null ? '' : `<div><b>${esc(v)}</b><small>${l}</small></div>`), when = h.at ? new Date(h.at) : null;
    out.push(card('health', 'training', 'heart', 'Health', `<div class="day-stats">${cell(h.steps == null ? null : Math.round(h.steps).toLocaleString('en-US'), 'steps')}${cell(h.sleep == null ? null : hm(Math.round(h.sleep)), 'sleep')}${cell(h.weight == null ? null : h.weight + ' kg', 'weight')}</div>`, when ? `<small>Updated ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}</small>` : ''));
  }
  if (m.partner) {
    const p = m.partner, n = m.partnerName;
    const r = [p.given && row('todo', `${p.given} from ${n}`, 'Tasks given to you'), p.gave && row('todo', `${p.gave} for ${n}`, 'Tasks you gave'), (p.chores.me || p.chores.them) && row('chores', 'Chores today', `You ${p.chores.me}, ${n} ${p.chores.them}`), p.bills && row('budget', `${p.bills} shared ${p.bills === 1 ? 'bill' : 'bills'}`, 'Due this week')].filter(Boolean);
    if (r.length) out.push(card('partner', 'today', 'users', `You and ${n}`, rows(r.join(''))));
  }
  if (m.recap) out.push(card('recap', 'today', 'chart-column', 'Your week', `<p class="t-subhead">${esc(m.recap.text)}</p><div class="day-bars" role="img" aria-label="Finished per day, Monday to Sunday: ${m.recap.byDay.join(', ')}">${m.recap.byDay.map((v) => `<span style="height:${8 + Math.round((v / Math.max(1, ...m.recap.byDay)) * 40)}px"></span>`).join('')}</div>`));
  return out;
}

// ----- buttons -----
const tomorrow = (d) => M.addDays(d, 1);
async function moveTasks(h, list, to) {
  const t = await h.engine('todo'), undos = [];
  for (const x of list) { const r = await t.move(x.id, to); if (r && r.undo) undos.push(r.undo); }
  return async () => { for (const u of undos.reverse()) await u(); };
}
async function finish(h, key) {
  const [kind, ...rest] = key.split(':'), id = rest.join(':');
  if (kind === 'task') { const r = await (await h.engine('todo')).tick(id); return r && r.undo; }
  if (kind === 'chore') { const r = await (await h.adapter('chores')).tick(id, true); return r.ok && r.undo; }
  if (kind === 'bill') { const r = await (await h.adapter('budget')).pay(id); return r.ok && r.undo; }
  if (kind === 'block') { const s = await h.adapter('schedule'), token = await s.tick({ blockId: id }); return () => s.untick(token); }
  return null;
}

// ctx: {hub(), owned, partner(), viewing, redraw(), open(app), sharing()}
export function createCards(ctx) {
  let data = null, html = [], run = 0;
  async function refresh() {
    const mine = ++run;
    if (ctx.viewing?.()) { html = []; return html; }     // the cards are the holder's own
    const h = await ctx.hub(), now = new Date(h.now()), t = ctx.clock();
    const d = await gather(h, { owned: ctx.owned, partner: ctx.partner(), hour: t.hour, nowMin: t.minutes });
    if (mine !== run) return html;
    data = d; html = cardsHTML(model(d)); return html;
  }
  const taskOf = (id) => (data?.tasks || []).find((t) => t.id === id) || null, minutesOf = (id) => +(taskOf(id)?.est) || 30;
  const slotsOf = () => (data ? slotsFrom(data.free, ctx.clock().minutes, 30) : []);
  async function planAt(id, at) {            // the task gets this time today: To-Do's own edit (Schedule draws it as a block); one Undo
    const h = await ctx.hub(), r = await (await h.adapter('todo')).edit(id, { due: data.today, dueTime: at }); if (!r || !r.ok) return say('That task could not be moved. Try again.', null, 'error');
    return after(`${taskOf(id)?.title || 'Task'} at ${timeText(at)} today`, r.undo);
  }
  installDrag({ slots: () => (data ? slotsFrom(data.free, ctx.clock().minutes, 30) : []), minutes: minutesOf, drop: (id, at) => planAt(id, at).catch(() => {}),
    targets: () => { const vis = (e) => e && e.getClientRects().length > 0; const thr = [...document.querySelectorAll('.thr-w ol.thr')].find(vis); return thr || [...document.querySelectorAll('.widget[data-type="schedule"]')].find(vis) || null; } });
  const after = async (message, undo) => { await refresh(); ctx.redraw(); if (message) say(message, undo ? async () => { await undo(); await refresh(); ctx.redraw(); } : null); };
  async function act(name, arg, el) {
    const h = await ctx.hub(), m = data && model(data), st = data?.state.date === data?.today ? data.state : {};
    const set = async (patch) => { const before = await readState(h); await writeState(h, { date: data.today, ...patch }); return () => writeState(h, { date: before.date || null, confirmed: !!before.confirmed, picks: before.picks || [], dropped: before.dropped || [], reviewed: before.reviewed || null, onboarded: !!before.onboarded }); };
    if (name === 'confirm') return after('Picked for today', await set({ confirmed: true, picks: m.picks.map(({ key, kind, id, title, why }) => ({ key, kind, id, title, why })) }));
    if (name === 'drop') return after('Left out', await set({ confirmed: false, dropped: [...(st.dropped || []), arg] }));
    if (name === 'done') return after('Done', await finish(h, arg));
    if (name === 'today') return after('Moved to today', await moveTasks(h, [{ id: arg }], data.today));
    if (name === 'plan') { const x = taskOf(arg), times = chipTimes(slotsOf(), minutesOf(arg)); return planSheet(formSheet, { title: x ? x.title : 'Task', times, pick: (at) => planAt(arg, at) }); }
    if (name === 'move') return after('Moved to tomorrow', await moveTasks(h, m.cap.move, tomorrow(data.today)));
    if (name === 'tomorrow') return after('Moved to tomorrow', await moveTasks(h, m.rev.left, tomorrow(data.today)));
    if (name === 'close') return after('Day closed', await set({ reviewed: data.today }));
    if (name === 'skip') return after('Set up is in Settings', await set({ onboarded: true }));
    if (name === 'onboard') return onboarding(ctx, async () => { await writeState(h, { onboarded: true }); await after(); });
    if (name === 'focus') return focus(h, m, async (key) => after('Done', await finish(h, key)), arg);
    if (name === 'menu' && el) {
      const x = [...m.picks, ...m.needs].find((p) => (p.key || p.kind + ':' + p.id) === arg); if (!x) return null;
      const t = x.kind === 'block' ? data.blocks.find((b) => b.id === x.id) : null, link = t?.link?.app && t.link.app !== 'url' ? t.link.app : '';
      return (await import('./menus.js')).dayMenu(el, { title: x.title, app: APP[x.kind], canDrop: !data.state.confirmed || data.state.date !== data.today ? !!el.closest('[data-card="pick"]') : false,
        linked: link, focus: () => act('focus', arg), drop: () => act('drop', arg), open: (app) => ctx.open(app) });
    }
    return null;
  }
  return { refresh, act, html: () => html };
}

// ----- focus: only the current item, with a Clock focus session -----
async function focus(h, m, done, want) {
  const now = (data) => [...data.picks, ...data.needs].find((p) => want && (p.key || p.kind + ':' + p.id) === want) || data.picks.find((p) => !p.done) || data.needs[0];
  const item = now(m), key = item && (item.key || item.kind + ':' + item.id);
  const clock = await safe(() => h.engine('clock'));
  let running = false;
  return formSheet('Focus', () => (item ? `<p class="day-focus">${esc(item.title)}</p><p class="wsub">${esc(item.why)}</p>` + button('f.done', 'Done', 'btn--primary', 'check') + (clock ? button('f.start', running ? 'Stop timer' : 'Start timer', 'btn--secondary', 'timer') : '') : note('Nothing to focus on.')),
    async (k, v, el, s) => {
      if (k === 'f.start') { if (running) await clock.endFocus(); else await clock.startFocus(); running = !running; return true; }
      if (k === 'f.done') { if (running) await safe(() => clock.endFocus()); await s.close(true); await done(key); return false; }
      return false;
    });
}

// ----- first run: five steps, each can be skipped -----
const STEPS = [
  ['Your name and look', 'o.account', 'Open account'], ['Theme', 'o.display', 'Choose'], ['Widgets on Today', 'o.layout', 'Choose'], ['Someone you live with', 'o.sharing', 'Invite'], ['Health from your phone', 'o.health', 'Connect'],
];
function onboarding(ctx, finished) {
  let i = 0;
  return formSheet('Set up Today', () => `<p class="list-head">Step ${i + 1} of ${STEPS.length}</p>` + list(info(STEPS[i][0], '', button(STEPS[i][1], STEPS[i][2], 'btn--primary btn--s'))) + button('o.next', i === STEPS.length - 1 ? 'Finish' : 'Skip', 'btn--neutral'),
    async (k, v, el, s) => {
      if (k === 'o.next') { if (++i < STEPS.length) return true; await s.close(true); await finished(); return false; }
      if (k === 'o.health') { await connectHealth(ctx); return true; }
      ctx.open(k.slice(2)); return true;
    });
}
export function connectHealth(ctx) {
  let token = '';
  return formSheet('Health from your phone', () => head('Apple Shortcuts') + list(info('1. Create a code') + info('2. In Shortcuts, send steps, sleep and weight with this code') + info('3. Run it each morning')) +
    (token ? list(info(token, 'Shown once', button('hl.copy', 'Copy', 'btn--secondary btn--s'))) : button('hl.make', 'Create code', 'btn--primary')),
  async (k) => {
    const h = await ctx.hub();
    if (k === 'hl.make') { if (!h.call) throw new Error('Connect once you are signed in.'); const r = await safe(() => h.call('healthTokenCreate', { label: 'Shortcut' })); token = r?.token || ''; if (!token) say('That needs the health plan and a connection.', null, 'error'); }
    else if (k === 'hl.copy') { await navigator.clipboard?.writeText(token); say('Code copied'); }
    return true;
  });
}
export const hidden = () => P.get('hidePrivate') === '1';
