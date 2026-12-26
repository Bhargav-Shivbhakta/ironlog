// "Ring: single" (a setting, not the default): one arc, and the small size's own layout per look. The peek and the full widget load this file only when it is chosen.
import { fmt } from './html-core.js';
import { tileMeter } from '../../core/ui/ring.js';
import { useSingle } from './widget-views-core.js';

function ring(v, size, big, small) {
  v = Math.max(0, Math.min(1, v)); const r = 45, c = 2 * Math.PI * r, fs = Math.min(0.23, 0.86 / Math.max(String(big).length, 1));
  return `<div class="ring" style="--d:${(size / 16).toFixed(3)}em;--fs:${fs.toFixed(3)}" aria-hidden="true"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="10"/><circle class="value" cx="50" cy="50" r="${r}" fill="none" stroke-width="10" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - v)).toFixed(2)}"/></svg><div class="ring-label"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</div></div>`;
}
const tileNum = (look, big, small) => (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`);

const ringOne = (v, size, lab, big, small, over) => `<button type="button" class="dw-ring dw-tap${over ? ' dw-over' : ''}" data-act="d.sheet|day" aria-label="${lab}">${ring(v.t.calories / v.goals.calories, size, big, small)}</button>`;
function smallOne(v, look, bt) {
  const left = v.left, big = fmt(Math.abs(left)), over = left < 0, nx = v.next;
  const tb = `<div class="t-bar"><i style="width:${Math.min(100, v.t.calories / v.goals.calories * 100).toFixed(0)}%"></i></div>`, lab = `${big}${over ? ' kcal over' : ' kcal left'}. Show the whole day`;
  const tap = (inner) => `<button type="button" class="dw-tap" data-act="d.sheet|day" aria-label="${lab}">${inner}</button>`, foot = `<div class="wfoot">${bt}</div>`;
  if (look === 'daylight') return tap(tileMeter(v.t.calories / v.goals.calories, big, over ? 'kcal over' : 'kcal left')) + foot;
  if (look === 'almanac') return tap(tileNum(look, big, (over ? 'kcal over' : 'kcal left') + ' of ' + fmt(v.goals.calories))) + tb + foot;
  return tap(tileNum(look, big, over ? 'over' : 'left')) + tb + `<p class="wsub">${nx ? nx.slot + ', ' + fmt(nx.kcal) + ' kcal' : 'All meals logged'}</p>` + foot;
}
useSingle({ ringOne, smallOne });
