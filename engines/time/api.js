// Time engine (docs/architecture/03-engines-foundation.md #13). One source of "now" and "today".
import * as C from './civil.js';

const defaultScheduler = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h) };

export function createTime({ bus, clock = Date.now, zone, weekStart = 'mon', scheduler = defaultScheduler, deviceZone = C.deviceZone } = {}) {
  let tz = zone || deviceZone();
  let ws = weekStart; C.normaliseWeekStart(ws);
  let follow = !zone;
  let lastDate = C.dateKey(clock(), tz);
  let lastMinute = Math.floor(clock() / 60000);
  let running = false, handle = null;
  const dayCbs = new Set(), minCbs = new Set();

  const emit = (type, data) => bus && bus.emit(type, data, { owner: null });
  const sub = (set, cb) => { set.add(cb); return () => set.delete(cb); };

  function afterZoneChange(from, to) {
    emit('time.zoneChanged', { from, to });
    check();
  }

  function check() {
    if (follow) { const dz = deviceZone(); if (dz !== tz && C.isZone(dz)) { const from = tz; tz = dz; afterZoneChange(from, dz); return; } }
    const t = clock();
    const date = C.dateKey(t, tz);
    if (date !== lastDate) {
      lastDate = date;
      emit('time.dayChanged', { date });
      for (const cb of [...dayCbs]) cb(date);
    }
    const minute = Math.floor(t / 60000);
    if (minute !== lastMinute) {
      lastMinute = minute;
      const parts = C.toZone(t, tz);
      for (const cb of [...minCbs]) cb(parts);
    }
  }

  function setZone(next) {
    if (!C.isZone(next)) throw new Error(`unknown time zone "${next}"`);
    follow = false;
    if (next === tz) return;
    const from = tz; tz = next; afterZoneChange(from, next);
  }

  function tick() {
    if (!running) return;
    check();
    handle = scheduler.set(tick, 60000 - (clock() % 60000) + 50);
  }
  function start() { if (running) return; running = true; handle = scheduler.set(tick, 60000 - (clock() % 60000) + 50); }
  function stop() { running = false; if (handle != null) scheduler.clear(handle); handle = null; }

  if (bus) bus.on('locale.changed', (e) => { if (e.data.weekStart != null) { C.normaliseWeekStart(e.data.weekStart); ws = e.data.weekStart; } }, { order: 2 });

  return {
    now: () => clock(),
    today: () => C.dateKey(clock(), tz),
    dateKey: (t) => C.dateKey(t ?? clock(), tz),
    addDays: C.addDays, daysBetween: C.daysBetween, weekday: C.weekday,
    weekOf: (key) => C.weekOf(key ?? C.dateKey(clock(), tz), ws),
    weekStart: () => ws,
    zone: () => tz, setZone, followDevice: (on = true) => { follow = on; },
    toZone: (t, z = tz) => C.toZone(t, z),
    at: (key, time, z = tz) => C.zonedToEpoch(key, time, z),
    onMinute: (cb) => sub(minCbs, cb), onDayChange: (cb) => sub(dayCbs, cb),
    check, start, stop,
  };
}
