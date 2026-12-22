// Four Today cards (docs/product/today-ten.md D-21, D-22, D-13 and the daily brief): Plan my day, Surprise me, Other calendars,
// Daily brief. Loaded only when one of them is drawn (features/integration/lazy.js). Every change offers Undo; nothing is made up:
// with AI off the plan is made on the phone from the person's own tasks, and a service without a key says so in plain words.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { say, formSheet, button, note } from './settings-ui.js';
import * as P from './prefs-store.js';
import { getHub } from '../hub-ref.js';
import { BRAND } from '../../core/brand.js';

const safe = async (f, fallback = null) => { try { return await f(); } catch { return fallback; } };
const minOf = (s) => { const [h, m] = String(s || '').split(':').map(Number); return h * 60 + (m || 0); };
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const WD = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
const weekdayOf = (date) => WD[new Date(date + 'T00:00:00Z').getUTCDay()];
const mine = (h, t) => !(t.assignees || []).length || t.assignees.includes(h.me());

const btn = (act, label, cls = 'btn--secondary', aria = '') => `<button type="button" class="btn btn--s ${cls}" data-card="${esc(act)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(label)}</button>`;
const sub = (t) => `<p class="widget-sub">${esc(t)}</p>`;
const foot = (x) => `<div class="tcd-foot">${x}</div>`;
const line = (lead, title, extra = '') => `<li class="tcd-row">${lead ? `<span class="tcd-tm">${esc(lead)}</span>` : ''}<span class="tcd-t">${esc(title)}</span>${extra}</li>`;
const lines = (x) => `<ul class="tcd-list" role="list">${x}</ul>`;
const big = (n, words) => `<p class="widget-big">${esc(n)}</p>${sub(words)}`;

async function openTasks(h) {
  const t = await safe(async () => { const e = await h.engine('todo'); await e.load?.(); return e; });
  if (!t) return { todo: null, list: [] };
  const today = h.today();
  return { todo: t, list: t.tasks().filter((x) => !x.done && !x.deleted && mine(h, x) && (!x.due || x.due <= today)) };
}

// ----- Plan my day -----
let plan = null;                    // {date, rows: [{id, title, start}], reasons, by: 'ai' | 'phone'}
const aiOn = async (h) => { await safe(() => h.ai?.load()); return !!(h.ai?.on() && h.call); };

// tasks without a time into the free gaps after now, most important first
export function localPlan(tasks, free, nowMin, max = 5) {
  const gaps = free.map((s) => ({ start: Math.ceil(Math.max(s.start, nowMin + 5) / 15) * 15, end: s.end })).filter((s) => s.end - s.start >= 15);
  const out = [];
  const order = [...tasks].filter((t) => !t.dueTime).sort((a, b) => (b.priority || 0) - (a.priority || 0) || String(a.due || '9').localeCompare(String(b.due || '9')) || a.title.localeCompare(b.title));
  for (const t of order) {
    const need = Math.max(15, Math.min(120, t.est || 30)), gap = gaps.find((g) => g.end - g.start >= need);
    if (!gap) continue;
    out.push({ id: t.id, title: t.title, start: hm(gap.start) }); gap.start += need;
    if (out.length >= max) break;
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
async function makePlan(h) {
  const today = h.today(), { list } = await openTasks(h), tasks = list.filter((t) => !t.dueTime);
  const sched = await safe(() => h.engine('schedule')), day = sched ? await safe(() => sched.day(today)) : null;
  const free = (sched && await safe(() => sched.freeSlots(today, { minutes: 15 }))) || [{ start: 540, end: 1260 }];
  const phone = () => ({ date: today, by: 'phone', rows: localPlan(tasks, free, h.nowMin()), reasons: [] });
  if (!tasks.length || !(await aiOn(h))) return phone();
  const wd = weekdayOf(today), wake = (await safe(() => sched.wakeSleep(today))) || { wake: '07:00', sleep: '22:30' };
  const events = (day?.blocks || []).filter((b) => b.startHM && b.end > b.start).slice(0, 30).map((b) => ({ day: wd, start: b.startHM, end: hm(b.end % 1440), title: String(b.title).slice(0, 60) }));
  const habits = tasks.slice(0, 12).map((t) => ({ title: String(t.title).slice(0, 60), minutes: Math.max(5, Math.min(240, t.est || 30)), perWeek: 1 }));
  const r = await safe(() => h.call('aiRun', { task: 'schedule.planWeek', input: { wake: wake.wake, sleep: wake.sleep, work: [], events, habits, goals: [] } }));
  const blocks = r?.source === 'ai' ? (r.result?.blocks || []).filter((b) => b.day === wd) : [];
  const rows = [];
  for (const b of blocks) { const t = tasks.find((x) => x.title.slice(0, 60).toLowerCase() === String(b.title).toLowerCase()); if (t && minOf(b.start) > h.nowMin() && !rows.some((x) => x.id === t.id)) rows.push({ id: t.id, title: t.title, start: b.start }); }
  if (!rows.length) return { ...phone(), failed: true };
  return { date: today, by: 'ai', rows: rows.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6), reasons: (r.result.reasons || []).slice(0, 2).map(String) };
}
async function dayplan(h, size) {
  if (plan && plan.date !== h.today()) plan = null;
  const on = await aiOn(h);
  if (plan && plan.rows.length) {
    if (size === 'S') return big(plan.rows[0].start, plan.rows[0].title) + foot(btn('plan.add', 'Set', 'btn--primary', 'Set these times: ' + plan.rows.length + ' tasks'));
    const n = size === 'M' ? 3 : 6;
    return lines(plan.rows.slice(0, n).map((r) => line(r.start, r.title)).join('')) + (size === 'L' && plan.reasons.length ? sub(plan.reasons.join(' ')) : '') +
      (size === 'L' && plan.failed ? sub('AI did not answer. This plan was made on your phone.') : '') + foot(btn('plan.add', 'Set these times', 'btn--primary') + btn('plan.drop', 'Not now', 'btn--plain'));
  }
  const why = plan ? 'Nothing to place: no open task without a time fits today.' : on ? 'AI fits today’s tasks around your plans.' : 'AI is off. Your tasks are placed on this phone.';
  if (size === 'S') return big('Plan', on ? 'my day' : 'my day · AI off') + foot(btn('plan.make', 'Plan', 'btn--primary', 'Plan my day'));
  return sub(why) + foot(btn('plan.make', 'Plan my day', 'btn--primary'));
}

// ----- Surprise me -----
let pick = null, lastKey = '';
export function weighted(pool, random = Math.random) {
  const total = pool.reduce((n, x) => n + x.weight, 0);
  let r = random() * total;
  for (const x of pool) { r -= x.weight; if (r < 0) return x; }
  return pool[pool.length - 1] || null;
}
async function pool(h) {
  const today = h.today(), { list } = await openTasks(h);
  const days = (d) => (d && d < today ? Math.round((Date.parse(today) - Date.parse(d)) / 864e5) : 0);
  const out = list.map((t) => ({ key: 'task:' + t.id, id: t.id, kind: 'task', title: t.title, why: days(t.due) ? `${days(t.due)} ${days(t.due) === 1 ? 'day' : 'days'} late` : t.due ? 'Due today' : 'No date', weight: 1 + (t.priority || 0) + (t.due ? 1 : 0) + Math.min(days(t.due), 6) / 2 }));
  const chores = (await safe(async () => (await h.adapter('chores')).due(today))) || [];
  for (const c of chores) if (!c.who || c.who === h.me()) out.push({ key: 'chore:' + c.id, id: c.id, kind: 'chore', title: c.title, why: c.late ? `${c.late} ${c.late === 1 ? 'day' : 'days'} late` : 'Chore today', weight: 2 + Math.min(c.late || 0, 6) / 2 });
  return out;
}
async function roulette(h, size) {
  const all = await pool(h);
  if (pick && !all.some((x) => x.key === pick.key)) pick = null;
  if (!all.length) return size === 'S' ? big('0', 'to pick from') : sub('Nothing open to pick from.');
  if (!pick) return (size === 'S' ? big(String(all.length), 'open') : sub(`${all.length} open ${all.length === 1 ? 'thing' : 'things'}. Late and important ones come up more often.`)) + foot(btn('spin', 'Surprise me', 'btn--primary'));
  if (size === 'S') return `<p class="tcd-pick">${esc(pick.title)}</p>` + foot(btn('spin.done', 'Done', 'btn--secondary', 'Done: ' + pick.title));
  return `<p class="tcd-pick">${esc(pick.title)}</p>${sub(pick.why)}` + foot(btn('spin.done', 'Done', 'btn--primary') + btn('spin', 'Another', 'btn--secondary'));
}

// ----- Other calendars (Google, links) -----
async function calendars(h) {
  const E = await h.engine('calendar'); await E.load(); await E.ready();
  const status = await safe(() => E.status(), { ok: false, keys: {} });
  const feeds = (E.settings().calendars || []).filter((c) => c.kind === 'feed');
  const acc = status?.keys?.sync ? await safe(() => E.accounts()) : null;
  return { E, keys: status?.keys || {}, reached: !!status?.ok, feeds, accounts: acc?.ok ? acc.accounts : [] };
}
async function outcal(h, size) {
  const c = await calendars(h), n = c.feeds.length + c.accounts.length;
  if (size === 'S') return big(String(n), n === 1 ? 'other calendar' : 'other calendars') + foot(btn('cal.open', n ? 'Manage' : 'Add', 'btn--secondary', 'Other calendars'));
  const rows = [...c.accounts.map((a) => line('', a.label || 'Google Calendar')), ...c.feeds.map((f) => line('', f.name))].slice(0, size === 'M' ? 2 : 6).join('');
  return (n ? lines(rows) : sub('See your Google or other calendar in your day.')) + foot(btn('cal.open', n ? 'Manage' : 'Connect', 'btn--primary') + (n ? btn('cal.refresh', 'Refresh', 'btn--secondary') : ''));
}
async function calendarSheet(h, redraw) {
  let msg = '';
  return formSheet('Other calendars', async () => {
    const c = await calendars(h);
    const rows = [...c.accounts.map((a) => `<li><div class="row row--static"><span class="row-text"><span class="row-title">${esc(a.label || 'Account')}</span><span class="row-sub">${a.status === 'ok' ? 'Connected' : 'Sign in again'}</span></span></div></li>`),
      ...c.feeds.map((f) => `<li><div class="row row--static"><span class="row-text"><span class="row-title">${esc(f.name)}</span><span class="row-sub">Calendar link</span></span><button type="button" class="btn btn--s btn--plain" data-act="oc.rm|${esc(f.id)}" aria-label="Remove ${esc(f.name)}">Remove</button></div></li>`)].join('');
    return (rows ? `<ul class="list" role="list">${rows}</ul>` : '') +
      `<p class="list-head">Google Calendar</p>` + (c.keys.sync ? button('oc.google', 'Sign in with Google', 'btn--secondary', 'calendar-days') : note('Google sign-in is not set up yet. You can add your calendar’s link below.')) +
      `<p class="list-head">Calendar link</p><input class="input" id="oc-url" inputmode="url" autocomplete="off" placeholder="https://…/calendar.ics" aria-label="Calendar link" data-enter="oc.add"><input class="input" id="oc-name" autocomplete="off" placeholder="Name (optional)" aria-label="Calendar name" data-enter="oc.add">` +
      button('oc.add', 'Add calendar', 'btn--primary', 'link') + (msg ? `<p class="wsub set-note" role="status">${esc(msg)}</p>` : '');
  }, async (k, v, el, s) => {
    const c = await calendars(h);
    if (k === 'oc.add') {
      const url = s.el.querySelector('#oc-url').value.trim(), name = s.el.querySelector('#oc-name').value.trim();
      // calendar links are a switch in Calendar (off until first use): adding a link turns it on
      let on = null; if (/^(https|webcal):\/\//i.test(url) && !c.E.settings().toggles.feeds) { on = await c.E.setSwitch('feeds', true); if (on?.error) { msg = 'Calendar links are not switched on yet.'; return true; } }
      const r = await c.E.subscribe(url, name);
      if ((!r || r.ok !== true) && on?.undo) await on.undo();
      if (!r || r.ok !== true) { msg = r?.code === 'off' ? 'Calendar links are not switched on yet.' : r?.message || 'That link could not be read.'; return true; }
      msg = ''; redraw(); say(r.msg, async () => { await r.undo(); if (on?.undo) await on.undo(); redraw(); }); return true;
    }
    if (k === 'oc.rm') { const r = await c.E.unsubscribe(v); if (r) { redraw(); say(r.msg, async () => { await r.undo(); redraw(); }); } return true; }
    if (k === 'oc.google') {
      const r = await c.E.connect('google', { redirect: location.origin + location.pathname });
      if (r?.authUrl) { location.assign(r.authUrl); return false; }
      msg = r?.ok ? 'Connected.' : r?.message || 'Google did not answer. Try again.'; redraw(); return true;
    }
    return false;
  });
}
async function refreshCalendars(h, redraw) {
  const c = await calendars(h), undos = [];
  const f = await c.E.refreshFeeds(true); let added = 0, failed = f.failed.length;
  for (const a of c.accounts) { const r = await safe(() => c.E.syncPull(a.id)); if (r?.ok) { added += r.added; undos.push(r.undo); } else failed++; }
  redraw();
  say(failed ? `${failed} could not be read. Try again later.` : added ? `${added} new ${added === 1 ? 'event' : 'events'}` : 'Calendars are up to date', added && undos.length ? async () => { for (const u of undos) await u(); redraw(); } : null, failed ? 'error' : 'ok');
}

// ----- Daily brief -----
export const BRIEF_AT = '07:30';
export async function briefLine(h, date) {
  const { list } = await openTasks(h);
  const tasks = list.filter((t) => t.due && t.due <= date).length;
  const events = await safe(async () => { const E = await h.engine('calendar'); await E.load(); await E.ready(); return (await E.range(date, date, { own: true, lite: true })).length; }, 0);
  const chores = await safe(async () => (await (await h.adapter('chores')).due(date)).filter((c) => !c.who || c.who === h.me()).length, 0);
  const n = (v, one, many) => (v ? `${v} ${v === 1 ? one : many}` : '');
  return [n(tasks, 'task', 'tasks'), n(events, 'event', 'events'), n(chores, 'chore', 'chores')].filter(Boolean).join(', ') || 'Nothing planned';
}
// the next 07:30: queued once a day under one key, so running this again only updates the words
export async function scheduleBrief(h) {
  if (P.get('brief') !== '1') return null;
  const at = new Date(h.now()); at.setHours(7, 30, 0, 0); if (at.getTime() <= h.now()) at.setDate(at.getDate() + 1);
  const date = [at.getFullYear(), String(at.getMonth() + 1).padStart(2, '0'), String(at.getDate()).padStart(2, '0')].join('-');
  const n = await h.notify();
  return n.submit({ app: 'insights', kind: 'brief', priority: 'nudge', title: 'Your day', body: await briefLine(h, date), at: at.getTime(), key: 'brief:' + date, ref: { id: 'brief' }, link: '#today' });
}
async function setBrief(h, on) {
  P.set('brief', on ? '1' : '0');
  if (on) { const n = await h.notify(); await safe(() => h.notifier('insights').requestPermission()); await safe(() => scheduleBrief(h)); return n; }
  const n = await h.notify(); await n.resolve('insights', { id: 'brief' }); return n;
}
// the same brief by email: the server's daily run reads users/{uid}/settings/notify.briefEmail (functions/push/daily.js)
const MAIL_REF = { kind: 'settings', id: 'notify' };
export async function mailOn(h) { const r = await safe(() => h.store.get(MAIL_REF)); return !!(r && !r.deleted && r.briefEmail); }
export async function setMail(h, on) {
  const r = await safe(() => h.store.get(MAIL_REF));
  const { id, kind, owner, deleted, createdAt, updatedAt, createdBy, updatedBy, schema, v, ...cur } = r || {};
  await h.store.create('settings', { ...cur, briefEmail: !!on }, { id: MAIL_REF.id });
}
async function brief(h, size) {
  const on = P.get('brief') === '1', state = typeof Notification === 'undefined' ? 'none' : Notification.permission;
  if (size === 'S') return big(on ? BRIEF_AT : 'Off', 'daily brief') + foot(btn(on ? 'brief.off' : 'brief.on', on ? 'Turn off' : 'Turn on', on ? 'btn--secondary' : 'btn--primary'));
  const today = await briefLine(h, h.today()), mail = await mailOn(h);
  return `<p class="tcd-pick">${esc(today)}</p>` + sub(!on ? 'Get this as a notification each morning.' : state === 'granted' ? `Notification at ${BRIEF_AT} each day.` : 'Notifications are blocked for this site, so it shows here only.') +
    (mail ? sub(`Email too is on. It is sent in the morning once email is switched on for ${BRAND.name}.`) : '') +
    foot(btn(on ? 'brief.off' : 'brief.on', on ? 'Turn off' : 'Turn on', on ? 'btn--secondary' : 'btn--primary') + btn(mail ? 'brief.mailoff' : 'brief.mail', mail ? 'Stop email' : 'Email too', 'btn--secondary'));
}

const KIND = { dayplan, roulette, outcal, brief };
export async function body(type, size, hub = getHub) { return `<div class="tcd">${await KIND[type](await hub(), size)}</div>`; }

// draw the cards of one kind again, where they are
export async function redraw(type) {
  for (const w of document.querySelectorAll(`#app-root .widget[data-type="${type}"]`)) {
    const el = w.querySelector('.widget-body'); if (el) el.innerHTML = await body(type, w.dataset.size);
  }
}
async function act(name) {
  const h = await getHub();
  if (name === 'plan.make') { plan = await makePlan(h); return redraw('dayplan'); }
  if (name === 'plan.drop') { const before = plan; plan = null; await redraw('dayplan'); return say('Plan put away', async () => { plan = before; await redraw('dayplan'); }); }
  if (name === 'plan.add') {
    const todo = await h.engine('todo'), undos = [], before = plan;
    for (const r of plan.rows) { const x = await todo.update(r.id, { due: plan.date, dueTime: r.start }); if (x?.undo) undos.push(x.undo); }
    plan = null; await redraw('dayplan');
    return say(`${undos.length} ${undos.length === 1 ? 'task has' : 'tasks have'} a time`, async () => { for (const u of undos.reverse()) await u(); plan = before; await redraw('dayplan'); });
  }
  if (name === 'spin') { const all = await pool(h), rest = all.filter((x) => x.key !== lastKey); pick = weighted(rest.length ? rest : all); lastKey = pick?.key || ''; return redraw('roulette'); }
  if (name === 'spin.done' && pick) {
    const p = pick; let undo = null;
    if (p.kind === 'task') { const r = await (await h.engine('todo')).tick(p.id); undo = r?.undo; } else { const r = await (await h.adapter('chores')).tick(p.id, true); undo = r?.ok && r.undo; }
    pick = null; await redraw('roulette');
    return say(p.title + ' done', undo ? async () => { await undo(); pick = p; await redraw('roulette'); } : null);
  }
  if (name === 'cal.open') return calendarSheet(h, () => redraw('outcal'));
  if (name === 'cal.refresh') return refreshCalendars(h, () => redraw('outcal'));
  if (name === 'brief.on' || name === 'brief.off') {
    const on = name === 'brief.on'; await setBrief(h, on); await redraw('brief');
    return say(on ? 'Daily brief is on' : 'Daily brief is off', async () => { await setBrief(h, !on); await redraw('brief'); });
  }
  if (name === 'brief.mail' || name === 'brief.mailoff') {
    const on = name === 'brief.mail'; await setMail(h, on); await redraw('brief');
    return say(on ? 'Email brief is on' : 'Email brief is off', async () => { await setMail(h, !on); await redraw('brief'); });
  }
  return null;
}
// one listener for all four; not inside the Add-a-widget preview or while the board is being edited
let wired = false;
export function wire(doc = globalThis.document) {
  if (wired || !doc) return; wired = true;
  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('button[data-card]'); if (!b || b.closest('.gal-prev') || !b.closest('.widget')) return;
    e.preventDefault(); e.stopPropagation();
    if (b.disabled) return; b.disabled = true;
    act(b.dataset.card).catch((x) => say(x?.message || 'That did not work. Try again.', null, 'error')).finally(() => { b.disabled = false; });
  });
}
