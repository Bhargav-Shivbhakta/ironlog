/* The old Hub's own ways of writing into an app's data write into the NEW app once that app is released (CEO 2026-12-21); for an
   unreleased app they do exactly what they always did. Loaded by index.html after app/old-routing.js.
   - To-Do, Chores: voice add / complete, Quick add, sticky note -> task, ticks on the Calendar widget, its "Task" add.
   - Water, Schedule, Pledge, Diet, Skin: the voice commands, through the new apps' own engines (app/old-writes-engines.js).
   - The automatic links (assets/app.js linkRun): automatic tasks, a finished Grocery trip's expense, automatic block ticks; a bill
     is no longer paid from the old data once Budget is released.
   - Calendar events added / changed / removed in the old Hub are Schedule's records: the same change is made on the new ones.
   The writing itself is app/old-writes-core.js. */
(function (w, d) {
  'use strict';
  var R = w.HUB_RELEASE; if (!R || typeof R.has !== 'function' || !['todo', 'chores', 'water', 'schedule', 'pledge', 'diet', 'skin', 'budget'].some(R.has)) return;
  var me = d.currentScript && d.currentScript.src, mod = null, eng = null;
  function load() { return mod || (mod = import(new URL('old-writes-core.js', me || w.location.href).href)); }
  function engines() { return eng || (eng = import(new URL('old-writes-engines.js', me || w.location.href).href)); }
  function io() {
    var u = w.firebase && firebase.auth().currentUser; if (!u) throw new Error('not signed in');
    return { db: firebase.firestore(), uid: u.uid, FieldValue: firebase.firestore.FieldValue, today: hubToday, now: Date.now };
  }
  // the Hub's own today() (assets/app.js; a top-level const, so not on window): the local day, never the UTC one
  var hubToday = function () { try { if (typeof today === 'function') return today(); } catch (e) { /* not loaded */ } var n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };
  var profile = function () { try { return (w.state && w.state.profile) || localStorage.getItem('hub-active-profile') || ''; } catch (e) { return ''; } };
  var say = function (t) { if (typeof w.speak === 'function') w.speak(t); else if (typeof w.toast === 'function') w.toast(t); };
  function wrap(name, fn) { var f = w[name]; if (typeof f !== 'function' || f.__newApp) return; var g = function () { return fn.apply(this, [f].concat([].slice.call(arguments))); }; g.__newApp = true; w[name] = g; }
  var undoPush = function (label, fn) { if (typeof w.voiceUndoPush === 'function') w.voiceUndoPush(label, fn); };
  // a top-level const / let of the old scripts (shared script scope, not on window); undefined when that script is not there
  var appState = function () { return typeof state !== 'undefined' ? state : {}; };
  var toastIt = function (t) { if (typeof w.toast === 'function') w.toast(t); };
  var FAILED = "I couldn't save that — try again.";
  function wrapAction(name, fn) {
    var A = typeof VOICE_AI_ACTIONS !== 'undefined' ? VOICE_AI_ACTIONS : null;           // a top-level const of voice.js
    if (A && A[name] && !A[name].__newApp) { fn.__newApp = true; A[name] = fn; }
  }
  // one reply of app/old-writes-engines.js: say it, offer Undo
  function done(r, label, message) {
    if (!r.ok) { say(r.message || FAILED); return; }
    if (!r.same) undoPush(label || r.label, r.undo);
    say(message || r.message);
  }
  // voice "tick / untick <block>": today's blocks of the new Schedule, the old Hub's own "did you mean"
  async function tickBlock(name, ticked) {
    try {
      var day = await (await engines()).scheduleDay(io(), { profile: profile() });
      return voicePickFrom(day.blocks, 'name', name, 'a block today', async function (b) {
        try { done(await day.set(b.id, ticked), (ticked ? 'ticking ' : 'unticking ') + b.name, (ticked ? 'Ticked ' : 'Unticked ') + b.name + '.'); } catch (e) { say(FAILED); }
      });
    } catch (e) { say(FAILED); }
  }
  async function tickPledge(name) {
    try {
      var l = await (await engines()).pledgeList(io(), { profile: profile() });
      if (l.error) { say(l.error); return false; }
      if (!l.pledges.length) { say('You have no pledges that you tick yourself.'); return false; }
      return voicePickFrom(l.pledges, 'title', name, 'a pledge', async function (p) {
        try { done(await l.tick(p.id), 'ticking ' + p.title, 'Ticked your pledge: ' + p.title + '.'); } catch (e) { say(FAILED); }
      });
    } catch (e) { say(FAILED); return false; }
  }
  // "tick X" looks for a block, then a task, then a chore, then a pledge: in the new app for a released one, the old data otherwise
  async function tickAnything(name) {
    var q = voiceNorm(name); if (!q) { say('Tick what?'); return; }
    var has = function (list, key) { return voiceMatch(list, key, q).length > 0; };
    try {
      var blocks = R.has('schedule') ? (await (await engines()).scheduleDay(io(), { profile: profile() })).blocks
        : dayBlocksFor(hubToday()).map(function (b) { return { name: String(b.activity || b.title || '') }; });
      if (has(blocks, 'name')) { await w.voiceTickBlock(name, true); return; }
      var tasks = R.has('todo') ? await (await load()).openTaskTitles(io(), { profile: profile() }) : (appState().personalTasks || []).filter(function (t) { return !t.done; });
      if (has(tasks, 'title')) { await VOICE_AI_ACTIONS.complete_task({ title: name }); return; }
      var chores = []; try { if (typeof choresDueToday === 'function') chores = choresDueToday(); } catch (e) { chores = []; }
      if (has(chores, 'name')) { await w.voiceCompleteChore(name); return; }
      return await w.voiceTickPledge(name);
    } catch (e) { say(FAILED); }
  }
  // the automatic links: rules that read a released app's OLD data are stale, so their tasks are dropped; the rest go to the new To-Do
  var RULE_APP = { bill: 'budget', skin: 'skin', diet: 'diet', chore: 'chores', chores: 'chores', grocery: 'grocery', restock: 'grocery' };
  async function linkTasks(orig, specs) {
    specs = (specs || []).filter(function (s) { return !(RULE_APP[s.src] && R.has(RULE_APP[s.src])); });
    if (!R.has('todo')) return orig(specs);
    if (!specs.length) return 0;
    var list = specs.map(function (s) { return Object.assign({ id: 'task-auto-' + linkHash(s.key) }, s); })
      .filter(function (s) { return s.complete || !(typeof linkS !== 'undefined' && linkS && linkS.made[s.key]); });
    var r = await (await load()).linkTasks(io(), { profile: profile(), specs: list });
    r.made.forEach(function (k) { if (typeof linkS !== 'undefined' && linkS) linkS.made[k] = hubToday(); });
    return r.changed;
  }
  // after a run of the link rules: what it logged in this run is made in the new apps too
  async function linkRun(orig, manual) {
    var start = Date.now(), n = await orig(manual);
    var log = (typeof linkS !== 'undefined' && linkS && linkS.log || []).filter(function (e) { return e.t >= start && e.a; });
    try {
      for (var i = 0; i < log.length; i++) {
        var e = log[i];
        if (e.r === 'tripexp' && R.has('budget')) {
          var scopes = ['shared', 'personal'];
          for (var j = 0; j < scopes.length; j++) {
            var rt = await readSafe(budgetRef(scopes[j], 'transactions'), []), txn = rt.ok && Array.isArray(rt.val) && rt.val.find(function (x) { return x.id === e.k; });
            if (txn) { await (await load()).logExpense(io(), { profile: profile(), txn: txn, shared: scopes[j] === 'shared' }); break; }
          }
        } else if (/^\d{4}-\d{2}-\d{2}:\d+$/.test(e.k) && R.has('schedule') && e.k.slice(0, 10) === hubToday()) {
          var day = await (await engines()).scheduleDay(io(), { profile: profile() });
          var b = day.blocks.find(function (x) { return x.name.toLowerCase() === String(e.l || '').trim().toLowerCase(); });
          if (b) await day.set(b.id, true, 'auto:hub');
        }
      }
    } catch (err) { w.__oldWritesError = String(err && err.message || err); console.warn('new apps: automatic link', err); }
    return n;
  }
  // events: the old Calendar widget and phone card write them in transactions on schedule-profiles/{person}/data/events
  var EVENTS = /\/schedule-profiles\/([^/]+)\/data\/events$/;
  function hookEvents() {
    var base = typeof db !== 'undefined' ? db : null; if (!base || !base.runTransaction || base.runTransaction.__newApp) return;
    var run = base.runTransaction;
    var g = function (fn) {
      var before = {}, after = {};
      var list = function (v) { try { return JSON.parse((v && v.json) || '[]') || []; } catch (e) { return []; } };
      return run.call(base, function (tx) {
        before = {}; after = {};                                                            // a transaction may run again
        var t = {
          get: async function (ref) { var sn = await tx.get(ref); if (EVENTS.test('/' + ref.path)) before[ref.path] = list(sn.exists ? sn.data() : null); return sn; },
          set: function (ref, data, o) { if (EVENTS.test('/' + ref.path)) after[ref.path] = list(data); if (o) tx.set(ref, data, o); else tx.set(ref, data); return t; },
          update: function () { tx.update.apply(tx, arguments); return t; },
          delete: function (ref) { tx.delete(ref); return t; }
        };
        return fn(t);
      }).then(async function (out) {
        var changes = Object.keys(after).map(function (p) { return { profile: EVENTS.exec('/' + p)[1], before: before[p] || [], after: after[p] }; });
        if (changes.length) {
          try { await (await load()).mirrorEvents(io(), changes); }
          catch (e) { w.__oldWritesError = String(e && e.message || e); toastIt('Saved here, but not in the new Schedule — add it there.'); }
        }
        return out;
      });
    };
    g.__newApp = true; base.runTransaction = g;
  }
  function install() {
    if (R.has('water')) wrapAction('log_water', async function (a) {
      var ml = Math.round(Number(a && a.ml)); if (!(ml >= 50 && ml <= 3000)) return false;
      try { var r = await (await engines()).logWater(io(), { profile: profile(), ml: ml });
        done(r, 'logging ' + ml + ' millilitres', r.ok && 'Logged ' + ml + ' millilitres. That is ' + (r.total / 1000).toFixed(1) + ' litres today.'); }
      catch (e) { say(FAILED); }
      return true;
    });
    if (R.has('schedule')) { wrap('voiceTickBlock', function (orig, name, ticked) { return tickBlock(name, ticked !== false); }); hookEvents(); }
    if (R.has('pledge')) wrap('voiceTickPledge', function (orig, name) { return tickPledge(name); });
    if (R.has('schedule') || R.has('todo') || R.has('chores') || R.has('pledge')) wrap('voiceTickAnything', function (orig, name) { return tickAnything(name); });
    if (R.has('diet')) wrap('dietVoice', async function (orig, kind, o) {
      try { done(await (await engines()).diet(io(), { profile: profile(), kind: kind, o: o || {} })); } catch (e) { say(FAILED); }
      return true;
    });
    if (R.has('skin')) wrap('skinVoice', async function (orig, word) {
      try { done(await (await engines()).skin(io(), { profile: profile(), word: word })); } catch (e) { say(FAILED); }
      return true;
    });
    if (R.has('todo')) wrap('completeTask', async function (orig, id) {
      try {
        var r = await (await load()).completeTaskByTitle(io(), { profile: profile(), id: id });
        if (!r.ok) { toastIt(r.message || 'Could not save. Try again.'); return; }
        var s = appState(), t = (s.personalTasks || []).concat(s.sharedTasks || []).find(function (x) { return x.id === id; });
        if (t) { t.done = true; t.completedOn = hubToday(); }                              // this screen only: the old document is not written
        if (typeof w.renderDashboard === 'function') w.renderDashboard(); toastIt('Task completed');
      } catch (e) { toastIt('Could not save. Try again.'); }
    });
    if (R.has('chores')) wrap('completeChoreFromWidget', async function (orig, choreId, el, after) {
      try {
        var r = await (await load()).completeChoreByName(io(), { profile: profile(), id: choreId });
        if (!r.ok) { toastIt(r.message || 'Could not save. Try again.'); return; }
        var c = (appState().chores || []).find(function (x) { return x.id === choreId; });
        if (c) c.lastCompleted = hubToday();                                                // this screen only
        toastIt('Marked "' + r.chore + '" done'); if (after) after();
      } catch (e) { toastIt('Could not save. Try again.'); }
    });
    if (R.has('todo')) wrap('tdAddTask', async function (orig, p, o) {
      var who = o && o.who || 'me';
      var r = await (await load()).addTask(io(), { profile: profile(), title: p.title, due: p.due || null, dueTime: p.due ? (p.time || null) : null, priority: p.pri || 0,
        shared: who === 'shared', to: who !== 'me' && who !== 'shared' ? who : null });
      if (!r.ok) throw new Error(r.error);
      toastIt('Added to To-Do');
    });
    if (['todo', 'budget', 'skin', 'diet', 'chores', 'grocery'].some(R.has)) wrap('linkApplyTasks', linkTasks);
    if (R.has('budget')) wrap('linkPayBill', async function () { return null; });          // the new Budget keeps its own bills
    if (R.has('budget') || R.has('schedule')) wrap('linkRun', linkRun);
    if (R.has('todo')) wrap('voiceAddTask', async function (orig, title, due) {
      title = String(title || '').trim().replace(/[.?!]+$/, ''); if (!title) return orig(title, due);
      try { var r = await (await load()).addTask(io(), { profile: profile(), title: title, due: /^\d{4}-\d{2}-\d{2}$/.test(due || '') ? due : null });
        if (r.ok) { undoPush('adding "' + title + '"', r.undo); say('Added "' + title + '" to your tasks.'); } else say("I couldn't add that in To-Do (" + r.error + ').'); }
      catch (e) { say("I couldn't save that — try again."); }
    });
    if (R.has('chores')) wrap('voiceCompleteChore', async function (orig, name) {
      if (!String(name || '').trim()) return orig(name);
      try { var r = await (await load()).completeChoreByName(io(), { profile: profile(), name: name });
        if (r.ok) { undoPush('marking "' + r.chore + '" done', r.undo); say('Marked "' + r.chore + '" done.'); } else say(r.message || "I couldn't find a chore called " + name + ' due today.'); }
      catch (e) { say("I couldn't save that — try again."); }
    });
    // voice "complete task" (assets/voice.js VOICE_AI_ACTIONS.complete_task): the new To-Do's open tasks
    var A = typeof VOICE_AI_ACTIONS !== 'undefined' ? VOICE_AI_ACTIONS : null;            // a top-level const of voice.js (shared script scope)
    if (R.has('todo') && A && A.complete_task && !A.complete_task.__newApp) {
      var ct = async function (a) {
        var q = String((a && a.title) || '').trim(); if (!q) return false;
        try { var r = await (await load()).completeTaskByTitle(io(), { profile: profile(), title: q });
          if (r.ok) { undoPush('ticking off "' + r.title + '"', r.undo); say('Ticked off "' + r.title + '".'); } else say(r.message || "I couldn't find an open task like " + q + '.'); }
        catch (e) { say("I couldn't save that."); }
        return true;
      }; ct.__newApp = true; A.complete_task = ct;
    }
    // the sticky note -> task (assets/app.js nwNoteToTask): the same reading of the note and the same dialog, then the new To-Do
    if (R.has('todo')) wrap('nwNoteToTask', async function (orig, id) {
      try {
        var n = (typeof nw !== 'undefined' && nw.notes || []).find(function (x) { return x.id === id; }); if (!n) return;
        var txt = NotesCore.plain(n.text); if (!txt) { w.toast('Write something in the note first'); return; }
        var box = d.createElement('div'); box.innerHTML = NotesCore.display(n.text).replace(/<\/(li|div|p)>|<br\s*\/?>/gi, '\n');
        var lines = (box.textContent || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean), first = lines[0].slice(0, 200), rest = lines.slice(1).join('\n').slice(0, 1000);
        var me = profile(), P = (w.TodoCore ? TodoCore.parse(first, { now: new Date(), me: me }) : null) || { title: first, due: null, time: null, pri: 0, who: null, shared: false };
        var other = nwOther(), t0 = hubToday();
        var f = { title: (P.title || first).slice(0, 120), notes: rest, due: P.due || undefined, time: P.time || '', pri: P.pri || 0, who: P.shared ? 'shared' : (P.who && P.who !== me ? P.who : 'me') };
        var got = await nwTaskDialog(f, other, t0); if (!got) return;
        var r = await (await load()).addTask(io(), { profile: me, title: got.title, notes: got.notes, due: got.due || null, dueTime: got.due ? (got.time || null) : null, priority: got.pri || 0,
          shared: got.who === 'shared', to: got.who !== 'me' && got.who !== 'shared' ? got.who : null });
        if (!r.ok) { w.toast("Couldn't add to To-Do (" + r.error + ')'); return; }
        var label = 'Task added to ' + (got.who === 'me' ? 'your To-Do' : 'the shared To-Do');
        if (typeof nwSetUndo === 'function') nwSetUndo(label, async function () { try { await r.undo(); } catch (e) { w.toast('Couldn’t undo — try again'); } }); else w.toast(label);
      } catch (e) { w.__oldWritesError = String(e && e.message || e); if (typeof w.toast === 'function') w.toast('Couldn’t add the task — try again'); }
    });
  }
  install(); d.addEventListener('DOMContentLoaded', install); w.addEventListener('load', install);
  // Quick add (index.html #quick-add-form): the new To-Do instead of the old list, same fields
  d.addEventListener('submit', async function (e) {
    var f = e.target; if (!R.has('todo') || !f || f.id !== 'quick-add-form') return;
    e.preventDefault(); e.stopImmediatePropagation();
    var v = function (id) { var x = d.getElementById(id); return x ? x.value : ''; }, title = v('qa-title').trim(); if (!title) return;
    var btn = d.getElementById('qa-save'); if (btn) btn.disabled = true;
    try {
      var r = await (await load()).addTask(io(), { profile: profile(), title: title, due: v('qa-date') || null, dueTime: v('qa-time') || null, priority: Number(v('qa-priority')) || 0, shared: v('qa-shared') === 'shared' });
      if (r.ok) { if (typeof w.closeQuickAdd === 'function') w.closeQuickAdd(); if (typeof w.toast === 'function') w.toast('Added to To-Do'); } else if (typeof w.toast === 'function') w.toast("Couldn't add to To-Do (" + r.error + ')');
    } catch (err) { if (typeof w.toast === 'function') w.toast('Could not save — try again'); }
    finally { if (btn) btn.disabled = false; }
  }, true);
  w.__oldWrites = { install: install };
})(window, document);
