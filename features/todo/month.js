// The Month tab of the To-Do page (gap 6, approved by the CEO 2026-12-24 as gap6-month-mockup): a month grid of open tasks by their day.
// Phone: a dot per task under each day and the picked day's tasks below. Laptop: task names in the cells (three, then "N more"), and the tasks
// with no date at the side to drag onto a day. A drop moves the task with engine.move (one Undo on the toast); the keyboard and the phone use the
// task's own "Pick a date". Drawn by laptop.js; this file holds the pure month maths, the HTML and the mouse drag.
import { addDays, weekday, daysBetween } from '../../engines/todo/dates.js';
import { weekStartOf } from '../../engines/time/civil.js';

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const monthOf = (key) => key.slice(0, 7);
export function stepMonth(m, n) { const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n, yy = y + Math.floor(mo / 12), mm = ((mo % 12) + 12) % 12 + 1; return `${yy}-${String(mm).padStart(2, '0')}`; }
// the days the grid shows: whole weeks from Monday, 5 or 6 rows
export function gridDays(m) {
  const first = m + '-01', start = weekStartOf(first, 'mon'), next = stepMonth(m, 1) + '-01', n = daysBetween(start, next), weeks = Math.ceil(n / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => { const k = addDays(start, i); return { key: k, out: monthOf(k) !== m }; });
}
// open tasks by their day key; tasks with no date apart
export function byDay(rows) {
  const days = new Map(), none = [];
  for (const t of rows) { if (t.done) continue; const k = t.raw && t.raw.due; if (!k) { none.push(t); continue; } if (!days.has(k)) days.set(k, []); days.get(k).push(t); }
  return { days, none };
}
export const longDay = (k) => `${WDL[weekday(k)]} ${+k.slice(8)} ${MONTHS[+k.slice(5, 7) - 1]}`;
const count = (n) => n + (n === 1 ? ' task' : ' tasks');

// the grid. h = {esc, ic, today, sel (picked day), m (YYYY-MM), rows}
export function monthGrid(h) {
  const { esc, ic, today, sel, m } = h, { days } = byDay(h.rows);
  const cells = gridDays(m).map(({ key, out }) => {
    const list = days.get(key) || [], late = key < today, d = +key.slice(8);
    const names = list.slice(0, 3).map((t) => `<button type="button" class="mtk${late ? ' late' : ''}" data-lap="open|${esc(t.id)}" data-mdrag="${esc(t.id)}" aria-label="${esc(t.n)}, ${esc(longDay(key))}. Open">${esc(t.n)}</button>`).join('')
      + (list.length > 3 ? `<button type="button" class="mmore" data-lap="mday|${key}" aria-label="${list.length - 3} more on ${esc(longDay(key))}">${list.length - 3} more</button>` : '');
    const dots = list.length ? `<span class="mdots" aria-hidden="true">${list.slice(0, 3).map(() => `<i class="${late ? 'late' : ''}"></i>`).join('')}</span>` : '';
    return `<div class="mcell${out ? ' out' : ''}${key === today ? ' today' : ''}${key === sel ? ' sel' : ''}" data-mday="${key}"><button type="button" class="mnum" data-lap="mday|${key}" aria-pressed="${key === sel}" aria-label="${esc(longDay(key))}, ${list.length ? count(list.length) : 'no tasks'}">${d}</button>${dots}<span class="mnames">${names}</span></div>`;
  }).join('');
  const title = `${MONTHS[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
  return `<div class="mhead"><button type="button" class="ibtn" data-lap="month|prev" aria-label="Last month">${ic('chevron-left')}</button><h2 class="mtitle" aria-live="polite">${title}</h2>`
    + (monthOf(today) !== m || sel !== today ? `<button type="button" class="lb lb-ghost lb-sm" data-lap="month|today">Today</button>` : '') + `<button type="button" class="ibtn" data-lap="month|next" aria-label="Next month">${ic('chevron-right')}</button></div>`
    + `<div class="mgrid" role="group" aria-label="${title}">${WD.map((w) => `<span class="mdow" aria-hidden="true">${w}</span>`).join('')}${cells}</div>`;
}

// mouse drag: a task name (or a task with no date at the side) onto a day. Touch keeps scrolling; a press and hold opens the task's menu as elsewhere.
export function startMonthDrag(e, src, { move, dragged }) {
  if (e.button !== 0 || e.pointerType === 'touch') return false;
  const id = src.dataset.mdrag, x0 = e.clientX, y0 = e.clientY, pid = e.pointerId; let moved = false, over = null, ghost = null;
  const cellAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('.mcell[data-mday]') : null; };
  const mv = (ev) => { if (ev.pointerId !== pid) return; if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 6) return;
    if (!moved) { moved = true; ghost = src.cloneNode(true); ghost.classList.add('mghost'); ghost.removeAttribute('data-lap'); ghost.setAttribute('aria-hidden', 'true'); document.body.append(ghost); document.body.classList.add('is-dragging'); }
    ghost.style.transform = `translate(${ev.clientX + 8}px, ${ev.clientY + 8}px)`;
    const c = cellAt(ev.clientX, ev.clientY); if (c !== over) { if (over) over.classList.remove('drop'); over = c; if (over) over.classList.add('drop'); } };
  const done = (ev, cancel) => { if (ev.pointerId !== pid) return; document.removeEventListener('pointermove', mv, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', cn, true);
    if (ghost) ghost.remove(); if (over) over.classList.remove('drop'); document.body.classList.remove('is-dragging');
    if (moved) dragged(); if (moved && !cancel && over) move(id, over.dataset.mday); };        // no move: the click that follows opens the task as usual
  const up = (ev) => done(ev, false), cn = (ev) => done(ev, true);
  document.addEventListener('pointermove', mv, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', cn, true);
  return true;
}
