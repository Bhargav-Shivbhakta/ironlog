// Search (approved navigation, design/nav-mockup-v2.html L4, L4A, L4B, P3, P3B): a Spotlight-style overlay on the laptop (Ctrl K, the sidebar's
// Search) and a full screen on the phone (the Search tab, #search). Over the content search of features/search.js: a Top Hit with a preview pane,
// results grouped by app under small headers, scope tokens inside the field (person, app, date: Tab turns the matching words into one, Backspace
// takes it out), "add anything" through the apps' ports ("Add milk to Grocery", with More ways to add and one Undo), and an answer card for a
// question through aiRun (with a plain AI-off state). Inline actions on the selected row (Mark done, Add to list). Loaded with its first use.
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { overlayRoot, appRoot } from '../core/ui/root.js';
import { sheetCount } from '../core/ui/sheet.js';
import { toast } from '../core/ui/toast.js';
import { addDays, weekStartOf } from '../engines/time/civil.js';
import { APPS } from './chrome.js';
import { KINDS } from './today/catalog.js';
import { searchContent, known, forget } from './search.js';
import { getHub } from './hub-ref.js';
import { placeToast } from './toast-place.js';
import * as prefs from './today/prefs-store.js';
import { BRAND, pair } from '../core/brand.js';

const NAME = { ...Object.fromEntries(Object.entries(APPS).map(([k, v]) => [k, v[0]])), today: 'Today' };
const ICON = (app) => (APPS[app] || ['', 'house'])[1];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DATES = ['today', 'tomorrow', 'yesterday', 'this week', 'next week', 'last week', 'this month', 'last month', 'next month', ...MONTHS];
const QUESTION = /^(how|what|whats|what's|when|where|who|which|did|do|does|is|are|was|were|can|should|have|has)\b|\?\s*$/i;
const say = (message, undo) => { toast({ message, action: undo ? { label: 'Undo', run: undo } : null }); placeToast(); };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// a date word -> [from, to] as day keys (both included)
export function range(word, today) {
  const w = String(word || '').toLowerCase().trim(), [y, m] = today.split('-').map(Number), mk = (yy, mm) => { const d = new Date(Date.UTC(yy, mm - 1, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const month = (key) => { const [yy, mm] = key.split('-').map(Number); return [key + '-01', addDays(mk(yy, mm + 1) + '-01', -1)]; };
  if (w === 'today') return [today, today]; if (w === 'tomorrow') return [addDays(today, 1), addDays(today, 1)]; if (w === 'yesterday') return [addDays(today, -1), addDays(today, -1)];
  const ws = weekStartOf(today), wk = { 'this week': 0, 'next week': 7, 'last week': -7 }[w];
  if (wk !== undefined) return [addDays(ws, wk), addDays(ws, wk + 6)];
  const mo = { 'this month': 0, 'last month': -1, 'next month': 1 }[w]; if (mo !== undefined) return month(mk(y, m + mo));
  const i = MONTHS.indexOf(w); if (i >= 0) return month(mk(i + 1 > m ? y - 1 : y, i + 1));       // a month name: the latest one, this year or last
  if (/^\d{4}-\d{2}$/.test(w)) return month(w);
  return null;
}
// a day key in friendly words (U-10): 'Fri 26 Dec'
export const friendly = (key) => { const d = new Date(key + 'T12:00:00'); return isNaN(d) ? key : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''); };
const words = (s) => String(s).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (k) => friendly(k));
// the typed words, bold where they match
const mark = (title, q) => { const t = esc(title), w = q.trim(); if (!w) return t; const i = title.toLowerCase().indexOf(w.toLowerCase()); return i < 0 ? t : esc(title.slice(0, i)) + '<em>' + esc(title.slice(i, i + w.length)) + '</em>' + esc(title.slice(i + w.length)); };
const score = (r, q) => { const t = r.title.toLowerCase(), w = q.toLowerCase(); return t === w ? 4 : t.startsWith(w) ? 3 : new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t) ? 2 : 1; };

// "add milk to grocery", "buy milk", "note the gate code", "remind me to call Sam" -> {dest, title}
export function addIntent(q) {
  const t = q.trim(); let m;
  if ((m = /^add\s+(.+?)\s+to\s+(?:my\s+|the\s+)?(grocery|shopping(?:\s+list)?|to-?do|tasks?|schedule|notes?)$/i.exec(t))) return { dest: /groc|shop/i.test(m[2]) ? 'Grocery' : /sched/i.test(m[2]) ? 'Schedule' : /note/i.test(m[2]) ? 'Notes' : 'To-Do', title: m[1] };
  if ((m = /^(?:buy|get|need)\s+(.+)$/i.exec(t))) return { dest: 'Grocery', title: m[1] };
  if ((m = /^note:?\s+(.+)$/i.exec(t))) return { dest: 'Notes', title: m[1] };
  if ((m = /^(?:remind me to|todo:?|task:?)\s+(.+)$/i.exec(t))) return { dest: 'To-Do', title: m[1] };
  return null;
}
const DEST = { 'To-Do': ['todo', 'circle-check-big'], Grocery: ['grocery', 'shopping-basket'], Schedule: ['schedule', 'calendar-clock'], Notes: ['notes', 'notebook-pen'] };

// ----- the commands an answer can be built from: the AI picks one (command.interpret); the numbers are worked out here, from the apps' own data -----
export const ASK = [{ id: 'spent', args: ['category', 'period'] }, { id: 'tasks_due', args: ['period'] }, { id: 'shopping_list', args: [] }, { id: 'when_is', args: ['event'] }, { id: 'find', args: ['text'] }];
async function compute(h, r, today, owned) {
  const a = (r && r.args) || {}, per = String(a.period || 'this month'), span = range(per, today) || range('this month', today), label = range(per, today) ? per.toLowerCase() : 'this month';
  const inSpan = (d) => d && d >= span[0] && d <= span[1];
  switch (r && r.command) {
    case 'spent': {
      if (!owned('budget')) break;
      const [e, M, { fmtMoney }] = await Promise.all([h.engine('budget'), import('../engines/budget/month.js'), import('../engines/budget/core.js')]); await e.loadCurrency?.();
      const book = await e.book(), cl = M.catLookup(book), want = String(a.category || '').toLowerCase().trim();
      const list = ['personal', 'shared'].flatMap((sc) => M.L(book, sc, 'transactions').map((t) => ({ t, cat: cl.name(sc, t.categoryId) || '' }))).filter(({ t, cat }) => t.type === 'expense' && inSpan(t.date) && (!want || cat.toLowerCase().includes(want) || String(t.note || '').toLowerCase().includes(want)));
      const sum = list.reduce((s, x) => s + Number(x.t.amount || 0), 0);
      return { app: 'budget', title: `${want ? cap(want) : 'Spending'} ${label}`, big: fmtMoney(sum), sub: `${list.length} expense${list.length === 1 ? '' : 's'}, ${friendly(span[0])} to ${friendly(span[1])}`, rows: list.sort((x, y) => String(y.t.date).localeCompare(x.t.date)).slice(0, 4).map(({ t, cat }) => [t.note || cat, friendly(t.date), fmtMoney(t.amount)]) };
    }
    case 'tasks_due': {
      if (!owned('todo')) break;
      const list = (await (await h.adapter('todo')).list()).filter((t) => !t.done && inSpan(t.due)).sort((x, y) => String(x.due).localeCompare(y.due));
      return { app: 'todo', title: `Tasks due ${label}`, big: String(list.length), sub: list.length === 1 ? 'task to do' : 'tasks to do', rows: list.slice(0, 4).map((t) => [t.title, friendly(t.due), '']) };
    }
    case 'shopping_list': {
      if (!owned('grocery')) break;
      const list = await (await h.adapter('grocery')).listed();
      return { app: 'grocery', title: 'Shopping list', big: String(list.length), sub: list.length === 1 ? 'thing on the list' : 'things on the list', rows: list.slice(0, 4).map((n) => [n, '', '']) };
    }
    case 'when_is': {
      if (!owned('calendar') || !a.event) break;
      const items = (await (await h.engine('calendar')).view.search(String(a.event))).items.filter((i) => i.date >= today).sort((x, y) => String(x.date).localeCompare(y.date));
      if (!items.length) return { app: 'calendar', title: cap(String(a.event)), big: 'Nothing coming up', sub: 'No event with that name from today on', rows: [] };
      return { app: 'calendar', title: items[0].title, big: friendly(items[0].date), sub: items[0].place || (items[0].start ? 'at ' + items[0].start : ''), rows: items.slice(1, 4).map((i) => [i.title, friendly(i.date), '']) };
    }
    case 'find': return { find: String(a.text || '') };
    default: break;
  }
  return { none: true };
}
async function answer(t, today, owned) {
  const h = await getHub(), { aiOff } = await import('./today/settings-voice.js');
  if (!h.call) return { off: 'AI is off: there is no AI key yet.' };
  if (h.ai && !(await h.ai.load())) return { off: 'AI is off. Turn it on to get answers here.', turnOn: true };
  try {
    const r = await h.call('aiRun', { task: 'command.interpret', input: { text: t.slice(0, 200), commands: ASK } });
    if (!r || r.ok === false || r.source === 'rules') return { off: aiOff(r && (r.reason || r.code)) };
    return await compute(h, r.result, today, owned);
  } catch (e) { return { off: aiOff(`${(e && e.code) || ''} ${(e && e.message) || ''}`) }; }
}

// ----- one Search: state, results and drawing; `el` holds the field, the results and the preview -----
function createSearch(el, ctx, { overlay, close }) {
  const S = { text: '', toks: [], sel: 0, opts: [], ans: null, ansFor: '', run: 0 }, owned = ctx.owned || (() => true);
  const may = (kind) => !ctx.people || !ctx.people.canEdit || ctx.people.canEdit(kind);
  const people = () => [ctx.account?.me?.(), ctx.account?.partner?.()].filter(Boolean).map((p) => ({ id: p.uid, name: String(p.displayName || '').split(/\s+/)[0] })).filter((p) => p.name);
  const input = () => el.querySelector('#search-q');
  // what the leading words could become: a token for an app, a person or a date
  const candidate = () => {
    const w = S.text.trim().toLowerCase(); if (!w) return null;
    const app = Object.keys(APPS).find((k) => owned(k) && APPS[k][0].toLowerCase() === w); if (app) return { t: 'app', v: app, label: APPS[app][0], icon: APPS[app][1] };
    const p = people().find((x) => x.name.toLowerCase() === w); if (p) return { t: 'person', v: p.id, label: p.name, icon: 'user' };
    if (DATES.includes(w)) return { t: 'date', v: w, label: cap(w), icon: 'calendar-days' };
    return null;
  };
  const tokenise = (c) => { S.toks = S.toks.filter((x) => x.t !== c.t).concat(c); S.text = ''; S.sel = 0; draw(true); input()?.focus(); };
  const keep = (r) => S.toks.every((k) => k.t === 'app' ? r.app === k.v : k.t === 'person' ? String(r.who || '').includes(k.v) || r.hay.includes(k.label.toLowerCase()) : (() => { const s = range(k.v, ctx.today()); return !!(s && r.date && r.date >= s[0] && r.date <= s[1]); })());
  const go = (fn) => async () => { try { await fn(); } catch (e) { say(e && e.message ? e.message : 'That did not work. Try again.'); } };
  const done = () => { forget(); ctx.refresh?.(); };
  const open = (app) => { close(); ctx.act('open', app); };
  const addRow = (dest, title, top) => ({ kind: 'add', app: DEST[dest][0], icon: top ? 'plus' : DEST[dest][1], title: `${dest === 'Notes' ? 'New note' : dest === 'Schedule' ? 'Add to Schedule' : 'Add'}: ${title}`, html: dest === 'Notes' ? `New note: <em>${esc(title)}</em>` : `Add <em>${esc(title)}</em> to ${dest}`, sub: { 'To-Do': 'To-Do, no date', Grocery: 'Shopping list', Schedule: 'Schedule, today', Notes: 'Notes' }[dest],
    dest, label: dest === 'Notes' ? 'Save note' : 'Add', run: save(dest, title, false), share: dest === 'To-Do' && ctx.account?.partner?.() ? save(dest, title, true) : null });
  const save = (dest, title, shared) => go(async () => { const [h, q] = await Promise.all([getHub(), import('./today/quick-add.js')]); const r = await q.saveQuick(h, { title, dest, date: '', time: dest === 'Schedule' ? q.timeIn(title) : '', priority: 0, shared }); close(); done(); say(shared ? r.msg + ', shared' : r.msg, r.undo ? async () => { await r.undo(); done(); } : null); });
  const rowOf = (r) => {
    const o = { kind: 'item', app: r.app, icon: r.icon, title: r.title, sub: words(r.sub), r, run: () => open(r.app), acts: [] };
    if (r.app === 'todo' && r.id && !r.done && may('tasks')) o.acts.push({ label: 'Mark done', icon: 'check', run: go(async () => { const a = await (await getHub()).adapter('todo'), x = await a.tick(r.id); if (!x || !x.ok) throw new Error('That task could not be ticked.'); close(); done(); say(`${r.title} done`, x.undo ? async () => { await x.undo(); done(); } : null); }) });
    if (r.app === 'grocery' && r.product && may('grocery')) o.acts.push({ label: 'Add to list', icon: 'plus', run: go(async () => { const a = await (await getHub()).adapter('grocery'), ids = await a.addLines([{ name: r.title }]); if (!ids.length) throw new Error('Not added'); close(); done(); say(`${r.title} added to Grocery`, () => a.removeLines(ids).then(done)); }) });
    return o;
  };
  const dests = async () => (await import('./today/quick-add.js')).destsFor({ owned, may });
  async function results() {
    const mine = ++S.run, cand = candidate(), groups = await found(mine); if (!groups) return null;
    // the words could be a filter: offered right under the Top Hit (Tab or a click makes the token)
    if (cand) groups.splice(groups[0] && groups[0].h === 'Top Hit' ? 1 : 0, 0, { h: 'Filter', rows: [{ kind: 'tok', app: cand.t === 'app' ? cand.v : 'today', icon: cand.icon, title: cand.t === 'app' ? `Search in ${cand.label}` : cand.t === 'person' ? `With ${cand.label}` : cand.label, sub: 'Press Tab to filter', run: () => tokenise(cand) }] });
    return groups;
  }
  async function found(mine) {
    const t = S.text.trim(), appTok = S.toks.find((k) => k.t === 'app'), groups = [];
    if (!t) {
      if (appTok) groups.push({ h: 'Top Hit', rows: [{ kind: 'app', app: appTok.v, icon: ICON(appTok.v), title: `Open ${NAME[appTok.v]}`, sub: 'App', run: () => open(appTok.v) }] });
      const recent = prefs.getJSON('searchRecent', []);
      if (recent.length && !S.toks.length) groups.push({ h: 'Recent', rows: recent.map((x) => ({ kind: 'recent', app: 'today', icon: 'history', title: x, sub: '', run: () => { S.text = x; draw(true); } })) });
      return groups;
    }
    if (QUESTION.test(t) && !S.toks.length) {
      if (S.ansFor !== t) { S.ansFor = t; S.ans = null; answer(t, ctx.today(), owned).then((a) => { if (S.ansFor !== t || mine !== S.run) return; if (a.find) { S.text = a.find; S.ansFor = ''; draw(true); return; } S.ans = a; draw(); }); }
      const a = S.ans;
      groups.push({ h: 'Answer', rows: [{ kind: 'answer', app: a && a.app ? a.app : 'today', icon: 'sparkles', title: !a ? 'Thinking…' : a.off ? 'Answers need AI' : a.none ? 'No answer for that' : a.title, sub: !a ? t : a.off ? a.off : a.none ? 'Try a few words instead of a question.' : `${a.big}, ${a.sub}`, a,
        label: a && a.turnOn ? 'Turn on AI' : a && a.app ? 'Open ' + NAME[a.app] : '', run: go(async () => { if (a && a.turnOn) { S.ansFor = ''; ctx.sheets((x) => x.setting('ai-consent')); return; } if (a && a.app) open(a.app); }) }] });
      return groups;
    }
    const names = [...Object.keys(APPS).filter((k) => owned(k)).map((k) => ({ app: k, icon: APPS[k][1], title: APPS[k][0], sub: 'App' })), ...Object.keys(KINDS).filter((k) => owned(KINDS[k][1])).map((k) => ({ app: KINDS[k][1] === 'today' && APPS[k] ? k : KINDS[k][1], icon: KINDS[k][2], title: KINDS[k][0], sub: 'Widget' }))]
      .filter((x) => x.title.toLowerCase().includes(t.toLowerCase()) && (!appTok || x.app === appTok.v)).filter((x, i, l) => l.findIndex((y) => y.title === x.title) === i);
    let rows = known(t); if (!rows) { searchContent(t, () => { if (mine === S.run && S.text.trim() === t) draw(); }); }
    const items = (rows || []).filter(keep).map((r) => ({ r, s: score(r, t) })).sort((a, b) => b.s - a.s).map((x) => rowOf(x.r));
    const explicit = addIntent(t), can = await dests(); if (mine !== S.run) return null;
    const exact = items.find((o) => o.r.app === 'grocery' && o.r.product && o.r.title.toLowerCase() === t.toLowerCase());
    const pick = explicit && can.includes(explicit.dest) ? explicit : exact && can.includes('Grocery') ? { dest: 'Grocery', title: t } : null;
    const guess = pick || (can.length && !appTok ? { dest: can.includes((await import('./today/quick.js')).quickDest(t)) ? (await import('./today/quick.js')).quickDest(t) : can[0], title: t } : null);
    const appRows = names.map((x) => ({ kind: 'app', app: x.app, icon: x.icon, title: x.title, sub: x.sub, run: () => open(x.app) }));
    const top = pick ? addRow(pick.dest, pick.title, true) : appRows.length && appRows[0].title.toLowerCase() === t.toLowerCase() ? appRows.shift() : items.length ? items.shift() : rows && guess ? addRow(guess.dest, guess.title, true) : null;
    if (top) groups.push({ h: 'Top Hit', rows: [top] });
    if (top && top.kind === 'add') {
      const more = can.filter((d) => d !== top.dest).map((d) => addRow(d, pick ? pick.title : t));
      more.push({ kind: 'sheet', app: 'today', icon: 'plus', title: 'More ways to add…', sub: 'Date, time, who sees it', run: () => { close(); ctx.act('quick.open'); const v = pick ? pick.title : t; let n = 0; const fill = () => { const i = document.getElementById('qa'); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } else if (++n < 50) setTimeout(fill, 30); }; fill(); } });
      groups.push({ h: 'More ways to add', rows: more });
    }
    if (appRows.length) groups.push({ h: 'Apps', rows: appRows.slice(0, 4) });
    const byApp = new Map(); for (const o of items) { if (!byApp.has(o.app)) byApp.set(o.app, []); byApp.get(o.app).push(o); }
    for (const [app, list] of byApp) groups.push({ h: NAME[app] || cap(app), rows: list.slice(0, overlay ? 4 : 5) });
    if (!rows) groups.push({ h: '', rows: [{ kind: 'wait', app: 'today', icon: 'search', title: 'Searching…', sub: '', run: () => {} }] });
    else if (top && top.kind !== 'add' && guess) groups.push({ h: 'Add', rows: [addRow(guess.dest, guess.title)] });
    else if (!top) groups.push({ h: '', rows: [{ kind: 'none', app: 'today', icon: 'search', title: `No results for “${t}”`, sub: '', run: () => {} }] });
    return groups;
  }
  // Wren, the assistant, answers: the mascot thinks while the answer comes, then rests (design/brand/wrenna/mascot)
  const wren = (o) => { const st = !o.a ? 'thinking' : o.a.off || o.a.none ? 'idle' : 'done'; return `<span class="ns-tile ns-wren">${pair({ light: BRAND.mascot(st, false), dark: BRAND.mascot(st, true) }, 'alt="" width="28" height="28"')}</span>`; };
  const tileOf = (o) => (o.kind === 'answer' ? wren(o) : `<span class="ns-tile">${ic(o.icon)}</span>`);
  const optHTML = (o, i, top) => {
    const sel = i === S.sel, act = o.acts && o.acts[0], amt = o.r && /\$|€|£|₹|\d+\.\d\d/.test(o.sub) && o.sub.split(' · ').find((x) => /\d/.test(x) && /\$|€|£|₹/.test(x));
    return `<div class="ns-o${sel ? ' is-sel' : ''}${top ? ' ns-top' : ''}" role="option" id="ns-o${i}" data-i="${i}" data-app="${o.app}" aria-selected="${sel}">${tileOf(o)}` +
      `<span class="ns-tx"><b>${o.html || mark(o.title, S.text)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${amt ? `<span class="ns-amt">${esc(amt)}</span>` : ''}` +
      `${act && sel && overlay ? `<button type="button" class="ns-act" tabindex="-1" data-ns-do="${i}">${ic(act.icon)}${esc(act.label)}</button>` : ''}` +
      `${top ? `<span class="ns-thb">${o.kind === 'item' || o.kind === 'app' ? `<button type="button" class="btn btn--neutral" data-ns-open="${i}">Open</button>` : o.kind === 'add' ? `<button type="button" class="btn btn--neutral" data-ns-more>Edit</button>${o.share ? `<button type="button" class="btn btn--neutral" data-ns-shared="${i}">Add shared</button>` : ''}` : ''}${act ? `<button type="button" class="btn btn--primary" data-ns-do="${i}">${ic(act.icon)}${esc(act.label)}</button>` : o.kind === 'add' ? `<button type="button" class="btn btn--primary" data-ns-run="${i}">${ic('plus')}${esc(o.label)}</button>` : o.label ? `<button type="button" class="btn btn--primary" data-ns-run="${i}">${esc(o.label)}</button>` : ''}</span>` : ''}</div>`;
  };
  // the preview pane (laptop): the selected row in full, with its actions
  const preview = (o) => {
    if (!o || ['wait', 'none', 'recent', 'tok'].includes(o.kind)) return '';
    const noApp = o.kind === 'answer' && !(o.a && o.a.app), head = `<div class="ns-pa" data-app="${o.app}">${noApp ? wren(o) : `<span class="ns-tile">${ic(ICON(o.app))}</span>`}<span><b>${esc(noApp ? BRAND.assistant : NAME[o.app] || 'Today')}</b>${o.kind === 'add' ? (o.dest === 'Grocery' ? 'Shared list' : 'New') : o.kind === 'app' ? 'App' : ''}</span></div>`;
    const btn = (attr, label, pri, icon) => `<button type="button" class="btn ${pri ? 'btn--primary' : 'btn--neutral'}" ${attr}>${icon ? ic(icon) : ''}${esc(label)}</button>`;
    if (o.kind === 'answer') { const a = o.a || {};
      return head + (a.big ? `<p class="ns-big">${esc(a.big)}</p><p class="ns-bsub">${esc(a.sub)}</p>${a.rows && a.rows.length ? `<dl class="ns-dl ns-dl3">${a.rows.map(([x, d, n]) => `<dt>${esc(x)}</dt><dd>${esc(d)}</dd><dd>${esc(n)}</dd>`).join('')}</dl>` : ''}` : `<h3>${esc(o.title)}</h3><p class="ns-note">${esc(o.sub)}</p>`) +
        `<div class="ns-pva">${o.label ? btn(`data-ns-run="${S.sel}"`, o.label, true) : ''}</div>`; }
    const parts = String(o.sub || '').split(/ · |, /).filter(Boolean), rows = o.kind === 'item' ? parts.slice(1) : [];
    const dl = o.kind === 'add' ? `<dl class="ns-dl"><dt>Adds to</dt><dd>${esc(o.dest)}</dd><dt>What</dt><dd>${esc(o.title.replace(/^[^:]+: /, ''))}</dd></dl><p class="ns-note">${o.dest === 'Grocery' ? 'Goes on the shared shopping list.' : o.dest === 'To-Do' ? 'A task with no date. Change it in To-Do.' : o.dest === 'Notes' ? 'A new note.' : 'A block on today’s Schedule.'}</p>`
      : `<dl class="ns-dl"><dt>Kind</dt><dd>${esc(parts[0] || o.sub || '')}</dd>${rows.map((x) => { const m = /^(due|on|at)\s+(.+)$/i.exec(x); return m ? `<dt>${esc(cap(m[1]))}</dt><dd>${esc(m[2])}</dd>` : `<dt>Detail</dt><dd>${esc(x)}</dd>`; }).join('')}</dl>`;
    const acts = (o.acts || []).map((a, k) => btn(`data-ns-do="${S.sel}" data-k="${k}"`, a.label, !k, a.icon)).join('');
    return head + `<h3>${esc(o.kind === 'add' ? o.title.replace(/^([^:]+): (.+)$/, (m0, a, b) => (a === 'Add' ? `Add ${b}` : `${a}: ${b}`)) : o.title)}</h3>` + dl +
      `<div class="ns-pva">${o.kind === 'add' ? btn('data-ns-more', 'Edit details') + (o.share ? btn(`data-ns-shared="${S.sel}"`, 'Add shared') : '') + btn(`data-ns-run="${S.sel}"`, o.label, true, 'plus') : btn(`data-ns-open="${S.sel}"`, 'Open', !acts) + acts}</div>`;
  };
  let lastHTML = '';
  async function draw(fieldToo) {
    const groups = await results(); if (!groups) return;
    S.opts = groups.flatMap((g) => g.rows); if (S.sel >= S.opts.length) S.sel = Math.max(0, S.opts.length - 1);
    if (fieldToo) { const i = input(); if (i && i.value !== S.text) i.value = S.text; el.querySelector('.ns-toks').innerHTML = S.toks.map((k, j) => `<button type="button" class="ns-tok" data-ns-tok="${j}" aria-label="Remove filter ${esc(k.label)}">${ic(k.icon)}${esc(k.label)}</button>`).join(''); }
    let n = 0; const html = groups.map((g) => `<div class="ns-g" role="group"${g.h ? ` aria-label="${esc(g.h)}"` : ''}>${g.h ? `<p class="ns-gh" aria-hidden="true">${esc(g.h)}</p>` : ''}<div class="ns-ig">${g.rows.map((o) => optHTML(o, n++, g.h === 'Top Hit' || g.h === 'Answer')).join('')}</div></div>`).join('');
    const list = el.querySelector('#ns-list'); if (html !== lastHTML) { list.innerHTML = html; lastHTML = html; }
    const pv = el.querySelector('.ns-pv'); if (pv) { const h = preview(S.opts[S.sel]); if (pv.innerHTML !== h) pv.innerHTML = h; }
    const i = input(); if (i) { i.setAttribute('aria-activedescendant', S.opts.length ? 'ns-o' + S.sel : ''); }
    el.querySelector('.ns-x')?.toggleAttribute('hidden', !S.text && !S.toks.length);
    el.querySelector('#ns-o' + S.sel)?.scrollIntoView?.({ block: 'nearest' });
  }
  const remember = () => { const t = S.text.trim(); if (t.length < 2 || QUESTION.test(t)) return; prefs.setJSON('searchRecent', [t, ...prefs.getJSON('searchRecent', []).filter((x) => x !== t)].slice(0, 5)); };
  const runOpt = (i, how = 'run') => { const o = S.opts[i]; if (!o) return; remember(); if (how === 'open') return o.r ? open(o.r.app) : o.app && open(o.app); if (how === 'do' && o.acts && o.acts.length) return o.acts[0].run(); return o.run && o.run(); };
  el.addEventListener('input', (e) => { if (e.target.id !== 'search-q') return; e.stopPropagation(); S.text = e.target.value; S.sel = 0; ctx.search?.(S.text); draw(); }, true);
  el.addEventListener('keydown', (e) => {
    if (e.target.id !== 'search-q') return;
    const n = S.opts.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) { S.sel = (S.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; draw(); } }
    else if (e.key === 'Enter') { e.preventDefault(); runOpt(S.sel, e.metaKey || e.ctrlKey ? 'open' : e.shiftKey ? 'do' : 'run'); }
    else if (e.key === 'Tab' && !e.shiftKey && candidate()) { e.preventDefault(); tokenise(candidate()); }
    else if (e.key === 'Backspace' && !e.target.value && e.target.selectionStart === 0 && S.toks.length) { e.preventDefault(); S.toks.pop(); draw(true); }
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ns-do],[data-ns-shared],[data-ns-run],[data-ns-open],[data-ns-more],[data-ns-tok],.ns-x,.ns-o'); if (!b) return;
    if (b.matches('.ns-x')) { S.text = ''; S.toks = []; S.sel = 0; ctx.search?.(''); draw(true); input()?.focus(); return; }
    if (b.dataset.nsTok != null) { S.toks.splice(+b.dataset.nsTok, 1); draw(true); input()?.focus(); return; }
    if (b.dataset.nsMore != null) { const o = S.opts.find((x) => x.kind === 'sheet') || null; if (o) o.run(); else { close(); ctx.act('quick.open'); } return; }
    if (b.dataset.nsShared != null) { remember(); return S.opts[+b.dataset.nsShared]?.share?.(); }
    if (b.dataset.nsDo != null) { const o = S.opts[+b.dataset.nsDo]; remember(); return o && o.acts && o.acts[+(b.dataset.k || 0)]?.run(); }
    if (b.dataset.nsRun != null) return runOpt(+b.dataset.nsRun);
    if (b.dataset.nsOpen != null) return runOpt(+b.dataset.nsOpen, 'open');
    const i = +b.dataset.i; if (overlay && i !== S.sel && e.detail < 2) { S.sel = i; draw(); if (!matchMedia('(pointer:coarse)').matches) return; } runOpt(i);
  });
  el.addEventListener('pointermove', (e) => { const o = e.target.closest('.ns-o'); if (!o || e.pointerType === 'touch') return; el.querySelectorAll('.ns-o.is-hov').forEach((x) => x !== o && x.classList.remove('is-hov')); o.classList.add('is-hov'); });
  return { S, draw, set(text) { S.text = text; draw(true); } };
}

const FIELD = (q, page) => `<div class="ns-field">${ic('search', 'ns-lead')}<span class="ns-toks"></span><input class="ns-in" id="search-q" type="search" role="combobox" aria-expanded="true" aria-controls="ns-list" aria-autocomplete="list" aria-label="Search or add anything" placeholder="Search or add anything" value="${esc(q || '')}" autocomplete="off" spellcheck="false" enterkeyhint="go"><button type="button" class="ns-x" aria-label="Clear search"${q ? '' : ' hidden'}>${ic('x')}</button>${page ? '<a class="ns-cancel" href="#today" data-act="nav|today">Cancel</a>' : ''}</div>`;
const BODY = '<div class="ns-body"><div class="ns-res" id="ns-list" role="listbox" aria-label="Results"></div><div class="ns-pv" aria-live="polite"></div></div>';

// the phone's Search screen (and #search on a laptop): the field is drawn with the screen, the results come in here
export const pageHTML = (q = '') => `<h1 class="sr-only">Search</h1><div class="ns-page" data-search-page>${FIELD(q, true)}${BODY}</div>`;
export function mountPage(host, ctx) {
  if (!host || host.dataset.on) return; host.dataset.on = '1';
  const s = createSearch(host, ctx, { overlay: false, close: () => {} }), i = host.querySelector('#search-q');
  s.S.text = i.value; s.draw(true); if (!matchMedia('(pointer:coarse)').matches || !i.value) setTimeout(() => i.focus({ preventScroll: true }), 0);
  host.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.id === 'search-q') { e.preventDefault(); if (i.value || s.S.toks.length) { s.S.toks = []; s.set(''); ctx.search?.(''); } else ctx.router.go('today'); } });
}

// the laptop overlay: scale-and-fade in (motion.md), the page behind is inert, Escape or a click outside closes it, focus goes back
let live = null;
export function openSpot(ctx) {
  if (live) { live.input.focus(); live.input.select(); return live; }
  const opener = document.activeElement, host = document.createElement('div'); host.className = 'ns-layer';
  host.innerHTML = `<div class="ns-scrim" data-ns-close></div><div class="ns-spot" role="dialog" aria-modal="true" aria-label="Search">${FIELD('', false)}${BODY}</div>`;
  overlayRoot().append(host); const app = appRoot(); if (app) app.inert = true;
  document.querySelectorAll('.hn-row[data-act="hn.spot"]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
  let closing = false;
  const close = () => {
    if (closing) return; closing = true; live = null; host.classList.add('is-out');
    if (app && !sheetCount()) app.inert = false;
    document.querySelectorAll('.hn-row[data-act="hn.spot"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    const gone = () => host.remove(); host.addEventListener('animationend', gone, { once: true }); setTimeout(gone, 260);
    document.removeEventListener('keydown', keys);
    if (opener && opener.isConnected && !document.querySelector('.sheet')) opener.focus?.({ preventScroll: true });
  };
  const spot = host.querySelector('.ns-spot'), s = createSearch(spot, ctx, { overlay: true, close }), input = spot.querySelector('#search-q');
  const keys = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (input.value && document.activeElement === input) { s.S.text = ''; s.draw(true); } else close(); return; }
    if (e.key === 'Tab' && !e.defaultPrevented) {      // focus stays inside Search
      const f = [...spot.querySelectorAll('button:not([hidden]):not([tabindex="-1"]),input,a[href]')].filter((x) => x.offsetParent); if (!f.length) return;
      const k = f.indexOf(document.activeElement);
      if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', keys);
  host.querySelector('[data-ns-close]').addEventListener('click', close);
  s.draw(true); input.focus();
  return (live = { input, close, s });
}
export const closeSpot = () => live && live.close();
