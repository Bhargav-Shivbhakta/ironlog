// Opens the Settings sheet on a Notifications engine and keeps it in step: every control saves at once (no Save button), then the sheet is drawn again.
import { openSheet } from '../../core/ui/sheet.js';
import { sheet, CAPS } from './view.js';

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function openNotifySettings(engine) {
  const ui = { open: null, why: false };
  const model = () => ({ settings: engine.settings.get(), paused: engine.paused(), apps: engine.catalog(), open: ui.open, why: ui.why });
  const view = sheet(model());
  const h = openSheet({ title: view.t, body: view.b, footer: view.f, detent: 'large' });
  h.el.dataset.own = 'shell';     // the Notes widget listens for nt. on the whole document: it skips this
  const draw = () => {
    const body = h.body, y = body.scrollTop, f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.act || document.activeElement.dataset.bind : null;
    body.innerHTML = sheet(model()).b; body.scrollTop = y;
    if (f) { const el = [...body.querySelectorAll('[data-act],[data-bind]')].find((x) => (x.dataset.act || x.dataset.bind) === f); if (el && !el.disabled) el.focus({ preventScroll: true }); }
  };
  const set = async (patch) => { await engine.settings.set(patch); draw(); };
  const ACT = {
    on: (_, el) => set({ on: el.checked }), pause: (_, el) => engine.pauseToday(el.checked).then(draw), tone: (v) => set({ tone: v }), cap: (v) => CAPS.includes(+v) && set({ cap: +v }),
    quiet: (_, el) => set({ quiet: { on: el.checked } }), titles: (_, el) => set({ showTitles: el.checked }),
    app: (id, el) => set({ apps: { [id]: el.checked } }), kind: (id, el) => set({ kinds: { [id]: el.checked } }),
    open: (id) => { ui.open = ui.open === id ? null : id; draw(); }, why: () => { ui.why = !ui.why; draw(); },
  };
  h.el.addEventListener('click', (e) => { const t = e.target.closest('[data-act^="nt."]'); if (!t || t.type === 'checkbox') return; run(t); });
  h.el.addEventListener('change', (e) => {
    const t = e.target.closest('[data-act^="nt."]'); if (t && t.type === 'checkbox') return run(t);
    const b = e.target.dataset && e.target.dataset.bind; if (!b || !b.startsWith('nt.')) return;
    const q = engine.settings.get().quiet, v = e.target.value.trim(), k = b === 'nt.from' ? 'from' : 'to';
    if (HM.test(v) && v !== (k === 'from' ? q.to : q.from)) set({ quiet: { [k]: v } }); else { e.target.value = q[k]; e.target.setAttribute('aria-invalid', 'true'); }   // a bad time springs back
  });
  function run(t) { const a = t.dataset.act.slice(3), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1); if (ACT[k]) ACT[k](v, t); }
  return h;
}
