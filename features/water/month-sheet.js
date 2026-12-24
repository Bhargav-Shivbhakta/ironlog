// Month calendar (rating gap 9): each past day as a cell filled by its share of the goal; a tap opens that day (the same day sheet as
// the 30-day chart). The week's recap line sits above it in plain words. Loaded when first opened.
import { esc, ibtn } from './html.js';
import { monthGrid, monthsOf, weekRecap } from '../../engines/water/month.js';
import { big } from './views-core.js';
import { read as region } from '../../core/region/region.js';

const WD = { mon: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], sun: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], sat: ['S', 'S', 'M', 'T', 'W', 'T', 'F'] };
const title = (key) => new Date(key + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const long = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
export function month(v, D) {
  const ws = (() => { try { return region().weekStart || 'mon'; } catch { return 'mon'; } })(), today = v.today || v.all[v.all.length - 1].date;
  const ms = monthsOf(v.all), key = D.mon || today.slice(0, 7), g = monthGrid(v.all, key, today, ws), i = ms.indexOf(key), rec = weekRecap(v.all, today, ws);
  const cell = (c) => c.future ? `<span class="wm-c fut" aria-hidden="true">${c.n}</span>`
    : `<button type="button" class="wm-c${c.hit ? ' hit' : ''}${c.empty ? ' none' : ''}${c.date === today ? ' today' : ''}" data-act="wt.day|${c.date}" style="--p:${Math.min(100, c.pct || 0)}%" aria-label="${esc(long(c.date))}: ${c.empty ? 'nothing logged' : c.pct + '% of goal'}">${c.n}</button>`;
  return { t: 'Month', sub: `${g.hits} of ${g.counted} days at goal`,
    b: `<p class="wsub wm-rec">${esc(rec.line)}${rec.last.ml ? ' ' + big(v, rec.last.ml) + ' in all.' : ''}${rec.last.best ? ' Best: ' + esc(long(rec.last.best.date).split(',')[0]) + '.' : ''}</p>` +
      `<div class="wm-nav">${ibtn('wt.month|' + (ms[i - 1] || ''), 'chevron-left', 'Earlier month', '', null, i <= 0 ? ' disabled' : '')}<b>${esc(title(key))}</b>${ibtn('wt.month|' + (ms[i + 1] || today.slice(0, 7)), 'chevron-right', 'Later month', '', null, key >= today.slice(0, 7) ? ' disabled' : '')}</div>` +
      `<div class="wm" role="group" aria-label="${esc(title(key))}"><div class="wm-h">${WD[ws].map((x) => `<span>${x}</span>`).join('')}</div><div class="wm-g">${'<span class="wm-pad"></span>'.repeat(g.pad)}${g.cells.map(cell).join('')}</div></div>` };
}
