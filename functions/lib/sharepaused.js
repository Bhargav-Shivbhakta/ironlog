'use strict';
// To-Do `sharePaused` (engines/todo setListShare): a list may carry {circleId, sharePaused:true} = the person paused sharing it. Everything the server says to someone OTHER than the
// list's owner about that list's tasks (a push, a digest line, a notice) must ask here first. A paused list is not shared: the answer is false. The owner always hears about their own.
// The flag is read from the list record itself (users/{owner}/taskLists/{id}, or circles/{cid}/taskLists/{id} for a shared space), so un-pausing takes effect at once.
const store = require('./store');
const ID = /^[\w-]{1,128}$/;
const paused = (list) => !!list && list.sharePaused === true;          // only a real true pauses
async function listPaused(ctx, { owner, listId, circleId }) {
  if (typeof listId !== 'string' || !ID.test(listId)) return false;
  if (typeof owner === 'string' && ID.test(owner) && paused(await store.get(ctx.db, `users/${owner}/taskLists/${listId}`))) return true;
  if (typeof circleId === 'string' && ID.test(circleId) && paused(await store.get(ctx.db, `circles/${circleId}/taskLists/${listId}`))) return true;
  return false;
}
// May `recipient` be told about a task on this list? The owner: yes. Anyone else: not while the list is paused (and not if the list is gone: fail closed on a bad id only for non-owners).
async function mayTell(ctx, { owner, recipient, listId, circleId }) {
  if (recipient && recipient === owner) return true; return !(await listPaused(ctx, { owner, listId, circleId }));
}
module.exports = { paused, listPaused, mayTell };
