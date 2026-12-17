/* Home Hub native bridge, Clock part. Turns the Clock reminders plan (engines/clock/push.js records) into what the phone plugin "HHClockAlarm" needs, and
   speaks the interface the web Clock engine expects as `deps.native`: { available, requestPermission(), sync(plan, mode) }.
   mode "alarmkit": real alarms (AlarmKit, iOS 26+: rings through silent mode and Focus) and timers with a lock-screen countdown.
   mode "local":    ordinary local notifications (older iPhones, or when the person prefers them). Never claims more than the phone can do.
   Pure functions are exported for tests; the browser global is window.HHClock. */
(function (root) {
  'use strict';
  var DAY = 86400000;
  function kindOf(r) { return r.sourceKind === 'alarms' ? 'alarm' : r.sourceKind === 'timers' ? 'timer' : r.sourceKind === 'focus' ? 'focus' : 'note'; }
  function ms(v) { if (typeof v === 'number') return v; if (v && typeof v.toMillis === 'function') return v.toMillis(); var t = Date.parse(v); return isFinite(t) ? t : NaN; }
  // plan record -> plugin item, or null when it cannot be scheduled (past, bad time)
  function toItem(r, now, mode) {
    var at = ms(r.fireAt); if (!(at > now)) return null;
    var kind = kindOf(r), it = { id: String(r.id), kind: kind, title: String(r.title || ''), body: String(r.body || ''), at: new Date(at).toISOString(), stopLabel: 'Stop' };
    if (r.repeat && (r.repeat.freq === 'weekly' || r.repeat.freq === 'daily') && (r.repeat.interval || 1) === 1) it.repeat = r.repeat.freq;
    if (kind === 'timer') it.seconds = Math.max(1, Math.round((at - now) / 1000));
    if (r.snoozeMin) it.snoozeMinutes = r.snoozeMin;
    if (mode === 'local' || kind === 'focus' || kind === 'note') it.channel = 'notification'; else it.channel = 'alarm';
    return it;
  }
  function toItems(plan, now, mode) { return (plan || []).map(function (r) { return toItem(r, now, mode); }).filter(Boolean).filter(function (it) { return !(it.repeat == null && ms(it.at) - now > 60 * DAY); }); }
  // what to cancel: ids the phone holds that the plan no longer has
  function stale(held, items) { var want = {}; items.forEach(function (i) { want[i.id] = 1; }); return (held || []).filter(function (id) { return !want[id]; }); }
  function create(win) {
    function plugin() { return win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.HHClockAlarm; }
    var api = {
      get available() { return !!plugin(); },
      status: function () { var p = plugin(); return p ? p.status() : Promise.resolve({ alarmKit: false, notifications: false }); },
      requestPermission: function () { var p = plugin(); return p ? p.requestPermission().then(function (r) { return !!(r && (r.granted || r.alarmKit || r.notifications)); }) : Promise.resolve(false); },
      sync: function (plan, mode) {
        var p = plugin(); if (!p) return Promise.reject(new Error('The phone app is not available'));
        var items = toItems(plan, Date.now(), mode === 'local' ? 'local' : 'alarmkit');
        return p.sync({ items: items, mode: mode === 'local' ? 'local' : 'alarmkit' }).then(function (r) { return { sent: items.length, result: r || {} }; });
      },
      cancelAll: function () { var p = plugin(); return p ? p.cancelAll() : Promise.resolve(); },
    };
    return api;
  }
  var out = { toItem: toItem, toItems: toItems, stale: stale, create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
  if (root && !root.HHClock) root.HHClock = create(root);
})(typeof window !== 'undefined' ? window : null);
