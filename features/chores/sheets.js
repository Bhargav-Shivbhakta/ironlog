// The sheets of the approved mockup (chore, Done and moved, All chores) plus the add form. Each returns {t, sub, b, f}; widget.js opens them in core/ui/sheet.
import { ic, esc, btn, tk, chip, seg, av, ibtn } from './html.js';
import { LATER_OPTS, longDate, dayName } from './model.js';
import { allListHTML, filtChips } from './widget-views.js';
import { SEASONS, seasonLabel } from '../../engines/chores/season.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// "How long did it take?" (rating 2026-12-23, Chores gap 9): the minutes kept with the done entry, so the time a chore takes is learned (extras.js learnedMinutes);
// or Time it: a stopwatch that fills it in. Optional: no choice is no time.
const TOOK = [5, 10, 15, 20, 30, 45, 60];
const tookRow = (r, D) => { const on = D.took || 0, run = D.watch && D.watch.id === r.id;
  return `<div class="fld"><span class="l">How long did it take?</span><div class="chips" role="radiogroup" aria-label="How long did it take?">${[...new Set([...TOOK, ...(on && !TOOK.includes(on) ? [on] : [])])].sort((a, b) => a - b).map((n) => chip('took|' + n, n + ' min', on === n, 'radio')).join('')}${run ? btn('watch|stop', 'Stop · ' + '<span data-watch-from="' + D.watch.from + '">0:00</span>', 'btn--secondary', 'timer') : chip('watch|' + r.id, 'Time it', false)}</div></div>`; };
const pill = (m, r) => { const d = m.doneEntry(r.id), cls = d ? 'done' : r.moved ? 'plan' : r.status === 'overdue' ? 'danger' : r.status === 'today' ? 'next' : 'plan';
  return `<span class="status status--${cls}">${d ? ic('check', 'icon--s') : ''}${esc(cap(d ? 'Done today' : m.pillText(r)))}</span>`; };

export function chore(m, D) {
  const r = m.rowOf(D.id); if (!r) return { t: 'Chore', b: '<p class="empty-s">This chore is gone.</p>' };
  const mine = r.assignedTo.indexOf(m.me()) !== -1, d = m.doneEntry(r.id), owner = r.who ? m.name(r.who) : 'Nobody', ownerReal = r.who ? m.real(r.who) : 'Nobody';
  let b = `<div class="status-line">${pill(m, r)}${r.who ? av(ownerReal, m.idx(r.who), r.who === m.me()) : ''}<span>${mine ? 'Your chore' : esc(owner) + '’s chore'}${r.passedBy && r.passedBy.by ? ' · passed on by ' + esc(r.passedBy.by === m.me() ? 'you' : m.name(r.passedBy.by)) : ''}</span></div>`;
  if (d) {
    const proofOn = D.svc && D.svc.proof && D.svc.proof.state === 'on';
    b += (d.notes ? `<p class="note">${ic('message-square', 'icon--s')}${esc(d.notes)}</p>` : '') + (d.proof ? `<p class="note">${ic('camera', 'icon--s')}Photo added.</p>` : '') +
      `<div class="btnrow">${btn('done|' + r.id, 'Undo done', 'btn--secondary', 'rotate-ccw')}${d.proof ? btn('proof.drop|' + d.id, 'Remove the photo', 'btn--secondary', 'trash-2') : proofOn ? btn('proof.pick|' + r.id, 'Add a photo', 'btn--secondary', 'camera') : ''}</div>`;
  } else {
    const notDue = r.status === 'upcoming' || r.status === 'asneeded';
    b += `<div class="shs"><h4>${ic('circle-check')}Mark done</h4><div class="fld"><label for="c-note" class="sr-only">Note</label><input class="input" id="c-note" data-in="c.note" value="${esc(D.note || '')}" placeholder="Add a note (optional)" autocomplete="off" maxlength="200"></div>` +
      seg('when', [['now', 'Just now'], ['earlier', 'Earlier today'], ['yesterday', 'Yesterday']], D.when, 'When', true) + tookRow(r, D) + btn('mark|' + r.id, notDue ? 'Do it now, early' : 'Mark done', 'btn--primary btn--block', 'check') + '</div>';
    b += `<div class="shs" id="sec-later"><h4>${ic('clock')}${r.moved ? 'Moved to ' + esc(dayName(r.moved, m.b.today)) : 'Later'}</h4>` + (r.moved ? `<div class="btnrow">${btn('back|' + r.id, 'Bring back now', 'btn--secondary', 'rotate-ccw')}</div>`
      : `<div class="chips">${LATER_OPTS.map(([n, l]) => chip(`later|${r.id}~${n}`, l, false)).join('')}</div><div class="datef"><label for="c-date" class="sr-only">Pick a date</label><input class="input" type="date" id="c-date" data-in="c.datev" data-chg="c.date|${r.id}" min="${esc(D.min)}" value="${esc(D.date || '')}" aria-label="Pick a date">${btn('date|' + r.id, 'Move', 'btn--secondary')}</div>`) + '</div>';
    if (mine) {
      const others = m.others(), items = [...others.map((p) => [`pass:${p}`, 'users', 'Pass it to ' + m.name(p), m.name(p) + ' gets it today, with your name on it']), ['away', 'ban', 'Unavailable today', 'Moves it to tomorrow'],
        ['supplies', 'package', 'Missing supplies', 'Moves it to tomorrow and adds ' + (r.supplies.length ? r.supplies.join(', ') : 'nothing') + ' to Grocery'], ['repair', 'wrench', 'Needs a repair first', 'Moves it to ' + dayName(D.in3, m.b.today)]].filter((x) => x[0] !== 'supplies' || r.supplies.length);
      b += `<div class="shs"><h4>${ic('hand')}Can’t do it right now</h4><ul class="shl issues" role="list">${items.map((x) => `<li><button type="button" class="rowbtn" data-act="c.issue|${r.id}~${esc(x[0])}">${ic(x[1], 'icon--s lead-ic')}<span class="t"><span>${esc(x[2])}</span></span>${ic('chevron-right', 'chev')}</button></li>`).join('')}</ul></div>`;
    } else b += `<div class="btnrow">${btn('take|' + r.id, 'I’ll do it instead', 'btn--secondary', 'hand')}</div>`;
  }
  const ticked = r.steps.filter((_, i) => m.stepOn(r.id, i)).length;
  if (r.steps.length) b += `<div class="shs"><h4>${ic('list-checks')}How to do it<small>${ticked} of ${r.steps.length}</small></h4><ul class="shl" role="list">${r.steps.map((s, i) => `<li class="${m.stepOn(r.id, i) ? 'done' : ''}">${tk(`step|${r.id}~${i}`, m.stepOn(r.id, i), (m.stepOn(r.id, i) ? 'Untick ' : 'Tick ') + s)}<span class="t"><span>${esc(s)}</span></span></li>`).join('')}</ul></div>`;
  if (r.supplies.length) { const on = r.supplies.every((x) => m.ui.groc.has(x));
    b += `<div class="shs"><h4>${ic('package')}Supplies</h4><ul class="shl" role="list"><li><span class="t"><span>${esc(r.supplies.join(', '))}</span>${on ? '<small>On the Grocery list</small>' : ''}</span><button type="button" class="lnk" data-act="c.sup|${r.id}">${ic('shopping-basket')}Add to Grocery</button></li></ul></div>`; }
  const chat = D.chat || [];
  b += `<div class="shs"><h4>${ic('message-square')}Notes for the home<small>${chat.length || ''}</small></h4>` + (chat.length ? `<ul class="shl" role="list">${chat.map((n) => `<li>${av(m.real(n.by), m.idx(n.by), n.by === m.me())}<span class="t"><span class="c-chat">${esc(n.text)}</span><small>${esc(n.by === m.me() ? 'You' : m.name(n.by))} · ${esc(new Date(n.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}</small></span>${n.by === m.me() ? `<button type="button" class="lnk lnk--quiet" data-act="c.chat.del|${r.id}~${esc(n.id)}" aria-label="Delete your note">${ic('trash-2')}</button>` : ''}</li>`).join('')}</ul>` : '') +
    `<div class="datef"><label for="c-chat" class="sr-only">Write a note for the home</label><input class="input" id="c-chat" data-in="c.chat" value="${esc(D.chatText || '')}" placeholder="Write a note" autocomplete="off" maxlength="300">${btn('chat.add|' + r.id, 'Add', 'btn--secondary')}</div></div>`;
  b += `<div class="btnrow">${btn('edit.open|' + r.id, 'Edit', 'btn--secondary', 'pencil')}${btn('link.open|' + r.id, r.links.length || r.sync ? 'Schedule link' : 'Link to Schedule', 'btn--secondary', 'link')}${btn('del|' + r.id, 'Delete', 'btn--secondary', 'trash-2')}</div>`;
  return { t: r.name, sub: esc(r.room) + ' · ' + r.minutes + ' min' + (r.dueTime && !d ? ' · by ' + m.fmtT(r.dueTime) : '') + (D.learned ? ' · usually ' + D.learned + ' min' : ''), b, label: r.name + ' chore' };
}
export function lists(m) {
  const d = m.doneRows(), mv = m.b.moved, ppl = [m.me(), ...m.others()];
  const b = `<div class="shs"><h4>${ic('circle-check')}Done today<small>${d.length}</small></h4><ul class="shl" role="list">${d.length ? d.map((h) => { const r = m.rowOf(h.choreId); return `<li>${av(m.real(m.doneBy(h)[0]), m.idx(m.doneBy(h)[0]), m.doneBy(h)[0] === m.me())}<span class="t"><span>${esc(r ? r.name : h.task || 'Chore')}</span><small>${esc(m.doneTxt(h))}${h.notes ? ' · “' + esc(h.notes) + '”' : ''}</small></span><button type="button" class="lnk lnk--quiet" data-act="c.done|${h.choreId}">Undo</button></li>`; }).join('') : '<li><span class="t">Nothing yet today</span></li>'}</ul></div>` +
    `<div class="shs"><h4>${ic('clock')}Moved to later<small>${mv.length}</small></h4><ul class="shl" role="list">${mv.length ? mv.map((r) => `<li>${av(m.real(r.who), m.idx(r.who), r.who === m.me())}<span class="t"><span>${esc(r.name)}</span><small>${esc(m.pillText(r))}</small></span><button type="button" class="lnk" data-act="c.back|${r.id}">Bring back</button></li>`).join('') : '<li><span class="t">Nothing moved</span></li>'}</ul></div>` +
    `<div class="tiles2">${ppl.slice(0, 6).map((p) => `<div><b>${m.b.week[p] || 0}</b><small>${p === m.me() ? 'You' : esc(m.name(p))} this week</small></div>`).join('')}</div>`;
  return { t: 'Done and moved', sub: longDate(m.b.today), b };
}
export function all(m, D) {
  return { t: 'All chores', sub: m.b.all.length + (m.b.all.length === 1 ? ' chore' : ' chores') + ' in the household', b: `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="all-q" data-in="all.q" placeholder="Search chores or rooms" value="${esc(m.ui.q)}" autocomplete="off" aria-label="Search chores or rooms"></div>${filtChips(m)}<div id="all-res" aria-live="polite">${allListHTML(m, m.ui.q, m.ui.filt)}</div>`,
    f: btn('add.open', 'Add a chore', 'btn--primary', 'plus') };
}
const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
export function add(m, D) {
  const f = D.form;
  const b = `<div class="fld"><label for="ad-n">Name</label><input class="input" id="ad-n" data-in="add.name" value="${esc(f.name)}" placeholder="Wipe the counters" autocomplete="off" maxlength="80"></div>` +
    `<div class="fld"><label for="ad-r">Room</label><input class="input" id="ad-r" data-in="add.room" value="${esc(f.room)}" placeholder="Kitchen" autocomplete="off" maxlength="40" list="ad-rooms"><datalist id="ad-rooms">${D.rooms.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>` +
    `<div class="shs"><h4>${ic('repeat')}How often</h4>${`<div class="chips" role="radiogroup" aria-label="How often">${[['daily', 'Daily'], ['specificDays', 'Weekdays'], ['everyNDays', 'Every N days'], ['asNeeded', 'As needed']].map(([v, t]) => chip('add.freq|' + v, t, f.freq === v, 'radio')).join('')}</div>`}` +
    (f.freq === 'specificDays' ? `<div class="chips" role="group" aria-label="Weekdays">${DAYS.map(([n, l]) => chip('add.day|' + n, l, f.days.includes(n))).join('')}</div>` : '') +
    (f.freq === 'everyNDays' ? `<div class="fld"><label for="ad-e">Every how many days</label><input class="input" id="ad-e" data-in="add.n" inputmode="numeric" value="${esc(f.n)}" autocomplete="off"></div><div class="fld"><label for="ad-s">Start date (optional)</label><input class="input" type="date" id="ad-s" data-in="add.start" value="${esc(f.start)}"></div>` : '') + '</div>' +
    `<div class="fld"><label for="ad-t">Time of day (optional)</label><input class="input" type="time" id="ad-t" data-in="add.time" value="${esc(f.time)}"></div>` +
    `<div class="shs"><h4>${ic('users')}Who</h4><div class="chips" role="group" aria-label="Who does it">${m.people().map((p) => chip('add.who|' + esc(p), esc(m.name(p)), f.who.includes(p))).join('')}</div></div>` +
    `<div class="shs"><h4>${ic('leaf')}Season</h4><div class="chips" role="radiogroup" aria-label="Season">${chip('add.season|', 'All year', !f.season, 'radio')}${SEASONS.north.map(([id, t]) => chip('add.season|' + id, t, f.season === id, 'radio')).join('')}${f.season === 'custom' ? chip('add.season|custom', esc(seasonLabel(f.customSeason)), true, 'radio') : ''}</div></div>` +
    `<div class="shs"><h4>${ic('cloud-sun')}Weather</h4><div class="chips" role="radiogroup" aria-label="Weather">${chip('add.weather|', 'Any', !f.weather, 'radio')}${chip('add.weather|dry', 'A dry day', f.weather === 'dry', 'radio')}${chip('add.weather|mild', 'A mild day', f.weather === 'mild', 'radio')}</div></div>` +
    (f.freq === 'asNeeded' ? '' : `<div class="shs"><h4>${ic('gauge')}When it comes due</h4><div class="chips" role="radiogroup" aria-label="When it comes due">${chip('add.need|0', 'On its schedule', !f.need, 'radio')}${chip('add.need|1', 'When the room needs it', !!f.need, 'radio')}</div></div>`) +
    `<div class="shs"><h4>${ic('camera')}Photo proof</h4><div class="chips" role="group" aria-label="Photo proof">${chip('add.proof|' + (f.proof ? 0 : 1), 'Ask for a photo when done', f.proof)}</div></div>` +
    `<div class="fld"><label for="ad-m">Minutes</label><input class="input" id="ad-m" data-in="add.min" inputmode="numeric" value="${esc(f.min)}" autocomplete="off"></div>` +
    `<div class="fld"><label for="ad-st">Steps (one per line, optional)</label><textarea class="input" id="ad-st" data-in="add.steps" rows="3">${esc(f.steps)}</textarea></div>` +
    `<div class="fld"><label for="ad-su">Supplies (separate with commas, optional)</label><input class="input" id="ad-su" data-in="add.sup" value="${esc(f.sup)}" autocomplete="off" maxlength="200"></div>` +
    `<div class="fld"><label for="ad-no">Notes (optional)</label><input class="input" id="ad-no" data-in="add.notes" value="${esc(f.notes)}" autocomplete="off" maxlength="200"></div>` + (D.err ? `<p class="note late">${esc(D.err)}</p>` : '');
  return { t: D.edit ? 'Edit chore' : 'Add a chore', b, f: btn('add.save', D.edit ? 'Save changes' : 'Add chore', 'btn--primary', D.edit ? 'check' : 'plus') };
}
