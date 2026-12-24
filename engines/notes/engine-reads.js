// Reads: what a screen shows. Nothing here writes.
import * as LST from './list.js';
import * as M from './model.js';
import { dueShort, dueInfo, dueLong, ago, duePresets, msOf } from './dates.js';
import { sortNotes, countTags, folders, backlinks, linksIn, resolveLink, splitLink, headingsIn, hasHeading } from './tags.js';
import { search } from './search.js';
import { groupBy } from './sectiongroup.js';
import { SEC } from './lazies.js';
import { DEFAULT_SECTIONS, LIM } from './config.js';
import { htmlToText, noteLines, firstLine } from './text.js';
import { describeRule } from './reset.js';

export function createReads(c, api) {
  const { S, head, itemsOf, liveHeads, today, nowMs, me } = c;
  const pinned = (h) => !!h.pin;
  const visible = () => liveHeads().filter((h) => !h.template && !h.archived);
  const A = {
    heads: () => visible(), headOf: (id) => head(id),
    // the lists for the widget: pinned first, then by the order the person chose (sort 'edit' = last changed)
    ordered: (how = 'edit', pinFirst = true) => { const at = new Map(), edited = (h) => { let v = at.get(h.id); if (v === undefined) at.set(h.id, (v = c.lastEdit(h).at)); return v; }; return sortNotes(visible(), how, pinFirst, pinned, (h) => h.order || msOf(h.createdAt) || h._at || 0, edited); },
    recents: () => (S.settings.recents || []).map(head).filter((h) => h && !h.deleted && !h.archived),
    summaryOf: (id) => { const h = head(id); return h ? M.summary(h, h.locked ? [] : itemsOf(id), today(), dueShort) : ''; },
    progress: (id) => LST.prog(itemsOf(id)),
    due: (id) => { const h = head(id); return h && h.due ? dueInfo(h.due, today()) : null; }, dueLong: (k) => dueLong(k, today()), duePresets: () => duePresets(today()),
    agoOf: (id) => { const e = c.lastEdit(head(id)); if (!e.at) return ''; const nm = e.by === me() ? 'you' : (c.people().find((p) => p.id === e.by) || {}).name; return (nm ? 'Edited by ' + nm + ' · ' : '') + ago(e.at, nowMs()); },
    // what a voice assistant reads out for a list (CHK-102): the name, how many are left, the first few
    speak: (id) => { const h = head(id); if (!h || h.locked) return h ? 'That list is locked.' : ''; if (h.type === 'note') return h.title + '. ' + htmlToText(h.html).slice(0, 300); const left = LST.nextUndone(itemsOf(id)); return h.title + ': ' + (left.length ? left.length + ' left: ' + left.slice(0, 6).map((i) => i.t).join(', ') + (left.length > 6 ? ' and more' : '') : 'all done') + '.'; },
    // rows of a list as the screen draws them: [{kind:'section', name} | {kind:'item', item, kids}] with hidden/sunk ticks per the list's setting, and sections when autoSort is on
    rowsOf: (id) => { const h = head(id); if (!h || h.type !== 'list') return []; const items = h.locked ? c.lockedItemsOf(h) : itemsOf(id), mode = h.hide || 'sink';
      if (!h.autoSort) return LST.rows(items, mode).map((r) => ({ kind: 'item', ...r })); const open = items.filter((i) => !i.done), done = items.filter((i) => i.done); const out = [];
      for (const g of groupBy(open, h.sections && h.sections.length ? h.sections : DEFAULT_SECTIONS, S.settings.learnedSections || {}, SEC.sync() && SEC.sync().sectionOf)) { out.push({ kind: 'section', name: g.section, n: g.items.length }); for (const it of g.items) out.push({ kind: 'item', item: it }); }
      if (mode !== 'hide') for (const it of done) out.push({ kind: 'item', item: it }); return out; },
    hiddenCount: (id) => { const h = head(id); return h ? LST.hiddenCount(itemsOf(id), h.hide) : 0; },
    allTicked: (id) => { const p = LST.prog(itemsOf(id)); return p.n > 0 && p.d === p.n; },
    noteLines: (id) => { const h = head(id); return h && h.type === 'note' && !h.locked ? noteLines(h.html) : []; },
    preview: (id) => { const h = head(id); if (!h) return ''; if (h.locked) return 'Locked'; return h.type === 'note' ? firstLine(h.html, 120) : itemsOf(id).filter((i) => !i.done).slice(0, 3).map((i) => i.t).join(' · '); },
    resetText: (id) => { const h = head(id); return h && h.reset ? describeRule(h.reset) : ''; },
    // ---- search across notes, lists and tasks (locked notes are never in the index) ----
    search: (q, o = {}) => (String(q || '').trim() ? search(c.idx, q, { limit: o.limit || 30, kinds: o.kinds || null, titleOf: Object.fromEntries(liveHeads().map((h) => [h.id, h.title])) }) : []),
    tags: () => countTags(visible()), folders: () => folders(visible()), byTag: (tag) => visible().filter((h) => h.tags.some((t) => t === tag || t.startsWith(tag + '/'))),
    backlinks: (id) => { const h = head(id); return h && !h.locked ? backlinks(visible(), h) : []; }, links: (id) => { const h = head(id); return h && !h.locked ? linksIn(h.html).map((t) => { const s = splitLink(t), to = resolveLink(visible(), t); return { title: s.title, heading: s.heading, raw: t, to: to ? to.id : null, found: !s.heading || (!!to && hasHeading(to.html, s.heading)) }; }) : []; },
    headings: (id) => { const h = head(id); return h && !h.locked && h.type === 'note' ? headingsIn(h.html) : []; },
    counts: () => { const v = visible(); return { lists: v.filter((h) => h.type === 'list').length, notes: v.filter((h) => h.type === 'note').length, archived: liveHeads().filter((h) => h.archived && !h.template).length, bin: api.bin().length, locked: v.filter((h) => h.locked).length }; },
    // input for the Insights engine (engines/insights K5 reads kind `notes`, so heads are handed in that shape)
    insightsInput: () => ({ notes: visible().filter((h) => h.type === 'note').map((h) => ({ id: h.id, pin: !!h.pin, deleted: false })) }),
    nowMs, meId: () => me(), people: () => c.people(), lim: LIM, today,
    setSettings: (f) => c.settingsSave(f),
    htmlText: htmlToText,
  };
  return A;
}
