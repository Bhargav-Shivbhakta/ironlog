// The view model: everything the views read, in one object per draw. 
import * as LST from '../../engines/notes/list.js';
import { dueShort } from '../../engines/notes/dates.js';
import { COLORS } from '../../engines/notes/config.js';

export const COLS = [['', 'No colour', 'var(--color-fill)', 'var(--color-line-strong)', ''], ...[['yellow', 'Yellow'], ['diet', 'Peach'], ['skin', 'Pink'], ['schedule', 'Lilac'], ['clock', 'Sky'], ['grocery', 'Mint'], ['sand', 'Sand'], ['grey', 'Grey']].map(([k, label]) => { const t = { diet: 'peach', skin: 'pink', schedule: 'lilac', clock: 'sky', grocery: 'mint' }[k] || k; return [k, label, `var(--note-${t}-bg)`, `var(--note-${t}-edge)`, t]; })];   // [stored value, name, card, dot and ring, Post-it token]; the five older stored values keep their keys
void COLORS;
export const colOf = (L) => COLS.find((x) => x[0] === (L.col || '')) || COLS[0];
export const kidsOf = (L, id) => L.items.filter((x) => x.parent === id);
export const mixed = (L, it) => { const k = kidsOf(L, it.id); return k.length && !it.done && k.some((x) => x.done); };
export const counts = (L) => { const p = LST.prog(L.items); return { n: p.n, d: p.d, left: p.n - p.d, ticked: L.items.filter((x) => x.done).length, pct: p.pct }; };
export const nextUndone = (L) => LST.nextUndone(L.items);
export function summary(L, today) { if (L.locked) return L.sealed ? 'Locked' : 'Locked · open'; const due = L.due ? ' · due ' + dueShort(L.due, today) : ''; if (L.kind === 'note') return (L.share === 'both' ? 'Shared note' : 'Note') + due; const c = counts(L); return (!c.n ? 'No items yet' : c.left ? c.left + ' left' : 'All ticked') + due; }
export async function buildModel(engine, UI) {
  const today = engine.today(), people = engine.people(), me = engine.meId(), st = engine.settings(), all = [];
  const row = async (h) => {
    const v = h.locked ? await engine.view(h.id) : null, items = h.locked ? (v.items || []) : engine.itemsOf(h.id).slice();
    return { id: h.id, n: h.locked ? v.title : h.title, kind: h.type === 'note' ? 'note' : 'check', pin: !!h.pin, share: h.space === 'me' ? 'me' : 'both', space: h.space, due: h.due || '', rem: h.due ? h.remind : 'off', col: h.color || '', ago: engine.agoOf(h.id), rec: h.locked ? v : h, html: h.locked ? (v.html || '') : h.html || '', items, tags: h.tags || [], locked: !!h.locked, sealed: !!(v && v.sealed), shopping: !!h.shopping, autoSort: !!h.autoSort, hide: h.hide, reset: engine.resetText(h.id), att: (h.attachments || []).length, canWrite: engine.canWrite(h.id), role: engine.roleOf(h.id), archived: !!h.archived };
  };
  for (const h of engine.ordered(st.sort, st.pinFirst !== false)) all.push(await row(h));
  // Switch person: the household's lists plus what the other person lets you see of theirs (view; ticks only with edit access)
  const who = st.switchPerson && UI.who && people.some((p) => p.id === UI.who && p.id !== me) ? UI.who : null; if (!who) UI.who = null;
  const theirs = who ? (await engine.theirLists(who)).map((h) => ({ id: h.id, n: h.title, kind: h.type === 'note' ? 'note' : 'check', pin: !!h.pin, share: 'me', space: 'theirs', due: h.due || '', rem: 'off', col: h.color || '', ago: '', html: h.html || '', items: h.items, tags: h.tags || [], locked: false, sealed: false, shopping: !!h.shopping, autoSort: false, hide: h.hide, reset: '', att: 0, canWrite: false, canTick: h.canEdit, theirs: who })) : [];
  const seen = who ? [...theirs, ...all.filter((x) => x.space === 'household')] : all;
  const by = new Map([...all, ...theirs].map((x) => [x.id, x])), out = st.show === 'all' ? seen : seen.filter((x) => (x.kind === 'note') === (st.show === 'notes'));
  const cur = out.find((x) => x.id === UI.cur) || out[0] || null; if (cur) UI.cur = cur.id;
  // an archived list that was opened from the Archive tab: readable by the sheet, never on the widget
  const p = UI.peek && !by.has(UI.peek) && engine.headOf(UI.peek); if (p && p.archived && !p.deleted) by.set(p.id, await row(p));
  return { engine, today, people, me, who, switchOn: !!st.switchPerson && people.some((p) => p.id !== me), lists: out, by, cur, UI, counts: engine.counts(), due: engine.dueNow(), nameOf: (id) => (people.find((p) => p.id === id) || {}).name || '', initial: (id) => ((people.find((p) => p.id === id) || {}).name || '?').slice(0, 1).toUpperCase(), partner: people.find((p) => p.id !== me) || null };
}
