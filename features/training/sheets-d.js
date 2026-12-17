// Programme sheets: create or change the plan any user follows (name, start, phases, and for each weekday a workout with its exercises).
import { WEEKDAYS } from './programme.js';
import { ic, esc, btn } from './html.js';

const fld = (id, label, val, chg, extra = '') => `<div class="fld"><label for="${id}">${label}</label><input class="input" id="${id}" autocomplete="off" value="${esc(val)}" data-chg="${chg}" ${extra}></div>`;
export function programme(m, D) {
  const p = D.pg; let b = fld('pg-n', 'Programme name', p.name, 'pg|name') + fld('pg-s', 'Starts on', p.start, 'pg|start', 'type="date"');
  b += `<p class="lh"><span>Phases</span><span>${p.phases.reduce((s, x) => s + (+x.weeks || 0), 0)} weeks</span></p><ul class="list grp">${p.phases.map((x, i) => `<li class="row pgph"><div class="fld"><label for="pg-p${i}">Phase ${i + 1}</label><input class="input" id="pg-p${i}" autocomplete="off" value="${esc(x.name)}" data-chg="pg.ph|${i}|name"></div><div class="fld pgw"><label for="pg-w${i}">Weeks</label><input class="input" id="pg-w${i}" inputmode="numeric" autocomplete="off" value="${x.weeks}" data-chg="pg.ph|${i}|weeks"></div>${p.phases.length > 1 ? `<button type="button" class="icon-btn" data-act="t.pg.phrm|${i}" aria-label="Remove phase ${i + 1}">${ic('trash-2')}</button>` : ''}</li>`).join('')}</ul>${btn('pg.phadd', 'Add a phase', 'btn--neutral', 'plus')}`;
  b += `<p class="lh">Week</p><ul class="list grp">${WEEKDAYS.map((w) => { const d = p.days[w], n = d.exercises.length;
    return `<li><button type="button" class="row" data-act="t.pg.day|${w}"><span class="row-text"><span class="row-title">${w}</span><span class="row-sub">${n ? esc(d.name) + ' · ' + n + (n === 1 ? ' exercise' : ' exercises') : 'Rest day'}</span></span><span class="row-trail">${ic('chevron-right')}</span></button></li>`; }).join('')}</ul>`;
  return { t: 'My programme', sub: 'Phases and the workout for each weekday', b, f: btn('pg.save', 'Save programme', 'btn--primary btn--block', 'check') };
}
export function pgday(m, D) {
  const w = D.pgDay, d = D.pg.days[w], x = D.pgx;
  const b = fld('pd-n', 'Workout name', d.name, 'pg.dn') + `<p class="lh"><span>Exercises</span><span>${d.exercises.length}</span></p>` + (d.exercises.length ? `<ul class="list grp">${d.exercises.map((e, i) => `<li class="row"><span class="row-text"><span class="row-title">${esc(e.name)}</span><span class="row-sub">${e.sets} × ${e.a}–${e.b} · rest ${e.rest} s</span></span><button type="button" class="icon-btn" data-act="t.pg.exrm|${i}" aria-label="Remove ${esc(e.name)}">${ic('trash-2')}</button></li>`).join('')}</ul>` : '<p class="wsub">No exercises yet. This day is a rest day until you add one.</p>')
    + `<p class="lh">Add an exercise</p>` + fld('pd-e', 'Name', x.name, 'pg.x|name') + `<div class="f3">${fld('pd-s', 'Sets', x.sets, 'pg.x|sets', 'inputmode="numeric"')}${fld('pd-a', 'Reps from', x.a, 'pg.x|a', 'inputmode="numeric"')}${fld('pd-b', 'to', x.b, 'pg.x|b', 'inputmode="numeric"')}</div>` + fld('pd-r', 'Rest between sets (seconds)', x.rest, 'pg.x|rest', 'inputmode="numeric"');
  return { t: w, sub: d.exercises.length ? d.name || 'Workout' : 'Rest day', b, f: btn('pg.exadd', 'Add exercise', 'btn--neutral btn--block', 'plus') + btn('sheet|programme', 'Done with ' + w, 'btn--primary btn--block', 'check') };
}
