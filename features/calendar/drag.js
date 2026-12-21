// Drag: an event in Wide to another day (the move is told to invitees and Undo puts it back), and a Plan-tray task onto a day (drag to schedule).
import { t } from '../../engines/calendar/strings.js';
import { niceDate } from '../../engines/calendar/fmt.js';
export function installDrag(ctx) {
  let drag = null;
  const dayAt = (x, y) => { const u = document.elementFromPoint(x, y); if (!u) return null; const col = u.closest('.wcol'); if (col) return { el: col, date: col.dataset.date }; const b = u.closest('.weekstrip button,.mgrid button'); if (b && b.dataset.act) return { el: b, date: b.dataset.act.split('|')[1] }; return null; };
  document.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const c = e.target.closest('[data-drag],[data-tray]'); if (!c || !c.closest('.widget[data-type="calendar"],.sheet')) return; drag = { el: c, id: c.dataset.drag || c.dataset.tray, tray: !!c.dataset.tray, x: e.clientX, y: e.clientY, on: false }; });
  document.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on && Math.hypot(dx, dy) > 6) { drag.on = true; const r = drag.el.getBoundingClientRect(), g = drag.el.cloneNode(true); g.classList.add('ghost'); g.removeAttribute('data-act'); g.style.width = r.width + 'px'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; drag.ox = e.clientX - r.left; drag.oy = e.clientY - r.top; document.body.append(g); drag.g = g; drag.el.classList.add('dragging'); }
    if (drag.on) { e.preventDefault(); drag.g.style.left = e.clientX - drag.ox + 'px'; drag.g.style.top = e.clientY - drag.oy + 'px'; const d = dayAt(e.clientX, e.clientY); document.querySelectorAll('.drop').forEach((x) => { if (!d || x !== d.el) x.classList.remove('drop'); }); if (d) d.el.classList.add('drop'); drag.to = d; } }, { passive: false });
  const end = async (cancel) => { const d = drag; drag = null; if (!d) return; if (d.g) d.g.remove(); d.el.classList.remove('dragging'); document.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop')); if (!d.on) return;
    ctx.noClick = true; setTimeout(() => { ctx.noClick = false; }, 60); if (cancel || !d.to) return; const V = ctx.V(), it = V.byRef(d.id) || V.all.find((i) => i.ref === d.id); const E = ctx.engine;
    if (d.tray) { const task = (await E.tray()).find((x) => x.id === d.id); if (task) { await ctx.run(E.dropTask(d.id, d.to.date, 9 * 60)); const S = ctx.sheet(); if (S && S.type === 'plan') { S.tray = await E.tray(); ctx.redraw(); } } return; }
    if (!it || it.date === d.to.date) return; if (it.src === 'event') await ctx.run(E.move(it.ref, { date: d.to.date }, it.occ && it.repeat ? { occ: it.occ } : {})); else if (it.src === 'task' && E.__c.ports.tasks.schedule) { await E.__c.ports.tasks.schedule(it.ref, d.to.date, it.t != null ? it.t : null); await ctx.refresh(); ctx.say(t('Moved {title} to {when}', { title: it.title, when: niceDate(d.to.date, V.today) }), async () => { await E.__c.ports.tasks.schedule(it.ref, it.date, it.t != null ? it.t : null); }); } };
  document.addEventListener('pointerup', () => end(false)); document.addEventListener('pointercancel', () => end(true));
}
