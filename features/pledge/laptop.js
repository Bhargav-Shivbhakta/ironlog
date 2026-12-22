// Pledge on a laptop, as drawn in design/laptop-pages-b.html (pledge-*): Today, Pledges (list and the open pledge), Recap, Partner. Every control is the
// widget's own data-act="p.<name>"; New, Change, Claim, a missed day, How it is going and Settings are the widget's sheets.
import { mountPage, ic, esc, btn, ibtn, ring, empty } from '../laptop/shell.js';
import { TEMPLATES } from '../../engines/pledge/more.js';
import { SRC } from '../../engines/pledge/sources.js';
import { srcTag } from './widget-views.js';
import { plural, dayName } from './model.js';
import { dayNo } from './widget-views.js';

const tick = (r) => (r.linked || r.quit ? `<span class="lp-tick auto${r.today ? ' on' : ''}" role="img" aria-label="${r.today ? 'Kept today' : r.linked ? 'Ticks itself' : 'Kept unless you slip'}">${ic(r.today ? 'check' : r.linked ? 'zap' : 'shield-check')}</span>`
  : `<button type="button" class="lp-tick${r.today ? ' on' : ''}" data-act="p.check|${r.id}" aria-label="${r.today ? 'Undo check-in: ' : 'Check in: '}${esc(r.p.title)}"${r.dueToday ? '' : ' disabled'}>${r.today ? ic('check') : ''}</button>`);
const src = (r) => (r.p.src && SRC[r.p.src.type] ? srcTag(r.p.src.type) : '<span class="d-src" data-app="pledge">You tick it</span>');
const recapCard = (m) => { const r = m.engine.recap(); return r ? `<div class="lp-card"><p class="lp-lead">${ic('trophy')} Last week</p><h2 class="lp-hh">${esc(r.headline)}</h2><div class="lp-row" style="margin:8px 0 0">${m.engine.canRemind() ? btn('p.remind.recap', 'Remind me at 8 pm', 'sec', 'bell') : ''}${btn('p.sheet|recap', 'This week', 'ghost')}</div></div>` : ''; };
const ideas = (m) => { const have = new Set(m.rows().map((r) => r.p.title.toLowerCase())), seen = new Set();
  return TEMPLATES.filter((t) => { const k = (t.src && SRC[t.src.type] && SRC[t.src.type].app) || 'own'; if (have.has(t.title.toLowerCase()) || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5)
    .map((t) => `<button type="button" class="lp-fr" data-act="p.newFrom|${t.id}"><span>${esc(t.title)}</span><span class="v">${t.src ? srcTag(t.src.type) : 'You tick it'}</span>${ic('chevron-right')}</button>`).join(''); };
const first = (m) => empty('flag', 'Make your first pledge', 'A small promise for a few weeks, with a prize at the end. Apps like Training and Water can tick it for you.', btn('p.new', 'Write my own') + btn('p.sheet|app', 'Restore from a file', 'sec', 'upload')) + `<div class="lp-ideas"><h2 class="lp-hh">Ideas</h2><div class="lp-form">${ideas(m)}</div></div>`;

const pages = {
  today(m) {
    if (!m.active().length) return first(m);
    const d = m.due(), k = m.kept(), rows = m.order(), o = m.engine.offers();
    const offers = o.rest.map((r) => `<div class="lp-card tint"><h2 class="lp-hh">${esc(r.title)} was missed</h2><p class="lp-lead">Use a rest day? ${plural(r.left, 'rest day')} left.</p><div class="lp-row" style="margin:10px 0 0">${btn('p.rest|' + r.id + '~yesterday', 'Use a rest day', 'pri')}</div></div>`).join('') +
      o.last.map((r) => `<div class="lp-card tint"><h2 class="lp-hh">${esc(r.text)}</h2><p class="lp-lead">${esc(r.line)}</p><div class="lp-row" style="margin:10px 0 0">${btn('p.block|' + r.id, 'Add to Schedule', 'pri')}</div></div>`).join('') +
      o.nudge.map((r) => `<div class="lp-card"><h2 class="lp-hh">${esc((m.row(r.id) || { p: {} }).p.title || 'A pledge')} has slipped twice</h2><div class="lp-row" style="margin:10px 0 0">${btn('p.nudgeNow|' + r.id, 'Tell ' + esc(m.name(r.to)))}</div></div>`).join('');
    const list = rows.map((r) => `<div class="lp-rw">${tick(r)}<button type="button" class="lp-tx" data-act="p.sheet|ticket~${r.id}"><b>${esc(r.p.title)}</b>${src(r)}</button><span class="lp-lead">${r.today ? 'Kept' : r.dueToday ? 'Today' : 'Rest day'}</span></div>`).join('');
    return `<div class="lp-cols"><div><div class="lp-sum">${ring(104, d.length ? 100 * k.length / d.length : 0, 10)}<div><p><b>${k.length}</b> of ${d.length} kept today</p><span class="lp-lead">${ic('flame')} ${m.best()}-day streak</span></div></div><div class="lp-list">${list}</div><div class="lp-row" style="margin-top:8px">${btn('p.sheet|all', 'All pledges', 'ghost', 'list-checks')}</div></div><div class="lp-stack">${offers}${recapCard(m)}</div></div>`;
  },
  pledges(m, U) {
    const list = U.show === 'finished' ? [...m.finished(), ...m.claimed()] : m.active();
    if (!m.rows().length) return first(m);
    const r = list.find((x) => x.id === U.sel) || list[0];
    const left = list.map((x) => `<button type="button" class="lp-pick" data-lpsel="${x.id}" aria-pressed="${r && x.id === r.id}"><span class="lp-ci a">${ic(x.p.src && SRC[x.p.src.type] ? SRC[x.p.src.type].icon : 'hand')}</span><span class="lp-tx"><b>${esc(x.p.title)}</b><span>Day ${dayNo(m, x)} of ${x.p.length}</span></span><span class="lp-lead">${x.st === 'kept' ? 'Claim' : x.c.done + ' kept'}</span></button>`).join('') || '<p class="lp-lead">Nothing here yet.</p>';
    const foot = `<div class="lp-row" style="margin-top:10px">${btn('p.sheet|rest~all', 'Pause all', 'ghost', 'clock')}${btn('p.sheet|bin', 'Recently deleted', 'ghost', 'trash-2')}</div>`;
    if (!r) return `<div class="lp-split"><div>${left}${foot}</div><div></div></div>`;
    const cal = m.calendar(r), cells = '<span></span>'.repeat(cal.pad) + cal.cells.map((c) => `<button type="button" class="lp-day ${c.cls}" data-act="p.day|${r.id}~${c.date}"${c.ok ? '' : ' disabled'} aria-label="${esc(dayName(c.date))}: ${c.state}">${c.n}</button>`).join('');
    const line = (i, label, val, act) => `<button type="button" class="lp-fr" data-act="${act}">${ic(i)}<span>${label}</span><span class="v">${val}</span>${ic('chevron-right')}</button>`;
    const prize = m.prizeOf(r);
    const card = `<div class="lp-card lp-open"><div class="lp-blkh"><h2 class="lp-title">${esc(r.p.title)}</h2><span class="lp-row" style="margin:0">${btn('p.sheet|edit~' + r.id, 'Change', 'sec', 'pencil')}${ibtn('p.sheet|why~' + r.id, 'chart-column', 'How it is going')}</span></div>${r.p.why ? `<p class="lp-lead">${esc(r.p.why)}</p>` : ''}` +
      `<div class="lp-stats"><div><b>Day ${dayNo(m, r)} <small>of ${r.p.length}</small></b></div><div><b>${r.c.done}</b><span>Kept</span></div><div><b>${r.c.misses || 0} of ${r.p.misses || 0}</b><span>Misses used</span></div><div><b>${ic('flame')} ${r.c.streak}</b><span>In a row</span></div></div><div class="lp-cal">${cells}</div>` +
      `<div class="lp-pair"><div class="lp-form">${line('gift', 'Prize', esc(prize || 'None'), 'p.sheet|ticket~' + r.id)}${line('zap', 'Ticks from', r.linked ? esc(m.srcName(r.p)) : 'You', 'p.sheet|edit~' + r.id)}</div><div class="lp-form">${line('hand', 'If I miss', '', 'p.sheet|miss~' + r.id)}${line('users', 'Partner', r.p.supporter ? esc(m.name(r.p.supporter.uid)) : 'Nobody', 'p.sheet|partner~' + r.id)}</div></div>` +
      `<div class="lp-row" style="margin:16px 0 0">${r.st === 'kept' ? btn('p.claim|' + r.id, 'Claim the prize', 'pri', 'trophy') : ''}${r.st === 'active' && !r.linked && !r.quit ? btn('p.check|' + r.id, r.today ? 'Kept, undo' : 'Kept today', r.today ? 'sec' : 'pri', 'check') : ''}${r.st === 'active' ? btn('p.rest|' + r.id, 'Take a rest day') : ''}<span class="lp-sp"></span>${btn('p.restart|' + r.id, 'Start over', 'ghost', 'rotate-ccw')}</div></div>`;
    return `<div class="lp-split"><div>${left}${foot}</div>${card}</div>`;
  },
  recap(m, U) {
    const r = m.engine.recap(); if (!r) return '<p class="lp-lead">Nothing to show yet.</p>';
    const rows = r.per.map((x) => `<div class="lp-fr"><span>${esc(x.title)}</span><span class="lp-dots" role="img" aria-label="${x.kept} of ${x.total}">${Array.from({ length: Math.min(x.total, 7) }, (_, i) => `<i class="${i < Math.round(x.kept * Math.min(x.total, 7) / Math.max(1, x.total)) ? 'k' : ''}"></i>`).join('')}</span><span class="v">${x.kept} of ${x.total}</span></div>`).join('');
    return `<div class="lp-cols"><div><p class="lp-total"><b>${r.kept}</b> of ${r.total} ticks kept</p><p class="lp-lead">${esc(r.headline)}</p><div class="lp-row" style="margin:12px 0">${m.engine.canRemind() ? btn('p.remind.recap', 'Remind me at 8 pm', 'pri', 'bell') : ''}${btn('p.sheet|recap', 'Why?', 'ghost')}</div><div class="lp-form">${rows}</div>${r.line ? `<p class="lp-lead" style="margin-top:12px">${ic('info')} ${esc(r.line)}</p>` : ''}</div>` +
      `<div><div class="lp-blkh"><h2 class="lp-hh">New pledge ideas</h2></div><div class="lp-form">${ideas(m)}</div></div></div>`;
  },
  partner(m) {
    const mine = m.rows().filter((r) => r.p.supporter);
    const list = mine.map((r) => `<button type="button" class="lp-fr" data-act="p.sheet|partner~${r.id}"><span>${esc(r.p.title)}<br><small>${esc(m.name(r.p.supporter.uid))} is ${r.p.supporter.state === 'agreed' ? r.p.supporter.role === 'referee' ? 'referee' : 'supporter' : 'asked'}</small></span>${ic('chevron-right')}</button>`).join('');
    return `<div class="lp-cols"><div><h2 class="lp-hh">People helping each other</h2><p class="lp-lead" style="margin-bottom:12px">Only status and streak are shared. Notes, numbers and photos never are.</p>${btn('p.sheet|squad', 'People and cheers', 'sec', 'users')}</div><div><h2 class="lp-hh">Yours, shared</h2>${list ? `<div class="lp-form">${list}</div>` : '<p class="lp-lead">Nobody helps with a pledge yet. Open a pledge, then Partner.</p>'}</div></div>`;
  },
};

export async function mountLaptop(el, { handle, tab }) {
  const { widget, model: m } = handle, U = { show: 'active', sel: null };
  const page = mountPage(el, { app: 'pledge', title: 'Pledge', tab: tab || 'today', seg: true, tabs: [['today', 'Today'], ['pledges', 'Pledges'], ['recap', 'Recap'], ['partner', 'Partner']],
    draw: async (t) => {
      if (!m.b) await m.load();
      const seg = t === 'pledges' ? `<div class="lp-seg" role="group" aria-label="Which pledges">${[['active', 'Active'], ['finished', 'Finished']].map(([k, l]) => `<button type="button" data-lpshow="${k}" aria-pressed="${U.show === k}">${l}</button>`).join('')}</div>` : '';
      return { body: pages[t](m, U), tools: seg + (t === 'partner' ? btn('p.sheet|squad', 'People', 'sec', 'users') : btn('p.new', 'New pledge', 'pri', 'plus')),
        more: [[['list-checks', 'All pledges', 'p.sheet|all'], ['trophy', 'Level and programmes', 'p.sheet|progress'], ['link', 'Outside sources', 'p.sheet|sources']], [['zap', 'Automations', 'p.sheet|auto'], ['history', 'Recently deleted', 'p.sheet|bin'], ['download', 'Save and restore', 'p.sheet|backup']], [['settings', 'Pledge settings', 'p.sheet|app']]] };
    } });
  el.addEventListener('click', (e) => { const s = e.target.closest('[data-lpsel]'), w = e.target.closest('[data-lpshow]'); if (s) { U.sel = s.dataset.lpsel; page.draw(); } else if (w) { U.show = w.dataset.lpshow; page.draw(); } });
  widget.setHost({ refresh: () => (el.isConnected ? page.draw() : null) });
  await page.draw();
  return page;
}
