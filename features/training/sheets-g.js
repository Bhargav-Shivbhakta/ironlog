// Extra sheets: quick workout, voice logging, CSV import and export, wearable connect screens, progress photos, and a trainer's comment.
import { ic, esc, btn, dfmt, why } from './html.js';
import { STATE_TEXT } from './extras.js';
const sw = (act, on, label) => `<input type="checkbox" class="toggle" role="switch" ${on ? 'checked ' : ''}data-act="t.${act}" aria-label="${esc(label)}">`;
const when = (d) => dfmt(d, true);

export function quick(m) {
  const S = m.state, open = S.ex.filter((e) => !e.removed && !e.skip).reduce((n, e) => n + e.sets.filter((s) => !s.d).length, 0);
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">How long do you have?</p>` + why('Keeps the first exercises that fit, 3 sets at most. Undo brings the rest back.') +
    `<div class="wrow2" style="flex-wrap:wrap">${[10, 20, 30, 45].map((n) => btn('quick|' + n, n + ' min', 'btn--neutral')).join('')}</div>` +
    `<p class="wsub">${open ? open + ' sets still to do today.' : 'Nothing left to do today.'}</p>`;
  return { t: 'Quick workout', sub: 'Fit today into the time you have', b, f: '' };
}

export function voice(m, D) {
  if (!m.aiOn()) return { t: 'Voice logging', sub: 'Say a set, it is logged', b: `<p class="wsub" style="font-size:var(--type-subhead-size)">Turn on AI in Settings to log by voice.</p>`, f: '' };
  const hit = D.vc && D.vc.text ? D.vcHit : null;
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">Like “bench press 60 for 8”.</p>` +
    `<div class="fld"><label for="vc-t">What you did</label><input class="input" id="vc-t" autocomplete="off" value="${esc((D.vc || {}).text || '')}" data-chg="vc|text"></div>` +
    `<div class="wrow2" style="flex-wrap:wrap">${D.mic ? btn('vc.mic', 'Speak', 'btn--neutral', 'mic') : ''}</div>` +
    (hit ? `<ul class="list grp"><li class="row"><span class="row-text"><span class="row-title">${esc(hit.say)}</span><span class="row-sub">Will be logged as the next set</span></span></li></ul>` : (D.vc && D.vc.text ? '<p class="wsub">Not understood yet. Say the exercise, the weight and the reps.</p>' : ''));
  return { t: 'Voice logging', sub: 'Say a set, it is logged', b, f: btn('vc.go', 'Log this set', 'btn--primary btn--block', 'check') };
}

export function csv(m, D) {
  const r = D.csvRes, row = (act, icn, label) => `<li><button type="button" class="row" data-act="t.${act}">${ic(icn, 'icon--s')}<span class="row-text"><span class="row-title">${label}</span></span></button></li>`;
  const file = (id, label, chg, accept) => `<li><label class="row" for="${id}">${ic('upload', 'icon--s')}<span class="row-text"><span class="row-title">${label}</span></span></label><input type="file" id="${id}" accept="${accept}" class="sr-only" data-chg="${chg}"></li>`;
  const b = `<p class="lh">Export a spreadsheet</p><ul class="list grp">${row('csv.x|daily', 'download', 'Check-ins')}${row('csv.x|lift', 'download', 'Workouts')}${row('csv.x|cardio', 'download', 'Cardio')}</ul>` +
    `<p class="lh">Add workouts from a file</p><ul class="list grp">${file('csv-f', 'This app, Strong or Hevy (.csv)', 'csv.file', '.csv,text/csv')}</ul>` +
    `<p class="lh">Full backup</p><ul class="list grp">${row('bk.x', 'download', 'Save a backup')}${file('bk-f', 'Restore a backup', 'bk.file', '.json,application/json')}</ul>` + why('A backup holds check-ins, workouts, cardio and your programme. Importing only adds sets.') +
    (r ? `<p class="wsub" role="status" style="font-size:var(--type-subhead-size)">${esc(r)}</p>` : '');
  return { t: 'Import and export', sub: 'Your data in a file', b, f: '' };
}

export function connect(m, D) {
  const rows = (D.prov || []).map((p) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${STATE_TEXT[p.state]}</span></span>${sw('provider|' + p.id + '|' + (p.on ? 0 : 1), p.on, 'Import from ' + p.name)}</label></li>`).join('');
  const act = (D.prov || []).filter((p) => p.state === 'ready').map((p) => btn('connect.go|' + p.id, 'Connect ' + esc(p.name), 'btn--primary btn--block', 'link')).join('');
  return { t: 'Connect a watch or app', sub: 'Imports stay private to you', b: `<ul class="list grp">${rows}</ul>${why('Imports are never shown to a buddy, group or trainer. A connection stays off until the service keys are added.')}${act ? '<div>' + act + '</div>' : ''}`, f: '' };
}

export function photos(m, D) {
  const P = D.ph || { on: false, list: [] };
  const head = `<ul class="list grp"><li><label class="row"><span class="row-text"><span class="row-title">Progress photos</span><span class="row-sub">Locked on this device. Never shared.</span></span>${sw('photosOn|' + (P.on ? 0 : 1), P.on, 'Progress photos')}</label></li></ul>`;
  if (!m.photos.available) return { t: 'Progress photos', sub: 'See the change side by side', b: head + '<p class="wsub">The photo vault is not available here yet.</p>', f: '' };
  if (!P.on) return { t: 'Progress photos', sub: 'See the change side by side', b: head + '<p class="wsub">Turn on to compare photos over time.</p>', f: '' };
  const fig = (p, lbl) => `<figure class="exfig"><img alt="${esc(lbl + ': ' + p.angle + ', ' + when(p.date))}" src="${esc((D.phUrls || {})[p.id] || '')}"><figcaption>${esc(lbl)} · ${esc(p.angle)} · ${when(p.date)}</figcaption></figure>`;
  const cmp = P.pair ? `<p class="lh"><span>Compare</span><span>${P.pair.days} days apart</span></p><div class="cmp">${fig(P.pair.before, 'Before')}${fig(P.pair.after, 'Now')}</div>` : '<p class="wsub">Add two photos to compare them.</p>';
  const err = D.phErr ? `<p class="wsub" role="status" style="font-size:var(--type-subhead-size)">${esc(D.phErr)}</p>` : '';
  return { t: 'Progress photos', sub: P.list.length + ' photos', b: head + cmp + err, f: `<label class="btn btn--primary btn--block" for="ph-f">${ic('camera')}Add a photo</label><input type="file" id="ph-f" accept="image/*" class="sr-only" data-chg="ph.file">` };
}

export function comment(m, D) {
  const c = D.cm, cl = D.clients || [];
  const b = `<div class="chips" role="radiogroup" aria-label="Client">${cl.map((x) => `<button type="button" class="chip" role="radio" aria-checked="${c.uid === x.uid}" data-act="t.cm.who|${esc(x.uid)}">${esc(x.name)}</button>`).join('')}</div>` +
    `<div class="fld"><label for="cm-t">Comment</label><textarea class="input" id="cm-t" rows="4" maxlength="300" data-chg="cm|text">${esc(c.text)}</textarea></div><p class="wsub">Only you and they can read it.</p>`;
  return { t: 'Comment for a client', sub: 'A short note on their training', b, f: btn('cm.send', 'Send to ' + esc((cl.find((x) => x.uid === c.uid) || { name: 'client' }).name), 'btn--primary btn--block', 'send') };
}
