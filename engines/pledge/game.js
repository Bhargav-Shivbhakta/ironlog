// Levels and badges, kept calm: counted from the ticks already there, nothing to spend, nothing lost on a miss. Pure.
export const BADGES = [
  ['first', 'First tick', (s) => s.ticks >= 1], ['week', 'A week in a row', (s) => s.best >= 7], ['month', '30 days in a row', (s) => s.best >= 30],
  ['kept', 'First pledge kept', (s) => s.kept >= 1], ['hundred', '100 ticks', (s) => s.ticks >= 100], ['back', 'Back after a miss', (s) => s.comebacks >= 1], ['three', 'Three pledges at once', (s) => s.active >= 3],
];
export const levelFor = (ticks) => Math.floor(Math.sqrt(ticks / 8)) + 1;                  // 8, 32, 72, 128 ... ticks
export const ticksFor = (level) => 8 * (level - 1) ** 2;
// rows: [{log: {date: 1}, best, streak, status, active}]
export function progress(rows) {
  const ticks = rows.reduce((n, r) => n + Object.keys(r.log || {}).length, 0);
  const comebacks = rows.filter((r) => { const d = Object.keys(r.log || {}).sort(); return d.some((x, i) => i && (Date.parse(x) - Date.parse(d[i - 1])) / 864e5 > 1); }).length;
  const s = { ticks, comebacks, best: Math.max(0, ...rows.map((r) => r.best || r.streak || 0)), kept: rows.filter((r) => r.status === 'earned' || r.status === 'claimed').length, active: rows.filter((r) => r.active).length };
  const level = levelFor(ticks);
  return { ...s, level, toNext: ticksFor(level + 1) - ticks, badges: BADGES.map(([id, label, got]) => ({ id, label, earned: got(s) })) };
}
