// Settings > Automations (HUB-062..066): master switch, pause for today, each rule's mode, what needs you, reminders coming up,
// Check now and recent activity with Undo. The engine is the shell's one (features/integration/hub-rules.js).
import { esc, say, formSheet, head, list, seg, sw, button, info } from './settings-ui.js';
import { APPS } from '../chrome.js';

const when = (ms) => { const d = new Date(ms); return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const appName = (a) => APPS[a]?.[0] || (a ? a[0].toUpperCase() + a.slice(1) : '');
async function engine(ctx) {
  const hub = await ctx.hub();
  for (let i = 0; i < 100 && !hub.automations; i++) await new Promise((r) => setTimeout(r, 100));       // attached just after the first screen
  if (!hub.automations) throw new Error('Automations are still starting. Open this again.');
  await hub.automations.state.load(); await hub.automations.refresh();
  return { hub, A: hub.automations };
}
export function open(ctx) {
  let sheet = null;
  const draw = () => sheet?.draw();
  return (sheet = formSheet('Automations', async () => {
    const { hub, A } = await engine(ctx), [props, runs, notices] = await Promise.all([A.proposals(), A.recent(), hub.notify().catch(() => null)]);
    const upcoming = notices ? Object.values(notices.state.q || {}).filter((x) => x.at > hub.now()).sort((a, b) => a.at - b.at).slice(0, 8) : [];
    const rules = A.rules(), apps = [...new Set(rules.map((r) => r.app))];
    return list(sw('Automatic links', 'When off, nothing is ticked, added or removed for you', 'au.master', A.master()) + sw('Pause for today', '', 'au.pause', A.paused())) +
      head('Needs you') + list(props.length ? props.map((p) => info(p.text, appName(p.app), button('au.yes|' + p.id, 'Do it', 'btn--primary btn--s') + button('au.no|' + p.id, 'Dismiss', 'btn--neutral btn--s'))).join('') : info('Nothing is waiting for you')) +
      head('Reminders coming up') + list(upcoming.length ? upcoming.map((x) => info(x.title, when(x.at))).join('') : info('No reminders are set')) +
      button('au.check', 'Check now') +
      head('Recent activity') + list(runs.length ? runs.slice(0, 15).map((r) => info(r.text, `${appName(r.app)} · ${when(r.at)}${r.undone ? ' · undone' : ''}`, r.status === 'done' && !r.undone ? button('au.undo|' + r.runId, 'Undo', 'btn--neutral btn--s') : '')).join('') : info('Nothing yet')) +
      apps.map((a) => head(appName(a) + ' rules') + list(rules.filter((r) => r.app === a).map((r) => `<li><div class="row row--static"><span class="row-text"><span class="row-title">${esc(r.title)}</span>${r.locked ? `<span class="row-sub">${esc('Needs ' + r.needs.map(appName).join(', '))}</span>` : ''}</span>${seg(r.title, r.modes.map((m) => [m, { do: 'Do it', ask: 'Ask me', off: 'Off', on: 'On', show: 'On' }[m] || m]), r.mode, 'au.mode|' + r.id)}</div></li>`).join(''))).join('');
  }, async (k, v, el) => {
    const { A } = await engine(ctx);
    const undo = (message, back) => say(message, async () => { await back(); ctx.refresh(); draw(); });
    if (k === 'au.master') { const on = el.checked; await A.setMaster(on); undo(on ? 'Automatic links on' : 'Automatic links off', () => A.setMaster(!on)); }
    else if (k === 'au.pause') { const on = el.checked; await A.pauseToday(on); undo(on ? 'Paused for today' : 'Resumed', () => A.pauseToday(!on)); }
    else if (k === 'au.mode') { const i = v.lastIndexOf('|'), id = v.slice(0, i), mode = v.slice(i + 1), was = A.rules().find((r) => r.id === id)?.mode; await A.setMode(id, mode); if (was && was !== mode) undo('Rule changed', () => A.setMode(id, was)); }
    else if (k === 'au.yes') { const r = await A.accept(v); if (r.error) say('That is no longer waiting.', null, 'error'); else ctx.refresh(); }
    else if (k === 'au.no') await A.dismiss(v);
    else if (k === 'au.undo') { const r = await A.undo(v); if (r.error) say(r.error === 'changed' ? 'Changed since, so it was not undone.' : 'This can no longer be undone.', null, 'error'); else { say('Undone'); ctx.refresh(); } }
    else if (k === 'au.check') { const out = await A.checkNow(), n = out.filter((x) => x.status === 'done').length; say(n ? `Updated ${n} ${n === 1 ? 'item' : 'items'}` : 'Everything is up to date'); if (n) ctx.refresh(); }
    else return false;
  }));
}
