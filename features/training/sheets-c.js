// Sheets, part 3: Insights and History (past sessions, the merged volume chart, delete with a 7 second Undo).
import { histWeekKey, histWeekEnd, histPlural } from '../../engines/training/index.js';
import { ic, esc, btn } from './html.js';
import { spark } from './chart.js';
import { cardHTML, volumeHTML, buildCards } from './insights.js';

export function insights(m, D) {
  const cards = D.cards || [];
  return { t: 'Insights', sub: 'Plain advice from your last 8 weeks', b: cards.length ? `<div class="cards">${cards.map((c) => cardHTML(c, D.ins, D.open, D.volView)).join('')}</div>` : '<p class="wsub">Log a few sessions and advice shows up here.</p>', f: '' };
}
export function history(m, D) {
  const rows = D.hist || [], groups = [];
  rows.forEach((r) => { const k = histWeekKey(r.date); let g = groups[groups.length - 1]; if (!g || g.k !== k) { g = { k, rows: [] }; groups.push(g); } g.rows.push(r); });
  const list = groups.slice(0, 6).map((g) => `<p class="lh"><span>Week of ${g.k}</span><span>${histPlural(g.rows.length, 'session')}</span></p><ul class="list grp">${g.rows.map((r) => { const w = r.w, sets = (w.exercises || []).reduce((s, e) => s + (e.sets || []).length, 0), mins = w.sessionDurationSec ? Math.round(w.sessionDurationSec / 60) + ' min · ' : '';
    return `<li class="row"><span class="row-text"><span class="row-title">${esc(w.day || '')} · ${r.date}</span><span class="row-sub">${mins}${histPlural((w.exercises || []).length, 'exercise')} · ${histPlural(sets, 'set')}</span></span><button type="button" class="icon-btn" data-act="t.hist.del|${esc(r.rowId)}" aria-label="Delete the ${esc(w.day || '')} workout on ${r.date}">${ic('trash-2', 'icon--s')}</button></li>`; }).join('')}</ul>`).join('');
  const an = D.an, wt = an ? an.weightTrend.slice(-12).map((p) => ({ label: p.x.slice(5), v: Math.round(p.y * 10) / 10 })) : [];
  const totals = an ? `<p class="wsub">${an.totals.workouts} workouts · ${an.totals.sets} sets · ${an.totals.days} check-ins</p>` : '';
  const trend = wt.length > 1 ? `<p class="lh">Weight trend</p><div class="chart">${spark(wt, { label: 'Weight over your last check-ins' })}</div>` : '';
  return { t: 'History', sub: 'What you lifted, and past sessions', b: `${totals}${trend}<p class="lh">Volume</p>${D.ins ? volumeHTML(D.ins, D.volView) : ''}<p class="lh">Sessions</p>${list || '<p class="wsub">No sessions yet.</p>'}`, f: '' };
}
