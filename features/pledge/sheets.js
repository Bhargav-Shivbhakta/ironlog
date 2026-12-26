// Sheets (loaded when first opened): the pledge ticket and All pledges, ported from design/widgets/pledge.html. Each returns {t, sub, b, f?} for the sheet frame.
import { ic, esc, btn, bigBtn, group, meter, field } from './html.js';
import { prow, prize, moments } from './widget-views.js';
import { plural, dayName, WEEK } from './model.js';
import { quitTally, minutesText } from '../../engines/pledge/quit.js';
import { moneyText } from '../../core/region/region.js';
import { runOf, readText, finished, wake } from './timer.js';
import { MOODS } from '../../engines/pledge/mood.js';
// rating gap 7: how today felt, one word, on any pledge that is due (tap the same word again to clear it)
// rating gap 6: a photo that shows it was done (its own record, the last 7 days kept, engines/pledge/proofs.js; only your referee sees it, and only if you switch that on in Partner)
const proofRow = (m, r) => { if (r.st !== 'active' || !r.dueToday || r.linked) return ''; const img = (r.p.proofs || {})[m.b.today];
  return `<div class="sgroup"><h4>Photo for today</h4>${img ? `<div class="pl-proof"><img src="${esc(img)}" alt="Today’s photo for ${esc(r.p.title)}">${btn('proofrm|' + r.id, 'Remove', 'btn--neutral', 'trash-2')}</div>` : `<label class="btn btn--secondary btn--s filebtn">${ic('camera', 'icon--s')}<span>Add a photo</span><input type="file" accept="image/*" data-chg="p.proof|${esc(r.id)}" hidden></label>`}</div>`; };
const moodRow = (m, r) => (r.st === 'active' && r.dueToday ? `<div class="sgroup"><h4>How did it feel today?</h4><div class="chips" role="group" aria-label="How did it feel today">${MOODS.map(([v, w]) => `<button type="button" class="chip" data-act="p.mood|${esc(r.id)}~${v}" aria-pressed="${(r.p.moods || {})[m.b.today] === v}">${w}</button>`).join('')}</div></div>` : '');

// a pledge with a timer, due and not kept yet: Start, or the running clock with Stop (and Done for a stopwatch)
function timerBox(r) {
  const tm = r.p.timer; if (!tm || r.st !== 'active' || !r.dueToday || r.linked || r.quit || r.today) return '';
  const run = runOf(r.id); if (!run) return bigBtn('timer.go|' + r.id, tm.min ? `Start ${tm.min} min timer` : 'Start the stopwatch', 'btn--secondary', 'timer');
  wake(); const up = finished(run);
  return `<div class="pl-timer"><span class="grow"><b class="pl-clock" role="timer" aria-label="${run.min ? 'Time left' : 'Time so far'}" data-timer-clock="${esc(r.id)}">${readText(run)}</b><small>${run.min ? (up ? 'Time is up' : 'Left of ' + run.min + ' min') : 'Stopwatch'}</small></span>${run.min ? '' : btn('timer.done|' + r.id, 'Done', 'btn--primary', 'check')}${btn('timer.stop|' + r.id, 'Stop', 'btn--neutral', 'x')}</div>`;
}

const pillFor = (r, m) => ({ active: `<span class="pill">Active · day ${dayNo(m, r)} of ${r.p.length}</span>`, kept: '<span class="pill pill--good">Kept</span>', failed: '<span class="pill pill--bad">Too many misses</span>', claimed: '<span class="pill pill--good">Prize claimed</span>' }[r.st]);
const dayNo = (m, r) => Math.max(1, Math.min(r.p.length, Math.round((Date.parse(m.b.today) - Date.parse(r.p.start)) / 864e5) + 1));
function bigCal(m, r) {
  const { pad, cells } = m.calendar(r);
  return `<div class="cal" role="group" aria-label="Every day of the pledge"><div class="cal-h">${WEEK.map((x) => `<span>${x.charAt(0)}</span>`).join('')}</div><div class="cal-g">${'<span class="pad"></span>'.repeat(pad)}${cells.map((c) => `<button type="button" class="cday ${c.cls}" data-act="p.day|${r.id}~${c.date}"${c.ok ? '' : ' disabled'} aria-label="${esc(dayName(c.date))}: ${c.state}"><span>${c.n}</span></button>`).join('')}</div></div>`;
}
// a "reach a weight" pledge shows where you are against the target (only the owner sees it)
function milestone(r) {
  const s = r.p.src, mt = r.p.meta; if (!s || s.type !== 'weightgoal' || !mt || mt.now == null || mt.first == null) return '';
  const t = Number(s.target), span = Math.abs(mt.first - t) || 1, v = s.dir === 'up' ? (mt.now - mt.first) / span : (mt.first - mt.now) / span;
  return `<div class="prize">${ic('target')}<div class="grow"><div class="meter-top"><b>Now ${esc(mt.now)} kg</b><span>Target ${esc(t)} kg</span></div>${meter(v)}</div></div>`;
}
const how = (m, r) => (r.linked ? `Ticks itself from ${m.srcName(r.p)}` : r.quit ? 'Kept unless you slip' : r.p.mode === 'perweek' ? `I tick it · ${r.p.perWeek} times a week` + (m.weekOf(r) ? ` · ${m.weekOf(r).met ? 'this week’s target is met' : m.weekOf(r).t + ' of ' + m.weekOf(r).q + ' this week'}` : '') : r.p.days.length === 7 ? 'I tick it · every day' : 'I tick it · ' + r.p.days.map((d) => WEEK[(d + 6) % 7]).join(', '));
export function ticket(m, D) {
  const r = m.row(D.id); if (!r) return { t: 'Pledge', b: '<p class="prose-2">This pledge is gone.</p>' };
  const c = r.c, pz = m.prizeOf(r), tgt = r.p.target;
  const slip = r.quit && r.dueToday, q = r.quit ? quitTally(r.v, m.b.today) : null;
  // a quit pledge with a cost set shows what it gave back (once; the streak cell above becomes the days since the last slip)
  const back = q && (q.money != null || q.minutes != null) ? `<div class="kv pl-back" style="--n:${q.money != null && q.minutes != null ? 2 : 1}">${q.money != null ? `<div><small>Saved</small><b>${esc(moneyText(q.money))}</b><small>so far</small></div>` : ''}${q.minutes != null ? `<div><small>Time back</small><b>${esc(minutesText(q.minutes))}</b><small>so far</small></div>` : ''}</div>` : '';
  const foot = r.st === 'kept' ? bigBtn('claim|' + r.id, 'Claim ' + esc(pz || 'it'), 'btn--primary', 'gift')
    : r.st === 'failed' || r.st === 'claimed' ? bigBtn('restart|' + r.id, 'Start over today', 'btn--primary', 'rotate-ccw')
    : r.linked || (!r.dueToday) ? '' : slip ? bigBtn('slip|' + r.id, r.v.slips && r.v.slips[m.b.today] ? 'Slip undone · tap to keep today' : 'I slipped today', 'btn--neutral', 'x')
    : tgt ? '' : r.today ? bigBtn('check|' + r.id, 'Checked in today · tap to undo', 'btn--neutral', 'check') : bigBtn('check|' + r.id, 'Check in today', 'btn--primary', 'check');
  const notes = Object.entries(r.p.notes || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 3), todayNote = (r.p.notes || {})[m.b.today] || '';
  const noteBox = !r.linked && r.dueToday && r.st === 'active' ? `<div class="numrow">${field('A note for today (optional)', `<input class="input" data-in="p.note" maxlength="200" value="${esc(D.note != null ? D.note : todayNote)}" placeholder="Add a line">`)}${btn('note|' + r.id, 'Save note', 'btn--secondary')}</div>` : '';
  const recent = notes.length ? group('Notes', `<div class="sbox">${notes.map(([d, t]) => `<div class="wl"><span class="grow"><b>${esc(dayName(d))}</b><small>${esc(t)}</small></span></div>`).join('')}</div>`) : '';
  const num = tgt && r.dueToday && !r.linked && r.st === 'active' ? `<div class="numrow"><label class="field"><span class="flabel">${esc(tgt.unit || 'Amount')} today${tgt.dir === 'down' ? ' (at most ' : ' (at least '}${tgt.value})</span><input class="input" inputmode="decimal" data-in="p.val" value="${esc(r.v.vals && r.v.vals[m.b.today] != null ? r.v.vals[m.b.today] : '')}"></label>${btn('val|' + r.id, 'Save', 'btn--primary')}</div>` : '';
  return { t: esc(r.p.title), sub: how(m, r), label: 'Pledge ' + esc(r.p.title),
    b: `<div class="wrow">${pillFor(r, m)}${r.p.why ? `<p class="why grow">“${esc(r.p.why)}”</p>` : ''}</div>` +
      `<div class="kv"><div><small>${q ? 'Since last slip' : 'Streak'}</small><b>${q ? q.since : c.streak}</b><small>days</small></div><div><small>Kept</small><b>${c.done}</b><small>of ${Math.max(1, c.totalDue - c.allowed)} needed</small></div><div><small>Missed</small><b>${c.missed}</b><small>${c.allowed} allowed</small></div><div><small>Left</small><b>${c.daysLeft}</b><small>of ${r.p.length} days</small></div></div>` +
      back + timerBox(r) + prize(m, r) + milestone(r) + num + moodRow(m, r) + proofRow(m, r) + noteBox +
      `<div class="sgroup"><h4>${r.p.mode === 'perweek' ? 'This week and before' : 'Every day'} <small>· ${r.linked ? 'filled in by ' + esc(m.srcName(r.p)) : r.quit ? 'tap a day to mark a slip' : 'tap a past day to tick or untick it'}</small></h4>${bigCal(m, r)}</div>` +
      recent + (r.st === 'kept' ? '<p class="prose-2">Kept: you have every tick you need. Claim the prize, then start a new round whenever you like.</p>' : '') +
      (r.st === 'active' && !r.dueToday ? '<p class="prose-2">Nothing due today: this pledge is resting.</p>' : '') +
      `<div class="sgroup"><h4>This pledge</h4><div class="sbox">${[['edit', 'Change it', 'pencil'], ['set', 'Reminders and rest days', 'bell'], ['partner', 'Partner', 'users'], ['miss', 'If I miss', 'target'], ['why', 'How it is going', 'chart-column']].map(([k, l, i]) => `<button type="button" class="wl rowlink" data-act="p.sheet|${k}~${r.id}">${ic(i)}<span class="grow">${l}</span>${ic('chevron-right', 'icon--s chev')}</button>`).join('')}</div></div>` +
      (r.st === 'active' ? `<div class="btnrow">${btn('card|' + r.id, 'Streak card', 'btn--neutral', 'share')}${btn('restart|' + r.id, 'Start over today', 'btn--neutral', 'rotate-ccw')}${btn('del|' + r.id, 'Delete', 'btn--neutral', 'trash-2')}</div>` : `<div class="btnrow">${btn('del|' + r.id, 'Delete', 'btn--neutral', 'trash-2')}</div>`),
    f: foot };
}
export function all(m) {
  const d = m.due(), rest = m.active().filter((r) => !r.dueToday), fin = m.finished(), earned = m.claimed();
  const grp = (h, list, o) => (list.length ? `<div class="sgroup"><h4>${h}</h4><div class="sbox">${list.map((r) => prow(m, r, { chev: true, ...(o || {}) })).join('')}</div></div>` : '');
  return { t: 'All pledges', sub: `${m.kept().length} of ${d.length} kept today · best streak ${plural(m.best(), 'day')}`,
    b: (m.rows().length ? '' : '<p class="prose-2">No pledges yet. Make one promise you can keep.</p>') + grp('Due today', d) + grp('Resting today', rest) + (fin.length ? `<div class="sgroup"><h4>Finished</h4>${moments(m, 0)}</div>` : '') +
      (earned.length ? `<details class="earned"><summary>Earned (${earned.length})${ic('chevron-down', 'icon--s')}</summary><div class="sbox">${earned.map((r) => `<div class="wl"><span class="ico-auto">${ic('gift')}</span><button type="button" class="tn" data-act="p.sheet|ticket~${r.id}"><span class="tt">${esc(r.p.title)}</span><small>Claimed${m.prizeOf(r) ? ': ' + esc(m.prizeOf(r)) : ''}</small></button>${ic('chevron-right', 'icon--s chev')}</div>`).join('')}</div></details>` : '') +
      `<div class="btnrow">${btn('new', 'New pledge', 'btn--primary', 'plus')}${btn('sheet|recap', 'Weekly recap', 'btn--secondary', 'chart-column')}${btn('sheet|more', 'More', 'btn--secondary', 'ellipsis')}</div>` };
}
