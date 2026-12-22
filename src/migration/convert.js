'use strict';
// Old data shape -> new data shape (DATA-MODEL 4.2), for the dry run. Input: { docs: { <path under users/{uid}>: data } }.
// Output: { docs: { <new absolute path>: data }, reported: { <what could not be converted exactly>: count } }. Pure, repeatable.
const { sink } = require('./util');
const { SHAREABLE } = require('./kinds');
const { convertTraining } = require('./convert-training');
const { convertDiet } = require('./convert-diet');
const { convertChores, convertEvents, convertTasks } = require('./convert-home');

// cfg: { hid, time, people: { <lower-case profile name>: uid }, noLogin: { <lower-case name>: personId } }
// The converters' shared context (also used per app by tools/release/migrate-core.js). pivot = who the stamps name for household records.
function makeCtx(cfg) {
  const uids = Object.keys(cfg.people).map(k => cfg.people[k]);
  return {
    hid: cfg.hid, time: cfg.time, uids, pivot: cfg.pivot || uids[0], trainingWater: {}, people: Object.assign({}, cfg.people), skinPlanFile: cfg.skinPlanFile, skinAppFile: cfg.skinAppFile, zone: cfg.zone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    uidOf: n => cfg.people[String(n || '').toLowerCase()] || null,
    personOf: n => (cfg.noLogin || {})[String(n || '').toLowerCase()] || null,
  };
}
function convert(exp, cfg) {
  const docs = exp.docs || {}, ctx = makeCtx(cfg), uids = ctx.uids;
  const s = sink(cfg.time);
  // Step 5 of 4.1: household, members, people, and a share doc at 'view' for every shareable kind for each person (CEO 2026-12-22).
  s.put('households/' + cfg.hid, null, ctx.pivot, { name: 'Home' }, 'setup');
  uids.forEach(u => {
    s.put('households/' + cfg.hid + '/members/' + u, null, ctx.pivot, { uid: u }, 'setup');
    SHAREABLE.forEach(k => s.put('users/' + u + '/shares/' + k, u, u, { level: 'view' }, 'setup'));
  });
  Object.keys(cfg.noLogin || {}).forEach(n => s.put('households/' + cfg.hid + '/people/' + cfg.noLogin[n], null, ctx.pivot, { name: n }, 'apps/chores/data/people'));
  convertTraining(docs, ctx, s); convertDiet(docs, ctx, s); convertChores(docs, ctx, s); convertEvents(docs, ctx, s); convertTasks(docs, ctx, s);
  return { docs: s.out, reported: s.reported };
}
// --undo (4.5): the paths of records the converter wrote, never anything else.
const undoList = out => Object.keys(out).filter(p => out[p].migratedFrom);
module.exports = { convert, undoList, makeCtx };
