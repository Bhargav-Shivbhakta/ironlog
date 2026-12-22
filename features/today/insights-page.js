// The Insights page (route `insights`, old HUB-045..050): the week's score and streak, per-app switches, where it is leaking, the
// Insights engine's advice cards, a 12-week map with a day inspector, each app's week and the week-by-week table. Refresh re-reads.
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { say, head, list, info, sw, button, note } from './settings-ui.js';
import { readInsights, writeOff } from './insights-data.js';
import { MODS, ratio } from './insights-model.js';
import { missionText, missionFacts, weightSVG, radarSVG } from './insights-mission.js';
import { getHub } from '../hub-ref.js';

const pct = (r) => (r == null ? '—' : Math.round(r * 100) + '%');
const date = (d, o = { day: 'numeric', month: 'short' }) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, o);
const name = (id) => MODS.find((m) => m[0] === id)[1];
const level = (o) => (o == null ? 0 : o < 0.34 ? 1 : o < 0.67 ? 2 : o < 0.9 ? 3 : 4);
export const pageHTML = () => '<div class="lt"><h1>Insights</h1></div><div class="ins" data-ins aria-busy="true"></div>';

export function dayHTML(x) {
  const rows = Object.entries(x.by).map(([id, v]) => info(name(id), v ? (v.frac != null ? pct(v.frac) + ' of the goal' : `${v.done} of ${v.total}`) : 'Nothing due', `<b>${pct(ratio(v))}</b>`)).join('');
  return head(date(x.d, { weekday: 'long', day: 'numeric', month: 'long' })) + list(rows || info('Nothing recorded'));
}
// the last 14 finished days of one app, a ring a day (nothing due: an empty outline)
export const ringsHTML = (a) => `<div class="ins-rings" role="img" aria-label="${esc(a.name)}, last 14 days: ${a.strip.map((r) => (r == null ? 'nothing due' : pct(r))).join(', ')}">${a.strip.map((r) => `<span class="ins-ring${r == null ? ' is-na' : ''}" style="--r:${Math.round((r || 0) * 100)}%"></span>`).join('')}</div>`;
export function bodyHTML(v, cards = [], sel) {
  const switches = head('Apps counted') + list(v.all.map((m) => sw(m.name, m.has ? '' : 'Nothing recorded yet', 'ins.mod|' + m.id, m.on)).join(''));
  if (!v.apps.length) return note('Tick something in any app and it shows up here.') + switches;
  const top = list(info('Last 7 days', v.delta == null ? '' : v.delta === 0 ? 'Same as the week before' : `${Math.abs(v.delta)} ${Math.abs(v.delta) === 1 ? 'point' : 'points'} ${v.delta > 0 ? 'up on' : 'down from'} the week before`, `<b class="widget-big">${v.overall == null ? '—' : Math.round(v.overall * 100)}</b>`) +
    info('Days in a row at 80% or more', `Best ${v.streak.best}`, `<b>${v.streak.cur}</b>`) +
    (v.onPlan ? info('Days on plan', `Calories in range and planned sessions done · best ${v.onPlan.best}`, `<b>${v.onPlan.cur}</b>`) : ''));
  const advice = cards.length ? head('Advice') + list(cards.map((c) => `<li><details class="row row--static ins-card"><summary><span class="row-text"><span class="row-title">${esc(c.headline)}</span><span class="row-sub">${esc(c.support || '')}</span></span></summary><p class="wsub">${esc(c.dataNote || c.basis || '')}</p></details></li>`).join('')) : '';
  const leaks = head('Where it is leaking') + list(v.leaks.length ? v.leaks.map((a) => info(`${a.name} · ${pct(a.rate)}`, a.weak ? `Weakest day: ${a.weak.name}` : `${a.done} of ${a.total} in 7 days`)).join('') : info('Every app is at 80% or better'));
  const apps = head('Each app') + list(v.apps.map((a) => info(a.name, `Today ${a.today ? (a.today.frac != null ? pct(a.today.frac) : `${a.today.done} of ${a.today.total}`) : 'nothing due'} · 28 days ${pct(a.month)}`,
    `<span class="ins-rate"><b>${pct(a.rate)}</b><span class="ins-bar" aria-hidden="true"><i style="width:${Math.round((a.rate || 0) * 100)}%"></i></span></span>`)
    .replace(/<\/li>\s*$/, `<div class="ins-more">${(v.extra?.[a.id] || []).map((l) => `<p class="wsub">${esc(l)}</p>`).join('')}${ringsHTML(a)}</div></li>`)).join(''));
  const map = head('12 weeks') + `<div class="ins-map" role="group" aria-label="12 weeks, one square a day">${v.map.map((x) => `<button type="button" data-act="ins.day|${x.d}" class="ins-d ins-d${level(x.overall)}" aria-label="${date(x.d)}, ${pct(x.overall)}" aria-pressed="${x.d === sel.d}"${x.future ? ' disabled' : ''}></button>`).join('')}</div><div data-day>${dayHTML(sel)}</div>`;
  const weeks = head('Week by week') + list(v.weeks.map((w, i) => info(i === 0 ? 'This week' : 'Week of ' + date(w.from), w.per.filter((p) => p.rate != null).map((p) => `${name(p.id)} ${pct(p.rate)}`).join(' · '), `<b>${pct(w.score)}</b>`)).join('') || info('Starts after the first finished day'));
  const m = v.mission, plan = m ? head('Weight against the plan') + list(info(missionText(m)[0], missionText(m)[1])) + weightSVG(m, v.today) +
    '<p class="wsub">Dashed: plan line. Shaded: allowed range. Dots: weigh-ins. Solid: 7-day average. Dotted: if nothing changes.</p>' + list(missionFacts(m).map(([a, b]) => info(a, b)).join('')) : '';
  const rd = radarSVG(v.apps), radar = rd ? head('Balance') + rd + '<p class="wsub">Filled: last 7 days. Dashed: the 7 before.</p>' : '';
  return top + plan + radar + advice + leaks + apps + map + weeks + switches + button('ins.refresh', 'Refresh', 'btn--neutral', 'rotate-ccw');
}

async function advice(hub) {
  try {
    const { compute } = await import('../../engines/insights/adapters/compute.js');
    const r = await compute({ store: hub.store, ctx: { today: hub.today(), me: hub.me() }, owner: hub.me(), viewer: hub.me(), view: { screen: 'app', app: 'today', size: 'large' } });
    return r.results.filter((c) => c.headline && !c.needs).slice(0, 5);
  } catch { return []; }
}
export async function mount(host) {
  if (!host) return;
  let v = null, cards = [], sel = null;
  const draw = () => { const had = host.contains(document.activeElement) ? document.activeElement.dataset.act : null; host.innerHTML = bodyHTML(v, cards, v.map.find((x) => x.d === sel) || v.map.find((x) => x.d === v.today) || v.map.filter((x) => !x.future).pop()); if (had) host.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true }); };
  const load = async () => {
    try {
      const hub = await getHub(); v = await readInsights(hub); v.today = hub.today(); sel = sel || v.today; draw(); host.removeAttribute('aria-busy');
      cards = await advice(hub); if (cards.length) draw();
    } catch (e) { host.innerHTML = note('This could not be opened. ' + (e?.message || '')) + button('ins.refresh', 'Try again'); }
  };
  const toggle = async (id, on) => {
    const hub = await getHub(), was = v.off, next = on ? was.filter((x) => x !== id) : [...new Set([...was, id])];
    await writeOff(hub, next); await load();
    say(`${name(id)} ${on ? 'counted' : 'left out'}`, async () => { await writeOff(hub, was); await load(); });
  };
  host.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act^="ins."]'); if (!b) return;
    e.stopPropagation();
    const [k, d] = b.dataset.act.split('|');
    if (k === 'ins.day') { sel = d; host.querySelectorAll('.ins-d').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); host.querySelector('[data-day]').innerHTML = dayHTML(v.map.find((x) => x.d === d)); }
    else if (k === 'ins.refresh') load().then(() => say('Up to date'));
  });
  host.addEventListener('change', (e) => { const el = e.target.closest('input[data-act^="ins.mod|"]'); if (el) toggle(el.dataset.act.split('|')[1], el.checked).catch((x) => say(x?.message || 'That did not work.', null, 'error')); });
  await load();
}

// ----- the Today widget (WID-287..290) -----
export function widgetBody(size, v) {
  if (v.overall == null) return '<p class="widget-sub">Your week score shows after a finished day.</p>';
  const score = `<p class="widget-big">${Math.round(v.overall * 100)}</p><p class="widget-sub">Week score</p>`;
  if (size === 'S') return score;
  return score + `<ul class="ins-wl" role="list">${v.apps.slice(0, size === 'M' ? 3 : 8).map((a) => `<li><span>${esc(a.name)}${size === 'L' && a.weak ? ` · weakest ${a.weak.name}` : ''}</span><b>${pct(a.rate)}</b></li>`).join('')}</ul>` +
    `<a class="btn btn--s btn--plain" href="#insights" data-act="nav|insights">${ic('chart-column', 'icon--s')}Open Insights</a>`;
}
