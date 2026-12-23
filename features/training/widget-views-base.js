// What every widget body shares (widget-views-s.js, -m.js, -l.js, -wide.js): the plan's name, a set's number, the past-day row and the header tools.
// One file per size so the peek loads only the size on screen (features/training/peek.js); widget-views-core.js puts them back together for the full widget.
import { ic } from './html-core.js';

export const setNo = (e, s) => (s ? e.sets.indexOf(s) + 1 : 0);
export const plan = (S) => S.planName;
// m.decor is what only the full model adds (model-day.js): the past day being logged and the trained-yesterday line. The peek is always today.
export const pastRow = (m) => (m.decor ? m.decor.past() : '');
export function headTools(m, size) {
  if (size === 'S' || size === 'M') return '';
  const rd = m.readiness(), S = m.state;
  const chip = size === 'L' ? (!S.checkin ? `<button type="button" class="btn btn--secondary btn--s cichip" data-act="t.sheet|checkin">${ic('clipboard-check')}Check in</button>`
    : `<button type="button" class="rchip ${rd.tone}" data-act="t.sheet|ready" aria-label="Readiness ${rd.lab}, ${rd.sc}. Reasons, goals and streaks"><i></i>${rd.lab}<small>${rd.sc}</small></button>`) : '';
  return chip + `<button type="button" class="icon-btn" data-act="t.sheet|more" aria-label="More Training actions">${ic('ellipsis')}</button>`;
}
