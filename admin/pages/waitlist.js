// Waitlist: the addresses the landing page kept (signup mode "waitlist"), newest first; search, export as CSV, and delete one address
// (a data-rights request). Reading the list and each delete are logged on the server, without the address.
import { esc, card, line, at, num, icon, toast, confirmDialog, message } from '../ui.js';

const DESIGN = { c1: 'C1', c2: 'C2', c3: 'C3', mix: 'Mix', custom: 'Custom' };
const iso = (ms) => (ms ? new Date(ms).toISOString() : '');
// a cell a spreadsheet will not run: quoted, and text starting with = + - @ (or a tab / return) gets a leading apostrophe
// a cell a spreadsheet could run as a formula is neutralised: control and bidi characters go, and a cell whose first visible character
// (after spaces or quotes, which some spreadsheets skip) is = + - @ or that holds a tab or line break anywhere gets a leading apostrophe
export const csvCell = (v) => {
  let s = String(v == null ? '' : v);
  const risky = /^[\s"']*[=+\-@]/.test(s) || /[\t\r\n]/.test(s);
  s = s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ');
  if (risky) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};
export const toCsv = (items) => ['email,design,joined,last asked', ...items.map((x) => [x.email, DESIGN[x.variant] || x.variant || '', iso(x.first), iso(x.last)].map(csvCell).join(','))].join('\r\n') + '\r\n';

export async function waitlistPage(el, app) {
  let data = await app.call('waitlistList', {});
  if (!el.isConnected) return;
  let query = '';
  const shown = () => (query ? data.items.filter((x) => x.email.toLowerCase().includes(query)) : data.items);
  const rows = () => {
    const list = shown();
    if (!data.items.length) return '<div class="empty"><p>No one on the waitlist yet</p></div>';
    if (!list.length) return '<p class="adm-note" role="status">No address matches.</p>';
    return list.map((x) => line(x.email, `${DESIGN[x.variant] || x.variant || 'No design'} · joined ${at(x.first)}${x.last && x.last !== x.first ? ' · asked again ' + at(x.last) : ''}`,
      `<button type="button" class="icon-btn" data-del="${esc(x.id)}" aria-label="Delete ${esc(x.email)}">${icon('trash-2')}</button>`)).join('');
  };
  const render = () => {
    el.innerHTML = `<div class="adm-head"><h1 tabindex="-1">Waitlist</h1><div class="adm-actions"><button type="button" class="btn btn--neutral" data-csv${data.items.length ? '' : ' disabled'}>${icon('download')}Export CSV</button></div></div>` +
      `<div class="adm-grid"><div class="card"><p class="adm-note">People waiting</p><p class="big">${num(data.total)}</p></div></div>` +
      card('Addresses', `<div class="adm-stack">${data.items.length ? `<label class="field"><span class="field-label">Search</span><input class="input" type="search" data-q autocomplete="off" spellcheck="false" value="${esc(query)}"></label>` : ''}<div data-rows>${rows()}</div></div>`,
        data.truncated ? `Newest ${num(data.items.length)} only` : '');
  };
  const reload = async () => { data = await app.call('waitlistList', {}); render(); };
  el.addEventListener('input', (e) => { if (!e.target.matches('[data-q]')) return; query = e.target.value.trim().toLowerCase(); el.querySelector('[data-rows]').innerHTML = rows(); });
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-csv]')) {
      const url = URL.createObjectURL(new Blob([toCsv(data.items)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = `waitlist-${new Date().toISOString().slice(0, 10)}.csv`; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({ message: `Exported ${num(data.items.length)} addresses.` }); return;
    }
    const b = e.target.closest('[data-del]'); if (!b) return;
    const x = data.items.find((i) => i.id === b.dataset.del); if (!x) return;
    if (!await confirmDialog({ title: `Delete ${x.email}?`, body: 'It is removed for good. This cannot be undone.', confirm: 'Delete', danger: true })) return;
    b.disabled = true;
    try {
      await app.call('waitlistDelete', { id: x.id });
      const pos = shown().indexOf(x); await reload();
      const next = el.querySelectorAll('[data-del]')[Math.max(0, pos - 1)] || el.querySelector('h1'); next.focus();
      toast({ message: `Deleted ${x.email}.` });
    } catch (err) { b.disabled = false; toast({ message: message(err), kind: 'error' }); if (err.code === 'not.found') await reload().catch(() => {}); }
  });
  render();
}
