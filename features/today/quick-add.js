// The Add sheet: one field, a destination (To-Do, Grocery, Schedule, Notes) and, for a task, date, time, priority and who sees it
// (the old Hub's quick add: HUB-011, HUB-076). Add saves through each app's own engine and offers one Undo.
import { openSheet } from '../../core/ui/sheet.js';
import { dismissToast } from '../../core/ui/toast.js';
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { quickDest, DESTS } from './quick.js';
import { overlayCss } from './overlay-css.js';
import { BRAND } from '../../core/brand.js';

const PRIOS = [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']];
const pad = (n) => String(n).padStart(2, '0');
// "call Sam 6pm" -> "18:00"
export function timeIn(q) {
  const m = /\b(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i.exec(q) || /\b(\d{1,2}):(\d\d)\b()/.exec(q); if (!m) return '';
  let h = +m[1]; const min = +(m[2] || 0), ap = (m[3] || '').toLowerCase();
  if (ap) { if (h < 1 || h > 12) return ''; h = (h % 12) + (ap === 'pm' ? 12 : 0); }
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : '';
}
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const cleanText = (dest, q) => {
  const t = String(q).trim();
  if (dest === 'Grocery') return cap(t.replace(/^(buy|get|need)\s+/i, ''));
  if (dest === 'Notes') return cap(t.replace(/^note:?\s+/i, ''));
  return t;
};

// v: {title, dest, date, time, priority, shared}; hub: the app core. -> {msg, undo}
export async function saveQuick(hub, v) {
  const title = cleanText(v.dest, v.title); if (!title) throw new Error('Nothing to add');
  if (v.dest === 'Grocery') {
    const a = await hub.adapter('grocery'), ids = await a.addLines([{ name: title }]); if (!ids.length) throw new Error('Not added');
    return { msg: `${title} added to Grocery`, undo: () => a.removeLines(ids) };
  }
  if (v.dest === 'Notes') {
    const n = await hub.engine('notes'), r = await n.newList({ title, type: 'note' }); if (!r) throw new Error('Not added');
    return { msg: `Note “${title}” saved`, undo: r.undo };
  }
  if (v.dest === 'Schedule') {
    const a = await hub.adapter('schedule'), id = await a.addBlock({ title, date: v.date || hub.today(), start: v.time || undefined }); if (!id) throw new Error('Not added');
    return { msg: `${title} added to Schedule`, undo: () => a.removeBlock(id) };
  }
  const t = await hub.engine('todo');
  const r = await t.addFull({ title, due: v.date || null, dueTime: v.time || null, priority: v.priority || 0 }, { household: !!v.shared });
  if (!r) throw new Error((t.lastWhy && t.lastWhy()) || 'Not added');
  return { msg: `${title} added to To-Do`, undo: r.undo };
}

// the record kind each destination writes
const WRITES = { 'To-Do': 'tasks', Schedule: 'routines', Notes: 'notes', Grocery: 'grocery' };
// Where Add can go: apps I own, and only what I may change (theirs on their day; the household's Grocery list on either)
export function destsFor({ owned = () => true, may = () => true } = {}) {
  const l = DESTS.filter((d) => (d === 'Notes' || owned(d === 'To-Do' ? 'todo' : d.toLowerCase())) && (!WRITES[d] || may(WRITES[d])));
  return l;
}

export function openQuickAdd({ hub, today, done, fail, owned = () => true, whose = '', may }) {
  dismissToast();                 // an earlier toast would sit on this sheet's controls on a phone
  const dests = destsFor({ owned, may });
  if (!dests.length) return openSheet({ title: 'View only', body: `<p class="wsub">${esc(`You can only view ${whose || 'their'}’s day.`)}</p>`, footer: '<button type="button" class="btn btn--neutral" data-act="sheet.close">Close</button>', detent: 'medium' });
  const v = { title: '', dest: dests[0], date: today(), time: '', priority: 0, shared: false };
  let manual = false, timeTouched = false, busy = false;
  const seg = (name, items, cur, act) => `<div class="seg seg--block" role="radiogroup" aria-label="${name}">${items.map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === cur}" data-act="${act}|${k}">${l}</button>`).join('')}</div>`;
  const extra = () => {
    if (v.dest === 'Grocery' || v.dest === 'Notes') return '';
    const when = `<div class="set-two"><label class="set-field"><span>${v.dest === 'Schedule' ? 'Date' : 'Due date'}</span><input class="input" type="date" data-q="date" value="${v.date}"></label><label class="set-field"><span>Time</span><input class="input" type="time" data-q="time" value="${v.time}"></label></div>`;
    if (v.dest === 'Schedule') return when;
    return `<p class="list-head td-only-lap">Details</p>` + when + `<div class="set-field"><span>Priority</span>${seg('Priority', PRIOS, v.priority, 'quick.prio')}</div><div class="set-field"><span>Who sees it</span>${seg('Who sees it', [['me', 'Only me'], ['shared', 'Shared']], v.shared ? 'shared' : 'me', 'quick.who')}</div>`;
  };
  const lap = window.innerWidth >= 701;      // the laptop's dialog (today-quick)
  const addLabel = () => (lap ? `Add to ${v.dest}` : 'Add');
  const body = `<form class="quick set-form" data-quick-form>${lap ? '<p class="wsub">Type anything. ' + BRAND.name + ' suggests where it goes.</p>' : ''}<label class="sr-only" for="qa">What to add</label><div class="input-wrap">${ic('plus', 'icon--s lead')}<input class="input" id="qa" name="q" autocomplete="off" placeholder="Buy a birthday card"></div><p class="list-head td-only-lap">Goes to</p><div class="chips" role="radiogroup" aria-label="Add to">${dests.map((d) => `<button type="button" class="chip" role="radio" aria-checked="${v.dest === d}" data-act="quick.dest|${d}">${esc(d)}</button>`).join('')}</div><div class="set-form" data-extra>${extra()}</div></form>`;
  const foot = `<button type="button" class="btn btn--neutral" data-act="sheet.close">Cancel</button><button type="button" class="btn btn--primary" data-act="quick.add">${ic('plus')}<span data-add-label>${esc(addLabel())}</span></button>`;
  const s = openSheet({ title: whose ? `Add for ${whose}` : lap ? 'Quick add' : 'Add', body, footer: foot, detent: 'large', initialFocus: '#qa', dirty: () => !!v.title.trim() });
  if (lap) { overlayCss(); s.el.dataset.shape = 'dlg'; }
  const marks = () => { s.el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-checked', String(c.textContent === v.dest))); const l = s.el.querySelector('[data-add-label]'); if (l) l.textContent = addLabel(); };
  const redraw = () => { const x = s.el.querySelector('[data-extra]'); if (x) x.innerHTML = extra(); };
  // close() returns while the sheet is still sliding away: the toast waits, or it lands on the sheet's buttons
  const gone = () => new Promise((res) => { const f = () => (s.el.isConnected ? setTimeout(f, 30) : res()); f(); });
  const add = async () => {
    if (!v.title.trim() || busy) { if (!busy) s.el.querySelector('#qa').focus(); return; }
    busy = true;
    try { const r = await saveQuick(await hub(), v); await s.close(true); await gone(); done(r); }
    catch (e) { busy = false; fail(e && e.code === 'permission-denied' ? `You can look at ${whose || 'their'} day, not change it.` : `Could not add it. ${e && e.message ? e.message : ''}`.trim()); }
  };
  s.el.addEventListener('input', (e) => {
    const q = e.target.dataset && e.target.dataset.q; if (q) { v[q] = e.target.value; if (q === 'time') timeTouched = true; return; }
    if (!e.target.matches('#qa')) return; v.title = e.target.value;
    const t = timeIn(v.title); const was = v.dest; if (!manual) { const d = quickDest(v.title); v.dest = dests.includes(d) ? d : dests[0]; marks(); }
    const timeChanged = !timeTouched && t !== v.time; if (timeChanged) v.time = t;
    if (was !== v.dest || timeChanged) redraw();
  });
  s.el.addEventListener('submit', (e) => { e.preventDefault(); add(); });
  s.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('#qa')) { e.preventDefault(); add(); } });
  s.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const [k, x] = b.dataset.act.split('|');
    if (k === 'quick.dest') { v.dest = x; manual = true; marks(); redraw(); }
    else if (k === 'quick.prio') { v.priority = +x; redraw(); }
    else if (k === 'quick.who') { v.shared = x === 'shared'; redraw(); }
    else if (k === 'quick.add') add();
  });
  return s;
}
