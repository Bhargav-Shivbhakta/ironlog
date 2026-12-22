// The app screens' state and actions (design/skin-10.html): tabs, the day's changes (Accept / Why?), the routine player, add a product with its clash note, the shelf,
// the photo vault, compare, insights. Built on the model; every action returns {msg, undo?} like the widget's.
import { addDays } from '../../engines/time/civil.js';
import { progressActions } from './model-progress.js';

export const TABS = [['today', 'Today', 'house'], ['shelf', 'Shelf', 'package'], ['photos', 'Photos', 'camera'], ['insights', 'Insights', 'lightbulb']];
export const emptyDraft = (today) => ({ name: '', size: '', capacity: 60, opened: today, pao: 6, remind: true, section: null, mySlot: 'pm', freq: null, scanned: false });

// deps: {model, services?, training?: {state(date) -> {sessions, planStatus}}, external?: () => insight inputs from other apps, toast?}
export function createApp({ model: m, services = null, training = null, external = async () => ({}) }) {
  const E = m.E, A = { tab: 'today', why: new Set(), prop: [], vault: 'none', photos: [], cards: null, draft: null, clash: null, player: null, cmp: { mode: 'side', a: null, b: null, p: 50, notes: null, asking: false }, key: null, weather: null, trainingDay: null, filter: 'all', photoErr: null };
  const set = (patch) => Object.assign(A, patch);
  async function loadAdapt() {
    const st = await E.settings(); A.weather = null; A.trainingDay = null;
    if (services && st.place) { const w = await services.weather(st.place, m.today()); A.weather = w.ok ? w.weather : null; A.weatherErr = w.ok ? null : w; }
    if (training) { const d = await training.state(m.today()); A.trainingDay = E.A.trainingState({ sessions: d.sessions || [], planStatus: d.planStatus || null }); }
    A.prop = await E.proposals(m.today(), { weather: A.weather, training: A.trainingDay });
  }
  async function loadPhotos() {
    A.vault = await E.vaultState(); A.photos = []; if (A.vault !== 'open' || !E.photos) return;
    try { const list = await E.photos.list(); for (const p of list) p.thumb = await E.photos.thumbnail(p.id).catch(() => null); A.photos = list; A.nudge = await E.photos.nudgeDue(); A.backup = await E.photos.backupWarning(); } catch (e) { A.photoErr = e; }
  }
  const PG = progressActions({ E, m, A, say: (...a) => say(...a) });
  const loadProgress = PG.load;
  const load = async (tab) => { if (tab) A.tab = tab; await Promise.all([loadAdapt(), loadPhotos()]); if (A.tab === 'insights' || !A.cards) A.cards = await E.insights(await external()); A.missing = await E.missing(); A.settings = await E.settings(); await loadProgress(); return A; };
  const say = (msg, undo, extra) => ({ msg, undo: undo || null, noUndo: !undo, ...extra });
  const act = {
    tab: async (v) => { A.tab = v; A.lprod = null; await load(); return null; },
    why: (id) => { A.why.has(id) ? A.why.delete(id) : A.why.add(id); return null; },
    async accept(id) { const p = A.prop.find((x) => x.id === id); if (!p) return null; await E.accept(m.today(), p); await m.load(); await loadAdapt(); return say(p.text + ' · added to today', async () => { await E.undo(); await m.load(); await loadAdapt(); }); },
    async decline(id) { const p = A.prop.find((x) => x.id === id); if (!p) return null; await E.decline(m.today(), p); await loadAdapt(); return say('Not today: ' + p.text, async () => { await E.undo(); await loadAdapt(); }); },
    async declineall() { const list = A.prop.slice(); if (!list.length) return null; for (const p of list) await E.decline(m.today(), p); await loadAdapt(); return say('Left as it was', async () => { for (const _ of list) await E.undo(); await loadAdapt(); }); },
    // the routine player: one big step at a time, the timer moves on by itself
    async play(key) { const s = m.section(key); if (!s) return null; const due = s.steps.filter((x) => x.due); A.player = { key, i: Math.max(0, due.findIndex((x) => !x.done)), run: true, left: null, end: null }; setTimer(); return null; },
    async next() { const P = A.player; if (!P) return null; const s = m.section(P.key), due = s.steps.filter((x) => x.due), cur = due[P.i]; if (cur && !cur.done) await m.act.tick(cur.id + '~0'); const nx = due.findIndex((x, i) => i > P.i && !m.section(P.key).steps.find((y) => y.id === x.id).done); if (nx < 0) { A.player = null; return say(s.name + ' done · ' + m.S.stats.streakShown + '-day streak', null); } P.i = nx; P.run = true; setTimer(); return null; },
    pause: () => { const P = A.player; if (!P) return null; if (P.run) { P.left = left(); P.run = false; } else { P.end = m.now() + P.left * 1000; P.run = true; } return null; },
    stop: () => { A.player = null; return null; },
    // add a product
    draft: (key) => { A.draft = emptyDraft(m.today()); A.clash = null; const s = key && m.secs().find((x) => x.key === key); if (s) Object.assign(A.draft, { section: s.key, mySlot: s.slot }); return null; },
    async dset(f, v) { A.draft[f] = f === 'capacity' || f === 'pao' ? Math.max(1, +v || 1) : f === 'remind' ? v === '1' : v; if (f === 'name' || f === 'mySlot') await checkClash(); return null; },
    async dfreq() { const d = A.clash && A.clash.freeDay; A.draft.freq = d ? d.freq : null; return say('Set for ' + (d ? d.weekday : 'any day'), null); },
    async dsave() {
      const d = A.draft; if (!d.name.trim()) return say('Give the product a name', null);
      const secKey = d.section || (m.secs().find((s) => s.slot === d.mySlot) || m.secs()[0] || {}).key;
      const r = await E.addProduct({ name: d.name, ingredients: d.ingredients || [], category: d.category || '', size: d.size, capacity: d.capacity, opened: d.opened, paoMonths: d.pao, mySteps: [{ slot: d.mySlot }] }); if (!r.ok) return say(r.say, null);
      if (secKey) await E.addStep(secKey, { name: d.name.trim(), product: r.product.id, amount: '', kind: 'treatment', ...(d.freq ? { freq: d.freq } : {}) });
      A.draft = null; await m.load(); return say(d.name.trim() + ' added', async () => { await E.undo(); await E.undo(); await m.load(); }, { close: true });
    },
    async remove(id) { const r = await E.removeProduct(id); await m.load(); return say('Product removed', r.undo ? async () => { await r.undo(); await m.load(); } : null); },
    filter: (v) => { A.filter = v; return null; },
    // the vault
    async vcreate() { let r; try { r = await E.vaultCreate(); } catch (e) { return say('Locking photos needs a secure connection (https). Open the app from its web address.', null); } if (!r.ok) return say(r.say, null); A.key = { text: r.recovery, saved: false }; await loadPhotos(); return null; },
    // a new recovery key: ask for the current one, show the new one, and only "I saved it" makes it the key
    // with a fresh sign-in while the vault is open here (A.rekey), else with the current key
    async nkstart() { A.nkText = ''; E.vaultNewKeyCancel(); if (A.key && A.key.rotate) A.key = null; A.rekey = await E.vaultCanRekey(); return null; },
    async nkmake(text) { A.nkText = text || ''; const r = A.rekey ? await E.vaultNewKeyHere(A.nkText) : await E.vaultNewKey(A.nkText); if (!r.ok) { if (A.rekey) A.rekey = await E.vaultCanRekey(); return say(r.say, null); } A.nkText = ''; A.key = { text: r.recovery, rotate: true }; return null; },
    nkcancel: () => { if (A.key && A.key.rotate) A.key = null; A.nkText = ''; E.vaultNewKeyCancel(); return null; },
    async ksaved() { if (!(A.key && A.key.rotate)) { A.key = null; return say('Recovery key saved', null, { close: true }); } const r = await E.vaultNewKeyConfirm(); A.key = null; await loadPhotos(); return say(r.ok ? 'New key saved. The old key no longer works.' : r.say, null, { close: true }); },
    async vunlock(text) { const r = await E.vaultUnlock(text); A.keyText = r.ok ? '' : text; await loadPhotos(); return r.ok ? say('Photos unlocked', null) : say(r.say, null); },
    async vlock() { await E.vaultLock(); await loadPhotos(); return say('Photos locked', null, { close: true }); },
    async padd(file) { try { const bytes = new Uint8Array(await file.arrayBuffer()); const thumb = typeof createImageBitmap === 'function' ? await (await import('./camera.js')).thumbOf(bytes).catch(() => null) : null; await E.photos.add({ bytes, thumb, mime: file.type || 'image/jpeg', deviceOnly: (await E.settings()).deviceOnlyPhotos }); await loadPhotos(); return say('Photo saved and locked', null); } catch (e) { return say(e.code === 'locked' ? 'Unlock your photos first' : 'Could not save the photo', null); } },
    async prm(id) { const r = await E.photos.remove(id); await loadPhotos(); return say('Photo deleted', async () => { await r.undo(); await loadPhotos(); }); },
    async pdelall() { const r = await E.photos.deleteAll(); await loadPhotos(); return say('All photos deleted (' + r.removed + ')', null); },
    async device(v) { await E.setSettings({ deviceOnlyPhotos: v === '1' }); A.settings = await E.settings(); return say(v === '1' ? 'New photos stay on this phone' : 'New photos are backed up, locked', null); },
    // compare two photos; the AI description asks first, every time, and describes change only
    async cpick(role, id) { A.cmp[role] = id; A.cmp.notes = null; return null; },
    cmode: (v) => { A.cmp.mode = v; return null; }, cslide: (v) => { A.cmp.p = +v; return null; },
    async cask() { A.cmp.asking = true; A.cmp.consent = (await import('../../engines/skin/services.js')).CONSENT(2); return null; },
    async cno() { A.cmp.asking = false; return say('Nothing was sent', null); },
    async cycle(v) { await E.setCycle(v === '1'); A.settings = await E.settings(); return say(v === '1' ? 'Cycle link on' : 'Cycle link off', null); },
    async plevel(v) { await E.setSettings({ partnerLevel: v }); A.settings = await E.settings(); return say(v === 'none' ? 'Your partner sees nothing' : 'Sharing level saved', null); },
    async cyes() { A.cmp.asking = false; const L = A.photos, a = A.cmp.a || (L[L.length - 1] || {}).id, b = A.cmp.b || (L[0] || {}).id; const r = await E.compare({ beforeId: a, afterId: b, confirmed: true }); A.cmp.notes = r.ok ? r : { err: r.say || 'Could not describe the photos. Your photos were not kept.', code: r.code }; return null; },
  };
  const left = () => { const P = A.player; return !P ? 0 : P.run ? Math.max(0, Math.round((P.end - m.now()) / 1000)) : P.left; };
  function setTimer() { const P = A.player, s = m.section(P.key), cur = s && s.steps.filter((x) => x.due)[P.i]; const secs = cur ? (cur.wait ? cur.wait * 60 : cur.seconds || 30) : 30; P.left = secs; P.total = secs; P.end = m.now() + secs * 1000; }
  async function checkClash() { const d = A.draft; if (!d || !d.name.trim()) { A.clash = null; return; } A.clash = await E.clashFor({ id: '_new', name: d.name, classes: [], ingredients: d.ingredients || [] }, [{ slot: d.mySlot }]); }
  async function onTick() { const P = A.player; if (P && P.run && left() <= 0) return act.next(); return null; }
  Object.assign(act, PG.act);
  return { A, act, load, left, onTick, TABS, addDays };
}
