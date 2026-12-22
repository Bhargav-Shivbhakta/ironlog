// The automatic daily plan (Sweepy): no asking. Today's due chores, one list per person, overdue first, short before long, up to a budget of minutes each.
// Pure, over the board's rows ({id, name, room, who, minutes, status}). Nothing is written and no rotation changes: it only suggests an order.
export const BUDGETS = [15, 30, 45, 60];
export function dailyPlan(rows, people, budget = 30) {
  const due = rows.filter((r) => r.status === 'overdue' || r.status === 'today').sort((a, b) => (a.status === 'overdue' ? 0 : 1) - (b.status === 'overdue' ? 0 : 1) || a.minutes - b.minutes || a.name.localeCompare(b.name));
  const lists = new Map(people.map((p) => [p, { who: p, tasks: [], minutes: 0, later: [] }]));
  const give = (l, r) => { if (!l.tasks.length || l.minutes + r.minutes <= budget) { l.tasks.push(r); l.minutes += r.minutes; } else l.later.push(r); };   // at least one, however long
  due.filter((r) => lists.has(r.who)).forEach((r) => give(lists.get(r.who), r));
  due.filter((r) => !lists.has(r.who)).forEach((r) => { const l = [...lists.values()].sort((a, b) => a.minutes - b.minutes)[0]; if (l) give(l, r); });   // nobody's chore goes to the lightest day
  return [...lists.values()];
}
