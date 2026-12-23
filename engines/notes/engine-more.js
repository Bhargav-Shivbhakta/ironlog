// The engine side of the later features: item price and photo, drawings, places, shared text, trips, recipes and group members. Every change has one Undo.
import { parsePrice, cleanPlace, cleanDrawing, totals, shared, SMART } from './smart.js';
import { tripsToPack, newLines } from './automations.js';
import { dumpToItems } from './capture.js';
import { htmlToText } from './text.js';
import { addDays } from './dates.js';

const escH = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function createMore(c, api) {
  const { head, itemsOf, change, why, put, liveHeads, today } = c, d = c.d, ports = () => d.ports || {};
  const mine = (id) => { const h = head(id); return h && c.guard(h) ? h : null; };
  // one field of an item (a locked list keeps it inside the sealed record)
  const setItem = (listId, itemId, fields, msg) => change(async () => {
    const h = mine(listId); if (!h) return false;
    if (h.locked) { const its = c.lockedItemsOf(h); if (!its.some((x) => x.id === itemId)) return false; await c.lockedItems(h, its.map((x) => (x.id === itemId ? { ...x, ...fields } : x))); return msg; }
    const it = itemsOf(listId).find((x) => x.id === itemId); if (!it) return false; await put(it, fields); return msg;
  });
  const setHead = (id, fields, msg, k) => change(async () => {
    const h = mine(id); if (!h) return false;
    if (h.locked) { await c.lockedNote(h, (p) => ({ ...p, ...fields })); return msg; }
    await put(h, fields); return msg;
  }, k && !(head(id) || {}).locked ? { log: { listId: id, k } } : {});
  const A = {
    setPrice: (l, i, text) => { const s = String(text == null ? '' : text).trim(); if (!s) return setItem(l, i, { price: null }, 'Price removed'); const p = parsePrice(s); return p == null ? change(async () => why('That is not a price. Type a number, like 4.50.')) : setItem(l, i, { price: p }, 'Price saved'); },
    totals: (id) => { const h = head(id); return h ? totals(h.locked ? c.lockedItemsOf(h) : itemsOf(id)) : null; },
    // a small picture on the item itself (the device shrinks it first), so it syncs without file storage
    setPic: (l, i, data) => { if (!data) return setItem(l, i, { pic: null }, 'Photo removed'); if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > SMART.picChars) return change(async () => why('That picture is too large. Try another one.')); return setItem(l, i, { pic: data }, 'Photo added'); },
    setDrawing: (id, drawing) => { const x = cleanDrawing(drawing); return setHead(id, { drawing: x }, x ? 'Drawing saved' : 'Drawing removed', 'draw'); },
    setPlace: (id, place) => { if (!place) return setHead(id, { place: null }, 'Place reminder off'); const p = cleanPlace(place); return p ? setHead(id, { place: p }, 'Reminder at ' + p.name + ' saved') : change(async () => why('That place was not found.')); },
    placeReminders: () => liveHeads().filter((h) => h.place && !h.locked && !h.archived && !h.template),
    // a recording (kept on this device) and what was said; the words go into the note, so search finds them
    // words for a list become items (their own change); words for a note are added to it. One Undo takes back both the words and the recording.
    addVoice: async (id, { key = null, secs = 0, text = '' } = {}) => {
      const h = head(id), said = String(text || '').trim().slice(0, 4000);
      if (!h || !c.guard(h) || h.locked) return change(async () => (h && h.locked ? why('Locked notes cannot hold recordings. Take the lock off first.') : false));
      const added = said && h.type === 'list' ? await api.addItems(id, dumpToItems(said).join('\n')) : null;
      const kept = await change(async () => { const f = {}; if (key) f.voice = [...(h.voice || []), { key: String(key), secs: Math.round(secs), at: c.nowMs() }].slice(-20); if (said && h.type === 'note') f.html = (h.html || '') + '<div>' + escH(said) + '</div>'; if (!Object.keys(f).length) return false; await put(h, f); return 'Voice note added'; }, { log: { listId: id, k: 'voice' } });
      if (!added) return kept; if (!kept) return added;
      return { msg: 'Voice note added', ids: [...kept.ids, ...added.ids], undo: async () => { await kept.undo(); await added.undo(); } };
    },
    removeVoice: (id, key) => change(async () => { const h = mine(id); if (!h) return false; await put(h, { voice: (h.voice || []).filter((v) => v.key !== key) }); return 'Recording removed'; }),
    // what was read from a photo or PDF, kept with the attachment so search finds it
    setAttachmentText: (id, aid, text) => change(async () => { const h = mine(id); if (!h || h.locked) return false; await put(h, { attachments: (h.attachments || []).map((a) => (a.id === aid ? { ...a, text: String(text || '').slice(0, 4000) } : a)) }); return 'Text read'; }),
    // ---- shared from another app ----
    readShared: (p) => shared(p),
    saveShared: (p, as, into, pic) => { const s = shared(p), link = s.url ? '<div><a href="' + escH(s.url) + '">' + escH(s.url) + '</a></div>' : '';
      if (as === 'list') return api.newList({ title: s.title, items: (s.items.length ? s.items : s.text.split(/\r?\n/).filter((x) => x.trim())).map((t) => ({ t: t.trim() })), shopping: true });
      if (as === 'into') return api.addItems(into, (s.items.length ? s.items : [s.title]).join('\n'));
      // a shared picture without file storage: a list whose first row carries the small copy, the words as rows under it
      if (pic) return api.newList({ title: s.title, items: [{ t: 'Shared photo', pic }, ...s.text.split(/\r?\n/).filter((x) => x.trim()).map((t) => ({ t })), ...(s.url ? [{ t: s.url }] : [])] });
      return api.newList({ title: s.title, type: 'note', html: s.text.split(/\r?\n/).map((x) => '<div>' + (escH(x) || '<br>') + '</div>').join('') + link }); },
    // ---- trips (N-06): coming trips from the calendar that have no packing list yet ----
    comingTrips: async () => { const cal = ports().calendar; if (!cal || !cal.trips) return []; let ev = []; try { ev = await cal.trips(today(), addDays(today(), 30)); } catch { return []; } return tripsToPack(ev, liveHeads(), today(), { ahead: 30 }); },
    packFor: async (ref) => { const t = (await A.comingTrips()).find((x) => x.ref === ref); return t ? api.newList({ title: t.title, items: t.items.map((x) => ({ t: x })), due: t.due, from: { app: 'calendar', ref: t.ref } }) : null; },
    // ---- recipes (N-25) ----
    recipes: async () => { const p = ports().diet; if (!p || !p.recipes) return []; try { return await p.recipes(); } catch { return []; } },
    recipePreview: async (id, rid) => { const p = ports().diet; return p && p.recipeLines ? newLines(await p.recipeLines(rid), itemsOf(id)) : []; },
    // notes that say this note's name without linking it
    mentions: (id) => { const h = head(id), name = h && !h.locked ? String(h.title || '').trim().toLowerCase() : ''; if (name.length < 4) return [];
      return liveHeads().filter((x) => x.id !== id && x.type === 'note' && !x.locked && !x.template && (() => { const s = htmlToText(x.html).toLowerCase(); return s.includes(name) && !s.includes('[[' + name + ']]'); })()).slice(0, 10); },
    // ---- group members (N-14) ----
    circleMembers: async (cid) => { if (!d.circleMembers) return []; try { return await d.circleMembers(cid); } catch { return []; } },
  };
  return A;
}
