// The due-drink banner (live waterDue / .wt-remind): Drank it, Snooze (quiet for the snooze time), Skip. It stands where the top row is, so no size grows.
// Drawn by the full widget only (the snooze lives in the engine's memory), so the phone's first paint does not carry it.
import { esc, btn, ibtn } from './html.js';
import { big, amt } from './views-core.js';
import { topRow } from './views-l.js';
import { clock } from '../../engines/water/units.js';
import { timeText } from '../../core/ui/time-text.js';

export function banner(v) {
  const p = v.due, id = esc(p.id), at = timeText(p.time);
  return `<div class="wl needs due"><span class="t">${amt(v, p.ml)} due<small>${big(v, v.total).replace(/ (L|oz)$/, '')} of ${big(v, v.goal)}</small></span>` +
    btn('wt.plan|' + id, 'Drank it', 'btn--primary', null, `Drank the ${at} drink, ${amt(v, p.ml)}`) +
    btn('wt.snooze|' + id, 'Snooze', 'btn--neutral', null, `Snooze the ${at} reminder for ${v.w.snooze} minutes`) + ibtn('wt.skip|' + id, 'x', 'Skip ' + at) + '</div>';
}
// a widget body with the banner in place of its top row (S has no top row and stays as it is)
export const withBanner = (v, html) => (v.due ? html.replace(topRow(v), () => banner(v)) : html);
