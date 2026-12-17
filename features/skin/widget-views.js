// The Skin widget bodies, S / M / L / Wide / Tall, drawn from the model exactly as the approved mockup (design/widgets/skin.html) does.
// Rows marked data-drop leave (lowest number first) when they do not fit; text never shrinks (fit.js).
import { ic, esc, tk, btn, seg, stepper, pill, meter, tileNum, mmss, plural } from './html.js';
import { REACT, parts } from './model.js';

const FEEL = [['better', 'Better'], ['same', 'Same'], ['worse', 'Worse']];
export const streakPill = (m) => pill(ic('flame') + (m.S.stats ? m.S.stats.streakShown : 0), '', '').replace('class="pill"', `class="pill" aria-label="${m.S.stats ? m.S.stats.streakShown : 0}-day streak"`);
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
export function reactChips(m, n, dropFrom) { return `<div class="chips">${REACT.slice(0, n || REACT.length).map((r, i) => `<button type="button" class="chip" aria-pressed="${m.S.night.react.includes(r)}"${dropFrom != null && i >= dropFrom ? ' data-drop="0.5"' : ''} data-act="k.react|${r}">${r}</button>`).join('')}</div>`; }
export const weeklyMoment = (m, drop) => (m.S.weekly || !m.S.wdraft || !m.weeklyDue() ? '' : `<button type="button" class="moment linkline"${drop ? ` data-drop="${drop}"` : ''} data-act="k.sheet|weekly" style="margin:0;min-height:56px">${ic('calendar-check')}<span class="mt"><b>Weekly check-in is due</b><small>Spots, notes and weight from Training</small></span>${ic('chevron-right', 'chev')}</button>`);
export function map28(m) { const a = m.grid28(), W7 = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], first = parts(m.dateOf(-(a.length - 1))).wd, w = W7.map((_, i) => W7[(first + i) % 7]); return `<div class="map28" role="img" aria-label="Last 28 days: ${m.daysComplete()} complete"><div class="m-h">${w.map((x) => `<span>${x}</span>`).join('')}</div><div class="m-g">${a.map((v, i) => `<i class="${v ? 'on' : ''}${i === a.length - 1 ? ' today' : ''}"></i>`).join('')}</div></div>`; }
export const prodLine = (m, p) => { const sent = !!p.sentToGrocery, lowp = p.pct <= 30, out = p.pct <= 0;
  return `<div class="prod"><div class="wrow"><span class="grow"><b>${esc(p.name)}</b><small>${esc(p.size || '')}${p.size ? ' · ' : ''}${out ? 'Out' : p.pct + ' % left'}</small></span><span class="pill ${out ? 'pill--bad' : lowp ? 'pill--warn' : 'pill--plain'}">${out ? 'Out' : lowp ? 'Low' : 'OK'}</span></div><div class="t-bar"><i style="width:${p.pct}%"></i></div>` +
  (lowp ? `<div class="btnrow">${sent ? `<button type="button" class="btn btn--neutral btn--s" data-act="k.send|${esc(p.id)}">${ic('check', 'icon--s')}<span>On the list</span></button>` : btn('send|' + p.id, 'Add to Grocery', 'btn--secondary', 'shopping-basket')}${btn('refill|' + p.id, 'Refilled', 'btn--neutral', 'refresh-cw')}</div>` : '') + '</div>'; };
const lowLine = (m, drop) => { const low = m.low(); return low.length ? `<button type="button" class="linkline"${drop ? ` data-drop="${drop}"` : ''} data-act="k.sheet|products">${ic('package', 'icon--s')}<span class="grow"><b>${low.length} running low</b> · ${low.map((p) => esc(p.name)).join(', ')}</span>${ic('chevron-right', 'chev')}</button>` : ''; };
export const headTools = (m, size) => (size === 'S' || size === 'M' ? '' : streakPill(m));

export function widgetBody(m, size, look = 'precision', kind = 'next') {
  const S = m.S; if (S.empty) return empty(m, size);
  const sec = m.section(S.sec) || m.secs()[0]; if (!sec) return empty(m, size);
  const nx = m.nextStep(sec), r = m.req(sec), dn = m.doneN(sec);
  if (size === 'S') return small(m, look, kind);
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
  if (size === 'W') return `<div class="wcols"><div class="wcol">${head}${rows}${night ? '' : foot}<div class="wcol-foot">${lowLine(m, 3)}</div></div><div class="wcol wcol--side"><div class="sgroup"><div class="wrow"><h4 class="grow">How’s your skin tonight?</h4>${n.feel ? '<span class="pill pill--plain">Saved</span>' : ''}</div>${feelSeg(m)}</div>` +
    `<div class="wrow"><p class="wq grow">Spots today</p>${stepper('pim', n.spots, 'Spots today')}</div><div class="sgroup" data-drop="1"><div class="wrow"><h4 class="grow">Reaction</h4><button type="button" class="btn btn--plain btn--s" data-act="k.sheet|tonight" style="margin:-8px -12px">Note and photos</button></div>${reactChips(m, 5, 2)}</div>${weeklyMoment(m, 2)}</div></div>`;
  return head + rows + (night ? '' : foot) +
    (night ? `<div class="tsec"><div class="wrow"><h4 class="grow">How’s your skin tonight?${n.feel ? ' <small class="saved">Saved</small>' : ''}</h4><button type="button" class="btn btn--plain btn--s" data-act="k.sheet|tonight" style="margin:-8px -12px">Details</button></div>${feelSeg(m)}<div class="wrow"><p class="wq grow">Spots today</p>${stepper('pim', n.spots, 'Spots today')}</div><div data-drop="3">${reactChips(m, 5)}</div></div>` : '') +
    `<div class="tsec" data-drop="2"><div class="wrow"><h4 class="grow">Last 28 days</h4><span class="wsub">${m.daysComplete()} of 28 complete</span></div>${map28(m)}</div>` + (m.low().length ? `<div class="tsec" data-drop="1">${lowLine(m)}</div>` : '') + weeklyMoment(m, 3);
}
function small(m, look, kind) {
  const S = m.S, sec = m.section(S.sec) || m.secs()[0], nx = m.nextStep(sec), r = m.req(sec), dn = m.doneN(sec), t = S.timer, v = kind;
  if (v === 'streak') return meter(m.daysComplete() / 28, S.stats.streakShown, 'day streak') + `<p class="wsub" data-drop="1">${m.daysComplete()} of 28 days complete</p><div class="wfoot">${btn('sheet|routine', 'Routine', 'btn--secondary', 'list-checks')}</div>`;
  if (!nx) return tileNum(look, `${r.length} of ${r.length}`, esc(sec.name).toLowerCase()) + `<p class="wsub">${esc(sec.name)} done · ${S.stats.streakShown}-day streak</p><div class="wfoot">${btn('sheet|tonight', 'Check-in', 'btn--secondary', 'moon')}</div>`;
  const line = t ? `<span data-tleft>${mmss(m.tleft())}</span> wait, then ${esc(nx.name)}` : 'Next: ' + esc(nx.name);
  return tileNum(look, dn, `of ${r.length} ${esc(sec.name).toLowerCase()}`) + `<p class="wsub" data-drop="1">${line}</p><div class="wfoot">${btn('tick|' + nx.id + '~0', 'Done', 'btn--primary', 'check', ` aria-label="Mark ${esc(nx.name)} done"`)}</div>`;
}
function empty(m, size) { return `<div class="wstate">${ic('sparkles')}<p>No routine yet</p><button type="button" class="btn btn--primary btn--s" data-act="k.sheet|start">Start a routine</button></div>`; }
