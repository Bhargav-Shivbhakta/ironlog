// The actions of the sheets: the task sheet (ts.*), the date sheet (dt.*), paste or say a list, lists and filters, deleted tasks, import and export,
// sharing, insights and settings. A task that is being made (id "new") is edited in a draft; one that exists is saved field by field.
import { dateOf, offOf } from './model.js';
import * as A_ from '../../engines/todo/actions.js';
import { stepDepth } from '../../engines/todo/actions.js';
import { ruleFor, ruleFromDraft, draftFromRule, describe as repWords } from '../../engines/todo/repeat.js';
import { preview as capPreview, previewFromAi, pastedEmail, fromEmail, previewShared } from '../../engines/todo/capture.js';
import { parseChips } from './views.js';
import { insightCards } from './insights.js';
import { makePlace } from '../../engines/todo/places.js';
import { here } from './place.js';

export function makeActs2(ctx) {
  const { engine, UI, say, run, refresh, services } = ctx, V = () => ctx.V(), sh = () => ctx.sheet(), isNew = () => sh() && sh().id === 'new', draft = () => sh().draft;
  const toastErr = (m) => say(m, null, { kind: 'error' }), dayOf = (o) => (o == null ? null : dateOf(V().today, o));
  ctx.chips = (p) => parseChips(V(), p);
  // a pasted email is one task (subject, sender, body, first link); anything else is a list
  ctx.previewOf = (text) => { const c = engine.ctx(), mail = pastedEmail(text); if (!mail) return capPreview(text, { ...c }); const task = fromEmail(mail, c); return [{ i: 0, raw: mail.subject, chips: engine.parse(mail.subject).chips, task }]; };
  ctx.previewShare = (share) => previewShared(share, engine.ctx());          // shared from another app: engines/todo/capture.js
  ctx.loadInsights = async (s) => { const r = await insightCards({ store: engine.store || null, tasks: engine.tasks(), today: V().today, me: V().me }); s.cards = r.cards; s.needs = r.needs; s.open = s.open || new Set(); };
  // set a field: on the draft, or on the saved task (typed text saves on blur and does not redraw the sheet)
  const put = async (patchRow, patchTask, o = {}) => { if (isNew()) { Object.assign(draft(), patchRow); if (!o.typed) ctx.redraw(); return; } return run(engine.update(sh().id, patchTask), { silent: true, quiet: true, noSheet: !!o.typed }); };
  const setPlace = async (place) => { await put({ place }, { place }); if (!isNew()) { await refresh(); ctx.placesSoon(); } };
  const toggle = (arr, x) => (arr.includes(x) ? arr.filter((y) => y !== x) : [...arr, x]);
  const row = () => (isNew() ? draft() : V().byId(sh().id));
  // Indent / Outdent a step: on the saved task through the engine (Undo), on a new task's draft with the same rules
  const moveStep = async (id, how) => { if (!isNew()) { const r = await run(engine[how](sh().id, id), { silent: true }); if (!r) toastErr(how === 'indentStep' ? 'That step cannot go in further.' : 'That step is already at the top level.'); return r; }
    const d = draft(), n = A_[how](d.subs.map((x) => ({ id: x.id, title: x.n, done: x.d, ...(x.parent ? { parent: x.parent } : {}) })), id); if (!n) return;
    d.subs = n.map((x) => ({ id: x.id, n: x.title, d: x.done, parent: x.parent || null, lv: stepDepth(n, x) })); ctx.redraw(); };
  const setRep = (ch) => { const t = row(), d = { ...(t.repRule ? draftFromRule(t.repRule) : { unit: 'week', every: 1, on: '', fromDone: false }), ...ch }; if (d.unit !== 'month') d.on = ''; const rule = ruleFromDraft(d); sh().repMore = true; return put({ rep: rule ? repWords(rule) : '', repRule: rule }, { repeat: rule }); };
  const A = {
    'td.ts.n.in': (_, i) => { if (isNew()) draft().n = i.value; }, 'td.ts.n.chg': (_, i) => { const v = i.value.trim(); if (!v) return ctx.redraw(); return put({ n: v }, { title: v }, { typed: true }); },
    'td.ts.time.in': (_, i) => { if (isNew()) draft().time = i.value; },
    'td.ts.time.chg': (_, i) => { const m = /^(\d{1,2})(?::?(\d{2}))?$/.exec(i.value.trim()); if (i.value.trim() && !m) { toastErr('Type a time like 18:00'); return ctx.redraw(); } const v = m ? String(+m[1]).padStart(2, '0') + ':' + (m[2] || '00') : ''; if (m && (+m[1] > 23 || +(m[2] || 0) > 59)) { toastErr('Type a time like 18:00'); return ctx.redraw(); } return put({ time: v }, { dueTime: v || null }, { typed: true }); },
    'td.ts.link.in': (_, i) => { if (isNew()) draft().link = i.value; }, 'td.ts.link.chg': (_, i) => put({ link: i.value.trim() }, { link: i.value.trim() }, { typed: true }),
    'td.ts.notes.in': (_, i) => { if (isNew()) draft().notes = i.value; }, 'td.ts.notes.chg': (_, i) => put({ notes: i.value }, { notes: i.value }, { typed: true }),
    // Cancel on the laptop panel puts the fields back as they were when it opened (steps, files and sharing are saved as they are made)
    'td.ts.cancel': async () => { const s = sh(), t = V().byId(s.id), back = {}; if (t && s.snap) for (const [k, was] of Object.entries(s.snap)) if (JSON.stringify(t.raw[k] === undefined ? null : t.raw[k]) !== was) back[k] = JSON.parse(was); const id = s.id; ctx.closeSheet(); if (Object.keys(back).length) return run(engine.update(id, back)); },
    'td.ts.tagadd': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim().replace(/^[@#]/, '').replace(/\s+/g, '-'); if (!v) return; i.value = ''; const tags = row().tags; if (!tags.includes(v)) await put({ tags: [...tags, v] }, { tags: [...tags, v] }); },
    'td.ts.due': (v) => { const o = v === 'null' ? null : +v; return put({ due: o }, { due: dayOf(o) }); },
    'td.ts.date': () => { const s = sh(); return ctx.show('date', { ids: [s.id], cur: row() ? row().due : 0, time: row() ? row().time : '', back: s }); },
    'td.ts.done': async () => { const t = row(); if (!t || isNew()) return; const b = V().blockedBy(t); if (b && !t.done) return toastErr(`Waiting on “${b.n}”. Finish it first, or unlink it below.`); if (!t.done) ctx.closeSheet(); return run(engine.tick(t.id)); },
    'td.ts.focus': async () => { const r = await engine.focusStart(sh().id); await refresh(); if (r) say(r.msg, null); },
    'td.ts.sub': (id) => run(engine.tickStep(sh().id, id), { silent: true }),
    'td.ts.subdel': (id) => run(engine.delStep(sh().id, id), { silent: true }),
    'td.ts.subin': (id) => moveStep(id, 'indentStep'), 'td.ts.subout': (id) => moveStep(id, 'outdentStep'),
    'td.ts.subadd': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; i.value = ''; if (isNew()) { draft().subs.push({ id: 's' + draft().subs.length + Date.now().toString(36), n: v, d: false, lv: 0, parent: null }); return ctx.redraw(); } await run(engine.addStep(sh().id, v), { silent: true }); ctx.sheetEl().querySelector('[data-form="td.ts.subadd"] input').focus(); },
    'td.ts.unlink': (id) => run(engine.unlink(sh().id, id), { silent: true }), 'td.ts.unlinkb': (id) => run(engine.unlink(id, sh().id), { silent: true }),
    'td.ts.dep.chg': async (_, s) => { if (!s.value) return; const r = await run(engine.link(sh().id, s.value), { silent: true }); if (!r) ctx.redraw(); },
    'td.ts.block': (label) => (isNew() ? put({ blocks: toggle(draft().blocks, label) }, {}) : run(engine.block(sh().id, { label, weekday: new Date(V().today + 'T00:00:00Z').getUTCDay() }), { silent: true })),
    'td.ts.pri': (v) => put({ pri: +v }, { priority: +v }), 'td.ts.est': (v) => put({ est: +v }, { est: +v || null }),
    'td.ts.rep': (v) => { const s = sh(); if (v === 'other') { s.repMore = true; return row().repRule ? ctx.redraw() : setRep({ unit: 'month', every: 1 }); } s.repMore = false; const rule = ruleFor(v); return put({ rep: rule ? repWords(rule) : '', repRule: rule }, { repeat: rule }); },
    // the "More" panel: each change rebuilds the rule from the panel's fields
    'td.ts.repu': (v) => setRep({ unit: v, on: '' }),
    'td.ts.repn.in': () => {}, 'td.ts.repn.chg': (_, i) => { const n = Math.floor(Number(i.value)); if (!(n >= 1 && n <= 99)) { toastErr('Type a number from 1 to 99'); return ctx.redraw(); } return setRep({ every: n }); },
    'td.ts.repon': (v) => setRep({ on: v }),
    'td.ts.repdone.chg': (_, i) => setRep({ fromDone: !!i.checked }),
    'td.ts.sugrep': async () => { const s = sh(); const r = await run(engine.makeRepeat(s.id, s.sugRepeat.rule)); s.sugRepeat = null; ctx.redraw(); return r; },
    'td.ts.list': (id) => put({ listId: id || null, list: id ? engine.listName(id) : '' }, { listId: id || null }),
    'td.ts.tag': (g) => put({ tags: toggle(row().tags, g) }, { tags: toggle(row().tags, g) }),
    'td.ts.nag': (v) => put({ nag: +v || null }, { nag: +v || null }),
    'td.ts.remind': (v) => put({ remind: v === '' ? null : +v }, { remindMinutes: v === '' ? null : +v }),
    'td.ts.cal': async () => { const { addToCalendar } = await import('../../engines/todo/calendar-link.js'); const r = await addToCalendar({ engine, store: ctx.deps.store, id: sh().id }); if (r.error) return toastErr(r.error); say(r.msg, r.undo); },
    'td.ts.place': (v) => { const p = v === 'none' ? null : (engine.settings().places || [])[+v]; return setPlace(p ? makePlace(p.name, p.lat, p.lon, (row().place || {}).when) : null); },
    'td.ts.placewhen': (v) => { const p = row().place; return p && setPlace({ ...p, when: v }); },
    'td.ts.placeadd': async (_, f) => {                                 // "where I am now", saved under a name for next time
      const name = f.querySelector('input').value.trim(); if (!name) return toastErr('Give the place a name first.');
      let at; try { at = await (ctx.deps.here || here)(); } catch (e) { return toastErr(e.message); }
      const p = makePlace(name, at.lat, at.lon); await engine.setSettings({ places: [...(engine.settings().places || []).filter((x) => x.name !== p.name), { name: p.name, lat: p.lat, lon: p.lon }].slice(-12) });
      await setPlace(p); },
    'td.ts.comment': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; i.value = ''; await run(engine.comment(sh().id, v), { silent: true }); },
    'td.ts.file.chg': async (_, i) => { const f = i.files && i.files[0]; if (!f) return; const r = await engine.attach(sh().id, f, services.clients.storage); await refresh(); if (!r) toastErr(engine.lastWhy() || 'That file could not be added.'); else say(r.msg, r.undo); },
    'td.ts.detach': (p) => run(engine.detach(sh().id, p), { silent: true }),
    'td.ts.breakdown': async () => { const t = row(), r = await services.clients.ai.breakDown(t.n); if (!r.ok) return toastErr(r.message + (r.fallback ? ' ' + r.fallback : '')); const s = sh(); s.aiSteps = r.steps;
      return ctx.show('capture', { text: r.steps.join('\n'), preview: ctx.previewOf(r.steps.join('\n')), stepsFor: s.id, msg: 'These are suggestions. Check them, then add them as steps.' }); },
    'td.ts.add': async () => { const d = draft(); if (!d.n.trim()) return toastErr('Give the task a name first.'); const f = { title: d.n.trim(), due: dayOf(d.due), dueTime: d.time || null, priority: d.pri, repeat: d.repRule, listId: d.listId, tags: d.tags, est: d.est || null, link: d.link, ...(d.place ? { place: d.place } : {}), notes: d.notes, subtasks: d.subs.map((s) => ({ id: s.id, title: s.n, done: false, ...(s.parent ? { parent: s.parent } : {}) })), blockRefs: d.blocks.map((label) => ({ label })) };
      ctx.closeSheet(); return run(engine.addFull(f)); },
    // the date sheet
    'td.dt.time': (v) => { sh().time = v; ctx.redraw(); },
    'td.dt.pick': async (o) => { const s = sh(), due = dayOf(o === 'null' ? null : +o), back = s.back; ctx.closeSheet();
      if (back && back.id === 'new') { Object.assign(back.draft, { due: o === 'null' ? null : +o, time: s.time || back.draft.time }); return ctx.show('task', back); }
      if (s.ids.length > 1 || s.bulk) { UI.tsel = null; return run(engine.bulk('move', s.ids, due)); } const r = await run(engine.move(s.ids[0], due, s.time === undefined ? undefined : s.time || null)); if (back && r) return ctx.show('task', { id: back.id }); return r; },
    // paste or say a list
    'td.cap.text.in': (_, i) => { sh().text = i.value; }, 'td.cap.text.chg': (_, i) => { sh().text = i.value; },
    'td.cap.go': () => { const s = sh(), same = s.share && s.text === [s.share.title, s.share.text, s.share.url].filter(Boolean).join('\n'); s.preview = same ? ctx.previewShare(s.share) : ctx.previewOf(s.text || ''); /* a share not changed keeps its link */ s.msg = s.preview.length ? '' : 'Nothing to add yet. Type or paste a few tasks.'; ctx.redraw(); },
    'td.cap.say': async () => { const r = await services.clients.voice.listen({ lang: navigator.language }); if (!r.ok) return toastErr(r.message + (r.fallback ? ' ' + r.fallback : '')); const s = sh(); s.text = (s.text ? s.text + '\n' : '') + r.text; s.preview = ctx.previewOf(s.text); ctx.redraw(); },
    'td.cap.ai': async () => { const s = sh(), r = await services.clients.ai.splitDump(s.text, { today: V().today }); if (!r.ok) { s.msg = r.message + (r.fallback ? ' ' + r.fallback : ''); return ctx.redraw(); } s.preview = previewFromAi(r.tasks, engine.ctx()); s.msg = 'Suggested by the server. Check them first.'; ctx.redraw(); },
    'td.cap.rm': (i) => { const s = sh(); s.preview = s.preview.filter((_, j) => j !== +i); ctx.redraw(); },
    'td.cap.add': async () => { const s = sh(), items = s.preview.map((p) => p.task); ctx.closeSheet(); if (s.stepsFor) { for (const t of items) await engine.addStep(s.stepsFor, t.title); await refresh(); return say('Added ' + items.length + ' steps', null); } return run(engine.addMany(items)); },
    // lists, saved filters, deleted tasks, import and export
    'td.list.add': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; i.value = ''; return run(engine.addList(v), { silent: true }); },
    'td.tpl.save': async (_, f) => { const n = f.querySelector('input'), l = f.querySelector('textarea'), r = await run(engine.addTemplate(n.value, l.value.split('\n')), { silent: true }); if (r) { n.value = ''; l.value = ''; } else toastErr('Give it a name and at least one task.'); return r; },
    'td.tpl.del': (id) => run(engine.deleteTemplate(id)),
    'td.tag.list': (g) => run(engine.listFromTag(g)),
    // areas (gap 4): make one, put a list in it (or take it out), remove one; each shows Undo
    'td.area.add': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; i.value = ''; const r = await run(engine.addArea(v)); if (!r) toastErr('There is already an area called ' + v + '.'); },
    'td.area.list': (v) => { const [id, ...a] = v.split('|'), name = a.join('|'), l = engine.lists().find((x) => x.id === id); return run(engine.setListArea(id, l && (l.area || '').toLowerCase() === name.toLowerCase() ? null : name)); },
    'td.area.del': (name) => { for (const k of Object.keys(UI.filter)) if (UI.filter[k].area === name) delete UI.filter[k]; return run(engine.removeArea(name)); },
    'td.list.rename': async (id) => { const n = window.prompt('New name for the list', engine.listName(id)); if (n && n.trim()) return run(engine.renameList(id, n.trim()), { silent: true }); },
    'td.list.del': async (id) => { for (const k of Object.keys(UI.filter)) if (UI.filter[k].list === id) delete UI.filter[k]; return run(engine.removeList(id)); },
    'td.filter.save': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; const c = sh().current || {}; return run(engine.saveFilter(v, { list: c.list, tag: c.tag }), { silent: true }); },
    'td.filter.del': (id) => run(engine.deleteFilter(id), { silent: true }),
    'td.restore': (id) => run(engine.restore(id)), 'td.bin.empty': () => { if (!window.confirm('Delete these for good? This cannot be undone.')) return; return run(engine.emptyBin()); },
    'td.exp': (k) => { const today = V().today; if (k === 'json') ctx.saveFile(`todo-backup-${today}.json`, engine.exportJSON(), 'application/json'); else ctx.saveFile(`todo-tasks-${today}.csv`, engine.exportCSV(), 'text/csv'); say('Saved a ' + (k === 'json' ? 'backup' : 'spreadsheet'), null); },
    'td.imp.chg': async (_, i) => { const f = i.files && i.files[0]; if (!f) return; const s = sh(); if (f.size > 5e6) { s.msg = 'That file is too large. The limit is 5 MB.'; return ctx.redraw(); } const text = await f.text();
      const r = /\.json$/i.test(f.name) || text.trim().startsWith('{') ? await engine.restoreBackup(text) : await engine.importCSV(text); await refresh(); s.msg = r ? r.msg : engine.lastWhy() || 'Nothing was imported.'; ctx.redraw(); },
    'td.email': async () => { const r = await services.clients.emailin.address(); const s = sh(); if (!r.ok) s.msg = r.message; else s.email = r.address; ctx.redraw(); },
    'td.board.mode': (m) => { sh().mode = m; ctx.redraw(); },
    // sharing: the server owns circles; this asks it and says plainly what came back
    'td.share.list': (id) => { sh().listId = id; sh().code = null; ctx.redraw(); }, 'td.share.role': (r) => { sh().role = r; ctx.redraw(); },
    'td.share.make': async () => { const s = sh(), r = await services.clients.circle.create({ name: engine.listName(s.listId), listId: s.listId }); if (!r.ok) { s.msg = r.message; return ctx.redraw(); } if (r.circleId) await engine.setListShare(s.listId, { circleId: r.circleId }); const inv = await services.clients.circle.invite({ circleId: r.circleId, role: s.role }); s.msg = inv.ok ? '' : inv.message; s.code = inv.ok ? inv.code : null; ctx.redraw(); },
    'td.share.join': async (_, f) => { const i = f.querySelector('input'), v = i.value.trim(); if (!v) return; const r = await services.clients.circle.accept({ code: v }); const s = sh(); s.msg = r.ok ? 'You joined the list.' : r.message; ctx.redraw(); },
    // insights
    'td.ins.why': (id) => { const s = sh(); s.open = s.open || new Set(); s.open.has(id) ? s.open.delete(id) : s.open.add(id); ctx.redraw(); },
    'td.ins.do': (id) => { ctx.closeSheet(); if (id === 'todo.overdue') return run(engine.acceptDigest('today')); if (id === 'todo.spread') return run(engine.acceptDigest('spread')); ctx.onOpen('todo'); },
    // settings
    'td.set.chg': async (a, t) => { const [k, k2, k3] = a.split('.'); const st = engine.settings(); let patch;
      if (k === 'remind') { const r = { ...(st.remind || {}) }; if (k3) r[k2] = { ...(r[k2] || {}), [k3]: t.checked }; else r[k2] = t.checked; patch = { remind: r }; } else patch = { [k]: t.checked };
      if (k === 'pushOn' && t.checked) {                          // alerts with the app closed need this device's permission and address first
        const r = await services.turnOnPhone(); if (!r.ok) { t.checked = false; toastErr(r.message); return refresh(); }
        patch.remind = { ...(st.remind || {}), on: true };
      }
      await engine.setSettings(patch); if (k === 'remind' || k === 'pushOn') await syncReminders(); await refresh(); },
    'td.share.pause.chg': async (id, t) => { const r = await engine.setListShare(id, { sharePaused: t.checked }); if (r) ctx.say(r.msg, r.undo); await refresh(); },
    'td.restore.saved': async () => { const s = sh(); const r = await engine.restoreSaved(); await refresh(); s.msg = r ? r.msg : engine.lastWhy() || 'Nothing was restored.'; ctx.redraw(); },
    'td.settings': () => { ctx.closeMenu?.(); ctx.closeSheet?.(); const tab = document.querySelector('[data-lap="tab|settings"]'); if (tab && tab.offsetParent) { tab.click(); return null; } return import('../settings/go.js').then((g) => g.openSettings('todo')); },          // laptop: the gear tab          // the "…" first row (Settings v2)
    'td.setv': async (a) => { const [k, v] = a.split('|'); await engine.setSettings({ [k]: v }); UI.view = {}; await refresh(); },
    'td.info': async (k) => { UI.info = UI.info || {}; UI.info[k] = !UI.info[k]; return refresh(); },
    'td.auto': async (a) => { const [id, m] = a.split('|'); await engine.setAutoMode(id, m); await refresh(); },
    'td.auto.yes': async (key) => { const r = await engine.accept(key); await refresh(); if (r) say(r.msg || 'Done', r.undo); }, 'td.auto.no': async (key) => { engine.dismiss(key); await refresh(); },
  };
  async function syncReminders() { try { await engine.syncReminders(); } catch { toastErr('Reminders could not be saved. Try again when you are online.'); } }
  ctx.syncReminders = syncReminders;
  return A;
}
export { offOf };
