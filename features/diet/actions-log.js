// Actions of the Log food sheet and the New food screens (search, recent, saved, plate, numbers, barcode, label, dish, photo, voice). Every outside call goes through services.js,
// so each one has its own error state and its own fallback (add by numbers). Nothing here talks to a server directly.
import { keyInfo, stepFood, ownOf } from './sheets-log.js';
import { ERRORS } from './services.js';

const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
const num = (v) => parseFloat(String(v).replace(',', '.')) || 0;
// why Ask Wren is not there, in plain words (the server's refusal codes, services.js ERRORS)
export const WREN_WHY = { not_configured: 'Wren is off, so add it yourself.', paid: 'Ask Wren comes with a plan. Add it yourself for now.', quota: 'This month’s Wren actions are used up. Add it yourself for now.',
  consent_required: 'Turn on Wren in your account settings first. Add it yourself for now.', blocked: 'Wren is not available for your age group. Add it yourself.' };
const fail = (r) => ({ say: r.say || ERRORS.unknown.say, fallback: r.fallback || 'manual', retry: !!r.retry, code: r.code });
export function logActions(c) {
  const { m, D, services } = c, L = () => D.log;
  const go = async (r) => { await c.done(r); };
  let timer = null, last = null;
  const found = (items, extra = {}) => { Object.assign(L(), { busy: false, err: null, found: items, amt: null, ...extra }); c.redraw(); };
  const oops = (r) => { Object.assign(L(), { busy: false, err: fail(r), found: null }); c.redraw(); };
  // one outside call at a time: a second tap while one is under way does nothing (a double tap on Ask Wren must not cost two Wren actions)
  let inflight = false;
  const run = async (fn) => { if (inflight) return; inflight = true; last = fn; Object.assign(L(), { busy: true, err: null }); c.redraw(); try { await fn(); } catch (e) { console.error(e); oops({ code: 'unknown' }); } finally { inflight = false; } };
  const target = () => (L().target ? m.entryOf(L().target) : null);
  async function logKey(key) {
    const i = keyInfo(m, D, key), Lg = L(); if (!i) return null; const [k, id] = key.split(':'), slot = Lg.mode === 'log' ? Lg.slot : null;
    const tgtRow = slot && slot !== 'Extra' ? m.v.planned.find((r) => r.slot === slot) : null, tgt = Lg.mode === 'add' ? Lg.target : tgtRow ? tgtRow.id : null, rep = Lg.mode === 'replace' ? { replaceId: Lg.target } : {};
    if (k === 'q') return m.act.quick({ name: '', kcal: i.quick });
    if (k === 's') return m.act.logSaved(id, i.q, rep);
    return m.act.logFood(id, i.q, { ...rep, ...(tgt ? { targetId: tgt, eat: Lg.mode === 'log', label: Lg.mode === 'log' ? `${i.title} logged with ${slot.toLowerCase()}` : `${i.title} added` } : {}) });
  }
  const A = {
    'l.tab': (v) => { L().tab = v; L().open = null; c.redraw(); },
    'l.for': (v) => { L().slot = v; c.redraw(); },
    'l.open': (key) => { const l = L(); l.open = l.open === key ? null : key; l.amt = null; c.redraw(); },
    'l.amt': (d) => { const l = L(), i = l.open && keyInfo(m, D, l.open); if (!i) return; l.amt = i.f ? stepFood(i.f, i.q, +d) : Math.max(0.5, i.q + +d * 0.5); c.redraw(); },
    'l.log': async (key) => { const l = L(); if (l.open !== key) { l.open = key; l.amt = null; } return go(await logKey(key)); },
    'l.plate': (key) => { const i = keyInfo(m, D, key); if (!i || !i.f) return; const ex = D.plate.find((p) => p.foodId === i.f.id); if (ex) ex.qty = i.q; else D.plate.push({ foodId: i.f.id, qty: i.q }); L().open = null; c.redraw(); },
    'l.custom': (key) => { const i = keyInfo(m, D, key); if (!i || !i.r) return; i.r.items.forEach((it) => { const f = m.food(it.foodId); if (f) D.plate.push({ foodId: f.id, qty: Math.round(it.qty * i.q * 100) / 100 }); }); D.plateName = i.r.name; L().open = null; L().tab = 'recent'; c.redraw(); },
    'l.pclear': () => { D.plate = []; D.plateSave = false; D.plateName = ''; c.redraw(); },
    'l.psave': () => { D.plateSave = !D.plateSave; c.redraw(); },
    'l.plog': async () => { const p = D.plate.slice(), nm = D.plateName, sv = D.plateSave; if (!p.length) return; const r = await m.act.logPlate(p, nm || 'Plate', sv); if (!r.sheet) { D.plate = []; D.plateSave = false; D.plateName = ''; } return go(r); },
    'l.planadd': async (id) => go(await (async () => { const res = await c.engine.diary.addMeal(m.v.date, id); return { msg: res.changed === false ? 'Already on your day' : 'Added to your day', action: res.undo ? { label: 'Undo', run: async () => { await c.engine.diary.revert(res.undo); await c.reload(); } } : null, res }; })()),
    'l.preset': (k) => { L().numv = { ...(L().numv || {}), k }; c.redraw(); },
    'l.new': (mode) => { if (mode === 'wren') return A['l.wren'](); Object.assign(L(), { view: 'new', nf: mode, found: null, err: null, busy: false, code: '', aiq: '', said: '', amt: null, notice: '', ...(mode === 'own' ? { own: { n: (L().q || '').trim(), per: '100' } } : {}) }); c.redraw(); },
    // Add it yourself: saved to your foods (with Undo), then logged when asked; a second tap while it saves does nothing
    // Ask Wren: one typed food becomes Wren's estimate in the Add it yourself form, to check and edit before it is saved. A refusal (no plan, allowance
    // used up, Wren off) says why in plain words, opens Add it yourself with the name filled in, and hides Ask Wren for the rest of this visit.
    'l.wren': () => { if (inflight) return; const q = (L().q || '').trim(); Object.assign(L(), { view: 'new', nf: 'wren', found: null, err: null, notice: '' });
      return run(async () => { const r = await services.estimate({ text: q });
        if (r.ok) { const f = r.item, serv = !(f.unit === 'g' && f.basis === 100), k = serv && f.basis > 1 ? 1 / f.basis : 1, v = (x) => (x == null ? '' : String(Math.round(x * k * 10) / 10));
          Object.assign(L(), { busy: false, nf: 'own', own: { n: f.name || q, per: serv ? 'serving' : '100', k: v(f.calories), p: v(f.protein), c: v(f.carbs), f: v(f.fat), wren: true, via: f.via || '' } }); return c.redraw(); }
        D.wrenWhy = WREN_WHY[r.code] || null;
        Object.assign(L(), { busy: false, nf: 'own', own: { n: q, per: '100' }, notice: WREN_WHY[r.code] || r.say }); c.redraw(); }); },
    'l.oper': (v) => { L().own = { ...(L().own || {}), per: v }; c.redraw(); },
    'l.osave': async (andLog) => { const l = L(); if (l.osaving) return; const r = ownOf(l.own); if (r.error) { l.notice = r.error; c.redraw(); return; }
      l.osaving = true; try { const s = await m.act.newFood(r.food, r.food.defaultQty, false); Object.assign(l, { view: null, own: null, notice: '', q: '' });
        if (+andLog === 1) return go(await m.act.logFood(s.savedId, r.food.defaultQty, {}));
        await c.reload(); c.say({ msg: s.msg, action: { label: 'Undo', run: async () => { await c.engine.library.foods.remove(s.savedId); await c.reload(); } } }); } finally { l.osaving = false; } },
    'l.nback': () => { Object.assign(L(), { view: null, found: null, err: null, busy: false }); c.redraw(); },
    'l.back': () => c.close(),
    'l.manual': () => { Object.assign(L(), { view: null, tab: 'num', found: null, err: null, busy: false, q: '' }); c.redraw(); },
    'l.retry': () => (last ? run(last) : A['l.nback']()),
    'l.lookup': () => run(async () => { const r = await services.barcode({ code: L().code }); if (!r.ok) return oops(r); found([r.item]); }),
    'l.dish': () => run(async () => { const t = (L().aiq || '').trim(); const r = await services.voice({ text: t + ' (restaurant portion)' }); if (!r.ok) return oops(r); found(r.items.map((x) => ({ ...x, source: 'restaurant' })), { heard: '' }); }),
    'l.say': () => run(async () => { const r = await services.voice({ text: L().said }); if (!r.ok) return oops(r); found(r.items, { heard: r.heard }); }),
    'l.speak': () => { const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition); if (!SR) return; const rec = new SR(); rec.lang = 'en-US'; L().listening = true; c.redraw(); rec.onresult = (e) => { L().said = e.results[0][0].transcript; }; rec.onend = () => { L().listening = false; c.redraw(); if (L().said) A['l.say'](); }; rec.onerror = () => { L().listening = false; oops({ code: 'bad_input', say: 'We did not catch that. Type it instead.', fallback: 'manual' }); }; try { rec.start(); } catch { L().listening = false; } },
    'l.remote': (i) => { const f = L().remote[+i]; if (!f) return; Object.assign(L(), { view: 'new', nf: 'search', found: [f], amt: null }); c.redraw(); },
    'l.namt': (d) => { const l = L(), f = l.found && l.found[0]; if (!f) return; l.amt = stepFood(f, l.amt != null ? l.amt : f.defaultQty || f.basis, +d); c.redraw(); },
    'l.iamt': (a) => { const [i, d] = a.split('|'), f = (L().found || [])[+i]; if (!f) return; f.defaultQty = stepFood(f, f.defaultQty || f.basis, +d); c.redraw(); },
    'l.db': async () => { const l = L(), q = (l.q || '').trim(); if (q.length < 2) return; l.dbBusy = true; l.notice = ''; c.region(); const r = await services.dbSearch({ q }); if ((l.q || '').trim() !== q) return; l.dbBusy = false;
      if (r.ok) { l.remote = r.items; l.notice = r.items.length ? (r.partial ? 'One database did not answer. Showing the other.' : '') : 'Nothing found in the food databases.'; } else { l.remote = []; l.notice = r.say; } c.region(); },
    'l.nrm': (i) => { const l = L(); l.found = l.found.filter((_, j) => j !== +i); if (!l.found.length) { l.found = null; l.view = null; } c.redraw(); },
    'l.nsave': async (andLog) => { const l = L(), items = l.found || []; if (!items.length) return; let first = null; const ids = [];
      for (const f of items) { const q = items.length === 1 && l.amt != null ? l.amt : f.defaultQty || f.basis, r = await m.act.newFood(f, q, false); ids.push({ id: r.savedId, qty: q }); first = first || r; }
      if (+andLog !== 1) { l.view = null; l.found = null; await c.reload(); c.say({ msg: items.length > 1 ? `${items.length} foods saved` : first.msg, noUndo: true }); return; }
      const r = items.length === 1 ? await m.act.logFood(ids[0].id, ids[0].qty, {}) : await m.act.logPlate(ids.map((x) => ({ foodId: x.id, qty: x.qty })), 'Meal', false);
      if (!r.sheet) { l.view = null; l.found = null; } return go(r); },
  };
  const input = {
    lq: (el) => { const l = L(); l.q = el.value; l.open = null; clearTimeout(timer); timer = setTimeout(async () => { c.region(); const q = (l.q || '').trim(); if (q.length < 2) { l.remote = []; l.notice = ''; return; } const r = await services.search({ q, local: m.S.foods }); if ((l.q || '').trim() !== q) return; l.remote = r.items.filter((x) => !x.id); l.notice = r.notice || ''; c.region(); }, 250); c.region(); },
    own: (el) => { L().own = { ...(L().own || {}), [el.dataset.own]: el.value }; },
    code: (el) => { L().code = el.value; }, aiq: (el) => { L().aiq = el.value; }, voice: (el) => { L().said = el.value; }, pname: (el) => { D.plateName = el.value; },
    note: (el) => { D.noteText = el.value; },
  };
  // a phone photo is several MB: shrink it to 1280 px before it is sent (the server takes at most 2.2 MB)
  async function shrink(f) {
    try { const img = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      return { data: cv.toDataURL('image/jpeg', 0.8).split(',')[1], mime: 'image/jpeg' }; } catch { return { data: b64(new Uint8Array(await f.arrayBuffer())), mime: f.type || 'image/jpeg' }; }
  }
  async function file(el) { const f = el.files && el.files[0]; if (!f) return; const mode = L().nf; run(async () => { const s = await shrink(f); const r = await services.photo({ imageBase64: s.data, mime: s.mime, hint: mode === 'label' ? 'nutrition label' : 'meal' }); if (!r.ok) return oops(r); found(r.items.map((x) => (mode === 'label' ? { ...x, source: 'label' } : x))); }); }
  async function submitNum(form) { const v = Object.fromEntries(new FormData(form)); L().numv = v; if (num(v.k) <= 0) { L().notice = 'Add the calories to log it.'; c.region(); return; } const r = await m.act.quick({ name: v.n || '', kcal: num(v.k), protein: num(v.p), satFat: num(v.sf), sugar: num(v.su) }); L().numv = {}; return go(r); }
  return { A, input, file, submitNum };
}
