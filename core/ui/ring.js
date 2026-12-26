// Progress ring markup (components-surfaces.md): same shape as the Today mockup's ring(); size in em so it follows Larger text.
import { escapeHTML } from '../widgets/frame.js';

export function ringHTML({ value, size = 96, big, small = '', cap = null }) {
  const v = Math.max(0, Math.min(1, value)), r = 45, c = 2 * Math.PI * r;
  const fs = Math.min(0.23, 0.86 / Math.max(String(big).length, 1));
  let d = (size / 16).toFixed(3) + 'em'; if (cap) d = `min(${d},${cap}cqi)`;
  return `<div class="ring" style="--d:${d};--fs:${fs.toFixed(3)}" role="img" aria-label="${escapeHTML(big + ' ' + small).trim()}">` +
    `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/>` +
    `<circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg>` +
    `<div class="ring-label"><b>${escapeHTML(big)}</b>${small ? `<small>${escapeHTML(small)}</small>` : ''}</div></div>`;
}
// The small tile meter of the Daylight look's S widgets (Budget, Clock, Diet, Water): a 46 px ring, then the big number and its label.
// p is the part done (clamped to 0..1); big and small are markup the caller has already made safe. (C-1: four copies until 2026-12-26.)
export const tileMeter = (p, big, small) => { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(1, p)))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; };
