// Sheets for the day being logged, the preview of another day, ending a guided session and restoring a backup.
import { ic, esc, btn, dfmt } from './html.js';
import { n2 } from './model-view.js';
import { addDays } from '../../engines/time/civil.js';

// log a past day's workout (TRN-060)
export function day(m, D) {
  const t = m.today(), S = m.state, y = addDays(t, -1);
  const b = `<div class="fld"><label for="dy-d">Date</label><input class="input" id="dy-d" type="date" max="${t}" value="${D.dayPick || S.date}" data-chg="day"></div>` +
    `<div class="chips" role="group" aria-label="Recent days">${[1, 2, 3].map((n) => `<button type="button" class="chip" aria-pressed="${S.date === addDays(t, -n)}" data-act="t.day.open|${addDays(t, -n)}">${n === 1 ? 'Yesterday' : dfmt(addDays(t, -n))}</button>`).join('')}</div>`;
  return { t: 'Log another day', sub: S.past ? 'Now logging ' + dfmt(S.date) : 'Its plan and sets open in the widget', b, f: (S.past ? btn('day.today', 'Back to today', 'btn--neutral btn--block', 'undo-2') : '') + btn('day.go', 'Open this day', 'btn--primary btn--block', 'check') };
}
export function preview(m, D) {
  const p = D.pv, S = m.state; if (!p) return { t: 'Workout', sub: '', b: '<p class="wsub">No plan for that day.</p>', f: '' };
  const b = p.rows.length ? `<ul class="list grp">${p.rows.map((r) => `<li class="row">${ic('dumbbell', 'icon--s')}<span class="row-text"><span class="row-title">${esc(r.name)}</span><span class="row-sub">${r.sets} × ${r.a}–${r.b}${r.last != null ? ' · last ' + n2(r.last) + ' ' + r.unit : ''}</span></span></li>`).join('')}</ul>` : '<p class="wsub">Nothing planned.</p>';
  return { t: p.name, sub: p.day, b, f: btn('sheet|swap', 'Back', 'btn--neutral', 'chevron-left') + (p.day !== S.day && !S.saved ? btn('swap|' + p.day, 'Do this today', 'btn--primary', 'arrow-left-right') : '') };
}
export function endconfirm(m) {
  return { t: 'End without saving?', sub: 'This workout is not saved yet', b: `<div class="warnbox">${ic('triangle-alert')}<span>Ticked sets are kept. The session time is not.</span></div>`, f: btn('sheet|guided', 'Keep going', 'btn--neutral') + btn('fl.end.force', 'End session', 'btn--primary') };
}
export function restorecf(m, D) {
  const r = D.restore;
  return { t: 'Restore this backup?', sub: r.records.length + ' records' + (r.date ? ' · saved ' + dfmt(r.date, true) : ''), b: `<div class="warnbox">${ic('triangle-alert')}<span>Records with the same date are replaced. Everything else is kept.</span></div>`, f: btn('close', 'Cancel', 'btn--neutral') + btn('bk.restore', 'Restore', 'btn--primary') };
}
