// The rest of the Schedule screens: the focus pill's actions, "Go to a day" (any date), the category editor, the notification banner.
// widget.js asks this file for sheets (`SHEETS`), what to load before one opens (`prep`), its actions (`acts(ctx)`) and typing (`input`).
import { ICON_CHOICES, iconOf } from '../../engines/schedule/categories.js';
import { PALETTE } from '../../engines/schedule/extras.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { ic, esc, btn, ibtn, chip, tk, bar, dur } from './html.js';
import { DAY_LONG, DAY_SHORT, dom, longDate } from './model.js';
import { ref, row } from './widget-views.js';

const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

// ---------- the banner and the focus time shown in the widget (called by widget-views) ----------
export const focusLeftText = (f) => mmss(f.left);

// ---------- Go to a day (any date) ----------
export function goto(m, D) {
  const date = D.date, d = m.extra && m.extra[date], t = m.b.today;
  const chips = [['Today', t], ['Tomorrow', addDays(t, 1)], ['Next Monday', addDays(t, ((8 - weekday(t)) % 7) || 7)], ['In a week', addDays(t, 7)], ['In a month', addDays(date, 28)]].map(([l, k]) => chip('gt.set|' + k, l, k === date, 'radio')).join('');
  const rows = d ? d.items.filter((x) => (x.type === 'block' || x.type === 'event') && x.cat !== 'sleep').map((x) => row(m, x)).join('') : '';
  const b = `<div class="fld"><label for="gt-d">Day</label><div class="gt-row">${ibtn('gt.step|-1', 'chevron-left', 'Previous day')}<input class="input" id="gt-d" type="date" data-in="gt.date" value="${esc(date)}" aria-describedby="gt-hint">${ibtn('gt.step|1', 'chevron-right', 'Next day')}</div><small id="gt-hint" class="hint">${esc(longDate(date))}</small></div>`
    + `<div class="chips" role="radiogroup" aria-label="Jump to">${chips}</div>` + (D.err ? `<p class="note err" role="alert">${ic('circle-alert', 'icon--s')}${esc(D.err)}</p>` : '')
    + (d ? `<div class="shs"><h4>${ic('calendar-days')}${esc(DAY_LONG[weekday(date)])}<small>${d.progress.done} of ${d.progress.total} blocks done</small></h4>${d.allDay.length ? `<p class="wsub">${esc(d.allDay.map((x) => x.title).join(', '))}</p>` : ''}<div class="gt-list">${rows || '<p class="empty-s">Nothing planned.</p>'}</div></div>` : '');
  return { t: 'Go to a day', sub: esc(longDate(date)), b, f: btn('add.open|' + date, 'Add on this day', 'btn--secondary', 'plus'), label: 'Go to a day' };
}

// ---------- the category editor ----------
const swatches = (cur) => `<div class="chips swatches" role="radiogroup" aria-label="Colour">${PALETTE.map(([n, v]) => `<button type="button" class="chip sw" role="radio" aria-checked="${v === cur}" data-act="s.ce.color|${v}" aria-label="${n}"><span class="lead-dot" style="--c:${v}"></span>${n}</button>`).join('')}</div>`;
export function catedit(m, D) {
  const e = D.edit;
  if (e) return { t: e.key ? 'Edit category' : 'New category', sub: e.builtin ? 'Built in: changes stay yours' : 'Your own category',
    b: `<div class="fld"><label for="ce-n">Name</label><input class="input" id="ce-n" data-in="ce.label" value="${esc(e.label)}" maxlength="30" autocomplete="off"></div><div class="fld"><span class="fl">Colour</span>${swatches(e.color)}</div><div class="fld"><span class="fl" id="ce-i">Icon</span><div class="chips" role="radiogroup" aria-labelledby="ce-i">${ICON_CHOICES.map((n) => `<button type="button" class="chip ico" role="radio" aria-checked="${(e.icon || iconOf(e)) === n}" data-act="s.ce.icon|${n}" aria-label="${n.replace(/-/g, ' ')}">${ic(n)}</button>`).join('')}</div></div>`
      + `<div class="fld"><label for="ce-w">Words that put a block here</label><input class="input" id="ce-w" data-in="ce.words" value="${esc(e.words)}" placeholder="gym, run, swim" autocomplete="off" aria-describedby="ce-h"><small id="ce-h" class="hint">Separate with commas. Start a word with = to match a whole name.</small></div>` + (D.err ? `<p class="note err" role="alert">${ic('circle-alert', 'icon--s')}${esc(D.err)}</p>` : ''),
    f: btn('ce.back', 'Cancel', 'btn--secondary') + (e.key ? btn('ce.del', e.builtin ? 'Reset' : 'Delete', 'btn--del', e.builtin ? 'rotate-ccw' : 'trash-2') : '') + btn('ce.save', 'Save', 'btn--primary', 'check'), label: 'Category editor' };
  const list = (D.cats || []).map((c) => `<li><span class="lead-dot" style="--c:${c.color}"></span><span class="t"><span>${esc(c.label)}</span><small>${c.builtin ? 'Built in' : 'Yours'} · ${c.words.length} ${c.words.length === 1 ? 'word' : 'words'}</small></span><button type="button" class="lnk" data-act="s.ce.edit|${esc(c.key)}" aria-label="Edit ${esc(c.label)}">Edit</button></li>`).join('');
  return { t: 'Edit categories', sub: 'Names, colours and words', b: `<ul class="shl" role="list">${list}</ul>`, f: (D.ret ? btn('ce.ret', 'Back to the block', 'btn--secondary', 'arrow-left') : '') + btn('ce.new', 'New category', 'btn--primary', 'plus'), label: 'Edit categories' };
}
export const SHEETS = { goto, catedit };
export const DETENT = { goto: 'large', catedit: 'large' };

// what to load before a sheet opens; returns the sheet's draft state
export async function prep(n, { m, S, arg, D }) {
  if (n === 'goto') { const date = arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : D.date || m.b.today; return gotoLoad(m, S, date, D.date); }
  if (n === 'catedit') { const { cats } = await S.categories(); return { cats, edit: null, err: '' }; }
  return D;
}
async function gotoLoad(m, S, date, prev) {
  const r = await S.dayOn(date); if (!r.error) { m.extra = { [date]: r.day }; return { date, err: '' }; }
  const p = prev || m.b.today, back = await S.dayOn(p); m.extra = back.day ? { [p]: back.day } : {}; return { date: p, err: r.message };
}

// ---------- actions (each returns {msg, undo?} or nothing); ctx: {m, S, deps, run, say, show, redraw, refresh, D(), setD(x), parseRef, close} ----------
export function acts(c) {
  const { m, S } = c;
  const start = async (opts) => { const r = await S.focusStart(opts); if (r.error) return c.say({ msg: r.message, noUndo: true }); c.close(); await c.refresh(); c.say(r); };
  return {
    'f.pause': async () => { const r = await S.focusPause(); if (r.error) c.say({ msg: r.message, noUndo: true }); await c.refresh(); },
    'f.end': async () => { const r = await S.focusEnd(); await c.refresh(); if (r.error) c.say({ msg: r.message, noUndo: true }); else c.say({ ...r, noUndo: true }); },
    'b.focus': async (a) => { const r = c.parseRef(a), x = m.find(r.id, r.date); if (!x) return; await start({ blockId: x.id, date: x.date, label: x.title, minutes: S.focusMinutesFor(x, x.date === m.b.today ? m.b.now : x.start) }); },
    't.focus': async (id) => { const q = Object.values(m.b.linked).flatMap((L) => L.tasks || []).find((x) => String(x.id) === String(id)); if (!q) return; await start({ taskId: q.id, label: q.title, minutes: q.est || q.estimate || 25 }); },
    'gt.open': (a) => c.show('goto', a), 'gt.set': async (v) => { c.setD(await gotoLoad(m, S, v, c.D().date)); await c.redraw(); },
    'gt.step': async (n) => { const D = c.D(); c.setD(await gotoLoad(m, S, addDays(D.date, +n), D.date)); await c.redraw(); },
    'ce.open': () => c.show('catedit'), 'ce.ret': async () => { if (!(c.returnDraft && await c.returnDraft())) c.show('cats'); },
    'ce.back': async () => { const D = c.D(); if (D.edit) { D.edit = null; D.err = ''; await c.redraw(); } else c.show('cats'); },
    'ce.new': async () => { const D = c.D(); D.edit = { key: '', builtin: false, label: '', color: PALETTE[0][1], words: '' }; D.err = ''; await c.redraw(); },
    'ce.edit': async (k) => { const D = c.D(), x = D.cats.find((q) => q.key === k); if (x) { D.edit = { key: k, builtin: x.builtin, label: x.label, color: x.color, words: x.words.join(', '), icon: x.icon || '' }; D.err = ''; await c.redraw(); } },
    'ce.color': async (v) => { const D = c.D(); D.edit.color = v; await c.redraw(); }, 'ce.icon': async (v) => { const D = c.D(); D.edit.icon = v; await c.redraw(); },
    'ce.save': async () => { const D = c.D(), e = D.edit, r = await S.catSave({ key: e.key, label: e.label, color: e.color, words: e.words, icon: e.icon }); if (r.error) { D.err = r.message; return c.redraw(); } D.edit = null; D.cats = (await S.categories()).cats; await c.refresh(); c.say(r); },
    'ce.del': async () => { const D = c.D(), e = D.edit, r = await S.catRemove(e.key); if (r.error) { D.err = r.message; return c.redraw(); } D.edit = null; D.cats = (await S.categories()).cats; await c.refresh(); c.say(r); },
    'bn.done': async () => { const b = m.b.banner; if (!b) return; const r = await S.bannerAct(b, 'done'); await c.refresh(); c.say(r); },
    'bn.snooze': async () => { const b = m.b.banner; if (!b) return; const r = await S.bannerAct(b, 'snooze'); await c.refresh(); c.say(r); },
    'bn.x': async () => { const b = m.b.banner; if (!b) return; await S.bannerAct(b, 'dismiss'); await c.refresh(); },
  };
}
// typing in the extra sheets
export function input(k, value, D) {
  if (k === 'ce.label') D.edit.label = value; else if (k === 'ce.words') D.edit.words = value; else return false;
  return true;
}
void tk; void bar; void dur; void DAY_SHORT; void dom; void ref;
