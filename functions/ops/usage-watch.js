'use strict';
// Firestore read/write anomaly alert (LAUNCH-READINESS OP-8). Hourly (index.js usageWatch): reads the project's own Cloud Monitoring
// metrics firestore.googleapis.com/document/read_count and write_count, summed per hour, for the last OPS.firestore.baselineDays days
// (https://cloud.google.com/monitoring/api/ref_v3/rest/v3/projects.timeSeries/list; metric list: https://cloud.google.com/monitoring/api/metrics_gcp_d_h#gcp-firestore).
// The last complete hour is an anomaly when it is above `factor` x the median hour of the baseline AND above the floor (so a quiet night
// that doubles never pages anyone). One email per kind per hour while it lasts (ops/alert.js), one when it is over.
// A second, independent net is the Cloud Monitoring alert policy in tools/ops/monitoring/ (the CEO imports it once, docs/RELEASE.md I).
const alert = require('./alert');
const H = 3600000;
const METRICS = { reads: 'firestore.googleapis.com/document/read_count', writes: 'firestore.googleapis.com/document/write_count' };

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function judge(points, { factor, floor }) {
  // points: [{end, value}] hourly, newest first (the API's order). The newest complete hour vs the median of the rest.
  if (!points.length) return { current: 0, baseline: 0, anomaly: false, enough: false };
  const [cur, ...rest] = points; const baseline = median(rest.map((p) => p.value));
  const limit = Math.max(floor, factor * baseline);
  return { current: cur.value, baseline, limit, anomaly: cur.value > limit, enough: rest.length >= 24 };
}

async function series(ctx, projectId, metric, days) {
  const now = ctx.now(); const end = Math.floor((now - 5 * 60000) / H) * H; const start = end - days * 24 * H - H;     // complete hours only (metrics arrive up to 4 min late)
  const q = new URLSearchParams({ filter: `metric.type="${metric}"`, 'interval.startTime': new Date(start).toISOString(), 'interval.endTime': new Date(end).toISOString(),
    'aggregation.alignmentPeriod': '3600s', 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM' });
  const t = await ctx.googleToken('https://www.googleapis.com/auth/monitoring.read'); const tok = t && typeof t === 'object' ? t.token : t;
  const r = await ctx.http(`https://monitoring.googleapis.com/v3/projects/${encodeURIComponent(projectId)}/timeSeries?${q}`, { method: 'GET', headers: { authorization: `Bearer ${tok}` } });
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (_) { j = null; }
  if (r.status !== 200 || !j) throw Object.assign(new Error('monitoring refused'), { code: 'usage.monitoringRefused', status: r.status });
  const pts = (((j.timeSeries || [])[0] || {}).points || []).map((p) => ({ end: Date.parse(p.interval && p.interval.endTime), value: Number((p.value && (p.value.int64Value ?? p.value.doubleValue)) || 0) }));
  return pts.sort((a, b) => b.end - a.end);
}

async function watch(ctx, { projectId } = {}) {
  const flags = (await ctx.flags().catch(() => ({}))) || {}; const cfg = { ...ctx.plans.OPS.firestore, ...(flags.firestoreAlert || {}) }; const out = {};
  for (const [kind, metric] of Object.entries(METRICS)) {
    try {
      const pts = await series(ctx, projectId, metric, cfg.baselineDays);
      const v = judge(pts, { factor: cfg.factor, floor: kind === 'reads' ? cfg.floorReads : cfg.floorWrites }); out[kind] = v;
      await ctx.db.doc(`ops/usage/hours/${kind}`).set({ kind, current: v.current, baseline: v.baseline, at: ctx.now(), anomaly: v.anomaly }, { merge: true });
      const facts = [`Firestore ${kind} in the last full hour: ${Math.round(v.current)}`, `Usual hour (median of ${cfg.baselineDays} days): ${Math.round(v.baseline)}`, `Alert line: ${Math.round(v.limit || 0)}`];
      if (v.anomaly) await alert.raise(ctx, `firestore.${kind}`, [...facts, 'Runbook: docs/runbooks/ai-cost-spike.md, section "Firestore".']);
      else await alert.clear(ctx, `firestore.${kind}`, facts);
    } catch (e) { out[kind] = { error: (e && e.code) || 'usage.failed' }; ctx.log.error('usage watch failed', { fn: 'usageWatch', kind, code: (e && e.code) || 'unknown', status: (e && e.status) || 0 }); }
  }
  return out;
}
module.exports = { watch, judge, median, METRICS };
