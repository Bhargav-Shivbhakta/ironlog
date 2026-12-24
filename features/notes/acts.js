// What every control does. Each handler gets (argument string, the element, the event) and calls the engine through ctx.run, which shows the toast with Undo.
import { toast } from '../../core/ui/toast.js';
import { STARTERS } from '../../engines/notes/starters.js';
import { jotChecklist } from '../../engines/notes/text.js';
import { forAi } from './device.js';
import { esc } from './html2.js';
const P = (v) => String(v).split('|');
export function makeActs(ctx) {
  const E = ctx.engine, UI = ctx.UI, show = (t, s) => ctx.show(t, s), sh = () => ctx.sheet();
  // tapping or pressing Enter on an item's words puts the cursor in it (the grip only opens its tools: no phone keyboard)
  const typeIn = () => { const i = ctx.sheetEl() && ctx.sheetEl().querySelector('[data-key="edit"]'); if (i) { i.focus(); if (i.setSelectionRange) i.setSelectionRange(i.value.length, i.value.length); } };
  const L = (id) => ctx.V().by.get(id);
  const A = {
    'nt.close': () => ctx.closeSheet(), 'nt.menu.close': () => ctx.closeMenu(),
    'nt.app': () => ctx.onOpen('notes'),
    'nt.open': (v) => { UI.cur = UI.peek = v; return show('note', { id: v }); },
    'nt.chip': async (v) => { UI.cur = v; await ctx.refresh(); },
    'nt.pick': (v) => { UI.cur = UI.peek = v; return show('note', { id: v }); },
    'nt.add': async (v) => { UI.cur = v; await show('note', { id: v }); const i = ctx.sheetEl() && ctx.sheetEl().querySelector('[data-key="add"],[data-ed]'); if (i) i.focus(); },
    'nt.item': async (v) => { const [l, i] = P(v); UI.cur = l; await show('note', { id: l, edit: i }); typeIn(); },
    'nt.tick': (v, t, e) => { const [l, i] = P(v), x = L(l); const open = sh(); if (x && x.theirs) return ctx.run(E.theirTick(x.theirs, l, i)); if (open && open.type === 'note' && open.id === l && !x.locked) return ctx.tick(l, i, !!e && e.detail === 0); return ctx.run(E.tick(l, i)); },
    'nt.showhid': () => show('note', { ...sh(), showHidden: !sh().showHidden }),
    'nt.untick': (v) => ctx.run(E.untickAll(v)), 'nt.clear': (v) => ctx.run(E.clearTicked(v)), 'nt.archive': async (v) => { const r = await ctx.run(E.archive(v, true)); if (r) { if (sh()) ctx.closeSheet(); } },
    'nt.unarchive': (v) => ctx.run(E.archive(v, false)),
    // Make a task asks first: what, when, how important, whose, notes
    'nt.task': (v) => toTask(v, null), 'nt.itask': (v) => { const [l, i] = P(v); return toTask(l, i); },
    'nt.tk': (v) => { const [k, x] = P(v); return show('task', { ...sh(), [k]: k === 'pri' ? +x : x }); }, 'nt.tkdate.chg': (v, t) => show('task', { ...sh(), due: t.value || '' }),
    'nt.tktext.in': (v, t) => { sh()[v] = t.value; },
    'nt.taskgo': async (v, t) => { const S = sh(), who = S.who || 'me', other = who !== 'me' && who !== 'both', o = { title: t.querySelector('[name="title"]').value, notes: t.querySelector('[name="notes"]').value, due: S.due || null, priority: S.pri || 0, who: other ? who : null, household: who !== 'me' };
      const r = await ctx.run(S.item ? E.makeTaskFrom(S.id, S.item, o) : E.makeTask(S.id, o), { noSheet: true, silent: true }); if (!r) return; if (S.fromSheet) await show('note', { id: S.id }); else ctx.closeSheet(); ctx.say(r.msg, r.undo); },   // the toast after the sheet has moved, so it covers nothing
    'nt.sendcopy': async (v) => { const r = await ctx.run(E.sendCopy(v), { noSheet: true }); if (r) await show('note', { id: v }); },
    // jot a new note in the colour picked (the colour stays for the next one)
    'nt.jcol': (v) => { UI.jotCol = v; for (const b of ctx.sheetEl().querySelectorAll('[data-act^="nt.jcol|"]')) b.setAttribute('aria-checked', String(b.dataset.act === 'nt.jcol|' + v)); },
    'nt.quick': async (v, t) => { const q = t.querySelector('[name="q"]'), text = q.value.trim(); if (!text) return; q.value = ''; const j = jotChecklist(text), share = (sh() || {}).share || 'me';
      const r = await ctx.run(E.newList(j ? { title: j.title, items: j.items, color: UI.jotCol, space: share } : { title: text.slice(0, 60), type: 'note', html: '<div>' + esc(text) + '</div>', color: UI.jotCol, space: share }), { noSheet: true, silent: true });
      if (!r) { q.value = text; return; } UI.cur = r.ids.find((x) => E.headOf(x)); ctx.closeSheet(); await ctx.refresh(); ctx.say(r.msg, r.undo); },
    'nt.arrange': () => { ctx.closeMenu(); ctx.closeSheet(); const b = document.querySelector('[data-act="lay.edit"]'); if (b) b.click(); else toast({ message: 'Use Edit on Today to move and resize widgets.' }); },
    // Switch person (the household turns it on in Settings)
    'nt.switchperson': async (v, t) => { await E.setSwitchPerson(t.checked); if (!t.checked) UI.who = null; await ctx.refresh({ sheet: false }); },
    'nt.person': async (v) => { ctx.closeMenu(); UI.who = v === ctx.V().me ? null : v; UI.cur = null; await ctx.refresh({ sheet: false }); if (sh() && sh().type === 'all') await show('all', { ...sh() }); },
    'nt.set': async (v) => { const [k, x] = P(v); await E.setSettings({ [k]: x }); await ctx.refresh({ sheet: false }); await show('settings', {}); },
    'nt.pinfirst': async (v, t) => { await E.setSettings({ pinFirst: t.checked }); await ctx.refresh({ sheet: false }); },
    'nt.new': (v) => show('new', { tpl: v === 'tpl', kind: 'check', share: E.settings().defaultSpace || 'me' }).then(() => { if (v === 'tpl') { const el = ctx.sheetEl().querySelector('[data-tpl]'); if (el) el.scrollIntoView({ block: 'start' }); } }),
    'nt.search': () => show('all', { tab: 'lists', q: '' }).then(() => { const i = ctx.sheetEl().querySelector('[data-key="q"]'); if (i) i.focus(); }),
    'nt.all': () => show('all', { tab: 'lists', q: '' }),
    'nt.tab': (v) => show('all', { tab: v, q: (sh() || {}).q || '' }),
    'nt.q.in': (v, t) => { const S = sh(); S.q = t.value; const r = ctx.sheetEl().querySelector('[data-res]'); if (r) { r.innerHTML = ctx.rows(S); } },
    'nt.nkind': (v) => show('new', { ...sh(), kind: v }), 'nt.nshare': (v) => show('new', { ...sh(), share: v }),
    'nt.create': async (v, t) => { const S = sh(), name = (t.querySelector('[name="q"]').value || '').trim(); const r = await ctx.run(E.newList({ title: name, type: S.kind === 'note' ? 'note' : 'list', space: S.share || 'me' }), { noSheet: true }); if (r) { const id = r.ids.find((x) => E.headOf(x)); UI.cur = id; await show('note', { id }); } },
    'nt.tpl': async (v) => { const [k, a] = P(v); const r = await ctx.run(k === 's' ? E.fromStarter(+a) : E.useTemplate(a), { noSheet: true }); if (r) { const id = r.ids.find((x) => E.headOf(x)); UI.cur = id; await show('note', { id }); } },
    'nt.tpldel': async (v) => { await ctx.run(E.deleteTemplate(v), { noSheet: true }); await show('new', { ...sh() }); },
    'nt.tpl.save': (v) => ctx.run(E.saveTemplate(v)),
    'nt.jot': async (v, t) => { const q = t.querySelector('[name="q"]'), text = q.value; if (!text.trim()) return; q.value = ''; const r = await ctx.run(E.jot(v, text)); if (r) { const id = r.ids.find((x) => E.headOf(x) && E.headOf(x).title && E.search); if (/^New checklist/.test(r.msg) && id) UI.cur = id; await ctx.refresh(); } else q.value = text; },
    'nt.additem': async (v, t) => { const q = t.querySelector('[name="q"]'), text = q.value; if (!text.trim()) return; const r = await ctx.run(E.addItems(v, text), { quiet: false }); if (r) { q.value = ''; await show('note', { ...sh(), whoSug: ctx.whoAfterAdd(v, text) }); } const el = ctx.sheetEl() && ctx.sheetEl().querySelector('[data-key="add"]'); if (el) el.focus(); },
    // an item's text is saved on Enter, on Done and on leaving the field (not on every letter)
    'nt.item.chg': (v, t) => { const [l, i] = P(v); return ctx.saveItem(l, i, t.value); }, 'nt.typing.in': () => {},
    'nt.draft.chg': async (v, t) => { const [l, after] = P(v), x = t.value.trim(); if (!x) return; t.value = ''; await ctx.run(E.addItems(l, x, { after }), { noSheet: true }); },
    // note sheet
    'nt.kind': (v) => { const [, k] = P(v); return ctx.run(E.setKind(sh().id, k === 'note' ? 'note' : 'list')); },
    'nt.edit': async (v, t) => { const [l, i] = P(v), text = !!t && t.matches('.nt-txt'); await show('note', { id: l, edit: i }); if (text) typeIn(); }, 'nt.idone': async () => { await ctx.saving; await show('note', { ...sh(), edit: null }); },
    'nt.who': (v) => { const [l, i] = P(v); return ctx.run(E.assign(l, i), { noSheet: false }); },
    'nt.whoset': (v) => { const [l, i, w] = P(v); return ctx.run(E.assign(l, i, w || null)); },
    'nt.indent': (v) => { const [l, i] = P(v); return ctx.run(E.indent(l, i)); }, 'nt.outdent': (v) => { const [l, i] = P(v); return ctx.run(E.outdent(l, i)); },
    'nt.move': (v) => { const [l, i, d] = P(v); return ctx.run(E.moveItem(l, i, +d)); },
    'nt.idel': (v) => { const [l, i] = P(v); return ctx.run(E.deleteItem(l, i)); },
    'nt.section': (v) => { const [l, i] = P(v); return show('section', { id: l, item: i, back: sh() }); },
    'nt.setsec': async (v) => { const [l, i, s] = P(v); await ctx.run(E.setSection(l, i, s)); await show('note', { id: l, edit: i }); },
    'nt.sort': (v) => ctx.run(E.sortNow(v)), 'nt.hide': (v) => { const [l, h] = P(v); return ctx.run(E.setHide(l, h)); },
    'nt.shop': (v) => ctx.run(E.setShopping(v, !(L(v) || {}).shopping)),
    'nt.col': (v) => { const [l, c] = P(v); return ctx.run(E.setColor(l, c || '')); },
    'nt.title.in': async (v, t) => { await E.rename(v, t.value); ctx.softRefresh(); },
    'nt.due': (v) => { const [l, d] = P(v); return ctx.run(E.setDue(l, d || null)); }, 'nt.pickdate': (v, t) => { const i = t.parentNode.querySelector('.nt-date'); if (i.showPicker) { try { i.showPicker(); return; } catch { /* use focus */ } } i.focus(); i.click(); },
    'nt.duedate.chg': (v, t) => ctx.run(E.setDue(v, t.value || null)), 'nt.rem': (v) => { const [l, r] = P(v); return ctx.run(E.setRemind(l, r)); },
    'nt.pin': (v, t) => ctx.run(E.setPin(v, t.checked)),
    'nt.del': async (v) => { const r = await ctx.run(E.remove(v)); if (r && sh() && sh().type === 'note') ctx.closeSheet(); },
    'nt.restore': (v) => ctx.run(E.restore(v)), 'nt.forever': async (v) => { const S = sh(); if (S.confirm !== v) return show('all', { ...S, confirm: v }); await show('all', { ...S, confirm: null }); await ctx.forever([v]); },
    'nt.unconfirm': () => show('all', { ...sh(), confirm: null }),
    'nt.tag': async (v, t) => { const q = t.querySelector('[name="q"]'), x = q.value; q.value = ''; if (x.trim()) await ctx.run(E.addTag(v, x)); },
    'nt.untag': (v) => { const [l, g] = P(v); return ctx.run(E.removeTag(l, g)); }, 'nt.tagsug': (v) => { const [l, g] = P(v); return ctx.run(E.addTag(l, g)); },
    'nt.suggest': async (v) => { const sug = E.suggestTags(v); await show('note', { id: v, sug }); if (!sug.length) toast({ message: 'No tag ideas for this one.' }); },
    'nt.bytag': (v) => show('all', { ...(sh() || {}), type: 'all', tab: 'lists', q: '#' + v, tag: v }),
    'nt.sheet': (v) => { const [k, id] = P(v); return show(k, { id }); },
    'nt.gotask': () => ctx.onOpen('todo'),
    // sharing
    'nt.shareto': async (v) => { const S = sh(); await ctx.run(E.share(S.id, v)); await show('share', { id: S.id }); },
    'nt.font.chg': (v, t) => { const el = ctx.sheetEl().querySelector('.nt-ed'); if (!el || !t.value) return; el.focus(); document.execCommand('fontName', false, t.value); el.dispatchEvent(new Event('input', { bubbles: true })); t.value = ''; },
    'nt.textstyle.chg': async (v, t) => { const el = ctx.sheetEl().querySelector('.nt-ed'); if (!el || !t.value) return; const { setBlock } = await import('./md-keys.js'); setBlock(el, t.value); t.value = ''; },
    'nt.remat.chg': (v, t) => ctx.run(E.setRemindAt(v, t.value === '09:00' ? null : t.value)),
    'nt.table.chg': async (v, t) => { const el = ctx.sheetEl().querySelector('.nt-ed'); if (!el || !t.value) return; const { tableAction } = await import('./md-keys.js'); if (!tableAction(el, t.value)) toast({ message: t.value === 'insert' ? 'The cursor is already in a table.' : 'Put the cursor in a table first.' }); t.value = ''; },
    'nt.liststyle.chg': (v, t) => { const el = ctx.sheetEl().querySelector('.nt-ed'), sel = getSelection(); if (!el || !t.value) return; let n = sel && sel.anchorNode; n = n && (n.nodeType === 3 ? n.parentNode : n); const list = n && n.closest && n.closest('ul,ol'); if (list && el.contains(list)) { list.style.listStyleType = t.value; el.dispatchEvent(new Event('input', { bubbles: true })); } else toast({ message: 'Put the cursor in a list first.' }); t.value = ''; },
    'nt.shareset': (v) => { const [l, to] = P(v); return ctx.run(E.share(l, to)); },
    'nt.circle': async (v, t) => { const q = t.querySelector('[name="q"]'), r = await E.circleCreate(q.value); await show('share', { id: sh().id, msg: r.ok ? 'Group made.' : r.message }); if (r.ok && r.cid) ctx.say('Group made', async () => { await E.circleClose(r.cid); }); },
    'nt.join': async (v, t) => { const code = t.querySelector('[name="q"]').value.trim(); if (!code) return; const r = await E.circlePreview(code); await show('share', { id: sh().id, joinCode: code, preview: r.ok ? `${r.name}, from ${r.inviter || 'someone'}. ${r.role === 'viewer' ? 'You will be able to look.' : 'You will be able to look and change.'} They will see your name.` : '', msg: r.ok ? '' : r.message }); },
    'nt.joinno': () => show('share', { id: sh().id }),
    'nt.joingo': async () => { const r = await E.circleJoin(sh().joinCode); await show('share', { id: sh().id, msg: r.ok ? 'You joined the group.' : r.message }); if (r.ok && r.cid) ctx.say('Joined', async () => { await E.circleLeave(r.cid); }); },
    'nt.invite': async (v) => { const r = await E.circleInvite(v, 'editor'); await show('share', { id: sh().id, code: r.ok ? r.code : '', msg: r.ok ? '' : r.message }); },
    'nt.leave': async (v) => { const S = sh(); if (S.sureLeave !== v) return show('share', { ...S, sureLeave: v }); const r = await E.circleLeave(v); await show('share', { id: S.id, msg: r.ok ? 'You left the group.' : r.message }); },
    // lock
    'nt.unlock': (v) => show('lock', { id: v }),
    'nt.lockset': async (v, t) => { const p = t.p.value; if (p !== t.p2.value) return show('lock', { id: sh().id, msg: 'The two passcodes are different.' }); const r = await E.lockSetup(p); await show('lock', { id: sh().id, msg: r.ok ? '' : r.message, recovery: r.ok ? r.recoveryKey : null }); },
    'nt.lockconfirm': async (v, t) => { const r = await E.confirmRecovery(t.k.value); await show('lock', { id: sh().id, msg: r.ok ? '' : r.message }); },
    'nt.unlockgo': async (v, t) => { const r = await E.unlock(t.p.value); if (r.ok) { await ctx.refresh(); await show(sh().id ? 'note' : 'lock', { id: sh().id }); } else await show('lock', { id: sh().id, msg: r.message }); },
    'nt.unlockkey': async (v, t) => { const r = await E.unlockRecovery(t.k.value); if (r.ok) { await ctx.refresh(); await show('lock', { id: sh().id }); } else await show('lock', { id: sh().id, msg: r.message }); },
    'nt.locknote': async (v) => { await ctx.run(E.lockNote(v), { noSheet: true }); ctx.closeSheet(); }, 'nt.unlocknote': async (v) => { await ctx.run(E.unlockNote(v), { noSheet: true }); ctx.closeSheet(); },
    'nt.lockall': async () => { E.lockNow(); await ctx.refresh(); toast({ message: 'Locked notes are closed.' }); },
    'nt.relock': async (v) => { await E.setSettings({ relockMin: +v }); await show('lock', { id: sh().id }); },
    'nt.pwchange': async (v, t) => { const r = await E.changePasscode(t.a.value, t.b.value); await show('lock', { id: sh().id, msg: r.ok ? 'Passcode changed.' : r.message }); },
    'nt.newkey': async () => { const r = await E.newRecoveryKey(); await show('lock', { id: sh().id, recovery: r.ok ? r.recoveryKey : null, msg: r.ok ? '' : r.message }); },
    // history, reset, files
    'nt.undoact': async (v) => { await ctx.run(E.undoActivity(v), { noSheet: true }); await show('history', { id: sh().id }); },
    'nt.rfreq': async (v) => { const [l, f] = P(v); const S = sh(); if (f === 'off') { await ctx.run(E.setReset(l, null)); return show('reset', { id: l, rule: {} }); } const was = S.rule || E.headOf(l).reset || {}, rule = { freq: f, weekday: was.weekday != null ? was.weekday : 1, monthDay: was.monthDay || 1, time: was.time || '09:00' }; await ctx.run(E.setReset(l, rule), { noSheet: true }); return show('reset', { id: l, rule }); },
    'nt.rday': async (v) => { const [l, d] = P(v); const rule = { ...(sh().rule || E.headOf(l).reset || { freq: 'weekly' }), weekday: +d, since: undefined }; await ctx.run(E.setReset(l, rule), { noSheet: true }); return show('reset', { id: l, rule }); },
    'nt.rtime.chg': async (v, t) => { const rule = { ...(sh().rule || E.headOf(v).reset || { freq: 'weekly' }), time: t.value || '09:00', since: undefined }; await ctx.run(E.setReset(v, rule), { noSheet: true }); return show('reset', { id: v, rule }); },
    'nt.block': (v) => ctx.run(E.makeBlock(v)),
    'nt.rmatt': async (v) => { const [l, a] = P(v); await ctx.run(E.removeAttachment(l, a), { noSheet: true }); await show('attach', { id: l }); },
    'nt.openatt': async (v) => { const [l, a] = P(v), r = await E.openAttachment(l, a); if (r.ok && r.url) window.open(r.url, '_blank', 'noopener'); else await show('attach', { id: l, msg: r.message || 'Could not open it.' }); },
    'nt.file.chg': async (v, t) => { const f = t.files[0]; if (!f) return; const r = await E.attach(v, { name: f.name, type: f.type, size: f.size, bytes: new Uint8Array(await f.arrayBuffer()) }); await show('attach', { id: v, msg: r.ok ? 'Added ' + f.name : r.message + (r.fallback ? ' ' + r.fallback : '') }); if (r.ok && /^image\//.test(f.type)) readText(v, r.attachment.id, [f]); },
    'nt.photo.chg': async (v, t) => { const f = t.files[0]; if (!f) return; const r = await E.readPhoto(await forAi(f).catch(() => f), L(v) && L(v).kind === 'note' ? 'note' : 'list'); await show('attach', { id: v, msg: r.ok ? '' : r.message + ' ' + (r.fallback || ''), proposal: r.ok ? r : null }); },
    'nt.pkeep': (v, t) => { const p = sh().proposal; if (p && p.items[+v]) p.items[+v].keep = t.checked; }, 'nt.pcancel': () => show('attach', { id: sh().id }),
    'nt.paccept': async () => { const S = sh(), r = await ctx.run(E.acceptProposal(S.proposal, { into: S.id }), { noSheet: true }); await show('attach', { id: S.id, msg: r ? '' : 'Nothing was added.' }); },
    'nt.scan.chg': async (v, t) => { const files = [...t.files]; if (!files.length) return; const pages = await Promise.all(files.map(async (f) => ctx.imageInfo ? ctx.imageInfo(f) : { bytes: new Uint8Array(await f.arrayBuffer()), width: 600, height: 800 })), r = E.scanToPdf(pages); if (!r.ok) return show('attach', { id: v, msg: r.message }); const a = await E.attach(v, { name: 'Scan.pdf', type: r.type, size: r.bytes.length, bytes: r.bytes }); await show('attach', { id: v, msg: a.ok ? 'Scan added.' : a.message }); if (a.ok) readText(v, a.attachment.id, files); },
    // settings, import, export
    'nt.settings': () => { ctx.closeMenu?.(); ctx.closeSheet?.(); return import('../settings/go.js').then((g) => g.openSettings('notes')); }, 'nt.mine': () => show('settings', {}), 'nt.auto': async (v) => { const [id, m] = P(v); await E.setAutoMode(id, m); await show('settings', {}); },
    'nt.defhide': async (v) => { await E.setSettings({ hide: v }); await show('settings', {}); }, 'nt.pushtext': async (v) => { await E.setSettings({ pushText: v }); await show('settings', {}); },
    'nt.svc': async (v, t) => { await E.setService(v, t.checked); await show('settings', {}); }, 'nt.learn': async (v, t) => { await E.setSettings({ learn: t.checked }); }, 'nt.hist': async (v, t) => { await E.setSettings({ history: t.checked }); },
    'nt.export': (v) => { const r = E.exportOne(v, 'md'); if (r && r.ok) ctx.saveFile(r.name, r.text, r.type); else toast({ message: (r && r.message) || 'Could not export.', kind: 'error' }); },
    'nt.exportall': (v) => { const r = E.exportAll(v); for (const f of r.files) ctx.saveFile(f.name, f.text, f.type); toast({ message: 'Exported ' + (r.counts ? r.counts.notes + ' notes and ' + r.counts.lists + ' lists' : r.files.length + ' files') + (r.leftOut ? '. ' + r.leftOut + ' locked left out.' : '') }); },
    'nt.importfiles.chg': async (v, t) => { const files = await Promise.all([...t.files].map(async (f) => ({ name: f.name, text: await f.text() }))); const r = E.importRead(files); ctx.pending = r.read; await show('io', { preview: r.preview }); },
    'nt.importgo': async () => { const r = await E.importApply(ctx.pending); ctx.pending = null; await ctx.refresh(); if (r.undo) ctx.say('Imported', r.undo); await show('io', { result: 'Added ' + r.made.notes + ' notes, ' + r.made.lists + ' lists, ' + r.made.items + ' items. ' + (r.check.ok ? 'Every one is there.' : 'Not everything arrived: ' + r.check.bad.join(', ') + '.') }); },
    // several lines pasted into the add or jot field
    'nt.paste': async (v, t, e, text) => { void v; void e; const f = t.closest('[data-form^="nt."]'), [kind, id] = P(f.dataset.form), was = t.value; t.value = ''; const r = await ctx.run(kind === 'nt.jot' ? E.jot(id, text) : E.addItems(id, text), { noSheet: false }); if (!r) { t.value = was; return; } if (sh() && sh().type === 'note') await show('note', { ...sh() }); },
    'nt.proposal.accept': (v) => ctx.run(E.accept(v)), 'nt.proposal.dismiss': (v) => E.dismiss(v),
  };
  // the words in a photo or scanned page, read by the AI helper when it is on, so search finds them
  async function readText(id, aid, files) { if (!E.services().ai.on) return; const out = []; for (const f of files.slice(0, 10)) { const r = await E.readPhoto(await forAi(f).catch(() => f), 'note'); if (r.ok) out.push([r.title, r.text, ...r.items.map((x) => x.t)].filter(Boolean).join(' ')); } if (out.length) await ctx.run(E.setAttachmentText(id, aid, out.join(' ')), { noSheet: true, silent: true }); if (sh() && sh().type === 'attach' && sh().id === id) await show('attach', { ...sh() }); }
  function toTask(id, item) { const d = E.taskDraft(id, item); if (!d) { toast({ message: 'Unlock it first.' }); return null; } const S = sh(); return show('task', { id, item, fromSheet: !!(S && (S.type === 'note' || S.fromSheet)), ...d, due: '', pri: 0, who: 'me' }); }
  // save one item's text (nothing is written when it did not change or was emptied)
  ctx.saveItem = (l, i, value) => { const L = ctx.V().by.get(l), it = L && L.items.find((x) => x.id === i), x = String(value).trim(); if (!it || !x || x === it.t) return Promise.resolve(); return (ctx.saving = ctx.run(E.editItem(l, i, x), { noSheet: true, quiet: true })); };
  return A;
}
