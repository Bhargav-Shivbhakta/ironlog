// The Pledge app screen (design/pledge-10.html): four tabs (Today, Pledges, Recap, Partner) built from the same model, rows and sheets as the widget.
// Every control is the widget's own (data-act="p.<name>"); nothing here changes data by itself.
import { ic, esc, btn, bigBtn, group } from './html.js';
import { prow, stamps, moments } from './widget-views.js';
import { plural } from './model.js';

const TABS = [['today', 'Today', 'house'], ['pledges', 'Pledges', 'list-checks'], ['recap', 'Recap', 'chart-column'], ['partner', 'Partner', 'users']];
const ring = (k, d) => { const R = 44, C = 2 * Math.PI * R, v = d ? k / d : 0; return `<svg class="pring" viewBox="0 0 100 100" role="img" aria-label="${k} of ${d} done today"><circle cx="50" cy="50" r="${R}" class="pr-t"/><circle cx="50" cy="50" r="${R}" class="pr-v" stroke-dasharray="${(C * v).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div class="pr-n"><b>${k}</b><small>of ${d}</small></div>`; };

function notices(m, o, hidden) {
  const out = [];
  for (const r of o.rest.filter((x) => !hidden.has('r' + x.id))) out.push(`<div class="moment moment--plain">${ic('moon')}<div class="mt"><b>${esc(r.title)} was missed</b><small>Use a rest day? ${plural(r.left, 'rest day')} left. The streak keeps going.</small></div>${btn('rest|' + r.id + '~yesterday', 'Rest day', 'btn--primary')}${btn('hide|r' + r.id, 'No thanks', 'btn--neutral')}</div>`);
  for (const r of o.last.filter((x) => !hidden.has('l' + x.id))) out.push(`<div class="moment">${ic('triangle-alert')}<div class="mt"><b>${esc(r.text)}</b><small>${esc(r.line)}</small></div>${btn('block|' + r.id, 'Find a time', 'btn--secondary')}</div>`);
  for (const r of o.nudge.filter((x) => !hidden.has('n' + x.id))) out.push(`<div class="moment moment--plain">${ic('heart-handshake')}<div class="mt"><b>${esc(m.row(r.id) ? m.row(r.id).p.title : 'A pledge')} has slipped twice</b><small>Let ${esc(m.name(r.to))} know so they can cheer you on?</small></div>${btn('nudgeNow|' + r.id, 'Tell ' + esc(m.name(r.to)), 'btn--secondary')}${btn('hide|n' + r.id, 'Not now', 'btn--neutral')}</div>`);
  return out.join('');
}
export const tabHTML = {
  today(m, S) {
    const d = m.due(), k = m.kept(), rows = m.order();
    return `<div class="pc-top"><div class="pring-w">${ring(k.length, d.length)}</div><div class="pc-sum"><p class="wq">${k.length === d.length && d.length ? 'Every pledge kept today' : `${k.length} of ${d.length} kept today`}</p><p class="wsub">Best streak <b>${plural(m.best(), 'day')}</b></p></div></div>` +
      notices(m, S.offers, S.hidden) + `<div class="sgroup"><h4>Today's pledges</h4><div class="sbox">${rows.map((r) => `<div class="tp">${prow(m, r, { short: true, stamps: true })}</div>`).join('') || '<p class="prose-2">No pledges yet.</p>'}</div></div>` + `<div class="wfoot--col">${moments(m, 0)}</div>`;
  },
  pledges(m) {
    const act = m.active(), cl = m.claimed();
    return `<div class="btnrow">${btn('new', 'New pledge', 'btn--primary', 'plus')}${btn('sheet|more', 'More', 'btn--secondary', 'ellipsis')}</div>` +
      group('Active', act.length ? `<div class="sbox">${act.map((r) => prow(m, r, { chev: true })).join('')}</div>` : '<p class="prose-2">No pledges yet. Make one promise you can keep.</p>') + (m.finished().length ? group('Finished', moments(m, 0)) : '') +
      (cl.length ? group('Earned', `<div class="sbox">${cl.map((r) => `<div class="wl"><span class="ico-auto">${ic('gift')}</span><button type="button" class="tn" data-act="p.sheet|ticket~${r.id}"><span class="tt">${esc(r.p.title)}</span><small>Claimed${m.prizeOf(r) ? ': ' + esc(m.prizeOf(r)) : ''}</small></button>${ic('chevron-right', 'icon--s chev')}</div>`).join('')}</div>`) : '');
  },
  recap: () => `<div class="btnrow">${bigBtn('sheet|recap', 'Open this week’s recap', 'btn--primary', 'chart-column')}</div>`,
  partner(m) {
    const w = m.rows().filter((r) => r.p.supporter);
    return group('Helping me', w.length ? `<div class="sbox">${w.map((r) => `<button type="button" class="wl rowlink" data-act="p.sheet|partner~${r.id}">${ic('users')}<span class="grow"><b>${esc(r.p.title)}</b><small>${esc(m.name(r.p.supporter.uid))} · ${r.p.supporter.state === 'agreed' ? (r.p.supporter.role === 'referee' ? 'Gives me the OK' : 'Cheers me on') : 'Waiting for a yes'}</small></span>${ic('chevron-right', 'icon--s chev')}</button>`).join('')}</div>` : '<p class="prose-2">Nobody helps with a pledge yet. Pick a pledge, then Partner. It is always your choice and you can stop any time.</p>') +
      `<div class="btnrow">${btn('sheet|squad', 'People and cheers', 'btn--secondary', 'users')}</div>`;
  },
};
// mount(root, {model, widget}) draws the app and keeps it fresh: the widget's refresh() calls host.refresh()
export function mountApp(root, { model: m, widget, tab = 'today' }) {
  const S = { tab, offers: { rest: [], last: [], nudge: [] }, hidden: new Set() };
  async function draw() {
    S.offers = m.engine.offers(); const t = S.tab, body = tabHTML[t](m, S);
    root.innerHTML = `<header class="pc-head"><h1 class="t-title-2">Pledge</h1><button type="button" class="icon-btn" data-act="p.sheet|app" aria-label="Pledge settings">${ic('settings')}</button></header><main class="pc-main" aria-label="${esc(TABS.find((x) => x[0] === t)[1])}">${body}</main>` +
      `<nav class="pc-tabs" aria-label="App sections">${TABS.map(([k, l, i]) => `<button type="button" class="pc-tab" data-app-tab="${k}"${k === t ? ' aria-current="page"' : ''}>${ic(i)}<span>${l}</span></button>`).join('')}</nav>`;
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-app-tab]'); if (b) { S.tab = b.dataset.appTab; draw(); } const h = e.target.closest('[data-act^="p.hide|"]'); if (h) { S.hidden.add(h.dataset.act.slice(7)); draw(); } });
  widget.setHost({ refresh: draw }); return draw().then(() => ({ draw, S }));
}
