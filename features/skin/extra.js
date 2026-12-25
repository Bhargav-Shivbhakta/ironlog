// Actions for the newer sheets (sheets-c.js): product database, shelf scan, reactions, similar products, clinician link and PDF, AI face notes, the guided camera,
// wishlist and routine buddy. Each returns {msg, undo?} like the rest; widget.js draws afterwards. Loaded with the screens, never with the first paint.
import { createDatabase } from '../../engines/skin/database.js';
import { dupes } from '../../engines/skin/ingredients.js';
import { parseList, cleanAvoid } from '../../engines/skin/check.js';
import { startScan, CAM_MESSAGES } from '../grocery/camera.js';
import { startFront, grab, cropFace } from './camera.js';
import { longDate } from './model-core.js';
import { esc } from './html.js';
import { communityActs, COMMUNITY_SHEETS } from './community-acts.js';

export const EXTRA_SHEETS = ['scan', 'share', 'face', 'guide', 'wish', 'buddy', 'check', ...COMMUNITY_SHEETS];
export function createExtra({ m, app, services, show, redraw, database = null }) {
  const E = m.E, A = app.A, db = database || createDatabase({ enabled: () => !(A.settings && A.settings.productDb === false) });   // on by default (CEO 2026-12-23): only the barcode is sent
  const X = (A.x = { found: [], code: '', say: '', one: false, live: false, results: [], q: '', qsay: '', picked: [], med: false, link: null, face: { id: null, url: '', notes: null, say: '' }, nocam: false, wish: [], wname: '', buddy: null, dupes: null, paste: '', checked: null, avname: '' });
  let stopCam = null, camRun = 0;
  const stop = () => { camRun++; if (stopCam) stopCam(); stopCam = null; X.live = false; };
  const video = async (id) => { for (let i = 0; i < 40; i++) { const v = document.getElementById(id); if (v) return v; await new Promise((r) => requestAnimationFrame(r)); } return null; };
  const msg = (text, extra) => ({ msg: text, noUndo: true, ...extra });
  async function loadBuddy() { const s = await E.stats(), c = (await E.day()).completion; await E.buddy.publish(s.streakShown, c.total > 0 && c.done === c.total); X.buddy = await E.buddy.state(); }
  async function lookup(code) {
    const r = await db.barcode(code); X.miss = !r.ok && r.code === 'not_found' ? String(code) : ''; if (!r.ok) { X.say = r.say; return; }
    X.say = ''; if (X.found.some((f) => f.item.code === r.item.code)) { X.say = 'Already in the list.'; return; } if (X.one) X.found = []; X.found.push({ item: r.item, on: true });
  }
  async function shelfPhoto(file) {
    let codes = [];
    try {
      if (window.BarcodeDetector) { const bmp = await createImageBitmap(file); codes = (await new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }).detect(bmp)).map((x) => x.rawValue); }
      else { const { loadZxing } = await import('../grocery/camera.js'), Z = await loadZxing(window), url = URL.createObjectURL(file); try { codes = [(await new Z.BrowserMultiFormatReader().decodeFromImageUrl(url)).getText()]; } finally { URL.revokeObjectURL(url); } }
    } catch { codes = []; }
    codes = [...new Set(codes.filter(Boolean))].slice(0, 8);
    if (!codes.length) { X.say = 'No barcode could be read. Take it closer, or type the number.'; return; }
    for (const c of codes) await lookup(c);
  }
  async function faceCrop(id) {
    if (X.face.url) URL.revokeObjectURL(X.face.url);
    X.face = { id, url: '', notes: null, say: '' };
    try { X.face.url = URL.createObjectURL(new Blob([await cropFace(await E.photos.image(id))], { type: 'image/jpeg' })); } catch { X.face.say = 'This photo could not be opened.'; }
  }
  // the PDF: a plain page in its own window-free layer, printed by the browser ("Save as PDF")
  async function printReport() {
    const r = await E.report({ photoIds: X.picked, includeMedicated: X.med });
    const el = document.createElement('div'); el.className = 'sk-print';
    el.innerHTML = `<h1>Skin summary</h1><p>${esc(longDate(r.generatedOn))} · ${esc(r.note)}</p>` + r.routine.map((s) => `<h2>${esc(s.name)} routine</h2><ul>${s.steps.map((x) => `<li>${esc([x.name, x.amount, x.freqLabel].filter(Boolean).join(' · '))}</li>`).join('')}</ul>`).join('') +
      `<h2>Products</h2><ul>${r.products.map((p) => `<li>${esc(p.name)}</li>`).join('')}</ul>` + (r.photos.length ? `<h2>Photos</h2>${r.photos.map((p) => `<figure><img alt="${esc(p.angle)}" src="data:${p.mime};base64,${p.data}"><figcaption>${esc(longDate(p.date))} · ${esc(p.angle)}</figcaption></figure>`).join('')}` : '');
    document.body.append(el); document.body.classList.add('sk-printing');
    const done = () => { el.remove(); document.body.classList.remove('sk-printing'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done); setTimeout(() => window.print(), 100);
  }
  const com = communityActs({ m, app, show, redraw }); X.c = com.C;
  async function prep(n, arg) {
    if (!A.settings) await app.load();
    if (COMMUNITY_SHEETS.includes(n)) await com.prep(n, arg);
    if (n === 'scan') Object.assign(X, { say: '', found: [] });
    if (n === 'add') Object.assign(X, { results: [], q: '', qsay: '' });
    if (n === 'product') X.dupes = null;
    if (n === 'share') Object.assign(X, { say: '', picked: [] });
    if (n === 'face' && A.photos.length) await faceCrop(A.photos[0].id);
    if (n === 'wish') X.wish = await E.wishlist();
    if (n === 'check') Object.assign(X, { checked: X.paste ? parseList(X.paste) : null });
    if (n === 'buddy') await loadBuddy();
  }
  async function opened(n) {
    if (n !== 'guide') return;
    const run = ++camRun, v = await video('sk-guidev'); if (!v || run !== camRun) return;
    try { const s = await startFront(v); if (run !== camRun) return s(); stopCam = s; } catch { if (run !== camRun) return; X.nocam = true; redraw(); }
  }
  async function saveShot(blob) { stop(); const r = await app.act.padd(blob); return { ...r, close: true }; }
  const acts = {
    async scanopen(v) { X.one = v === 'one'; await show('scan'); return null; },
    async xlive() { stop(); X.live = true; X.say = ''; redraw(); const run = ++camRun, v = await video('sk-scanv'); if (!v || run !== camRun) return null; stopCam = startScan(v, async (code) => { stop(); await lookup(code); redraw(); }, (state) => { if (state !== 'ready') { stop(); X.say = CAM_MESSAGES[state]; redraw(); } }); return null; },
    xstop: () => { stop(); return null; },
    async xfind() { await lookup((document.getElementById('sk-code') || {}).value || X.code); return null; },
    xpick: (i) => { const f = X.found[+i]; if (f) f.on = !f.on; return null; },
    async xadd() {
      const picked = X.found.filter((f) => f.on).map((f) => f.item); if (!picked.length) return null;
      if (X.one) { const it = picked[0]; if (!A.draft) app.act.draft(); await app.act.dset('name', it.name); Object.assign(A.draft, { size: it.size, ingredients: it.ingredients, category: it.category }); await show('add'); return null; }
      for (const it of picked) await E.addProduct({ name: it.name, size: it.size, ingredients: it.ingredients, category: it.category });
      X.found = []; await m.load(); return { msg: picked.length === 1 ? picked[0].name + ' added' : picked.length + ' products added', undo: async () => { for (const _ of picked) await E.undo(); await m.load(); }, close: true };
    },
    async xsearch() { X.q = (document.getElementById('sk-q') || {}).value || X.q; const r = await db.search(X.q); X.results = r.ok ? r.items : []; X.qsay = r.ok ? (r.items.length ? '' : 'Nothing found. Type it instead.') : r.say; X.qmiss = (r.ok && !r.items.length) || r.code === 'not_found'; return null; },
    async xuse(i) { const it = X.results[+i]; if (!it) return null; await app.act.dset('name', it.name); Object.assign(A.draft, { size: it.size || A.draft.size, ingredients: it.ingredients, category: it.category }); await app.act.dset('mySlot', A.draft.mySlot); await app.act.dset('name', it.name); X.results = []; return msg(it.name + ' filled in'); },
    async xreact(arg) {
      const [id, what] = arg.split('~'), p = m.prodOf(id); if (!p) return null; const cur = (p.reaction && p.reaction.what) || [], next = cur.includes(what) ? cur.filter((x) => x !== what) : [...cur, what];
      await E.setReaction(id, next); await m.load(); return { msg: next.length ? 'Saved: ' + next.join(', ').toLowerCase() : 'Reaction cleared', undo: async () => { await E.undo(); await m.load(); } };
    },
    async xdupes(id) {
      const p = m.prodOf(id); if (!p) return null; const mine = (await E.products()).filter((x) => x.id !== id).map((x) => ({ ...x, mine: true }));
      let remote = []; if (p.category) { const r = await db.category(p.category); if (r.ok) remote = r.items.map((x) => ({ ...x, id: null })); }
      X.dupes = { id, list: dupes(p, [...mine, ...remote]) }; return null;
    },
    xphoto: (id) => { X.picked = X.picked.includes(id) ? X.picked.filter((x) => x !== id) : [...X.picked, id]; return null; },
    async xlink() { const r = await E.clinicianLink({ photoIds: X.picked, includeMedicated: X.med }); if (!r.ok) { X.say = r.say || 'Links are not switched on yet. Save a PDF instead.'; return null; } X.say = ''; X.link = { url: r.url, revoke: r.revoke, opensFn: r.opens, opens: null }; return msg('Link made'); },
    async xcopy() { try { await navigator.clipboard.writeText(X.link.url); return msg('Link copied'); } catch { return msg('Copy did not work. Select the link and copy it.'); } },
    async xrevoke() { const r = await X.link.revoke(); if (!r.ok) return msg(r.say || 'Could not stop it. Try again.'); X.link = null; return msg('Sharing stopped'); },
    async xopens() { const r = await X.link.opensFn(); if (!r.ok) return msg(r.say || 'Could not check.'); X.link.opens = r.opens.length; return null; },
    async xpdf() { await printReport(); return null; },
    async xfsend() {
      const r = await E.face({ id: X.face.id, confirmed: true });
      if (r.ok) X.face.notes = r; else X.face.say = r.code === 'not_configured' ? 'AI notes are off. Turn them on in Skin settings.' : (r.say || 'Could not describe the photo.'); return null;
    },
    async xguide() { X.nocam = false; await show('guide'); return null; },
    async xshot() { const v = document.getElementById('sk-guidev'); if (!v || !v.videoWidth) return msg('The camera is still starting'); return saveShot(await grab(v)); },
    async xwadd() { const name = String((document.getElementById('sk-wish') || {}).value || X.wname).trim(); if (!name) return null; X.wname = ''; X.wish = await E.setWish([...X.wish, name.slice(0, 80)]); return { msg: name + ' on the wishlist', undo: async () => { await E.undo(); X.wish = await E.wishlist(); } }; },
    async xwdel(i) { X.wish = await E.setWish(X.wish.filter((_, j) => j !== +i)); return { msg: 'Removed', undo: async () => { await E.undo(); X.wish = await E.wishlist(); } }; },
    // ingredient check: the pasted list is read on the device; the avoid list lives in Skin's own settings document, with Undo
    xcheck() { const v = String((document.getElementById('sk-paste') || {}).value ?? X.paste); X.paste = v; X.checked = parseList(v); return null; },
    async xavadd() { const w = String((document.getElementById('sk-avoid') || {}).value || X.avname).trim(); if (!w) return null; const was = (A.settings && A.settings.avoid) || [], next = cleanAvoid([...was, w]); if (next.length === was.length) return msg('Already on your avoid list'); X.avname = ''; A.settings = await E.setSettings({ avoid: next }); return { msg: w + ' on your avoid list', undo: async () => { await E.undo(); A.settings = await E.settings(); } }; },
    async xavdel(i) { const was = (A.settings && A.settings.avoid) || [], w = was[+i]; if (w == null) return null; A.settings = await E.setSettings({ avoid: was.filter((_, j) => j !== +i) }); return { msg: w + ' removed', undo: async () => { await E.undo(); A.settings = await E.settings(); } }; },
    async xnudge() { const r = await E.buddy.nudge(); await loadBuddy(); return msg(r.ok ? 'Nudge sent' : r.say); },
  };
  // the laptop pages: the step picked on Routine, the product opened from Shelf, the angle shown on Photos, and changes to a step
  const routineOf = (id) => m.secs().find((s) => s.steps.some((x) => x.id === id));
  const after = async (text) => { await m.load(); if (m.S.off) await m.loadDay(m.S.off); return { msg: text, undo: async () => { await E.undo(); await m.load(); if (m.S.off) await m.loadDay(m.S.off); } }; };
  Object.assign(acts, {
    lstep: (id) => { A.lstep = id; return null; }, lprod: (id) => { A.lprod = id || null; X.dupes = null; return null; }, angle: (v) => { A.angle = v; return null; },
    async xlayer(id) { const ok = await E.orderSteps(id); if (!ok) return msg('Already in the usual order'); return after('Steps put in the usual order'); },
    async lrm(arg) { const [r, id] = arg.split('~'); await E.removeStep(r, id); return after('Step removed'); },
    async lmove(r, id, to) { await E.moveStep(r, id, to); return after('Step moved'); },
    async lnew() { const name = String((document.getElementById('sk-newr') || {}).value || '').trim(); if (!name) return msg('Name the routine'); await E.addRoutine({ name: name.slice(0, 40) }); return after(name + ' added'); },
  });
  const chg = {
    async lstep(key, v) { const s = routineOf(A.lstep) || m.secs()[0]; if (!s) return null; const id = (s.steps.find((x) => x.id === A.lstep) || s.steps[0] || {}).id; if (!id) return null; await E.updateStep(s.key, id, key === 'freq' ? { freq: { t: v } } : key === 'wait' ? { wait: Math.max(0, Math.min(60, Math.round(+v) || 0)) } : { amount: String(v).slice(0, 40) }); return after('Step saved'); },
    async xdb(a, v) { await E.setSettings({ productDb: v === '1' }); A.settings = await E.settings(); redraw(); return msg(v === '1' ? 'Product database on' : 'Product database off'); },
    xcode: (a, v) => { X.code = v; return null; }, xq: (a, v) => { X.q = v; return null; }, xwname: (a, v) => { X.wname = v; return null; }, xpaste: (a, v) => { X.paste = v; return null; }, xavname: (a, v) => { X.avname = v; return null; },
    xmed: (a, v) => { X.med = v === '1'; return null; },
    async xface(a, v) { await faceCrop(v); redraw(); return null; },
    async xexp(id, v) { if (v === '1') await E.restoreExpiry(id); else await E.dismissExpiry(id); await m.load(); redraw(); return msg(v === '1' ? 'Expiry reminder on' : 'Expiry reminder off'); },
    async xphotorem(a, v) { await E.setSettings({ photoRemind: v === '1' }); A.settings = await E.settings(); redraw(); return msg(v === '1' ? 'Photo reminder on' : 'Photo reminder off'); },
    async xbuddy(a, v) { await E.buddy.set(v === '1'); await loadBuddy(); redraw(); return msg(v === '1' ? 'Buddy on' : 'Buddy off'); },
  };
  const file = async (k, f) => { if (k === 'xshelf') { X.one = false; X.say = 'Reading the photo…'; redraw(); await shelfPhoto(f); if (X.say === 'Reading the photo…') X.say = ''; redraw(); return null; } if (k === 'xfile') return saveShot(f); return null; };
  Object.assign(acts, com.acts); Object.assign(chg, com.chg);
  return { acts, chg, file, prep, opened, stop, loadBuddy };
}
