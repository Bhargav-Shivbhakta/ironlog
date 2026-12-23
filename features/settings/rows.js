// The ONE row model of Settings v2 (SPEC §12 build notes). Every page (the phone page, the laptop Settings page and an app's laptop Settings tab)
// and the Search index read these rows, so the entry points cannot drift apart. Pure: no DOM, no store. A row is a plain object:
//   id        unique on its page                      label   text, or (s) => text
//   kind      toggle | seg | pick | nav | link | app | button | danger | info | preview | rule
//   owner     the one key this row sets ('region.weekStart', 'notify.app.diet'): a key has exactly one owner row in the whole app (A16)
//   value     (s) => current value (toggle: boolean; seg / pick / rule: the option's key; nav / link / app / info: the text shown on the right)
//   set       async (s, v, ctx) => undoInfo; the page offers Undo with it          opts   [[key, label]] or (s) => [[key, label]]
//   rec       the recommended value, or (s) => value (a choice is marked "Recommended"; Reset to recommended writes it)
//   syn       extra words Search matches ("kg" finds Units)                       show   (s) => false hides the row (a feature shows only when it works)
//   to        nav / link / app: the page it opens ('region', 'app:diet')           open   nav / button: (s, ctx) => opens an existing sheet or runs
//   where     link: the owner page's name ("in Notifications")                     links  link: the owner key it points at (tests check it exists)
//   confirm   danger: the question asked first                                    icon    a kit icon name for the lead
// s is the state a page loaded (state.js): values only read it, so a page draws in one go.
export const KINDS = ['toggle', 'seg', 'pick', 'nav', 'link', 'app', 'button', 'danger', 'info', 'preview', 'rule', 'kinds', 'rules'];     // kinds / rules: placeholders template.js expands into live rows
export const SETS = ['toggle', 'seg', 'pick', 'rule'];          // the kinds that own a value
export const call = (f, s, d) => { try { return typeof f === 'function' ? f(s) : f ?? d; } catch { return d; } };
export const optsOf = (r, s) => call(r.opts, s, []) || [];
export const labelOf = (r, s) => String(call(r.label, s, '') || '');
export const shown = (r, s) => r.show == null || !!call(r.show, s, false);
// the choice's words: a pick shows the chosen option's label on the right
export function valueText(r, s) {
  const v = call(r.value, s, null);
  if (r.kind === 'pick' || r.kind === 'seg' || r.kind === 'rule') { const o = optsOf(r, s).find(([k]) => String(k) === String(v)); return o ? o[1] : v == null ? '' : String(v); }
  if (r.kind === 'toggle') return v ? 'On' : 'Off';
  return v == null ? '' : String(v);
}
export const recOf = (r, s) => call(r.rec, s, undefined);

// a page: {id, title, app, back, groups: [{id, title, help, rows}], soon, foot}; groups and rows that do not show are left out
export function visible(page, s) {
  return (page.groups || []).map((g) => ({ ...g, rows: (g.rows || []).filter((r) => shown(r, s)) })).filter((g) => g.rows.length);
}
// row ids unique per page; every row has a kind we draw; set-rows have an owner and a value
export function check(pages) {
  const bad = [];
  for (const p of pages) {
    const ids = new Set();
    for (const g of p.groups || []) for (const r of g.rows || []) {
      if (!KINDS.includes(r.kind)) bad.push(`${p.id}/${r.id}: kind ${r.kind}`);
      if (ids.has(r.id)) bad.push(`${p.id}/${r.id}: id twice`); ids.add(r.id);
      if (SETS.includes(r.kind) && (!r.owner || typeof r.value !== 'function' || typeof r.set !== 'function')) bad.push(`${p.id}/${r.id}: a ${r.kind} needs owner, value and set`);
      if ((r.kind === 'nav' || r.kind === 'app') && !r.to && !r.open && r.href == null) bad.push(`${p.id}/${r.id}: opens nothing`);
      if (r.kind === 'link' && (!r.to || !r.where)) bad.push(`${p.id}/${r.id}: a link needs to and where`);
    }
  }
  return bad;
}
// every owned key -> the rows that own it (the A16 test wants one each)
export function owners(pages) {
  const m = new Map();
  for (const p of pages) for (const g of p.groups || []) for (const r of g.rows || []) if (r.owner) { if (!m.has(r.owner)) m.set(r.owner, []); m.get(r.owner).push(`${p.id}/${r.id}`); }
  return m;
}
// Reset to recommended: the rows of these pages whose value differs from the recommended one (shown or not: a hidden row keeps its default too)
export function toReset(pages, s) {
  const out = [];
  for (const p of pages) for (const g of p.groups || []) for (const r of g.rows || []) {
    if (!SETS.includes(r.kind) || r.noReset) continue;
    const rec = recOf(r, s); if (rec === undefined) continue;
    if (String(call(r.value, s, null)) !== String(rec)) out.push({ page: p, row: r, rec });
  }
  return out;
}
