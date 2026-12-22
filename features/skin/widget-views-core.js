// The Skin widget bodies, S / M / L / Wide / Tall, drawn from the model exactly as the approved mockup (design/widgets/skin.html) does.
// Rows marked data-drop leave (lowest number first) when they do not fit; text never shrinks (fit.js).
import { ic, esc, btn, pill, meter, tileNum, mmss } from './html-core.js';

export const streakPill = (m) => pill(ic('flame') + (m.S.stats ? m.S.stats.streakShown : 0), '', '').replace('class="pill"', `class="pill" aria-label="${m.S.stats ? m.S.stats.streakShown : 0}-day streak"`);
export const headTools = (m, size) => (size === 'S' || size === 'M' ? '' : streakPill(m));

// R: widget-views-rows.js, needed above Small; X: widget-views-wide.js, for Wide and Tall
export function widgetBody(m, size, look = 'precision', kind = 'next', X = null, R = null) {
  const S = m.S; if (S.empty) return empty(m, size);
  const sec = m.section(S.sec) || m.secs()[0]; if (!sec) return empty(m, size);
  return size === 'S' ? small(m, look, kind) : R.rowsBody(m, size, sec, X);
}
function small(m, look, kind) {
  const S = m.S, sec = m.section(S.sec) || m.secs()[0], nx = m.nextStep(sec), r = m.req(sec), dn = m.doneN(sec), t = S.timer, v = kind;
  if (v === 'streak') return meter(m.daysComplete() / 28, S.stats.streakShown, 'day streak') + `<p class="wsub" data-drop="1">${m.daysComplete()} of 28 days complete</p><div class="wfoot">${btn('sheet|routine', 'Routine', 'btn--secondary', 'list-checks')}</div>`;
  if (!nx) return tileNum(look, `${r.length} of ${r.length}`, esc(sec.name).toLowerCase()) + `<p class="wsub">${esc(sec.name)} done · ${S.stats.streakShown}-day streak</p><div class="wfoot">${btn('sheet|tonight', 'Check-in', 'btn--secondary', 'moon')}</div>`;
  const line = t ? `<span data-tleft>${mmss(m.tleft())}</span> wait, then ${esc(nx.name)}` : 'Next: ' + esc(nx.name);
  return tileNum(look, dn, `of ${r.length} ${esc(sec.name).toLowerCase()}`) + `<p class="wsub" data-drop="1">${line}</p><div class="wfoot">${btn('tick|' + nx.id + '~0', 'Done', 'btn--primary', 'check', ` aria-label="Mark ${esc(nx.name)} done"`)}</div>`;
}
function empty(m, size) { return `<div class="wstate">${ic('sparkles')}<p>No routine yet</p><button type="button" class="btn btn--primary btn--s" data-act="k.sheet|start">Start a routine</button></div>`; }
