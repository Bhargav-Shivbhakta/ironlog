/* Home Hub native bridge, runtime part. Injected by the iPhone app into the live web app's main frame
   (WKUserScript, document end). It does NOT change the web app: it only reads the signed-in Firebase user
   that the page already has, then writes health data over the Firestore REST API with that user's ID token
   (the same security rule applies as for the web app). Needs HHCore (health-core.js) loaded before it. */
(function () {
  'use strict';
  if (window.HomeHubNative || !window.HHCore) return;
  var C = window.HHCore;
  var LS_PROFILE = 'hub-active-profile';       // same key the web app uses ('Bhargav' or 'Anusha')
  var LS_FP = 'hh-native-fp';                  // fingerprints of docs already written
  var LS_LAST = 'hh-native-last-sync';
  var LS_ASKED = 'hh-native-health-asked';
  var DAYS_BACK = 14, MIN_GAP_MS = 5 * 60 * 1000;
  var busy = false, inflight = null, status = { state: 'idle', at: null, error: null, written: 0, skipped: 0 };

  function plugins() { return (window.Capacitor && window.Capacitor.Plugins) || {}; }
  function health() { return plugins().HHHealth; }
  function user() {
    try { return window.firebase && firebase.auth && firebase.auth().currentUser; } catch (e) { return null; }
  }
  function profileId() {
    var p = localStorage.getItem(LS_PROFILE);
    return p === 'Bhargav' || p === 'Anusha' ? { id: p.toLowerCase(), name: p } : null;
  }
  function tz() { return -new Date().getTimezoneOffset(); }
  function fps() { try { return JSON.parse(localStorage.getItem(LS_FP) || '{}'); } catch (e) { return {}; } }

  function authHeaders(u) {
    return u.getIdToken().then(function (t) { return { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' }; });
  }
  function fsGet(projectId, path, headers) {
    var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(projectId) +
      '/databases/(default)/documents/' + path.split('/').map(encodeURIComponent).join('/');
    return fetch(url, { headers: headers }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('read ' + r.status);
      return r.json().then(function (j) { return C.decodeFields(j.fields || {}); });
    });
  }
  function fsPatch(req, headers) {
    return fetch(req.url, { method: 'PATCH', headers: headers, body: JSON.stringify(req.body) }).then(function (r) {
      if (!r.ok) throw new Error('write ' + r.status);
    });
  }

  function sync(force) {
    var H = health(), u = user(), p = profileId();
    if (!H || !u || !p) return Promise.resolve(status);
    if (busy) return inflight;                       // a sync is already running: share its result
    var last = +localStorage.getItem(LS_LAST) || 0;
    if (!force && Date.now() - last < MIN_GAP_MS) return Promise.resolve(status);
    busy = true; status = { state: 'syncing', at: null, error: null, written: 0, skipped: 0 };
    var projectId = firebase.app().options.projectId;
    var base = 'users/' + u.uid + '/profiles/' + p.id + '/';
    var done = fps(), headers;
    function writeOwn(path, obj, key) {
      var fp = C.fingerprint(obj);
      if (done[key] === fp) return Promise.resolve();
      return fsPatch(C.ownDocRequest(projectId, path, obj), headers).then(function () { done[key] = fp; status.written++; });
    }
    inflight = Promise.resolve(askOnce(H)).then(function () { return H.query({ days: DAYS_BACK }); }).then(function (raw) {
      return authHeaders(u).then(function (h) { headers = h; return raw; });
    }).then(function (raw) {
      var recs = C.dailyRecords(raw, tz()), keys = Object.keys(recs).sort();
      var chain = Promise.resolve();
      keys.forEach(function (k) {
        var rec = recs[k];
        chain = chain.then(function () {
          var daily = Object.assign({}, rec, { src: 'healthkit' });   // no timestamp inside: keeps the fingerprint stable (time is in healthMeta/sync)
          return writeOwn(base + 'healthDaily/' + k, daily, 'd:' + k);
        }).then(function () {
          return fsGet(projectId, base + 'dailyLogs/' + k, headers);
        }).then(function (existing) {
          var plan = C.planDailyLog(existing, rec);
          status.skipped += plan.skipped.length;
          if (!Object.keys(plan.fields).length && !Object.keys(plan.src).length) return;
          if (!Object.keys(plan.fields).length && sameSrc(existing, plan.src)) return;
          return fsPatch(C.patchRequest(projectId, base + 'dailyLogs/' + k, plan.fields, plan.src), headers).then(function () { status.written++; });
        });
      });
      (raw.workouts || []).forEach(function (w) {
        chain = chain.then(function () {
          var d = C.workoutDoc(w, tz()); if (!d) return;
          return writeOwn(base + 'healthWorkouts/' + d.id, d, 'w:' + d.id);   // doc id = sample uuid, so a repeat is a no-op
        });
      });
      return chain.then(function () {
        return writeOwn(base + 'healthMeta/sync', { lastSyncAt: new Date().toISOString(), device: 'ios-native', daysBack: DAYS_BACK }, 'm:sync:' + Date.now());
      }).then(function () { return pushWidget(H, u, p, projectId, headers, recs); });
    }).then(function () {
      localStorage.setItem(LS_FP, JSON.stringify(trim(done)));
      localStorage.setItem(LS_LAST, String(Date.now()));
      status.state = 'ok'; status.at = new Date().toISOString();
    }).catch(function (e) {
      status.state = 'error'; status.error = String(e && e.message || e);
    }).then(function () { busy = false; return status; });
    return inflight;
  }
  function sameSrc(existing, src) {
    var cur = (existing && existing.healthSrc) || {};
    return Object.keys(src).every(function (k) { return cur[k] === src[k]; });
  }
  function trim(o) {                                    // keep the fingerprint map small
    var k = Object.keys(o); if (k.length < 600) return o;
    var n = {}; k.slice(-400).forEach(function (x) { n[x] = o[x]; }); return n;
  }
  function askOnce(H) {
    if (localStorage.getItem(LS_ASKED)) return null;
    return H.requestAccess().then(function () { localStorage.setItem(LS_ASKED, '1'); });
  }

  /* Widget: today's steps and last night's sleep come from the numbers just synced; next item from Schedule. */
  function pushWidget(H, u, p, projectId, headers, recs) {
    var now = new Date(), tzm = tz();
    var todayKey = C.localDateKey(now.toISOString(), tzm);
    var r = recs[todayKey] || {};
    var base = 'users/' + u.uid + '/schedule-profiles/' + p.name + '/data/';
    return Promise.all([fsGet(projectId, base + 'dayTemplates', headers), fsGet(projectId, base + 'events', headers)])
      .then(function (docs) {
        var tpl = null, ev = null;
        try { tpl = docs[0] && docs[0].json ? JSON.parse(docs[0].json) : null; } catch (e) {}
        try { ev = docs[1] && docs[1].json ? JSON.parse(docs[1].json) : null; } catch (e) {}
        var next = C.nextItem(tpl, ev, { dateKey: todayKey, minutes: now.getHours() * 60 + now.getMinutes() });
        return H.setSummary({ dateKey: todayKey, steps: r.steps == null ? null : r.steps, sleepHours: r.sleepHours == null ? null : r.sleepHours,
          nextTitle: next ? next.title : null, nextTime: next ? next.time : null });
      }).catch(function () { /* widget data is best effort */ });
  }

  /* Reminders: thin wrapper over our own HHReminders plugin (local notifications; no web-app change needed).
     at = Date or ISO string; repeat = 'daily' | 'weekly' | undefined. Keep title/body generic (shown on the lock screen). */
  var reminders = {
    requestPermission: function () { return plugins().HHReminders.requestPermission(); },
    schedule: function (id, title, body, at, repeat) {
      return plugins().HHReminders.schedule({ id: String(id), title: title, body: body || '', at: new Date(at).toISOString(), repeat: repeat });
    },
    cancel: function (id) { return plugins().HHReminders.cancel({ id: String(id) }); },
    pending: function () { return plugins().HHReminders.pending(); }
  };

  window.HomeHubNative = { version: 1, syncNow: function () { return sync(true); }, status: function () { return status; }, reminders: reminders };

  // Start when the page is ready (sign-in and profile chosen), then on every return to foreground.
  var tries = 0;
  (function wait() {
    if (user() && profileId() && health()) { sync(false); return; }
    if (++tries < 120) setTimeout(wait, 2000);
  })();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sync(false); });
  window.addEventListener('focus', function () { sync(false); });
})();
