// Recents for the log sheet: the single foods logged lately (newest first), from the diary the engine loaded. Pure.
export function recents(S, pid, n = 6) {
  const seen = new Set(), out = [];
  const rows = (S.diary || []).filter((e) => e.profileId === pid && !e.replaced && !e.recipeId && !e.mealId && e.detail !== 'Quick add' && (e.consumption || []).length === 1)
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1));
  for (const e of rows) { const id = e.consumption[0].foodId; if (seen.has(id) || !(S.foods || []).some((f) => f.id === id)) continue; seen.add(id); out.push(id); if (out.length >= n) break; }
  return out;
}
export const savedMeals = (S, pid) => (S.recipes || []).filter((r) => !r.profileId || r.profileId === pid).filter((r) => (r.items || []).length && !r.group && !(r.batch && r.batch.on));
