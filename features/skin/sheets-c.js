// The newer sheets: shelf scan and barcode, share with a clinician (link or PDF), AI notes on one face photo, the camera with its face guide, wishlist, routine buddy,
// and the extra parts of the product and add-product sheets (product database, what my skin reacted to, similar products). State is app.A.x (extra.js).
import { ic, esc, btn, plural } from './html.js';
import { longDate } from './model-core.js';
import { REACTIONS } from '../../engines/skin/ingredients.js';
import { checkList, shelfHits, LISTS } from '../../engines/skin/check.js';
import { CREDIT, HOST } from '../../engines/skin/database.js';
// rating 2026-12-25: a product the database does not have can be added there by the person (opens Open Beauty Facts; nothing is sent from here)
const missLink = (code) => `<p class="d-line">${ic('external-link', 'icon--s')}<a href="${HOST}/${code ? 'product/' + encodeURIComponent(code) : ''}" target="_blank" rel="noopener noreferrer">Add it to Open Beauty Facts</a></p>`;
import { FACE_BOX } from './camera.js';

const note = (text, icn = 'info', cls = '') => `<div class="notice${cls}" role="status">${ic(icn)}<div class="notice-text"><p>${esc(text)}</p></div></div>`;
const sw = (chg, label, on) => `<label class="toggle-row"><span>${label}</span><input type="checkbox" class="toggle" role="switch" data-chg="${chg}"${on ? ' checked' : ''}></label>`;
const pickRow = (act, title, sub, on) => `<li><button type="button" class="row" data-act="k.${act}" aria-pressed="${!!on}"><span class="row-lead">${ic(on ? 'square-check-big' : 'square')}</span><span class="row-text"><span class="row-title">${esc(title)}</span><span class="row-sub">${esc(sub)}</span></span></button></li>`;
const input = (id, chg, value, label, extra = '') => `<input class="input grow" id="${id}" data-chg="${chg}" value="${esc(value || '')}" aria-label="${esc(label)}" autocomplete="off"${extra}>`;
export const dbConsent = (on) => sw('xdb', 'Product database (Open Beauty Facts)', on) + '<p class="prose-2">Sends only the barcode or the words you search.</p>';

export function scan(m, D, app) {
  const X = app.A.x, on = !(app.A.settings && app.A.settings.productDb === false), found = X.found, n = found.filter((f) => f.on).length;
  const body = !on ? dbConsent(false) : (X.live ? `<video id="sk-scanv" class="sk-video" playsinline muted aria-label="Camera"></video>` + btn('xstop', 'Stop camera', 'btn--neutral', 'x') : `<div class="d-two">${btn('xlive', 'Scan with camera', 'btn--primary', 'scan-barcode')}<label class="btn btn--secondary btn--s" for="sk-shelf">${ic('image')}<span>Photo of my shelf</span></label><input id="sk-shelf" class="sr-only" type="file" accept="image/*" data-chg="xshelf"></div>`) +
    `<div class="sgroup"><h4><label for="sk-code">Barcode number</label></h4><div class="wrow">${input('sk-code', 'xcode', X.code, 'Barcode number', ' inputmode="numeric"')}${btn('xfind', 'Find', 'btn--secondary', 'search')}</div></div>` +
    (X.say ? note(X.say) : '') + (X.miss && X.say ? missLink(X.miss) : '') + (found.length ? `<ul class="list" aria-label="Found">${found.map((f, i) => pickRow('xpick|' + i, f.item.name, [f.item.size, plural(f.item.ingredients.length, 'ingredient')].filter(Boolean).join(' · '), f.on)).join('')}</ul><p class="prose-2">${esc(CREDIT)}</p>` : '');
  return { t: X.one ? 'Scan the barcode' : 'Scan my shelf', sub: 'Check each one before it is added', b: body,
    f: n ? `<button type="button" class="btn btn--primary btn--block" data-act="k.xadd">${ic('plus', 'icon--s')}<span>${X.one ? 'Use this product' : 'Add ' + plural(n, 'product')}</span></button>` : '' };
}
export function share(m, D, app) {
  const X = app.A.x, photos = app.A.photos, link = X.link;
  return { t: 'Share with a clinician', sub: 'Routine, products, spot counts and the photos you pick',
    b: (photos.length ? `<div class="sgroup"><h4>Photos to include</h4><ul class="list">${photos.slice(0, 12).map((p) => pickRow('xphoto|' + p.id, longDate(p.date), p.angle, X.picked.includes(p.id))).join('')}</ul></div>` : '') +
      sw('xmed', 'Include medicated products', X.med) +
      (link ? `<div class="sgroup"><h4>Your link · ends in 7 days</h4><p class="d-key" id="sk-link">${esc(link.url)}</p><div class="d-two">${btn('xcopy', 'Copy link', 'btn--secondary', 'copy-plus')}${btn('xrevoke', 'Stop sharing', 'btn--neutral', 'trash-2')}</div>${btn('xopens', link.opens == null ? 'Check if opened' : link.opens ? 'Opened ' + plural(link.opens, 'time') : 'Not opened yet', 'btn--plain', 'eye')}</div>` : '') +
      (X.say ? note(X.say, 'triangle-alert', ' notice--warn') : ''),
    f: `<div class="btnrow">${btn('xlink', 'Make link', 'btn--primary', 'link')}${btn('xpdf', 'Save as PDF', 'btn--neutral', 'printer')}</div>` };
}
export function face(m, D, app) {
  const X = app.A.x, photos = app.A.photos, F = X.face;
  if (!photos.length) return { t: 'AI face notes', b: '<p class="prose">Take a photo first.</p>' };
  return { t: 'AI face notes', sub: 'Describes what is visible. Not a diagnosis.',
    b: `<div class="sgroup"><h4><label for="sk-fp">Photo</label></h4><select class="input" id="sk-fp" data-chg="xface">${photos.map((p) => `<option value="${esc(p.id)}"${p.id === F.id ? ' selected' : ''}>${esc(longDate(p.date))} · ${esc(p.angle)}</option>`).join('')}</select></div>` +
      (F.url ? `<figure class="sk-crop"><img src="${F.url}" alt="The part that would be sent"><figcaption>Only this part is sent</figcaption></figure>` : '') +
      (F.notes ? `<div class="card d-card"><p class="d-q"><span class="d-qi">${ic('sparkles', 'icon--s')}</span>${esc(F.notes.label)}</p><ul class="d-built">${F.notes.notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p class="basis">${ic('info', 'icon--s')}<span>${esc(F.notes.note)} General guidance, not medical advice.</span></p></div>` : '') +
      (F.say ? note(F.say, 'triangle-alert', ' notice--warn') : '') + (!F.notes ? '<p class="prose-2">The cropped picture above goes to the AI service for this one answer. The photo stays locked on your phone, and nothing is stored there.</p>' : ''),
    f: F.notes ? '' : `<button type="button" class="btn btn--primary btn--block" data-act="k.xfsend">${ic('sparkles', 'icon--s')}<span>Send this crop</span></button>` };
}
export function guide(m, D, app) {
  const X = app.A.x, b = FACE_BOX;
  return { t: 'Take photo', sub: 'Same light, face inside the oval',
    b: (X.nocam ? note('The camera could not open. Choose a picture instead.', 'triangle-alert', ' notice--warn') : `<div class="sk-guide"><video id="sk-guidev" class="sk-video" playsinline muted aria-label="Front camera"></video><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="${(b.x + b.w / 2) * 100}" cy="${(b.y + b.h / 2) * 100}" rx="${b.w * 50}" ry="${b.h * 50}"/></svg></div>`) +
      `<label class="btn btn--secondary btn--block" for="sk-file2">${ic('image')}<span>Choose a picture</span></label><input id="sk-file2" class="sr-only" type="file" accept="image/*" capture="user" data-chg="xfile">`,
    f: X.nocam ? '' : `<button type="button" class="btn btn--primary btn--block" data-act="k.xshot">${ic('camera', 'icon--s')}<span>Capture</span></button>` };
}
// ---------- ingredient check (rating gap 1): your avoid list and the lists people often look for, on the device, with no database needed ----------
const avoidOf = (app) => (app.A.settings && app.A.settings.avoid) || [];
// the findings for one ingredient list, in plain words; nothing found says what it is based on
export function findings(ingredients, avoid) {
  const c = checkList(ingredients, avoid); if (c.empty) return '';
  const line = (label, found) => `<li class="sk-find"><b>${esc(label)}</b><span>${esc(found.slice(0, 5).join(', '))}${found.length > 5 ? ' and ' + (found.length - 5) + ' more' : ''}</span></li>`;
  const rows = [...c.avoid.map((x) => line('On your avoid list: ' + x.word, x.found)), ...c.flags.map((f) => line(f.label, f.found)), ...c.notable.map((f) => line(f.label, f.found))];
  return rows.length ? `<ul class="sk-finds">${rows.join('')}</ul><p class="basis">${ic('info', 'icon--s')}<span>${esc(LISTS.source)}</span></p>` : `<p class="d-line">${ic('check', 'icon--s')}<span>Nothing from these lists found. Based on the label we have. Check the pack.</span></p>`;
}
export function check(m, D, app) {
  const X = app.A.x, av = avoidOf(app), hits = shelfHits(m.S.shelf, av);
  return { t: 'Check ingredients', sub: 'On this device, nothing is sent',
    b: `<div class="sgroup"><h4><label for="sk-paste">Paste an ingredient list</label></h4><textarea class="input sk-paste" id="sk-paste" data-chg="xpaste" rows="4" placeholder="Aqua, Glycerin, …">${esc(X.paste || '')}</textarea>${btn('xcheck', 'Check', 'btn--primary btn--block', 'search')}${X.checked ? `<div class="sk-res" role="status">${findings(X.checked, av) || '<p class="prose-2">No ingredients found in that text.</p>'}</div>` : ''}</div>` +
      `<div class="sgroup"><h4><label for="sk-avoid">My avoid list</label></h4><div class="wrow">${input('sk-avoid', 'xavname', X.avname, 'An ingredient to avoid')}${btn('xavadd', 'Add', 'btn--secondary', 'plus')}</div>` +
      (av.length ? `<ul class="list">${av.map((w, i) => `<li><div class="row d-static"><span class="row-text"><span class="row-title">${esc(w)}</span></span><button type="button" class="icon-btn" data-act="k.xavdel|${i}" aria-label="Remove ${esc(w)}">${ic('trash-2')}</button></div></li>`).join('')}</ul>` : '<p class="prose-2">Nothing on it yet.</p>') + '</div>' +
      (hits.length ? `<div class="sgroup"><h4>On your shelf</h4><ul class="list">${hits.map((h) => `<li><button type="button" class="row" data-act="k.sheet|product~${esc(h.id)}"><span class="row-lead">${ic('triangle-alert')}</span><span class="row-text"><span class="row-title">${esc(h.name)}</span><span class="row-sub">Has ${esc(h.words.join(', '))}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('')}</ul></div>` : '') };
}
export function wish(m, D, app) {
  const list = app.A.x.wish;
  return { t: 'Wishlist', sub: 'Things to try later',
    b: `<div class="wrow">${input('sk-wish', 'xwname', app.A.x.wname, 'Product name')}${btn('xwadd', 'Add', 'btn--secondary', 'plus')}</div>` +
      (list.length ? `<ul class="list">${list.map((w, i) => `<li><div class="row d-static"><span class="row-text"><span class="row-title">${esc(w)}</span></span><button type="button" class="icon-btn" data-act="k.xwdel|${i}" aria-label="Remove ${esc(w)}">${ic('trash-2')}</button></div></li>`).join('')}</ul>` : '<p class="prose-2">Nothing here yet.</p>') };
}
export function buddy(m, D, app) {
  const s = app.A.x.buddy || { on: false, who: null };
  return { t: 'Routine buddy', sub: 'Streak and done today, nothing else',
    b: !s.who ? '<p class="prose">Add someone to your household to have a buddy.</p>' : sw('xbuddy', 'Share with ' + esc(s.who), s.on) +
      (s.on && !s.mutual ? note('Waiting for ' + s.who + ' to switch it on too.', 'hourglass') : '') +
      (s.mutual ? `<div class="kv" style="--n:2"><div><small>${esc(s.who)} · streak</small><b class="kv-t">${plural(s.streak, 'day')}</b></div><div><small>Today</small><b class="kv-t">${s.done ? 'Done' : 'Not yet'}</b></div></div>` + (s.nudged ? note(s.who + ' nudged you today.', 'bell') : '') + btn('xnudge', s.sent ? 'Nudge sent' : 'Nudge ' + esc(s.who), 'btn--secondary btn--block', 'bell', s.sent || s.done ? ' disabled' : '') : '') };
}
// ---------- parts of older sheets ----------
export function productMore(m, D, app) {
  const p = m.prodOf(D.product); if (!p) return '';
  const X = app.A.x, mine = (p.reaction && p.reaction.what) || [], found = findings(p.ingredients, avoidOf(app)), d = X.dupes && X.dupes.id === p.id ? X.dupes : null;
  return (m.E.community ? `<div class="sgroup">${btn('sheet|creviews~' + p.id, 'Reviews from others', 'btn--secondary btn--block', 'star')}</div>` : '') + `<div class="sgroup"><h4>My skin reacted</h4><div class="chips" role="group" aria-label="My skin reacted">${REACTIONS.map((r) => `<button type="button" class="chip" aria-pressed="${mine.includes(r)}" data-act="k.xreact|${esc(p.id)}~${r}">${r}</button>`).join('')}</div></div>` +
    (found ? `<div class="sgroup"><h4>In the ingredient list</h4>${found}${btn('sheet|check', 'My avoid list', 'btn--plain btn--s', 'list-checks')}</div>` : '') +
    ((p.ingredients || []).length >= 3 ? `<div class="sgroup"><h4>Similar ingredient lists</h4>${d ? (d.list.length ? `<ul class="list">${d.list.map((c) => `<li><div class="row d-static"><span class="row-text"><span class="row-title">${esc(c.name)}</span><span class="row-sub">${c.mine ? 'On your shelf' : 'In the database'}${c.same.length ? ' · both have ' + esc(c.same.join(', ')) : ''}</span></span><span class="row-trail">${c.match}%</span></div></li>`).join('')}</ul>` : '<p class="prose-2">None found.</p>') : btn('xdupes|' + esc(p.id), 'Find similar products', 'btn--secondary btn--block', 'search')}</div>` : '');
}
export function addMore(m, D, app) {
  const X = app.A.x, on = !(app.A.settings && app.A.settings.productDb === false), d = app.A.draft;
  return `<div class="sgroup"><h4><label for="sk-q">Product database</label></h4>` + (!on ? dbConsent(false) : `<div class="wrow">${input('sk-q', 'xq', X.q, 'Search the product database')}${btn('xsearch', 'Search', 'btn--secondary', 'search')}</div>` +
    (X.qsay ? note(X.qsay) + (X.qmiss ? missLink('') : '') : '') + (X.results.length ? `<ul class="list">${X.results.map((r, i) => `<li><button type="button" class="row" data-act="k.xuse|${i}"><span class="row-text"><span class="row-title">${esc(r.name)}</span><span class="row-sub">${esc([r.size, plural(r.ingredients.length, 'ingredient')].filter(Boolean).join(' · '))}</span></span></button></li>`).join('')}</ul><p class="prose-2">${esc(CREDIT)}</p>` : '')) +
    (d && d.ingredients && d.ingredients.length ? `<p class="d-line">${ic('check', 'icon--s')}<span>${plural(d.ingredients.length, 'ingredient')} filled in</span></p>` : '') + '</div>';
}
