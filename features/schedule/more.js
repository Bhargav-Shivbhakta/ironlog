// Three screens: Calendars (Google and Outlook, through the Calendar engine's sync), Plan my tasks (open tasks into free time, shown before anything changes)
// and Reminders (what rings, and this phone). Same shape as extras.js: SHEETS, prep, acts(ctx).
import { ic, esc, btn, toggle, hmOf, hmShow, dur } from './html.js';
import { autoPlan } from '../../engines/schedule/autoplan.js';

const h = (icon, t) => `<h4>${ic(icon)}${t}</h4>`;
const note = (t) => (t ? `<p class="note" role="status">${ic('info', 'icon--s')}${esc(t)}</p>` : '');
const KINDS = [['event', 'Events'], ['training', 'Training'], ['work', 'Work'], ['study', 'Study'], ['meal', 'Meals'], ['chore', 'Chores'], ['self', 'Self care'], ['other', 'Everything else']];

export function calendars(m, D) {
  const acc = D.accounts || [], on = !!D.on;
  const rows = acc.map((a) => `<li class="am"><span class="t"><span>${esc(a.label || a.provider)}</span><small>${a.status === 'needs-login' ? 'Sign in again' : 'Connected'}</small></span><button type="button" class="lnk lnk--quiet" data-act="s.cal.off|${esc(a.id)}" aria-label="Disconnect ${esc(a.label || a.provider)}">Disconnect</button></li>`).join('');
  const b = `<div class="shs">${h('calendar-days', 'Connected')}<ul class="shl" role="list">${rows || '<li><span class="t"><span>Nothing connected</span><small>Events from your other calendar show in your day as busy time.</small></span></li>'}</ul></div>` +
    `<div class="btnrow">${btn('cal.connect|google', 'Connect Google', 'btn--secondary', 'plus')}${btn('cal.connect|microsoft', 'Connect Outlook', 'btn--secondary', 'plus')}</div>` + note(D.msg);
  return { t: 'Calendars', sub: on ? 'Google and Outlook' : 'Google and Outlook · off', b, f: acc.length ? btn('cal.sync', 'Sync now', 'btn--primary', 'repeat') : '' };
}
export function plan(m, D) {
  const p = D.plan || { plan: [], left: [] };
  const b = (p.plan.length ? `<ul class="shl" role="list">${p.plan.map((x) => `<li><span class="t"><span>${esc(x.title)}</span><small>${esc(m.dayName(x.date))} ${hmShow(x.start)} · ${dur(x.minutes)}${x.part ? ' · part ' + x.part + ' of ' + x.of : ''}${x.late ? ' · after its due day' : ''}</small></span></li>`).join('')}</ul>` : `<p class="note">${ic('info', 'icon--s')}No tasks to place. A task needs a length and no time yet.</p>`) +
    (p.left.length ? `<div class="shs">${h('clock', 'No room this week')}<ul class="shl" role="list">${p.left.map((x) => `<li><span class="t"><span>${esc(x.title)}</span></span></li>`).join('')}</ul></div>` : '');
  return { t: 'Plan my tasks', sub: 'Into free time, next 7 days', b, f: p.plan.length ? btn('plan.apply', `Place ${p.plan.length} task${p.plan.length > 1 ? 's' : ''}`, 'btn--primary', 'check') : '' };
}
export function reminders(m, D) {
  const off = m.b.settings.remindOff || [];
  const b = `<div class="shs">${h('bell', 'Remind me before')}<ul class="shl" role="list">${KINDS.map(([k, t]) => `<li class="am"><span class="t"><span>${t}</span></span>${toggle('rem.kind|' + k, !off.includes(k), t)}</li>`).join('')}</ul></div>` + note(D.msg) +
    `<p class="note">${ic('info', 'icon--s')}Today and tomorrow are queued when you open Schedule. Quiet from 22:30 to 07:00.</p>`;
  return { t: 'Reminders', sub: 'Sent with the app closed', b, f: btn('rem.phone', 'Turn on for this phone', 'btn--primary', 'bell') };
}
export const SHEETS = { calendars, plan, reminders };

async function calendarEngine(deps) {
  if (!deps.calendar) return null;
  const E = await deps.calendar(); if (!E.state().loaded) await E.load(); await E.ready(); return E;
}
async function calendarData(deps, msg = '') {
  const E = await calendarEngine(deps).catch(() => null);
  if (!E) return { accounts: [], on: false, msg: msg || 'Not set up yet.' };
  const st = await E.status(); let accounts = [], on = !!E.settings().toggles.sync;
  if (on) { const r = await E.adopt(); if (r.ok) accounts = r.accounts; else msg = msg || r.message; }
  if (!msg && !(st.keys && st.keys.sync)) msg = 'Not set up yet. You can still import a calendar file in Calendar.';
  return { accounts, on, msg };
}
export async function prep(n, { m, S, deps, D }) {
  if (n === 'calendars') return calendarData(deps);
  if (n === 'plan') return { plan: await autoPlan(S, m.apps.tasks) };
  if (n === 'reminders') return { msg: '' };
  return D;
}

export function acts(c) {
  const { m, S, deps, say, show, refresh, redraw, D, setD, close } = c;
  const again = async (msg) => { setD(await calendarData(deps, msg)); await refresh(); await redraw(); };
  return {
    'cal.open': () => show('calendars'),
    'plan.open': () => show('plan'),
    'rem.open': () => show('reminders'),
    'cal.connect': async (provider) => {
      const E = await calendarEngine(deps).catch(() => null); if (!E) { D().msg = 'Not set up yet.'; return redraw(); }
      const st = await E.status(), on = st.keys && st.keys.sync ? await E.setSwitch('sync', true) : { error: 'no-key' }; if (on && on.error) return again('Not set up yet. You can still import a calendar file in Calendar.');
      const r = await E.connect(provider, { redirect: location.href.split('?')[0] });
      if (r.authUrl) { (deps.openUrl || ((u) => location.assign(u)))(r.authUrl); return; }
      return again(r.ok ? 'Connected.' : r.message);
    },
    'cal.sync': async () => { const E = await calendarEngine(deps); await E.status(); const r = await E.syncAll({ force: true }); return again(r.ok ? 'Up to date.' : 'Could not sync. Try again when you are online.'); },
    'cal.off': async (id) => { const E = await calendarEngine(deps), r = await E.disconnect(id, { keepEvents: false }); await again(r.ok ? '' : r.message); if (r.ok) say({ msg: 'Disconnected. Nothing was removed from that calendar.', noUndo: true }); },
    'plan.apply': async () => {
      const list = D().plan.plan, undos = []; let n = 0;
      for (const x of list.filter((q) => !q.part)) { const r = await m.apps.tasks.edit(x.id, { due: x.date, dueTime: hmOf(x.start) }); if (r && r.ok !== false) { n++; if (r.undo) undos.push(r.undo); } }
      // a split task: each part is a one-off block in Schedule named after it; the task is due on the day of its last part
      const split = [...new Set(list.filter((q) => q.part).map((q) => q.id))];
      for (const id of split) { const ps = list.filter((q) => q.id === id); let ok = 0;
        for (const x of ps) { const r = await S.addEvent({ title: x.title + ' (' + x.part + ' of ' + x.of + ')', date: x.date, start: hmOf(x.start), end: hmOf(x.start + x.minutes), repeat: 'once', category: 'work' }); if (r && !r.error) { ok++; if (r.undo) undos.push(r.undo); } }
        if (ok) { n++; const r = await m.apps.tasks.edit(id, { due: ps[ps.length - 1].date }); if (r && r.undo) undos.push(r.undo); } }
      close(); await refresh(); say({ msg: n ? `${n} task${n > 1 ? 's' : ''} placed` : 'Open To-Do to place these tasks.', noUndo: !undos.length, undo: async () => { for (const u of undos.reverse()) await u(); } });
    },
    'rem.kind': async (k) => { const st = await S.settings(), prev = st.remindOff || []; await S.saveSettings({ remindOff: prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k] }); await refresh(); say({ msg: 'Saved', undo: async () => { await S.saveSettings({ remindOff: prev }); } }); },
    'rem.phone': async () => { const { turnOnPhone } = await import('../notify/device.js'), r = await turnOnPhone(deps.call, 'schedule'); D().msg = r.ok ? 'This phone will get reminders.' : r.message; await redraw(); },
  };
}
