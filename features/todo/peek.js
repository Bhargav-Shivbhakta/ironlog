// First-paint peek for To-Do and Up next (docs/briefs/peek-brief.txt): a small view and one small read, so the widget draws on Today without the engine, parser, sheets, menus or sample data.
// The shell (features/integration/lazy.js `peeks.todo`) calls `peek(h, registry, c)`; it registers both widget types here, then loads the real widgets on idle (or on the first tap) and calls `upgraded('todo')`.
// Read: open tasks only (`done == false`, personal and household), no history. Order is close to the engine's (late first, then by time, then priority); the real list replaces it a moment later.
// Rows look like the real ones (same classes, from todo.css) but cannot be changed until the upgrade; a tap asks for the upgrade (c.ensure) and repeats itself when it is ready.
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const N = { S: 3, M: 4, L: 7, W: 7, T: 9 };
const CHECK = '<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-check"/></svg>';
async function open(h) {
  const q = (o) => h.store.query('tasks', [['done', '==', false]], o).catch(() => []), [a, b] = await Promise.all([q({}), q({ owner: null })]), seen = new Set();
  return [...a, ...b].filter((t) => !t.deleted && t.title && !seen.has(t.id) && seen.add(t.id));
}
const rank = (t, today) => [t.due && t.due < today ? 0 : t.due === today ? 1 : 2, t.dueTime || '99:99', -(t.priority || 0), String(t.title)];
const cmp = (x, y) => { for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
function rows(list, today, n, timed) {
  const L = list.filter((t) => (timed ? t.due === today && t.dueTime : t.due && t.due <= today)).map((t) => [rank(t, today), t]).sort((x, y) => cmp(x[0], y[0])).map((x) => x[1]);
  const body = L.slice(0, n).map((t) => `<div class="wl" data-pk="1"><span class="tick" aria-hidden="true"><span>${CHECK}</span></span><span class="tb t"><span class="tl"><span class="tt">${esc(t.title)}</span></span><span class="sub"><span class="pi">${t.due < today ? '<span class="late">Late</span>' : t.dueTime ? 'By ' + esc(t.dueTime) : ''}</span></span></span></div>`).join('');
  return { n: L.length, html: body || `<div class="wempty"><span>${timed ? 'Nothing timed today' : 'All done for today'}</span></div>` };
}
export async function peek(h, registry, c = {}) {
  let wired = false;
  const ask = (e) => {                       // a tap on a peek row or button: upgrade now, then do the tap again on the real control
    const t = e.target.closest && e.target.closest('[data-pk],[data-act^="td."],[data-act^="un."]'); if (!t || !c.ensure) return; const act = t.dataset.act; e.stopPropagation(); e.preventDefault();
    Promise.resolve(c.ensure('todo')).then(() => setTimeout(() => { const x = act && document.querySelector(`[data-act="${CSS.escape(act)}"]`); if (x) x.click(); }, 50)).catch(() => {});
  };
  const wire = () => { if (!wired && typeof document !== 'undefined') { wired = true; document.addEventListener('click', ask, true); setTimeout(() => document.removeEventListener('click', ask, true), 15000); } };
  const def = (type, title, icon, timed) => registry.register({ type, app: type === 'upnext' ? 'schedule' : 'todo', title, icon, async load(size) {
    wire(); const today = h.today(), r = rows(await open(h), today, N[size] || 5, timed);
    return { body: `<div class="wlist">${r.html}</div>`, tools: '', meta: r.n ? r.n + ' left' : timed ? '' : 'All done' };
  } });
  def('todo', 'To-Do', 'circle-check-big', false); def('upnext', 'Up next', 'zap', true);
}
