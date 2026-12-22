// The app's sheets (design/skin-10.html): add a product with its clash note, a product, compare two photos, the vault and who can see photos, the recovery key,
// one photo, settings (outside services, which are off until a key exists). Each returns {t, sub, b, f}.
import { ic, esc, btn, seg, plural } from './html.js';
import { prodLine } from './widget-views.js';
import { addMore, productMore, dbConsent } from './sheets-c.js';
import { NOTICE } from '../../engines/skin/notice.js';
import { addMonths, endDate } from '../../engines/skin/expiry.js';
import { SHARING } from '../../engines/skin/photos.js';
import { FEATURES } from '../../engines/skin/services.js';
import { CONSENT_TEXT } from '../../engines/skin/cycle.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = (k) => { if (!k) return '—'; const [y, m, d] = k.split('-').map(Number); return MON[m - 1] + ' ' + d + ', ' + y; };
export function add(m, D, app) {
  const d = app.A.draft, c = app.A.clash, end = endDate({ opened: d.opened, paoMonths: d.pao });
  const slots = m.secs().map((s) => [s.slot, s.name]);
  const clash = c && c.warnings.length ? c.warnings.slice(0, 3).map((w) => w.level === 'reacted' ? `<div class="notice d-warn" role="status">${ic('triangle-alert')}<div class="notice-text"><p class="notice-title">${esc(w.say)}</p><p>${esc(w.why)}</p></div></div>` : w.level === 'fine' ? `<p class="d-line">${ic('check', 'icon--s')}<span>${esc(w.say)}</span></p>` :
    `<div class="notice d-warn" role="status">${ic('triangle-alert')}<div class="notice-text"><p class="notice-title">${esc(w.level === 'rx' ? w.say : (w.name ? (w.level === 'separate' ? 'Not the same night as ' + w.name : 'Go slowly with ' + w.name) : w.say))}</p>${w.level === 'rx' ? '' : `<p>${esc(w.why)}</p>`}<p class="basis">${ic('info', 'icon--s')}<span>Draft. ${esc(NOTICE.general)}</span></p>` +
    (c.freeDay && w.level === 'separate' ? `<p>Try ${esc(c.freeDay.weekday)}. It is free.</p><div class="d-act"><button type="button" class="btn btn--secondary btn--s" data-act="k.dfreq">${ic('calendar-days', 'icon--s')}<span>Use ${esc(c.freeDay.weekday)}</span></button></div>` : '') + '</div></div>').join('') : '';
  return { t: 'Add a product', sub: 'Name, size and when it ends',
    b: `<div class="sgroup"><h4><label for="sk-pn">Name</label></h4><div class="wrow sk-namerow"><input class="input grow" id="sk-pn" data-chg="dset|name" value="${esc(d.name)}" autocomplete="off" placeholder="For example: Barrier moisturiser"><button type="button" class="btn btn--secondary btn--s" data-act="k.scanopen|one">${ic('scan-barcode', 'icon--s')}<span>Scan the barcode</span></button></div></div>` +
    addMore(m, D, app) + clash + `<div class="sgroup"><h4>Used in</h4>${seg('dset|mySlot', slots, d.mySlot, 'Used in', 'seg--fill')}</div>` +
    `<div class="sgroup"><h4><label for="sk-ps">Size</label></h4><input class="input" id="sk-ps" data-chg="dset|size" value="${esc(d.size)}" placeholder="50 ml"></div>` +
    `<div class="sgroup"><h4>Expiry</h4><div class="kv" style="--n:3"><div><small>Opened</small><b class="kv-t">${esc(nice(d.opened))}</b></div><div><small>Good for</small><b class="kv-t">${d.pao} months</b></div><div><small>Ends</small><b class="kv-t">${esc(nice(end))}</b></div></div><div class="wrow"><span class="grow prose-2">Months after opening (on the jar)</span><div class="stepper" role="group" aria-label="Months after opening"><button type="button" data-act="k.dset|pao|${Math.max(1, d.pao - 1)}" aria-label="One month fewer">${ic('minus', 'icon--s')}</button><output>${d.pao}</output><button type="button" data-act="k.dset|pao|${d.pao + 1}" aria-label="One month more">${ic('plus', 'icon--s')}</button></div></div><label class="toggle-row"><span>Remind me 30 days before</span><input type="checkbox" class="toggle" role="switch" data-chg="dset|remind"${d.remind ? ' checked' : ''}></label></div>` +
    `<p class="prose-2">${esc(NOTICE.patch)}</p><p class="prose-2">${esc(NOTICE.notDoctor)}</p>`,
    f: `<button type="button" class="btn btn--primary btn--block" data-act="k.dsave">${ic('plus', 'icon--s')}<span>Add product</span></button>` };
}
export function product(m, D, app) {
  const p = m.prodOf(D.product); if (!p) return { t: 'Product', b: '<p class="prose">This product is gone.</p>' };
  return { t: esc(p.name), sub: esc(p.expiry.label || ''), b: `<div class="sbox" style="padding:12px 14px">${prodLine(m, p)}</div><div class="kv" style="--n:3"><div><small>Opened</small><b class="kv-t">${esc(nice(p.opened))}</b></div><div><small>Ends</small><b class="kv-t">${esc(nice(p.expiry.end))}</b></div><div><small>Refills</small><b class="kv-t">${p.refills || 0}</b></div></div>` + (p.costPerUse != null ? `<p class="prose-2">About ${p.costPerUse} per use.</p>` : '') + stockForm(p) + productMore(m, D, app),
    f: `<div class="btnrow">${btn('refill|' + p.id, 'Refilled', 'btn--neutral', 'refresh-cw')}${btn('remove|' + p.id, 'Remove', 'btn--neutral', 'trash-2', ' data-confirm="1"')}</div>` };
}
// the live app's "Edit size" and "amount left": counted in uses, one Save, one Undo
const num = (n) => Math.round(Number(n || 0) * 10) / 10;
const field = (id, label, v, type) => `<div class="sgroup"><h4><label for="${id}">${label}</label></h4><input class="input" id="${id}" ${type === 'text' ? 'type="text"' : 'type="number" min="0" step="0.5" inputmode="decimal"'} value="${esc(v)}"></div>`;
const stockForm = (p) => `<div class="sgroup"><h4>Size and amount left</h4>` + field('sk-left', 'Uses left', num(p.remaining)) + field('sk-cap', 'Uses in a full one', num(p.capacity)) + field('sk-size', 'Size on the label', p.size || '', 'text') + `<button type="button" class="btn btn--secondary btn--block" data-act="k.psave|${esc(p.id)}">${ic('check', 'icon--s')}<span>Save amounts</span></button></div>`;
export function compare(m, D, app) {
  const A = app.A, C = A.cmp, list = A.photos; if (list.length < 2) return { t: 'Compare', b: '<p class="prose">Take two photos to compare them.</p>' };
  const [def] = [{ a: list[list.length - 1], b: list[0] }]; const a = list.find((p) => p.id === C.a) || def.a, b = list.find((p) => p.id === C.b) || def.b, opt = (cur) => list.map((p) => `<option value="${esc(p.id)}"${p.id === cur.id ? ' selected' : ''}>${esc(nice(p.date))} · ${esc(p.angle)}</option>`).join('');
  const img = (p, cls) => `<div class="ph ${cls}">${p.thumb ? `<img alt="${esc(p.angle)}, ${esc(nice(p.date))}" src="${m.blobUrl(p.thumb)}" style="width:100%;height:100%;object-fit:cover">` : ic('user', 'ph-i')}<span class="ph-d">${esc(nice(p.date))}</span></div>`;
  const ai = C.asking ? `<div class="notice" role="alertdialog" aria-label="${esc(C.consent.title)}">${ic('sparkles')}<div class="notice-text"><p class="notice-title">${esc(C.consent.title)}</p>${C.consent.lines.map((l) => `<p>${esc(l)}</p>`).join('')}<div class="d-act"><button type="button" class="btn btn--primary btn--s" data-act="k.cyes"><span>${esc(C.consent.yes)}</span></button><button type="button" class="btn btn--plain" data-act="k.cno"><span>Not now</span></button></div></div></div>`
    : C.notes && C.notes.ok ? `<div class="card d-card"><p class="d-q"><span class="d-qi">${ic('sparkles', 'icon--s')}</span>${esc(C.notes.label)}</p><ul class="d-built">${C.notes.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul><p class="basis">${ic('info', 'icon--s')}<span>${esc(C.notes.note)} General guidance, not medical advice.</span></p></div>`
    : C.notes ? `<div class="notice notice--warn" role="status">${ic('triangle-alert')}<div class="notice-text"><p>${esc(C.notes.err)}</p></div></div>` : '';
  return { t: 'Compare', sub: 'Two photos, side by side or sliding',
    b: seg('cmode', [['side', 'Side by side'], ['slide', 'Slide']], C.mode, 'View', 'd-seg') + `<div class="sgroup"><h4><label for="sk-ca">Before</label></h4><select class="input" id="sk-ca" data-chg="cpick|a">${opt(a)}</select></div><div class="sgroup"><h4><label for="sk-cb">After</label></h4><select class="input" id="sk-cb" data-chg="cpick|b">${opt(b)}</select></div>` +
    `<div class="cmp2" data-mode="${C.mode}" style="--p:${C.p}%"><div class="cmp-view"><div class="cmp-a">${img(a, 'ph--0')}</div><div class="cmp-b">${img(b, 'ph--1')}</div><span class="cmp-h"></span></div><input type="range" class="d-range" min="0" max="100" value="${C.p}" aria-label="Slide between before and after" data-chg="cslide"></div>` + ai +
    `<ul class="list"><li><button type="button" class="row" data-act="k.cask"${FEATURES ? '' : ''}><span class="row-lead">${ic('sparkles')}</span><span class="row-text"><span class="row-title">Describe what changed</span><span class="row-sub">Sends these 2 photos to AI. Asks first.</span></span>${ic('chevron-right', 'icon--s chev')}</button></li></ul>` };
}
export function vault(m, D, app) {
  const st = app.A.vault, S = m.S;
  return { t: 'Who can see photos', sub: 'Only you',
    b: `<ul class="list d-privrows"><li><div class="row d-static"><span class="row-lead">${ic('lock')}</span><span class="row-text"><span class="row-title">${st === 'open' ? 'Private, open on this device' : 'Locked with your key'}</span></span><span class="row-trail">${st === 'open' ? 'On' : 'Locked'}</span></div></li><li><div class="row d-static"><span class="row-lead">${ic('eye-off')}</span><span class="row-text"><span class="row-title">Sharing</span></span><span class="row-trail">${SHARING.photos === 'never' ? 'Off' : 'On'}</span></div></li></ul>` +
    `<p class="prose-2">Not your partner, not a friend. We cannot open them. Only the AI compare, if you turn it on, sees two photos you pick.</p><label class="toggle-row"><span>Keep on this phone only</span><input type="checkbox" class="toggle" role="switch" data-chg="device"${app.A.settings && app.A.settings.deviceOnlyPhotos ? ' checked' : ''}></label>` +
    `<div class="d-two"><button type="button" class="btn btn--secondary" data-act="k.vlock">${ic('lock', 'icon--s')}<span>Lock now</span></button><button type="button" class="btn btn--secondary" data-act="k.sheet|newkey">${ic('key-round', 'icon--s')}<span>New recovery key</span></button></div>`,
    f: `<button type="button" class="btn btn--danger btn--block" data-act="k.pdelall" data-confirm="Delete all photos? This cannot be undone.">${ic('trash-2', 'icon--s')}<span>Delete all photos</span></button>` };
}
export function key(m, D, app) {
  const k = app.A.key || { text: '' };
  return { t: 'Save your recovery key', sub: 'Lose it and a new phone cannot open your photos.', b: `<p class="d-key" id="sk-keytext">${esc(k.text)}</p><div class="d-two"><button type="button" class="btn btn--secondary" data-act="k.kcopy">${ic('copy-plus', 'icon--s')}<span>Copy</span></button><button type="button" class="btn btn--secondary" data-act="k.kprint">${ic('printer', 'icon--s')}<span>Print</span></button></div><p class="prose-2">Photos are locked on your phone before they leave it. We cannot read them, so we cannot get them back for you.</p>`,
    f: `<button type="button" class="btn btn--primary btn--block" data-act="k.ksaved">${ic('check', 'icon--s')}<span>I saved it</span></button>` };
}
// "New recovery key": a fresh sign-in (the vault is open on this phone), then the new key on the same screen as the first key. A device that was unlocked before this
// version has no spare and asks for the current key instead. Until "I saved it" the old key is the one that works.
export function newkey(m, D, app) {
  if (app.A.key && app.A.key.rotate) { const c = key(m, D, app); return { ...c, sub: 'Your old key works until you press I saved it.' }; }
  const here = app.A.rekey, label = here ? 'Your sign-in password' : 'Your current recovery key';
  return { t: 'New recovery key', sub: 'The old key stops working once you have saved the new one.',
    b: `<div class="sgroup"><h4><label for="sk-oldkey">${label}</label></h4><input class="input" id="sk-oldkey" data-chg="nkold"${here ? ' type="password" autocomplete="current-password"' : ' autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"'} value="${esc(app.A.nkText || '')}"></div><p class="prose-2">${here ? 'You do not need the old key. Your photos stay as they are.' : 'Your photos stay as they are. Lost it? A new key cannot be made now, and pressing Lock now would close your photos for good.'}</p>`,
    f: `<button type="button" class="btn btn--primary btn--block" data-act="k.nkmake">${ic('key-round', 'icon--s')}<span>Make a new key</span></button>` };
}
export function photo(m, D, app) {
  const p = app.A.photos.find((x) => x.id === D.photo); if (!p) return { t: 'Photo', b: '<p class="prose">This photo is gone.</p>' };
  return { t: esc(nice(p.date)), sub: esc(p.angle), b: `<div class="ph ph--0" style="max-width:320px;justify-self:center">${p.thumb ? `<img alt="${esc(p.angle)}" src="${m.blobUrl(p.thumb)}" style="width:100%;height:100%;object-fit:cover">` : ic('user', 'ph-i')}</div><p class="prose-2">${p.where === 'device' ? 'Only on this phone.' : p.backedUp ? 'Backed up, locked.' : 'Waiting to back up.'}</p>`, f: `<button type="button" class="btn btn--neutral btn--block" data-act="k.prm|${esc(p.id)}">${ic('trash-2', 'icon--s')}<span>Delete photo</span></button>` };
}
export function settings(m, D, app) {
  const svc = D.svc || [];
  return { t: 'Skin settings', sub: 'Outside services are off until a key is set up',
    b: `<div class="sgroup"><h4>Outside services</h4><ul class="list">${(svc.length ? svc : FEATURES.map((f) => ({ ...f, on: false, available: false }))).map((f) => `<li><label class="row d-togrow"><span class="row-text"><span class="row-title">${esc(f.title)}</span><span class="row-sub">${esc(f.available ? f.line : 'Needs a key on the server first. ' + f.line)}</span></span><input type="checkbox" class="toggle" role="switch" data-chg="svc|${esc(f.key)}"${f.on ? ' checked' : ''}${f.available ? '' : ' disabled'} aria-label="${esc(f.title)}"></label></li>`).join('')}</ul></div>` +
    `<div class="sgroup"><h4>Privacy</h4><label class="toggle-row"><span>Cycle link<small class="wsub" style="display:block">${esc(CONSENT_TEXT)}</small></span><input type="checkbox" class="toggle" role="switch" data-chg="cycle"${app.A.settings && app.A.settings.cycle ? ' checked' : ''}></label><h4>Partner sees</h4>${seg('plevel', [['none', 'Nothing'], ['streak', 'Streak'], ['routine', 'Routine']], (app.A.settings && app.A.settings.partnerLevel) || 'none', 'What your partner sees', 'seg--fill')}<p class="prose-2">Photos, check-ins and notes are never shared.</p></div>` +
    `<div class="sgroup"><h4>Programme</h4><button type="button" class="btn btn--secondary btn--block" data-act="k.sheet|milestones">${ic('calendar-days', 'icon--s')}<span>Start date and milestones</span></button></div>` +
    `<div class="sgroup"><h4>Product search</h4>${dbConsent(!!(app.A.settings && app.A.settings.productDb))}</div>` +
    `<div class="sgroup"><h4>More</h4><div class="d-two">${btn('sheet|buddy', 'Routine buddy', 'btn--secondary', 'users')}${m.E.community ? btn('sheet|community', 'Community', 'btn--secondary', 'share') : ''}${btn('sheet|share', 'Share with a clinician', 'btn--secondary', 'link')}${btn('sheet|wish', 'Wishlist', 'btn--secondary', 'star')}${btn('scanopen|shelf', 'Scan my shelf', 'btn--secondary', 'scan-barcode')}</div></div>` +
    `<div class="sgroup"><h4>Your data</h4><div class="d-two"><button type="button" class="btn btn--secondary" data-act="k.export">${ic('download', 'icon--s')}<span>Export backup</span></button><label class="btn btn--secondary" for="sk-imp-f">${ic('upload', 'icon--s')}<span>Import backup</span></label><input id="sk-imp-f" class="sr-only" type="file" accept="application/json" data-chg="import"></div></div><p class="prose-2">${esc(NOTICE.notDoctor)} ${esc(NOTICE.general)}</p>` };
}
