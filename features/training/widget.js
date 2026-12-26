// The Training widget on Today: registers into the widget registry (core/widgets), draws S / M / L / Wide / Tall from the model,
// opens the sheets (core/ui/sheet) and routes every control (data-act="t.<name>|<arg>"). Controls are the mockup's, one for one.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { daysBetween } from '../../engines/time/civil.js';
import { widgetBody, headTools } from './widget-views.js';
import * as A from './sheets-a.js';
import * as B from './sheets-b.js';
import * as P from './sheets-d.js';
import * as E from './sheets-e.js';
import * as F from './sheets-f.js';
import * as G from './sheets-g.js';
import * as H from './sheets-h.js';
import { installMore } from './widget-more.js';
import { addComment } from './circle.js';
import { parseVoice } from './extras.js';
import { assignWorkout } from './circle.js';
import { createLive, nativeLive } from './live.js';
import { loadLibrary, peekLibrary, PRESETS } from './library.js';
import * as Cc from './sheets-c.js';
import { year as yearSheet } from './sheets-y.js';
import { fit } from './fit.js';
import { mmss, esc } from './html.js';
import { insightData, buildCards } from './insights.js';
import { createWake } from './prefs.js';
import { saveText } from '../../core/ui/download.js';

const SHEETS = { year: yearSheet, day: H.day, preview: H.preview, endconfirm: H.endconfirm, restorecf: H.restorecf, quick: G.quick, gen: G.gen, voice: G.voice, csv: G.csv, connect: G.connect, photos: G.photos, comment: G.comment, checkin: A.checkin, ready: A.ready, workout: A.workout, more: A.more, swap: A.swap, setopt: A.setopt, plates: B.plates, add: B.add, warm: B.warm, cardio: B.cardio, guided: B.guided, confirm: B.confirm, finished: B.finished, insights: Cc.insights, target: B.target, start: B.start, programme: P.programme, pgday: P.pgday, pick: E.pick, library: E.library, exinfo: E.exinfo, equipment: E.equipment, circle: F.circle, assign: F.assign };
const DETENT = { year: 'large', gen: 'large', photos: 'large', csv: 'medium', comment: 'large', voice: 'medium', assign: 'large', circle: 'large', library: 'large', exinfo: 'large', programme: 'large', pgday: 'large', workout: 'large', guided: 'large', insights: 'large', history: 'large', checkin: 'large' };
const num = (v) => parseFloat(String(v).replace(',', '.')) || 0;

// deps: {model, registry, who: 'Alex', look?: () => 'precision'|..., engine (for history and insights), unitFor?}
export function installTraining({ model: m, registry, who = 'You', look = () => document.documentElement.dataset.look || 'precision', engine, today }) {
  let handle = null, name = null, D = {}, started = false, loading = null;
  const ensure = () => (m.state ? Promise.resolve() : (loading = loading || Promise.resolve(m.load())));
  const defCardio = async () => { const l = (await engine.cardio.list({ days: 60 })).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; return { m: (l && l.machine) || 'Treadmill', min: (l && l.duration) || 20, spd: (l && l.speed) || 5.5, inc: (l && l.incline) || 4, splits: [], watch: false, dist: '', hr: '', kcal: '' }; };

  registry.register({ type: 'training', app: 'training', title: 'Training logger', icon: 'dumbbell',
    async load(size) { await ensure(); if (m.keepSnap) m.keepSnap(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: widgetBody(m, size, look()), tools: headTools(m, size) }; } });

  const more = installMore({ m, D, engine, say: (r) => say(r), done: (r) => done(r), show: (...a) => show(...a), redraw: () => redrawSheet(), closeSheet: () => closeSheet(), refresh: () => refresh(), sheetName: () => name, download: (text, filename) => saveText(filename, text, 'text/csv') });
  // ---------- drawing ----------
  const live = createLive({ native: nativeLive() });     // lock screen / Dynamic Island rest timer, only inside the iPhone app
  const wake = createWake();         // keep the screen on while a workout is under way, when the person asked for it (Settings › Training)
  const wakeSync = () => { const S = m.state, P = m.prefs ? m.prefs() : null; wake.sync(!!(P && P.wake && S && S.startedAt && !S.saved && !S.past && !S.restDay)); };
  addEventListener('hub:settings', (e) => { if (e.detail === 'training' && m.reloadPrefs) m.reloadPrefs().then(() => refresh()).catch(() => {}); });
  // the programme was written outside this screen (first-run setup's starter, or its Undo): today's model is read again, so the open page shows it
  addEventListener('hub:plan', (e) => { if (e.detail === 'training' && m.state) Promise.resolve(m.load()).then(() => refresh()).catch(() => {}); });
  const hosts = new Set();
  async function refresh() {
    await ensure();      // a tap on the peek asks for a refresh before the first load: without this the held tap was lost
    live.sync(m.state); wakeSync();
    const fa = document.activeElement, fw = fa && fa.closest && fa.closest('.widget[data-type="training"]'), fk = fw && (fa.dataset.act || fa.dataset.chg);      // keep keyboard focus through the redraw (A6)
    for (const el of document.querySelectorAll('.widget[data-type="training"]')) {
      const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body) continue;
      body.innerHTML = widgetBody(m, size, look());
      const t = headTools(m, size), row = el.querySelector('.whrow'); let tools = row && row.querySelector('.wtools');
      if (t && row && !el.querySelector('.wbadge')) { if (!tools) { tools = document.createElement('span'); tools.className = 'wtools'; row.append(tools); } tools.innerHTML = t; }
    }
    if (fk && fw.isConnected) { const n = [...fw.querySelectorAll('[data-act],[data-chg]')].find((x) => (x.dataset.act || x.dataset.chg) === fk); if (n && document.activeElement !== n) n.focus({ preventScroll: true }); }
    fit(); redrawSheet(); if (m.keepSnap) m.keepSnap();
    for (const f of hosts) f();       // the laptop page (laptop.js) draws from the same model: it redraws with the widget
  }
  const say = (r) => { if (!r || !r.msg) return;
    const show = () => { toast({ message: r.msg, action: r.action || (!r.noUndo && m.canUndo() ? { label: 'Undo', run: () => m.undo().then(done) } : null) }); placeToast(); more.clearOfSheet(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait(); };
  const done = async (r) => { if (r && r.confirm) { await show('confirm'); return; } if (r && r.sheet) { await show(r.sheet); } await refresh(); say(r); if (r && r.vibrate) vibrate(); };
  const vibrate = () => { try { navigator.vibrate && navigator.vibrate([300, 120, 300]); } catch { /* not every device */ } };

  // ---------- sheets ----------
  async function prep(n, arg) {
    if (n === 'checkin') { const off = D.ck ? D.ck.day : daysBetween(m.state.date, m.today()), d = await m.checkinDraft(off); D.ck = { ...d, seg: D.ck ? D.ck.seg : 'Morning', day: off, showWaist: !!d.waist }; D.who = who; }
    if (n === 'ready') { D.who = who; D.nums = await m.day.numbers(); }
    if (n === 'preview') D.pv = await m.day.preview(arg);
    if (n === 'day') D.dayPick = null;
    if (n === 'plates') { const e = m.curEx(), s = e && m.nextSet(e); D.pl = { w: (s || (e && e.sets[0]) || { w: 60 }).w, unit: e ? e.unit : 'kg' }; }
    if (n === 'add') D.add = D.add || { name: '', sets: 3, rmin: 10, rmax: 12, w: '', rest: 90, unit: 'reps', move: 'compound', muscle: '', target: '', keep: 'today' };
    if (n === 'cardio') D.cd = D.cd || await defCardio();
    if (n === 'swap') D.week = await m.week();
    if (n === 'gen') { D.gen = D.gen || { minutes: 30, focus: [] }; D.gen.res = await m.makeSession(D.gen); }
    if (n === 'setopt') D.so = arg;
    if (n === 'guided') m.resetGuided();
    if (n === 'target') { D.tg = arg; D.tgv = null; }
    if (n !== 'programme' && n !== 'pgday') D.pg = null; else if (!D.pg) D.pg = await m.programme();
    if (n === 'pgday') { D.pgDay = arg || D.pgDay; D.pgx = { name: '', sets: 3, a: 8, b: 12, rest: 90 }; }
    if (n === 'workout') { D.lib = peekLibrary(); D.eq = await m.equipment(); if (!D.lib) loadLibrary().then((l) => { D.lib = l; if (name === 'workout') redrawSheet(); }).catch(() => {}); }
    if ((n === 'equipment' || n === 'pick') && m.gyms) { D.gyms = await m.gyms(); D.gu = (m.state && m.state.ex && m.state.ex[0] && m.state.ex[0].unit) || 'kg'; }
    if (['pick', 'library', 'exinfo', 'equipment'].includes(n)) { D.lib = await loadLibrary(); D.eq = await m.equipment(); D.media = await m.media(); if (n === 'exinfo') D.lsel = arg || D.lsel; }
    if (n === 'year') { const y = +String(m.state ? m.state.date : today()).slice(0, 4); D.yrs = [y, y - 1]; D.yr = null; loadYear(arg ? +arg : y); }
    if (n === 'voice') { D.vc = D.vc || { text: '' }; D.vcHit = null; D.mic = !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
    if (n === 'csv') D.csvRes = D.csvRes || '';
    if (n === 'connect') D.prov = await m.providers();
    if (n === 'photos') await loadPhotos();
    if (n === 'comment') { D.clients = await m.canCoach(); D.cm = D.cm || { uid: (D.clients[0] || {}).uid, text: '' }; }
    if (n === 'circle' || n === 'assign') { D.circle = await m.circle(); D.clients = await m.canCoach(); }
    if (n === 'assign' && !D.as) D.as = { uid: (D.clients[0] || {}).uid, date: m.state.date, name: '', exercises: [], x: { name: '', sets: 3, a: 8, b: 12 } };
    if (n !== 'assign') D.as = null;
    if (n === 'start') D.start = await m.startInfo();
    if (n === 'insights') { const key = m.state.date + '|' + m.rev();         // (History is a page now: pages-history.js; the old History sheet is gone)
      if (!insCache || insCache.key !== key) insCache = { key, ins: await insightData(engine, m.state.date) };   // read once per change (REPORT 4.5)
      D.ins = insCache.ins; D.cards = buildCards(D.ins, m); D.open = D.open || new Set(); D.volView = D.volView || 0; }
  }
  async function loadPhotos() {
    const on = await m.photos.on(), list = on ? await m.photos.list() : [], pair = on ? await m.photos.pair().catch(() => null) : null; D.ph = { on, list, pair }; D.phUrls = D.phUrls || {};
    for (const p of pair ? [pair.before, pair.after] : []) if (!D.phUrls[p.id]) { try { const b = await m.photos.image(p.id); D.phUrls[p.id] = URL.createObjectURL(new Blob([b], { type: p.mime || 'image/jpeg' })); } catch { D.phErr = 'The photo vault is locked. Unlock it in Skin first.'; } }
  }
  async function thumbOf(file) { try { const bmp = await createImageBitmap(file), k = Math.min(1, 320 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8)); return new Uint8Array(await b.arrayBuffer()); } catch { return null; } }
  let insCache = null;
  const engineProfile = () => m.profile, engineStore = () => m.store;
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<span class="sub">${esc(c.sub)}</span>` : ''); };
  async function show(n, arg) {
    if (n === 'finished' && !m.state.saved && !m.anyDone()) return;
    await prep(n, arg); name = n; const c = SHEETS[n](m, D);
    if (n === 'guided') more.guidedOpened(); else more.sheetClosed();
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n] || 'medium'; handle.el.classList.toggle('sheet--floor', n === 'guided'); more.clearOfSheet(); return;
    }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n] || 'medium', onClose: () => { if (me === handle) { handle = null; name = null; more.sheetClosed(); placeToast(); } } });
    const me = handle;
    handle.el.dataset.app = 'training'; handle.el.dataset.sheetName = n; setHead(handle.el.querySelector('h3'), c);
    if (n === 'guided') handle.el.classList.add('sheet--floor');
    handle.el.addEventListener('change', onChange); handle.el.addEventListener('input', onInput);
    more.clearOfSheet();      // a toast already on screen moves above the sheet that just opened
  }
  function redrawSheet() {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](m, D), body = handle.body, y = body.scrollTop, fa = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.act, inSheet = handle.el.contains(document.activeElement);
    setHead(handle.el.querySelector('h3'), c); body.innerHTML = c.b; body.scrollTop = y; const f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f;
    if (fa && inSheet) { const el = [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === fa); if (el && !el.disabled) try { el.focus({ preventScroll: true }); } catch { /* gone */ } }
  }
  const closeSheet = () => { if (!handle) return; const h = handle; handle = null; name = null; more.sheetClosed(); h.close(true); };

  // ---------- actions ----------
  const S = () => m.state;
  const act = {
    // the "…" first row and the laptop menu: Training settings, the one page (Settings v2)
    settings: () => { try { closeSheet(); } catch { /* none open */ } location.hash = '#settings?p=' + encodeURIComponent('app:training'); },
    sheet: async (a) => { const p = a.split('|'); await show(p[0], p[0] === 'setopt' ? [+p[1], +p[2]] : p[1]); },
    close: () => closeSheet(), logset: () => m.act.logNext().then(done), save: () => m.act.save().then(done), 'save.force': () => { closeSheet(); return m.act.save(true).then(done); },
    plan: () => { closeSheet(); return m.act.backToPlan().then(done); }, restday: () => { closeSheet(); return m.act.swap('__rest').then(done); },
    swap: (dn) => { closeSheet(); return m.act.swap(dn).then(done); },
    tick: (a) => m.act.tick(a).then(done),
    go: (d) => m.act.go(+d).then(done), jump: (i) => { closeSheet(); return m.act.jump(+i).then(done); },
    addset: () => m.act.addSet().then(done), rmset: () => m.act.rmSet().then(done), same: () => m.act.same().then(done), skip: () => m.act.skip().then(done),
    'rest.add': () => m.act.restAdd(15).then(done), 'rest.minus': () => m.act.restAdd(-15).then(done), 'rest.skip': () => m.act.restSkip().then(done), eff: (v) => m.act.effort(v).then(done),
    unit: (u) => m.act.unit(u).then(done), remove: () => { closeSheet(); return m.act.remove().then(done); }, restore: (i) => m.act.restore(+i).then(done),
    'gen.min': async (n) => { D.gen.minutes = +n; D.gen.res = await m.makeSession(D.gen); redrawSheet(); }, 'gen.focus': async (g) => { const f = D.gen.focus; D.gen.focus = f.includes(g) ? f.filter((x) => x !== g) : [...f, g]; D.gen.res = await m.makeSession(D.gen); redrawSheet(); },
    'gen.use': () => { const r = D.gen && D.gen.res; closeSheet(); return m.act.useSession(r).then(done); },
    warm: (i) => m.act.warm(+i).then(done), 'warmsets.add': () => { closeSheet(); return m.act.warmSets().then(done); }, superset: (i) => m.act.superset(+i).then(done),
    settype: (k) => m.act.setType(D.so[0], D.so[1], k).then(done), rpe: (v) => m.act.setType(D.so[0], D.so[1], undefined, +v || null).then(done),
    // check-in
    'ck.seg': (v) => { D.ck.seg = v; redrawSheet(); },
    'ck.day': async (d) => { D.ck.day = Math.max(0, D.ck.day + +d); await show('checkin'); },
    'ck.step': (a) => { const [k, d] = a.split('|'), st = k === 'sleep' ? 0.5 : k === 'waterMl' ? 250 : 1, mx = k === 'sleep' ? 14 : k === 'waterMl' ? 8000 : 10; D.ck[k] = Math.max(0, Math.min(mx, Math.round((D.ck[k] + +d * st) * 2) / 2)); redrawSheet(); },
    'pg.day': (w) => { show('pgday', w); }, 'pg.phadd': () => { D.pg.phases.push({ name: 'Phase ' + (D.pg.phases.length + 1), weeks: 4 }); redrawSheet(); }, 'pg.phrm': (i) => { D.pg.phases.splice(+i, 1); redrawSheet(); },
    'pg.deload': () => { D.pg.deload = { on: !(D.pg.deload && D.pg.deload.on), every: (D.pg.deload && D.pg.deload.every) || 4 }; redrawSheet(); },
    'pg.diet': () => { D.pg.diet = { on: !(D.pg.diet && D.pg.diet.on) }; redrawSheet(); },
    'pg.exadd': () => { const x = D.pgx; if (!String(x.name).trim()) { toast({ message: 'Type the exercise name first' }); placeToast(); return; } const d = D.pg.days[D.pgDay]; d.exercises.push({ ...x, name: x.name.trim() }); if (!String(d.name).trim()) d.name = D.pgDay + ' workout'; D.pgx = { name: '', sets: x.sets, a: x.a, b: x.b, rest: x.rest }; redrawSheet(); },
    'pg.exrm': (i) => { D.pg.days[D.pgDay].exercises.splice(+i, 1); redrawSheet(); }, 'pg.save': () => m.act.saveProgramme(D.pg).then((r) => { if (r && /saved$/.test(r.msg)) closeSheet(); return done(r); }),
    assigned: (v) => { closeSheet(); return m.act.useAssigned(v === '1').then(done); }, 'as.who': (u) => { D.as.uid = u; redrawSheet(); }, 'as.rm': (i) => { D.as.exercises.splice(+i, 1); redrawSheet(); },
    'as.add': () => { const x = D.as.x; if (!String(x.name).trim()) return; D.as.exercises.push({ ...x, name: x.name.trim(), rest: 90 }); D.as.x = { name: '', sets: x.sets, a: x.a, b: x.b }; redrawSheet(); },
    'as.send': async () => { const a = D.as, c = D.clients.find((q) => q.uid === a.uid); if (!c || !a.exercises.length) { say({ msg: 'Pick a client and add an exercise', noUndo: true }); return; }
      const r = await assignWorkout({ store: engineStore(), toUid: a.uid, date: a.date, by: who, name: a.name || 'Workout', exercises: a.exercises }); closeSheet(); say({ msg: r.ok ? 'Sent to ' + c.name : 'Could not send. Check the day and exercises', noUndo: true }); },
    'pick.go': (id) => { closeSheet(); return m.act.swapEx(id).then(done); }, 'lib.go': () => redrawSheet(), 'lib.mu': (x) => { D.lmu = D.lmu === x ? null : x; redrawSheet(); }, 'lib.mine': () => { D.lmine = !D.lmine; redrawSheet(); }, 'lib.open': (id) => show('exinfo', id),
    'lib.add': (id) => { const x = D.lib.get(id); closeSheet(); return m.act.addExercise({ name: x.name, sets: 3, rmin: 8, rmax: 12, w: '', rest: 90 }).then(done); },
    media: (v) => m.act.setMedia(v === '1').then(async (r) => { D.media = v === '1'; redrawSheet(); say(r); }),
    gym: async (v) => { const i = v.indexOf('|'), r = await m.act.gym(i < 0 ? v : v.slice(0, i), i < 0 ? '' : v.slice(i + 1)); await gymsRedraw(); if (r) say({ ...r, action: { label: 'Undo', run: () => m.undo().then(async (x) => { await gymsRedraw(); await done(x); }) } }); },
    yr: (y) => loadYear(+y),
    share: async (k) => { const C = await import('./share-card.js'); if (k === 'year' && !(D.yr && D.yr.workouts)) return; const r = await C.shareCard(k === 'year' ? C.yearCard(D.yr) : C.workoutCard(m)); if (r === 'saved') say({ msg: 'Picture saved', noUndo: true }); },
    'eq.p': (k) => { D.eq = PRESETS[k].slice(); m.act.setEquipment(D.eq); redrawSheet(); }, 'eq.t': (k) => { D.eq = D.eq.includes(k) ? D.eq.filter((x) => x !== k) : [...D.eq, k]; m.act.setEquipment(D.eq); },
    tg: (l) => show('target', l), 'tg.save': () => { const g = m.state.goals.find((x) => x[4] === D.tg); closeSheet(); return m.act.saveTarget(D.tg, D.tgv != null ? D.tgv : g[3]).then(done); },
    'st.save': () => { const d = D.start.pick || D.start.start; closeSheet(); return m.act.setStart(d).then(done); }, 'st.reset': () => { closeSheet(); return m.act.setStart(null).then(done); },
    'ck.waist': () => { D.ck.showWaist = true; redrawSheet(); }, 'ck.period': () => { D.ck.period = !D.ck.period; redrawSheet(); },
    'ck.save': async () => { const c = { ...D.ck }, off = c.day; closeSheet(); const r = await m.act.saveCheckin(c, off); D.ck = null; await done(r); },
    // plates, add, cardio
    'pl.unit': (u) => { const p = D.pl; if (p.unit !== u) { p.w = u === 'lb' ? Math.round(p.w * 2.20462 / 5) * 5 : Math.round(p.w / 2.20462 / 2.5) * 2.5; p.unit = u; } redrawSheet(); },
    'add.pick': (v) => { D.add.name = v; redrawSheet(); }, 'add.step': (a) => { D.add.sets = Math.max(1, Math.min(8, D.add.sets + +a.split('|')[1])); redrawSheet(); }, 'add.rest': (v) => { D.add.rest = +v; redrawSheet(); },
    'add.save': async () => { const a = D.add; D.add = null; closeSheet(); await done(await m.act.addExercise(a)); },
    'cd.m': (v) => { D.cd.m = v; redrawSheet(); }, 'cd.split': () => { const d = D.cd; d.splits.push([Math.round(num(d.min) / 2), d.spd, num(d.inc) + 2]); redrawSheet(); }, 'cd.rms': (i) => { D.cd.splits.splice(+i, 1); redrawSheet(); }, 'cd.watch': () => { D.cd.watch = !D.cd.watch; redrawSheet(); },
    'cd.eff': (v) => { D.cd.eff = D.cd.eff === v ? '' : v; redrawSheet(); },
    'cd.save': async () => { const d = D.cd; closeSheet(); D.cd = null; await done(await m.act.saveCardio(d)); },
    // guided session
    'fl.w': (d) => { const f = m.guided(); f.w = +f.w || 0; const st = f.e.unit === 'kg' ? 2.5 : 5; f.w = Math.max(0, Math.round((f.w + +d * st) * 100) / 100); redrawSheet(); }, 'fl.r': (d) => { const f = m.guided(); f.r = Math.max(0, (+f.r || 0) + +d); redrawSheet(); }, 'fl.e': (v) => { m.guided().eff = v; redrawSheet(); },
    'fl.log': async () => { const f = m.guided(); if (!f.s) return; if (!(num(f.r) > 0) || f.w === '') { say({ msg: 'Enter weight and reps', noUndo: true }); return; } const r = await m.act.logGuided({ w: num(f.w), r: num(f.r), eff: f.eff }); m.resetGuided(); await done(r); },
    'fl.prev': () => { m.resetGuided(); return m.act.go(-1).then(done); }, 'fl.next': () => { m.resetGuided(); return m.act.go(1).then(done); },
    // history and insights
    'cd.rm': async (i) => { const rows = (await engine.history.rows('cardio')).filter((r) => r.date === m.state.date).sort((a, b) => a.idx - b.idx), r = rows[+i]; if (!r) return; await engine.history.deleteRows('cardio', [r.rowId]); closeSheet(); await m.load(); await refresh(); say({ msg: 'Cardio session removed', action: { label: 'Undo', run: async () => { await engine.history.undo(); await m.load(); await refresh(); } } }); },
    quick: (n) => m.act.quick(+n).then((r) => { closeSheet(); return done(r); }),
    'vc.mic': () => { const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return; const r = new R(); r.lang = document.documentElement.lang || 'en-US'; r.onresult = (e) => { D.vc.text = e.results[0][0].transcript; D.vcHit = parseVoice(D.vc.text, m.live()); redrawSheet(); }; try { r.start(); } catch { /* already listening */ } },
    'vc.go': async () => { const t = (D.vc && D.vc.text) || ''; D.vcHit = parseVoice(t, m.live()); const r = await m.act.voice(t); if (D.vcHit) { D.vc.text = ''; closeSheet(); } await done(r); },
    'csv.x': async (t) => { const out = await engine.history.exportCsv(t); if (!out) { D.csvRes = 'Nothing to export yet.'; return redrawSheet(); } saveText(out.filename, out.csv, 'text/csv'); D.csvRes = out.count + ' rows saved as ' + out.filename; redrawSheet(); },
    provider: (v) => { const [id, on] = v.split('|'); return m.act.provider(id, on === '1').then(async (r) => { D.prov = await m.providers(); redrawSheet(); say(r); }); },
    'connect.go': (id) => { const c = m.deps.connect; if (c && c.start) c.start(id); },
    photosOn: (v) => m.act.photosOn(v === '1').then(async (r) => { await loadPhotos(); redrawSheet(); say(r); }),
    'cm.who': (uid) => { D.cm.uid = uid; redrawSheet(); },
    'cm.send': async () => { const c = D.cm; if (!c || !c.uid || !c.text.trim()) { say({ msg: 'Write a comment first', noUndo: true }); return; } const r = await addComment({ store: engineStore(), toUid: c.uid, date: m.state.date, by: who, text: c.text }); c.text = ''; closeSheet(); say({ msg: r.ok ? 'Comment sent' : 'Could not send', noUndo: true }); },
    volview: (i) => { D.volView = +i; redrawSheet(); },
    why: (id) => { D.open.has(id) ? D.open.delete(id) : D.open.add(id); redrawSheet(); },
    tv: (id) => { const b = handle.el.querySelector(`[data-act="t.tv|${id}"]`), t = handle.el.querySelector(`[data-tv="${id}"]`), o = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', !o); t.hidden = o; b.firstElementChild.textContent = o ? 'Show as table' : 'Hide table'; },
    ...more.acts,
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="t."]'); if (!t || e.defaultPrevented) return;      // already held by the peek: it replays the tap, so it must not also run here
    if (t.type === 'checkbox' && t.closest('.sheet')) e.preventDefault();
    const a = t.dataset.act.slice(2), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (t.tagName === 'A') e.preventDefault(); const f = act[k]; if (!f) return; e.stopPropagation();
    t.classList.add('is-press');   // pressed state paints first; the work starts after it (tap feedback under 100 ms)
    setTimeout(() => { t.classList.remove('is-press'); Promise.resolve().then(() => f(v, t)).catch((x) => { console.error(x); toast({ message: 'Something went wrong. Try again.', kind: 'error' }); }); }, 0);
  }, true);
  document.addEventListener('change', async (e) => { const t = e.target, k = t.dataset && t.dataset.chg; if (k === 'bk.file' || k === 'ck.date' || k === 'day') return more.onFileOrDate(t, k); if (k !== 'csv.file' && k !== 'ph.file') return; const f = t.files && t.files[0]; if (!f) return;
    if (k === 'csv.file') { const res = await engine.history.importCsv(await f.text(), (w) => engine.saveWorkout(w)); D.csvRes = res.error ? 'That file was not understood: ' + res.error : res.workouts + ' workouts added from ' + res.format; await m.load(); await refresh(); return; }
    try { await m.photos.add({ bytes: new Uint8Array(await f.arrayBuffer()), thumb: await thumbOf(f), mime: f.type || 'image/jpeg' }); D.phErr = ''; D.phUrls = {}; } catch (x) { D.phErr = x && x.code === 'locked' ? 'The photo vault is locked. Unlock it in Skin first.' : 'Could not save the photo.'; } await loadPhotos(); redrawSheet(); }, true);
  // typed fields
  // drag a grip onto another row to reorder (TRN-076); pointer events, so touch and mouse work the same
  let drag = null;
  document.addEventListener('pointerdown', (e) => { const g = e.target.closest && e.target.closest('[data-grip]'); if (!g) return; e.preventDefault(); drag = { id: g.dataset.grip, row: g.closest('.dragrow') }; drag.row.classList.add('is-drag'); try { g.setPointerCapture(e.pointerId); } catch { /* fine */ } });
  const overRow = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY), r = el && el.closest && el.closest('.dragrow'); return r && r !== drag.row ? r : null; };
  document.addEventListener('pointermove', (e) => { if (!drag) return;
    const sb = drag.row.closest('.sheet-body'); if (sb) { const b = sb.getBoundingClientRect(); if (e.clientY < b.top + 40) sb.scrollTop -= 14; else if (e.clientY > b.bottom - 40) sb.scrollTop += 14; } document.querySelectorAll('.dragrow.is-over').forEach((x) => x.classList.remove('is-over')); const r = overRow(e); if (r) r.classList.add('is-over'); });
  document.addEventListener('pointerup', (e) => { if (!drag) return; const r = overRow(e), d = drag; drag = null; d.row.classList.remove('is-drag'); document.querySelectorAll('.dragrow.is-over').forEach((x) => x.classList.remove('is-over'));
    if (!r) return; const b = r.getBoundingClientRect(); m.act.move(d.id, r.dataset.id, e.clientY < b.top + b.height / 2).then(done).then(redrawSheet); });
  function onInput(e) { const t = e.target; if (!t.dataset || !t.dataset.chg) return; const p = t.dataset.chg.split('|'); if (p[0] === 'ck') D.ck[p[1]] = p[1] === 'notes' ? t.value : num(t.value); else if (p[0] === 'add') D.add[p[1]] = t.value; else if (p[0] === 'cd') D.cd[p[1]] = t.value; else if (p[0] === 'cd.s') D.cd.splits[+p[1]][+p[2]] = t.value; else if (p[0] === 'pl') D.pl.w = num(t.value); else if (p[0] === 'pg') D.pg[p[1]] = t.value; else if (p[0] === 'pg.ph') D.pg.phases[+p[1]][p[2]] = t.value; else if (p[0] === 'pg.dl') D.pg.deload.every = t.value; else if (p[0] === 'pg.dn') D.pg.days[D.pgDay].name = t.value; else if (p[0] === 'pg.x') D.pgx[p[1]] = t.value;
    else if (p[0] === 'as') D.as[p[1]] = t.value; else if (p[0] === 'as.x') D.as.x[p[1]] = t.value; else if (p[0] === 'lib') D.lq = t.value; else if (p[0] === 'vc') (D.vc = D.vc || {}).text = t.value; else if (p[0] === 'cm') D.cm.text = t.value; else if (p[0] === 'pg.cool') D.pg.days[D.pgDay].cool = t.value; else if (p[0] === 'fl') m.guided()[p[1]] = t.value === '' ? '' : num(t.value); else if (p[0] === 'tg') D.tgv = t.value; else if (p[0] === 'st') D.start.pick = t.value; }
  // year in review (engines/training/year.js): Jan 1 of that year to today, from the saved workouts and cardio
  async function loadYear(y) {
    const t = (m.state && m.state.date) || today(), from = y + '-01-01', days = Math.max(1, Math.round((Date.parse(t + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 864e5) + 1);
    const [{ yearReview }, lifts, cardio, units] = await Promise.all([import('../../engines/training/year.js'), engine.lifts({ days }), engine.cardio.list({ days }), engine.units.all()]);
    D.yr = yearReview(lifts, { year: y, cardio, units }); if (name === 'year') redrawSheet();
  }
  const gymsRedraw = async () => { D.eq = await m.equipment(); D.gyms = await m.gyms(); redrawSheet(); refresh(); };          // the gym in use changes the equipment, the bar and the plates
  function onChange(e) { const p = e.target.dataset && e.target.dataset.chg && e.target.dataset.chg.split('|'); if (!p) return; if (p[0] === 'gym.name') { act.gym('name|' + e.target.value); return; } if (p[0] === 'pl' || (p[0] === 'cd' && /min|spd|inc/.test(p[1]))) redrawSheet(); }
  document.addEventListener('change', (e) => { const t = e.target; if (!t.dataset || !t.dataset.chg || t.closest('.sheet')) return; const p = t.dataset.chg.split('|'); if (p[0] === 'w' || p[0] === 'r') m.act.field(+p[1], +p[2], p[0], t.value).then(say); });   // no redraw: a tap on the tick right after typing must not lose its target; a change to a logged set shows Undo
  document.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Enter' && t.dataset && /^[wr]\|/.test(t.dataset.chg || '') && !t.closest('.sheet')) { e.preventDefault(); const w = t.closest('.widget'), ins = [...w.querySelectorAll('input[data-chg^="w|"],input[data-chg^="r|"]')], i = ins.indexOf(t); if (ins[i + 1]) ins[i + 1].focus(); else t.blur(); } });

  // ---------- the rest timer and session clock: once a second, no redraw unless the rest ends ----------
  let tick = null;
  function startClock() { if (!tick) tick = setInterval(onTick, 1000); }
    async function onTick() {
    const s = m.state; if (!s) return;
    if (s.rest.on) {
      const left = m.restLeft();
      if (left <= 0) { const r = await m.act.restDone(); more.beep(); await done({ ...r, vibrate: true }); return; }
      document.querySelectorAll('[data-rest]').forEach((x) => { x.textContent = mmss(left); });
      document.querySelectorAll('[data-restp]').forEach((x) => { x.style.width = ((1 - left / s.rest.total) * 100).toFixed(1) + '%'; });
    }
    document.querySelectorAll('[data-el]').forEach((x) => { x.textContent = mmss(s.startedAt ? (Date.now() - s.startedAt) / 1000 : 0); });
  }
  startClock(); window.addEventListener('resize', () => fit());
  return { refresh, show, open: show, acts: Object.keys(act), addHost: (f) => { hosts.add(f); return () => hosts.delete(f); }, dispose() { if (tick) clearInterval(tick); } };
}
