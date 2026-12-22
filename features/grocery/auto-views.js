// Automations (design/grocery-10.html p16): what is waiting, every rule with Do it / Ask me / Off (the Schedule one On / Off), and what ran, with Undo.
import { esc, list, sec, note, btn, seg, fmtDate } from './html.js';

const NEEDS = { 'G-BUSY': 'Starts when your meal plan and Schedule are connected.' };
export function automationsSheet(m, X) {
  const A = X.auto; if (!A) return { t: 'Automations', b: note('Loading…') };
  const waiting = A.proposals.length ? sec('Waiting for you', list(A.proposals.map((p) => `<div class="row row--col auto-r"><span class="row-text"><span class="row-title">${esc(p.text)}</span></span><span class="inline-actions">${btn('g.autoyes|' + p.id, 'Do it', 'btn--secondary', 'check')}${btn('g.autono|' + p.id, 'Not now', 'btn--plain')}</span></div>`))) : '';
  const rules = list(A.rules.map((r) => `<div class="row row--col auto-r"><span class="row-text"><span class="row-title">${esc(r.title)}</span>${r.locked ? `<span class="row-sub">${esc(r.locked)}</span>` : r.ready === false ? `<span class="row-sub">${esc(NEEDS[r.id] || 'Not connected yet.')}</span>` : ''}</span>${seg(r.title, r.modes.map((v) => [v, { do: 'Do it', ask: 'Ask me', off: 'Off', on: 'On' }[v]]), r.mode, 'g.automode|' + r.id)}</div>`));
  const recent = A.recent.length ? list(A.recent.map((e) => `<div class="row auto-r"><span class="row-text"><span class="row-title">${esc(e.text)}</span><span class="row-sub">${e.undone ? 'Undone · ' : ''}${esc(fmtDate(new Date(e.at).toLocaleDateString('en-CA')))}</span></span>${e.undone ? '' : btn('g.autoback|' + e.runId, 'Undo', 'btn--plain', 'undo-2')}</div>`)) : note('Nothing has run yet.');
  return { t: 'Automations', sub: 'One plain line each', b: waiting + sec('Rules', rules) + sec('Recent', recent) };
}
