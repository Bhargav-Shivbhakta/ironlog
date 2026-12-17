/* Home Hub native bridge: pure mapping code (no DOM, no network, no Capacitor).
   Runs in the iPhone web view AND in node (unit tests). Keep it dependency free.
   Input comes from the Swift plugin (HealthKit) as plain JSON; output is what we write to Firestore.
   Rules this file enforces:
   - de-duplicate by HealthKit sample UUID (workout doc id = "hk_" + uuid; same sample twice = one doc);
   - never overwrite a value the person typed: dailyLogs fields are written only when empty, or when
     our own earlier write put them there (healthSrc.<field> === 'healthkit'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HHCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ASLEEP = { asleep: 1, core: 1, deep: 1, rem: 1 };   // stage names the Swift side sends
  var SESSION_GAP_MS = 2 * 3600 * 1000;                    // asleep blocks closer than 2 h are one night
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function round(v, d) { var m = Math.pow(10, d || 0); return Math.round(v * m) / m; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }

  /* "YYYY-MM-DD" of an ISO instant as seen on a phone whose UTC offset is tzOffsetMin (minutes east of UTC). */
  function localDateKey(iso, tzOffsetMin) {
    var t = new Date(iso).getTime();
    if (!isFinite(t)) return null;
    var d = new Date(t + (tzOffsetMin || 0) * 60000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function dayName(dateKey) { return DAY_NAMES[new Date(dateKey + 'T00:00:00Z').getUTCDay()]; }

  /* ---- sleep -------------------------------------------------------------------------------------
     samples: [{uuid, start, end, stage, source}] stage in inBed|asleep|core|deep|rem|awake.
     Overlaps (Watch + Garmin both writing) are merged so nothing is counted twice. Blocks less than 2 h
     apart form one night; the night belongs to the local date it ends on (the morning check-in date).
     Returns { 'YYYY-MM-DD': {hours, start, end, uuids[]} }. */
  function sleepByNight(samples, tzOffsetMin) {
    var iv = [];
    (samples || []).forEach(function (s) {
      if (!s || !ASLEEP[s.stage]) return;
      var a = new Date(s.start).getTime(), b = new Date(s.end).getTime();
      if (!isFinite(a) || !isFinite(b) || b <= a) return;
      iv.push({ a: a, b: b, uuid: s.uuid });
    });
    iv.sort(function (x, y) { return x.a - y.a; });
    var sessions = [];
    iv.forEach(function (i) {
      var last = sessions[sessions.length - 1];
      if (last && i.a - last.b <= SESSION_GAP_MS) {
        if (i.b > last.b) { last.ms += i.b - Math.max(i.a, last.b); last.b = i.b; }   // overlap: add only the new part
        last.uuids.push(i.uuid);
      } else {
        sessions.push({ a: i.a, b: i.b, ms: i.b - i.a, uuids: [i.uuid] });
      }
    });
    var out = {};
    sessions.forEach(function (s) {
      var key = localDateKey(new Date(s.b).toISOString(), tzOffsetMin);
      var o = out[key] || (out[key] = { hours: 0, start: null, end: null, uuids: [] });
      o.hours += s.ms / 3600000;
      if (!o.start || s.a < new Date(o.start).getTime()) o.start = new Date(s.a).toISOString();
      if (!o.end || s.b > new Date(o.end).getTime()) o.end = new Date(s.b).toISOString();
      o.uuids = o.uuids.concat(s.uuids).slice(0, 50);
    });
    Object.keys(out).forEach(function (k) { out[k].hours = round(out[k].hours, 2); });
    return out;
  }

  /* ---- workouts ---------------------------------------------------------------------------------- */
  function workoutDoc(w, tzOffsetMin) {
    if (!w || !w.uuid || !w.start || !w.end) return null;
    var ms = new Date(w.end).getTime() - new Date(w.start).getTime();
    if (!isFinite(ms) || ms < 0) return null;
    var doc = {
      id: 'hk_' + w.uuid,
      uuid: w.uuid,
      date: localDateKey(w.start, tzOffsetMin),
      type: String(w.type || 'other').slice(0, 40),
      start: new Date(w.start).toISOString(),
      end: new Date(w.end).toISOString(),
      durationMin: round(isNum(w.durationSec) ? w.durationSec / 60 : ms / 60000, 1),
      source: String(w.source || '').slice(0, 60),
      src: 'healthkit'
    };
    if (isNum(w.energyKcal)) doc.energyKcal = Math.round(w.energyKcal);
    if (isNum(w.distanceM)) doc.distanceM = Math.round(w.distanceM);
    return doc;
  }

  /* ---- one record per day ------------------------------------------------------------------------
     raw = {steps:[{date,count}], weights:[{uuid,start,kg}], bodyFat:[{uuid,start,value}],
            restingHr:[{uuid,start,bpm}], sleep:[...see above]}
     Returns { 'YYYY-MM-DD': {date, steps?, sleepHours?, sleepStart?, sleepEnd?, weightKg?, weightUuid?,
                              bodyFatPct?, restingHr?} } */
  function dailyRecords(raw, tzOffsetMin) {
    var days = {};
    function day(k) { return days[k] || (days[k] = { date: k }); }
    (raw.steps || []).forEach(function (s) {
      if (s && s.date && isNum(s.count) && s.count >= 0) day(s.date).steps = Math.round(s.count);
    });
    var sl = sleepByNight(raw.sleep, tzOffsetMin);
    Object.keys(sl).forEach(function (k) {
      if (sl[k].hours <= 0) return;
      var d = day(k); d.sleepHours = round(sl[k].hours, 1); d.sleepStart = sl[k].start; d.sleepEnd = sl[k].end;
    });
    function latestPerDay(list, pick, apply) {
      var best = {};
      (list || []).forEach(function (s) {
        if (!s || !s.start) return;
        var v = pick(s); if (!isNum(v)) return;
        var k = localDateKey(s.start, tzOffsetMin); if (!k) return;
        var t = new Date(s.start).getTime();
        if (!best[k] || t >= best[k].t) best[k] = { t: t, s: s, v: v };
      });
      Object.keys(best).forEach(function (k) { apply(day(k), best[k].v, best[k].s); });
    }
    latestPerDay(raw.weights, function (s) { return s.kg > 20 && s.kg < 400 ? s.kg : NaN; },
      function (d, v, s) { d.weightKg = round(v, 1); d.weightUuid = s.uuid; });
    latestPerDay(raw.bodyFat, function (s) { var v = s.value <= 1.5 ? s.value * 100 : s.value; return v > 1 && v < 80 ? v : NaN; },
      function (d, v) { d.bodyFatPct = round(v, 1); });
    latestPerDay(raw.restingHr, function (s) { return s.bpm > 20 && s.bpm < 220 ? s.bpm : NaN; },
      function (d, v) { d.restingHr = Math.round(v); });
    return days;
  }

  /* ---- never overwrite typed values --------------------------------------------------------------
     existing = current dailyLogs doc data or null. rec = a dailyRecords() entry.
     Returns { fields: {...to write}, src: {field:'healthkit'}, skipped: [fieldnames], create: bool }.
     Training's own field names: weight (kg), sleep (hours), steps. */
  var LOG_FIELDS = [['weight', 'weightKg'], ['sleep', 'sleepHours'], ['steps', 'steps']];
  function planDailyLog(existing, rec) {
    var plan = { fields: {}, src: {}, skipped: [], create: !existing };
    var src = (existing && existing.healthSrc) || {};
    LOG_FIELDS.forEach(function (pair) {
      var f = pair[0], v = rec[pair[1]];
      if (!isNum(v)) return;
      var cur = existing ? existing[f] : null;
      var empty = cur === null || cur === undefined || cur === '' || cur === 0;
      if (empty || src[f] === 'healthkit') {
        if (cur !== v) { plan.fields[f] = v; }
        plan.src[f] = 'healthkit';
      } else {
        plan.skipped.push(f);                   // typed by hand: leave it
      }
    });
    if (plan.create && Object.keys(plan.fields).length) {
      plan.fields.date = rec.date;
      plan.fields.day = dayName(rec.date);
    }
    return plan;
  }

  /* ---- Firestore REST encoding (typed values) ---------------------------------------------------- */
  function encodeValue(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'string') return { stringValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
    var f = {}; Object.keys(v).forEach(function (k) { f[k] = encodeValue(v[k]); });
    return { mapValue: { fields: f } };
  }
  function encodeFields(obj) {
    var f = {}; Object.keys(obj).forEach(function (k) { f[k] = encodeValue(obj[k]); }); return f;
  }
  function decodeValue(v) {
    if (!v) return null;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return v.doubleValue;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
    if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
    return null;
  }
  function decodeFields(fields) {
    var o = {}; Object.keys(fields || {}).forEach(function (k) { o[k] = decodeValue(fields[k]); }); return o;
  }
  /* Body for PATCH .../documents/<path>?updateMask.fieldPaths=a&updateMask.fieldPaths=healthSrc.weight
     Only the listed paths are touched, so the web app's other fields in the same doc stay as they are. */
  function patchRequest(projectId, docPath, fields, src) {
    var paths = Object.keys(fields);
    var body = {}; paths.forEach(function (k) { body[k] = fields[k]; });
    var mask = paths.slice();
    var srcKeys = Object.keys(src || {});
    if (srcKeys.length) { body.healthSrc = {}; srcKeys.forEach(function (k) { body.healthSrc[k] = src[k]; mask.push('healthSrc.' + k); }); }
    var q = mask.map(function (p) { return 'updateMask.fieldPaths=' + encodeURIComponent(p); }).join('&');
    return {
      url: 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(projectId) +
        '/databases/(default)/documents/' + docPath.split('/').map(encodeURIComponent).join('/') + '?' + q,
      body: { fields: encodeFields(body) }
    };
  }
  /* Whole-document write for our own collections (healthDaily, healthWorkouts, healthMeta): mask = all keys. */
  function ownDocRequest(projectId, docPath, obj) {
    return patchRequest(projectId, docPath, obj, null);
  }

  /* ---- small helpers ----------------------------------------------------------------------------- */
  function fingerprint(obj) {                 // cheap change detector so unchanged docs are not re-written
    var s = JSON.stringify(obj, Object.keys(obj).sort()), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return String(h);
  }
  function parseClock(s) {                    // "06:30", "6:30 PM", "18:05" -> minutes since midnight, or null
    var m = /^\s*(\d{1,2}):(\d{2})\s*(am|pm)?\s*$/i.exec(String(s || ''));
    if (!m) return null;
    var h = +m[1], mi = +m[2];
    if (m[3]) { var pm = m[3].toLowerCase() === 'pm'; if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
    return h < 24 && mi < 60 ? h * 60 + mi : null;
  }
  /* Next item for the widget. dayTemplates = {Monday:[{start,end,activity}],...} (Schedule's dayTemplates),
     events = [{title,date,time}] (Schedule's events). nowLocal = {dateKey, minutes}. */
  function nextItem(dayTemplates, events, nowLocal) {
    var cands = [];
    var blocks = (dayTemplates && dayTemplates[dayName(nowLocal.dateKey)]) || [];
    blocks.forEach(function (b) {
      var m = parseClock(b && b.start);
      if (m !== null && m >= nowLocal.minutes && b.activity) cands.push({ m: m, title: String(b.activity), time: b.start });
    });
    (events || []).forEach(function (e) {
      if (!e || e.date !== nowLocal.dateKey || !e.title) return;
      var m = parseClock(e.time);
      if (m !== null && m >= nowLocal.minutes) cands.push({ m: m, title: String(e.title), time: e.time });
    });
    cands.sort(function (a, b) { return a.m - b.m; });
    return cands.length ? { title: cands[0].title.slice(0, 60), time: cands[0].time } : null;
  }

  return {
    localDateKey: localDateKey, dayName: dayName, sleepByNight: sleepByNight, workoutDoc: workoutDoc,
    dailyRecords: dailyRecords, planDailyLog: planDailyLog, encodeFields: encodeFields, decodeFields: decodeFields,
    patchRequest: patchRequest, ownDocRequest: ownDocRequest, fingerprint: fingerprint,
    parseClock: parseClock, nextItem: nextItem
  };
});
