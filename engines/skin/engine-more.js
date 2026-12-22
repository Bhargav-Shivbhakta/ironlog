// The second half of the Skin engine: products and stock, the shelf and expiry, the clash check, nightly and weekly check-ins, the vault and photos, insights, backup, share.
// Called by createSkin(); `E` is the engine being built, `d` its dependencies. Nothing here touches the screen.
import { addDays } from './civil.js';
import { instant } from '../time/civil.js';
import { createBuddy } from './buddy.js';
import { reactionWarnings } from './ingredients.js';

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export function createExtras(E, d) {
  const { store, bus, today, now, kv, uid, io } = d, X = E.X, S = E.S, T = E.T, C = E.C, H = E.helpers, out = {};
  const emit = (t, x) => H.emit(t, x);
  const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v; return r; };

  // ---- products ----
  out.products = async () => { await H.ensure(); return H.memo.products.filter((p) => !p.deleted); };
  out.addProduct = async (p) => {
    await H.ensure(); const cap = Math.max(1, Number(p.capacity) || 60), name = String(p.name || '').trim(); if (!name) return { ok: false, say: 'Give the product a name.' };
    const rec = clean({ name, capacity: cap, size: String(p.size || ''), remaining: cap, refills: 0, opened: p.opened || null, paoMonths: Number(p.paoMonths) || null, bestBefore: p.bestBefore || null, classes: p.classes || [], ingredients: p.ingredients || [], price: Number(p.price) || null, startDate: p.startDate || today(), household: !!p.household, category: p.category || null });
    const r = await store.create('skinProducts', rec); const row = { ...rec, id: r.id }; H.memo.products.push(row);
    H.pushUndo('Product added', async () => { await store.softDelete({ kind: 'skinProducts', id: r.id }); });
    return { ok: true, product: row, clash: await out.clashFor(row, p.mySteps || []) };
  };
  out.updateProduct = async (id, patch) => { await H.ensure(); const row = H.prod(id); if (!row) return null; const before = clone(row); const p = clean(patch); await store.update({ kind: 'skinProducts', id }, p); Object.assign(row, p); H.pushUndo('Product changed', async () => { await store.update({ kind: 'skinProducts', id }, clean(before)); }); return row; };
  out.removeProduct = async (id) => { await H.ensure(); await store.softDelete({ kind: 'skinProducts', id }); const row = H.memo.products.find((p) => p.id === id); if (row) row.deleted = true; H.pushUndo('Product removed', async () => { await store.restore({ kind: 'skinProducts', id }); }); return { undo: () => E.undo() }; };
  out.refill = async (id) => { await H.ensure(); const st = H.stateOf(); if (!S.refill(st, id)) return false; const row = H.prod(id), before = clone(row); const patch = { remaining: st[id].remaining, refills: st[id].refills, sentToGrocery: null }; await store.update({ kind: 'skinProducts', id }, patch); Object.assign(row, patch); H.pushUndo('Refilled', async () => { await store.update({ kind: 'skinProducts', id }, clean({ remaining: before.remaining, refills: before.refills || 0, sentToGrocery: before.sentToGrocery || null })); }); return true; };
  out.shelf = async () => { await H.ensure(); const t = today(), list = H.memo.products.filter((p) => !p.deleted), st = H.stateOf(); return X.shelfOrder(list, t).map((p) => ({ ...p, pct: S.pct(st, p.id), label: S.statusLabel(S.pct(st, p.id)), expiry: X.status(p, t), costPerUse: S.costPerUse(p.price, p.capacity) })); };
  out.lowStock = async () => { await H.ensure(); return S.low(H.stateOf(), H.memo.products.filter((p) => !p.deleted)); };
  // one line to Grocery for each low product (the automation asks first); marks it sent so it is not sent twice
  out.sendLowToGrocery = async (ids) => {
    await H.ensure(); const list = (ids ? H.memo.products.filter((p) => ids.includes(p.id)) : H.memo.products.filter((p) => !p.deleted && S.pct(H.stateOf(), p.id) <= S.LOW)).filter((p) => !p.sentToGrocery);
    if (!list.length) return { sent: 0 }; if (!io.grocery || !io.grocery.add) return { sent: 0, say: 'Grocery is not connected.' };
    const sent = []; for (const p of list) { const t = await io.grocery.add({ name: p.name, qty: 1, from: 'skin' }); await store.update({ kind: 'skinProducts', id: p.id }, clean({ sentToGrocery: today(), groceryRef: t == null ? null : String(t) })); p.sentToGrocery = today(); p.groceryRef = t == null ? null : String(t); sent.push({ id: p.id, token: t }); }
    const undo = async () => { for (const s of sent) { if (io.grocery.remove) await io.grocery.remove(s.token); await store.update({ kind: 'skinProducts', id: s.id }, { sentToGrocery: null }); const row = H.prod(s.id); if (row) row.sentToGrocery = null; } };
    return { sent: sent.length, undo };
  };
  // take one back off the Grocery list (the basket button toggles)
  out.unsend = async (id) => { await H.ensure(); const p = H.prod(id); if (!p || !p.sentToGrocery) return false; if (io.grocery && io.grocery.remove && p.groceryRef != null) await io.grocery.remove(p.groceryRef); await store.update({ kind: 'skinProducts', id }, { sentToGrocery: null, groceryRef: null }); p.sentToGrocery = null; p.groceryRef = null; return true; };
  // Grocery bought a line: refill my own product of that name once (AUT-035)
  out.boughtLine = async (line) => {
    await H.ensure(); const list = H.memo.products.filter((p) => !p.deleted && p.sentToGrocery && !p.household), st = H.stateOf(), done = S.syncRefills(st, list, Object.fromEntries(list.map((p) => [p.name, p.sentToGrocery])), [line]);
    for (const p of list.filter((x) => done.includes(x.name))) { const patch = { remaining: st[p.id].remaining, refills: st[p.id].refills, sentToGrocery: null }; await store.update({ kind: 'skinProducts', id: p.id }, patch); Object.assign(p, patch); }
    return done;
  };
  out.expiryDue = async () => { await H.ensure(); return X.dueReminders(H.memo.products.filter((p) => !p.deleted), today()); };
  // the 30-day expiry reminder of one product, back on
  out.restoreExpiry = async (id) => { const row = H.prod(id); if (!row) return false; await store.update({ kind: 'skinProducts', id }, { expiryDismissed: null }); row.expiryDismissed = null; return true; };
  // the clash note beside a routine step: {stepId: {level, say, name, draft}} for steps whose product must not (or should not) share a slot with another step's product
  out.stepClashes = async () => {
    await H.ensure(); const plan = H.memo.plan, notes = {};
    for (const p of H.memo.products.filter((x) => !x.deleted)) {
      const mine = (plan.routines || []).flatMap((r) => r.steps.filter((s) => s.product === p.id).map((step) => ({ slot: r.slot, step }))); if (!mine.length) continue;
      const res = await out.clashFor(p, mine), w = res.warnings.find((x) => (x.level === 'separate' || x.level === 'caution') && x.shared && x.shared.length); if (!w) continue;
      for (const s of w.shared) notes[s.mine.step.id] = notes[s.mine.step.id] || { level: w.level, say: w.say, name: w.name, draft: res.draft };
    }
    return notes;
  };
  out.dismissExpiry = async (id) => { const row = H.prod(id), e = X.endDate(row); if (!row || !e) return false; await store.update({ kind: 'skinProducts', id }, { expiryDismissed: e }); row.expiryDismissed = e; return true; };
  // the clash check for a product being added or edited; the table is ours, marked draft until a dermatologist or pharmacist has reviewed it
  // mySteps = where the new product will be used: [{slot: 'am'|'pm', step?: {freq}}]; other products' steps come from the routine
  out.clashFor = async (product, mySteps = []) => {
    await H.ensure(); const plan = H.memo.plan, stepsOf = (id) => (plan.routines || []).flatMap((r) => r.steps.filter((s) => s.product === id).map((step) => ({ slot: r.slot, step })));
    const others = H.memo.products.filter((p) => !p.deleted && p.id !== product.id).map((p) => { const steps = stepsOf(p.id); return { ...p, classes: [...new Set([...(p.classes || []), ...steps.flatMap((x) => x.step.classes || [])])], steps }; });
    const res = C.check(product, others, E.table(), { today: today(), plan, mySteps });
    // reaction memory: what my skin reacted to comes first
    const bad = reactionWarnings(product, H.memo.products.filter((p) => !p.deleted), { classesOf: C.classesOf, table: E.table() });
    if (bad.length) { res.warnings = [...bad, ...res.warnings]; res.worst = 'reacted'; }
    return res;
  };
  out.setReaction = async (id, what) => out.updateProduct(id, { reaction: what.length ? { date: today(), what } : { date: today(), what: [] } });
  // things to buy later: names only, in the plan's own documents
  out.wishlist = async () => (await H.readDoc('wish'))?.items || [];
  out.setWish = async (items) => { const before = await out.wishlist(); await H.writeDoc('wish', { items }); H.pushUndo('Wishlist changed', async () => { await H.writeDoc('wish', { items: before }); }); return items; };

  // ---- nightly and weekly check-ins ----
  const trackDoc = async () => { const recs = await store.query('skinTracking', []); const log = {}; for (const r of recs) log[r.id] = { ...(r.fields ? JSON.parse(r.fields) : {}) }; return log; };
  out.tracking = trackDoc;
  out.saveNight = async ({ date = today(), vals = {}, overall = '', reactions = [], observation = '', spots = null }) => {
    const log = await trackDoc(), before = clone(log[date]); T.trackSave(log, date, vals, overall, reactions, observation, instant(now()));
    const fields = JSON.stringify(log[date]), ex = await store.get({ kind: 'skinTracking', id: date });
    if (ex) await store.update({ kind: 'skinTracking', id: date }, { date, fields }); else await store.create('skinTracking', { date, fields }, { id: date });
    if (spots != null) await out.addCheckin({ date, kind: 'pimples', value: Number(spots) });
    emit('skin.nightSaved', { date });
    H.pushUndo('Check-in saved', async () => { if (before) await store.update({ kind: 'skinTracking', id: date }, { date, fields: JSON.stringify(before) }); else await store.hardDelete({ kind: 'skinTracking', id: date }); });
    return { record: log[date], concerning: T.concerning(log[date].reactions || []) };
  };
  // one count per kind per day: a second save the same day changes it (the + and - buttons)
  out.addCheckin = async ({ date = today(), kind, value }) => {
    const ex = (await store.query('skinCheckins', [['date', '==', date]])).find((c) => c.kind === kind);
    if (ex) { await store.update({ kind: 'skinCheckins', id: ex.id }, { value: Number(value) }); return ex; }
    return store.create('skinCheckins', { date, kind, value: Number(value) });
  };
  // the night as the widget shows it: feel, spots, reactions, note, photos taken (a change saves at once; one Undo)
  const emptyNight = () => ({ feel: '', spots: 0, react: [], note: '', photos: false, saved: false });
  out.night = async (date = today()) => {
    const rec = (await trackDoc())[date], spot = (await out.checkins('pimples')).find((c) => c.date === date), o = emptyNight();
    if (rec) { o.feel = rec.overall || ''; o.react = rec.reactions || []; o.note = rec.observation || ''; o.photos = rec.photos === '1'; o.saved = !!rec.savedAt; }
    if (spot) o.spots = Number(spot.value) || 0; else { const prev = (await out.checkins('pimples')).filter((c) => c.date < date).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; o.spots = prev ? Number(prev.value) : 0; o.carried = !!prev; }
    return o;
  };
  out.patchNight = async (date, patch) => {
    const log = await trackDoc(), before = clone(log[date]) || null, rec = log[date] || {};
    if ('feel' in patch) { if (patch.feel) rec.overall = patch.feel; else delete rec.overall; }
    if ('react' in patch) rec.reactions = patch.react; if ('note' in patch) rec.observation = patch.note; if ('photos' in patch) rec.photos = patch.photos ? '1' : '0';
    rec.reactions = rec.reactions || []; rec.savedAt = instant(now()); const fields = JSON.stringify(rec), ex = await store.get({ kind: 'skinTracking', id: date });
    if (ex) await store.update({ kind: 'skinTracking', id: date }, { date, fields }); else await store.create('skinTracking', { date, fields }, { id: date });
    let prevSpots; if ('spots' in patch) { const c = (await out.checkins('pimples')).find((x) => x.date === date); prevSpots = c ? c.value : null; await out.addCheckin({ date, kind: 'pimples', value: Math.max(0, Number(patch.spots) || 0) }); }
    emit('skin.nightSaved', { date });
    H.pushUndo('Check-in saved', async () => { if (before) await store.update({ kind: 'skinTracking', id: date }, { date, fields: JSON.stringify(before) }); else await store.hardDelete({ kind: 'skinTracking', id: date }); if ('spots' in patch && prevSpots != null) await out.addCheckin({ date, kind: 'pimples', value: prevSpots }); });
    return { record: rec, concerning: T.concerning(rec.reactions || []) };
  };
  out.checkins = (kind) => store.query('skinCheckins', kind ? [['kind', '==', kind]] : []);
  out.weeklyDraft = async (date = today()) => {
    await H.ensure(); const s = await E.stats(date), ck = (await out.checkins('pimples')).sort((a, b) => (a.date < b.date ? -1 : 1)), log = await trackDoc(), from = addDays(date, -6), feels = Object.keys(log).filter((k) => k >= from && k <= date).map((k) => log[k].overall).filter(Boolean);
    const week = ck.filter((c) => c.date >= from), last = ck.filter((c) => c.date < from).pop(), days = s.heat.filter((h) => h.date >= from && h.total > 0);
    return { text: T.weeklyDraft({ doneDays: days.filter((h) => h.pct >= 100).length, plannedDays: days.length, feels: { better: feels.filter((f) => f === 'better').length, worse: feels.filter((f) => f === 'worse').length }, spots: week.length ? week[week.length - 1].value : null, lastSpots: last ? last.value : null, missed: [] }),
      done: days.filter((h) => h.pct >= 100).length, planned: days.length, better: feels.filter((f) => f === 'better').length, nights: feels.length, spots: week.length ? week[week.length - 1].value : 0, lastSpots: last ? last.value : null };
  };
  out.saveWeekly = async (date, w) => {
    const rec = await store.get({ kind: 'skinReviews', id: 'weekly' }), all = rec && rec.json ? JSON.parse(rec.json) : {}; T.saveWeekly(all, date, { ...w, savedAt: instant(now()) }); const json = JSON.stringify(all);
    if (rec) await store.update({ kind: 'skinReviews', id: 'weekly' }, { json }); else await store.create('skinReviews', { json }, { id: 'weekly' });
    // a count the person set in the weekly check-in is also that day's spot count (the live "Log today"), so the chart and next week see it
    let prev; if (w.counted) { const c = (await out.checkins('pimples')).find((x) => x.date === date); prev = c ? c.value : null; await out.addCheckin({ date, kind: 'pimples', value: Number(w.spots) || 0 }); }
    H.pushUndo('Weekly check-in saved', async () => { await store.update({ kind: 'skinReviews', id: 'weekly' }, { json: (rec && rec.json) || '{}' }); if (w.counted && prev != null) await out.addCheckin({ date, kind: 'pimples', value: prev }); });
    emit('skin.reviewSaved', { kind: 'weekly', period: T.weekKey(date) }); return all[T.weekKey(date)];
  };
  out.weekly = async (date = today()) => (await out.reviews())[T.weekKey(date)] || null;
  out.reviews = async () => { const rec = await store.get({ kind: 'skinReviews', id: 'weekly' }); return rec && rec.json ? JSON.parse(rec.json) : {}; };

  // ---- the vault and the photos ----
  // the vault's cryptography and the photo module load when a vault or a photo is first asked for, not with the app
  const V = () => import('./vault.js');
  const keyStore = (given, name) => { let k = given || null; const get = async () => (k = k || (await V()).idbKeystore(name + '.' + uid())); return { get: async () => (await get()).get(), set: async (x) => (await get()).set(x), clear: async () => (await get()).clear() }; };
  // the key; Lock removes it
  const ks = keyStore(d.keystore, 'skin.vault.key'), vault = { _key: null, key: () => vault._key };
  // The spare lets an unlocked vault make a new recovery key when the old one is lost. It is held in this variable only, never in any storage, so a reload or closing the
  // app drops it. It is also dropped by Lock, by sign-out, and once the app has been hidden for 15 minutes.
  let held = null, hiddenAt = 0, hiddenTimer = null;
  const drop = () => { held = null; pending = null; };
  const page = d.page || globalThis.document, AWAY = 15 * 60000, away = () => hiddenAt && now() - hiddenAt >= AWAY;
  if (page && page.addEventListener) page.addEventListener('visibilitychange', () => {
    clearTimeout(hiddenTimer);
    if (page.visibilityState === 'hidden') { hiddenAt = now(); hiddenTimer = setTimeout(drop, AWAY); if (hiddenTimer && hiddenTimer.unref) hiddenTimer.unref(); } else { if (away()) drop(); hiddenAt = 0; }   // the clock too: a sleeping tab's timer may not run
  });
  if (bus && bus.on) bus.on('session.changed', (e) => { const who = e && e.data && e.data.uid; if (!who || (held && held.uid !== who)) drop(); });
  // The vault record (the locked key and its salt) lives in the private, never-shared kind `skinVault`. A record from the old place (skinPlan/vault) is copied over on first
  // read; the copy leaves the old one where it was (the rules keep a partner out of both). Only a confirmed new recovery key removes the old copy, or the old key would still work on it.
  const VK = { kind: 'skinVault', id: 'vault' };
  const vaultDoc = async () => {
    const r = await store.get(VK); if (r && r.json) return JSON.parse(r.json);
    const old = await H.readDoc('vault'); if (old) await store.create('skinVault', { json: JSON.stringify(old) }, { id: 'vault' });
    return old;
  };
  let pending = null;      // a new recovery key that was shown but not yet confirmed: held in memory only, so until then the old key is the one that works
  out.vaultState = async () => { const doc = await vaultDoc(); if (!doc) return 'none'; vault._key = vault._key || (await ks.get()); return vault._key ? 'open' : 'locked'; };
  // set up: returns the recovery key ONCE, to show and make the person confirm; the device keeps a non-extractable key
  out.vaultCreate = async () => { if (await vaultDoc()) return { ok: false, say: 'You already have a vault.' }; const v = await (await V()).setUpVault(); await store.create('skinVault', { json: JSON.stringify(v.doc) }, { id: 'vault' }); await ks.set(v.key); held = { uid: uid(), x: v.spare }; vault._key = v.key; return { ok: true, recovery: v.recovery }; };
  out.vaultUnlock = async (recoveryText) => { const doc = await vaultDoc(); if (!doc) return { ok: false, say: 'There is no vault yet.' }; const k = await (await V()).openVault(doc, recoveryText, (x) => { held = { uid: uid(), x }; }); if (!k) return { ok: false, say: 'That key does not open the vault. Check each group of four.' }; await ks.set(k); vault._key = k; return { ok: true }; };
  out.vaultLock = async () => { drop(); vault._key = null; await ks.clear(); };
  // New recovery key, in two steps. Step 1 makes the new key and returns it to be shown; nothing is written. It needs EITHER the current key, or (vault unlocked on this
  // device) a fresh sign-in, so a lost key can be replaced. Step 2 (the person says they saved it) writes it, and only then does the old key stop working. Photos do not change.
  const spare = async () => { if (away()) drop(); const doc = await vaultDoc(), x = vault._key && held && held.uid === uid() ? held.x : null; return doc && x && x.vid === doc.vid ? { doc, x } : null; };
  out.vaultCanRekey = async () => !!(io.reauth && (await spare()));
  const hold = (doc, r) => { pending = { doc: r.doc, from: doc.wrapped }; return { ok: true, recovery: r.recovery }; };
  out.vaultNewKey = async (oldRecovery) => {
    pending = null; const doc = await vaultDoc(), r = doc && (await (await V()).rotateRecovery(doc, oldRecovery)); if (!r) return { ok: false, say: 'That key does not open the vault. Check each group of four.' };
    return hold(doc, r);
  };
  out.vaultNewKeyHere = async (password) => {
    pending = null; const s = io.reauth && (await spare()); if (!s) return { ok: false, say: 'Type your current recovery key instead.' };
    try { await io.reauth(password); } catch { return { ok: false, say: 'Sign-in failed. Check your password and connection.' }; }
    const r = await (await V()).rotateFromSpare(s.doc, s.x); return r ? hold(s.doc, r) : { ok: false, say: 'Lock your photos, unlock them and try again.' };
  };
  out.vaultNewKeyConfirm = async () => {
    if (!pending) return { ok: false, say: 'Make a new key first.' };
    const cur = await vaultDoc(); if (!cur || cur.wrapped !== pending.from) { pending = null; return { ok: false, say: 'The vault changed on another device. Make a new key again.' }; }
    await store.update(VK, { json: JSON.stringify(pending.doc) }); pending = null;
    try { await store.hardDelete({ kind: 'skinPlan', id: 'vault' }); } catch { /* no old copy */ }
    return { ok: true };
  };
  out.vaultNewKeyCancel = () => { pending = null; };
  const photosKind = d.kindInfo && (() => { try { return d.kindInfo('skinPhotos') ? 'skinPhotos' : 'skinPlan'; } catch { return 'skinPlan'; } })();
  let made = null; const photoMod = () => (made = made || import('./photos.js').then((p) => p.createPhotos({ store, vault, storage: d.storage, kv, today, now, uid, kind: photosKind })));
  out.photos = d.storage ? Object.fromEntries(['add', 'flush', 'pending', 'list', 'trash', 'image', 'thumbnail', 'remove', 'restore', 'purge', 'deleteAll', 'backupWarning', 'nudgeDue', 'defaultPair'].map((k) => [k, async (...a) => (await photoMod())[k](...a)])) : null;
  out.photosKind = photosKind;
  // the monthly nudge and the backup warning are the photo module's own; the AI compare asks every time and never runs without the toggle
  out.compare = async ({ beforeId, afterId, confirmed }) => {
    if (!d.services || !out.photos) return { ok: false, code: 'not_configured' };
    let [a, b] = await Promise.all([out.photos.image(beforeId), out.photos.image(afterId)]);
    if (d.crop) [a, b] = await Promise.all([d.crop(a), d.crop(b)]);       // only the face area leaves the phone
    const list = await out.photos.list(), bm = list.find((p) => p.id === beforeId), am = list.find((p) => p.id === afterId);
    const { b64 } = await V(), enc = (x) => b64(x);
    return d.services.compare({ before: { image: enc(a), date: bm && bm.date }, after: { image: enc(b), date: am && am.date }, confirmed });
  };

  // AI description of ONE photo: decrypted here, cut down to the face area on the device, sent only with a yes for this call. Nothing is stored.
  out.faceImage = async (id) => { const bytes = await out.photos.image(id); return d.crop ? d.crop(bytes) : bytes; };
  out.face = async ({ id, confirmed }) => {
    if (!d.services || !out.photos || !d.crop) return { ok: false, code: 'not_configured' };      // never the whole photo
    const meta = (await out.photos.list()).find((p) => p.id === id); if (!meta) return { ok: false, code: 'not_found' };
    const { b64 } = await V(), bytes = await out.faceImage(id);
    return d.services.face({ image: b64(bytes), mime: 'image/jpeg', date: meta.date, confirmed });
  };

  // routine buddy (row 19): streak and done-today only, read through the store's permit
  out.buddy = createBuddy({ store, today, me: uid, other: d.io.partner || (() => null) });

  // ---- insights: improving, new product, routine, and the trigger finder ----
  out.insights = async (external = {}) => {
    await H.ensure(); const s = H.memo.settings, rec = { skinCheckins: await out.checkins(), skinProducts: H.memo.products.filter((p) => !p.deleted), skinDone: await store.query('skinDone', [['date', '>=', addDays(today(), -60)]]) };
    const I = await import('./insights.js'), res = I.run(rec, external, today(), { cycle: !!s.cycle && !!s.cycleConsentAt }); return { cards: res, trigger: I.trigger(res) };
  };

  // what is missing in the routine (rules from the kinds of steps; no brands), and the tips for the moment
  out.missing = async () => { await H.ensure(); return d.whatsMissing(await E.sections(today()), E.table()); };
  out.tips = (when) => E.Tips.tipsFor(when);
  out.setCycle = async (on) => E.setSettings(on ? { cycle: true, cycleConsentAt: instant(now()) } : { cycle: false, cycleConsentAt: null });
  // ---- backup, trash, delete everything ----
  out.exportBackup = async () => { await H.ensure(); const done = await store.query('skinDone', []); return E.B.exportBackup({ plan: H.memo.plan, settings: H.memo.settings, products: H.memo.products.filter((p) => !p.deleted), ledger: H.memo.ledger, tracking: await trackDoc(), checkins: await out.checkins(), reviews: await out.reviews(), monthly: await E.monthReviews(), done, photosIndex: null, now: instant(now()) }); };
  out.importBackup = async (text) => {
    const p = E.B.parseBackup(text); if (!p.ok) return p; await H.ensure();
    if (p.kind === 'new') { const j = p.data; await E.savePlan(j.plan, 'Backup restored'); for (const pr of j.products || []) { const { id, ...rest } = pr; await store.create('skinProducts', clean(rest)); } for (const c of j.checkins || []) await out.addCheckin(c); for (const [k, r] of Object.entries(j.monthly || {})) await E.saveMonth(k, r); await E.reload(); return { ok: true, kind: 'new' }; }
    const o = E.B.fromOld(p.data); for (const pr of o.products) { const cap = pr.capacity; await store.create('skinProducts', { name: pr.name, capacity: cap, remaining: Math.min(cap, pr.remaining), refills: pr.refills, classes: [], ingredients: [], startDate: o.start || today() }); }
    for (const c of o.checkins) await out.addCheckin(c); for (const r of o.reviews.month) await E.saveMonth(r.key, r);
    for (const m of o.milestones) { if ((await E.milestones()).some((x) => x.done && x.date === m.date && x.text === m.text)) continue; const r = await E.addMilestone(m); if (r.ok) await E.tickMilestone(r.id, true); } await E.reload(); return { ok: true, kind: 'old', skipped: o.skipped };
  };
  // delete everything the app holds about skin, photos and files included (the privacy promise); returns counts
  out.deleteAll = async () => {
    // what was shared first, while it can still be found; offline it stays listed under Community > Mine
    const shared = E.community ? await E.community.removeAll() : null;
    let n = 0; for (const k of ['skinDone', 'skinProducts', 'skinCheckins', 'skinTracking', 'skinReviews']) for (const r of await store.query(k, [], { includeDeleted: true })) { await store.hardDelete({ kind: k, id: r.id }); n++; }
    const photos = out.photos ? await out.photos.deleteAll() : { removed: 0 }; for (const id of ['plan', 'settings', 'ledger', 'over', 'vault', 'wish', 'buddy']) { try { await store.hardDelete({ kind: 'skinPlan', id }); } catch { /* none */ } }
    try { await store.hardDelete(VK); } catch { /* none */ } pending = null;
    await ks.clear(); drop(); vault._key = null; H.memo.plan = null; return { records: n, photos: photos.removed, ...(shared && !shared.ok ? { say: shared.say } : {}) };
  };
  // the trash holds removed products for 30 days
  out.trash = async () => (await store.query('skinProducts', [], { includeDeleted: true })).filter((p) => p.deleted);
  out.restoreProduct = async (id) => { await store.restore({ kind: 'skinProducts', id }); await E.reload(); };
  // the partner sees a small allow-listed summary, only at the level the owner chose ('none' by default); photos and notes are never in it
  out.partnerView = async () => { await H.ensure(); const s = await E.stats(), day = await E.day(); return E.Sh.partnerView(H.memo.settings.partnerLevel, { streak: s.streak, doneToday: day.completion.total > 0 && day.completion.pct === 100, sections: day.sections, products: H.memo.products }); };
  // what a clinician gets, as plain data: the link seals it, the PDF prints it
  out.report = async ({ photoIds = [], includeMedicated = false } = {}) => {
    await H.ensure(); const p = out.photos, picked = [];
    for (const id of photoIds) { const m = (await p.list()).find((x) => x.id === id), b = await p.image(id); if (m && b) picked.push({ date: m.date, angle: m.angle, bytes: b }); }
    return E.Sh.bundleOf({ routine: (H.memo.plan.routines || []).map((r) => ({ name: r.name, steps: r.steps.map((x) => ({ name: x.name, amount: x.amount, freqLabel: E.R.freqLabel(x) })) })), products: H.memo.products.filter((x) => !x.deleted), trend: (await out.checkins('pimples')).map((c) => ({ date: c.date, value: c.value })), photos: picked, includeMedicated, generatedOn: today() });
  };
  out.clinicianLink = async (pick) => (d.services ? E.Sh.createClinicianLink({ services: d.services, bundle: await out.report(pick) }) : { ok: false, code: 'not_configured' });
  return out;
}
