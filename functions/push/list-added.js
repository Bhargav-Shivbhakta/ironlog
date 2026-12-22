'use strict';
// "Your partner added to the list": a new line in households/{hid}/shopLines sends each OTHER member one short push. No item names leave the list
// (the text is written here), one push per sender per 15 minutes (a whole pasted list rings once), and the person's own settings/notify wins
// (off, Grocery off, this kind off, paused today, quiet hours). Lines the app writes by itself (the week's schedule, roll-over) and asks
// (they have their own approval notice) say nothing.
const store = require('../lib/store'); const limit = require('../lib/limit'); const quiet = require('./quiet'); const tzu = require('./tz');
const { deliver } = require('./send'); const { doorTokens } = require('./reminders'); const { isBlocked } = require('../data-rights/safety');
const AUTOMATIC = ['schedule', 'rollover', 'ask'];
const ID = /^[A-Za-z0-9_-]{1,128}$/; const MAX_DEVICES = 5; const WINDOW_SEC = 900; const KIND = 'grocery.added';

function held(ctx, s) {
  if (s.on === false || (s.apps && s.apps.grocery === false) || (s.kinds && s.kinds[KIND] === false)) return true;
  const tz = tzu.okTz(s.tz); if (s.pausedDay && s.pausedDay === tzu.localDay(ctx.now(), tz)) return true;
  return quiet.inQuiet(ctx.now(), s.quiet, tz);
}
async function onListLineCreated(ctx, { hid, data }) {
  if (!data || data.deleted || AUTOMATIC.includes(data.source) || typeof data.createdBy !== 'string' || !ID.test(data.createdBy)) return { outcome: 'none', sent: 0 };
  const members = (await ctx.db.collection(`households/${hid}/members`).get()).docs.map((d) => ({ uid: d.id, ...d.data() }));
  const from = members.find((m) => m.uid === data.createdBy); if (!from) return { outcome: 'none', sent: 0 };
  const first = String(from.displayName || '').trim().split(/\s+/)[0].slice(0, 40);
  const m = { title: 'Grocery list', body: `${first && first !== 'Me' ? first : 'Someone at home'} added to the list` };
  let sent = 0;
  for (const to of members) {
    if (to.uid === from.uid || !ID.test(to.uid) || (await isBlocked(ctx, from.uid, to.uid))) continue;
    if (held(ctx, (await store.get(ctx.db, `users/${to.uid}/settings/notify`)) || {})) continue;
    const subs = (await ctx.db.collection(`users/${to.uid}/pushSubscriptions`).get()).docs.map((x) => ({ id: x.id, ...x.data() })); if (!subs.length) continue;
    try { await limit.hit(ctx, to.uid, `listAdd_${from.uid}`, { limit: 1, windowSec: WINDOW_SEC }); } catch (e) { continue; }   // already told a moment ago
    for (const sub of doorTokens(subs, 'grocery').slice(0, MAX_DEVICES)) {
      const res = await deliver(ctx, sub, { title: m.title, body: m.body, route: 'grocery', door: 'grocery', rid: `list-${from.uid}`, link: 'grocery-list', actions: [], snoozeMin: null, sourceKind: 'grocery', sourceId: from.uid });
      if (res.ok) sent++; else if (res.drop) await ctx.db.doc(`users/${to.uid}/pushSubscriptions/${sub.id}`).delete();
    }
  }
  ctx.log.info('notified', { fn: 'onListLineCreate', uid: from.uid, kind: KIND, count: sent, outcome: sent ? 'sent' : 'none' });
  return { outcome: sent ? 'sent' : 'none', sent };
}
module.exports = { onListLineCreated, KIND, WINDOW_SEC };
