// The rest of Schedule's engine: the focus session (through the Clock port), any day, the category editor, a link on a block, and the notification banner (through engines/notify).
// Ports in `deps`: clock = {focus(), leftSec()?, startFocus(o), pauseFocus(), resumeFocus(), endFocus()} (the Clock engine's own calls; leftSec is FC.leftSec(focus, now)), notify = a createNotify() instance.
import { addDays, daysBetween, isKey, zonedToEpoch } from '../time/civil.js';
import { toMin, hm } from './clock.js';
import { plan as remindPlan } from './remind.js';
import { DEFAULTS, ICON_CHOICES } from './categories.js';

export const PALETTE = [['Blue', '#2563EB'], ['Teal', '#0D9488'], ['Green', '#16A34A'], ['Amber', '#B45309'], ['Red', '#DC2626'], ['Pink', '#DB2777'], ['Purple', '#7C3AED'], ['Slate', '#475569']];
export const LIMITS = { label: 30, words: 30, word: 24, custom: 12, farDays: 730, url: 300 };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'cat';
// "words" as the person types them: commas or lines; "=exact" keeps its mark
export const parseWords = (text) => [...new Set(String(text || '').split(/[,\n]/).map((w) => w.trim().toLowerCase()).filter(Boolean))].slice(0, LIMITS.words).map((w) => w.slice(0, LIMITS.word));
// a link on a block: https only, nothing that runs code
export function urlOk(text) {
  const t = String(text || '').trim(); if (!t) return { ok: true, url: '' };
  if (/\s/.test(t) || t.length > LIMITS.url) return { error: 'url', message: 'Type a link without spaces, like https://meet.example.com/room.' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^https?:\/\//i.test(t)) return { error: 'url', message: 'Use a link that starts with https://.' };
  const u = /^https?:\/\//i.test(t) ? t : 'https://' + t;
  return /^https?:\/\/[^/.\s]+\.[^/\s]{2,}/i.test(u) ? { ok: true, url: u } : { error: 'url', message: 'That does not look like a link. Try https://example.com.' };
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function createExtras(S) {
  const { store, emit, deps } = S, E = {};
  // ---- the focus session (the Clock owns it; Schedule shows it and starts it from a block or a task) ----
  const clk = () => deps.clock || null;
  E.focusState = () => {
    const c = clk(); if (!c || !c.focus) return null; const f = c.focus(); if (!f || f.phase === 'idle') return null;
    return { phase: f.phase, paused: !!f.paused, left: c.leftSec ? c.leftSec() : f.paused ? Math.max(0, f.left || 0) : Math.max(0, Math.ceil(((f.endAt || 0) - S.now()) / 1000)), label: f.label || 'Focus', blockId: f.blockId || null };
  };
  E.focusStart = async ({ blockId = null, date = null, taskId = null, label = '', minutes = 25 } = {}) => {
    const c = clk(); if (!c || !c.startFocus) return { error: 'no-clock', message: 'The Clock is not connected here, so a focus session cannot start.' };
    if (E.focusState()) return { error: 'busy', message: 'A focus session is already running. End it first.' };
    const work = clamp(Math.round(+minutes) || 25, 5, 180); let r; try { r = await c.startFocus({ blockId, taskId, date, label: String(label).slice(0, 60), work }); } catch { r = null; }
    if (!r) return { error: 'failed', message: 'The focus session did not start. Try again.' };
    emit('focus.requested', { blockId, taskId, minutes: work }); return { msg: 'Focus started: ' + work + ' min' + (label ? ' on ' + label : ''), undo: r.undo || null };
  };
  const via = (name, msg) => async () => { const c = clk(); if (!c || !c[name]) return { error: 'no-clock', message: 'The Clock is not connected here.' }; try { const r = await c[name](); return r && r.msg ? r : { msg, noUndo: true }; } catch { return { error: 'failed', message: 'That did not work. Try again.' }; } };
  E.focusPause = async () => { const f = E.focusState(); if (!f) return { error: 'idle', message: 'No focus session is running.' }; return via(f.paused ? 'resumeFocus' : 'pauseFocus', f.paused ? 'Focus running' : 'Focus paused')(); };
  E.focusEnd = via('endFocus', 'Focus ended');
  // the minutes a block gives a session: what is left of it (at least 5, at most 90)
  E.focusMinutesFor = (item, nowMin) => clamp(item.end - Math.max(item.start, nowMin), 5, 90);

  // ---- any day ----
  E.dayOn = async (date) => {
    if (!isKey(date)) return { error: 'bad-date', message: 'Pick a date like 2026-12-31.' };
    if (Math.abs(daysBetween(S.wall().date, date)) > LIMITS.farDays) return { error: 'far', message: 'Pick a day within two years of today.' };
    return { ok: true, date, day: await S.day(date) };
  };

  // ---- the category editor ----
  const palette = (c) => PALETTE.some(([, v]) => v === c) || /^#[0-9a-f]{6}$/i.test(c) || /^var\(--[a-z-]+\)$/.test(c);
  E.catSave = async ({ key = '', label, color, words, icon }) => {
    const c = await S.categories(), name = String(label || '').replace(/\s+/g, ' ').trim(), builtin = DEFAULTS.some((d) => d.key === key);
    if (!name) return { error: 'label', message: 'Give the category a name.' };
    if (name.length > LIMITS.label) return { error: 'label', message: 'Keep the name under ' + LIMITS.label + ' letters.' };
    if (c.cats.some((x) => x.key !== key && x.label.toLowerCase() === name.toLowerCase())) return { error: 'dup', message: 'There is already a category called ' + name + '.' };
    if (!palette(color)) return { error: 'color', message: 'Pick one of the colours.' };
    const custom = c.customOrder.length; if (!key && custom >= LIMITS.custom) return { error: 'many', message: 'You can have ' + LIMITS.custom + ' of your own. Remove one first.' };
    let k = key; if (!k) { const base = 'c-' + slug(name); k = base; for (let i = 2; c.cats.some((x) => x.key === k); i++) k = base + i; }
    const before = JSON.parse(JSON.stringify({ saved: c.saved, pins: c.pins, customOrder: c.customOrder }));
    const saved = { ...c.saved, [k]: { label: name, color, words: parseWords(Array.isArray(words) ? words.join(',') : words), ...(ICON_CHOICES.includes(icon) ? { icon } : {}) } }, order = builtin || c.customOrder.includes(k) ? c.customOrder : [...c.customOrder, k];
    await S.saveCategories({ saved, pins: c.pins, customOrder: order }); emit('categories.changed', { key: k });
    return { ok: true, key: k, msg: key ? name + ' saved' : name + ' added', undo: async () => { await S.saveCategories(before); emit('categories.changed', { key: k }); } };
  };
  // a custom category is removed (its blocks fall back to the word rules); a built-in one goes back to how it came
  E.catRemove = async (key) => {
    const c = await S.categories(), one = c.cats.find((x) => x.key === key); if (!one) return { error: 'gone', message: 'That category is gone.' };
    const before = JSON.parse(JSON.stringify({ saved: c.saved, pins: c.pins, customOrder: c.customOrder })), saved = { ...c.saved, [key]: one.builtin ? { label: null, color: null, words: null } : null };      // the store merges maps, so a removal is written as an empty value
    const pins = Object.fromEntries(Object.entries(c.pins).map(([k, v]) => [k, v === key ? null : v]));
    await S.saveCategories({ saved, pins, customOrder: c.customOrder.filter((x) => x !== key) }); emit('categories.changed', { key });
    return { ok: true, msg: one.builtin ? one.label + ' is back to how it was' : one.label + ' removed', undo: async () => { await S.saveCategories(before); emit('categories.changed', { key }); } };
  };
  // file one block name under a category by hand (and back)
  E.catPin = async (activity, key) => {
    const a = String(activity || '').trim().toLowerCase(); if (!a) return { error: 'name', message: 'Pick a block first.' };
    const c = await S.categories(); if (key && !c.cats.some((x) => x.key === key)) return { error: 'gone', message: 'That category is gone.' };
    const before = { ...c.pins }, pins = { ...c.pins }; pins[a] = key || null;
    await S.saveCategories({ saved: c.saved, pins, customOrder: c.customOrder }); emit('categories.changed', { key });
    return { ok: true, msg: key ? 'Filed under ' + (c.cats.find((x) => x.key === key) || {}).label : 'Back to the word rules', undo: async () => { await S.saveCategories({ saved: c.saved, pins: { ...before, [a]: before[a] || null }, customOrder: c.customOrder }); } };
  };

  // ---- the notification banner (engines/notify) ----
  const tzOf = () => deps.tz || 'UTC', epoch = (date, m) => zonedToEpoch(m >= 1440 ? addDays(date, 1) : date, hm(m % 1440), tzOf());
  // hand today's coming blocks and events to the notification engine: it decides if, when and how (quiet hours, cap, bundles)
  const sentSig = new Map();
  E.noticeSync = async (date = null) => {
    if (!date) { const t = S.wall().date, a = await E.noticeSync(t); if (!a.sent && !(deps.notify && deps.notify.submit)) return a; const b = await E.noticeSync(addDays(t, 1)); return { sent: a.sent + b.sent }; }
    const n = deps.notify; if (!n || !n.submit) return { sent: 0 };
    const day = await S.day(date), items = day.items.filter((i) => i.type === 'block' || i.type === 'event'), rn = S.rnow();
    const plan = remindPlan(date, items.map((i) => ({ id: i.id, title: i.title, start: i.start, cat: i.cat, done: i.done, type: i.type })), { now: date === rn.date ? rn.minutes : 0, off: (await S.settings()).remindOff || [] });
    // only when the day's plan changed: a redraw (a tap, a view switch) must not write the same reminders again (A8: one tap, one change)
    const had = sentSig.get(date) || new Map(), now = new Map(plan.map((p) => [p.key, p.at + '|' + p.text])); sentSig.set(date, now);
    let sent = 0;
    for (const p of plan.filter((q) => had.get(q.key) !== now.get(q.key))) { const it = items.find((i) => i.id === p.id); try { await n.submit({ app: 'schedule', kind: it.type === 'event' ? 'event' : 'block', priority: 'nudge', title: p.text, body: '', at: epoch(date, p.at), deadline: epoch(date, it.start), key: p.key, ref: { id: it.id, date }, link: '#schedule', actions: ['done', 'snooze'], kindLabel: it.type === 'event' ? 'Events' : 'Blocks' }); sent++; } catch { /* a notice the engine refuses is just not shown */ } }
    if (n.tick) { try { await n.tick(); } catch { /* the host ticks too */ } }
    return { sent };
  };
  // the banner: the newest message from Schedule that the person has not answered, until they dismiss it or the block (or event) ends
  E.banner = async () => {
    const n = deps.notify; if (!n || !n.inbox) return null;
    const rn = S.rnow(); for (const msg of n.inbox()) { for (const it of msg.items || []) { if (it.app !== 'schedule' || !it.ref) continue; if (await S.kv.get('sch.banner.' + it.id)) continue; const d = await S.day(it.ref.date), x = d.items.find((q) => q.id === it.ref.id); if (!x || x.done) continue; if (it.ref.date < rn.date || (it.ref.date === rn.date && x.end <= rn.minutes)) continue; return { id: it.id, msgId: msg.id, title: it.title, ref: it.ref, canDone: x.type === 'block', start: x.startHM }; } }
    return null;
  };
  E.bannerAct = async (b, action) => {
    const n = deps.notify; await S.kv.set('sch.banner.' + b.id, 1);
    if (action === 'done') { const r = await S.tick(b.ref.date, b.ref.id, true); if (n && n.act) await n.act(b.id, 'done'); return { msg: 'Done', undo: r.undo }; }
    if (action === 'snooze') { if (n && n.act) await n.act(b.id, 'snooze', 10); await S.kv.set('sch.banner.' + b.id, 0); return { msg: 'Reminder again in 10 minutes', noUndo: true }; }
    return { msg: '', noUndo: true };
  };
  E.noticeDone = async (blockId) => { const n = deps.notify; if (n && n.resolve) await n.resolve('schedule', { id: blockId }); };
  void toMin; void store;
  return E;
}
