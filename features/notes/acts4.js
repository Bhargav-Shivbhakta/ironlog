// The handlers for folders and smart folders (gap 3, 2026-12-23). Each change goes through ctx.run, so it shows a toast with Undo.
const P = (v) => String(v).split('|');
export function makeActs4(ctx) {
  const E = ctx.engine, show = (t, s) => ctx.show(t, s), sh = () => ctx.sheet();
  const val = (f) => ((f && f.querySelector('input[name="q"]')) || {}).value || '';
  const draft = () => { const S = sh(); return S && S.draft; };
  return {
    'nt.fold.open': (v) => show('folders', { path: v }),
    'nt.smart.open': (v) => show('folders', { smart: v }),
    // a new folder (inside another one when the form carries its path)
    'nt.fold.new': async (v, f) => { const name = val(f).trim(); if (!name) return; const path = (v ? v + '/' : '') + name, S = sh(); const r = await ctx.run(E.makeFolder(path), { noSheet: true }); if (r) await show('folders', S && S.path ? { path: S.path } : {}); },
    'nt.fold.rename': async (v, f) => { const r = await ctx.run(E.renameFolder(v, val(f)), { noSheet: true }); const t = E.folderTree().find((x) => x.name.toLowerCase() === val(f).trim().toLowerCase() && x.path.split('/').length === v.split('/').length); await show('folders', r && t ? { path: t.path } : { path: v }); },
    'nt.fold.del': async (v) => { await ctx.run(E.removeFolder(v), { noSheet: true }); await show('folders', {}); },
    'nt.fold.move': async (v) => { const [id, ...rest] = P(v), path = rest.join('|'); const r = await ctx.run(E.moveToFolder(id, path || null), { noSheet: true }); if (r || !E.lastWhy()) await show('note', { id }); },
    'nt.fold.newmove': async (v, f) => { const name = val(f).trim(); if (!name) return; const r = await ctx.run(E.moveToFolder(v, name), { noSheet: true }); if (r) await show('note', { id: v }); },
    // the smart folder form: fields are kept on the sheet's draft until Save
    'nt.smart.f.in': (k, t) => { const d = draft(); if (d) d[k] = t.value; },
    'nt.smart.f.chg': async (k, t) => { const d = draft(); if (!d) return; d[k] = t.type === 'checkbox' ? t.checked : t.value; if (t.tagName === 'SELECT' || t.type === 'checkbox') await show('smart', { ...sh() }); },
    'nt.smart.kind': async (v) => { const d = draft(); if (!d) return; d.kind = v; await show('smart', { ...sh() }); },
    'nt.smart.edit': (v) => show('smart', { edit: v }),
    'nt.smart.save': async () => { const S = sh(), d = S && S.draft; if (!d) return; const rule = { ...d, id: S.edit || undefined, name: String(d.name || '').trim() || String(d.q || '').trim() || 'Smart folder', shared: d.shared ? 'household' : '' };
      const r = await ctx.run(E.saveSmart(rule), { noSheet: true }); if (r) await show('folders', { smart: r.id }); },
    // version history of a note's text (gap 12): bring back an earlier text, Undo on the toast
    'nt.verback': async (v) => { const [id, vid] = P(v); await ctx.run(E.restoreVersion(id, vid), { noSheet: true }); await show('history', { id }); },
    // today's note (gap 10): opens it, making it the first time each day (Undo on the toast)
    'nt.daily': async () => { ctx.closeMenu?.(); const r = await E.dailyNote(); if (!r) return; if (r.made) await ctx.run(Promise.resolve(r.made), { noSheet: true }); if (ctx.UI) ctx.UI.cur = ctx.UI.peek = r.id; await show('note', { id: r.id }); },
    // a link to a heading (gap 10): open the note and put that heading at the top, with the cursor on it
    'nt.pickh': async (v) => { const [id, ...rest] = P(v), want = rest.join('|').trim().toLowerCase(); if (ctx.UI) ctx.UI.cur = ctx.UI.peek = id; await show('note', { id });
      await new Promise((r) => setTimeout(r, 150)); const el = ctx.sheetEl && ctx.sheetEl(), hd = el && [...el.querySelectorAll('.nt-ed h1, .nt-ed h2, .nt-ed h3')].find((h) => h.textContent.trim().toLowerCase() === want);
      if (!hd) return; hd.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      try { hd.closest('.nt-ed').focus({ preventScroll: true }); const sel = getSelection(), r = document.createRange(); r.selectNodeContents(hd); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); } catch { /* the heading still shows */ } },
    'nt.smart.del': async (v) => { await ctx.run(E.removeSmart(v), { noSheet: true }); await show('folders', {}); },
  };
}
