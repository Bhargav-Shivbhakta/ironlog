// The Clock widget on Today: registers into the widget registry, draws S / M / L / Wide / Tall, opens the sheets, routes every control (data-act="ck.<name>|<arg>"),
// ticks once a second (text only, unless something finished), and shows the ringing sheet when an alarm, timer or focus phase is due.
import { openSheet } from '../../core/ui/sheet.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { viewOf } from './model.js';
import { body } from './views.js';
import * as SH from './sheets.js';
import * as S2 from './sheets2.js';
import { fit } from './fit.js';
import { mapSheet, loadMap, pickAt } from './map.js';
import { createActions } from './actions.js';
import { createAudio } from './audio.js';
import { dur } from '../../engines/clock/time.js';

const SHEETS = { clock: SH.clock, world: SH.world, alarm: SH.alarm, timer: SH.timer, ring: SH.ring, settings: S2.settings, more: S2.more, sleep: S2.sleep, link: S2.link, goal: S2.goal, history: S2.history, insights: S2.insights, together: S2.together, map: mapSheet };
const DETENT = { clock: 'large', world: 'large', alarm: 'large', timer: 'large', ring: 'medium', settings: 'large', more: 'medium', sleep: 'large', link: 'large', goal: 'large', history: 'large', insights: 'large', together: 'medium', map: 'large' };
// deps: {engine, auto, registry, kv?, audio?, openApp?}
export function installClock({ engine: E, auto, registry, audio = createAudio(), openApp = () => {}, tickMs = 1000 }) {
  const UI = { tab: {}, coords: null }, D = {}; let handle = null, name = null, ready = null;
  if (typeof document !== 'undefined' && !document.querySelector('link[data-clock-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./clock.css', import.meta.url).href; l.dataset.clockCss = ''; document.head.append(l); }
  const ensure = () => (ready = ready || E.load().then(() => { if (auto && auto.wire && E.C.bus) auto.wire(E.C.bus); }));
  const V = () => viewOf(E, UI);
  registry.register({ type: 'clock', app: 'clock', title: 'Clock', icon: 'alarm-clock', async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: body(V(), size, size) }; } });

  // ---------- drawing ----------
  async function refresh() {
    await ensure(); const v = V();
    for (const el of document.querySelectorAll('.widget[data-type="clock"]')) { const b = el.querySelector('.widget-body'), size = el.dataset.size; if (b && el.dataset.state !== 'loading') b.innerHTML = body(v, size, size); }
    fit(); redraw(false, null, v); showRing(); syncAmbient(v);
  }
  let amb = '';
  function syncAmbient(v) {                                                // a quiet sound while a focus work phase runs; stops with it
    const want = v.focusOn && !v.f.paused && v.f.phase === 'work' ? v.prefsFocus.ambient || '' : '';
    if (want === amb) return; amb = want; if (want) { if (!audio.ambient(want)) amb = ''; } else audio.stopAmbient();
  }
  function updateLive() {                                                  // text only, every second: no flicker, no lost focus
    const v = V(); syncAmbient(v); const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    for (const el of document.querySelectorAll('.widget[data-type="clock"] [data-live], .wsheet [data-live], .sheet [data-live]')) {
      const k = el.dataset.live;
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
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  async function prepare(n) {
    if (n === 'settings') { D.auto = { rules: auto.rules, modes: await auto.modes(), props: await auto.proposals(), runs: await auto.runs() }; }
    if (n === 'sleep') D.sleep = { plan: await E.sleepPlan().catch(() => null) };
    if (n === 'link') D.links = await E.focusLinks().catch(() => ({ blocks: [], tasks: [] }));
    if (n === 'insights') D.ins = await E.insightCards().catch(() => []);
    if (n === 'map') D.map = await loadMap().catch(() => null);
    if (n === 'world' && !UI.coords) { try { UI.coords = (await import('../../engines/clock/geo-data.js')).TZ_COORDS; } catch { UI.coords = null; } }
  }
  async function show(n, opener) {
    await ensure(); await prepare(n); const c = SHEETS[n](V(), D); if (!c) return;
    if (handle && handle.el.isConnected) {
      setHead(handle.el.querySelector('h3'), c); handle.body.innerHTML = c.b; let f = handle.el.querySelector('.sheet-foot');
      if (c.f) { if (!f) { f = document.createElement('div'); f.className = 'sheet-foot'; handle.el.append(f); } f.innerHTML = c.f; } else if (f) f.remove();
      handle.body.scrollTop = 0; name = n; handle.el.dataset.sheetName = n; handle.el.dataset.detent = DETENT[n]; return;
    }
    handle = openSheet({ title: c.t, body: c.b, footer: c.f || '', detent: DETENT[n], onClose: () => { if (me === handle) { handle = null; name = null; if (n === 'ring') audio.stop(); } } });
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
  const closeSheet = (force) => { if (!handle) return; const h = handle; handle = null; name = null; h.close(true); void force; };

  // ---------- ringing: the sheet slides up over whatever is open ----------
  function showRing() {
    const r = E.ringing(); if (!r || name === 'ring') { if (name === 'ring') redraw(); return; }
    closeSheet(); show('ring'); const v = V(); audio.ring(r.sound || 'chime', { ramp: !!(v.E.C.alarmById(r.id) || {}).ramp });
  }
  const nextRing = () => { if (E.ringing()) showRing(); };

  document.addEventListener('click', (e) => { const m = e.target.closest('.wsheet [data-act="ck.map.tap"]'); if (m && D.map) { D.pick = pickAt(e, m.querySelector('svg'), D.map.coords); redraw(); } });
  document.addEventListener('pointerdown', () => audio.unlock && audio.unlock(), { once: true, capture: true });     // browsers keep sound off until the first touch (CLK-026)
  const X = { E, auto, UI, D, audio, change, finish, say, show, closeSheet, redraw, refresh, nextRing, openApp, today: () => E.C.today(),
    download: (file, text) => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } catch { say('Could not export here', null, 'error'); } } };
  const { act, inputs } = createActions(X);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act^="ck."]'); if (!t) return;
    const a = t.dataset.act.slice(3), i = a.indexOf('|'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1), f = act[k]; if (!f) return;
    e.stopPropagation(); if (t.tagName === 'A') e.preventDefault();
    Promise.resolve(f(v, t)).catch((x) => { console.error(x); say('Something went wrong. Try again.', null, 'error'); });
  }, true);
  function onInput(e) { const t = e.target, k = t.dataset && t.dataset.in; if (k && inputs[k]) inputs[k](t.value, t); }
  document.addEventListener('input', (e) => { const t = e.target.closest && e.target.closest('.widget[data-type="clock"] [data-in]'); if (t && inputs[t.dataset.in]) inputs[t.dataset.in](t.value, t); });
  document.addEventListener('keydown', (e) => { const t = e.target.closest && e.target.closest('[data-enter]'); if (t && e.key === 'Enter') { e.preventDefault(); const f = act[t.dataset.enter.replace(/^fo\./, 'fo.')]; if (f) f(t.value, t); } });

  // ---------- the clock: every second the watcher looks for what is due ----------
  const timer = setInterval(async () => {
    if (typeof document !== 'undefined' && document.hidden && !E.ringing()) return;
    try { await ensure(); const did = await E.tick(); if (did || E.ringing()) await refresh(); else updateLive(); } catch { /* next tick */ }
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
  return { refresh, show, open: show, focusFrom, acts: Object.keys(act), engine: E, audio, dispose() { clearInterval(timer); audio.stop(); } };
}
