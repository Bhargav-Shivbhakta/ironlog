// Level and badges, guided programmes, charts and the outside sources. Loaded when first opened.
import { ic, esc, btn, chip, group, field, toggle } from './html.js';
import { progress as gameOf } from '../../engines/pledge/game.js';
import { strength, heatmap, history } from '../../engines/pledge/charts.js';
import { state as programmesOf } from '../../engines/pledge/programmes.js';
import { isDue } from '../../engines/pledge/core.js';
import { dayName } from './model.js';

const list = (rows) => `<div class="sbox">${rows.join('')}</div>`;
const line = (a, b, end) => `<div class="wl"><span class="grow"><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span>${end || ''}</div>`;
export function progress(m) {
  const g = gameOf(m.rows().map((r) => ({ log: r.v.log, streak: r.c.streak, best: r.c.best, status: r.c.status, active: r.st === 'active' })));
  const progs = programmesOf(m.rows().map((r) => ({ programme: r.p.programme, status: r.c.status === 'earned' || r.c.status === 'claimed' ? r.c.status : r.st === 'active' ? 'active' : r.st })));
  return { t: 'Level and programmes', sub: `Level ${g.level} · ${g.ticks} ${g.ticks === 1 ? 'tick' : 'ticks'}`, label: 'Level, badges and programmes',
    b: `<p class="prose-2">${g.toNext} more ${g.toNext === 1 ? 'tick' : 'ticks'} to level ${g.level + 1}. A miss takes nothing away.</p>` +
      group('Badges', list(g.badges.map((b) => line(esc(b.label), b.earned ? 'Earned' : 'Not yet', ic(b.earned ? 'circle-check' : 'flag'))))) +
      group('Programmes', list(progs.map((p) => line(esc(p.title), p.running != null ? `Step ${p.running + 1} of ${p.steps} is running` : p.next == null ? 'Finished' : `Step ${p.next + 1} of ${p.steps}: ${esc(p.nextTitle)}`, p.next == null ? '' : btn('prog.start|' + p.id + '~' + p.next, 'Start', 'btn--secondary', 'play', ` aria-label="Start ${esc(p.title)}, step ${p.next + 1}"`))))) };
}
// Loop's three pictures for one pledge: strength over time, the calendar of days, ticks per week, month or year
export function charts(m, r, by = 'week') {
  const log = r.v.log || {}, today = m.T(), due = (d) => isDue(r.v, d), start = r.p.start;
  const s = strength({ start, today, log, due }), now = s.length ? s[s.length - 1].value : 0, pts = s.slice(-90);
  const path = pts.map((p, i) => `${(pts.length > 1 ? (i * 300) / (pts.length - 1) : 150).toFixed(1)},${(58 - p.value * 0.56).toFixed(1)}`).join(' ');
  const heat = heatmap({ start, today, log, due, weeks: 20 }), h = history({ today, log, by, n: by === 'year' ? 4 : by === 'month' ? 12 : 12 }), top = Math.max(1, ...h.map((x) => x.count));
  const cells = heat.map((w, x) => w.map((c, y) => `<rect x="${x * 15}" y="${y * 11}" width="12" height="9" rx="2" class="pc-h pc-h--${c.state}"/>`).join('')).join('');
  return `<div class="pc-charts">${group('Habit strength', `<p class="t-title-2">${now}%</p><svg viewBox="0 0 300 60" class="pc-line" role="img" aria-label="Habit strength ${now} percent"><polyline points="${path}"/></svg>`)}` +
    group('Calendar', `<svg viewBox="0 0 300 77" class="pc-heat" role="img" aria-label="Last 20 weeks: ${heat.flat().filter((c) => c.state === 'on').length} days kept, ${heat.flat().filter((c) => c.state === 'miss').length} missed">${cells}</svg>`) +
    group('History', `<div class="chips" role="group" aria-label="Count by">${[['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([k, l]) => chip('chart.by|' + k, l, by === k)).join('')}</div><div class="pc-bars" role="img" aria-label="Ticks per ${by}: ${h.map((x) => x.count).join(', ')}">${h.map((x) => `<span><b>${x.count || ''}</b><i style="height:${Math.round((x.count / top) * 48)}px"></i><small>${esc(by === 'week' ? String(+x.key.slice(8)) : by === 'month' ? 'JFMAMJJASOND'[+x.key.slice(5) - 1] : x.key)}</small></span>`).join('')}</div>`) + '</div>';
}
export function sources(m, D) {
  const c = D.cfg || {};
  return { t: 'Outside sources', sub: 'Each is off until you switch it on', label: 'Outside sources',
    b: group('GitHub', toggle('src.on|github', !!c.github, 'Tick from GitHub', 'Public activity only.') + (c.github ? field('GitHub user name', `<input class="input" data-in="p.ghu" maxlength="39" autocomplete="off" autocapitalize="off" value="${esc(D.ghu != null ? D.ghu : c.githubUser || '')}">`) + `<div class="btnrow">${btn('src.user', 'Check and save', 'btn--secondary', 'check')}</div>` : '')) +
      group('Strava', toggle('src.on|strava', !!c.strava, 'Tick from Strava', 'Activity days only.') + (c.strava ? `<div class="btnrow">${btn('src.strava', 'Connect Strava', 'btn--secondary', 'check')}</div>` : '')) +
      group('Health', D.healthReady ? toggle('cfg|health', c.health === true, 'Use steps and sleep from Health') : '<p class="prose-2">Steps and sleep from the phone need the phone app.</p>') +
      (D.msg ? `<p class="prose-2" role="status">${esc(D.msg)}</p>` : '') };
}
// money stakes: shown only when the server says it is ready (off until the owner of the service approves it)
export function stakeHTML(r, s) {
  if (!s || !s.ready) return '';
  if (s.stake) return group('Money stake', list([line(`${esc(s.stake.amountText)} to ${esc(s.stake.charityName)}`, `Charged only if this pledge ends with too many misses after ${esc(dayName(s.stake.end))}.`, btn('stake.cancel|' + r.id, 'Remove', 'btn--neutral'))]));
  return group('Money stake', `<p class="prose-2">If this pledge ends with too many misses, your card is charged and the money goes to the charity. ${s.test ? 'Test mode: no real money moves.' : ''}</p><div class="chips" role="group" aria-label="Stake amount">${[500, 1000, 2500].map((a) => chip('stake.arm|' + r.id + '~' + a, s.symbol + a / 100, false)).join('')}</div>`);
}
export const SHEETS = { progress, sources };
