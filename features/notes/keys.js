// Keys while an item is being edited, as in the Hub widget: Enter saves and starts the next item (text after the cursor moves into it), Escape cancels the edit,
// Backspace on an empty item deletes it, Tab / Shift+Tab makes or unmakes a sub-item, Alt+arrows move it. The keys work in the list sheet only.
export function itemKeys(ctx, e) {
  const t = e.target, key = t.dataset && t.dataset.key; if (e.isComposing || (key !== 'edit' && key !== 'draft')) return;
  const E = ctx.engine, S = ctx.sheet(), id = S.id, take = () => { e.preventDefault(); e.stopPropagation(); };
  const open = async (state, sel, atEnd = true) => { await ctx.show('note', { ...ctx.sheet(), edit: null, draft: null, ...state }); const el = sel && ctx.sheetEl().querySelector(sel); if (el) { el.focus(); if (atEnd && el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length); } };
  const EDIT = '[data-key="edit"]', DRAFT = '[data-key="draft"]';
  if (key === 'draft') {
    const after = t.dataset.chg.split('|')[2];
    if (e.key === 'Escape') { take(); t.value = ''; open({}); }
    else if (e.key === 'Enter') { take(); const x = t.value.trim(); if (!x) return void open({}); t.value = '';
      ctx.run(E.addItems(id, x, { after }), { noSheet: true }).then((r) => (r ? open({ draft: r.ids.find((i) => i !== id && E.itemsOf(id).some((y) => y.id === i)) }, DRAFT) : open({}))); }
    else if (e.key === 'Backspace' && !t.value) { take(); open({ edit: after }, EDIT); }
    return;
  }
  const i = t.dataset.chg.split('|')[2], L = ctx.V().by.get(id), k = L.items.findIndex((x) => x.id === i), it = L.items[k]; if (!it) return;
  const prevId = () => { const rows = [...ctx.sheetEl().querySelectorAll('[data-chg^="nt.item|"],[data-act^="nt.edit|"].nt-txt')].map((x) => (x.dataset.chg || x.dataset.act).split('|')[2]); return rows[rows.indexOf(i) - 1] || null; };
  if (e.key === 'Escape') { take(); t.value = t.defaultValue; open({}, `[data-act="nt.edit|${id}|${i}"].nt-txt`, false); }
  else if (e.key === 'Enter') { take(); const at = t.selectionStart, before = t.value.slice(0, at).trim(), after = t.value.slice(at).trim();
    if (before && after) { t.value = before; ctx.saveItem(id, i, before).then(() => ctx.run(E.addItems(id, after, { after: i }), { noSheet: true })).then((r) => { const nid = r && r.ids.find((x) => x !== i && E.itemsOf(id).some((y) => y.id === x && y.t === after)); open(nid ? { edit: nid } : {}, EDIT, false); }); }
    else ctx.saveItem(id, i, t.value).then(() => open({ draft: i }, DRAFT)); }
  else if (e.key === 'Backspace' && !t.value) { take(); const prev = prevId(); ctx.run(E.deleteItem(id, i), { noSheet: true }).then(() => open(prev ? { edit: prev } : {}, prev && EDIT)); }
  else if (e.key === 'Tab') { const can = e.shiftKey ? !!it.parent : k > 0;          // the engine says no where it cannot go further in (three levels at most) if (!can) return; take();
    ctx.saveItem(id, i, t.value).then(() => ctx.run(e.shiftKey ? E.outdent(id, i) : E.indent(id, i), { noSheet: true })).then(() => open({ edit: i }, EDIT)); }
  else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { take(); ctx.saveItem(id, i, t.value).then(() => ctx.run(E.moveItem(id, i, e.key === 'ArrowUp' ? -1 : 1), { noSheet: true })).then(() => open({ edit: i }, EDIT)); }
}
// Drag an item by its grip to another place (as the old Checklists app did). A tap on the grip still opens the item's tools; "Move earlier / later" is the way without dragging.
export function itemDrag(ctx, sheet) {
  let d = null;
  const mark = (li, cls) => { if (d.over) d.over.classList.remove('drop-before', 'drop-after'); d.over = li; if (li) li.classList.add(cls); };
  const end = (drop) => {
    if (!d) return; const x = d; mark(null); d = null; x.li.classList.remove('dragging'); if (!x.on) return;
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); }; window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 80);   // the drag is not also a tap (window: before the page's own click handler)
    if (drop && x.to && x.to !== x.id) ctx.run(ctx.engine.dropOn(x.list, x.id, x.to));
  };
  sheet.addEventListener('pointerdown', (e) => { const g = e.target.closest('.nt-grip'); if (!g || e.button) return; const [, list, id] = g.dataset.act.split('|'); d = { list, id, li: g.closest('li'), y: e.clientY, on: false, over: null, to: null }; try { g.setPointerCapture(e.pointerId); } catch { /* no capture */ } });
  sheet.addEventListener('pointermove', (e) => {
    if (!d || (!d.on && Math.abs(e.clientY - d.y) < 8)) return; if (!d.on) { d.on = true; d.li.classList.add('dragging'); }
    e.preventDefault(); const body = sheet.querySelector('.sheet-body'), r = body.getBoundingClientRect(); if (e.clientY > r.bottom - 48) body.scrollTop += 24; else if (e.clientY < r.top + 48) body.scrollTop -= 24;
    const li = (document.elementFromPoint(e.clientX, e.clientY) || sheet).closest('.nt-items > li.nt-it');
    if (!li || li === d.li) { mark(null); d.to = null; return; } d.to = li.dataset.k; mark(li, d.li.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING ? 'drop-after' : 'drop-before');
  });
  sheet.addEventListener('pointerup', () => end(true)); sheet.addEventListener('pointercancel', () => end(false));
}
