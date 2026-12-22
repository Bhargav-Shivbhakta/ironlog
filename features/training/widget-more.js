// The device side of the logger and the newer controls: the rest-over beep (TRN-074), keeping the screen awake in a guided session (TRN-126),
// the day being logged, delete a set, remove for good, ending a session, deleting history rows, the full backup, and keeping toasts off an open sheet.
import { placeToast } from '../toast-place.js';
import { toast } from '../../core/ui/toast.js';
import { daysBetween } from '../../engines/time/civil.js';

// x: {m, D, engine, say, done, show, redraw, closeSheet, refresh, sheetName, download}
export function installMore({ m, D, engine, say, done, show, redraw, closeSheet, refresh, sheetName, download }) {
  // ---- sound: made ready by any tap, so it can play when the timer ends ----
  let audio = null;
  const unlock = () => { try { const A = window.AudioContext || window.webkitAudioContext; if (!audio && A) audio = new A(); if (audio && audio.state === 'suspended') audio.resume(); } catch { /* no sound here */ } };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-act^="t."]')) unlock(); }, true);
  function beep() {
    if (!audio) return;
    try { [1046.5, 1046.5, 1318.5, 1046.5, 1318.5, 1568].forEach((freq, i) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.26;
      o.type = 'square'; o.frequency.value = freq; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.9, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22); o.start(at); o.stop(at + 0.24); }); } catch { /* the toast and vibration still say it */ }
  }
  // ---- screen awake while the guided session is on screen ----
  let lock = null, want = false;
  const status = (t) => { D.wake = t; if (sheetName() === 'guided') redraw(); };
  async function acquire() {
    if (!('wakeLock' in navigator)) return status('This browser can’t keep the screen awake');
    try { const l = await navigator.wakeLock.request('screen'); if (!want) { l.release(); return; } lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); status('Screen stays awake'); } catch { status('Couldn’t keep the screen awake'); }
  }
  const sheetClosed = () => { want = false; const l = lock; lock = null; if (l) l.release().catch(() => {}); };
  function guidedOpened() { if (want) return; want = true; acquire(); m.act.guidedOn().then(refresh); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && want && !lock) acquire(); });
  // ---- a toast never lies over an open sheet's buttons: it sits above the sheet as it really is ----
  function clearOfSheet() {
    const sh = [...document.querySelectorAll('.sheet--bottom:not(.is-leaving)')].pop(), layer = document.querySelector('.toast-layer');
    if (!sh || !layer || !layer.firstElementChild) return;
    const h = sh.offsetHeight + 16, room = window.innerHeight - 64;      // the layout height: the slide-in does not change it
    layer.style.bottom = Math.min(h, room) + 'px';
  }
  async function open(date) { closeSheet(); D.ck = null; await m.act.openDate(date); await refresh(); }
  const hist = async () => { if (sheetName() === 'history') await show('history'); };
  async function endNow() { closeSheet(); const r = await m.act.endSession(); await done(r); }
  const acts = {
    'day.open': (d) => open(d), 'day.go': () => open(D.dayPick || m.state.date), 'day.today': () => open(null),
    delset: (a) => { const [x, i] = a.split('|').map(Number); closeSheet(); return m.act.delSet(x, i).then(done); },
    'remove.good': () => { closeSheet(); return m.act.removeForGood().then(done); },
    'add.set': (a) => { const [k, v] = a.split('|'); D.add[k] = v; redraw(); },
    'fl.clear': () => { const f = m.guided(); f.w = ''; f.r = ''; f.eff = ''; redraw(); },
    'fl.add': async () => { const r = await m.act.addSet(); m.resetGuided(); await done(r); },
    'fl.end': async () => { if (!m.state.saved && m.anyDone()) return show('endconfirm'); return endNow(); },
    'fl.end.force': endNow,
    'hist.rm': async (a) => { const i = a.indexOf('|'), table = a.slice(0, i), r = await engine.history.deleteRows(table, [a.slice(i + 1)]); if (!r) return; await m.load(); await hist(); await refresh();
      toast({ message: r.toast, action: { label: 'Undo', run: async () => { await engine.history.undo(); await m.load(); await hist(); await refresh(); } } }); placeToast(); clearOfSheet(); },
    'bk.x': async () => { const b = await m.day.exportBackup(); download(b.text, b.filename); D.csvRes = b.count + ' records saved as ' + b.filename; redraw(); },
    'bk.restore': async () => { const r = D.restore; D.restore = null; closeSheet(); if (!r) return; const n = await m.day.restoreBackup(r.records); await refresh(); say({ msg: n + ' records restored', noUndo: true }); },
  };
  async function onFileOrDate(t, k) {
    if (k === 'day') { D.dayPick = t.value && t.value <= m.today() ? t.value : null; return; }
    if (k === 'ck.date') { if (!t.value || !D.ck) return; D.ck.day = Math.max(0, daysBetween(t.value, m.today())); return show('checkin'); }
    const f = t.files && t.files[0]; if (!f) return;
    const res = m.day.readBackup(await f.text()); t.value = '';
    if (res.error) { D.csvRes = res.error; return redraw(); }
    D.restore = res; await show('restorecf');
  }
  return { acts, beep, guidedOpened, sheetClosed, clearOfSheet, onFileOrDate };
}
