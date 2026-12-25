// The Clock widget on Today: registers into the widget registry, draws S / M / L / Wide / Tall, opens the sheets, routes every control (data-act="ck.<name>|<arg>"),
// ticks once a second (text only, unless something finished), and shows the ringing sheet when an alarm, timer or focus phase is due.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { viewOf } from './model.js';
import { body, ringOf as ringOfV, RING_C } from './views.js';
import { fit } from './fit.js';
import { createActions } from './actions.js';
import { dur } from '../../engines/clock/time.js';
import { PEEK_KEY } from './peek.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { installKeepFocus } from '../keep-focus-apps.js';

// sheets load when first opened (first paint needs only the widget): name -> [file, export]
const SRC = { night: ['sheets2', 'night'], brief: ['sheets2', 'brief'], clock: ['sheets', 'clock'], world: ['sheets', 'world'], alarm: ['sheets', 'alarm'], convert: ['sheets2', 'convertSheet'], timer: ['sheets', 'timer'], ring: ['sheets', 'ring'], settings: ['sheets2', 'settings'], more: ['sheets2', 'more'], sleep: ['sheets2', 'sleep'], link: ['sheets2', 'link'], goal: ['sheets2', 'goal'], history: ['sheets2', 'history'], insights: ['sheets2', 'insights'], together: ['sheets2', 'together'], map: ['map', 'mapSheet'] };
const loaded = {};
const SHEETS = new Proxy({}, { get: (_, n) => loaded[n] });                  // SHEETS[name] is the function once its file has loaded
async function loadSheet(n) { if (!loaded[n]) { const [f, fn] = SRC[n]; const m = await import('./' + f + '.js'); loaded[n] = m[fn]; if (f === 'map') { loaded.mapMod = m; } } return loaded[n]; }
const DETENT = { clock: 'large', world: 'large', alarm: 'large', timer: 'large', ring: 'medium', settings: 'large', more: 'medium', sleep: 'large', link: 'large', goal: 'large', history: 'large', insights: 'large', together: 'medium', map: 'large', convert: 'large', brief: 'medium', night: 'large' };
// deps: {engine, auto, registry, kv?, audio?, openApp?}
// sound and automations load on first use (they are not needed to draw the widget)
function lazyAudio(make) {
  let a = null, p = null; const get = () => a ? Promise.resolve(a) : (p = p || (make ? Promise.resolve(make()) : import('./audio.js').then((m) => m.createAudio())).then((x) => (a = x)));
  const call = (n, ...x) => { if (a) return a[n](...x); get().then(() => a[n](...x)).catch(() => {}); return true; };
  return { setOwn: (...x) => call('setOwn', ...x), preview: (...x) => call('preview', ...x), ring: (...x) => call('ring', ...x), ambient: (...x) => call('ambient', ...x), unlock: () => call('unlock'), stop: () => (a ? a.stop() : undefined), stopAmbient: () => (a ? a.stopAmbient() : undefined) };
}
export function installClock({ engine: E, auto: autoArg = null, autoLoader = null, registry, audio: audioArg = null, openApp = () => {}, tickMs = 1000 }) {
  installKeepFocus(); const audio = audioArg || lazyAudio(); let auto = autoArg; const getAuto = async () => auto || (auto = autoLoader ? await autoLoader() : null);
  const UI = { tab: {}, coords: null }, D = {}; let beats = 0; let handle = null, name = null, ready = null, host = null;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-clock-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./clock.css', import.meta.url).href; l.dataset.clockCss = ''; document.head.append(l); }
  const ensure = () => (ready = ready || E.load().then(() => { setTimeout(() => getAuto().then((a) => { if (a && a.wire && E.C.bus) a.wire(E.C.bus); }).catch(() => {}), 400); }));
  const V = () => viewOf(E, UI);
  // the peek (peek.js) draws the first screen from this copy next time, before the engine loads: one drawing per size, with whether it shows anything that ticks besides the time
  let snap = null;
  const remember = (size, html, v) => { const kv = E.C.kv; if (!kv || !kv.set) return; try { const date = v.z.date; snap = snap && snap.date === date ? snap : { date, zone: v.zone, use24: v.use24, sizes: {} }; snap.sizes[size] = { body: html, live: /data-live="(?!clock")/.test(html) || (Array.isArray(v.ring) ? v.ring.length > 0 : !!v.ring) }; kv.set(PEEK_KEY, snap); } catch { /* the peek is optional */ } };
  // the fit step must run again when anything that changes size settles: fonts, window size, Larger text, a widget moved or resized
  let fitQ = 0; const refit = () => { if (!fitQ) fitQ = requestAnimationFrame(() => { fitQ = 0; fit(); }); };
  if (typeof document !== 'undefined') {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit); addEventListener('resize', refit);
    new MutationObserver(refit).observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size', 'data-look'] });
  }
  const RO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refit) : null;
  const watchSizes = () => { if (RO) for (const el of document.querySelectorAll('.widget[data-type="clock"]')) RO.observe(el); };
  registry.register({ type: 'clock', app: 'clock', title: 'Clock', icon: 'alarm-clock', async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => { fit(); watchSizes(); })); const v = V(), html = body(v, size, size); remember(size, html, v); return { body: html }; } });

  // ---------- drawing ----------
  async function refresh() {
    await ensure(); const v = V();
    for (const el of document.querySelectorAll('.widget[data-type="clock"]')) { const b = el.querySelector('.widget-body'), size = el.dataset.size; if (b && el.dataset.state !== 'loading') { const html = body(v, size, size); b.innerHTML = html; remember(size, html, v); } }
    fit(); watchSizes(); redraw(false, null, v); showRing(); syncAmbient(v); if (host) host.refresh();
  }
  let amb = ''; const FC_ON = () => E.focus().phase !== 'idle';
  // bedtime mode: keep the screen on (Wake Lock) while its sheet is open; the sound runs to its own end time even after the sheet closes
  let lock = null;
  async function nightScreen(on) {
    if (!on) { if (lock) { try { await lock.release(); } catch { /* already released */ } lock = null; } return true; }
    try { if (navigator.wakeLock && navigator.wakeLock.request) { lock = await navigator.wakeLock.request('screen'); return true; } } catch { /* refused: low battery or not visible */ }
    return false;
  }
  function syncAmbient(v) {                                                // a quiet sound while a focus work phase runs, or the bedtime sound until its end time
    const night = D.night && D.night.sound && D.night.until > v.now ? D.night.sound : '';
    const want = night || (v.focusOn && !v.f.paused && v.f.phase === 'work' ? v.prefsFocus.ambient || '' : '');
    if (want === amb) return; amb = want; if (want) { if (!audio.ambient(want)) amb = ''; } else audio.stopAmbient();
  }
  function updateLive() {                                                  // text only, every second: no flicker, no lost focus
    if (host) host.live((root) => liveText(root.querySelectorAll('[data-live]')));
    if (!document.querySelector('[data-live]') && !amb && !FC_ON()) return;
    liveText(document.querySelectorAll('.widget[data-type="clock"] [data-live], .wsheet [data-live], .sheet [data-live]'));
  }
  function liveText(els) {
    const v = V(); syncAmbient(v); const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    for (const el of els) {
      const k = el.dataset.live;
      if (k === 'ring' || k === 'next-in') { const r = ringOfV(v); if (k === 'ring') el.setAttribute('stroke-dashoffset', (RING_C * (1 - r.pct)).toFixed(1)); else set(el, r.inText); continue; }
      if (k === 'clock') set(el, v.clock); else if (k === 'focus') set(el, dur(v.fLeft)); else if (k === 'sw') set(el, v.swFmt(v.swMs));
      else if (k === 'fbar') el.style.width = v.fProg + '%';
      else if (k.startsWith('city:')) { const c = v.cities.find((x) => x.id === k.slice(5)); if (c) set(el, c.text.replace(/^0/, '')); }
      else if (k.startsWith('tbar:')) { const t = v.timers.find((x) => x.id === k.slice(5)); if (t) el.style.width = v.tProg(t) + '%'; }
      else if (k.startsWith('te:')) { const t = v.timers.find((x) => x.id === k.slice(3)); if (t && t.run) set(el, t.name + ' \u00b7 ends ' + v.tEnds(t)); }
      else if (k.startsWith('t:')) { const t = v.timers.find((x) => x.id === k.slice(2)); if (t) set(el, dur(v.tLeft(t))); }
    }
  }
  // ---------- toast ----------
  const say = (message, undo, kind) => {
    const show = () => { toast({ message, kind: kind || 'ok', action: undo ? { label: 'Undo', run: async () => { await undo(); await refresh(); toast({ message: 'Undone' }); placeToast(); } } : null }); placeToast(); };
    const t0 = performance.now(), wait = () => (document.querySelector('.sheet.is-leaving') && performance.now() - t0 < 700 ? requestAnimationFrame(wait) : show()); wait();
  };
  // the engine answers {msg, undo} or {error, message}; both end here
  async function finish(r, quiet) { await refresh(); if (!r) return; if (r.error) say(r.message, null, 'error'); else if (r.msg && !quiet) say(r.msg, r.undo); }
  async function change(fn, o = {}) { await ensure(); const r = await fn(); await finish(r, o.quiet); }

  // ---------- sheets ----------
  const setHead = (h3, c) => { h3.innerHTML = esc(c.t) + (c.sub ? `<small>${esc(c.sub)}</small>` : ''); };
  async function prepare(n) {
    if (n === 'settings') { const au = await getAuto(); D.auto = au ? { rules: au.rules, modes: await au.modes(), props: await au.proposals(), runs: await au.runs() } : null; }
    if (n === 'sleep') D.sleep = { plan: await E.sleepPlan().catch(() => null) };
    if (n === 'link') D.links = await E.focusLinks().catch(() => ({ blocks: [], tasks: [] }));
    if (n === 'brief') { const v = V(); D.brief = await E.briefing({ dayLong: v.dateL, next: v.next ? { text: v.nextText } : null, use24: v.use24 }).catch(() => null); }
    if (n === 'insights') D.ins = await E.insightCards().catch(() => []);
    if (n === 'map') D.map = await loaded.mapMod.loadMap().catch(() => null);
    if (n === 'alarm') D.own = await E.C.kv.get('clock.ownSound').catch(() => null);
    if (n === 'convert') { D.cv = D.cv || { date: E.C.today(), time: V().clock }; D.convert = (await import('../../engines/clock/convert.js')).convert; }
    if (n === 'world' && !UI.coords) { try { UI.coords = (await import('../../engines/clock/geo-data.js')).TZ_COORDS; } catch { UI.coords = null; } }
  }
  // on a laptop an existing reminder is edited beside the list, as drawn; everything else stays a side panel
  const spot = (n) => (n === 'alarm' && D.al && D.al.id && host && host.inspect ? host.inspect() : null);
  async function show(n, opener) {
    await ensure(); await loadSheet(n); await prepare(n); const c = SHEETS[n](V(), D); if (!c) return;
    if (handle && !!handle.inline !== !!spot(n)) closeSheet();
    if (handle && handle.inline && handle.el.isConnected) handle.mark = n === 'alarm' && D.al && D.al.id ? 'ck.al.edit|' + D.al.id : '';
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; name = n; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n]; return;
    }
    const open = spot(n) || openSheet; handle = open({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n], mark: n === 'alarm' && D.al && D.al.id ? 'ck.al.edit|' + D.al.id : '', onClose: () => { if (me === handle) { handle = null; name = null; if (n === 'ring') audio.stop(); if (n === 'night') nightScreen(false); } } });
    const me = handle; name = n; handle.el.dataset.app = 'clock'; handle.el.dataset.sheetName = n; handle.el.classList.add('wsheet'); setHead(handle.el.querySelector('h3'), c);
    handle.el.addEventListener('input', onInput);
  }
  function redraw(keepFocus, focusId, v = V()) {
    if (!handle || !handle.el.isConnected || !name) return;
    const c = SHEETS[name](v, D); if (!c) return; const b = handle.body, y = b.scrollTop, a = document.activeElement, inSheet = a && handle.el.contains(a), id = inSheet && a.id, sel = inSheet && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, act = inSheet && !id && a.dataset && a.dataset.act;
    setHead(handle.el.querySelector('h3'), c); b.innerHTML = c.b; b.scrollTop = y; const f = handle.el.querySelector('.sheet-foot'); if (f && c.f) f.innerHTML = c.f;
    const target = id ? handle.el.querySelector('#' + id) : act ? [...handle.el.querySelectorAll('[data-act]')].find((x) => x.dataset.act === act) : null;
    if (target && !target.disabled) { try { target.focus({ preventScroll: true }); if (sel) target.setSelectionRange(sel[0], sel[1]); } catch { /* not a text field */ } }
  }
  const closeSheet = (force) => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); void force; };     // an inline panel closes the same way

  // ---------- ringing: the sheet slides up over whatever is open ----------
  function showRing() {
    const r = E.ringing(); if (!r || name === 'ring') { if (name === 'ring') redraw(); return; }
    const a = r.kind === 'alarm' ? V().E.C.alarmById(r.id) || {} : {};
    if (a.mission && a.mission !== 'none' && (!D.mission || D.mission.ring !== r.key)) D.mission = null;
    closeSheet(); (a.mission && a.mission !== 'none' && !D.mission ? import('../../engines/clock/missions.js').then((M) => { D.mission = { ...M.makeMission(a.mission, Date.now(), { code: a.code }), ring: r.key }; D.answer = ''; }) : Promise.resolve()).then(() => show('ring'));
    const own = r.sound === 'own' ? E.C.kv.get('clock.ownSound') : null; Promise.resolve(own).then((f) => { if (f) audio.setOwn(f.data); if (E.ringing()) audio.ring(r.sound || 'chime', { ramp: !!a.ramp }); });
  }
  const nextRing = () => { if (E.ringing()) showRing(); };

  document.addEventListener('click', (e) => { const m = e.target.closest('.wsheet [data-act="ck.map.tap"]'); if (m && D.map) { D.pick = loaded.mapMod.pickAt(e, m.querySelector('svg'), D.map.coords); if (D.pick) act['map.add'](); else redraw(); } });
  document.addEventListener('pointerdown', () => audio.unlock && audio.unlock(), { once: true, capture: true });     // browsers keep sound off until the first touch (CLK-026)
  const X = { E, getAuto, UI, D, audio, change, finish, say, show, closeSheet, redraw, refresh, nextRing, openApp, nightScreen, syncAmbient: () => syncAmbient(V()), today: () => E.C.today(),
    download: (file, text) => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } catch { say('Could not export here', null, 'error'); } } };
  const { act, inputs } = createActions(X);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="ck."]'); if (!t) return;
    const a = t.dataset.act.slice(3), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = act[k]; if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault();
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); say('Something went wrong. Try again.', null, 'error'); });
  }, true);
  document.addEventListener('change', (e) => { const t = e.target.closest && e.target.closest('[data-chg^="ck."]'); if (!t) return; const k = t.dataset.chg.slice(3); if (k === 'al.file' || k === 'ring.scan' || k === 'al.scan') act[k]('', t); });
  function onInput(e) { const t = e.target, k = t.dataset && t.dataset.in; if (k && inputs[k]) inputs[k](t.value, t); }
  document.addEventListener('input', (e) => { const t = e.target.closest && e.target.closest('.widget[data-type="clock"] [data-in]'); if (t && inputs[t.dataset.in]) inputs[t.dataset.in](t.value, t); });
  document.addEventListener('keydown', (e) => { const t = e.target.closest && e.target.closest('[data-enter]'); if (t && e.key === 'Enter') { e.preventDefault(); const f = act[t.dataset.enter.replace(/^fo\./, 'fo.')]; if (f) f(t.value, t); } });

  // ---------- the clock: every second the watcher looks for what is due ----------
  const timer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden && !E.ringing()) return;
    try { await ensure(); if (document.querySelector('.has-view')) return updateLive();                  // someone else's day: watch only, never ring or write
      if (D.room && name === 'together' && (++beats % 15 === 0)) act['tog.beat']();      // the room's line every 15 s while its sheet is open
      const did = await E.tick(); const pre = E.preNudge && E.preNudge(); if (pre) { E.clearPre(); try { audio.preview('chime'); } catch { /* no sound yet */ } say(pre.title + ' in ' + pre.minutes + ' min'); } if (did || E.ringing()) await refresh(); else updateLive(); } catch { /* next tick */ }
  }, tickMs);
  // another app asks for a focus session (Calendar: onOpen('clock', {focus}); bus event focus.requested). focus: {label|title, blockId?, eventId?, taskId?, minutes?}
  async function focusFrom(f = {}) {
    await ensure(); const label = String(f.label || f.title || '').slice(0, 80), o = { label, source: f.blockId ? 'block' : f.taskId ? 'task' : f.eventId ? 'event' : 'manual' };
    for (const k of ['blockId', 'taskId', 'eventId']) if (f[k]) o[k] = f[k];
    if (+f.minutes >= 1 && +f.minutes <= 180) o.work = Math.round(+f.minutes);
    const r = await E.startFocus(o); UI.tab.sheet = 'focus'; await refresh(); await show('clock');
    if (r) say(r.msg, r.undo); else say('A focus session is already running.', null);
    return r;
  }
  if (E.C.bus && E.C.bus.on) E.C.bus.on('focus.requested', (e) => { focusFrom((e && e.data) || {}).catch(() => {}); });
  return { refresh, ensure, setHost: (h) => { host = h; }, show, open: show, focusFrom, acts: Object.keys(act), engine: E, audio, dispose() { clearInterval(timer); audio.stop(); } };
}
