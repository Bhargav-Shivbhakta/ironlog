// DUP-3: merge Schedule's older chore list into the household chores (one chore, one completion record each; nothing counted twice).
// Old Schedule list per person: [{id, title, weekdays: [0-6], rotates?, rotateStart?, shared?}] and its log {'oldId:YYYY-MM-DD': {done, by, at}}.
// A household chore may already link to an old one (links: [{profile, scheduleChoreId}]); the same words in both lists also match (as the live "Link" suggestion does).
// The plan is pure data; the engine applies it and keeps the token, and `undoToken` says how to put everything back.
import { daysBetween } from '../time/civil.js';

export const normalizeName = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const sameChore = (h, c) => (h.choreId ? h.choreId === c.id : h.task === c.name);
const wd = (a) => (a || []).slice().sort((x, y) => x - y);
const slug = (s) => normalizeName(s).slice(0, 24) || 'chore';
const nameMatch = (a, b) => { const x = normalizeName(a), y = normalizeName(b); return !!x && !!y && (x === y || x.indexOf(y) !== -1 || y.indexOf(x) !== -1); };

// Whose turn on a date for an old rotating chore: alternating weeks from rotateStart (Schedule's whoseTurn), people in order.
export function oldTurn(old, date, people) {
  const weeks = Math.floor(daysBetween(old.rotateStart || '2026-01-01', date) / 7);
  return people[((weeks % 2) + 2) % 2];
}

// input: {chores, history, schedule: {Person: {chores: [], log: {}}}, people: [A, B], today}
export function planMerge({ chores, history, schedule, people, today }) {
  const out = { created: [], linkAdds: [], completions: [], lastCompleted: {}, matched: [], skippedDuplicates: 0, unreadable: 0 };
  const groups = new Map();
  for (const profile of Object.keys(schedule)) for (const old of (schedule[profile].chores || [])) {
    if (!old || !old.id || !(old.title || old.name)) { out.unreadable++; continue; }
    const title = old.title || old.name, key = normalizeName(title) + '|' + wd(old.weekdays || old.days).join(',');
    (groups.get(key) || groups.set(key, { title, members: [] }).get(key)).members.push({ profile, old });
  }
  const known = chores.slice();      // household chores plus the ones this plan creates
  const have = (c, date) => history.some((h) => !h.kind && h.date === date && sameChore(h, c)) || out.completions.some((h) => h.date === date && h.choreId === c.id);
  for (const [, g] of groups) {
    let hc = known.find((c) => (c.links || []).some((l) => g.members.some((m) => m.profile === l.profile && m.old.id === l.scheduleChoreId)));
    if (!hc) hc = known.find((c) => nameMatch(c.name, g.title) && g.members.some((m) => (c.assignedTo || []).indexOf(m.profile) !== -1));
    if (hc) out.matched.push({ choreId: hc.id, title: g.title });
    else {
      const first = g.members[0].old, profiles = [...new Set(g.members.map((m) => m.profile))];
      const both = first.shared || g.members.some((m) => m.old.shared);
      const assigned = both ? people.slice() : profiles;
      hc = { id: 'merged-' + slug(g.title) + '-' + wd(first.weekdays || first.days).join(''), name: g.title, freqType: 'specificDays', days: wd(first.weekdays || first.days), assignedTo: assigned.slice(), lastCompleted: null, notes: null, source: 'schedule-merge' };
      if (first.rotates && people.length > 1) { hc.rotationEnabled = true; hc.rotationMembers = people.slice(); hc.assignedTo = [oldTurn(first, today, people)]; hc.rotationIndex = people.indexOf(hc.assignedTo[0]); }
      out.created.push(hc); known.push(hc);
    }
    for (const m of g.members) {
      if (!(hc.links || []).some((l) => l.profile === m.profile && l.scheduleChoreId === m.old.id) && !out.linkAdds.some((l) => l.choreId === hc.id && l.profile === m.profile && l.scheduleChoreId === m.old.id)) out.linkAdds.push({ choreId: hc.id, profile: m.profile, scheduleChoreId: m.old.id });
      const log = schedule[m.profile].log || {};
      for (const k of Object.keys(log).sort()) {
        const i = k.lastIndexOf(':'); if (i < 0 || k.slice(0, i) !== m.old.id || !log[k] || log[k].done === false) continue;
        const date = k.slice(i + 1);
        if (have(hc, date)) { out.skippedDuplicates++; continue; }
        const by = log[k].by || m.profile;
        out.completions.push({ id: 'merge-' + hc.id + '-' + date, choreId: hc.id, date, task: hc.name, by, doers: [by], rating: null, notes: null, recordedBy: by, source: 'schedule-merge' });
        const cur = out.lastCompleted[hc.id] !== undefined ? out.lastCompleted[hc.id] : hc.lastCompleted;
        if (!cur || date > cur) out.lastCompleted[hc.id] = date;
      }
    }
  }
  out.summary = { chores: groups.size, matched: out.matched.length, created: out.created.length, completions: out.completions.length, skippedDuplicates: out.skippedDuplicates };
  return out;
}
// what to undo: the created chores, the added links, the added completions, and each lastCompleted as it was
export function undoToken(plan, chores) {
  return { created: plan.created.map((c) => c.id), linkAdds: plan.linkAdds, completions: plan.completions.map((h) => h.id),
    lastBefore: Object.fromEntries(Object.keys(plan.lastCompleted).filter((id) => !plan.created.some((c) => c.id === id)).map((id) => [id, (chores.find((c) => c.id === id) || {}).lastCompleted || null])) };
}
// the same chore twice in a list (same words, same days or frequency, overlapping people): the groups to review
export function findDuplicates(chores) {
  const by = new Map();
  for (const c of chores) { const k = normalizeName(c.name) + '|' + c.freqType + '|' + (c.freqType === 'specificDays' ? wd(c.days).join(',') : c.freqDays || ''); (by.get(k) || by.set(k, []).get(k)).push(c.id); }
  return [...by.values()].filter((v) => v.length > 1);
}
