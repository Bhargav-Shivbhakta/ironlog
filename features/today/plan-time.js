// Plan a time for a task from Today (CEO 2026-12-23, approved mockup review/gaps/today/today-*-PROPOSAL-drag-to-time.png):
//   "Plan a time": the next free times today as chips, or a time you type; and the same by dragging the task (press and hold on touch) onto a free time,
//   shown as drop rows in the day's thread on a phone and as a strip over Schedule on a laptop. Dropping inside a free time snaps to 15 minutes.
// Either way the task gets that time today (To-Do's own edit, so Schedule draws it as a block) and one Undo takes it back.
import { timeText } from '../../core/ui/time-text.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';

export const SNAP = 15, PHONE_ROWS = 3;            // on a phone the thread shows at most 3 free times (the page does not scroll)
export const hhmm = (min) => String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
const up = (m) => Math.ceil(m / SNAP) * SNAP;
// free: [{start, end}] in minutes (Schedule's freeSlots); -> the free times a task of `minutes` fits in, from now on, each starting on a 15-minute mark
export function slotsFrom(free, nowMin, minutes = 30) {
  return (free || []).map((f) => ({ start: up(Math.max(f.start, nowMin)), end: f.end })).filter((f) => f.end - f.start >= minutes && f.start < 1440).sort((a, b) => a.start - b.start);
}
// the start times offered as chips: each free time's start, and a second start in a long one, at most n
export function chipTimes(slots, minutes = 30, n = 3) {
  const out = []; for (const s of slots) { out.push(s.start); if (s.end - s.start >= minutes + 120 && out.length < n) out.push(up(s.start + 120)); if (out.length >= n) break; }
  return [...new Set(out)].slice(0, n);
}
// a drop at `frac` (0 top .. 1 bottom) of a free time's row: the start it means, snapped to 15 minutes, so the task still fits before the next block
export function timeAt(slot, frac, minutes = 30) {
  const room = Math.max(0, slot.end - minutes - slot.start); return slot.start + Math.min(Math.floor(room / SNAP) * SNAP, Math.max(0, Math.round((Math.max(0, Math.min(1, frac)) * room) / SNAP) * SNAP));
}
export const freeRowsHTML = (slots) => slots.map((s, i) => `<li class="pt-free" data-pt-slot="${i}" aria-label="Free ${esc(timeText(hhmm(s.start)))} to ${esc(timeText(hhmm(s.end)))}"><span class="nd"></span><span class="nm">Free from ${esc(timeText(hhmm(s.start)))}</span><span class="tm">Drop here</span></li>`).join('');

// the sheet: chips of the next free times, or a typed time. pick(hhmm) does the change; formSheet comes from settings-ui.js (passed in: no import cycle)
export function planSheet(formSheet, { title, times, pick }) {
  let typed = '';
  const chips = times.map((m) => `<button type="button" class="chip" data-act="pt.at|${hhmm(m)}">${esc(timeText(hhmm(m)))}</button>`).join('');
  return formSheet('Plan a time', () => `<p class="t-subhead">${esc(title)}</p>` + (chips ? `<div class="chips" role="group" aria-label="Free times today">${chips}</div>` : '<p class="wsub">No free time left today.</p>')
    + `<div class="fld"><label for="pt-t">Pick a time</label><input class="input" type="time" id="pt-t" data-act="pt.typed" value="${esc(typed)}" data-enter="pt.set"></div><button type="button" class="btn btn--secondary" data-act="pt.set">Set</button>`,
  async (k, v, el, s) => {
    if (k === 'pt.typed') { typed = el.value; return false; }
    const at = k === 'pt.at' ? v : k === 'pt.set' ? (typed || (s.el.querySelector('#pt-t') || {}).value || '') : ''; if (!/^\d\d:\d\d$/.test(at)) return k === 'pt.set' ? true : false;
    await s.close(true); await pick(at); return false;
  });
}

// what can be picked up: Today's own task rows, and the To-Do widget's task rows on the Today board (their data-tid)
export const SOURCES = '[data-pt-task], .td-hero ~ * .widget[data-type="todo"] .wl[data-tid], .board .widget[data-type="todo"] .wl[data-tid]';
// drag a task row ([data-pt-task]) onto a free time. o: {root, slots(): [{start,end}], minutes(id), drop(id, hhmm), targets(): Element to show the rows in}
export function installDrag(o) {
  if (typeof document === 'undefined' || installDrag.on) return; installDrag.on = true;
  let st = null;
  const clear = () => { if (!st) return; clearTimeout(st.hold); st.ghost?.remove(); (st.added || []).forEach((x) => x.remove()); document.documentElement.classList.remove('pt-dragging'); st.row.classList.remove('is-held'); st = null; };
  const show = () => {
    const slots = o.slots(), host = o.targets(); if (!slots.length) { clear(); return; }
    st.slots = slots; st.row.classList.add('is-held'); document.documentElement.classList.add('pt-dragging');
    let box;
    if (host && host.tagName === 'OL') { const t = document.createElement('template'); t.innerHTML = freeRowsHTML(slots.slice(0, PHONE_ROWS)); st.added = [...t.content.children]; host.append(...st.added); box = host; }     // the thread: the free times are its own rows
    else { box = document.createElement('div'); box.className = 'pt-box'; box.innerHTML = `<p class="pt-cap">Drop on a time</p><ol class="thr pt-rows">${freeRowsHTML(slots)}</ol>`; st.added = [box]; const r = host ? host.getBoundingClientRect() : { left: innerWidth * 0.05, top: 72, width: innerWidth * 0.9 }; Object.assign(box.style, { left: r.left + 'px', top: Math.max(8, r.top) + 'px', width: r.width + 'px' }); box.classList.add('pt-over'); document.body.append(box); }     // no thread or Schedule on screen: the rows float at the top
    st.box = box; const g = document.createElement('div'), name = st.row.querySelector('.day-text b, .tt'); g.className = 'pt-ghost'; g.setAttribute('aria-hidden', 'true'); g.textContent = name ? name.textContent : 'Task'; document.body.append(g); st.ghost = g; move(st.x, st.y);
  };
  const hit = (x, y) => { const el = document.elementFromPoint(x, y), li = el && el.closest && el.closest('[data-pt-slot]'); if (!li || !st.slots) return null; const r = li.getBoundingClientRect(), s = st.slots[+li.dataset.ptSlot]; return { li, at: timeAt(s, (y - r.top) / Math.max(1, r.height), st.min) }; };
  const move = (x, y) => { st.x = x; st.y = y; if (!st.ghost) return; st.ghost.style.transform = `translate(${x + 8}px, ${y - 20}px)`;
    st.box.querySelectorAll('.pt-free').forEach((li) => li.classList.remove('is-over')); const h = hit(x, y); if (h) { h.li.classList.add('is-over'); h.li.querySelector('.tm').textContent = 'Drop at ' + timeText(hhmm(h.at)); } };
  document.addEventListener('pointerdown', (e) => {
    const row = e.target.closest && e.target.closest(SOURCES); if (!row || e.button > 0 || e.target.closest('button:not(.day-open):not(.tb), a, input, .tick')) return;
    const id = row.dataset.ptTask || row.dataset.tid; if (row.classList.contains('done')) return; st = { row, id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, min: o.minutes(id) || 30, touch: e.pointerType !== 'mouse' };
    if (st.touch) st.hold = setTimeout(() => st && show(), 350);            // touch: press and hold; a mouse starts on the first move
  });
  window.addEventListener('pointermove', (e) => { if (!st) return;
    if (!st.box) { if (st.touch) { if (Math.hypot(e.clientX - st.x0, e.clientY - st.y0) > 10) clear(); return; } if (Math.hypot(e.clientX - st.x0, e.clientY - st.y0) < 6) return; st.x = e.clientX; st.y = e.clientY; show(); if (!st) return; }
    e.preventDefault(); e.stopImmediatePropagation(); move(e.clientX, e.clientY); }, { passive: false, capture: true });     // the page swipe never sees a drag
  window.addEventListener('pointerup', (e) => { if (!st) return; if (st.box) e.stopImmediatePropagation(); const done = st.box ? hit(e.clientX, e.clientY) : null, id = st.id, was = !!st.box; clear(); if (was) { e.preventDefault(); const eat = (c) => { c.stopPropagation(); c.preventDefault(); }; document.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', eat, true), 60); } if (done) o.drop(id, hhmm(done.at)); }, true);
  document.addEventListener('pointercancel', clear); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') clear(); });
  document.addEventListener('touchmove', (e) => { if (st && st.box) e.preventDefault(); }, { passive: false });
}
