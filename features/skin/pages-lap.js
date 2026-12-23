// The Skin laptop pages (design/laptop-pages-b.html): Today, Routine, Shelf, a product, Photos, Insights, the empty start and the routine player, beside the Hub
// sidebar. Drawn from the same model as the phone screens, with the same k.* actions, so nothing differs but the layout. Styles: ../lap.css and skin-lap.css.
import { ic, esc, btn, tk, seg, ring, plural } from './html.js';
import { adaptCard, player, photos as phonePhotos } from './pages.js';
import { longDate } from './model-core.js';
import { trendCard, shortDate } from './progress-views.js';
import { productMore } from './sheets-c.js';
import { BRAND } from '../../core/brand.js';

const TABS = [['today', 'Today'], ['routine', 'Routine'], ['shelf', 'Shelf'], ['photos', 'Photos'], ['insights', 'Insights'], ['settings', ic('settings') + '<span class="sr-only">Settings</span>']];     // the gear: Skin settings (Settings v2)
const act = (a, label, cls, icon, extra = '') => btn(a, esc(label), cls || 'btn--secondary', icon, extra);
const ib = (a, icon, label, extra = '') => `<button type="button" class="icon-btn" data-act="k.${a}" aria-label="${esc(label)}"${extra}>${ic(icon)}</button>`;
const head = (tab, right) => `<header class="lp-head"><h1>Skin</h1><nav class="lp-tabs" aria-label="Skin pages">${TABS.map(([k, t]) => `<a href="#skin-${k}" data-act="k.tab|${k}"${tab === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><div class="lp-right">${right || ''}</div></header>`;
const cols = (main, aside, cls = '') => `<div class="lp-cols${cls}"><div class="lp-main">${main}</div><aside class="lp-aside">${aside}</aside></div>`;
const card = (title, inner, link = '') => `<section class="lp-card"><h2>${title}${link}</h2>${inner}</section>`;
// no action: a plain fact whose page is already a tab above
const row = (lead, title, sub, a, trail = '') => { const tx = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; return `<li><span class="row-lead">${ic(lead)}</span>${a ? `<button type="button" class="lp-tx" data-act="k.${a}">${tx}</button>${trail}${ic('chevron-right', 'icon--s')}` : `<span class="lp-tx">${tx}</span>`}</li>`; };
// the clash note beside a step; the table is marked draft until a pharmacist has checked it
const clashNote = (m, id) => { const c = (m.S.clashes || {})[id]; return c ? `<span class="lp-clash">${ic('triangle-alert', 'icon--s')}${c.draft ? 'Draft: ' : ''}${esc(c.say)}</span>` : ''; };
const sectionSeg = (m, sec) => seg('sec', m.secs().map((s) => [s.key, s.name]), sec.key, 'Routine');
const title = (sec) => sec.name + (/routine$/i.test(sec.name) ? '' : ' routine');

function empty(m) {
  return `<div class="lp-empty">${ic('sparkles')}<h2>Start a routine</h2><div class="lp-row">${act('draft', 'Add a product first', 'btn--secondary')}${act('sheet|start', 'Use a starter', 'btn--primary')}</div>` +
    `<ul class="lp-list">${m.goals.map((g) => row('sparkles', g.name, g.line, 'begin|' + g.id)).join('')}${row('upload', 'Import a backup', '', 'sheet|settings')}</ul><p>General guidance, not medical advice.</p></div>`;
}
function stepLine(m, x) {
  const p = x.product ? m.prodOf(x.product) : null, t = m.S.timer && m.S.timer.prev === x.id;
  return `<li class="${x.done ? 'done' : ''}">${x.due ? tk('tick|' + esc(x.id) + '~0', x.done, x.name + ' done') : ''}<button type="button" class="lp-tx" data-act="k.sheet|step~${esc(x.id)}"><b>${esc(x.name)}</b><span>${esc([x.amount, x.freqLabel && x.freqLabel !== 'Every day' ? x.freqLabel : '', x.due ? '' : 'Not today'].filter(Boolean).join(', '))}</span>${clashNote(m, x.id)}</button>` +
    (x.wait ? act('timer|' + x.id, t ? 'Waiting' : 'Wait ' + x.wait + ' min after', 'btn--secondary', 'timer') : `<span class="lp-note">${x.seconds ? x.seconds + ' s' : ''}${x.optional ? ' Optional' : ''}</span>`) +
    (p && p.pct <= 30 && !m.low().slice(0, 3).some((x) => x.id === p.id) ? ib('send|' + p.id, 'shopping-basket', (p.sentToGrocery ? 'Take off Grocery: ' : 'Add to Grocery: ') + p.name, ` aria-pressed="${!!p.sentToGrocery}"`) : '') + ic('chevron-right', 'icon--s') + '</li>';
}
function today(m, A) {
  const S = m.S, sec = m.section(S.sec) || m.secs()[0], due = sec.steps.filter((x) => x.due), low = m.low().slice(0, 3), t = A.cards && A.cards.trigger, heat = S.stats.heat || [], full = heat.filter((x) => x.total > 0 && x.pct >= 100).length;
  const photoSub = A.vault === 'open' ? (A.photos[0] ? 'Last on ' + shortDate(A.photos[0].date) : 'None yet') : A.vault === 'locked' ? 'Locked' : 'Set up the private vault';
  return cols(`<div class="lp-top"><div><h2 class="lp-date">${esc(title(sec))}</h2><p class="lp-note">${plural(due.length, 'step')}, about ${plural(sec.minutes || 1, 'minute')}</p></div><div class="lp-row">${sectionSeg(m, sec)}${act('play|' + sec.key, 'Start', 'btn--primary', 'play')}</div></div>` +
    `<ul class="lp-list" aria-label="${esc(sec.name)} steps">${sec.steps.map((x) => stepLine(m, x)).join('')}</ul>` +
    `<div class="lp-row">${act('all|' + sec.key + '~0', due.length && due.every((x) => x.done) ? 'Untick all' : 'Tick all', 'btn--plain', 'list-checks')}${act('sheet|tonight', 'Tonight’s check-in', 'btn--plain', 'moon')}${act('sheet|weekly', 'Weekly check-in', 'btn--plain', 'calendar-check')}</div>` +
    `<div class="lp-two"><ul class="lp-list">${row('camera', 'Photos', photoSub, '')}${row('users', 'Routine buddy', '', 'sheet|buddy') + (m.E.community ? row('share', 'Community', '', 'sheet|community') : '')}</ul><ul class="lp-list">${row('lightbulb', t && t.card ? 'Pattern found' : 'Patterns', t && t.card ? t.card.headline || '' : (t && t.learning && t.learning.needs) || 'Not enough data yet', '')}</ul></div>`,
  adaptCard(m, A) + card('Last 28 days <small>' + full + ' complete</small>', `<div class="lp-map" role="img" aria-label="Last 28 days: ${full} complete">${heat.map((x, i) => `<i class="l${x.lv}${i === heat.length - 1 ? ' today' : ''}"></i>`).join('')}</div>`) +
    (low.length ? card('Running low', `<ul class="lp-list">${low.map((p) => `<li><span class="lp-tx"><b>${esc(p.name)}</b><span>${p.pct}% left</span></span>${act('send|' + p.id, p.sentToGrocery ? 'On the list' : 'Add to Grocery', 'btn--secondary', 'shopping-basket')}</li>`).join('')}</ul>`) : ''));
}
// rating gap 5: a routine whose steps are out of the usual layering offers to put them in order (one change, Undo)
const layerOffer = (m, s) => { const o = m.E.layerOf ? m.E.layerOf(s.key) : null; return o && o.changed ? `<div class="lp-row sk-layer">${act('xlayer|' + esc(s.key), 'Put in the usual order', 'btn--secondary', 'list-ordered', ` aria-label="Put ${esc(s.name)} in the usual order"`)}</div>` : ''; };
function routine(m, A) {
  const S = m.S, day = S.days[S.off] || S.days[0], date = m.dateOf(S.off), all = day.sections.flatMap((s) => s.steps.map((x) => ({ s, x }))), sel = all.find((y) => y.x.id === A.lstep) || all[0];
  const lists = day.sections.map((s) => `<div><h2 class="lp-h">${esc(s.name)} <small>${plural(s.steps.length, 'step')}</small></h2><ul class="lp-list" data-routine="${esc(s.key)}">${s.steps.map((x) => `<li draggable="true" data-step="${esc(x.id)}" class="${sel && sel.x.id === x.id ? 'on' : ''}">${ic('grip-vertical', 'icon--s')}<button type="button" class="lp-tx" data-act="k.lstep|${esc(x.id)}" aria-pressed="${!!sel && sel.x.id === x.id}" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"><b>${esc(x.name)}</b>${clashNote(m, x.id)}</button>${ib('sheet|step~' + x.id, 'circle-check', 'Open ' + x.name)}</li>`).join('')}<li>${act('draft|' + esc(s.key), 'Add a step', 'btn--plain', 'plus', ` aria-label="Add a step to ${esc(s.name)}"`)}</li></ul>${layerOffer(m, s)}</div>`).join('');
  const x = sel && sel.x, p = x && x.product ? m.prodOf(x.product) : null, f = (x && x.freq && x.freq.t) || 'daily', map = (S.stats.heat || []).slice(-56);
  const insp = x ? card(`${esc(x.name)}<small>${esc(sel.s.name)}</small>`,
    `<label class="lp-sw"><span>Amount</span><input class="input" id="sk-lamount" data-chg="lstep|amount" value="${esc(x.amount || '')}"></label><label class="lp-sw"><span>How often</span><select class="input" data-chg="lstep|freq">${[['daily', 'Every day'], ['alt', 'Every other day']].concat(f === 'daily' || f === 'alt' ? [] : [[f, x.freqLabel || f]]).map(([v, l]) => `<option value="${v}"${v === f ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label class="lp-sw"><span>Wait after, minutes</span><input class="input" data-chg="lstep|wait" inputmode="numeric" value="${esc(x.wait || 0)}"></label>` +
    (p ? `<ul class="lp-list">${row('package', p.name, p.pct + '% left', 'lprod|' + p.id)}</ul>` : '') + clashNote(m, x.id) + (x.how ? `<h2>How to use it</h2><p class="lp-note">${esc(x.how)}</p>` : '') + (x.note ? `<p class="lp-note">${esc(x.note)}.</p>` : '') + `<div class="lp-row">${act('lrm|' + sel.s.key + '~' + x.id, 'Remove step', 'btn--secondary', 'trash-2')}</div>`) : card('No step yet', '');
  return cols(`<div class="lp-two">${lists}<div><h2 class="lp-h">${map.length} days <small>${S.stats.days90} of the last 90 complete</small></h2><div class="lp-map" role="img" aria-label="${S.stats.days90} of the last 90 days complete">${map.map((d, i) => `<i class="l${d.lv}${i === map.length - 1 ? ' today' : ''}" title="${d.date}"></i>`).join('')}</div></div></div>` +
    `<div class="lp-row"><input class="input" id="sk-newr" aria-label="Name of a new routine" placeholder="Name of a new routine">${act('lnew', 'New routine', 'btn--secondary', 'plus')}${m.E.community ? act('sheet|community', 'Community', 'btn--secondary', 'share') : ''}</div>`, insp, ' lp-cols--wide');
}
const status = (p) => (p.expiry.state === 'expired' ? '<span class="status status--danger">Expired</span>' : p.expiry.state === 'soon' ? '<span class="status status--warn">Expires soon</span>' : p.pct <= 30 ? '<span class="status status--warn">Running low</span>' : '');
function shelf(m, A) {
  const items = m.S.shelf.filter((p) => A.filter === 'all' || p.expiry.state === 'soon' || p.expiry.state === 'expired');
  return `<div class="lp-table" role="region" aria-label="Products" tabindex="0"><table><thead><tr><th>Product</th><th>Size</th><th>Left</th><th>Opened</th><th>Expiry</th><th>Cost a use</th><th>Status</th></tr></thead><tbody>${items.map((p) => `<tr><th scope="row"><button type="button" class="lp-tx" data-act="k.lprod|${esc(p.id)}"><b>${esc(p.name)}</b></button></th><td>${esc(p.size || '')}</td><td><span class="lp-left"><i><b style="width:${p.pct}%"></b></i>${p.pct}%</span></td><td>${p.opened ? shortDate(p.opened) : ''}</td><td>${esc(p.expiry.label || '')}</td><td>${p.costPerUse != null ? p.costPerUse : ''}</td><td>${status(p)}</td></tr>`).join('')}</tbody></table></div>` +
    `<p class="lp-note">${plural(items.length, 'product')}</p>`;
}
function detail(m, A) {
  const p = m.prodOf(A.lprod); if (!p) return '';
  const used = m.secs().filter((s) => s.steps.some((x) => x.product === p.id)).map((s) => s.name);
  const num = (n) => Math.round(Number(n || 0) * 10) / 10;
  const fld = (id, label, v, extra) => `<label class="lp-sw"><span>${label}</span><input class="input" id="${id}" value="${esc(v)}"${extra}></label>`;
  return `<header class="lp-head">${act('lprod|', 'Shelf', 'btn--plain', 'chevron-left')}<div class="lp-right">${act('refill|' + p.id, 'Refilled', 'btn--secondary', 'refresh-cw')}${act('send|' + p.id, p.sentToGrocery ? 'On the Grocery list' : 'Add to Grocery', 'btn--primary', 'shopping-basket')}</div></header>` +
    cols(`<h1 class="lp-date">${esc(p.name)}</h1><p class="lp-note">${esc([p.size, used.length ? 'Used in ' + used.join(', ') : ''].filter(Boolean).join('. '))}</p><div class="lp-stats"><p class="lp-hero"><b>${num(p.remaining)}</b> <span>uses left</span></p><p><b>${num(p.capacity)}</b><span>Uses in a full one</span></p>${p.costPerUse != null ? `<p><b>${p.costPerUse}</b><span>A use</span></p>` : ''}</div><span class="lp-left lp-left--big"><i><b style="width:${p.pct}%"></b></i>${p.pct}%</span>` +
      `<ul class="lp-list"><li><span class="lp-tx"><b>Opened</b></span><span>${p.opened ? longDate(p.opened) : 'Not set'}</span></li><li><span class="lp-tx"><b>Expiry</b></span><span>${esc(p.expiry.label || 'Not set')}</span></li></ul>` +
      (p.expiry.end ? `<label class="lp-sw"><span>Remind me 30 days before it expires</span><input type="checkbox" class="toggle" role="switch" id="sk-exprem" data-chg="xexp|${esc(p.id)}"${p.expiryDismissed && p.expiryDismissed >= p.expiry.end ? '' : ' checked'}></label>` : '') + productMore(m, { product: p.id }, { A }),
    card('Change what is left', fld('sk-left', 'Uses left', num(p.remaining), ' inputmode="decimal"') + fld('sk-cap', 'Uses in a full one', num(p.capacity), ' inputmode="decimal"') + fld('sk-size', 'Size on the label', p.size || '', '') + act('psave|' + p.id, 'Save', 'btn--primary')) +
      `<p class="lp-note">Patch test anything new. ${BRAND.name} is not a dermatologist.</p>` + act('remove|' + p.id, 'Remove from the shelf', 'btn--secondary', 'trash-2', ' data-confirm="1"'));
}
function photos(m, A) {
  if (A.vault !== 'open') return `<div class="lp-narrow">${phonePhotos(m, A)}</div>`;
  const list = A.photos.filter((p) => !A.angle || p.angle === A.angle);
  return cols(`<div class="lp-row">${seg('angle', [['', 'All'], ['Front', 'Front'], ['Left side', 'Left'], ['Right side', 'Right']], A.angle || '', 'Angle')}<span class="lp-note">${plural(list.length, 'photo')}</span></div>` +
    `<div class="lp-photos">${list.map((p) => `<button type="button" data-act="k.sheet|photo~${esc(p.id)}" aria-label="Photo, ${esc(longDate(p.date))}, ${esc(p.angle)}">${p.thumb ? `<img alt="" src="${m.blobUrl(p.thumb)}">` : ic('user')}<b>${esc(shortDate(p.date))}</b><span>${esc(p.angle)}</span></button>`).join('')}</div>` +
    (list.length ? '' : '<p class="lp-note">No photos yet.</p>'),
  (A.backup ? `<p class="lp-note" role="status">${esc(A.backup.say)}</p>` : '') +
    `<ul class="lp-list"><li><span class="row-lead">${ic('lock')}</span><span class="lp-tx"><b>Locked with your key</b></span>${act('vlock', 'Lock now')}</li>${row('key-round', 'New recovery key', '', 'sheet|newkey')}${row('eye-off', 'Sharing', 'Off', 'sheet|vault')}</ul>` +
    `<ul class="lp-list">${row('sparkles', 'AI face notes', '', 'sheet|face')}${row('link', 'Share with a clinician', '', 'sheet|share')}</ul>` +
    `<label class="lp-sw"><span>Monthly photo reminder</span><input type="checkbox" class="toggle" role="switch" id="sk-photorem" data-chg="xphotorem"${A.settings && A.settings.photoRemind === false ? '' : ' checked'}></label>` +
    act('pdelall', 'Delete all photos', 'btn--secondary', 'trash-2', ' data-confirm="Delete all photos? This cannot be undone."'));
}
function insights(m, A) {
  const c = A.cards, list = c ? c.cards : [], shown = list.filter((x) => !x.needs && x.headline).slice(0, 3), learning = list.filter((x) => x.needs).slice(0, 3 - Math.min(3, shown.length) || 0);
  const G = A.pg || { miles: [], periods: [], reviews: {} };
  return cols(`<div class="lp-three">${shown.map((x) => card(esc(x.topic || x.question || ''), `<p class="lp-big">${esc(x.headline)}</p>`)).join('')}${learning.map((x) => card(esc(x.question || x.topic || ''), `<p class="lp-note">${esc(x.needs)}</p>`)).join('')}</div>` + trendCard(m, A) +
    (A.missing && A.missing.length ? card('What’s missing in my routine', A.missing.map((x) => `<p class="lp-big">${esc(x.say)}</p>`).join('')) : ''),
  card('Milestones', `<ul class="lp-list">${G.miles.slice(0, 8).map((x) => `<li>${tk('mstick|' + esc(x.id) + '~' + (x.done ? 0 : 1), x.done, x.text)}<span class="lp-tx"><b>${esc(x.text)}</b><span>${shortDate(x.date)}</span></span></li>`).join('')}<li>${act('sheet|milestones', 'Add a milestone', 'btn--plain', 'plus')}</li></ul>`) +
    card('Month reviews', `<ul class="lp-list">${G.periods.filter((p) => G.reviews[p.key]).slice(-3).reverse().map((p) => row('calendar-check', p.name, 'Score ' + G.reviews[p.key].score + ' of 10', 'sheet|month')).join('') || '<li><span class="lp-tx"><b>No review yet</b></span></li>'}</ul>`));
}
export function lapScreen(m, A) {
  if (A.tab === 'settings') return `<div class="lp" data-app="skin">${head('settings')}<div data-sv-tab="skin"></div></div>`;
  if (m.S.empty && A.tab === 'today') return `<div class="lp" data-app="skin">${head('today', ib('tab|settings', 'settings', 'Skin settings'))}${empty(m)}</div>`;
  const tab = TABS.some(([k]) => k === A.tab) ? A.tab : 'today', S = m.S;
  if (tab === 'shelf' && A.lprod && m.prodOf(A.lprod)) return `<div class="lp" data-app="skin">${detail(m, A)}</div>`;
  const right = {
    today: `<span class="lp-streak">${ic('flame', 'icon--s')}<b>${S.stats.streakShown}-day streak</b></span>${ib('tab|settings', 'settings', 'Skin settings')}${ib('sheet|routine', 'ellipsis', 'All steps and other days')}`,
    routine: `${ib('day|-1', 'chevron-left', 'Previous day')}<b>${esc(longDate(m.dateOf(S.off)))}</b>${ib('day|1', 'chevron-right', 'Next day')}<input class="input" type="date" aria-label="Go to date" data-chg="goto" value="${m.dateOf(S.off)}">`,
    shelf: `${seg('filter', [['all', 'All'], ['soon', 'Ending soon']], A.filter, 'Show')}${act('scanopen|shelf', 'Scan my shelf', 'btn--secondary', 'scan-barcode')}${act('sheet|wish', 'Wishlist', 'btn--secondary', 'star')}${act('sheet|check', 'Check ingredients', 'btn--secondary', 'list-checks')}${act('sendall', 'Send all to Grocery', 'btn--secondary', 'shopping-basket')}${act('draft', 'Add product', 'btn--primary', 'plus')}`,
    photos: A.vault === 'open' ? act('sheet|compare', 'Compare', 'btn--secondary', 'columns-2') + act('xguide', 'Take photo', 'btn--primary', 'camera') : '',
    insights: act('sheet|weekly', 'Weekly check-in', 'btn--secondary', 'calendar-check') + act('sheet|month', 'Month review', 'btn--secondary', 'pencil'),
  }[tab];
  const body = { today, routine, shelf, photos, insights }[tab](m, A);
  const page = `<div class="lp" data-app="skin">${head(tab, right)}${body}</div>`;
  // the player sits over the page as the drawing's dialog
  return A.player ? `<div class="lp" data-app="skin">${head(tab, '')}<div class="lp-player" role="group" aria-label="Routine player">${player(m, A)}</div></div>` : page;
}
// drag a step to reorder it (the Routine page); Alt and the arrow keys do the same from the keyboard
export function wireReorder(el, move) {
  let drag = null;
  el.addEventListener('dragstart', (e) => { const li = e.target.closest && e.target.closest('li[data-step]'); if (li) { drag = li; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', li.dataset.step); } });
  el.addEventListener('dragover', (e) => { const li = drag && e.target.closest && e.target.closest('li[data-step]'); if (li && li.parentElement === drag.parentElement) e.preventDefault(); });
  el.addEventListener('drop', (e) => { const li = drag && e.target.closest && e.target.closest('li[data-step]'); if (!li || li.parentElement !== drag.parentElement) return; e.preventDefault(); move(li.parentElement.dataset.routine, drag.dataset.step, [...li.parentElement.querySelectorAll('li[data-step]')].indexOf(li)); drag = null; });
  el.addEventListener('keydown', (e) => { if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return; const li = e.target.closest && e.target.closest('li[data-step][draggable]'); if (!li) return; e.preventDefault(); const all = [...li.parentElement.querySelectorAll('li[data-step]')], to = all.indexOf(li) + (e.key === 'ArrowUp' ? -1 : 1); if (to >= 0 && to < all.length) move(li.parentElement.dataset.routine, li.dataset.step, to); });
}
