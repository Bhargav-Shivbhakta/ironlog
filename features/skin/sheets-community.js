// The community sheets (engines/skin/community.js): browse and copy routines, share mine, product reviews, report. State is app.A.x.c (community-acts.js).
import { ic, esc, btn, plural, seg } from './html.js';
import { DISCLAIMER, REASONS, PART_NAMES } from '../../engines/skin/community.js';

const note = (text, icn = 'info', cls = '') => `<div class="notice${cls}" role="status">${ic(icn)}<div class="notice-text"><p>${esc(text)}</p></div></div>`;
const sw = (chg, label, on) => `<label class="toggle-row"><span>${label}</span><input type="checkbox" class="toggle" role="switch" id="sk-t-${chg}" data-chg="${chg}"${on ? ' checked' : ''}></label>`;
const health = () => `<p class="prose-2 sk-disc">${ic('info', 'icon--s')}<span>${esc(DISCLAIMER)}</span></p>`;
const on = (app) => !!(app.A.settings && app.A.settings.community);
const who = (x) => x.by || 'Anonymous';
const stars = (n) => `<span class="sk-stars" role="img" aria-label="${n} of 5 stars">${[1, 2, 3, 4, 5].map((i) => ic('star', 'icon--s' + (i <= Math.round(n) ? ' on' : ''))).join('')}</span>`;
const link = (act, title, sub) => `<li><button type="button" class="row" data-act="k.${act}"><span class="row-text"><span class="row-title">${esc(title)}</span><span class="row-sub">${esc(sub)}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
const count = (x) => x.am.length + x.pm.length + x.other.length;
const STATE = { pending: 'Waiting for review', live: 'Shared', rejected: 'Not accepted', hidden: 'Hidden after a report' };
const consent = (app) => sw('xcomm', 'Community', on(app)) + '<p class="prose-2">See routines and reviews from other people, and share your own if you choose. Nothing of yours is sent until you press Share or Post.</p>';
function report(C, kind, id) {
  if (C.reported.includes(id)) return '<p class="prose-2" role="status">Reported. A moderator will look.</p>';
  if (C.reporting !== id) return `<button type="button" class="btn btn--plain btn--s" data-act="k.crep|${esc(id)}">${ic('flag', 'icon--s')}<span>Report</span></button>`;
  return `<div class="chips" role="group" aria-label="Why are you reporting this?">${REASONS.map(([k, t]) => `<button type="button" class="chip" data-act="k.csend|${kind}~${esc(id)}~${k}">${t}</button>`).join('')}</div>`;
}

export function community(m, D, app) {
  const C = app.A.x.c;
  if (!on(app)) return { t: 'Community', sub: 'Off until you turn it on', b: consent(app) + health() };
  const browse = C.mode !== 'mine', list = browse ? C.routines : C.mine;
  const rows = list.map((x) => (browse ? link('copen|' + x.id, x.title, `${who(x)} · ${plural(count(x), 'step')}`)
    : `<li><div class="row d-static"><span class="row-text"><span class="row-title">${esc(x.title || x.product)}</span><span class="row-sub">${x.kind === 'reviews' ? 'Review' : 'Routine'} · ${STATE[x.state] || x.state}</span></span><button type="button" class="icon-btn" data-act="k.cremove|${x.kind}~${esc(x.id)}" aria-label="Remove ${esc(x.title || 'my review of ' + x.product)}">${ic('trash-2')}</button></div></li>`)).join('');
  return { t: 'Community', sub: 'Shared routines and reviews', f: btn('sheet|cshare', 'Share my routine', 'btn--primary btn--block', 'share'),
    b: seg('cmode', [['browse', 'Browse'], ['mine', 'Mine']], browse ? 'browse' : 'mine', 'Show') + (C.say ? note(C.say, 'triangle-alert', ' notice--warn') : '') +
      (rows ? `<ul class="list">${rows}</ul>` : `<p class="prose">${browse ? 'No shared routines yet.' : 'You have not shared anything.'}</p>`) + health() + consent(app) };
}
export function croutine(m, D, app) {
  const C = app.A.x.c, r = C.routines.find((x) => x.id === C.open);
  if (!r) return { t: 'Routine', b: '<p class="prose">This routine is no longer shared.</p>' };
  return { t: esc(r.title), sub: esc(who(r)), f: btn('ccopy|' + r.id, 'Add to my routines', 'btn--primary btn--block', 'copy-plus'),
    b: Object.keys(PART_NAMES).filter((p) => r[p].length).map((p) => `<div class="sgroup"><h4>${PART_NAMES[p]}</h4><ol class="sk-ol">${r[p].map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`).join('') +
      (C.say ? note(C.say, 'triangle-alert', ' notice--warn') : '') + report(C, 'routines', r.id) + health() };
}
export function cshare(m, D, app) {
  const C = app.A.x.c;
  if (!on(app)) return community(m, D, app);
  const parts = C.parts.map((r) => `<div class="sgroup"><h4>${esc(r.name)}</h4><ul class="list">${r.steps.map((s) => { const inc = !C.skip.has(s.id); return `<li><button type="button" class="row" data-act="k.cskip|${esc(s.id)}" aria-pressed="${inc}"><span class="row-lead">${ic(inc ? 'square-check-big' : 'square')}</span><span class="row-text"><span class="row-title">${esc(s.name)}</span></span></button></li>`; }).join('')}</ul></div>`).join('');
  return { t: 'Share my routine', sub: 'Step names only. No photos, notes or amounts.',
    f: parts ? btn('cshare', 'Share for review', 'btn--primary btn--block', 'share') : '',
    b: (parts ? `<div class="sgroup"><h4><label for="sk-ctitle">Name it</label></h4><input class="input" id="sk-ctitle" data-chg="ctitle" maxlength="40" autocomplete="off" value="${esc(C.title)}"></div>` + parts +
      (C.first ? sw('cnamed', 'Show my first name, ' + esc(C.first), C.named) : '<p class="prose-2">It is shared without a name.</p>') : '<p class="prose">Make a routine first.</p>') +
      (C.say ? note(C.say, 'triangle-alert', ' notice--warn') : '') + health() };
}
export function creviews(m, D, app) {
  const C = app.A.x.c, p = m.prodOf(C.product);
  if (!on(app)) return community(m, D, app);
  if (!p) return { t: 'Reviews', b: '<p class="prose">This product is no longer on your shelf.</p>' };
  const R = C.reviews, mine = R.mine;
  return { t: 'Reviews', sub: esc(p.name), f: btn('cpost', mine ? 'Change my review' : 'Post for review', 'btn--primary btn--block', 'send'),
    b: (R.items.length ? `<p class="sk-avg">${stars(R.stars)}<b>${R.stars}</b><span>${plural(R.items.length, 'review')}</span></p><ul class="list">${R.items.map((r) => `<li><div class="row d-static sk-rev"><span class="row-text"><span class="row-title">${stars(r.stars)} ${esc(who(r))}</span><span class="row-sub">${esc(r.text)}</span>${report(C, 'reviews', r.id)}</span></div></li>`).join('')}</ul>` : '<p class="prose">No reviews of this product yet.</p>') +
      `<div class="sgroup"><h4>My review${mine ? ` <small>· ${STATE[mine.state] || mine.state}</small>` : ''}</h4><div class="chips" role="group" aria-label="My stars">${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="chip" aria-pressed="${C.stars === i}" aria-label="${i} of 5 stars" data-act="k.cstar|${i}">${ic('star', 'icon--s')}<span>${i}</span></button>`).join('')}</div>` +
      `<label class="sr-only" for="sk-ctext">What you noticed</label><textarea class="input" id="sk-ctext" data-chg="ctext" rows="3" maxlength="280" placeholder="What you noticed">${esc(C.text)}</textarea>` +
      (C.first ? sw('cnamed', 'Show my first name, ' + esc(C.first), C.named) : '') + (mine ? btn('cremove|reviews~' + mine.id, 'Remove my review', 'btn--secondary', 'trash-2') : '') + '</div>' +
      (C.say ? note(C.say, 'triangle-alert', ' notice--warn') : '') + health() };
}
