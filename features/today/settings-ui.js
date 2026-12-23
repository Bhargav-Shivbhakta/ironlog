// Small parts every Settings sheet uses (kit markup only).
import { openSheet } from '../../core/ui/sheet.js';
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';

export { ic, esc };
export const say = (message, undo = null, kind = 'ok') => { toast({ message, kind, action: undo ? { label: 'Undo', run: undo } : null }); placeToast(); };
export const head = (t) => `<p class="list-head">${esc(t)}</p>`;
export const list = (rows) => `<ul class="list" role="list">${rows}</ul>`;
export const seg = (name, items, cur, act) => `<div class="seg seg--block" role="radiogroup" aria-label="${esc(name)}">${items.map(([v, l]) => `<button type="button" role="radio" aria-checked="${v === cur}" data-act="${act}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
export const sw = (title, sub, act, on, disabled = false) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span><input type="checkbox" class="toggle" role="switch" data-act="${esc(act)}"${on ? ' checked' : ''}${disabled ? ' disabled' : ''} aria-label="${esc(title)}"></label></li>`;
export const info = (title, sub, extra = '') => `<li><div class="row row--static"><span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span>${extra}</div></li>`;
export const button = (act, label, cls = 'btn--secondary', icon = '', extra = '') => `<button type="button" class="btn ${cls}" data-act="${esc(act)}" ${extra}>${icon ? ic(icon, 'icon--s') : ''}${esc(label)}</button>`;
export const note = (t) => `<p class="wsub set-note">${esc(t)}</p>`;

// a sheet whose body is redrawn after each action. body() -> html (may be async); on(key, value, element) handles [data-act].
export function formSheet(title, body, on) {
  const s = openSheet({ title, body: '<div class="set-form" aria-busy="true"></div>', detent: 'large' });
  s.el.dataset.own = 'shell';     // app widgets listen on the whole document and share short action names (c., d., g.): they skip this
  let n = 0;
  const draw = async () => {
    const mine = ++n;
    let html; try { html = await body(); } catch (e) { html = note('This could not be opened. ' + (e?.message || '')); }
    if (mine !== n || !s.el.isConnected) return;
    const y = s.body.scrollTop, f = s.body.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    s.body.innerHTML = `<div class="set-form">${html}</div>`; s.body.scrollTop = y;
    if (f) s.body.querySelector(`[data-act="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  };
  const run = async (el) => {
    const i = el.dataset.act.indexOf('|'), k = i < 0 ? el.dataset.act : el.dataset.act.slice(0, i), v = i < 0 ? '' : el.dataset.act.slice(i + 1);
    if (k === 'sheet.close') return;
    try { if (await on(k, v, el, s) !== false) await draw(); } catch (e) { say(e?.message || 'That did not work.', null, 'error'); await draw(); }
  };
  s.el.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el && !['INPUT', 'SELECT', 'TEXTAREA', 'FORM'].includes(el.tagName)) run(el); });
  s.el.addEventListener('change', (e) => { const el = e.target.closest('[data-act]'); if (el && el.tagName !== 'BUTTON') run(el); });
  // Enter in a one-line field runs the button it names (data-enter)
  s.el.addEventListener('keydown', (e) => { const act = e.key === 'Enter' && e.target.dataset?.enter; if (act) { e.preventDefault(); s.el.querySelector(`button[data-act="${CSS.escape(act)}"]`)?.click(); } });
  s.ready = draw(); s.draw = draw;
  return s;
}
