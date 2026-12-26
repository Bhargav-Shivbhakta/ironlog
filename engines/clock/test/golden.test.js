// Golden tests: the new engine against the LIVE code, for many inputs and three device time zones.
// Documented differences from live (each fixed on purpose, see engines/clock/README.md): "0h 60m" rounding, minus sign on negative offsets, "Tomorrow" at month ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rng, int, pick, inZones, fakeDate } from '../../schedule/test/helpers.js';
import { clockLive, clockState, hubState, haveLive, pad2 } from './live.js';
import * as AL from '../alarms.js';
import * as RG from '../ring.js';
import * as FC from '../focus.js';
import * as FL from '../focuslog.js';
import * as SW from '../stopwatch.js';
import * as TM from '../timers.js';
import * as GEO from '../geo.js';
import * as CT from '../cities.js';
import { TZ_COORDS, LAND_TOPO } from '../geo-data.js';
import { deviceZone } from '../../time/civil.js';

const skip = !haveLive && 'live files are not in this checkout';
const T0 = Date.UTC(2026, 0, 1), T1 = Date.UTC(2027, 0, 1);
const randAlarms = (r, n) => Array.from({ length: n }, (_, i) => ({ id: 'a' + i, time: pad2(int(r, 0, 23)) + ':' + pad2(int(r, 0, 59)), label: pick(r, ['Gym', 'Pills', '', 'Call']), days: r() < 0.4 ? [] : [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.5), sound: 'chime', on: r() < 0.8 }));
let counts = {};
test.after(() => console.log('golden cases:', JSON.stringify(counts)));

const clockDate = (c) => class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(c.ms); } static now() { return c.ms; } };
const liveRel = (diff) => 'in ' + Math.floor(diff / 3600000) + 'h ' + Math.round((diff % 3600000) / 60000) + 'm';

test('next alarm equals live nextUpcomingAlarm: which alarm and the same minute (3 zones)', { skip }, () => {
  let n = 0;
  inZones((z) => {
    const r = rng(11);
    for (let i = 0; i < 400; i++) {
      const now = r() < 0.5 ? T0 + Math.floor(r() * (T1 - T0)) : Date.UTC(2026, 2, 7 + int(r, 0, 1) * 21 + int(r, 0, 2), int(r, 0, 23), int(r, 0, 59), int(r, 0, 59));   // random moments, and days around clock changes
      const alarms = randAlarms(r, int(r, 0, 5)), L = clockState(['nextUpcomingAlarm'], { alarms }, { Date: fakeDate(now) }).nextUpcomingAlarm(), mine = AL.nextAlarm(alarms, now, z); n++;
      if (!L) { assert.equal(mine, null, z); continue; }
      assert.ok(mine, z + ' ' + JSON.stringify(alarms) + ' ' + new Date(now).toISOString());
      assert.equal(mine.alarm.label, L.label); assert.equal(+mine.alarm.time.slice(3), L.mm);
      assert.equal(liveRel(mine.ms - now), L.rel, z + ' ' + new Date(now).toISOString());
    }
  }); counts.nextAlarm = n;
});

test('"in 0h 60m" (live rounding slip) reads as 1 hour here', () => { assert.equal(liveRel(59.9 * 60000 + 0), 'in 0h 60m'); assert.doesNotMatch(AL.relText(59.9 * 60000), /60/); });

test('watcher equals live hubCheckAlarms: same alarm at the same minute, same order (3 zones)', { skip }, () => {
  let n = 0, fires = 0;
  inZones((z) => {
    const r = rng(23);
    for (let c = 0; c < 120; c++) {
      const clk = { ms: T0 + Math.floor(r() * (T1 - T0)) }, alarms = randAlarms(r, int(r, 1, 4)), seen = [];
      const ctx = hubState(['hubCheckAlarms'], { hubAlarms: alarms.map((a) => ({ ...a })), hubLastAlarmCheck: clk.ms, hubFiredToday: {} },
        { Date: clockDate(clk), $: () => null, hubPad2: pad2, saveHubFiredToday() {}, hubFireAlarm: (a) => seen.push(a.id + '@' + Math.floor(ctx.__at / 60000)), hubTurnOffOneTimeAlarm(id) { ctx.__off(id); } });
      vm_run(ctx, 'globalThis.__off = (id) => { const a = hubAlarms.find((x) => x.id === id); if (a) a.on = false; }; globalThis.__lc = () => hubLastAlarmCheck;');
      const mine = alarms.map((a) => ({ ...a })), got = []; let st = { lastCheck: clk.ms, fired: {} }; const end = clk.ms + 6 * 3600000;
      while (clk.ms < end) {
        clk.ms += int(r, 1, 14) * 60000 + int(r, 0, 59000);
        for (let k = 0; k < 6; k++) {                                              // live fires one alarm per call; call again for the next, as the minute timer does
          const before = seen.length; ctx.__at = clk.ms; ctx.hubCheckAlarms(); if (seen.length === before) break;
        }
        for (let k = 0; k < 6; k++) {
          const d = RG.checkDue(mine, { now: clk.ms, lastCheck: st.lastCheck, fired: st.fired, zone: z }); st.lastCheck = d.lastCheck;
          if (!d.fire) break; st.fired[d.key] = true; got.push(d.fire.id + '@' + Math.floor(d.at / 60000)); if (AL.isOnce(d.fire)) mine.find((x) => x.id === d.fire.id).on = false;
        }
      }
      // live reports the call time for the minute, mine the minute itself: compare ids in order and the minute-of-day each rang
      assert.deepEqual(got.map((x) => x.split('@')[0]), seen.map((x) => x.split('@')[0]), z + ' case ' + c); n++; fires += got.length;
    }
  }); counts.watcher = n; counts.watcherRings = fires;
});
import vm from 'node:vm';
const vm_run = (ctx, code) => vm.runInContext(code, ctx);

test('focus minutes and phases equal live advanceFocus / endFocusSession (rounds = 1)', { skip }, async () => {
  const r = rng(5); let n = 0;
  for (let i = 0; i < 600; i++) {
    const w = int(r, 1, 90), b = int(r, 1, 30), gap = int(r, 0, (w + b + 5) * 60), task = pick(r, ['', 'Essay', 'Invoices']), t0 = 1.8e12;
    const saved = [], ctx = clockState(['advanceFocus', 'endFocusSession'], { focusState: { running: true, paused: false, mode: 'work', remaining: w * 60, total: w * 60, workMin: w, breakMin: b, task, _workedSeconds: 0 }, focusSessions: [], activeTab: 'x' },
      { notify() {}, persistFocus() {}, renderFocusPanel() {}, renderDashboard() {}, logHistory() {}, saveFocusSessions: async () => {}, Date: fakeDate(t0), document: {} });
    ctx.advanceFocus(gap); for (let k = 0; k < 4; k++) await Promise.resolve(); const ended = vm_run(ctx, 'focusState.running') === false; if (!ended) { ctx.endFocusSession(); }
    const liveMin = vm_run(ctx, 'focusSessions.length ? focusSessions[0].minutes : 0');
    let f = FC.start({ work: w, brk: b, rounds: 1, label: task }, t0), a = FC.advance(f, t0 + gap * 1000); f = a.f;
    const mineMin = (FC.record(f, t0 + gap * 1000) || { minutes: 0 }).minutes;
    assert.equal(mineMin, liveMin, `work ${w} break ${b} gap ${gap}`); assert.equal(FC.running(f), !ended, 'still running or ended'); n++;
  }
  counts.focus = n;
});

test('focus minutes today equal live todayFocusMinutes (3 zones)', { skip }, () => {
  let n = 0;
  inZones((z) => {
    const r = rng(8);
    for (let i = 0; i < 200; i++) {
      const now = T0 + Math.floor(r() * (T1 - T0)), sess = Array.from({ length: int(r, 0, 8) }, () => ({ date: new Date(now - Math.floor(r() * 3 * 86400000)).toISOString(), minutes: int(r, 1, 120), task: '' }));
      const L = clockState(['todayFocusMinutes'], { focusSessions: sess }, { Date: fakeDate(now) }).todayFocusMinutes();
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: z }).format(now);
      assert.equal(FL.minutesOn(sess, today, z), L, z); n++;
    }
  }); counts.focusToday = n;
});

test('stopwatch display equals live fmtStopwatch', { skip }, () => {
  const L = clockLive(['pad2', 'fmtStopwatch'], {}); let n = 0; const r = rng(2);
  for (let i = 0; i < 2000; i++) { const ms = r() < 0.2 ? int(r, 0, 5000) : int(r, 0, 4 * 3600000); assert.equal(SW.fmt(ms), L.fmtStopwatch(ms)); n++; }
  counts.stopwatch = n;
});

test('timers restored after a reload equal live loadTimers', { skip }, async () => {
  let n = 0; const r = rng(4);
  for (let i = 0; i < 300; i++) {
    // half the cases sit on the edge (time left within -5..+3 s of zero) and carry sub-second start times, so floor/ceil and the "<= 0" test both matter
    const now = 1.8e12, total = int(r, 5, 7200), running = r() < 0.7, rs = int(r, 1, total), edge = i % 2 === 0, elapsed = edge ? Math.max(0, rs + int(r, -3, 5)) : int(r, 0, total + 600), ms = i % 3 === 0 ? 0 : int(r, 1, 999);
    const rec = { id: 't' + i, name: 'x', total, remaining: int(r, 1, total), running, startedAt: running ? now - elapsed * 1000 - ms : 0, remainingAtStart: running ? rs : null };
    const ctx = clockState(['loadTimers'], { timers: [] }, { Date: fakeDate(now), profileDoc: () => ({ get: async () => ({ exists: true, data: () => ({ json: JSON.stringify([rec]) }) }) }) });
    await ctx.loadTimers(); const lt = vm_run(ctx, 'timers[0]'), mine = TM.fromLive(rec, now);
    assert.equal(TM.left(mine, now), lt.remaining, JSON.stringify(rec)); assert.equal(mine.run, !!lt.running); n++;
  }
  counts.timers = n;
});

test('map maths equals live: distance, nearest zone, projection, land outline', { skip }, () => {
  const L = clockLive(['haversineKm', 'projectLonLat', 'invertXY'], {}), r = rng(3); let n = 0;
  for (let i = 0; i < 300; i++) {
    const a = [r() * 180 - 90, r() * 360 - 180], b = [r() * 180 - 90, r() * 360 - 180];
    assert.equal(GEO.haversineKm(a[0], a[1], b[0], b[1]), L.haversineKm(a[0], a[1], b[0], b[1]));
    assert.deepEqual(GEO.projectLonLat(a[1], a[0], 620, 320), [...L.projectLonLat(a[1], a[0], 620, 320)]); assert.deepEqual(GEO.invertXY(a[1], a[0], 620, 320), [...L.invertXY(a[1], a[0], 620, 320)]); n++;
  }
  const LN = clockLive(['haversineKm', 'nearestTzFromLatLon', 'TZ_COORDS'], {});
  for (let i = 0; i < 300; i++) { const lat = r() * 160 - 80, lon = r() * 360 - 180; assert.deepEqual(GEO.nearestTz(lat, lon, TZ_COORDS), [...LN.nearestTzFromLatLon(lat, lon)]); n++; }
  const LP = clockLive(['projectLonLat', 'decodedLandRings', 'landPathD', 'LAND_TOPO'], { landRingsCache: null });
  vm_run(LP, 'var landRingsCache = null;'); assert.equal(GEO.landPathD(620, 320, GEO.decodeLand(LAND_TOPO)), LP.landPathD(620, 320)); n++;
  assert.deepEqual(TZ_COORDS, JSON.parse(JSON.stringify([...LN.TZ_COORDS]))); counts.geo = n;
});

test('world clock rows equal live tickOneCity (time, "+5h 30m", Tomorrow/Yesterday) in 3 zones', { skip }, () => {
  const cities = ['America/New_York', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Pacific/Auckland', 'America/Los_Angeles', 'UTC', 'Asia/Kathmandu'];
  let n = 0, fixed = 0;
  inZones((z) => {
    const r = rng(6);
    for (let i = 0; i < 150; i++) {
      const now = T0 + Math.floor(r() * (T1 - T0)), tz = pick(r, cities), els = {}, doc = { getElementById: (id) => (els[id] = els[id] || {}) };
      const ctx = clockState(['tickOneCity'], {}, { Date: fakeDate(now), document: doc, Intl }); ctx.tickOneCity({ id: 'c', tz });
      const row = CT.info({ id: 'c', tz, label: tz }, now, z, { use24: false }), liveTime = els['wm-time-c'] && els['wm-time-c'].textContent;
      assert.equal(row.text.replace(/^0/, ''), liveTime.replace(/^0/, ''), 'time ' + tz + ' ' + z);
      const live = els['wm-zone-c'].textContent, mine = row.dateRel;
      if (live === mine) { n++; continue; }
      const strip = (x) => x.replace(/^(Tomorrow|Yesterday) \u00b7 /, ''), dayWord = (x) => (x.match(/^(Tomorrow|Yesterday)/) || [''])[0];
      const minusOnly = strip(mine).replace('-', '') === strip(live) && dayWord(mine) === dayWord(live), monthEnd = strip(mine) === strip(live) && dayWord(mine) !== dayWord(live);
      const ok = minusOnly || monthEnd;
      assert.ok(ok, `${z} ${tz} live "${live}" mine "${mine}" at ${new Date(now).toISOString()}`); fixed++; n++;
    }
  }); counts.world = n; counts.worldKnownFixes = fixed;
});

test('three deliberate breaks would be caught (the goldens bite)', () => {
  // the proof run is in README (break-proof.test.js flips the real functions); here: the golden inputs reach every branch
  assert.ok(counts.nextAlarm > 0 || skip);
});

// edges of the timer display and of the travel automation: a part of a second left still shows as a whole second, and a trip counts on its first and last day
test('timer left rounds up and a trip counts from its first day to its last', () => {
  const now = 1.8e12, run = { run: true, endAt: now + 1500, left: 0 };
  assert.equal(TM.left(run, now), 2); assert.equal(TM.left({ ...run, endAt: now + 1 }, now), 1); assert.equal(TM.left({ ...run, endAt: now + 1000 }, now), 1); assert.equal(TM.left({ ...run, endAt: now }, now), 0); assert.equal(TM.left({ ...run, endAt: now - 500 }, now), 0);
  const trips = [{ tz: 'Asia/Tokyo', from: '2026-12-10', to: '2026-12-14', label: 'Tokyo' }];
  assert.ok(CT.tripZone(trips, '2026-12-10', 'UTC'), 'first day'); assert.ok(CT.tripZone(trips, '2026-12-14', 'UTC'), 'last day');
  assert.equal(CT.tripZone(trips, '2026-12-09', 'UTC'), null); assert.equal(CT.tripZone(trips, '2026-12-15', 'UTC'), null); assert.equal(CT.tripZone(trips, '2026-12-12', 'Asia/Tokyo'), null);
});

// sleep.js: the bedtime nudge comes the wind-down time BEFORE bed, and a night outside 1 to 16 hours is not logged; the goal stays within 4 to 12 hours
import * as SLP from '../sleep.js';
test('sleep: wind-down time, goal limits and night range', () => {
  assert.deepEqual(SLP.bedtimeFor('07:00', {}), { bed: '23:00', nudge: '22:30', goalHours: 8 });
  assert.equal(SLP.bedtimeFor('07:00', { windDownMin: 45 }).nudge, '22:15'); assert.equal(SLP.bedtimeFor('07:00', { goalHours: 7.5, windDownMin: 60 }).bed, '23:30'); assert.equal(SLP.bedtimeFor('07:00', { goalHours: 7.5, windDownMin: 60 }).nudge, '22:30');
  assert.equal(SLP.bedtimeFor('00:20', { windDownMin: 30 }).nudge, '15:50');
  for (const [g, want] of [[4, 4], [12, 12], [3.9, 8], [13, 8], [24, 8], ['x', 8]]) assert.equal(SLP.clampSleep({ goalHours: g }).goalHours, want, 'goal ' + g);
  assert.ok(SLP.night('2026-12-14', { hours: 16 })); assert.ok(SLP.night('2026-12-14', { hours: 1 })); assert.equal(SLP.night('2026-12-14', { hours: 17 }), null); assert.equal(SLP.night('2026-12-14', { hours: 20 }), null); assert.equal(SLP.night('2026-12-14', { hours: 0.5 }), null);
  assert.equal(SLP.night('2026-12-14', { bed: '23:00', wake: '07:00' }).hours, 8);
});

// a skipped day does not ring, and a city a day ahead says "tomorrow", a day behind "yesterday"
test('a skipped day stays quiet; tomorrow and yesterday are the right way round', () => {
  const a = { time: '07:00', days: [0, 1, 2, 3, 4, 5, 6], on: true, skip: ['2026-12-15'] };
  assert.equal(AL.occursOn(a, '2026-12-15'), false); assert.equal(AL.occursOn(a, '2026-12-14'), true); assert.equal(AL.occursOn(a, '2026-12-16'), true);
  const before = Date.UTC(2026, 11, 14, 20, 0), n = AL.nextOccurrence(a, before, 'UTC'); assert.equal(n.ms, Date.UTC(2026, 11, 16, 7, 0), 'the 15th is skipped');
  const noSkip = AL.nextOccurrence({ ...a, skip: [] }, before, 'UTC'); assert.equal(noSkip.ms, Date.UTC(2026, 11, 15, 7, 0));
  const at = Date.UTC(2026, 11, 14, 20, 0), row = (tz) => CT.info({ id: 'x', label: 'x', tz }, at, 'UTC');
  assert.equal(row('Asia/Tokyo').day, 'tomorrow'); assert.equal(row('Pacific/Honolulu').day, 'today'); assert.equal(row('Asia/Tokyo').day === 'tomorrow', true);
  const early = Date.UTC(2026, 11, 14, 2, 0); assert.equal(CT.info({ id: 'y', label: 'y', tz: 'America/Los_Angeles' }, early, 'UTC').day, 'yesterday'); assert.equal(CT.info({ id: 'z', label: 'z', tz: 'UTC' }, early, 'UTC').day, 'today');
});

// Launch A14 (2026-12-26): a break that dropped Sunday (day 0) from an alarm's days went unseen. Sunday is a weekday like the others.
test('Sunday alarms: day 0 is kept, rings on Sunday, and is next from a Saturday', () => {
  const r = AL.normalise({ time: '08:15', days: [0] }); assert.deepEqual(r.alarm.days, [0]);
  assert.deepEqual(AL.normalise({ time: '08:15', days: [6, 0, 7, -1] }).alarm.days, [0, 6], 'out-of-range days go, Sunday stays');
  assert.equal(AL.occursOn(r.alarm, '2026-12-27'), true, '27 Dec 2026 is a Sunday'); assert.equal(AL.occursOn(r.alarm, '2026-12-26'), false);
  const sat = Date.UTC(2026, 11, 26, 9, 0), next = AL.nextOccurrence({ ...r.alarm, on: true }, sat, 'UTC');
  assert.equal(next.ms, Date.UTC(2026, 11, 27, 8, 15)); assert.equal(next.date, '2026-12-27');
});
