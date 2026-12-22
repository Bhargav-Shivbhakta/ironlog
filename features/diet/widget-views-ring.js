// The ring divided by meal. The peek and the full widget load this file when "Ring: By meal" (the default) is drawn. Each segment is a button with an invisible
// band 41 units wide (24 px or more at every ring size) over the drawn 14, so a finger can hit it; the middle stays the whole day's button.
import { esc, fmt } from './html-core.js';
import { useRing } from './widget-views-core.js';
import { ringSegments, RING_R } from '../../engines/diet/ring.js';

const STATE = { eaten: 'eaten', plan: 'planned', skip: 'skipped', extra: 'eaten' }, AT = `cx="75" cy="75" r="${RING_R}"`;
function draw(v, size, lab, big, small, over) {
  const segs = ringSegments({ rows: v.sorted, extras: v.rows.filter((r) => r.extra).reverse(), goal: v.goals.calories, nextId: v.isToday && v.next ? v.next.id : null });
  const arcs = segs.map((s) => { const r = s.row, name = r.extra ? 'Extra, ' + r.name : r.slot;
    return `<g class="dr-seg ${s.state}${s.next ? ' next' : ''}" stroke-dasharray="${s.len.toFixed(2)} ${s.circle.toFixed(2)}" stroke-dashoffset="${s.offset.toFixed(2)}" data-act="d.sheet|meal|${r.id}" role="button" tabindex="0" aria-label="${esc(name)}, ${fmt((r.n && r.n.calories) || 0)} kcal, ${STATE[s.state]}${s.next ? ', next' : ''}"><circle ${AT}/><circle class="dr-hit" ${AT}/></g>`; }).join('');
  return `<div class="ring dr${over ? ' dw-over' : ''}" style="--d:${(size / 16).toFixed(3)}em;--fs:${Math.min(0.19, 0.62 / Math.max(big.length, 1)).toFixed(3)}"><svg viewBox="0 0 150 150"><circle class="dr-track" ${AT} aria-hidden="true"/>${arcs}</svg><button type="button" class="ring-label dr-c dw-tap" data-act="d.sheet|day" aria-label="${lab}"><b>${big}</b><small>${small}</small></button></div>`;
}
useRing(draw);
// an SVG segment is a button: Enter and Space press it (HTML buttons do this by themselves). Here, so it works from the peek's first draw.
if (typeof document !== 'undefined') document.addEventListener('keydown', (e) => { const t = e.target; if ((e.key === 'Enter' || e.key === ' ') && t.classList && t.classList.contains('dr-seg')) { e.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
