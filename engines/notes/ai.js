// The AI door for Notes (functions/README.md `aiRun {task, input}` -> `{source: 'ai'|'rules', result, fallback?}`). Everything is a PROPOSAL the person confirms; nothing is added silently.
// Never sent: locked notes (their text is encrypted), names, other people's data. The server tasks below are the contract the server builder implements (README "Server contract").
//   notes.readImage    {image:{mediaType, data}, hint:'list'|'note'|'sticker'}   -> {kind:'list'|'note', title, items:[{t, parent?, section?}], text, confidence 0..1}
//   notes.structure    {text}                                                    -> {title, items:[{t, section?}], tags[]}
//   notes.sections     {items:[text], sections:[name]}                           -> {assign:[{t, section}]}
//   notes.splitItems   {text}                                                    -> {target?, items:[text]}
//   notes.tags         {title, text, known:[tag]}                                -> {tags[]}
//   notes.summarise    {text}                                                    -> {summary, bullets[]}
import { ask, fail, FALLBACKS } from './adapters.js';
import { dumpToItems } from './capture.js';
import { sectionOf } from './sections.js';
import { suggestTags } from './tags.js';
import { LIM } from './config.js';

const S = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);
export const TASKS = ['notes.readImage', 'notes.structure', 'notes.sections', 'notes.splitItems', 'notes.tags', 'notes.summarise'];
let req = 0;
export function createAi({ call, enabled = () => true, learned = () => ({}), known = () => [], resize = null, opts = {} } = {}) {
  const gate = (rec) => (rec && (rec.locked || rec.enc) ? fail('locked') : enabled() ? null : fail('off', FALLBACKS.ai));
  const run = async (task, input, rec) => { const g = gate(rec); if (g) return g; const r = await ask(call, 'aiRun', { task, input, requestId: 'n' + Date.now().toString(36) + ++req }, opts); if (!r.ok) return r; const d = r.data || {}; if (d.source === 'rules') return { ok: true, local: true, reason: d.reason || 'rules' }; return d.result && typeof d.result === 'object' ? { ok: true, result: d.result } : fail('bad-response'); };
  const items = (a, max = LIM.paste) => (Array.isArray(a) ? a : []).map((x) => (typeof x === 'string' ? { t: S(x, LIM.item) } : { t: S(x && x.t, LIM.item), ...(Number.isInteger(x && x.parent) ? { parent: x.parent } : {}), ...(x && x.section ? { section: S(x.section, LIM.section) } : {}) })).filter((x) => x.t).slice(0, max);
  return {
    // a photo of a handwritten or printed list -> a proposal: {title, items:[{t, keep:true}]}; with no AI the person is told to type or paste (the fallback)
    async readImage(file, { hint = 'list', rec = null } = {}) {
      const g = gate(rec); if (g) return { ...g, fallback: FALLBACKS.photo }; if (!file) return fail('invalid');
      let image; try { image = resize ? await resize(file) : file; } catch { return { ...fail('invalid'), fallback: FALLBACKS.photo }; }
      if (!image || !/^image\/(jpeg|png|webp)$/.test(image.mediaType || '') || !image.data) return { ...fail('invalid'), fallback: FALLBACKS.photo }; if (image.data.length > 2200000) return { ...fail('too-big'), fallback: FALLBACKS.photo };
      const r = await run('notes.readImage', { image: { mediaType: image.mediaType, data: image.data }, hint }, rec); if (!r.ok) return { ...r, fallback: FALLBACKS.photo }; if (r.local) return { ok: false, ...fail('unknown'), fallback: FALLBACKS.photo };
      const d = r.result, list = items(d.items); if (!list.length && !S(d.text, 50)) return { ...fail('bad-response'), fallback: FALLBACKS.photo };
      return { ok: true, kind: d.kind === 'note' || (!list.length && d.text) ? 'note' : 'list', title: S(d.title, LIM.title) || 'From a photo', items: list.map((x) => ({ ...x, keep: true })), text: S(d.text, 20000), confidence: Math.max(0, Math.min(1, Number(d.confidence) || 0)) };
    },
    async structure(text, rec) { const t = String(text || '').slice(0, 8000); if (!S(t, 5)) return fail('invalid'); const r = await run('notes.structure', { text: t }, rec); if (!r.ok) return { ...r, fallback: FALLBACKS.ai }; if (r.local) return { ok: true, local: true, title: 'Checklist', items: dumpToItems(t).map((x) => ({ t: x, keep: true })), tags: [] }; const d = r.result, l = items(d.items); return l.length ? { ok: true, title: S(d.title, LIM.title) || 'Checklist', items: l.map((x) => ({ ...x, keep: true })), tags: (d.tags || []).map((x) => S(x, LIM.tag).toLowerCase()).filter(Boolean).slice(0, 5) } : { ...fail('bad-response'), fallback: FALLBACKS.ai }; },
    // the items with no section after the word table: ask the AI, else leave them in "Other"
    async sections(list, sections, rec) {
      const names = list.map((x) => S(x, LIM.item)).filter(Boolean).slice(0, 60); if (!names.length) return { ok: true, assign: [] }; const r = await run('notes.sections', { items: names, sections: sections.slice(0, LIM.sections) }, rec);
      if (!r.ok) return { ...r, fallback: 'They stay in Other. You can move each one in one tap.' }; if (r.local) return { ok: true, local: true, assign: names.map((t) => ({ t, section: sectionOf(t).section })) };
      const ok = new Set([...sections, 'Other']), a = (r.result.assign || []).map((x) => ({ t: S(x && x.t, LIM.item), section: S(x && x.section, LIM.section) })).filter((x) => x.t && x.section); return { ok: true, assign: a.map((x) => ({ ...x, section: ok.has(x.section) ? x.section : 'Other' })) };
    },
    async splitItems(text) { const r = await run('notes.splitItems', { text: String(text || '').slice(0, 4000) }); if (!r.ok) return { ok: true, local: true, why: r.message, items: dumpToItems(text) }; if (r.local) return { ok: true, local: true, items: dumpToItems(text) }; const l = items(r.result.items); return l.length ? { ok: true, target: S(r.result.target, LIM.title) || null, items: l.map((x) => x.t) } : { ok: true, local: true, items: dumpToItems(text) }; },
    async tags(rec, text) { if (rec && (rec.locked || rec.enc)) return fail('locked'); const local = suggestTags({ title: rec.title, text, tags: rec.tags }, { known: known() }); const r = await run('notes.tags', { title: S(rec.title, LIM.title), text: String(text || '').slice(0, 2000), known: known().slice(0, 30) }, rec); if (!r.ok || r.local) return { ok: true, local: true, tags: local }; return { ok: true, tags: (r.result.tags || []).map((x) => S(x, LIM.tag).toLowerCase()).filter(Boolean).slice(0, 5) }; },
    async summarise(text, rec) { const t = String(text || '').slice(0, 20000); if (S(t, 5).length < 5) return fail('invalid'); const r = await run('notes.summarise', { text: t }, rec); if (!r.ok) return r; if (r.local) return { ok: true, local: true, summary: S(t, 200), bullets: [] }; return { ok: true, summary: S(r.result.summary, 600), bullets: (r.result.bullets || []).map((x) => S(x, 200)).filter(Boolean).slice(0, 8) }; },
  };
}
