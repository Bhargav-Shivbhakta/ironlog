/* The old Hub's quick ways of adding (voice "add task" / "complete task" / "complete chore", the title-bar Quick add, a sticky note
   made into a task) write into the NEW app for
   a released app (CEO 2026-12-21); for an unreleased app they do exactly what they always did. Loaded by index.html after
   app/old-routing.js. The writing itself is app/old-writes-core.js (the new engines' own builders, create-only). */
(function (w, d) {
  'use strict';
  var R = w.HUB_RELEASE; if (!R || typeof R.has !== 'function' || !(R.has('todo') || R.has('chores'))) return;
  var me = d.currentScript && d.currentScript.src, mod = null;
  function load() { return mod || (mod = import(new URL('old-writes-core.js', me || w.location.href).href)); }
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
  function install() {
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
