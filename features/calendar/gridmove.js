// The hour grid by hand: drag a block to a new time (and day in Week), drag its bottom edge to change the length, or use keys.
// 5-minute snap. A move tells the invitees and Undo puts it back (same engine call as every other move). Touch: press and hold a block to drag it.
import * as G from '../../engines/calendar/grid.js';
import { niceDate } from '../../engines/calendar/fmt.js';
import { t } from '../../engines/calendar/strings.js';

export function installGridMove(ctx) {
  let d = null, tip = null;
  const grid = (el) => el.closest('[data-tg]'), body = (g) => g.querySelector('.tg-cols'), hrsOf = (g) => ({ from: +g.dataset.from, to: +g.dataset.to });
  const itemOf = (id) => { const V = ctx.V(); return V && (V.byRef(id) || V.all.find((i) => i.id === id)); };
  const pph = (g) => body(g).getBoundingClientRect().height / ((+g.dataset.to - +g.dataset.from) / 60);
  const say = (x, y, text) => { if (!tip) { tip = document.createElement('div'); tip.className = 'tg-tip'; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip); } tip.textContent = text; tip.style.left = x + 14 + 'px'; tip.style.top = y - 34 + 'px'; };
  const clear = () => { if (tip) { tip.remove(); tip = null; } document.querySelectorAll('.tg-col.drop').forEach((c) => c.classList.remove('drop')); };
  const colAt = (g, x) => [...g.querySelectorAll('.tg-col')].find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right; });
  const occOf = (it) => (it.occ && it.repeat ? { occ: it.occ } : {});
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return; const rs = e.target.closest('[data-tgresize]'), b = rs ? null : e.target.closest('.tg-b[data-tgmove]'); if (!rs && !b) return;
    const g = grid(rs || b), it = itemOf(rs ? rs.dataset.tgresize : b.dataset.tgid); if (!g || !it) return;
    const r = (b || g.querySelector(`.tg-b[data-tgid="${CSS.escape(it.id)}"]`)).getBoundingClientRect();
    d = { g, it, mode: rs ? 'resize' : 'move', x: e.clientX, y: e.clientY, grab: e.clientY - r.top, on: false, touch: e.pointerType === 'touch', held: e.pointerType !== 'touch', el: b || g.querySelector(`.tg-b[data-tgid="${CSS.escape(it.id)}"]`), id: e.pointerId };
    if (rs) { d.held = true; } else if (d.touch) d.timer = setTimeout(() => { if (d) { d.held = true; if (navigator.vibrate) navigator.vibrate(10); } }, 350);
  });
  document.addEventListener('pointermove', (e) => {
    if (!d) return; if (!d.held) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) { clearTimeout(d.timer); d = null; } return; }
    if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return; d.on = true; e.preventDefault(); d.el.classList.add('dragging');
    const hrs = hrsOf(d.g), rect = body(d.g).getBoundingClientRect(), P = pph(d.g);
    if (d.mode === 'resize') { d.to = G.resizeTo(d.it, G.minuteAt(e.clientY - rect.top, P, hrs)); d.el.style.height = (d.to.minutes / (hrs.to - hrs.from)) * 100 + '%'; say(e.clientX, e.clientY, G.label(d.it.t) + ' \u2013 ' + G.label(d.it.t + d.to.minutes) + ' \u00b7 ' + t('{n} min', { n: d.to.minutes })); return; }
    const m = G.dragTo(d.it, G.minuteAt(e.clientY - d.grab - rect.top + 0.0001, P, hrs)), col = colAt(d.g, e.clientX); d.to = { ...m, date: col ? col.dataset.date : d.it.date };
    d.g.querySelectorAll('.tg-col.drop').forEach((c) => { if (c !== col) c.classList.remove('drop'); }); if (col) col.classList.add('drop');
    d.el.style.top = ((m.time - hrs.from) / (hrs.to - hrs.from)) * 100 + '%'; if (col && col !== d.el.parentNode && !d.moved) { d.moved = true; } 
    say(e.clientX, e.clientY, G.label(m.time) + ' \u2013 ' + G.label(Math.min(1440, m.time + m.minutes)) + (d.to.date !== d.it.date ? ' \u00b7 ' + niceDate(d.to.date, ctx.V().today) : ''));
  }, { passive: false });
  const end = async (cancel) => {
    const x = d; d = null; if (!x) return; clearTimeout(x.timer); clear(); x.el.classList.remove('dragging'); if (!x.on) return;
    ctx.noClick = true; setTimeout(() => { ctx.noClick = false; }, 60); if (cancel || !x.to) { await ctx.refresh({ sheet: false }); return; }
    const E = ctx.engine, it = x.it;
    if (x.mode === 'resize') { if (x.to.minutes === (it.dur || 30)) { await ctx.refresh({ sheet: false }); return; } await ctx.run(E.move(it.ref, { time: G.label(it.t), minutes: x.to.minutes }, occOf(it))); }
    else { if (x.to.time === it.t && x.to.date === it.date) { await ctx.refresh({ sheet: false }); return; } await ctx.run(E.move(it.ref, { date: x.to.date, time: G.label(x.to.time), minutes: x.to.minutes }, occOf(it))); }
  };
  document.addEventListener('pointerup', () => end(false)); document.addEventListener('pointercancel', () => end(true));
  // keys on a focused block
  document.addEventListener('keydown', async (e) => {
    const b = e.target && e.target.closest && e.target.closest('.tg-b[data-tgmove]'); if (!b || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || !(e.altKey || e.shiftKey)) return;
    const it = itemOf(b.dataset.tgid); if (!it) return; e.preventDefault(); const dir = e.key === 'ArrowUp' ? -1 : 1;
    const to = e.altKey ? G.keyMove(it, dir, e.shiftKey) : G.keyResize(it, dir); const patch = e.altKey ? { time: G.label(to.time), minutes: to.minutes } : { time: G.label(it.t), minutes: to.minutes };
    if (e.altKey ? to.time === it.t : to.minutes === (it.dur || 30)) return;
    const id = it.id; await ctx.run(ctx.engine.move(it.ref, patch, occOf(it)), { silent: true });
    const V = ctx.V(), n = V && V.all.find((i) => i.ref === it.ref && (i.occ === it.occ)); const el = document.querySelector(`.tg-b[data-tgid="${CSS.escape(n ? n.id : id)}"]`); if (el) el.focus();
    const live = document.querySelector('.tg-live'); if (live && n) live.textContent = t('{title} now {time}, {min} min', { title: n.title, time: G.label(n.t), min: n.dur });
  });
}
