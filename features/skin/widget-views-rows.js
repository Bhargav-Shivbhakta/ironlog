// The Skin widget above Small (Medium, Large, and what Wide and Tall share): the step rows, the feel choice, the weekly prompt. Its own file so that the Small widget,
// the phone's default, does not carry it at first paint.
import { ic, esc, tk, seg, mmss } from './html-core.js';
import { streakPill } from './widget-views-core.js';

const FEEL = [['better', 'Better'], ['same', 'Same'], ['worse', 'Worse']];
export function sub(m, x, off, o = {}) {
  const p = x.product ? m.prodOf(x.product) : null, lowNow = off === 0 && p && p.pct <= 30;
  let s = x.due ? esc(x.amount || '') + (lowNow && x.due ? ' · ' + (p.pct <= 0 ? 'out' : p.pct + ' % left') : '') : esc(x.note || '');
  if (x.due && o.notes && x.note) s = esc(x.amount || '') + ' · ' + esc(x.note);
  if (x.optional && x.due) s += ' · optional'; return s.replace(/^ · /, '');
}
// one step row: tick, name with amount (tap for the step sheet), then the wait chip or the running-low basket
export function stepRow(m, x, off, o = {}) {
  const on = x.done, p = x.product ? m.prodOf(x.product) : null, t = m.S.timer; let trail = '';
  if (off === 0 && t && t.id === x.id) { const s = m.tleft(); trail = `<button type="button" class="chipbtn" data-act="k.timer|${esc(x.id)}" aria-label="${t.run ? 'Pause wait timer, ' : 'Resume wait timer, '}${mmss(s)} left"><span class="pill${t.run ? ' pill--on' : ''}">${ic(t.run ? 'timer' : 'play')}<span data-tleft>${mmss(s)}</span></span></button>`; }
  else if (off === 0 && x.wait && !on && x.due && !o.nowait) trail = `<button type="button" class="chipbtn" data-act="k.timer|${esc(x.id)}" aria-label="Start a ${x.wait}-minute wait after ${esc(x.name)}"><span class="pill pill--plain">${ic('timer')}${x.wait} min</span></button>`;
  if (off === 0 && p && p.pct <= 30 && x.due && !o.nobasket) { const sent = !!p.sentToGrocery; trail += `<button type="button" class="icon-btn${sent ? ' icon-btn--tinted' : ''}" data-act="k.send|${esc(p.id)}" aria-label="${sent ? esc(p.name) + ' is on the Grocery list' : esc(p.name) + ' is running low (' + p.pct + ' % left). Send to Grocery'}"${sent ? ' aria-pressed="true"' : ''}>${ic(sent ? 'check' : 'shopping-basket', 'icon--s')}</button>`; }
  return `<div class="wl${on ? ' done' : ''}${x.due ? '' : ' off'}"${o.drop ? ` data-drop="${o.drop}"` : ''}>${tk(`tick|${esc(x.id)}~${off}`, on, (on ? 'Untick ' : 'Tick ') + x.name, !x.due)}<button type="button" class="tn" data-act="k.sheet|step~${esc(x.id)}"><span class="tt">${esc(x.name)}</span><small>${sub(m, x, off, o)}</small></button>${trail}</div>`;
}
export const feelSeg = (m, cls) => seg('feel', FEEL, m.S.night.feel, 'How your skin feels tonight', 'seg--fill' + (cls ? ' ' + cls : ''));
export const weeklyMoment = (m, drop) => (m.S.weekly || !m.S.wdraft || !m.weeklyDue() ? '' : `<button type="button" class="moment linkline"${drop ? ` data-drop="${drop}"` : ''} data-act="k.sheet|weekly" style="margin:0;min-height:56px">${ic('calendar-check')}<span class="mt"><b>Weekly check-in is due</b><small>Spots, notes and weight from Training</small></span>${ic('chevron-right', 'chev')}</button>`);
// M, L, Wide, Tall. X: the Wide/Tall module (widget-views-wide.js), needed for those two sizes only
export function rowsBody(m, size, sec, X) {
  const S = m.S, r = m.req(sec), dn = m.doneN(sec);
  if (size === 'M') {
    const rows = sec.steps.filter((x) => x.due && !x.done).slice(0, 2), top = `<div class="sumline"><span class="grow"><b>${esc(sec.name)}</b> · ${dn} of ${r.length} done</span>${streakPill(m)}</div>`;
    return rows.length ? top + rows.map((x) => stepRow(m, x, 0)).join('') : `${top}<p class="wq">How does your skin feel?</p>${feelSeg(m)}`;
  }
  const secsList = m.secs(), head = `<div class="wrow">${seg('sec', secsList.map((s) => [s.key, s.name]), sec.key, 'Routine', 'seg--fill grow')}<button type="button" class="icon-btn" data-act="k.pop|skin" aria-haspopup="menu" aria-label="More: tick all, other days, check-ins, products">${ic('ellipsis')}</button></div>`;
  const off = size === 'W' || size === 'T' ? 4 : 0, rows = sec.steps.map((x) => { const dr = !x.due ? 1 : x.done ? 1 : x.optional ? 2 : 0; return stepRow(m, x, 0, { drop: dr ? dr + off : null }); }).join('');
  const night = sec.slot === 'pm', n = S.night;
  const foot = night ? `<div class="feel"><div class="wrow"><p class="wq grow">How’s your skin tonight?${n.feel ? '<small>Saved</small>' : ''}</p><button type="button" class="btn btn--plain btn--s" data-act="k.sheet|tonight" style="margin:-8px -12px -8px 0">Details</button></div>${feelSeg(m)}</div>`
    : `<p class="sumline" data-drop="1">${dn === r.length ? ic('circle-check', 'icon--s') + `<span class="grow">${esc(sec.name)} done · ${dn} of ${r.length}</span>` : `<span class="grow">${dn} of ${r.length} done</span>`}</p>`;
  if (size === 'L') return head + rows + `<div class="wfoot wfoot--col">${night ? weeklyMoment(m, 3) : ''}${foot}</div>`;
  return X.bodyWT(m, size, { S, head, rows, night, foot, n });
}
