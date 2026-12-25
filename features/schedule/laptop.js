// The Schedule laptop pages (design/laptop-pages-a.html), shown when the app's own page is open on a wide screen; the phone keeps the widget.
// Every change is one of widget.js's s.* actions (or opens its sheet), so both layouts write the same records. s.lp* actions only move about.
import { ic, page, seg, nav, b, ib, moreBtn, menu, bar, empty } from '../pages-a.js';
import { esc, dur, hmOf, hmShow } from './html.js';
import { timesIn } from '../../core/ui/times-in.js';
import { DAY_LONG, DAY_SHORT, MONTHS, LINK_LABEL, dom, longDate } from './model.js';
import { addDays, weekday, startOfWeek } from '../../engines/time/civil.js';
import { WEEK_ORDER } from '../../engines/schedule/blocks.js';
import { DTL } from './widget-views.js';

export const TABS = [['today', 'Today'], ['week', 'This week'], ['routine', 'Routine'], ['insights', 'Insights'], ['settings', ic('settings') + '<span class="sr-only">Settings</span>']];     // the gear: Schedule settings (Settings v2)
export const initPage = () => ({ tab: 'today', off: 0, woff: 0, sel: '', menu: false, day: '', span: 7 });
const short = (d) => `${DAY_SHORT[weekday(d)]} ${dom(d)} ${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)}`;
const ref = (x) => x.date + '~' + x.id;
const mins = (t) => { const [h, mm] = String(t || '0:0').split(':'); return (+h || 0) * 60 + (+mm || 0); };
const lenOf = (x) => { const a = mins(x.start), z = mins(x.end); return z >= a ? z - a : z + 1440 - a; };
const monday = (d) => startOfWeek(d);          // the first day of the week (Language and region; the name stays)
const tick = (act, on, label) => `<button type="button" class="icon-btn" role="checkbox" aria-checked="${!!on}" data-act="${esc(act)}" aria-label="${esc(label)}"><i class="rd">${on ? ic('check') : ''}</i></button>`;

async function dayOf(ctx, date) {
  const { m, S } = ctx, at = m.b.days.findIndex((d) => d.date === date); if (at >= 0) return m.b.days[at];
  const r = await S.dayOn(date); if (r.day) { m.extra[date] = r.day; return r.day; }
  return S.day(date);
}
const itemsOf = (m, d) => d.items.filter((x) => !m.hidden().has(x.cat)).filter((x) => x.type !== 'travel' && x.cat !== 'sleep').filter((x) => !(d.date === m.b.today && m.ui.hidePast && ['done', 'missed', 'past'].includes(x.state)));
const catStyle = (m, x) => `--c:${m.catColor(x.cat)}`;

export async function schedulePage(ctx) {
  const { m, S, P } = ctx, today = m.b.today;
  const routine = await S.week(), none = !WEEK_ORDER.some((k) => (routine[k] || {}).blocks && routine[k].blocks.length);
  const tab = TABS.some(([k]) => k === P.tab) ? P.tab : 'today';
  const f = m.focus && m.focus();
  const fpill = f ? `<span class="pill a"><span data-focus-left>${esc(f.left)}</span> ${esc(f.label)}${ib('s.f.pause', f.paused ? 'play' : 'pause', f.paused ? 'Resume focus' : 'Pause focus')}${ib('s.f.end', 'x', 'End focus')}</span>` : '';
  const ban = m.b.banner;
  const banner = ban ? `<div class="box" role="group" aria-label="Reminder"><span class="ci a">${ic('bell')}</span><div class="tx"><b>${esc(ban.title)}</b><span>${esc(ban.sub || ban.body || ban.start || '')}</span></div>${b('s.bn.done', 'Done', 'pri sm')}${b('s.bn.snooze', 'In 10 min', 'sm')}${ib('s.bn.x', 'x', 'Dismiss')}</div>` : '';
  const rp = m.b.replan, replan = rp && rp.card ? `<div class="box"><span class="ci a">${ic('calendar-clock')}</span><div class="tx"><b>${esc(rp.card.title)}</b><span>${esc(timesIn(rp.card.ask))}</span></div>${b('s.rp.open', 'Review', 'sm')}</div>` : '';
  const cards = (m.b.cards || []).map((c) => `<div class="box"><span class="ci a">${ic(c.kind === 'morning' ? 'sunrise' : 'moon')}</span><div class="tx"><b>${esc(c.title)}</b><span>${esc(timesIn(String(c.text).replace(/^Your day: /, '')))}</span></div>${b('s.rv.open|' + c.kind, 'Open', 'sm')}</div>`).join('');

  // ---------- Today ----------
  async function todayPage() {
    const date = addDays(today, P.off), d = await dayOf(ctx, date), list = itemsOf(m, d), now = d.date === today;
    const sel = P.sel ? list.find((x) => ref(x) === P.sel) : null;
    // the day as a timeline (CEO 2026-12-24): each row as tall as it lasts, open time between rows, the time now as a line
    let lastEnd = null; const gapBefore = (x) => { const g = lastEnd != null ? x.start - lastEnd : 0, nowIn = now && m.b.now >= lastEnd && m.b.now < x.start; lastEnd = Math.max(lastEnd == null ? x.end : lastEnd, x.end); return g >= DTL.gapMin ? `<button type="button" class="tgap${nowIn ? ' nowgap' : ''}" data-act="s.ft.open" style="--h:${Math.round(Math.min(64, Math.max(28, g * 0.35)))}px${nowIn ? ';--n:' + ((m.b.now - (x.start - g)) / g).toFixed(3) : ''}">${esc(dur(g))} free</button>` : ''; };
    const hOf = (x) => Math.round(Math.min(DTL.max, Math.max(DTL.min, (x.end - x.start) * DTL.pxPerMin)));
    const rows = list.map((x) => gapBefore(x) + (() => {
      const isNow = x.state === 'now' && x.type === 'block', done = x.done, links = x.link ? (LINK_LABEL[x.link.app] || x.link.label || '') : '';
      const sub = isNow ? `Until ${hmShow(x.endHM)}, ${dur(x.end - m.b.now)} left` : `${hmShow(x.startHM)} to ${hmShow(x.endHM)}, ${dur(x.end - x.start)}${links ? ', with ' + links : ''}${x.state === 'missed' ? ', not ticked' : ''}`;
      const main = `<button type="button" class="open" data-act="s.lpsel|${ref(x)}"><span class="tm">${hmShow(x.startHM)}</span><i class="tbar" style="${catStyle(m, x)}"></i><span class="tx"><b>${ic(m.catIcon(x.cat), 'icon--s tic')}${esc(x.title)}</b><span>${esc(sub)}</span></span></button>`;
      if (isNow) return `<div class="tb now" style="--h:${hOf(x)}px">${main}<div class="tbx">${bar((m.b.now - x.start) / Math.max(1, x.end - x.start))}<div class="acts">${b('s.b.focus|' + ref(x), 'Focus', 'pri sm', 'target')}${b('s.b.tick|' + ref(x), 'Mark block done', 'sm')}</div></div></div>`;
      return `<div class="tb${done ? ' done' : ''}${sel && ref(x) === ref(sel) ? ' sel' : ''}" style="--h:${hOf(x)}px">${main}${x.type === 'block' ? tick('s.b.tick|' + ref(x), done, (done ? 'Untick ' : 'Tick ') + x.title) : ''}</div>`;
    })()).join('') || '<p class="sub">Nothing planned on this day.</p>';
    const timeline = `<div class="col">${now ? banner + replan + cards : ''}<div class="tln">${rows}</div></div>`;
    if (sel) return `<div class="cols">${timeline}${detail(sel, d)}</div>`;
    const c = d.progress, next = now ? m.nextUp() : null;
    const linked = Object.entries(m.b.linked).filter(([k]) => k.startsWith(date + '|')).flatMap(([k, v]) => (v.tasks || []).map((t) => ({ ...t, block: (d.items.find((x) => x.id === k.slice(11)) || {}).title })));
    let loose = []; try { loose = now && m.apps.tasks && m.apps.tasks.unplaced ? ((await m.apps.tasks.unplaced()) || []) : []; } catch { loose = []; }
    const tasks = [...linked.map((t) => `<div class="rw t">${tick(`s.lk.tick|tasks~${t.id}~${t.done ? 0 : 1}`, t.done, (t.done ? 'Untick ' : 'Tick ') + t.title)}<button type="button" class="open" data-act="s.tk.open|${esc(t.id)}"><span class="tx"><b>${esc(t.title)}</b><span>${t.block ? 'In ' + esc(t.block) : 'No block yet'}</span></span></button>${t.done ? '' : b('s.t.focus|' + t.id, 'Focus', 'sm')}</div>`),
      ...loose.slice(0, 6).map((t) => `<div class="rw t"><button type="button" class="open" data-act="s.tk.open|${esc(t.id)}"><span class="ci">${ic('circle-dashed')}</span><span class="tx"><b>${esc(t.title)}</b><span>No block yet</span></span></button></div>`)];
    const ring = `<svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label="${c.done} of ${c.total} done"><circle cx="42" cy="42" r="37" fill="none" stroke="var(--color-fill)" stroke-width="9"/><circle cx="42" cy="42" r="37" fill="none" stroke="var(--color-graphic)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * 37}" stroke-dashoffset="${2 * Math.PI * 37 * (1 - (c.total ? c.done / c.total : 0))}" transform="rotate(-90 42 42)"/><text x="42" y="42" text-anchor="middle" fill="var(--color-ink)" font-size="21" font-weight="700">${c.done}</text><text x="42" y="59" text-anchor="middle" fill="var(--color-ink-3)" font-size="12">of ${c.total}</text></svg>`;
    return `<div class="cols">${timeline}<div class="stack"><div class="acts" style="gap:18px">${ring}<div><b>${now ? 'Your day' : esc(longDate(date))}</b><div class="sub">${c.done} block${c.done === 1 ? '' : 's'} done${next ? `, next is ${esc(next.title)} at ${hmShow(next.startHM)}` : ''}</div></div></div>
      ${tasks.length ? `<div><div class="blkh"><h2 class="hh">Tasks</h2><span class="pill">From To-Do</span></div>${tasks.join('')}</div>` : ''}
      ${now ? `<div><div class="blkh"><h2 class="hh">Free time today</h2>${b('s.plan.open', 'Plan my tasks', 'ghost sm')}</div>${m.b.free.map((w) => `<div class="rw t"><div class="tx"><b>${hmShow(w.start)} to ${hmShow(w.end)}</b><span>${dur(w.end - w.start)}</span></div>${b('s.ft.open', 'Fit it in', 'sm')}</div>`).join('') || '<p class="sub">No free time left today.</p>'}</div>` : ''}</div></div>`;
  }
  function detail(x, d) {
    const meta = m.catMeta(x.cat), day = DAY_LONG[weekday(d.date)], travel = d.items.find((q) => q.type === 'travel' && q.forId === x.id);
    const days = WEEK_ORDER.filter((k) => ((routine[k] || {}).blocks || []).some((q) => q.activity === x.title)).map((k) => k.slice(0, 3));
    const linked = m.linkedList(x.date, x.id);
    const dl = [['Category', meta.label], ...(x.link ? [['Links to', LINK_LABEL[x.link.app] || x.link.label || x.link.url || '']] : []), ...(days.length && x.type === 'block' ? [['Repeats', days.join(', ')]] : []), ...(travel ? [['Travel', `${travel.minutes} min, leave at ${travel.startHM}`]] : [])];
    // what sits under the block is ticked right here, as on the phone
    const under = linked.map(([app, l]) => `<div><div class="blkh"><h2 class="hh">${esc(LINK_LABEL[app] || app)}</h2></div>${l.map((q) => { const t = q.title || q.name; return `<div class="rw t">${tick(`s.lk.tick|${app}~${q.id}~${q.done ? 0 : 1}`, q.done, (q.done ? 'Untick ' : 'Tick ') + t)}<div class="tx"><b>${esc(t)}</b></div></div>`; }).join('')}</div>`).join('');
    const block = x.type === 'block';
    return `<aside class="insp" aria-label="${esc(x.title)}"><div class="top"><span class="ci" style="${catStyle(m, x)};background:color-mix(in srgb,var(--c) 18%,var(--color-surface))">${ic(x.link && x.link.app === 'training' ? 'dumbbell' : x.link && x.link.app === 'diet' ? 'utensils' : 'calendar-clock')}</span><div class="tx"><h2>${esc(x.title)}</h2><span class="sub">${d.date === today ? 'Today' : esc(longDate(d.date))}, ${hmShow(x.startHM)} to ${hmShow(x.endHM)}, ${dur(x.end - x.start)}</span></div>${ib('s.lpclose', 'x', 'Close')}</div>${'' /* token-ok: tint mixed from token colours */}
      <dl class="dl">${dl.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${under}
      <div class="acts">${block ? b('s.b.tick|' + ref(x), x.done ? 'Mark not done' : 'Mark block done', 'pri', 'check') + b('s.b.focus|' + ref(x), 'Focus', '', 'target') : ''}${x.link ? b('s.b.link|' + ref(x), 'Open ' + (LINK_LABEL[x.link.app] || 'link'), '', 'external-link') : ''}</div>
      <div class="acts">${block ? b('s.b.skip|' + ref(x), 'Skip today') : ''}${b('s.b.open|' + ref(x), 'Move and more', '', 'clock')}</div>
      <div class="foot">${block ? b(`s.lpedit|${day}|${x.id}`, 'Edit block', '', 'pencil') : b('s.b.open|' + ref(x), 'Edit', '', 'pencil')}</div></aside>`;
  }
  // ---------- This week ----------
  async function weekPage() {
    const start = addDays(monday(today), P.woff * 7), days = [];
    for (let i = 0; i < 7; i++) days.push(await dayOf(ctx, addDays(start, i)));
    const all = days.flatMap((d) => itemsOf(m, d).filter((x) => x.type === 'block')), done = all.filter((x) => x.done).length;
    return `<div class="filters">${seg('View', [['list', 'List'], ['grid', 'Grid']], 'list', 's.lpview')}${b('s.cat.open', 'All categories', 'sm', 'list-filter')}<span class="sp"></span><span class="sub">${done} of ${all.length} blocks done so far</span></div>
      <div class="wkg">${days.map((d) => `<div class="wkc${d.date === today ? ' today' : ''}"><div class="wkh"><span>${DAY_SHORT[weekday(d.date)]}</span><b>${dom(d.date)}</b></div>${itemsOf(m, d).map((x) => `<button type="button" class="wkb${x.done ? ' done' : ''}" style="${catStyle(m, x)}" data-act="s.lpopen|${ref(x)}"><span>${hmShow(x.startHM)}</span><b>${esc(x.title)}</b></button>`).join('')}<button type="button" class="icon-btn wkadd" data-act="s.add.open|${d.date}" aria-label="Add on ${esc(longDate(d.date))}">${ic('plus')}</button></div>`).join('')}</div>`;
  }
  // ---------- Routine ----------
  async function routinePage() {
    const day = P.day || DAY_LONG[weekday(today)], cats = (await S.categories()).cats, list = ((routine[day] || {}).blocks || []).slice().sort((a, z) => mins(a.start) - mins(z.start));
    const { categorize } = await import('../../engines/schedule/categories.js'), pins = (await S.categories()).pins;
    const catOf = (x) => { const k = x.category || categorize(x.activity, cats, pins); return cats.find((c) => c.key === k) || { label: '', color: 'var(--color-graphic)' }; };
    let sugg = []; try { sugg = await S.suggestRoutine(); } catch { sugg = []; }
    const tool = (act, icn, t) => `<div class="rw t"><button type="button" class="open" data-act="${act}"><span class="ci">${ic(icn)}</span><span class="tx"><b>${t}</b></span></button>${ic('chevron-right')}</div>`;
    return `<div class="cols"><div class="col"><div class="filters">${WEEK_ORDER.map((n) => `<button type="button" class="chip" aria-pressed="${n === day}" data-act="s.lpday|${n}">${n.slice(0, 3)}</button>`).join('')}<span class="sp"></span>${b('s.lpcopy|' + day, `Copy ${day} to…`, 'sm', 'copy-plus')}</div>
      <h2 class="hh">${day}<span class="m">${list.length} block${list.length === 1 ? '' : 's'}, ${dur(list.reduce((t, x) => t + lenOf(x), 0))} planned</span></h2>
      <div class="scroll"><table><thead><tr><th>Time</th><th>Block</th><th>Category</th><th>Links to</th></tr></thead><tbody>${list.map((x) => `<tr><td class="lite">${hmShow(x.start)} to ${hmShow(x.end)}</td><td><button type="button" class="open" data-act="s.lpedit|${day}|${esc(x.id)}">${esc(x.activity)}</button></td><td><span class="acts"><span class="dot" style="--c:${catOf(x).color}"></span>${esc(catOf(x).label)}</span></td><td class="lite">${esc(x.link ? LINK_LABEL[x.link.app] || x.link.label || (x.link.app === 'url' ? 'A web link' : '') : '')}</td></tr>`).join('') || '<tr><td colspan="4" class="lite">No blocks on this day.</td></tr>'}</tbody></table></div></div>
      <div class="stack"><div><h2 class="hh">Routine tools</h2>${tool('s.rt.starter', 'layers', 'Start from a template')}${tool('s.rt.paste', 'clipboard-check', 'Paste a timetable')}${tool('s.rt.suggest', 'lightbulb', 'Suggest blocks from what I did')}${tool('s.lpalt|' + day, 'repeat', 'Alternate weeks')}${tool('s.cat.open', 'tag', 'Categories')}${tool('s.rt.lastweek', 'history', 'Copy last week')}</div>
      ${sugg.length ? `<div class="card"><h2 class="hh">Suggested</h2><p>${esc(timesIn(sugg[0].text || sugg[0].why || `${sugg[0].activity}, ${sugg[0].day} at ${sugg[0].start}`))}</p><div class="acts">${b('s.rt.suggest', 'See suggestions')}</div></div>` : ''}</div></div>`;
  }
  // ---------- Insights ----------
  async function insightsPage() {
    const days = []; for (let i = P.span - 1; i >= 0; i--) days.push(await dayOf(ctx, addDays(today, -i)));
    const blocks = days.flatMap((d) => d.items.filter((x) => x.type === 'block' && x.cat !== 'sleep').map((x) => ({ ...x, date: d.date })));
    const due = blocks.filter((x) => x.date < today || x.done || x.end <= m.b.now), done = due.filter((x) => x.done), missed = due.filter((x) => !x.done);
    let row = 0; for (let i = days.length - 1; i >= 0; i--) { const p = days[i].progress; if (p.total && p.done === p.total) row++; else if (days[i].date !== today) break; }
    const by = {}; blocks.forEach((x) => { const r = by[x.cat] || (by[x.cat] = { plan: 0, done: 0 }); r.plan += x.end - x.start; if (x.done) r.done += x.end - x.start; });
    const cats = Object.entries(by).sort((a, z) => z[1].plan - a[1].plan), max = Math.max(1, ...cats.map(([, r]) => r.plan)), h = (n) => Math.round(n / 6) / 10;
    let ins = []; try { ins = (await m.insights()).filter((c) => !c.needs); } catch { ins = []; }
    const review = (icn, t, k, at) => `<div class="rw t"><span class="ci">${ic(icn)}</span><div class="tx"><b>${t}</b><span>${at}</span></div>${b('s.lpreview|' + k, 'Open', 'sm')}</div>`;
    const rv = m.b.settings.review || {};
    return `<div class="cols"><div class="col"><div class="kv"><div><b>${due.length ? Math.round(done.length / due.length * 100) + '%' : '–'}</b><span>Blocks done</span></div><div><b>${row} day${row === 1 ? '' : 's'}</b><span>Closed in a row</span></div><div><b>${missed.length}</b><span>Blocks missed</span></div></div>
      <div class="blk"><h2 class="hh">Time by category</h2>${cats.map(([k, r]) => `<div class="meter"><span class="dot" style="--c:${m.catColor(k)}"></span><span>${esc(m.catMeta(k).label)}</span><span class="pb"><i style="width:${r.done / max * 100}%;background:${m.catColor(k)}"></i></span><span class="amt">${h(r.done)} h<span>of ${h(r.plan)} h planned</span></span></div>`).join('') || '<p class="sub">No blocks yet.</p>'}</div>
      <div class="blk"><h2 class="hh">Missed</h2>${missed.slice(-6).reverse().map((x) => `<div class="rw t"><div class="tx"><b>${esc(x.title)}</b><span>${esc(longDate(x.date))}</span></div></div>`).join('') || '<p class="sub">Nothing missed.</p>'}</div></div>
      <div class="stack">${ins[0] ? `<div class="card"><h2 class="hh">${esc(ins[0].headline)}</h2><p class="sub">${esc(ins[0].support || '')}</p><div>${b('s.ins.open', 'Why?', 'ghost sm')}</div></div>` : ''}
      <div><h2 class="hh">Reviews</h2>${review('sunrise', 'Morning review', 'morning', rv.morning === false ? 'Off' : 'Every morning')}${review('moon', 'Evening review', 'evening', rv.evening === false ? 'Off' : 'Every evening')}${review('calendar-check', 'Your week', 'weekly', 'Any time')}</div></div></div>`;
  }

  // Mine / their name: only while Switch person is on (Settings) and there is someone to look at; the shell does the switching
  const p = ctx.person ? ctx.person() : null;
  const who = p && p.on && p.name ? seg('Whose day', [['me', 'Mine'], ['them', p.name]], p.viewing ? 'them' : 'me', 'person.show') : '';
  let tools, body;
  if (tab === 'settings') { tools = who; body = '<div data-sv-tab="schedule"></div>'; }          // Settings › Schedule in the tab
  else if (none && tab === 'routine') { tools = b('s.lpedit|' + DAY_LONG[weekday(today)], 'Add a block', 'pri', 'plus'); body = empty('calendar-clock', 'No routine yet', 'Start from a template, or add the first block of your day.', b('s.rt.starter', 'Start from a template', 'pri', 'layers') + b('s.lpedit|' + DAY_LONG[weekday(today)], 'Add a block', '', 'plus')); }
  else if (tab === 'today') { tools = fpill + nav(short(addDays(today, P.off)), 'day', 's.lpd|-1', 's.lpd|1') + b('s.lpd|0', 'Today', 'sm') + b('s.add.open|' + addDays(today, P.off), 'Add', 'pri', 'plus'); body = await todayPage(); }
  else if (tab === 'week') { const s = addDays(monday(today), P.woff * 7); tools = fpill + nav(`${dom(s)} ${MONTHS[+s.slice(5, 7) - 1].slice(0, 3)} to ${dom(addDays(s, 6))} ${MONTHS[+addDays(s, 6).slice(5, 7) - 1].slice(0, 3)}`, 'week', 's.lpw|-1', 's.lpw|1') + b('s.lpw|0', 'This week', 'sm') + b('s.add.open|' + today, 'Add', 'pri', 'plus'); body = await weekPage(); }
  else if (tab === 'routine') { tools = fpill + b('s.lpedit|' + (P.day || DAY_LONG[weekday(today)]), 'Add a block', 'pri', 'plus'); body = await routinePage(); }
  else { tools = fpill + seg('How far back', [['7', 'Last 7 days'], ['28', 'Last 4 weeks']], String(P.span), 's.lpspan'); body = await insightsPage(); }
  tools += who + moreBtn('s.lpmore', P.menu);
  const over = P.menu ? menu([
    ['', [['search', 'Search Schedule', 's.srch.open'], ['calendar-days', 'Go to a day', 's.gt.open'], ['eye-off', m.ui.hidePast ? 'Show past blocks' : 'Hide past blocks', 's.past.tog']]],
    ['Plan', [['users', 'Find a time for both', 's.bt.open'], ['zap', 'Plan my tasks', 's.plan.open'], ['clock', 'Find free time', 's.ft.open'], ['list-checks', 'Your day: tasks and chores', 's.day.open'], ['calendar-clock', 'Timeline', 's.tl.open|0'], ['map-pin', 'Travel times and places', 's.set.open'], ['pause', 'Pause for a day or a week', 's.set.open'], ['chart-column', 'Insights', 's.ins.open']]],
    ['Set up', [['tag', 'Categories', 's.cat.open'], ['lock', 'Sharing', 's.sh.open'], ['zap', 'Automations', 's.am.open'], ['bell', 'Reminders', 's.rem.open'], ['calendar-check', 'Google and Outlook', 's.cal.open'], ['settings', 'Schedule settings', 's.settings']]]]) : '';
  return page('schedule', 'Schedule', { tools, tabs: none && tab === 'routine' ? [] : TABS, tab, body, over });
}
// ---------- actions only the pages have ----------
export function pageActs(c) {
  const { m, S, P, draw, go, act, show } = c;
  const edit = async (day, id) => { await show('routine'); await act['rt.day'](day); await act[id ? 'rt.edit' : 'rt.new'](id); };
  return {
    lpd: (v) => { P.off = +v ? P.off + +v : 0; P.sel = ''; return draw(); }, lpw: (v) => { P.woff = +v ? P.woff + +v : 0; return draw(); },
    lpsel: (r) => { P.sel = P.sel === r ? '' : r; return draw(); }, lpclose: () => { P.sel = ''; return draw(); },
    lpopen: (r) => { const d = r.slice(0, 10); P.off = Math.round((Date.parse(d) - Date.parse(m.b.today)) / 864e5); P.sel = r; return go('today'); },
    lpday: (d) => { P.day = d; return draw(); }, lpspan: (v) => { P.span = +v; return draw(); }, lpmore: () => { P.menu = !P.menu; return draw(); },
    lpview: async (v) => { if (v === 'grid') { await show('week'); await act['week.mode']('grid'); } },
    lpedit: (a) => { const [day, id] = a.split('|'); return edit(day, id); },
    lpcopy: async (day) => { await show('routine'); await act['rt.day'](day); await act['rt.copyday'](); },
    lpalt: async (day) => { await show('routine'); await act['rt.day'](day); },
    lpreview: async (k) => { if (k !== 'weekly' && !m.b.cards.some((x) => x.kind === k)) { const x = await (k === 'morning' ? S.morning(m.b.today) : S.evening(m.b.today)); if (x) m.b.cards.push({ ...x, kind: k }); } return show('review', k); },
  };
}
