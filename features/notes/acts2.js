// The handlers for the folders, links, AI helper, report and block sheets, and the suggestion chips (a tag for a note, a person for an item).
import { toast } from '../../core/ui/toast.js';
import { htmlToText } from '../../engines/notes/text.js';
import { REASONS } from './sheets3.js';
import { esc } from './html2.js';
const P = (v) => String(v).split('|');
export function makeActs2(ctx) {
  const E = ctx.engine, show = (t, s) => ctx.show(t, s), sh = () => ctx.sheet(), textOf = (h) => (h.type === 'note' ? htmlToText(h.html) : E.itemsOf(h.id).map((i) => i.t).join('\n'));
  const here = (type, id) => { const S = sh(); return S && S.type === type && S.id === id; };
  const A = {
    'nt.folder': (v) => show('folders', { open: sh() && sh().open === v ? v.slice(0, Math.max(0, v.lastIndexOf('/'))) : v }),
    'nt.mklink': async (v) => { const [id, ...rest] = P(v), title = rest.join('|'), r = await ctx.run(E.newList({ title, type: 'note' }), { noSheet: true }); if (r) await show('links', { id }); },
    'nt.summarise': async (v) => { await show('ai', { id: v, mode: 'summary', res: null }); const h = E.head(v), res = await E.summarise(v); void h; if (here('ai', v)) await show('ai', { id: v, mode: 'summary', res }); },
    'nt.sumadd': async () => { const S = sh(), h = E.head(S.id); if (!h || !S.res || !S.res.ok) return; const r = await ctx.run(E.setHtml(S.id, '<div><b>Summary:</b> ' + esc(S.res.summary) + '</div>' + (h.html || '')), { noSheet: true }); if (r) await show('note', { id: S.id }); },
    'nt.structure': async (v) => { const h = E.head(v); if (!h) return; await show('ai', { id: v, mode: 'tidy', res: null }); const res = await E.structureText(textOf(h), v); if (here('ai', v)) await show('ai', { id: v, mode: 'tidy', res }); },
    'nt.aikeep': (v, t) => { const S = sh(), x = S && S.res && S.res.items && S.res.items[+v]; if (x) x.keep = t.checked; },
    'nt.aiaccept': async () => { const S = sh(), h = E.head(S.id); if (!S.res || !S.res.ok) return; const isNote = h.type === 'note', r = await ctx.run(E.acceptProposal(S.res, isNote ? { title: S.res.title || h.title } : { into: S.id }), { noSheet: true });
      if (!r) return show('note', { id: S.id }); const id = isNote ? r.ids.find((x) => E.head(x) && E.head(x).type === 'list') : S.id; await show('note', { id: id || S.id }); },
    'nt.reportwhy': (v) => show('report', { id: sh().id, why: v, blocked: sh().blocked, msg: sh().msg }),
    'nt.reportgo': async (v, t) => { const S = sh(), note = (t.querySelector('[name="note"]') || {}).value || '', why = S.why || REASONS[0][0], r = await E.report(v, why, note);
      await show('report', { id: v, why, blocked: S.blocked, msg: r.ok ? 'Thank you. We will take a look.' : r.message }); },
    'nt.blockgo': async (v) => { const S = sh(), r = await E.block(v); await show('report', { id: S.id, why: S.why, msg: r.ok ? 'Blocked.' : r.message, blocked: r.ok ? v : null }); },
    'nt.unblockgo': async (v) => { const S = sh(), r = await E.unblock(v); await show('report', { id: S.id, why: S.why, msg: r.ok ? 'Unblocked.' : r.message, blocked: r.ok ? null : v }); },
    // "Ask me": a person for the item just added; "Do it" mode already did it in the engine
    'nt.whogive': async (v) => { const [l, i, w] = P(v); const S = sh(); await ctx.run(E.assign(l, i, w), { noSheet: true }); if (S) await show('note', { ...S, whoSug: null }); },
    'nt.whono': () => show('note', { ...sh(), whoSug: null }),
  };
  // chips under the add box: who usually does this item (NOTES-WHO, Ask me)
  ctx.whoAfterAdd = (listId, text) => { const L = ctx.V().by.get(listId); if (!L || L.space === 'me' || E.autoMode('NOTES-WHO') !== 'ask') return null; const w = E.suggestWho(listId, text); if (!w) return null;
    const it = E.itemsOf(listId).filter((i) => i.t === String(text).trim()).pop(); if (!it || it.assignee) return null; const nm = w.isMe ? 'you' : (ctx.V().nameOf(w.who) || 'them'); return { list: listId, item: it.id, who: w.who, name: nm, text: it.t }; };
  // "Do it": a note with no tags gets the best idea once per session, with an Undo in the toast
  const tagged = new Set();
  ctx.autoTag = async (id) => { const h = E.head(id); if (!h || tagged.has(id) || (h.tags || []).length || E.autoMode('NOTES-TAG') !== 'do') return; tagged.add(id); const s = E.suggestTags(id); if (s.length) await ctx.run(E.addTag(id, s[0]), { noSheet: true }); };
  void toast;
  return A;
}
