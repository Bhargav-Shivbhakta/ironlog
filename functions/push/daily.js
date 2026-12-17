'use strict';
// dailyPlan (docs/architecture/08-server.md "Daily plan", 17-automations): one task per active person per day. With the app closed it QUEUES reminders and
// proposals only (rule F8: functions never write the person's shareable data). Rules ported from engines/budget/automations.js (golden test):
//   AUT-010 bill unpaid and due within 3 days -> reminder 09:00 on the due day      AUT-017 overdue bills -> one 20:00 nudge "something needs you"
//   AUT-013 an occasion tomorrow -> reminder 21:00 today
// The person's automations doc (users/{uid}/automations/rules) decides: master off, paused, or a rule 'off' = nothing; 'ask' = a proposal instead of a reminder.
// Reminder text is generic (no names, no amounts: lock screens). Ids are fixed per rule, item and day, so a re-run merges instead of repeating.
// Active = a push device was used in the last 14 days (registerPush refreshes it each app start); after that the chain stops until the person returns.
const store = require('../lib/store');
const { bundleOf } = require('../lib/catalog');
const { bundleActive } = require('../lib/entitled');
const tzu = require('./tz');
const DAY = 86400000; const ACTIVE_DAYS = 14; const MAX_PER_DAY = 50; const AHEAD_DAYS = 3;
const hourOf = { 'AUT-010': '09:00', 'AUT-013': '21:00', 'AUT-017': '20:00' };

const isMonthly = (b) => !b.freq || b.freq === 'monthly' || !b.nextDue;
const dueDayNow = (b, today) => Math.min(Number(b.dueDay) || 1, tzu.dim(+today.slice(0, 4), +today.slice(5, 7)));
const dueDate = (b, today) => (isMonthly(b) ? `${today.slice(0, 8)}${String(dueDayNow(b, today)).padStart(2, '0')}` : b.nextDue);
const daysAway = (b, today) => tzu.daysBetween(today, dueDate(b, today));
function billStatus(b, today) {            // 'paid' | 'overdue' | 'today' | 'upcoming' (engines/budget/bills.js `status`)
  if (!isMonthly(b)) { const n = daysAway(b, today); return n < 0 ? 'overdue' : n === 0 ? 'today' : 'upcoming'; }
  const day = +today.slice(8), due = dueDayNow(b, today);
  if (b.lastLoggedMonth === today.slice(0, 7)) return 'paid'; if (day > due) return 'overdue'; return day === due ? 'today' : 'upcoming';
}
function modeOf(auto, id) {
  if (!auto) return 'do'; if (auto.master === false) return 'off'; if (auto.pausedUntil && Date.parse(auto.pausedUntil) > Date.now()) return 'off';
  const m = auto.rules && auto.rules[id] && auto.rules[id].mode; return ['do', 'ask', 'off'].includes(m) ? m : 'do';
}
// Pure: what to queue for `today` (a local day) -> [{rule, key, at:'HH:MM', day, title, body, link, door}]
function plan({ bills = [], occasions = [], today }) {
  const out = [];
  for (const { b, scope } of bills) {
    if (b.deleted || !b.id) continue; const st = billStatus(b, today);
    if (st === 'paid') continue;
    if (st === 'overdue') { out.push({ rule: 'AUT-017', key: 'nudge', at: hourOf['AUT-017'], day: today, title: 'Something needs you', body: 'Open Home Hub to see what is waiting.', link: 'today', door: 'today' }); continue; }
    if (daysAway(b, today) <= AHEAD_DAYS) { const due = dueDate(b, today); out.push({ rule: 'AUT-010', key: `${scope}_${b.id}_${due}`, at: hourOf['AUT-010'], day: due, title: 'A bill is due', body: 'Open Budget to see it.', link: 'budget', door: 'budget' }); }
  }
  const tomorrow = tzu.addDays(today, 1);
  for (const o of occasions) if (!o.deleted && Number(o.month) === +tomorrow.slice(5, 7) && Number(o.day) === +tomorrow.slice(8)) out.push({ rule: 'AUT-013', key: `occ_${o.id}_${tomorrow}`, at: hourOf['AUT-013'], day: today, title: 'Tomorrow', body: 'You have something to remember tomorrow.', link: 'calendar', door: 'calendar' });
  const seen = new Set(); return out.filter((x) => { const k = `${x.rule}_${x.key}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
const active = async (ctx, uid) => (await ctx.db.collection(`users/${uid}/pushSubscriptions`).get()).docs.some((d) => (d.data().lastUsedAt || 0) > ctx.now() - ACTIVE_DAYS * DAY);
async function dailyPlan(ctx, { uid, day }) {
  const settings = (await store.get(ctx.db, `users/${uid}/settings/notify`)) || {}; const tz = tzu.okTz(settings.tz);
  if (!(await active(ctx, uid))) { ctx.log.info('daily.idle', { uid, outcome: 'stopped' }); return { outcome: 'idle' }; }
  const today = tzu.localDay(ctx.now(), tz); const ent = await store.get(ctx.db, `entitlements/${uid}`); const u = await store.get(ctx.db, `users/${uid}`) || {};
  const auto = await store.get(ctx.db, `users/${uid}/automations/rules`);
  const read = async (path) => (await ctx.db.collection(path).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const bills = []; const occasions = [];
  if (bundleActive(ent, bundleOf('bills'), ctx.now())) { for (const b of await read(`users/${uid}/bills`)) bills.push({ b, scope: 'u' }); if (u.householdId) for (const b of await read(`households/${u.householdId}/bills`)) bills.push({ b, scope: 'h' }); }
  if (u.householdId && bundleActive(ent, bundleOf('occasions'), ctx.now())) occasions.push(...(await read(`households/${u.householdId}/occasions`)));
  let n = 0; const made = [];
  for (const it of plan({ bills, occasions, today })) {
    const mode = modeOf(auto, it.rule); if (mode === 'off' || n >= MAX_PER_DAY) continue;
    const at = tzu.zoned(it.day, it.at, tz); if (at < ctx.now() + 60000) continue;           // a time already gone is not queued late
    const id = `${it.rule}_${it.key}_${it.day}`.replace(/[^\w-]/g, '_').slice(0, 120);
    if (mode === 'ask') { if (await store.createOnce(ctx.db, `users/${uid}/proposals/${id}`, { owner: uid, ruleId: it.rule, plan: { type: 'reminder', title: it.title, body: it.body, link: it.link, door: it.door, fireAt: at }, state: 'new', createdBy: 'dailyPlan', expiresAt: at + 7 * DAY, expireAt: ctx.ts(at + 7 * DAY) })) n++; continue; }
    if (await store.createOnce(ctx.db, `users/${uid}/reminders/${id}`, { owner: uid, title: it.title, body: it.body, link: it.link, door: it.door, tz, fireAt: ctx.ts(at), state: 'pending', source: 'dailyPlan', ruleId: it.rule, createdBy: 'dailyPlan' })) { n++; made.push(it.rule); }
  }
  await ensureQueued(ctx, uid, tz, { after: day });
  ctx.log.info('daily.done', { uid, count: n, outcome: 'ok' }); return { outcome: 'ok', queued: n, rules: made };
}
// The next run: 05:30 local on the next day. Named per person and day, so asking twice is harmless.
async function ensureQueued(ctx, uid, tz, { after } = {}) {
  tz = tzu.okTz(tz); const today = tzu.localDay(ctx.now(), tz); let day = /^\d{4}-\d\d-\d\d$/.test(after || '') && after >= today ? tzu.addDays(after, 1) : today;
  let at = tzu.zoned(day, '05:30', tz); if (at < ctx.now() + 60000) { day = tzu.addDays(day, 1); at = tzu.zoned(day, '05:30', tz); }
  try { await ctx.tasks.enqueue({ name: `daily-${uid}-${day}`, queue: 'daily-plan', atMs: at, data: { uid, day } }); return { queued: true, day }; }
  catch (e) { if (e && (e.code === 6 || /ALREADY_EXISTS/.test(String(e.message)))) return { queued: false, day }; throw e; }
}
module.exports = { dailyPlan, ensureQueued, plan, billStatus, dueDate, daysAway, modeOf };
