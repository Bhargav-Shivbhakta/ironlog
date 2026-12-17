// Small suggestions that save typing: who to give it to (T-18), which Schedule block it belongs in (T-21), what you add most. Rules only.
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('a an the to for of and or in on at my our with from by up out do get'.split(' '));
const words = (s) => norm(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w));
// from past hand-overs: tasks with the same title (or the same first keyword) that were given to someone. null under 2 hand-overs or under 60%.
export function suggestOwner(tasks, title, me) {
  const key = norm(title), kw = words(title)[0]; if (!key) return null;
  const past = tasks.filter((t) => !t.deleted && (t.assignees || []).length && (norm(t.title) === key || (kw && words(t.title)[0] === kw)));
  if (past.length < 2) return null;
  const n = {}; for (const t of past) for (const a of t.assignees) n[a] = (n[a] || 0) + 1;
  const [who, c] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return c / past.length >= 0.6 && c >= 2 ? { who, count: c, of: past.length, mine: who === me } : null;
}
// the block whose name shares a word with the task ("Pick up the dry cleaning" -> "Errands"? no: only name words; "Deep work report" -> "Deep work")
export function suggestBlock(blocks, task) {
  const tw = new Set(words(task.title + ' ' + (task.tags || []).join(' '))); let best = null, bn = 0;
  for (const b of blocks) { const label = b.label || b.name || b; const n = words(label).filter((w) => tw.has(w)).length; if (n > bn) { bn = n; best = b; } }
  return best;
}
// "Often" chips for the add field: what you add most, with its usual day (live often(), shown as a phrase)
export const oftenText = (o, dayName) => o.title + (o.wd != null ? ' on ' + dayName(o.wd) : '');
