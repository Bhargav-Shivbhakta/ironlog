// The interactive layer of the Notes widget (loaded after the first paint, or on the first tap): toasts, menus, the sheets and every control (data-act="nt.<name>|<arg>").
// Every change goes through the engine, which keeps one record per item and hands back an Undo; this file shows the toast.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { overlayRoot } from '../../core/ui/root.js';
import { placeToast } from '../toast-place.js';
import { noteSheet, allSheet, newSheet, taskSheet, rowKeys, hiddenLine } from './sheets.js';
import { counts } from './model.js';
import { money } from '../../engines/notes/smart.js';
import { itemKeys, itemDrag } from './keys.js';
import { SHEETS2 } from './sheets2.js';
import { SHEETS3 } from './sheets3.js';
import { SHEETS4 } from './sheets4.js';
import { SHEETS5 } from './sheets5.js';
import { makeActs4 } from './acts4.js';
import { makeActs3 } from './acts3.js';
import { notesMenuHTML } from './menus.js';
import { makeActs } from './acts.js';
import { makeActs2 } from './acts2.js';
import { sanitize } from './dom.js';
import { wireEditor, toggleChecklist } from './md-keys.js';
import { typed } from '../../engines/notes/sums.js';
import { pause } from './widget.js';

const ALL = { note: noteSheet, all: allSheet, new: newSheet, task: taskSheet, ...SHEETS2, ...SHEETS3, ...SHEETS4, ...SHEETS5 };
const DETENT = { smart: 'large', folderpick: 'medium', note: 'large', all: 'large', new: 'large', share: 'large', lock: 'large', settings: 'large', history: 'medium', io: 'medium', attach: 'large', more: 'medium', reset: 'medium', tags: 'medium', insights: 'medium', section: 'medium', task: 'large', help: 'large', draw: 'large', voice: 'medium', place: 'large', pic: 'medium', shared: 'large', from: 'medium', due: 'medium', look: 'medium', folders: 'large', links: 'medium', ai: 'medium', report: 'large' };
export function makeLive(ctx) {
  const { engine } = ctx; let handle = null, S = null, menu = null, ed = null, P = null, PH = null;
  // the laptop page (laptop.js) sets ctx.lap: the open list or note is then a pane of that page, not a sheet; every other sheet stays a (side) sheet over it
  const lapOn = () => !!(ctx.lap && ctx.lap.on());
  const host = () => (S && S.type === 'note' ? [handle, S] : lapOn() && P ? [PH, P] : [null, null]);
  const V = () => ctx.V(), refresh = (o) => ctx.refresh(o);
  const say = (message, undo, o = {}) => {
    const go = () => { toast({ message, kind: o.kind || 'ok', action: undo ? { label: 'Undo', run: async () => { if (o.undoRun) await o.undoRun(); else { try { await undo(); } catch (e) { console.error(e); await refresh(); toast({ message: e && e.code === 'locked' ? 'Unlock your locked notes first.' : 'Could not undo.', kind: 'error' }); placeToast(); return; } await refresh(); } toast({ message: 'Undone' }); placeToast(); } } : o.action || null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : go()); wait();
  };
  ctx.say = say;
  // Delete forever and Empty now: gone from Deleted at once, really deleted 7 s later unless Undo. Closing the app first keeps them in Deleted.
  let going = [], gt = 0, note = null;
  ctx.forever = (ids) => {
    clearTimeout(gt); engine.hold(ids, true); going = [...going, ...ids];
    const done = async () => {
      if (document.querySelector('.toast[data-nt-forever]:is(:hover, :focus-within)')) { gt = setTimeout(done, 1000); return; }   // Undo stays while it is pointed at or focused
      const batch = going; going = []; note.dismiss(); for (const id of batch) await engine.purge(id); engine.hold(batch, false); await refresh();
    };
    note = toast({ message: going.length > 1 ? going.length + ' deleted for good' : 'Deleted for good', duration: 7000, action: { label: 'Undo', run: async () => { clearTimeout(gt); engine.hold(going, false); going = []; await refresh(); toast({ message: 'Undone' }); placeToast(); } } });
    const el = [...document.querySelectorAll('.toast')].pop(); if (el) el.dataset.ntForever = ''; placeToast(); gt = setTimeout(done, 7000);
    return refresh();
  };
  ctx.run = async (p, o = {}) => { await ctx.ensure(); let r; const rf = () => refresh(o.noSheet ? { sheet: false } : {});
    try { r = await p; } catch (e) { console.error(e); await rf(); say(e && e.code === 'locked' ? 'Unlock your locked notes first.' : 'Something went wrong. Nothing was changed.', null, { kind: 'error' }); return null; }
    await pause(); await rf(); if (!r) { const w = engine.lastWhy(); if (w && !o.quiet) say(w, null, { kind: 'error' }); return null; } if (r.msg && !o.silent) say(r.msg, r.undo); for (const x of engine.takeAutoResults()) if (x && x.msg) say(x.msg, x.undo); return r; };
  // ---- a tick in the open list changes that row (and the counts), never the list ----
  // what each row's box shows: ticked, part-ticked (a sub-item is) or open
  const boxes = (items) => { const kid = new Set(items.filter((x) => x.done && x.parent).map((x) => x.parent)); return new Map(items.map((x) => [x.id, x.done ? 'true' : kid.has(x.id) ? 'mixed' : 'false'])); };
  // no layout is read here: only writes, so the browser lays the change out once, in its own frame
  function patchTicks(id, before, byKeys) {
    const [h, S] = host(), el = h && h.el, ul = el && S.id === id && el.querySelector(`ul.nt-items[data-list="${id}"]`); if (!ul) return true;
    const head = V().by.get(id), items = engine.itemsOf(id), now = boxes(items), changed = items.filter((x) => now.get(x.id) !== before.get(x.id));
    if (!head || !engine.headOf(id) || engine.headOf(id).archived || changed.length > 40) return false;   // the whole list changed (a reset when all is ticked): redraw it
    const L = { ...head, items, kidSet: null }, want = rowKeys(V(), L, S), at = new Map(want.map((r, i) => [r.k, i])), dom = new Map([...ul.children].map((li) => [li.dataset.k, li])), moved = new Set(changed.map((x) => x.id));
    const put = (li, k) => { let next = null; for (let i = at.get(k) + 1; i < want.length && !next; i++) if (!moved.has(want[i].k)) next = dom.get(want[i].k) || null; if (li.parentNode !== ul || li.nextElementSibling !== next) ul.insertBefore(li, next); };
    const held = byKeys ? document.activeElement : null, make = document.createElement('template');
    for (const [k, li] of dom) if (k.startsWith('sec:') && !at.has(k)) { li.remove(); dom.delete(k); }
    for (const x of changed.slice().sort((a, b) => (at.has(b.id) ? at.get(b.id) : -1) - (at.has(a.id) ? at.get(a.id) : -1))) {
      let li = dom.get(x.id); if (!at.has(x.id)) { if (li) li.remove(); dom.delete(x.id); continue; }   // Hide: the ticked row goes
      if (!li) { make.innerHTML = want[at.get(x.id)].html(); li = make.content.firstElementChild; li.dataset.k = x.id; dom.set(x.id, li); }
      const box = li.querySelector('.tick'), st = now.get(x.id); li.classList.toggle('done', !!x.done); li.__h = null;
      if (box) { box.setAttribute('aria-pressed', st); box.setAttribute('aria-label', (x.done ? 'Untick ' : 'Tick ') + x.t); const use = box.querySelector('use'); if (use) use.setAttribute('href', st === 'mixed' ? '#nts-minus' : '#nts-check'); }
      put(li, x.id); moved.delete(x.id);
    }
    for (const r of want) if (r.k.startsWith('sec:') && !dom.has(r.k)) { make.innerHTML = r.html(); const li = make.content.firstElementChild; li.dataset.k = r.k; dom.set(r.k, li); put(li, r.k); }
    if (held && ul.contains(held)) requestAnimationFrame(() => setTimeout(() => held.focus({ preventScroll: true }), 0));   // moving a row drops the focus: give it back to a keyboard user (in the next frame, so nothing is laid out by force)
    counted(el, id, L); return true;
  }
  function counted(el, id, L) {
    const c = counts(L), prog = el.querySelector('.nt-prog');
    if (prog) { prog.querySelector('.bar > span').style.setProperty('--v', c.pct + '%'); prog.lastElementChild.textContent = `${c.d} of ${c.n} ticked`; }
    for (const a of ['nt.untick|', 'nt.clear|']) { const b = el.querySelector(`[data-act="${a}${id}"]`); if (b) b.disabled = !c.ticked; }
    const tl = el.querySelector('.nt-total'), t = engine.totals(id); if (tl) { tl.hidden = !t; tl.textContent = t ? `Total ${money(t.total)}, ${money(t.left)} left to buy` : ''; }
    const hid = (L.hide || 'sink') === 'hide' ? engine.hiddenCount(id) : 0, line = el.querySelector('.nt-hid');
    if (line && hid) line.firstElementChild.textContent = hid + ' ticked hidden'; else if (line) line.remove(); else if (hid) { const f = el.querySelector('.nt-add'); if (f) f.insertAdjacentHTML('beforebegin', hiddenLine(hid, S)); }
  }
  const settled = async () => { let h; while ((h = host()[0]) && h.el.dataset.filling) await frame(); };   // rows still arriving: let them land first
  const afterTick = async (id, before, byKeys) => { await settled(); if (!patchTicks(id, before, byKeys)) return refresh(); await frame(); return refresh({ sheet: false }); };
  ctx.tick = async (id, itemId, byKeys) => {
    await ctx.ensure(); const before = boxes(engine.itemsOf(id)); let r;
    try { r = await engine.tick(id, itemId); } catch (e) { console.error(e); await refresh(); say('Something went wrong. Nothing was changed.', null, { kind: 'error' }); return null; }
    await pause(); if (!r) { await refresh(); const w = engine.lastWhy(); if (w) say(w, null, { kind: 'error' }); return null; }
    const done = afterTick(id, before, byKeys);
    say(r.msg, r.undo, { undoRun: async () => { const was = boxes(engine.itemsOf(id)); await r.undo(); await afterTick(id, was); } });
    for (const x of engine.takeAutoResults()) if (x && x.msg) say(x.msg, x.undo); await done; return r;
  };
  // ---- menus ----
  const mroot = () => { let r = document.getElementById('notes-menu-root'); if (!r) { r = document.createElement('div'); r.id = 'notes-menu-root'; overlayRoot().append(r); } return r; };
  ctx.openMenu = (type, arg, trigger) => { const r = trigger.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16); menu = { type, arg, x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 4, opener: trigger };
    const root = mroot(); root.innerHTML = notesMenuHTML(V(), menu); const m = root.querySelector('.menu'); const h = m.offsetHeight; if (menu.y + h > window.innerHeight - 8) m.style.top = Math.max(8, r.top - h - 4) + 'px'; const f = m.querySelector('button'); if (f) f.focus(); };
  ctx.closeMenu = () => { const o = menu && menu.opener; menu = null; const r = document.getElementById('notes-menu-root'); if (r) r.innerHTML = ''; if (o && o.isConnected) try { o.focus({ preventScroll: true }); } catch { /* gone */ } };
  document.addEventListener('keydown', (e) => { if (menu && e.key === 'Escape') { e.stopPropagation(); ctx.closeMenu(); } });
  // ---- sheets ----
  const draw = (v) => ALL[S.type](v || V(), S);
  ctx.rows = (st) => { const x = allSheet(V(), st).b, d = document.createElement('template'); d.innerHTML = x; const r = d.content.querySelector('[data-res]'); queueMicrotask(fillRest); return r ? r.innerHTML : ''; };
  let restGen = 0;
  async function fillRest() {
    const mine = ++restGen, rest = S && S.type === 'all' && S.rest; if (!rest) return;
    for (let i = 0; i < rest.length; i += 20) { await frame(); const ul = mine === restGen && handle && handle.el.querySelector('[data-res] ul'); if (!ul) return; ul.insertAdjacentHTML('beforeend', rest.slice(i, i + 20).map((f) => f()).join('')); }
  }
  ctx.fillRest = fillRest;
  // the person's groups come from the server: asked once per share sheet, after it is on screen
  function askGroups() { if (!S || S.asked) return; S.asked = true; const at = S; engine.circlesRefresh().then((r) => { if (r.ok && S && S.type === 'share') { S.asked = at.asked = true; requestAnimationFrame(() => { if (S && S.type === 'share') redrawSheet(V()); }); } }).catch(() => {}); }
  ctx.show = async (type, state = {}) => {
    if (lapOn() && (type === 'note' || type === 'all')) {
      await ctx.ensure(); ctx.closeMenu(); if (handle) { const h = handle; handle = null; S = null; h.close(true); }
      return type === 'all' ? ctx.lap.all(state) : ctx.lap.note(state);
    }
    await ctx.ensure(); if (type === 'insights' && ctx.deps.insights) ctx.ins = await ctx.deps.insights(engine).catch(() => []); await ctx.rebuild(); if (S && S.back) delete state.back; S = { type, ...state }; if (type === 'note' && S.id && state.sug === undefined) { S.sug = engine.autoMode('NOTES-TAG') === 'ask' ? engine.suggestTags(S.id) : []; } await pause(); if (!S) return;
    const c = draw(); ctx.closeMenu(); await pause(); if (!S) return;
    if (handle && handle.el.isConnected) { const el = handle.el; el.querySelector('h3').textContent = c.t; el.dataset.sheetName = type; el.dataset.detent = DETENT[type] || 'medium';
      if (type === 'share') askGroups(); if (sameList(handle.body, c)) return update(handle, c); handle.gen++; delete el.dataset.filling; if (!c.rows) { handle.body.innerHTML = c.b; if (type === 'all') fillRest(); return; } return open(handle, c); }
    handle = openSheet({ title: c.t, body: c.rows ? '' : c.b, footer: '', detent: DETENT[type] || 'medium', onClose: () => { ctx.stopMedia(); if (me === handle) { handle = null; S = null; } } });
    handle.gen = 0;
    if (type === 'note' && S.id) requestAnimationFrame(() => setTimeout(() => ctx.autoTag(state.id), 0));
    const me = handle; handle.el.dataset.app = 'notes'; handle.el.dataset.sheetName = type; handle.el.classList.add('wsheet');
    wire(handle.el);
    if (c.rows) await open(me, c);
    if (type === 'draw') ctx.bindDraw();
    if (type === 'all') fillRest();
    if (type === 'share') askGroups();
  };
  // ---- a list is drawn in slices: the frame, the top of the sheet, the first screenful of rows, what is under the list, then the other rows ----
  const frame = () => new Promise((r) => requestAnimationFrame(() => pause().then(r)));
  function wire(el) {
    el.addEventListener('input', typed);     // "2+3=" gets its answer before the text is saved
    wireEditor(el);                          // Markdown shortcuts and paste, checklist ticks (md-keys.js)
    el.addEventListener('focusin', (e) => { const x = e.target.closest && e.target.closest('.nt-ed[data-ed]'); if (x && x.__base == null) x.__base = (engine.headOf(x.dataset.ed) || {}).html || ''; });   // what this edit starts from (gap 8)
    for (const ev of ['input', 'change', 'submit']) el.addEventListener(ev, onForm);
    el.addEventListener('click', onFmt); el.addEventListener('keydown', (e) => itemKeys(ctx, e)); itemDrag(ctx, el);
    el.addEventListener('mousedown', (e) => { if (e.target.closest('[data-fmt]')) e.preventDefault(); });   // the text keeps the cursor (and the toolbar stays)
  }
  // the laptop page's editor pane: el is the pane, body its scrolling part
  ctx.pane = (el, body) => { if (!PH || PH.el !== el) { PH = { el, body, gen: 0 }; wire(el); } return PH; };
  ctx.paneState = (st) => { if (st !== undefined) { P = st && { type: 'note', ...st }; if (!st) PH = null; } return P; };
  ctx.drawPane = async (v, c) => {
    const h = PH; if (!h) return;
    if (sameList(h.body, c)) { await update(h, c); return; }
    h.gen++; delete h.el.dataset.filling;
    if (c.rows) { await open(h, c); return; }
    const y = h.body.scrollTop, q = parse(c.b).content; if (h.body.firstElementChild && h.body.childNodes.length === q.childNodes.length) patch(h.body, q); else h.body.replaceChildren(q); h.body.scrollTop = y;
  };
  const parse = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t; };
  const sameList = (body, c) => { const u = c.rows && body.querySelector('ul.nt-items'); return !!u && c.b.includes(`data-list="${u.dataset.list}"`); };
  async function open(h, c) {
    const mine = ++h.gen, live = () => mine === h.gen && h.el.isConnected, tpl = parse(c.b), ul = tpl.content.querySelector('ul.nt-items');
    if (!ul) { h.body.innerHTML = c.b; return; }
    const under = []; while (ul.nextSibling) { under.push(ul.nextSibling); ul.nextSibling.remove(); }
    h.el.dataset.filling = '1'; await frame(); if (!live()) return; h.body.replaceChildren(tpl.content); await frame(); if (!live()) return;
    const at = fillRows(h, c.rows.slice(0, FIRST), mine, { partial: true }); await at; if (!live()) return; await frame(); if (!live()) return;
    ul.after(...under);
    const rest = frame().then(() => (live() ? fillRows(h, c.rows, mine) : null)).then(() => { if (live()) delete h.el.dataset.filling; });
    const st = h === PH ? P : S; if (st && (st.edit || st.draft)) await rest;
  }
  // rows are matched by key: one that did not change is left alone (the scroll position, focus and find-in-page stay), one that did is swapped
  const FIRST = 8, BUDGET = 8, MOST = 8;
  async function fillRows(h, rows, mine, { partial = false, keep = false } = {}) {
    const body = h.body, ul = body.querySelector('ul.nt-items'); if (!ul) return;
    const have = new Map([...ul.children].map((li) => [li.dataset.k, li])), maker = document.createElement('template'); let cursor = ul.firstElementChild, i = 0;
    while (i < rows.length) {
      if (mine !== h.gen || !h.el.isConnected) return;
      const t0 = performance.now(), y = keep ? body.scrollTop : 0; let made = 0;
      for (; i < rows.length && made < MOST && performance.now() - t0 < BUDGET; i++) {
        const r = rows[i], html = r.html(); let li = have.get(r.k);
        if (li && li.__h === html) { if (li !== cursor) { if (cursor && cursor.nextElementSibling === li) { cursor.remove(); cursor = li; } else { ul.insertBefore(li, cursor); made++; } } if (li === cursor) cursor = cursor.nextElementSibling; continue; }
        maker.innerHTML = html; const next = maker.content.firstElementChild; next.dataset.k = r.k; next.__h = html; made++;
        if (li) { if (li === cursor) cursor = li.nextElementSibling; li.remove(); }
        ul.insertBefore(next, cursor);
      }
      if (keep && made) body.scrollTop = y;
      if (i < rows.length) await (made ? frame() : pause());
    }
    if (!partial) { const want = new Set(rows.map((r) => r.k)); for (const li of [...ul.children]) if (!want.has(li.dataset.k)) li.remove(); }
  }
  // the same list again (a tick, an edit, a change from the other phone): patch what is around the rows, then the rows
  async function update(h, c) {
    const mine = ++h.gen, body = h.body, y = body.scrollTop, tpl = parse(c.b); let p = body.querySelector('ul.nt-items'), q = tpl.content.querySelector('ul.nt-items');
    while (p !== body) { around(p, q, 'previousSibling'); around(p, q, 'nextSibling'); p = p.parentNode; q = p === body ? q : q.parentNode; }
    body.scrollTop = y; h.el.dataset.filling = '1'; await fillRows(h, c.rows, mine, { keep: true }); if (mine === h.gen) delete h.el.dataset.filling;
  }
  function around(p, q, side) {
    const list = (n) => { const out = []; for (let s = n[side]; s; s = s[side]) out.push(s); return side === 'previousSibling' ? out.reverse() : out; };
    const x = list(p), y = list(q);
    if (x.length === y.length) x.forEach((a, i) => { const b = y[i]; if (a.nodeType === 1 && b.nodeType === 1 && a.outerHTML === b.outerHTML) return; if (a.nodeType === 1 && same(a, b)) patch(a, b); else if (a.nodeType === 3 && b.nodeType === 3) a.data = b.data; else a.replaceWith(b); });
    else { x.forEach((a) => a.remove()); if (side === 'previousSibling') p.before(...y); else p.after(...y); }
  }
  // change only what is different (a tick patches one row; the rest of the sheet is not rebuilt or laid out again)
  const same = (x, y) => (x.nodeType === 3 ? x.nodeType === y.nodeType && x.data === y.data : x.nodeType === y.nodeType && x.cloneNode(false).outerHTML === y.cloneNode(false).outerHTML);
  function patch(a, b) { const x = [...a.childNodes], y = [...b.childNodes]; if (x.length !== y.length) { a.replaceChildren(...y); return; }
    for (let i = 0; i < x.length; i++) { const p = x[i], q = y[i]; if (p.nodeType === 1 && q.nodeType === 1 && p.outerHTML === q.outerHTML) continue; if (same(p, q) && p.nodeType === 1) patch(p, q); else if (p.nodeType === 3 && q.nodeType === 3) p.data = q.data; else p.replaceWith(q); } }
  function redrawSheet(v) {
    if (lapOn()) ctx.lap.redraw(v);
    if (!handle || !handle.el.isConnected || !S) return; const ae = document.activeElement, inSheet = handle.el.contains(ae);
    if (inSheet && ae.matches('input[data-in],textarea[data-in],input[type="password"],.nt-ed,[data-key="add"]')) return; if (S.type === 'note' && !v.by.get(S.id)) return ctx.closeSheet(); if (S.type === 'draw' || (S.type === 'voice' && S.rec)) return;
    if (S.type === 'note' && handle.el.dataset.filling && !handle.body.querySelector('ul.nt-items')) return;   // still opening: it draws the newest rows itself
    const c = draw(v), body = handle.body, y = body.scrollTop, fa = inSheet && ae.dataset && ae.dataset.act, el = handle.el; el.querySelector('h3').textContent = c.t;
    const refocus = () => { if (!fa || (el.contains(document.activeElement) && document.activeElement !== el.querySelector('h3'))) return; const to = [...el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (to && !to.disabled) try { to.focus({ preventScroll: true }); } catch { /* gone */ } };
    if (sameList(body, c)) { update(handle, c).then(refocus); return; }
    handle.gen++; delete el.dataset.filling; if (c.rows) { open(handle, c).then(refocus); return; }
    patch(body, parse(c.b).content); body.scrollTop = y; refocus(); if (S.type === 'all') fillRest();
  }
  ctx.closeSheet = () => { if (!handle) { if (lapOn()) ctx.lap.deselect(); return; } const h = handle; handle = null; S = null; h.close(true); };
    async function onForm(e) {
    const t = e.target; if (e.type === 'submit') { const f = t.closest && t.closest('[data-form^="nt."]'); if (!f) return; e.preventDefault(); const k = f.dataset.form, i = k.indexOf('|'), fn = acts[i < 0 ? k : k.slice(0, i)]; if (fn) await call(fn, i < 0 ? '' : k.slice(i + 1), f, e); return; }
    if (t.matches('.nt-ed')) { clearTimeout(ed); ed = setTimeout(async () => { const id = t.dataset.ed, mine = sanitize(t.innerHTML), base = t.__base; await engine.setHtml(id, mine, { base });
      const j = engine.takeJoined && engine.takeJoined(id); t.__base = j ? j.html : mine;
      if (j && j.html !== mine) { t.innerHTML = j.html; const s = getSelection(), r = document.createRange(); r.selectNodeContents(t); r.collapse(false); s.removeAllRanges(); s.addRange(r);   // the joined text, cursor at the end
        toast({ message: j.conflicts ? 'Someone else changed the same lines. Both versions are kept.' : 'Joined with changes made on another device.' }); placeToast(); }
      ctx.softRefresh(); }, 600); return; }
    const key = e.type === 'input' ? t.dataset && t.dataset.in : t.dataset && (t.dataset.chg || t.dataset.in); if (!key) return; const i = key.indexOf('|'), base = i < 0 ? key : key.slice(0, i), fn = acts[base + (e.type === 'input' ? '.in' : '.chg')] || acts[base + '.in'];
    if (fn) await call(fn, i < 0 ? '' : key.slice(i + 1), t, e);
  }
  function onFmt(e) { const b = e.target.closest('[data-fmt]'); if (!b) return; e.preventDefault(); const el = e.currentTarget.querySelector('.nt-ed'); if (el && b.dataset.fmt === 'checklist') { toggleChecklist(el); return; } if (el) { el.focus(); document.execCommand(b.dataset.fmt); el.dispatchEvent(new Event('input', { bubbles: true })); } }
  ctx.sheet = () => S || (lapOn() ? P : null); ctx.sheetEl = () => (handle ? handle.el : lapOn() && PH ? PH.el : null); ctx.redrawSheet = redrawSheet;
  const acts = { ...makeActs(ctx), ...makeActs2(ctx), ...makeActs3(ctx), ...makeActs4(ctx) };
  return { say, show: ctx.show, acts, ctx, openMenu: ctx.openMenu, redrawSheet,
    click(t, e) { const a = t.dataset.act, i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
      if (k === 'nt.menu') { const [ty, ar] = v.split('|'); ctx.openMenu(ty, ar, t); return; } const f = acts[k]; if (!f) return; if (lapOn() && t.closest('#notes-menu-root') && k !== 'nt.person') ctx.closeMenu(); if (t.matches('input.toggle')) { setTimeout(() => call(f, v, t, e), 0); return; } call(f, v, t, e); },
    form: onForm,
    paste(t, text) { return call(acts['nt.paste'], '', t, null, text); } };
  async function call(f, v, t, e, x2) { try { await f(v, t, e, x2); } catch (x) { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); placeToast(); } }
}
