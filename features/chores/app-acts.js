// Controls of the app screens, part A and B: People, Backup and restore, Connections, Link to Schedule, History and performance. Each returns {msg, undo} through `say`.
import { confirmDialog } from '../../core/ui/dialog.js';
import { filterRows, PAGE } from './app-b.js';

// the photo, shrunk to at most 1280 px on its long side as a JPEG (a phone photo is several MB; the server takes 1.5 MB)
export async function shrink(file, max = 1280) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close();
  return { image: c.toDataURL('image/jpeg', 0.8).split(',')[1], mime: 'image/jpeg' };
}
export function actsA(ctx) {
  const { m, eng, say, refresh, redraw } = ctx, D = () => ctx.D, reload = async () => { await m.load(); await refresh(); };
  const logChanged = async () => { await ctx.reprep('history'); await reload(); };
  return {
    // ---- people (CHR-001, 013, 014, 110) ----
    'who.view': async (id) => { m.ui.filt = id; await ctx.show('all'); },
    'hand.pick': (id) => { D().hand = { id, name: m.real(id) }; redraw(); },
    'hand.go': async (a) => { const [from, to] = a.split('~'), rows = m.b.all.filter((r) => r.assignedTo.includes(from)), before = await Promise.all(rows.map((r) => eng.chore(r.id)));
      await eng.memberLeft(from, to); await ctx.reprep('people'); await reload();
      say({ msg: rows.length + (rows.length === 1 ? ' chore' : ' chores') + ' handed to ' + m.name(to), undo: async () => { for (const c of before) await eng.store.update(eng.ref(c.id), eng.clean({ assignedTo: c.assignedTo, rotationMembers: c.rotationMembers || null, rotationEnabled: !!c.rotationEnabled })); await reload(); await ctx.reprep('people'); } }); },
    invite: async () => { const d = D(), id = m.identity; d.err = '';
      if (!id || !id.invite) d.invite = 'Invites are in Settings, under Household.';
      else try { const r = await id.invite(); d.invite = r && r.code ? 'Invite code ' + r.code + '. It works once, for 24 hours.' : 'Invite made. See Settings, Household.'; } catch { d.err = 'Could not make an invite. Try again.'; }
      redraw(); },
    // ---- photo proof (optional, behind its switch) ----
    'proof.pick': (id) => new Promise((done) => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); inp.className = 'sr-only'; inp.setAttribute('aria-label', 'Choose a photo');
      inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return done();
        let img; try { img = await shrink(f); } catch { say({ msg: 'That photo could not be read. Try another.', noUndo: true }); return done(); }
        const e = m.doneEntry(id); if (!e) { say({ msg: 'Mark the chore done first.', noUndo: true }); return done(); }
        const r = await eng.proof.put(e.id, img); if (r.error) { say({ msg: r.message, noUndo: true }); return done(); }
        await reload(); await ctx.show('chore', id); say({ msg: 'Photo added', undo: async () => { await eng.proof.remove(e.id); await reload(); } }); done(); }, { once: true });
      inp.addEventListener('cancel', () => { inp.remove(); done(); }, { once: true }); document.body.append(inp); inp.click(); }),
    'proof.drop': async (entryId) => { const r = await eng.proof.remove(entryId); if (r.error) { say({ msg: r.message || 'Could not remove it', noUndo: true }); return; } await reload(); const e = m.doneRows().find((x) => x.id === entryId); await ctx.show('chore', e ? e.choreId : D().id); say({ msg: 'Photo removed', noUndo: true }); },
    // ---- backup (CHR-111..113) ----
    'backup.save': async () => { const e = await eng.backup.export(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(e.data, null, 1)], { type: 'application/json' })); a.download = e.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say({ msg: 'Backup saved', noUndo: true }); },
    'backup.file': async (v, t) => { const d = D(), f = t.files && t.files[0]; d.err = ''; d.pending = null;
      if (f) { if (f.size > 20e6) d.err = 'That file is too big to be a backup.'; else { let data = null; try { data = JSON.parse(await f.text()); } catch { d.err = 'That file is not a backup. Choose the .json file you saved.'; }
        if (data) { const bad = eng.backup.check(data); if (bad) d.err = 'This file cannot be used: ' + bad; else d.pending = { data, chores: data.chores.length, history: data.history.length }; } } }
      redraw(); },
    'restore.cancel': () => { D().pending = null; redraw(); },
    'restore.go': async () => { const d = D(); if (!d.pending) return; const ok = await confirmDialog({ title: 'Replace everything?', body: 'Your chores and ticks now are replaced by the file. A safety copy is kept, so you can undo.', confirm: 'Replace' }); if (!ok) return;
      const r = await eng.backup.restore(d.pending.data); if (r.error) { d.err = 'Could not restore: ' + r.error; return redraw(); }
      await ctx.reprep('backup'); await reload(); say({ msg: 'Restored ' + r.chores + ' chores and ' + r.history + ' ticks', undo: async () => { await eng.backup.undoRestore(); await reload(); await ctx.reprep('backup'); } }); },
    'restore.undo': async () => { const r = await eng.backup.undoRestore(); if (r.error) { say({ msg: 'Nothing to undo', noUndo: true }); return; } await ctx.reprep('backup'); await reload(); say({ msg: 'The old data is back', noUndo: true }); },
    // ---- connections ----
    ...Object.fromEntries(['weather', 'proof', 'helper'].map((k) => ['svc.' + k, async (v) => { const r = await eng.services.set(k, v === '1'); if (r.error) { say({ msg: r.message, noUndo: true }); return; }
      D().status = await eng.services.status(); redraw(); say({ msg: (v === '1' ? 'Switched on' : 'Switched off'), undo: async () => { await eng.services.set(k, v !== '1'); D().status = await eng.services.status(); redraw(); } }); }])),
    // ---- link to Schedule (CHR-075, 076) ----
    'link.open': (id) => ctx.show('link', id),
    'link.tog': (a) => { const d = D(), [p, id] = a.split('~'), k = p + '|' + id; d.sel.has(k) ? d.sel.delete(k) : d.sel.add(k); redraw(); },
    'link.only': (v) => { D().only = v === '1'; redraw(); },
    'link.off': async (a) => { const d = D(), [p, id] = a.split('~'); await eng.link(d.id, p, id, false); d.sel.delete(p + '|' + id); await ctx.reprep('link', d.id); await reload(); say({ msg: 'Unlinked', undo: async () => { await eng.link(d.id, p, id, true); await reload(); await ctx.reprep('link', d.id); } }); },
    'link.save': async () => { const d = D(), old = await eng.chore(d.id), want = [...d.sel].map((k) => k.split('|')), has = (old.links || []).map((l) => l.profile + '|' + l.scheduleChoreId);
      for (const [p, id] of want) if (!has.includes(p + '|' + id)) await eng.link(d.id, p, id, true);
      for (const l of old.links || []) if (!d.sel.has(l.profile + '|' + l.scheduleChoreId)) await eng.link(d.id, l.profile, l.scheduleChoreId, false);
      const names = d.blocks ? want.map(([p, id]) => d.names[p + '|' + id]).filter(Boolean) : d.kw.split(',').map((x) => x.trim()).filter(Boolean), profile = d.blocks && want[0] ? want[0][0] : d.profile;
      if (d.only && !names.length) { d.err = 'Pick a block, or type its name, to use “only on days the block is planned”.'; return redraw(); }
      await eng.edit(d.id, { scheduleSync: d.only ? { profile, keyword: names } : null }); await reload();
      say({ msg: 'Link saved', undo: async () => { for (const l of (await eng.chore(d.id)).links || []) await eng.link(d.id, l.profile, l.scheduleChoreId, false); for (const l of old.links || []) await eng.link(d.id, l.profile, l.scheduleChoreId, true); await eng.edit(d.id, { scheduleSync: old.scheduleSync || null }); await reload(); } }); await ctx.reprep('link', d.id); },
    // ---- history and performance (CHR-035, 090..095) ----
    'hist.tab': (v) => { D().tab = v; redraw(); },
    'hist.weeks': async (v) => { const d = D(); d.weeks = +v; d.weekly = await eng.log.weekly(d.weeks); redraw(); },
    'hist.person': (v) => { const d = D(); d.log.person = v; d.log.shown = PAGE; d.entries = filterRows(m, d.all, d.log); redraw(); },
    'hist.more': () => { D().log.shown += PAGE; redraw(); },
    'hist.select': () => { const d = D(); d.select = true; d.sel = new Set(); redraw(); },
    'hist.cancel': () => { const d = D(); d.select = false; d.sel = new Set(); redraw(); },
    'hist.pick': (id) => { const d = D(); d.sel.has(id) ? d.sel.delete(id) : d.sel.add(id); redraw(); },
    'hist.all': () => { const d = D(); d.entries.slice(0, d.log.shown).forEach((h) => d.sel.add(h.id)); redraw(); },
    'hist.del': async (id) => { await eng.log.remove([id]); await logChanged(); say({ msg: 'Record deleted', undo: async () => { await eng.log.restore(id); await logChanged(); } }); },
    'hist.delsel': async () => { const ids = [...D().sel]; if (!ids.length) return; await eng.log.remove(ids); await logChanged(); say({ msg: ids.length + (ids.length === 1 ? ' record' : ' records') + ' deleted', undo: async () => { for (const id of ids) await eng.log.restore(id); await logChanged(); } }); },
    'hist.edit': (id) => { const d = D(), h = d.all.find((x) => x.id === id); if (!h) return; const by = (Array.isArray(h.doers) && h.doers.length ? h.doers : [h.by]).filter((p) => m.people().includes(p));
      d.edit = { id, task: h.task, by, date: h.date, at: h.at || '', notes: h.notes || '', before: { by: by.slice(), date: h.date, at: h.at || null, notes: h.notes || null } }; d.err = ''; redraw(); },
    'hist.ewho': (p) => { const e = D().edit; e.by = e.by.includes(p) ? e.by.filter((x) => x !== p) : [...e.by, p]; redraw(); },
    'hist.ecancel': () => { D().edit = null; redraw(); },
    'hist.esave': async () => { const d = D(), e = d.edit; if (!e.by.length) { d.err = 'Pick who did it.'; return redraw(); } if (!e.date || e.date > m.b.today) { d.err = e.date ? 'That day is in the future.' : 'Pick a date.'; return redraw(); }
      const r = await eng.log.edit(e.id, { by: e.by, date: e.date, at: e.at || null, notes: e.notes }); if (r.error) { d.err = 'That record is gone.'; return redraw(); }
      const before = e.before; d.edit = null; await logChanged(); say({ msg: 'Record saved', undo: async () => { await eng.log.edit(e.id, before); await logChanged(); } }); },
  };
}
export function inputsA(ctx) {
  const { m, redraw } = ctx, D = () => ctx.D;
  return { 'link.kw': (v) => { D().kw = v; },
    'hist.q': (v) => { const d = D(); d.log.q = v; d.log.shown = PAGE; d.entries = filterRows(m, d.all, d.log); redraw(); }, 'hist.from': (v) => { const d = D(); d.log.from = v; d.entries = filterRows(m, d.all, d.log); redraw(); }, 'hist.to': (v) => { const d = D(); d.log.to = v; d.entries = filterRows(m, d.all, d.log); redraw(); },
    'hist.edate': (v) => { D().edit.date = v; }, 'hist.etime': (v) => { D().edit.at = v; }, 'hist.enote': (v) => { D().edit.notes = v; } };
}
