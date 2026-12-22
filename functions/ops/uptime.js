'use strict';
// Simple uptime check (LAUNCH-READINESS OP-4; runbook docs/runbooks/outage.md). Every 15 minutes (index.js uptimeCheck):
//   - each key callable (OPS.uptime.callables) gets one call with no App Check token: a live function answers at once with 401/403
//     ("unauthenticated"), before any of our code or any provider runs. 404 (not deployed), 5xx, a time-out or no answer = down.
//   - the error-report endpoint answers a GET with 405;
//   - the site (secret SITE_URL, e.g. https://wrenna.app): GET /app/ answers 200 with the door page;
//   - Firestore: one read of config/flags.
// A check must fail OPS.uptime.failRuns runs in a row (two = 15-30 minutes) before the CEO gets one email (ops/alert.js), and one more when it is back.
const alert = require('./alert');

async function probe(ctx, { url, method = 'GET', json, expect, contains }, timeoutMs) {
  const t0 = ctx.now(); const ac = typeof AbortController === 'function' ? new AbortController() : null; let timer = null;
  try {
    const init = { method, headers: { 'user-agent': 'wrenna-uptime/1' }, signal: ac && ac.signal };
    if (json !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(json); }
    const race = new Promise((_, no) => { timer = setTimeout(() => { if (ac) ac.abort(); no(Object.assign(new Error('timeout'), { code: 'timeout' })); }, timeoutMs); });
    const r = await Promise.race([ctx.http(url, init), race]);
    const body = contains ? await r.text() : '';
    const ok = expect.includes(r.status) && (!contains || body.includes(contains));
    return { ok, status: r.status, ms: ctx.now() - t0 };
  } catch (e) { return { ok: false, status: 0, code: (e && (e.code || e.name)) || 'network', ms: ctx.now() - t0 }; }
  finally { if (timer) clearTimeout(timer); }
}

function checks(ctx, { projectId, region }) {
  const fn = `https://${region}-${projectId}.cloudfunctions.net`;
  const list = ctx.plans.OPS.uptime.callables.map((name) => ({ name, url: `${fn}/${name}`, method: 'POST', json: { data: {} }, expect: [400, 401, 403] }));
  list.push({ name: 'clientError', url: `${fn}/clientError`, method: 'GET', expect: [405] });
  const site = ctx.secret('SITE_URL'); if (site && /^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(site)) list.push({ name: 'site', url: `${site.replace(/\/$/, '')}/app/`, expect: [200], contains: 'app-root' });
  return list;
}

async function run(ctx, { projectId, region }) {
  const cfg = ctx.plans.OPS.uptime; const results = {};
  for (const c of checks(ctx, { projectId, region })) {
    let r = await probe(ctx, c, cfg.timeoutMs); if (!r.ok) r = await probe(ctx, c, cfg.timeoutMs);      // one retry at once: a cold start can be slow
    results[c.name] = r;
  }
  try { await ctx.db.doc('config/flags').get(); results.firestore = { ok: true }; } catch (e) { results.firestore = { ok: false, code: 'firestore' }; }
  const ref = ctx.db.doc('ops/uptime'); const ps = await ref.get().catch(() => null); const prev = ps && ps.exists ? ps.data() : {};
  const streak = {}; for (const [k, r] of Object.entries(results)) streak[k] = r.ok ? 0 : ((prev.streak || {})[k] || 0) + 1;
  await ref.set({ at: ctx.now(), streak, results }, { merge: false }).catch(() => {});
  const down = Object.entries(streak).filter(([, n]) => n >= cfg.failRuns).map(([k]) => k);
  for (const [k, r] of Object.entries(results)) ctx.log.info('uptime', { fn: 'uptimeCheck', step: k, ok: r.ok, status: r.status || 0, ms: r.ms || 0 });
  if (down.length) await alert.raise(ctx, 'uptime', [...down.map((k) => `${k}: down for ${streak[k]} checks (last answer HTTP ${results[k].status || 0}${results[k].code ? `, ${results[k].code}` : ''})`), 'Runbook: docs/runbooks/outage.md']);
  else await alert.clear(ctx, 'uptime', ['Every check answers again.']);
  return { results, down };
}
module.exports = { run, probe, checks };
