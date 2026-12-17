// The sheets for what the user asked beyond the mockup's core ones: room setup (starter library), fair share and rotation, reminders, automations,
// insight cards, pause chores, merge the old lists. Same kit pieces and class names as sheets.js; few words (U-10).
import { ic, esc, btn, tk, chip, seg, av } from './html.js';
import { freqLabel, fmtShort } from '../../engines/chores/rules.js';
import { MODE_LABEL } from '../../engines/chores/automations.js';
import { longDate } from './model.js';

// the kit has no sprite for every room icon of the library, so each room and toggle names one it does have
export const ROOM_ICON = { kitchen: 'cooking-pot', bathroom: 'droplet', bedroom: 'bed', living: 'house', hall: 'footprints', laundry: 'layers', office: 'notebook-pen', kids: 'heart', balcony: 'flower', home: 'house' };
export const FLAG_ICON = { pet: 'paw', kids: 'heart', balcony: 'flower', plants: 'plant' };
const h = (icn, t, small) => `<h4>${ic(icn)}${t}${small != null ? `<small>${small}</small>` : ''}</h4>`;
const hrs = (min) => (min >= 90 ? Math.round(min / 6) / 10 + ' h' : min + ' min');

export function setup(m, D) {
  const s = D.setup, pv = s.pv, per = (r) => (pv.groups.find((g) => g.room === r.id) || { chores: [] }).chores.length;
  const rooms = `<ul class="shl" role="list">${D.lib.rooms.filter((r) => !r.flag || s.flags.has(r.flag) || r.always).map((r) => `<li class="${r.always || s.rooms.has(r.id) ? '' : ''}">${r.always ? `<span class="mk" aria-hidden="true">${ic('check')}</span>` : tk('rm|' + r.id, s.rooms.has(r.id), (s.rooms.has(r.id) ? 'Untick ' : 'Tick ') + r.label)}<span class="t"><span>${esc(r.label)}</span><small>${per(r) ? per(r) + (per(r) === 1 ? ' chore' : ' chores') : 'Nothing new'}</small></span>${ic(ROOM_ICON[r.id] || 'house', 'icon--s')}</li>`).join('')}</ul>`;
  const flags = `<div class="chips" role="group" aria-label="At home">${D.lib.flags.map((f) => chip('fl|' + f.id, ic(FLAG_ICON[f.id] || 'house', 'icon--s') + esc(f.label), s.flags.has(f.id))).join('')}</div>`;
  const list = pv.groups.filter((g) => g.chores.length).map((g) => `<p class="tsec">${esc(g.label)} <small>${g.chores.length}</small></p><ul class="shl" role="list">${g.chores.map((c) => `<li>${av(m.real(c.assignedTo[0]), m.idx(c.assignedTo[0]), c.assignedTo[0] === m.me())}<span class="t"><span>${esc(c.name)}</span><small>${esc(freqLabel(c))} · ${c.estimatedMinutes} min · ${esc(m.name(c.assignedTo[0]))}</small></span></li>`).join('')}</ul>`).join('');
  const split = m.people().map((p) => (p === m.me() ? 'You' : esc(m.name(p))) + ' <b>' + hrs(pv.perPerson[p] || 0) + '</b>').join(' · ');
  const b = `<div class="shs">${h('house', 'Rooms')}${rooms}</div><div class="shs">${h('users', 'At home')}${flags}</div><div class="shs">${h('gauge', 'How thorough')}${seg('lv', D.lib.levels, s.level, 'How thorough', true)}</div>` +
    (pv.count ? `<p class="cline"><b>${pv.count}</b> chores · about <b>${hrs(pv.minutes)}</b> a week${m.people().length > 1 ? ' · split fairly: ' + split : ''}</p>${list}` : '<p class="empty-s">Tick a room to see its chores.</p>');
  return { t: 'Set up your rooms', sub: 'Tick rooms, chores appear', b, f: btn('setup.save', pv.count ? 'Add ' + pv.count + (pv.count === 1 ? ' chore' : ' chores') : 'Nothing to add', 'btn--primary', 'check', pv.count ? '' : ' disabled') };
}

export function fair(m, D) {
  const v = m.ui.fair || {}, rot = D.rot, hidden = !!v.hidden, me = m.me(), pp = m.people();
  const proposer = rot.proposedBy, acc = rot.accepted || {}, isFair = rot.mode === 'fair', iAgreed = !!acc[me];
  let rotation;
  if (isFair) rotation = `<p class="note">${ic('shuffle', 'icon--s')}Fair rotation is on: the next turn goes to whoever did less lately.</p><div class="btnrow">${btn('rot.back', 'Back to taking turns', 'btn--secondary', 'rotate-ccw')}</div>`;
  else if (proposer) rotation = `<p class="note">${ic('shuffle', 'icon--s')}${proposer === me ? 'You suggested' : esc(m.name(proposer)) + ' suggests'} a fair rotation. It starts when everyone agrees.</p><ul class="shl" role="list">${pp.map((p) => `<li>${av(m.real(p), m.idx(p), p === me)}<span class="t"><span>${p === me ? 'You' : esc(m.name(p))}</span><small>${acc[p] ? 'Agreed' : 'Not yet'}</small></span>${acc[p] ? ic('check', 'icon--s') : ''}</li>`).join('')}</ul><div class="btnrow">${iAgreed ? '' : btn('rot.accept', 'Agree', 'btn--primary', 'check')}${btn('rot.decline', iAgreed ? 'Cancel' : 'Not now', 'btn--secondary')}</div>`;
  else rotation = `<p class="note">${ic('shuffle', 'icon--s')}Chores take turns. A fair rotation hands each job to whoever did less lately.</p>${pp.length > 1 ? `<div class="btnrow">${btn('rot.propose', 'Suggest a fair rotation', 'btn--secondary', 'shuffle')}</div>` : ''}`;
  let view;
  if (hidden) view = `<p class="note">${ic('eye-off', 'icon--s')}The split is hidden for you. Others still see theirs.</p><div class="btnrow">${btn('fair.hide|0', 'Show it again', 'btn--secondary', 'search')}</div>`;
  else {
    const rows = v.rows || [], name = (r) => (r.id === me ? 'You' : esc(m.name(r.id)));
    view = (v.total ? `<p class="cline">${v.even ? '<b>Evenly shared.</b> ' : ''}Last 4 weeks, by effort.</p><ul class="shl" role="list">${rows.map((r) => `<li>${av(m.real(r.id), m.idx(r.id), r.id === me)}<span class="t"><span>${name(r)}</span><small>${r.count} ${r.count === 1 ? 'job' : 'jobs'} · ${r.minutes} min</small></span><span class="v">${Math.round(r.share * 100)}%</span></li>`).join('')}</ul>` +
      `<div class="fweeks" role="list" aria-label="Share by week">${(v.weeks || []).map((w) => `<div role="listitem" class="fw"><span class="fwl">${esc(fmtShort(w.from))}</span><span class="fbar" aria-hidden="true">${w.people.map((p) => `<i style="flex:${Math.max(p.share, 0.001)};--i:${m.idx(p.id)}"></i>`).join('')}</span><span class="fwt">${w.people.map((p) => (p.id === me ? 'You' : esc(m.name(p.id))) + ' ' + Math.round(p.share * 100) + '%').join(' · ')}</span></div>`).join('')}</div>`
      : '<p class="empty-s">Nothing done yet. The split shows after a few chores.</p>') + `<div class="btnrow">${btn('fair.hide|1', 'Hide this view', 'btn--secondary', 'eye-off')}</div>`;
  }
  return { t: 'Fair share', sub: 'Who did how much', b: `<div class="shs">${h('chart-column', 'The split')}${view}</div><div class="shs">${h('shuffle', 'Rotation')}${rotation}</div>` };
}

const timeIn = (id, label, val, key) => `<div class="fld"><label for="${id}">${label}</label><input class="input" type="time" id="${id}" value="${esc(val)}" data-chg="c.rem|${key}" aria-label="${esc(label)}"></div>`;
const onoff = (key, on, label) => seg('rem', [[key + '~1', 'On'], [key + '~0', 'Off']].map(([v, t]) => [v, t]), on ? key + '~1' : key + '~0', label, true);
export function reminders(m, D) {
  const p = D.rem, plan = D.remPlan || [], A = D.autoModes || {};
  const off = (id) => A[id] === 'off' ? '<p class="note late">Switched off in Automations.</p>' : '';
  const b = `<div class="shs">${h('bell', 'Before it is due')}${onoff('before.on', p.before.on, 'Remind before due')}${off('CHR-A01')}` +
    (p.before.on ? `<div class="chips" role="radiogroup" aria-label="How long before">${[15, 30, 60, 120].map((n) => chip(`rem|before.minutes~${n}`, n >= 60 ? n / 60 + ' h' : n + ' min', p.before.minutes === n, 'radio')).join('')}</div>${timeIn('rm-nt', 'No time set: remind at', p.before.noTimeAt, 'before.noTimeAt')}<p class="note">Also remind the evening before?</p>${seg('rem', [['before.dayBefore~0', 'No'], ['before.dayBefore~1', 'Yes']], 'before.dayBefore~' + (p.before.dayBefore ? 1 : 0), 'Also remind the evening before', true)}${p.before.dayBefore ? timeIn('rm-db', 'Evening reminder at', p.before.dayBeforeAt, 'before.dayBeforeAt') : ''}` : '') + '</div>' +
    `<div class="shs">${h('alarm-clock', 'After it is due')}${onoff('after.on', p.after.on, 'Remind after due')}${off('CHR-A02')}` +
    (p.after.on ? `<div class="chips" role="radiogroup" aria-label="How long after">${[60, 120, 180].map((n) => chip(`rem|after.minutes~${n}`, n / 60 + ' h', p.after.minutes === n, 'radio')).join('')}</div><div class="chips" role="radiogroup" aria-label="How many reminders">${[1, 2, 3].map((n) => chip(`rem|after.max~${n}`, n + (n === 1 ? ' reminder' : ' reminders'), p.after.max === n, 'radio')).join('')}</div>${timeIn('rm-ev', 'One evening line at', p.after.eveningAt, 'after.eveningAt')}` : '') + '</div>' +
    `<div class="shs">${h('moon', 'Quiet hours')}<div class="datef">${timeIn('rm-qf', 'From', p.quiet.from, 'quiet.from')}${timeIn('rm-qt', 'To', p.quiet.to, 'quiet.to')}</div><p class="note">${ic('info', 'icon--s')}A reminder in quiet hours moves to the end of them. Nothing is sent for a chore that is done or moved.</p></div>` +
    `<div class="shs">${h('list', 'Today', plan.length)}<ul class="shl" role="list">${plan.length ? plan.map((r) => `<li><span class="t"><span>${esc(r.title)}</span><small>${esc(r.body)}</small></span><span class="v">${esc(r.at)}</span></li>`).join('') : '<li><span class="t">No reminders today</span></li>'}</ul><p class="note">${ic('info', 'icon--s')}${D.push ? 'Phone alerts are on.' : 'These show on this device while Home Hub is open. Phone alerts when it is closed need the server, which is switched off until it is set up.'}</p></div>`;
  return { t: 'Reminders', sub: 'Before and after a chore is due', b };
}

const WHAT = { 'AUT-004': 'When you finish a chore, its Schedule block gets ticked.', 'AUT-022': 'Chores appear in Calendar and Schedule.', 'AUT-052': 'Puts your chores into the free gaps of your day.', 'AUT-053': 'Offers three ways out when you can’t do a chore.', 'AUT-054': 'Starts only when everyone agrees (Fair share).',
  'CHR-A01': 'A nudge before a chore is due.', 'CHR-A02': 'A nudge when a chore is still open.', 'CHR-A03': 'Pauses chores while you are away.', 'CHR-A04': 'Offers big jobs to someone else after a hard training day.', 'CHR-A05': 'Adds low supplies to Grocery.', 'CHR-A06': 'Sends a cleaner’s cost to Budget.' };
export function automations(m, D) {
  const A = D.auto, rules = A.rules;
  const row = (r) => { const mode = A.modes[r.id], opts = (r.modes || ['do', 'ask', 'off']).map((k) => [r.id + '~' + k, MODE_LABEL[k]]);
    const ctl = r.derive ? `<small>${mode === 'do' ? 'On: everyone agreed' : 'Off: waiting for everyone to agree'}</small>` : r.lockedOff && A.locked[r.id] ? `<small>${esc(r.lockText || 'Not available yet')}</small>` : seg('am', opts, r.id + '~' + mode, r.title, true);
    return `<li class="am"><span class="t"><span>${esc(r.title)}</span><small>${esc(WHAT[r.id] || '')}</small>${ctl.startsWith('<small>') ? ctl : ''}</span></li>${ctl.startsWith('<small>') ? '' : `<li class="am-c">${ctl}</li>`}`; };
  const props = A.proposals.map((p) => `<li><span class="t"><span>${esc(p.text)}</span></span><button type="button" class="lnk" data-act="c.am.ok|${esc(p.id)}">Do it</button><button type="button" class="lnk lnk--quiet" data-act="c.am.no|${esc(p.id)}">Not now</button></li>`).join('');
  const runs = A.runs.filter((r) => !r.undone).slice(0, 5).map((r) => `<li><span class="t"><span>${esc(r.text)}</span></span><button type="button" class="lnk lnk--quiet" data-act="c.am.undo|${esc(r.id)}">Undo</button></li>`).join('');
  return { t: 'Automations', sub: 'Do it, Ask me or Off', b: (props ? `<div class="shs">${h('circle-alert', 'Waiting for you', A.proposals.length)}<ul class="shl" role="list">${props}</ul></div>` : '') + `<div class="shs">${h('zap', 'Rules')}<ul class="shl" role="list">${rules.map(row).join('')}</ul></div>` + (runs ? `<div class="shs">${h('history', 'Done for you')}<ul class="shl" role="list">${runs}</ul></div>` : '') };
}

export function insights(m, D) {
  const cards = D.cards || [];
  return { t: 'Insights', sub: 'Plain advice first, numbers under Why?', b: cards.length ? cards.map((c) => insightCard(c, D.open.has(c.id))).join('') : '<p class="empty-s">Insights show after a few weeks of chores.</p>' };
}
function insightCard(c, open) {
  if (c.needs) return `<article class="ci" data-card="${esc(c.id)}"><div class="ci-q">${ic('chart-column', 'icon--s')}<span>${esc(c.question)}</span></div><p class="ci-s">${ic('hourglass', 'icon--s')}Needs ${esc(String(c.needs).toLowerCase())} first.</p></article>`;
  const w = c.why || {}, tbl = (w.tables || []).map((t) => `<table class="cmpt"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`).join('');
  const nums = (w.numbers || []).map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b></li>`).join('');
  return `<article class="ci" data-card="${esc(c.id)}" aria-labelledby="ih-${esc(c.id)}"><div class="ci-q">${ic('chart-column', 'icon--s')}<span>${esc(c.question)}</span></div><h3 class="ci-h" id="ih-${esc(c.id)}">${esc(c.headline)}</h3><p class="ci-s">${esc(c.support || '')}</p>` +
    `<div class="btnrow"><button type="button" class="btn btn--primary btn--s" data-act="c.ins.do|${esc(c.action.id || '')}">${esc(c.action.label || 'Open')}</button><button type="button" class="btn btn--plain btn--s" aria-expanded="${open}" aria-controls="why-${esc(c.id)}" data-act="c.why|${esc(c.id)}">Why?</button></div>` +
    `<div class="whypanel" id="why-${esc(c.id)}"${open ? '' : ' hidden'}>${nums ? `<ul class="ci-n">${nums}</ul>` : ''}${tbl}${w.summary ? `<p class="note">${ic('info', 'icon--s')}${esc(w.summary)}</p>` : ''}<p class="note">${ic('info', 'icon--s')}${esc(c.dataNote || (c.basis && c.basis.text) || '')}</p></div></article>`;
}

export function hold(m, D) {
  const cur = D.hold;
  return { t: 'Pause chores', sub: 'For a trip or a break', b: (cur ? `<p class="note">${ic('clock', 'icon--s')}Paused ${esc(longDate(cur.from))} to ${esc(longDate(cur.to))}. Nothing counts as late. Chores come back the day after.</p><div class="btnrow">${btn('hold.clear', 'Stop the pause', 'btn--secondary', 'rotate-ccw')}</div>` : '') +
    `<div class="datef"><div class="fld"><label for="hd-f">From</label><input class="input" type="date" id="hd-f" data-in="hold.f" value="${esc(D.f || '')}" min="${esc(m.b.today)}"></div><div class="fld"><label for="hd-t">To</label><input class="input" type="date" id="hd-t" data-in="hold.t" value="${esc(D.t || '')}" min="${esc(m.b.today)}"></div></div>` + (D.err ? `<p class="note late">${esc(D.err)}</p>` : ''),
    f: btn('hold.save', cur ? 'Change the pause' : 'Pause chores', 'btn--primary', 'check') };
}

export function merge(m, D) {
  const p = D.mp, dup = D.dups || [];
  if (!D.has) return { t: 'Merge your chore lists', sub: 'One list for the home', b: `<p class="empty-s">No older list found. Nothing to merge.</p>` };
  const n = p.created.length, linked = p.matched.length;
  return { t: 'Merge your chore lists', sub: 'One list for the home', b: `<p class="cline">Your older Schedule list and these chores become one list. <b>${n}</b> new ${n === 1 ? 'chore' : 'chores'}, <b>${linked}</b> matched, <b>${p.completions.length}</b> past ${p.completions.length === 1 ? 'tick' : 'ticks'} kept, no double counting.</p>` +
    (n ? `<ul class="shl" role="list">${p.created.slice(0, 30).map((c) => `<li><span class="t"><span>${esc(c.name)}</span><small>${esc(freqLabel(c))}</small></span></li>`).join('')}</ul>` : '') + (D.undo ? `<div class="btnrow">${btn('merge.undo', 'Undo the merge', 'btn--secondary', 'rotate-ccw')}</div>` : '') +
    (dup.length ? `<div class="shs">${h('copy-plus', 'Look alike', dup.length)}<ul class="shl" role="list">${dup.slice(0, 8).map((d) => `<li><span class="t"><span>${esc(d.names ? d.names.join(' · ') : String(d))}</span></span></li>`).join('')}</ul></div>` : ''),
    f: btn('merge.go', n || p.completions.length ? 'Merge' : 'Nothing new', 'btn--primary', 'check', n || p.completions.length ? '' : ' disabled') };
}
