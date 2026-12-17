// Extra sheets: quick workout, voice logging, CSV import and export, wearable connect screens, progress photos, and a trainer's comment.
import { ic, esc, btn } from './html.js';
import { STATE_TEXT } from './extras.js';
const sw = (act, on, label) => `<input type="checkbox" class="toggle" role="switch" ${on ? 'checked ' : ''}data-act="t.${act}" aria-label="${esc(label)}">`;
const when = (d) => { const [y, m, dd] = String(d).split('-').map(Number); return dd + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] + ' ' + y; };

export function quick(m) {
  const S = m.state, open = S.ex.filter((e) => !e.removed && !e.skip).reduce((n, e) => n + e.sets.filter((s) => !s.d).length, 0);
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">Tap how long you have. Training keeps the first exercises that fit, at most 3 sets each, and leaves the rest out for today only. Undo brings them back.</p>` +
    `<div class="wrow2" style="flex-wrap:wrap">${[10, 20, 30, 45].map((n) => btn('quick|' + n, n + ' min', 'btn--neutral')).join('')}</div>` +
    `<p class="wsub">${open ? open + ' sets still to do today.' : 'Nothing left to do today.'}</p>`;
  return { t: 'Quick workout', sub: 'Fit today into the time you have', b, f: '' };
}

export function voice(m, D) {
  if (!m.aiOn()) return { t: 'Voice logging', sub: 'Say a set, it is logged', b: `<p class="wsub" style="font-size:var(--type-subhead-size)">Voice logging is part of the AI features and AI is off. Turn on AI in Settings to use it. Typing a set always works from the workout.</p>`, f: '' };
  const hit = D.vc && D.vc.text ? D.vcHit : null;
  const b = `<p class="wsub" style="font-size:var(--type-subhead-size)">Say or type one set, like “bench press 60 for 8”.</p>` +
    `<div class="fld"><label for="vc-t">What you did</label><input class="input" id="vc-t" autocomplete="off" value="${esc((D.vc || {}).text || '')}" data-chg="vc|text"></div>` +
    `<div class="wrow2" style="flex-wrap:wrap">${D.mic ? btn('vc.mic', 'Speak', 'btn--neutral', 'mic') : ''}</div>` +
    (hit ? `<ul class="list grp"><li class="row"><span class="row-text"><span class="row-title">${esc(hit.say)}</span><span class="row-sub">Will be logged as the next set</span></span></li></ul>` : (D.vc && D.vc.text ? '<p class="wsub">Not understood yet. Say the exercise, the weight and the reps.</p>' : ''));
  return { t: 'Voice logging', sub: 'Say a set, it is logged', b, f: btn('vc.go', 'Log this set', 'btn--primary btn--block', 'check') };
}

export function csv(m, D) {
  const r = D.csvRes;
  const b = `<p class="lh">Export</p><ul class="list grp">${[['daily', 'Check-ins', 'Weight, sleep, steps, energy'], ['lift', 'Workouts', 'Every set of every lift'], ['cardio', 'Cardio', 'Machine, minutes, distance']].map((x) => `<li><button type="button" class="row" data-act="t.csv.x|${x[0]}">${ic('download', 'icon--s')}<span class="row-text"><span class="row-title">${x[1]}</span><span class="row-sub">${x[2]} · a spreadsheet file</span></span></button></li>`).join('')}</ul>` +
    `<p class="lh">Import</p><ul class="list grp"><li><label class="row" for="csv-f">${ic('upload', 'icon--s')}<span class="row-text"><span class="row-title">Choose a file</span><span class="row-sub">Your own export, Strong or Hevy. Sets are added; nothing is overwritten.</span></span></label><input type="file" id="csv-f" accept=".csv,text/csv" class="sr-only" data-chg="csv.file"></li></ul>` +
    (r ? `<p class="wsub" role="status" style="font-size:var(--type-subhead-size)">${esc(r)}</p>` : '');
  return { t: 'Import and export', sub: 'Your data, in a file you can open anywhere', b, f: '' };
}

export function connect(m, D) {
  const rows = (D.prov || []).map((p) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${esc(p.what)} · ${esc(p.via)} · ${STATE_TEXT[p.state]}</span></span>${sw('provider|' + p.id + '|' + (p.on ? 0 : 1), p.on, 'Import from ' + p.name)}</label></li>`).join('');
  const act = (D.prov || []).filter((p) => p.state === 'ready').map((p) => btn('connect.go|' + p.id, 'Connect ' + esc(p.name), 'btn--primary btn--block', 'link')).join('');
  return { t: 'Connect a watch or app', sub: 'Workouts and body data from your devices', b: `<ul class="list grp">${rows}</ul><p class="wsub" style="font-size:var(--type-subhead-size)">Imports stay private to you. They are never shown to a buddy, a group or a trainer. A connection is off until the service keys are added.</p>${act ? '<div>' + act + '</div>' : ''}`, f: '' };
}

export function photos(m, D) {
  const P = D.ph || { on: false, list: [] };
  const head = `<ul class="list grp"><li><label class="row"><span class="row-text"><span class="row-title">Progress photos</span><span class="row-sub">Locked on this device before they are saved. Never shared with anyone.</span></span>${sw('photosOn|' + (P.on ? 0 : 1), P.on, 'Progress photos')}</label></li></ul>`;
  if (!m.photos.available) return { t: 'Progress photos', sub: 'See the change side by side', b: head + '<p class="wsub">The photo vault is not available here yet.</p>', f: '' };
  if (!P.on) return { t: 'Progress photos', sub: 'See the change side by side', b: head + '<p class="wsub">Turn this on to take or add photos and compare them over time.</p>', f: '' };
  const fig = (p, lbl) => `<figure class="exfig"><img alt="${esc(lbl + ': ' + p.angle + ', ' + when(p.date))}" src="${esc((D.phUrls || {})[p.id] || '')}"><figcaption>${esc(lbl)} · ${esc(p.angle)} · ${when(p.date)}</figcaption></figure>`;
  const cmp = P.pair ? `<p class="lh"><span>Compare</span><span>${P.pair.days} days apart</span></p><div class="cmp">${fig(P.pair.before, 'Before')}${fig(P.pair.after, 'Now')}</div>` : '<p class="wsub">Add two photos to compare them.</p>';
  const err = D.phErr ? `<p class="wsub" role="status" style="font-size:var(--type-subhead-size)">${esc(D.phErr)}</p>` : '';
  return { t: 'Progress photos', sub: P.list.length + ' photos', b: head + cmp + err, f: `<label class="btn btn--primary btn--block" for="ph-f">${ic('camera')}Add a photo</label><input type="file" id="ph-f" accept="image/*" class="sr-only" data-chg="ph.file">` };
}

export function comment(m, D) {
  const c = D.cm, cl = D.clients || [];
  const b = `<div class="chips" role="radiogroup" aria-label="Client">${cl.map((x) => `<button type="button" class="chip" role="radio" aria-checked="${c.uid === x.uid}" data-act="t.cm.who|${esc(x.uid)}">${esc(x.name)}</button>`).join('')}</div>` +
    `<div class="fld"><label for="cm-t">Comment</label><textarea class="input" id="cm-t" rows="4" maxlength="300" data-chg="cm|text">${esc(c.text)}</textarea></div><p class="wsub">They see it on the day you pick. Only you and they can read it.</p>`;
  return { t: 'Comment for a client', sub: 'A short note on their training', b, f: btn('cm.send', 'Send to ' + esc((cl.find((x) => x.uid === c.uid) || { name: 'client' }).name), 'btn--primary btn--block', 'send') };
}
