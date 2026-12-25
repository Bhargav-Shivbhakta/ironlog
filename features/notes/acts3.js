// What the later controls do: mic, suggestions, voice notes, drawing, places, price and photo, shared text, trips, recipes, stock and group members.
import { toast } from '../../core/ui/toast.js';
import { esc } from './html2.js';
import * as D from './device.js';
import { watchPlaces } from './places.js';
import { pathOf } from '../../engines/notes/smart.js';

const P = (v) => String(v).split('|');
export function makeActs3(ctx) {
  const E = ctx.engine, show = (t, s) => ctx.show(t, s), sh = () => ctx.sheet(), el = () => ctx.sheetEl();
  const again = (o = {}) => show(sh().type, { ...sh(), ...o });
  const here = (type, id) => { const S = sh(); return !!S && S.type === type && (id === undefined || S.id === id); };
  const warn = (m) => toast({ message: m, kind: 'error' });
  const places = watchPlaces(ctx); ctx.places = places;
  // ---- mic: the words go into the box next to it; the person checks them and adds (nothing is added by voice alone) ----
  let hearing = null;
  const stopHearing = () => { if (hearing) { hearing.stop(); hearing = null; } };
  const mic = async (v, t) => {
    if (hearing) { stopHearing(); return; }
    const form = t.closest('form'), input = form && form.querySelector('[name="q"]'); if (!input) return;
    const off = () => { t.setAttribute('aria-pressed', 'false'); hearing = null; }, put = (s) => { input.value = s; };
    const done = (said, why) => { off(); if (why) warn(why); else if (said) { put(said); input.focus(); input.dispatchEvent(new Event('input', { bubbles: true })); } };
    if (D.speechCtor()) { hearing = D.listen({ onText: put, onEnd: done }); if (!hearing) return warn(D.NO_SPEECH); t.setAttribute('aria-pressed', 'true'); return; }
    // no speech in the browser: record, and let the server write it down when that helper is on
    if (!E.services().voice.on || !D.canRecord()) return warn(D.NO_SPEECH);
    const r = await D.record(); if (!r.ok) return warn(r.message); t.setAttribute('aria-pressed', 'true');
    hearing = { stop: async () => { off(); const a = await r.stop(), x = await E.listen({ audio: await D.b64(a.blob), mime: a.type }); done(x.ok ? x.text : '', x.ok ? '' : x.message); } };
  };
  // ---- suggestions while typing (from your own history) ----
  const sug = (listId, text) => (String(text).trim().length ? E.typeAhead(text, listId) : []);
  const A = {
    'nt.mic': mic,
    'nt.sug.in': (v, t) => { const box = t.closest('.sheet-body,.ned-in').querySelector('[data-sug]'); if (!box) return; const l = sug(v, t.value); box.innerHTML = l.map((x) => `<button type="button" class="chip" data-act="nt.sugpick|${esc(v)}|${esc(x)}">+ ${esc(x)}</button>`).join(''); box.hidden = !l.length; },
    'nt.sugpick': async (v, t) => { const [id, ...rest] = P(v), box = t.closest('.sheet-body,.ned-in'), input = box.querySelector('[data-key="add"]'), r = await ctx.run(E.addItems(id, rest.join('|'))); if (r) { if (input) input.value = ''; await show('note', { ...sh() }); const i = el().querySelector('[data-key="add"]'); if (i) i.focus(); } },
    // ---- voice note ----
    'nt.vstart': async (v) => { const r = await D.record(); if (!r.ok) return again({ msg: r.message }); ctx.recorder = r; r.heard = '';
      if (D.speechCtor()) r.ear = D.listen({ onText: (s) => { r.heard = s; }, onEnd: () => {} }); await again({ rec: true, msg: '', heard: '' }); },
    'nt.vcancel': () => { const r = ctx.recorder; ctx.recorder = null; if (r) { if (r.ear) r.ear.stop(); r.cancel(); } return again({ rec: false }); },
    'nt.vstop': async (v) => { const r = ctx.recorder; if (!r) return again({ rec: false }); ctx.recorder = null; if (r.ear) r.ear.stop(); const a = await r.stop();
      let text = r.heard, msg = '';
      if (!text && E.services().voice.on) { const x = await E.listen({ audio: await D.b64(a.blob), mime: a.type }); if (x.ok) text = x.text; else msg = x.message + (x.fallback ? ' ' + x.fallback : ''); }
      if (!text && !msg) msg = 'Kept the recording. No words were written down: this browser cannot, and voice by the server is off.';
      const key = v + ':' + Date.now().toString(36); let kept = true; try { await D.media.put(key, a.blob); } catch { kept = false; msg = 'The recording could not be kept on this device. ' + msg; }
      if (kept || text) await ctx.run(E.addVoice(v, { key: kept ? key : null, secs: a.secs, text }), { noSheet: true }); if (here('voice', v)) await show('voice', { id: v, rec: false, heard: text, msg }); },
    'nt.vplay': async (v) => { const [, key] = P(v), blob = await D.media.get(key), a = el().querySelector('.nt-audio'); if (!blob || !a) return again({ msg: 'This recording is on the phone that made it.' }); if (a.src) URL.revokeObjectURL(a.src); a.src = URL.createObjectURL(blob); a.hidden = false; a.play().catch(() => {}); },
    'nt.vdel': async (v) => { const [id, key] = P(v); await ctx.run(E.removeVoice(id, key), { noSheet: true }); await show('voice', { id }); },   // the sound file stays until the note is gone, so Undo can bring it back
    // ---- drawing ----
    'nt.draw': (v) => { const h = E.headOf(v), d = h && h.drawing; return show('draw', { id: v, strokes: d ? d.s.map((k) => ({ ...k, p: k.p.slice() })) : [], redo: [], ink: 'ink', pen: 3 }).then(bindDraw); },
    'nt.ink': (v) => { sh().ink = v; mark('ink|', v); }, 'nt.pen': (v) => { sh().pen = +v; mark('pen|', v); },
    'nt.dundo': () => { const S = sh(); if (S.strokes.length) { S.redo.push(S.strokes.pop()); paint(); } }, 'nt.dredo': () => { const S = sh(); if (S.redo.length) { S.strokes.push(S.redo.pop()); paint(); } },
    'nt.dclear': () => { const S = sh(); S.redo = S.strokes.slice().reverse().concat(S.redo); S.strokes = []; paint(); },
    'nt.dsave': async (v) => { const S = sh(), r = await ctx.run(E.setDrawing(v, S.strokes.length ? { w: 320, h: 320, s: S.strokes } : null), { noSheet: true }); if (r) await show('note', { id: v }); },
    // ---- a place ----
    'nt.plname.in': (v, t) => { sh().name = t.value; }, 'nt.plon': (v) => again({ on: v }), 'nt.plrad': (v) => again({ radius: +v }),
    'nt.plhere': async (v) => { await again({ msg: 'Finding where you are...' }); const p = await D.position(); if (!here('place', v)) return; if (!p.ok) return again({ msg: p.message }); await savePlace(v, p); },
    'nt.plsave': (v) => { const h = E.headOf(v); return h && h.place ? savePlace(v, h.place) : null; },
    'nt.ploff': async (v) => { await ctx.run(E.setPlace(v, null), { noSheet: true }); places.sync(); await again({ msg: '' }); },
    // ---- price and photo of one item ----
    'nt.ipic': (v) => { const [l, i] = P(v); return show('pic', { id: l, item: i }); },
    'nt.price': async (v, t) => { const [l, i] = P(v); const r = await ctx.run(E.setPrice(l, i, t.querySelector('[name="q"]').value), { noSheet: true }); if (r) await show('note', { id: l }); },
    'nt.picfile.chg': async (v, t) => { const [l, i] = P(v), f = t.files[0]; if (!f) return; let d = null; try { d = await D.thumb(f); } catch { /* not a picture */ } if (!d) return again({ msg: 'That picture could not be read.' }); await ctx.run(E.setPic(l, i, d), { noSheet: true }); await show('pic', { id: l, item: i }); },
    'nt.picdel': async (v) => { const [l, i] = P(v); await ctx.run(E.setPic(l, i, null), { noSheet: true }); await show('pic', { id: l, item: i }); },
    'nt.stock': (v) => ctx.run(E.stockNow(v)),
    // ---- shared from another app ----
    'nt.shsave': async (v) => { const [as, into] = P(v), S = sh(), pic = as === 'note' ? S.share.image : null, store = pic ? E.services().storage : null, full = !!(store && store.on && store.ready);
      // a picture with file storage off: a small copy travels inside a checklist row, so it is kept without any server (one step, one Undo)
      let small = null; if (pic && !full) { small = await D.thumb(pic).catch(() => null); if (!small) return ctx.say('That picture could not be read.', null, { kind: 'error' }); }
      const r = await ctx.run(E.saveShared(S.share, as, into, small), { noSheet: true }); if (!r) return; const id = into || r.ids.find((x) => E.headOf(x)); ctx.UI.cur = id; await show('note', { id });
      if (full) { const a = await E.attach(id, { name: 'shared.' + (pic.type.split('/')[1] || 'jpg'), type: pic.type, size: pic.size, bytes: new Uint8Array(await pic.arrayBuffer()) }); if (!a.ok) ctx.say('The note is saved, but not the picture. ' + (a.message || ''), null, { kind: 'error' }); }
      else if (small) ctx.say('Saved with a small copy of the picture', r.undo); },
    // the share goes on to Grocery's own screen for shared things (a picture waits in the cache for it)
    'nt.shgrocery': async () => { const s = sh().share || {}, q = new URLSearchParams({ shared: '1' }); for (const k of ['title', 'text', 'url']) if (s[k]) q.set(k, s[k]);
      if (s.image) { if (s.title === 'Shared photo') q.delete('title'); if (await (await import('../share-image.js')).keepShared(s.image)) q.set('photo', '1'); }
      location.assign('grocery/#grocery?' + q); },
    // the words go on to To-Do, which shows them as a task to check before it is added (features/todo/register.js reads todoshare)
    'nt.shtodo': () => { const s = sh().share || {}, q = new URLSearchParams({ todoshare: '1' }); for (const k of ['title', 'text', 'url']) if (s[k] && !(k === 'title' && s.image && s[k] === 'Shared photo')) q.set(k, s[k].slice(0, 4000));
      location.assign('todo/#todo?' + q); },
    // ---- trips and recipes ----
    'nt.trips': async () => { ctx.closeMenu(); await show('from', { what: 'trip', trips: await E.comingTrips() }); },
    'nt.pack': async (v) => { const r = await ctx.run(E.packFor(v), { noSheet: true }); if (r) { const id = r.ids.find((x) => E.headOf(x)); ctx.UI.cur = id; await show('note', { id }); } },
    'nt.recipe': async (v) => show('from', { what: 'recipe', id: v, recipes: await E.recipes() }),
    'nt.rcpick': async (v) => { const S = sh(), r = (S.recipes || []).find((x) => x.id === v), lines = await E.recipePreview(S.id, v); await show('from', { ...S, recipe: v, recipeName: r ? r.name : 'Recipe', lines }); },
    'nt.rcback': () => again({ lines: null, recipe: null }),
    'nt.rcadd': async (v) => { const [l, r] = P(v), x = await ctx.run(E.addFromRecipe(l, r), { noSheet: true }); if (x) await show('note', { id: l }); },
    // ---- group members ----
    'nt.members': async (v) => { const S = sh(); await show('share', { id: S.id, cid: v, members: await E.circleMembers(v), me: ctx.V().me, msg: '' }); },
    'nt.mrole': async (v) => { const [cid, uid, role] = P(v), was = (sh().members || []).find((m) => m.uid === uid), old = was && was.role, again = async (msg = '') => show('share', { ...sh(), members: await E.circleMembers(cid), msg }), r = await E.circleRole(cid, uid, role);
      await again(r.ok ? '' : r.message); if (r.ok && old && old !== role) ctx.say('Role changed', async () => { const b = await E.circleRole(cid, uid, old); await again(b.ok ? '' : b.message); }); },
    'nt.mremove': async (v) => { const [cid, uid] = P(v), S = sh(); if (S.sure !== uid) return show('share', { ...S, sure: uid }); const r = await E.circleRemove(cid, uid); await show('share', { ...S, sure: null, members: await E.circleMembers(cid), msg: r.ok ? 'Removed.' : r.message }); },
    'nt.inviteas': async (v) => { const [cid, role] = P(v), r = await E.circleInvite(cid, role); await show('share', { ...sh(), code: r.ok ? r.code : '', msg: r.ok ? '' : r.message }); },
  };
  async function savePlace(id, at) { const S = sh(), h = E.headOf(id), old = (h && h.place) || {}; const r = await ctx.run(E.setPlace(id, { name: S.name != null ? S.name : old.name, lat: at.lat, lng: at.lng, on: S.on || old.on, radius: S.radius || old.radius }), { noSheet: true });
    if (r) { places.sync(); await show('place', { id }); } }
  const mark = (prefix, v) => { for (const b of el().querySelectorAll(`[data-act^="nt.${prefix}"]`)) b.setAttribute('aria-checked', String(b.dataset.act === 'nt.' + prefix + v)); };
  // the pen: strokes are kept as points on a 320 x 320 page whatever size the canvas has on screen
  function paint() { const c = el() && el().querySelector('.nt-canvas'); if (!c) return; const g = c.getContext('2d'), k = c.width / 320, css = getComputedStyle(c); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 320, 320); g.lineCap = g.lineJoin = 'round';
    for (const s of sh().strokes) { g.strokeStyle = css.getPropertyValue('--nt-ink-' + s.c).trim() || css.color; g.lineWidth = s.w; g.stroke(new Path2D(pathOf(s.p))); } }
  function bindDraw() {
    const c = el() && el().querySelector('.nt-canvas'); if (!c || c.dataset.bound) return paint(); c.dataset.bound = '1'; const px = Math.round((c.clientWidth || 320) * Math.min(2, window.devicePixelRatio || 1)); c.width = c.height = px;
    let cur = null; const at = (e) => { const r = c.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 320), Math.round(((e.clientY - r.top) / r.height) * 320)]; };
    c.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { /* fine */ } const S = sh(); cur = { c: S.ink || 'ink', w: S.pen || 3, p: at(e) }; S.strokes.push(cur); S.redo = []; paint(); });
    c.addEventListener('pointermove', (e) => { if (!cur) return; const [x, y] = at(e), n = cur.p.length; if (Math.abs(x - cur.p[n - 2]) + Math.abs(y - cur.p[n - 1]) < 2) return; cur.p.push(x, y); paint(); });
    for (const ev of ['pointerup', 'pointercancel']) c.addEventListener(ev, () => { cur = null; });
    paint();
  }
  ctx.bindDraw = bindDraw; ctx.stopMedia = () => { stopHearing(); if (ctx.recorder) { ctx.recorder.cancel(); if (ctx.recorder.ear) ctx.recorder.ear.stop(); ctx.recorder = null; } };
  return A;
}
