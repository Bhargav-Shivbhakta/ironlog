// The Pledge app screen (design/pledge-10.html): four tabs (Today, Pledges, Recap, Partner) built from the same model, rows and sheets as the widget.
// Every control is the widget's own (data-act="p.<name>"); nothing here changes data by itself.
import { ic, esc, btn, bigBtn, group, ibtn } from './html.js';
import { prow, stamps, moments, srcTag } from './widget-views.js';
import { SRC } from '../../engines/pledge/index.js';
import { TEMPLATES } from '../../engines/pledge/more.js';
import { plural, dayName } from './model.js';
import { timeText } from '../../core/ui/time-text.js';

import { header, waiting, answerButtons, askLine, about, recent } from './partner-bits.js';
const TABS = [['today', 'Today', 'flag'], ['pledges', 'Pledges', 'list-checks'], ['recap', 'Recap', 'chart-column'], ['partner', 'Partner', 'users']];
const ring = (k, d) => { const R = 44, C = 2 * Math.PI * R, v = d ? k / d : 0; return `<svg class="pring" viewBox="0 0 100 100" role="img" aria-label="${k} of ${d} done today"><circle cx="50" cy="50" r="${R}" class="pr-t"/><circle cx="50" cy="50" r="${R}" class="pr-v" stroke-dasharray="${(C * v).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><div class="pr-n"><b>${k}</b><small>of ${d}</small></div>`; };

function notices(m, o, hidden) {
  const out = [];
  for (const r of o.rest.filter((x) => !hidden.has('r' + x.id))) out.push(`<div class="moment moment--plain">${ic('moon')}<div class="mt"><b>${esc(r.title)} was missed</b><small>Use a rest day? ${plural(r.left, 'rest day')} left. The streak keeps going.</small></div>${btn('rest|' + r.id + '~yesterday', 'Rest day', 'btn--primary')}${btn('hide|r' + r.id, 'No thanks', 'btn--neutral')}</div>`);
  for (const r of o.last.filter((x) => !hidden.has('l' + x.id))) out.push(`<div class="moment">${ic('triangle-alert')}<div class="mt"><b>${esc(r.text)}</b><small>${esc(r.line)}</small></div>${btn('block|' + r.id, 'Find a time', 'btn--secondary')}</div>`);
  for (const r of o.nudge.filter((x) => !hidden.has('n' + x.id))) out.push(`<div class="moment moment--plain">${ic('heart-handshake')}<div class="mt"><b>${esc(m.row(r.id) ? m.row(r.id).p.title : 'A pledge')} has slipped twice</b><small>Let ${esc(m.name(r.to))} know so they can cheer you on?</small></div>${btn('nudgeNow|' + r.id, 'Tell ' + esc(m.name(r.to)), 'btn--secondary')}${btn('hide|n' + r.id, 'Not now', 'btn--neutral')}</div>`);
  return out.join('');
}
// The week's recap as the mockup draws it: the question, one headline, Why? with the numbers (kept of due, one row per pledge)
function recapCard(m, S, { full }) {
  const r = m.engine.recap(); if (!r) return '<p class="prose-2">Nothing to show yet.</p>'; const open = S.why;
  const rows = r.per.map((x) => `<li class="d-rw"><span class="d-rn">${esc(x.title)}</span><span class="d-week" role="img" aria-label="${esc(x.title)}, ${x.kept} of ${x.total}">${Array.from({ length: Math.min(x.total, 7) }, (_, i) => `<i class="${i < Math.round(x.kept * Math.min(x.total, 7) / Math.max(1, x.total)) ? 'k' : ''}"></i>`).join('')}</span><span class="d-rc">${x.kept} of ${x.total}</span></li>`).join('');
  return `<article class="card pc-card" aria-label="Your week"><div class="d-q">${ic('trophy', 'icon--s')}<span>Your week</span></div><h3 class="t-title-2">${esc(r.headline)}</h3>${r.line ? `<p class="wsub">${esc(r.line)}</p>` : ''}` +
    `<div class="btnrow">${m.engine.canRemind() ? btn('remind.recap', 'Remind me at ' + timeText('20:00'), 'btn--primary', 'bell') : ''}${full ? '' : btn('sheet|recap', 'Open this week’s recap', m.engine.canRemind() ? 'btn--secondary' : 'btn--primary', 'chart-column')}<button type="button" class="btn btn--plain btn--s" data-app-why aria-expanded="${!!open}" aria-controls="rc-why"><span>Why?</span></button></div>` +
    `<div class="d-whyp" id="rc-why"${open ? '' : ' hidden'}><div class="d-big"><b>${r.kept} of ${r.total}</b><span>ticks kept</span></div>${rows ? `<ul class="d-rws">${rows}</ul>` : ''}${full ? `<div class="btnrow">${btn('sheet|recap', 'More about this week', 'btn--secondary', 'chart-column')}</div>` : ''}</div></article>`;
}
// New pledge ideas beside the recap (mockup: Recap, second column): the first few ideas not already a pledge, each with the app that would tick it
function ideas(m) {
  const have = new Set(m.rows().map((r) => r.p.title.toLowerCase())), out = [], seen = new Set();
  for (const t of TEMPLATES) { if (have.has(t.title.toLowerCase())) continue; const k = t.src && SRC[t.src.type] ? SRC[t.src.type].app : 'own'; if (seen.has(k)) continue; seen.add(k); out.push(t); if (out.length >= 5) break; }
  if (!out.length) return '';
  return `<div class="pc-ideas"><p class="list-head">New pledge</p><ul class="list pc-list">${out.map((t) => `<li><button type="button" class="row" data-act="p.newFrom|${t.id}"><span class="row-lead">${ic(t.src && SRC[t.src.type] ? SRC[t.src.type].icon : 'pencil')}</span><span class="row-text"><span class="row-title">${esc(t.title)}</span></span><span class="row-trail">${t.src ? srcTag(t.src.type) : '<span class="d-src" data-app="pledge">You tick it</span>'}</span></button></li>`).join('')}</ul><p class="wsub">Colour shows which app ticks it.</p></div>`;
}
// Each tab is one or two columns: on a phone they stack (first column first), at 701 px and wider they sit side by side (design/pledge-10.html, Laptop · Today).
const cols = (a, b) => `<div class="pc-cols"><div class="pc-col">${a}</div>${b ? `<div class="pc-col">${b}</div>` : ''}</div>`;
export const tabHTML = {
  today(m, S) {
    // a first visit (rating 2026-12-25): ideas to start from, not a "0 of 0" ring and a 0-day streak
    if (!m.rows().length) return cols(`<div class="pc-empty"><h1 class="t-title-1">Make one promise you can keep</h1><div class="btnrow">${btn('new', 'New pledge', 'btn--primary', 'plus')}</div></div>${ideas(m)}`, '');
    const d = m.due(), k = m.kept(), rows = m.order(), note = notices(m, S.offers, S.hidden), done = k.length === d.length && d.length;
    const top = `<div class="pc-top"><div class="pring-w">${ring(k.length, d.length)}</div><div class="pc-sum"><h1 class="t-title-1">Today</h1><span class="d-src" data-app="pledge">${ic('flame', 'icon--s')}${m.best()}-day streak</span><p class="wsub">${done ? 'Every pledge kept today' : `${k.length} of ${d.length} kept today`}</p></div></div>`;
    const list = `<div class="pc-listw"><ul class="pc-list sbox" aria-label="Today's pledges">${rows.map((r) => `<li class="tp pc-prow">${prow(m, r, { short: true, tag: true })}${ibtn('sheet|edit~' + r.id, 'pencil', 'Change ' + r.p.title)}</li>`).join('') || '<li><p class="prose-2">No pledges yet.</p></li>'}</ul><div class="btnrow">${btn('new', 'New pledge', 'btn--secondary', 'plus')}</div></div>`;
    const week = `<div class="pc-week"><p class="list-head">Last week</p>${recapCard(m, S, { full: false })}</div>`;
    return cols(top + list + `<div class="wfoot--col pc-moments">${moments(m, 0)}</div>`, (note ? `<div class="pc-notes">${note}</div>` : '') + week);
  },
  pledges(m) {
    const act = m.active(), cl = m.claimed();
    const left = `<div class="btnrow">${btn('new', 'New pledge', 'btn--primary', 'plus')}${btn('sheet|more', 'More', 'btn--secondary', 'ellipsis')}</div>` +
      group('Active', act.length ? `<div class="sbox">${act.map((r) => `<div class="pc-prow">${prow(m, r, { chev: true, tag: true })}${ibtn('sheet|edit~' + r.id, 'pencil', 'Change ' + r.p.title)}</div>`).join('')}</div>` : '<p class="prose-2">No pledges yet. Make one promise you can keep.</p>');
    const right = (m.finished().length ? group('Finished', moments(m, 0)) : '') +
      (cl.length ? group('Earned', `<div class="sbox">${cl.map((r) => `<div class="wl"><span class="ico-auto">${ic('gift')}</span><button type="button" class="tn" data-act="p.sheet|ticket~${r.id}"><span class="tt">${esc(r.p.title)}</span><small>Claimed${m.prizeOf(r) ? ': ' + esc(m.prizeOf(r)) : ''}</small></button>${ic('chevron-right', 'icon--s chev')}</div>`).join('')}</div>`) : '');
    return cols(left, right);
  },
  recap(m, S) { const r = m.engine.recap(); return cols(`<div class="wh"><h1 class="t-title-1">Recap</h1>${r ? `<span class="wsub">${esc(dayName(r.week.from))} to ${esc(dayName(r.week.to))}</span>` : ''}</div>` + recapCard(m, S, { full: true }), ideas(m)); },
  partner(m, S) {
    const w = m.rows().filter((r) => r.p.supporter), sup = S.sq || [], seen = recent(m, sup);
    const asks = waiting(sup).map((x) => `<div class="sbox pl-ask"><b>${esc(x.owner.name)} asks for your OK</b><small>${esc(askLine(x))}</small><div class="btnrow">${answerButtons(x)}</div></div>`).join('');
    const theirs = sup.map((x) => `<div class="wl">${x.view.proof ? `<img class="pl-proof-s" src="${esc(x.view.proof.img)}" alt="Photo from ${esc(x.owner.name)}, ${esc(dayName(x.view.proof.date))}">` : ''}<span class="grow"><b>${esc(x.view.title)}</b><small>${esc(x.owner.name)} · ${esc(about(x))} ${Number(x.view.streak) || 0} in a row</small></span>${x.view.cheers === false ? '' : btn('cheer|' + x.owner.uid + '~' + x.view.id, 'Cheer', 'btn--secondary', 'heart-handshake')}</div>`).join('');
    return cols(header(m, sup) + asks + (theirs ? group('You help with', `<div class="sbox">${theirs}</div>`) : '') + group('Helping me', w.length ? `<div class="sbox">${w.map((r) => `<button type="button" class="wl rowlink" data-act="p.sheet|partner~${r.id}">${ic('users')}<span class="grow"><b>${esc(r.p.title)}</b><small>${esc(m.name(r.p.supporter.uid))} · ${r.p.supporter.state === 'agreed' ? (r.p.supporter.role === 'referee' ? 'Gives me the OK' : 'Cheers me on') : 'Waiting for a yes'}</small></span>${ic('chevron-right', 'icon--s chev')}</button>`).join('')}</div>` : '<p class="prose-2">Nobody helps with a pledge yet. Pick a pledge, then Partner. It is always your choice and you can stop any time.</p>') +
      `<div class="btnrow">${btn('sheet|invite', 'Invite', 'btn--primary', 'plus')}${btn('sheet|squad', 'People and cheers', 'btn--secondary', 'users')}</div>` +
      (seen.length ? group('Recent', `<div class="sbox">${seen.map((t) => `<div class="wl"><span class="grow"><small>${esc(t)}</small></span></div>`).join('')}</div>`) : ''));
  },
};
// mount(root, {model, widget}) draws the app and keeps it fresh: the widget's refresh() calls host.refresh()
export function mountApp(root, { model: m, widget, tab = 'today' }) {
  const S = { tab, why: false, offers: { rest: [], last: [], nudge: [] }, hidden: new Set() };
  async function draw() {
    if (S.tab === 'partner') S.sq = await m.engine.supporting().catch(() => []);
    S.offers = m.engine.offers(); const t = S.tab, body = tabHTML[t](m, S);
    const label = TABS.find((x) => x[0] === t)[1];
    root.innerHTML = `<div class="pc-shell"><nav class="pc-rail" aria-label="Pledge sections"><div class="pc-brand"><span class="app-mark" data-app="pledge">${ic('flag')}</span><b class="t-headline">Pledge</b></div><ul class="list list--flat">${TABS.map(([k, l, i]) => `<li><button type="button" class="row pc-rl" data-app-tab="${k}"${k === t ? ' aria-current="page"' : ''}><span class="row-lead">${ic(i)}</span><span class="row-text"><span class="row-title">${l}</span></span></button></li>`).join('')}</ul></nav>` +
      `<div class="pc-body"><header class="pc-head"><span class="app-mark app-mark--s pc-mark" data-app="pledge">${ic('flag')}</span><b class="pc-title">Pledge</b><button type="button" class="icon-btn" data-act="p.settings" aria-label="Pledge settings">${ic('settings')}</button></header><main class="pc-main" aria-label="${esc(label)}">${body}</main></div>` +
      `<nav class="pc-tabs" aria-label="App sections">${TABS.map(([k, l, i]) => `<button type="button" class="pc-tab" data-app-tab="${k}"${k === t ? ' aria-current="page"' : ''}>${ic(i)}<span>${l}</span></button>`).join('')}</nav></div>`;
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-app-tab]'); if (b) { S.tab = b.dataset.appTab; draw(); } if (e.target.closest('[data-app-why]')) { S.why = !S.why; draw(); } const h = e.target.closest('[data-act^="p.hide|"]'); if (h) { S.hidden.add(h.dataset.act.slice(7)); draw(); } });
  widget.setHost({ refresh: draw }); return draw().then(() => ({ draw, S }));
}
