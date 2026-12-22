// The two Insights charts (old HUB-045 "mission": weight against the plan line; HUB-048 radar: balance across apps). Pure.
// The plan comes from the person's own Diet goal (goals/targets + goals/setup); nothing is assumed when there is none.
import { addDays, daysBetween } from '../../engines/time/civil.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';

const BAND = 1;                                    // kg each side of the line, as the old page without its own phase ranges
const kg = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
const label = (d) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// -> [{date, w, lo, hi}] or null
export function planPath({ targets, setup, weighIns = [] }) {
  const t = targets || {}, s = setup || {}, target = +t.goalWeightKg;
  if (!(target > 0) || t.goal === 'maintain') return null;
  const startDate = t.dateFrom || s.startedOn || weighIns[0]?.date;
  if (!startDate) return null;
  const start = +(weighIns.find((w) => w.date >= startDate)?.weight || s.startWeightKg);
  const pace = Math.abs(+t.pace || +s.paceKgWeek || 0);
  const endDate = t.dateTo || (pace && start ? addDays(startDate, Math.max(7, Math.round((Math.abs(start - target) / pace) * 7))) : null);
  if (!(start > 0) || !endDate || endDate <= startDate) return null;
  const mid = (t.checkpoints || []).filter((c) => c.date > startDate && c.date < endDate && c.lo > 0 && c.hi > 0).map((c) => ({ date: c.date, w: (c.lo + c.hi) / 2, lo: c.lo, hi: c.hi }));
  return [{ date: startDate, w: start, lo: start, hi: start }, ...mid.sort((a, b) => (a.date < b.date ? -1 : 1)), { date: endDate, w: target, lo: target - BAND, hi: target + BAND }];
}
export function expected(pts, date) {
  if (date <= pts[0].date) return pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (date > pts[i].date) continue;
    const a = pts[i - 1], b = pts[i], f = daysBetween(a.date, date) / (daysBetween(a.date, b.date) || 1), L = (k) => a[k] + (b[k] - a[k]) * f;
    return { date, w: L('w'), lo: L('lo'), hi: L('hi') };
  }
  return pts[pts.length - 1];
}
export function mission(pts, weighIns, today) {
  if (!pts) return null;
  const first = pts[0], end = pts[pts.length - 1], dir = first.w >= end.w ? 1 : -1;       // 1 = losing, -1 = gaining
  const logs = weighIns.filter((w) => w.date >= first.date && w.date <= today);
  const total = daysBetween(first.date, end.date) + 1, dayN = daysBetween(first.date, today) + 1, exp = expected(pts, today);
  const m = { pts, logs, dir, dayN, total, exp, start: first.w, target: end.w, endDate: end.date, pctTime: Math.max(0, Math.min(100, Math.round((dayN / total) * 100))),
    next: pts.find((p, i) => i > 0 && p.date >= today) || end, status: 'nodata', average: logs.map((l) => { const w = logs.filter((x) => x.date <= l.date && x.date >= addDays(l.date, -6)); return { date: l.date, w: w.reduce((s, x) => s + x.weight, 0) / w.length }; }) };
  if (!logs.length) return m;
  const last = logs[logs.length - 1], recent = logs.filter((l) => l.date >= addDays(today, -6)), use = recent.length ? recent : [last];
  m.trend = use.reduce((s, l) => s + l.weight, 0) / use.length;
  m.moved = (first.w - m.trend) * dir;
  m.pctDone = Math.max(0, Math.min(100, Math.round((m.moved / (Math.abs(first.w - end.w) || 1)) * 100)));
  m.behind = (m.trend - exp.w) * dir;                                                     // kg behind the line (negative = ahead)
  const half = Math.max(0.4, (exp.hi - exp.lo) / 2);
  m.status = (m.trend - end.w) * dir <= 0 ? 'done' : m.behind <= -half ? 'ahead' : m.behind <= half ? 'on' : 'behind';
  m.staleDays = daysBetween(last.date, today);
  const fit = logs.filter((l) => l.date >= addDays(today, -21));
  if (fit.length >= 3 && daysBetween(fit[0].date, fit[fit.length - 1].date) >= 7) {
    const x = fit.map((l) => daysBetween(fit[0].date, l.date)), mx = x.reduce((s, v) => s + v, 0) / x.length, my = fit.reduce((s, l) => s + l.weight, 0) / fit.length;
    const de = x.reduce((s, v) => s + (v - mx) ** 2, 0), slope = de ? x.reduce((s, v, i) => s + (v - mx) * (fit[i].weight - my), 0) / de : 0;
    const now = my + slope * (daysBetween(fit[0].date, today) - mx), left = Math.max(0, daysBetween(today, end.date));
    Object.assign(m, { pace: slope * 7, fitNow: now, projected: now + slope * left, needPace: left ? ((end.w - m.trend) / left) * 7 : 0 });
  }
  return m;
}
export function missionText(m) {
  if (m.status === 'nodata') return ['No weigh-in yet', `The line to ${kg(m.target)} kg by ${label(m.endDate)} is drawn from ${kg(m.start)} kg.`];
  const head = m.status === 'done' ? 'Goal weight reached' : m.status === 'on' ? 'On the line' : `${kg(Math.abs(m.behind))} kg ${m.status === 'ahead' ? 'ahead of' : 'behind'} the line`;
  let sub = `The plan says ${kg(m.exp.w)} kg today. Your 7-day average is ${kg(m.trend)} kg.`;
  if (m.projected != null) sub += ` At this pace you reach ${kg(m.projected)} kg on ${label(m.endDate)}.`;
  return [head, sub];
}
export function missionFacts(m) {
  const out = [['Time used', m.pctTime + '%'], ['Goal covered', m.status === 'nodata' ? '—' : m.pctDone + '%'], ['Next checkpoint', `${kg(m.next.w)} kg by ${label(m.next.date)}`]];
  if (m.pace != null) out.push(['Pace a week', `${m.pace > 0 ? '+' : ''}${kg(m.pace)} kg, needed ${m.needPace > 0 ? '+' : ''}${kg(m.needPace)} kg`]);
  if (m.staleDays >= 3) out.push(['Last weigh-in', `${m.staleDays} days ago`]);
  return out;
}
export function weightSVG(m, today) {
  const W = 360, H = 220, l = 34, r = 8, t = 10, b = 24, first = m.pts[0], span = daysBetween(first.date, m.endDate) || 1;
  const vals = [...m.pts.flatMap((p) => [p.lo, p.hi]), ...m.logs.map((x) => x.weight), ...(m.projected != null ? [m.projected] : [])];
  const lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5), step = Math.max(1, Math.ceil((hi - lo) / 5));
  const X = (d) => (l + Math.max(0, Math.min(1, daysBetween(first.date, d) / span)) * (W - l - r)).toFixed(1), Y = (v) => (t + (1 - (v - lo) / (hi - lo)) * (H - t - b)).toFixed(1);
  const poly = (list, k = 'w') => list.map((p) => X(p.date) + ',' + Y(p[k])).join(' ');
  let s = `<svg class="ins-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Weight against the plan line. ' + missionText(m).join('. '))}">`;
  for (let v = lo; v <= hi; v += step) s += `<line class="cg" x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ct" x="${l - 5}" y="${+Y(v) + 4}" text-anchor="end">${v}</text>`;
  s += `<polygon class="cb" points="${poly(m.pts, 'hi')} ${poly([...m.pts].reverse(), 'lo')}"/><polyline class="cp" points="${poly(m.pts)}"/>`;
  if (today >= first.date && today <= m.endDate) s += `<line class="cn" x1="${X(today)}" x2="${X(today)}" y1="${t}" y2="${H - b}"/>`;
  if (m.projected != null && today <= m.endDate) s += `<line class="cj" x1="${X(today)}" y1="${Y(m.fitNow)}" x2="${X(m.endDate)}" y2="${Y(m.projected)}"/>`;
  if (m.average.length > 1) s += `<polyline class="ca" points="${poly(m.average)}"/>`;
  s += m.logs.map((x) => `<circle class="cd" cx="${X(x.date)}" cy="${Y(x.weight)}" r="2.6"/>`).join('');
  return s + `<text class="ct" x="${l}" y="${H - 6}">${esc(label(first.date))}</text><text class="ct" x="${W - r}" y="${H - 6}" text-anchor="end">${esc(label(m.endDate))}</text></svg>`;
}
// apps with a number in the last 7 days, this week against the week before; needs three
export function radarSVG(apps) {
  const live = apps.filter((a) => a.rate != null), n = live.length;
  if (n < 3) return '';
  const W = 360, H = 270, cx = 180, cy = 135, R = 90;
  const at = (i, f, plus = 0) => { const a = ((-90 + (i * 360) / n) * Math.PI) / 180; return [cx + Math.cos(a) * (R * f + plus), cy + Math.sin(a) * (R * f + plus)].map((v) => +v.toFixed(1)); };
  const ring = (val) => live.map((a, i) => at(i, val(a, i)).join(',')).join(' ');
  let s = `<svg class="ins-chart ins-radar" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Balance, last 7 days: ' + live.map((a) => `${a.name} ${Math.round(a.rate * 100)}%`).join(', '))}">`;
  s += [0.25, 0.5, 0.75, 1].map((f) => `<polygon class="cg" points="${ring(() => f)}"/>`).join('') + live.map((_, i) => `<line class="cg" x1="${cx}" y1="${cy}" x2="${at(i, 1)[0]}" y2="${at(i, 1)[1]}"/>`).join('');
  s += `<polygon class="cp" points="${ring((a) => Math.max(0.02, a.prev || 0))}"/><polygon class="cr" points="${ring((a) => Math.max(0.02, a.rate))}"/>`;
  s += live.map((a, i) => { const [x, y] = at(i, 1, 22), anchor = x < cx - 8 ? 'end' : x > cx + 8 ? 'start' : 'middle'; return `<text class="ct" x="${x}" y="${y}" text-anchor="${anchor}">${esc(a.name)} ${Math.round(a.rate * 100)}%</text>`; }).join('');
  return s + '</svg>';
}
