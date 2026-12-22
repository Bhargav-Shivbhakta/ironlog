// Sheets, part 3: Insights and History (past sessions, the merged volume chart, delete with a 7 second Undo).
import { histWeekKey, histWeekEnd, histPlural } from '../../engines/training/index.js';
import { ic, esc, btn, dfmt, fmtN } from './html.js';
import { spark } from './chart.js';
import { cardHTML, volumeHTML, buildCards } from './insights.js';

export function insights(m, D) {
  const cards = D.cards || [];
  return { t: 'Insights', sub: 'Plain advice from your last 8 weeks', b: cards.length ? `<div class="cards">${cards.map((c) => cardHTML(c, D.ins, D.open, D.volView)).join('')}</div>` : '<p class="wsub">Log a few sessions and advice shows up here.</p>', f: '' };
}
export function history(m, D) {
  const rows = D.hist || [], groups = [];
  rows.forEach((r) => { const k = histWeekKey(r.date); let g = groups[groups.length - 1]; if (!g || g.k !== k) { g = { k, rows: [] }; groups.push(g); } g.rows.push(r); });
  const list = groups.slice(0, 6).map((g) => `<p class="lh"><span>Week of ${dfmt(g.k)}</span><span>${histPlural(g.rows.length, 'session')}</span></p><ul class="list grp">${g.rows.map((r) => { const w = r.w, sets = (w.exercises || []).reduce((s, e) => s + (e.sets || []).length, 0), mins = w.sessionDurationSec ? Math.round(w.sessionDurationSec / 60) + ' min · ' : '';
    return `<li class="row"><span class="row-text"><span class="row-title">${esc(w.day || '')} · ${dfmt(r.date)}</span><span class="row-sub">${mins}${histPlural((w.exercises || []).length, 'exercise')} · ${histPlural(sets, 'set')}</span></span><button type="button" class="icon-btn" data-act="t.hist.del|${esc(r.rowId)}" aria-label="Delete the ${esc(w.day || '')} workout on ${dfmt(r.date)}">${ic('trash-2', 'icon--s')}</button></li>`; }).join('')}</ul>`).join('');
  const an = D.an, wt = an ? an.weightTrend.slice(-12).map((p) => ({ label: dfmt(p.x).slice(4), v: Math.round(p.y * 10) / 10 })) : [];
  // sets lifted per muscle group in the last 7 days, and groups trained two days running (TRN-165)
  const rec = D.rec, groupsM = rec ? Object.keys(rec.days).filter((g) => g !== 'Other').sort((a, b) => rec.vol[b] - rec.vol[a]) : [], top = Math.max(1, ...groupsM.map((g) => rec.vol[g]));
  const twice = new Set(rec ? rec.backToBack.flatMap((x) => x.groups) : []);
  const recovery = groupsM.length ? `<p class="lh">Muscle recovery, 7 days</p><div class="grp">${groupsM.map((g) => `<div class="meter"><div class="meter-top"><b>${g}</b><span>${fmtN(rec.vol[g])} kg · ${histPlural(rec.days[g].length, 'day')}${twice.has(g) ? ' · 2 in a row' : ''}</span></div><div class="bar"><span style="--v:${Math.round((rec.vol[g] / top) * 100)}%"></span></div></div>`).join('')}</div>` : '';
  const other = (table, title, rowsT, text) => (rowsT && rowsT.length ? `<p class="lh">${title}</p><ul class="list grp">${rowsT.slice(0, 10).map((r) => `<li class="row"><span class="row-text"><span class="row-title">${dfmt(r.date)}</span><span class="row-sub">${esc(text(r))}</span></span><button type="button" class="icon-btn" data-act="t.hist.rm|${table}|${esc(r.rowId)}" aria-label="Delete the ${title.toLowerCase().replace(/s$/, '')} of ${dfmt(r.date)}">${ic('trash-2', 'icon--s')}</button></li>`).join('')}</ul>` : '');
  const checks = other('daily', 'Check-ins', D.histDaily, (r) => [r.doc.data.weight && r.doc.data.weight + ' kg', r.doc.data.sleep && r.doc.data.sleep + ' h sleep', r.doc.data.steps && fmtN(r.doc.data.steps) + ' steps'].filter(Boolean).join(' · '));
  const cardios = other('cardio', 'Cardio', D.histCardio, (r) => [r.e.machine, r.e.duration && r.e.duration + ' min'].filter(Boolean).join(' · '));
  const totals = an ? `<p class="wsub">${an.totals.workouts} workouts · ${an.totals.sets} sets · ${an.totals.days} check-ins</p>` : '';
  const trend = wt.length > 1 ? `<p class="lh">Weight trend</p><div class="chart">${spark(wt, { label: 'Weight over your last check-ins' })}</div>` : '';
  return { t: 'History', sub: 'What you lifted, and past sessions', b: `${totals}${trend}<p class="lh">Volume</p>${D.ins ? volumeHTML(D.ins, D.volView) : ''}${recovery}<p class="lh">Sessions</p>${list || '<p class="wsub">No sessions yet.</p>'}${checks}${cardios}`, f: '' };
}
