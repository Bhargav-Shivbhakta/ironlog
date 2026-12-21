/* The old Hub's quick ways of adding (voice "add task", voice "complete chore", the title-bar Quick add) write into the NEW app for
   a released app (CEO 2026-12-21); for an unreleased app they do exactly what they always did. Loaded by index.html after
   app/old-routing.js. The writing itself is app/old-writes-core.js (the new engines' own builders, create-only). */
(function (w, d) {
  'use strict';
  var R = w.HUB_RELEASE; if (!R || typeof R.has !== 'function' || !(R.has('todo') || R.has('chores'))) return;
  var me = d.currentScript && d.currentScript.src, mod = null;
  function load() { return mod || (mod = import(new URL('old-writes-core.js', me || w.location.href).href)); }
  function io() {
    var u = w.firebase && firebase.auth().currentUser; if (!u) throw new Error('not signed in');
    return { db: firebase.firestore(), uid: u.uid, FieldValue: firebase.firestore.FieldValue, today: function () { return typeof w.today === 'function' ? w.today() : new Date().toISOString().slice(0, 10); }, now: Date.now };
  }
  var profile = function () { try { return (w.state && w.state.profile) || localStorage.getItem('hub-active-profile') || ''; } catch (e) { return ''; } };
  var say = function (t) { if (typeof w.speak === 'function') w.speak(t); else if (typeof w.toast === 'function') w.toast(t); };
  function wrap(name, fn) { var f = w[name]; if (typeof f !== 'function' || f.__newApp) return; var g = function () { return fn.apply(this, [f].concat([].slice.call(arguments))); }; g.__newApp = true; w[name] = g; }
  function install() {
    if (R.has('todo')) wrap('voiceAddTask', async function (orig, title, due) {
      title = String(title || '').trim().replace(/[.?!]+$/, ''); if (!title) return orig(title, due);
      try { var r = await (await load()).addTask(io(), { profile: profile(), title: title, due: /^\d{4}-\d{2}-\d{2}$/.test(due || '') ? due : null }); say(r.ok ? 'Added "' + title + '" to your tasks.' : "I couldn't add that in To-Do (" + r.error + ').'); }
      catch (e) { say("I couldn't save that — try again."); }
    });
    if (R.has('chores')) wrap('voiceCompleteChore', async function (orig, name) {
      if (!String(name || '').trim()) return orig(name);
      try { var r = await (await load()).completeChoreByName(io(), { profile: profile(), name: name }); say(r.ok ? 'Marked "' + r.chore + '" done.' : r.message || "I couldn't find a chore called " + name + '.'); }
      catch (e) { say("I couldn't save that — try again."); }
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
