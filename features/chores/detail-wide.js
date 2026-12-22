// The chore beside the list on a laptop, in the order design/laptop-pages-a.html draws it (chores-detail). Same controls as the chore sheet (sheets.js),
// plus what the sheet holds that the drawing does not show (a note, when it was done, photo, notes for the home): nothing is lost.
import { ic, esc, btn, tk, chip, seg, av } from './html.js';
import { dayName } from './model.js';
import { fmtShort } from '../../engines/chores/rules.js';

const row = (k, v) => (v ? `<div class="lp-dl"><dt>${k}</dt><dd>${v}</dd></div>` : '');

export function choreWide(m, D) {
  const r = m.rowOf(D.id); if (!r) return { t: 'Chore', b: '<p class="lp-lead">This chore is gone.</p>' };
  const mine = r.assignedTo.indexOf(m.me()) !== -1, d = m.doneEntry(r.id), who = r.who ? m.real(r.who) : 'Nobody';
  const late = r.status === 'overdue' ? r.daysLate + (r.daysLate === 1 ? ' day late' : ' days late') : '';
  const due = d ? 'Done ' + esc(m.doneTxt(d)) : r.nd ? `Due ${esc(dayName(r.nd, m.b.today))}${late ? ', ' + late : ''}` : '';
  const next = r.assignedTo.filter((p) => p !== r.who).map((p) => m.real(p))[0];
  let b = `<p class="${late && !d ? 'lp-neg' : 'lp-lead'}">${due}</p><p class="lp-sub2">${esc(r.room)}, about ${r.minutes} min${r.dueTime && !d ? ', by ' + esc(m.fmtT(r.dueTime)) : ''}${D.learned ? ', usually ' + D.learned + ' min' : ''}</p><dl class="lp-dlist">` +
    row('Whose turn', `<span class="lp-who">${r.who ? av(who, m.idx(r.who), r.who === m.me()) : ''}${esc(who)}${next ? ', then ' + esc(next) : ''}</span>${r.passedBy && r.passedBy.by ? '<br>Passed on by ' + esc(r.passedBy.by === m.me() ? 'you' : m.name(r.passedBy.by)) : ''}`) +
    row('How often', esc(r.freq || '')) + row('Last done', r.lastCompleted ? esc(fmtShort(r.lastCompleted)) : '') + row('Supplies', esc(r.supplies.join(', '))) + '</dl>';
  if (r.supplies.length) b += `<p>${r.supplies.every((x) => m.ui.groc.has(x)) ? '<span class="lp-sub2">On the Grocery list</span> ' : ''}<button type="button" class="lnk" data-act="c.sup|${esc(r.id)}">${ic('shopping-basket')}Add to Grocery</button></p>`;
  const ticked = r.steps.filter((_, i) => m.stepOn(r.id, i)).length;
  if (r.steps.length) b += `<h4 class="lp-h4">Steps <small>${ticked} of ${r.steps.length}</small></h4><ul class="shl" role="list">${r.steps.map((s, i) => `<li class="${m.stepOn(r.id, i) ? 'done' : ''}">${tk(`step|${esc(r.id)}~${i}`, m.stepOn(r.id, i), (m.stepOn(r.id, i) ? 'Untick ' : 'Tick ') + s)}<span class="t"><span>${esc(s)}</span></span></li>`).join('')}</ul>`;
  if (d) {
    const proofOn = D.svc && D.svc.proof && D.svc.proof.state === 'on';
    b += (d.notes ? `<p class="lp-lead">${esc(d.notes)}</p>` : '') + (d.proof ? '<p class="lp-lead">Photo added.</p>' : '') +
      `<div class="btnrow">${btn('done|' + esc(r.id), 'Undo done', '', 'rotate-ccw')}${d.proof ? btn('proof.drop|' + esc(d.id), 'Remove the photo', '', 'trash-2') : proofOn ? btn('proof.pick|' + esc(r.id), 'Add a photo', '', 'camera') : ''}</div>`;
  } else {
    const early = r.status === 'upcoming' || r.status === 'asneeded', after = (n) => (n === 1 ? 'Tomorrow' : 'In ' + n + ' days');
    b += `<div class="btnrow">${btn('mark|' + esc(r.id), early ? 'Do it now, early' : 'Mark done', 'btn--primary', 'check')}` + (r.moved ? btn('back|' + esc(r.id), 'Bring back now', '', 'rotate-ccw')
      : btn('later|' + esc(r.id) + '~1', after(1)) + btn('later|' + esc(r.id) + '~3', after(3))) + '</div>' +
      (r.moved ? `<p class="lp-sub2">Moved to ${esc(dayName(r.moved, m.b.today))}</p>` : `<div class="datef" id="sec-later"><label for="c-date" class="sr-only">Pick a date</label><input class="input" type="date" id="c-date" data-in="c.datev" data-chg="c.date|${esc(r.id)}" min="${esc(D.min)}" value="${esc(D.date || '')}" aria-label="Pick a date">${btn('date|' + esc(r.id), 'Move')}</div>`) +
      `<div class="fld"><label for="c-note" class="sr-only">Note</label><input class="input" id="c-note" data-in="c.note" value="${esc(D.note || '')}" placeholder="Add a note (optional)" autocomplete="off" maxlength="200"></div>` +
      seg('when', [['now', 'Just now'], ['earlier', 'Earlier today'], ['yesterday', 'Yesterday']], D.when, 'When', true);
    if (mine) {
      const items = [...m.others().map((p) => [`pass:${p}`, 'Pass it to ' + m.name(p)]), ['away', 'Away today'], ['supplies', 'Missing supplies'], ['repair', 'Needs a repair first']].filter((x) => x[0] !== 'supplies' || r.supplies.length);
      b += `<h4 class="lp-h4">Can’t do it</h4><div class="chips">${items.map((x) => chip(`issue|${esc(r.id)}~${esc(x[0])}`, esc(x[1]))).join('')}</div>`;
    } else b += `<div class="btnrow">${btn('take|' + esc(r.id), 'I’ll do it instead', '', 'hand')}</div>`;
  }
  const chat = D.chat || [];
  b += `<h4 class="lp-h4">Notes for the home <small>${chat.length || ''}</small></h4>` + (chat.length ? `<ul class="shl" role="list">${chat.map((n) => `<li>${av(m.real(n.by), m.idx(n.by), n.by === m.me())}<span class="t"><span class="c-chat">${esc(n.text)}</span><small>${esc(n.by === m.me() ? 'You' : m.name(n.by))} · ${esc(new Date(n.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}</small></span>${n.by === m.me() ? `<button type="button" class="lnk lnk--quiet" data-act="c.chat.del|${esc(r.id)}~${esc(n.id)}" aria-label="Delete your note">${ic('trash-2')}</button>` : ''}</li>`).join('')}</ul>` : '') +
    `<div class="datef"><label for="c-chat" class="sr-only">Write a note for the home</label><input class="input" id="c-chat" data-in="c.chat" value="${esc(D.chatText || '')}" placeholder="Write a note" autocomplete="off" maxlength="300">${btn('chat.add|' + esc(r.id), 'Add')}</div>`;
  const f = btn('del|' + esc(r.id), 'Delete', 'btn--plain', 'trash-2') + btn('link.open|' + esc(r.id), r.links.length || r.sync ? 'Schedule link' : 'Link to Schedule', '', 'link') + btn('edit.open|' + esc(r.id), 'Edit', '', 'pencil');
  return { t: r.name, b, f, label: r.name + ' chore' };
}
