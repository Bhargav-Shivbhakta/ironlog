// The year so far, and the run of low days (a plain note, no health claim).
export function recap(days, goalOf) {
  let ml = 0, logged = 0, hit = 0, best = 0, run = 0, prev = null; const by = new Map();
  for (const d of [...days].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const t = d.totalMl || 0; if (!t) continue; ml += t; logged++;
    const ok = t >= goalOf(d), next = prev && Date.parse(d.date) - Date.parse(prev) === 86400000; if (ok) { hit++; run = next && run ? run + 1 : 1; best = Math.max(best, run); } else run = 0; prev = d.date;
    for (const s of d.sips || []) { const n = s.name || 'Water'; by.set(n, (by.get(n) || 0) + (s.vol || s.ml)); }
  }
  return { ml, logged, hit, best, drinks: [...by].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, vol]) => ({ name, vol })) };
}
// rows oldest first, today last: how many full days before today, in a row, stayed under half the goal (only after something was logged before them)
export function lowRun(rows) {
  let n = 0, i = rows.length - 2; while (i >= 0 && rows[i].pct < 50) { n++; i--; }
  return i >= 0 ? n : 0;
}
