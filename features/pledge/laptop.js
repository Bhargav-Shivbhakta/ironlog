// Pledge on a laptop, as drawn in design/laptop-pages-b.html (pledge-*): Today, Pledges (list and the open pledge), Recap, Partner. Every control is the
// widget's own data-act="p.<name>"; New, Change, Claim, a missed day, How it is going and Settings are the widget's sheets.
import { header, waiting, answerButtons, askLine, about, recent } from './partner-bits.js';
import { mountPage, ic, esc, btn, ibtn, ring, empty } from '../laptop/shell.js';
import { TEMPLATES } from '../../engines/pledge/more.js';
import { SRC } from '../../engines/pledge/sources.js';
import { srcTag } from './widget-views.js';
import { plural, dayName } from './model.js';
import { timeText } from '../../core/ui/time-text.js';
import { dayNo } from './widget-views.js';
import { remind, stats } from '../../engines/pledge/more.js';
import { FORFEIT_APPS } from '../../engines/pledge/engine-extra.js';
import { weekOf } from '../../engines/pledge/stats.js';
import { addDays } from '../../engines/time/civil.js';

const tick = (r) => (r.linked || r.quit ? `<span class="lp-tick auto${r.today ? ' on' : ''}" role="img" aria-label="${r.today ? 'Kept today' : r.linked ? 'Ticks itself' : 'Kept unless you slip'}">${ic(r.today ? 'check' : r.linked ? 'zap' : 'shield-check')}</span>`
  : `<button type="button" class="lp-tick${r.today ? ' on' : ''}" data-act="p.check|${esc(r.id)}" aria-label="${r.today ? 'Undo check-in: ' : 'Check in: '}${esc(r.p.title)}"${r.dueToday ? '' : ' disabled'}>${r.today ? ic('check') : ''}</button>`);
const src = (r) => (r.p.src && SRC[r.p.src.type] ? srcTag(r.p.src.type) : '<span class="d-src" data-app="pledge">You tick it</span>');
const recapCard = (m) => { const r = m.engine.recap(); return r ? `<div class="lp-card"><p class="lp-lead">${ic('trophy')} Last week</p><h2 class="lp-hh">${esc(r.headline)}</h2><div class="lp-row" style="margin:8px 0 0">${m.engine.canRemind() ? btn('p.remind.recap', 'Remind me at ' + timeText('20:00'), 'sec', 'bell') : ''}${btn('p.sheet|recap', 'This week', 'ghost')}</div></div>` : ''; };
const ideas = (m) => { const have = new Set(m.rows().map((r) => r.p.title.toLowerCase())), seen = new Set();
  return TEMPLATES.filter((t) => { const k = (t.src && SRC[t.src.type] && SRC[t.src.type].app) || 'own'; if (have.has(t.title.toLowerCase()) || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5)
    .map((t) => `<button type="button" class="lp-fr" data-act="p.newFrom|${t.id}"><span>${esc(t.title)}</span><span class="v">${t.src ? srcTag(t.src.type) : 'You tick it'}</span>${ic('chevron-right')}</button>`).join(''); };
const first = (m) => empty('flag', 'Make your first pledge', 'A small promise for a few weeks, with a prize at the end. Apps like Training and Water can tick it for you.', btn('p.new', 'Write my own') + btn('p.sheet|app', 'Restore from a file', 'sec', 'upload')) + `<div class="lp-ideas"><h2 class="lp-hh">Ideas</h2><div class="lp-form">${ideas(m)}</div></div>`;

// one pledge's settings on their own page, as drawn (pledge-detail). Rows that need typing or a date open the same side panels as before.
function detail(m, r, extra) {
  const id = r.id, p = r.p, rm = p.remind || {}, sw = (act, label, on, sub = '') => `<button type="button" class="lp-fr" role="switch" aria-checked="${on}" data-act="${esc(act)}"><span>${label}${sub ? `<br><small>${sub}</small>` : ''}</span><span class="lp-sw" aria-hidden="true"></span></button>`;
  const go = (i, label, val, act) => `<button type="button" class="lp-fr" data-act="${esc(act)}">${ic(i)}<span>${label}</span><span class="v">${val}</span>${ic('chevron-right')}</button>`;
  const sec = (h, rows) => `<section><h2 class="lp-lbl">${h}</h2><div class="lp-form">${rows}</div></section>`;
  const days = p.mode === 'perweek' ? p.perWeek + ' a week' : (p.days || []).length === 7 ? 'Every day' : (p.days || []).join() === '1,2,3,4,5' ? 'Weekdays' : (p.days || []).length + ' days a week';
  const edit = 'p.sheet|edit~' + id, f = p.forfeit || {}, s = p.supporter;
  const ICON = { chores: 'spray-can', schedule: 'clock', todo: 'list-checks', none: 'ban' };
  const miss = [...Object.entries(FORFEIT_APPS), ['none', 'Nothing']].map(([k, l]) => { const on = k === 'none' ? !f.app : f.app === k; return `<button type="button" class="lp-fr" data-act="p.fo.app|${k}~${esc(id)}" aria-pressed="${on}"><span class="lp-ico" data-app="${k === 'none' ? '' : k}">${ic(ICON[k])}</span><span>${esc(k === 'none' ? l : on && f.title ? f.title : 'A job in ' + l)}${k === 'none' ? '' : `<br><small>${esc(l)}</small>`}</span>${on ? ic('check') : ''}</button>`; }).join('');
  // one person at a time helps with a pledge, as drawn: a switch, then their role. Changing the role asks them again.
  const role = (uid, k, label) => `<button type="button" aria-pressed="${s.role === k}"${s.role === k ? '' : ` data-act="${esc('p.inv|' + id + '~' + uid + '~' + k)}"`}>${label}</button>`;
  const help = (uid) => sw(s ? 'p.stop|' + id : 'p.inv|' + id + '~' + uid + '~supporter', 'Let ' + esc(m.name(uid)) + ' help', !!s, s && s.state !== 'agreed' ? 'Asked, waiting' : '');
  const partner = s ? help(s.uid) + `<div class="lp-fr"><span>${esc(m.name(s.uid))}’s role</span><span class="lp-seg" role="group" aria-label="${esc(m.name(s.uid))}’s role">${role(s.uid, 'supporter', 'Supporter')}${role(s.uid, 'referee', 'Referee')}</span></div>` + (s.state === 'agreed' ? sw('p.cheers|' + id, 'Cheers', s.cheer !== false, esc(m.name(s.uid)) + ' can send you a cheer') + (s.role === 'referee' ? sw('p.okfirst|' + id, esc(m.name(s.uid)) + ' gives me the OK before I claim', s.confirm !== false) : '') + sw('p.namehide|' + id, 'Hide this pledge’s name from partners', !!p.hideTitle) + sw('p.nudge|' + id, 'Nudge after 2 misses', s.nudge !== false) : '')
    : m.people().filter((x) => x.uid !== m.me()).map((x) => help(x.uid)).join('') || '<div class="lp-fr"><span>Nobody else in your home or circle yet</span></div>';
  return `<div class="lp-row"><button type="button" class="lp-btn lp-btn--ghost" data-lpdetail="">${ic('chevron-left')}Pledges</button><span class="lp-sp"></span>${btn('p.del|' + id, 'Delete pledge', 'sec', 'trash-2')}<button type="button" class="lp-btn lp-btn--pri" data-lpdetail="">Done</button></div>` +
    `<h1 class="lp-dtitle">${esc(p.title)}</h1><div class="lp-two"><div class="lp-stack">` +
    sec('Ticks', go(r.linked ? 'zap' : 'hand', 'Ticks from', r.linked ? esc(m.srcName(p)) : 'I tick it', edit) + go('calendar-days', 'Days', esc(days), edit) + go('target', 'Length', Number(p.length) + ' days', edit) + (r.linked ? sw('p.auto|' + id, 'Let the app tick it', p.auto !== 'manual') : '')) +
    sec('Reminders', sw('p.rm.on|' + id, 'Remind me', rm.on !== false) + (rm.on === false ? '' : go('clock', 'Time', esc(stats.clock(remind.remindAt(p))), 'p.sheet|set~' + id) + sw('p.rm.only|' + id, 'Only if not done', rm.onlyIfNotDone !== false) + sw('p.rm.early|' + id, 'Early warning', rm.early !== false, 'Tells you when a miss would end the pledge')) + go('clock', 'Rest days and pause', '', 'p.sheet|set~' + id)) +
    sec('Prize', go('gift', 'Prize', esc((p.prize && p.prize.name) || 'None'), edit) + go('camera', 'Photo', p.prize && p.prize.image ? 'Added' : 'None', edit) + (p.prize && p.prize.amount > 0 ? sw('p.bud|' + id, 'Set the prize money aside in Budget', !!(p.budget && p.budget.ref)) : '')) +
    '</div><div class="lp-stack">' +
    sec('If I miss', miss + (f.app ? `<div class="lp-fr"><label for="lp-job" class="sr-only">The job</label><input id="lp-job" class="input" data-in="p.fo.t" maxlength="80" value="${esc(f.title || '')}">${btn('p.fo.save|' + id, 'Save')}</div>` : '')) +
    sec('Partner', partner + sw('p.cfg|shareTitles', 'Show pledge names to my partners', !!extra.shareTitles) + go('users', 'Cheers and people', '', 'p.sheet|squad')) + '</div></div>';
}
const pages = {
  settings: () => '<div data-sv-tab="pledge"></div>',          // Settings › Pledge, drawn in the tab (features/settings/page.js mountTab)
  today(m) {
    if (!m.active().length) return first(m);
    const d = m.due(), k = m.kept(), rows = m.order(), o = m.engine.offers();
    const offers = o.rest.map((r) => `<div class="lp-card tint"><h2 class="lp-hh">${esc(r.title)} was missed</h2><p class="lp-lead">Use a rest day? ${plural(r.left, 'rest day')} left.</p><div class="lp-row" style="margin:10px 0 0">${btn('p.rest|' + r.id + '~yesterday', 'Use a rest day', 'pri')}</div></div>`).join('') +
      o.last.map((r) => `<div class="lp-card tint"><h2 class="lp-hh">${esc(r.text)}</h2><p class="lp-lead">${esc(r.line)}</p><div class="lp-row" style="margin:10px 0 0">${btn('p.block|' + r.id, 'Add to Schedule', 'pri')}</div></div>`).join('') +
      o.nudge.map((r) => `<div class="lp-card"><h2 class="lp-hh">${esc((m.row(r.id) || { p: {} }).p.title || 'A pledge')} has slipped twice</h2><div class="lp-row" style="margin:10px 0 0">${btn('p.nudgeNow|' + r.id, 'Tell ' + esc(m.name(r.to)))}</div></div>`).join('');
    const list = rows.map((r) => `<div class="lp-rw">${tick(r)}<button type="button" class="lp-tx" data-act="p.sheet|ticket~${esc(r.id)}"><b>${esc(r.p.title)}</b>${src(r)}</button><span class="lp-lead">${r.today ? 'Kept' : r.dueToday ? 'Today' : 'Rest day'}</span></div>`).join('');
    return `<div class="lp-cols"><div><div class="lp-sum">${ring(104, d.length ? 100 * k.length / d.length : 0, 10)}<div><p><b>${k.length}</b> of ${d.length} kept today</p><span class="lp-lead">${ic('flame')} ${m.best()}-day streak</span></div></div><div class="lp-list">${list}</div><div class="lp-row" style="margin-top:8px">${btn('p.sheet|all', 'All pledges', 'ghost', 'list-checks')}</div></div><div class="lp-stack">${offers}${recapCard(m)}</div></div>`;
  },
  pledges(m, U) {
    const open = U.detail && m.row(U.detail); if (open) return detail(m, open, U.cfg);
    U.detail = null;
    const list = U.show === 'finished' ? [...m.finished(), ...m.claimed()] : m.active();
    if (!m.rows().length) return first(m);
    const r = list.find((x) => x.id === U.sel) || list[0];
    const left = list.map((x) => `<button type="button" class="lp-pick" data-lpsel="${esc(x.id)}" aria-pressed="${r && x.id === r.id}"><span class="lp-ci a">${ic(x.p.src && SRC[x.p.src.type] ? SRC[x.p.src.type].icon : 'hand')}</span><span class="lp-tx"><b>${esc(x.p.title)}</b><span>Day ${dayNo(m, x)} of ${Number(x.p.length)}</span></span><span class="lp-lead">${x.st === 'kept' ? 'Claim' : x.c.done + ' kept'}</span></button>`).join('') || '<p class="lp-lead">Nothing here yet.</p>';
    const foot = `<div class="lp-row" style="margin-top:10px">${btn('p.sheet|rest~all', 'Pause all', 'ghost', 'clock')}${btn('p.sheet|bin', 'Recently deleted', 'ghost', 'trash-2')}</div>`;
    if (!r) return `<div class="lp-split"><div>${left}${foot}</div><div></div></div>`;
    const cal = m.calendar(r), cells = '<span></span>'.repeat(cal.pad) + cal.cells.map((c) => `<button type="button" class="lp-day ${c.cls}" data-act="p.day|${esc(r.id)}~${esc(c.date)}"${c.ok ? '' : ' disabled'} aria-label="${esc(dayName(c.date))}: ${c.state}">${c.n}</button>`).join('');
    const line = (i, label, val, act) => `<button type="button" class="lp-fr" data-act="${act}">${ic(i)}<span>${label}</span><span class="v">${val}</span>${ic('chevron-right')}</button>`;
    const prize = m.prizeOf(r);
    const card = `<div class="lp-card lp-open"><div class="lp-blkh"><h2 class="lp-title">${esc(r.p.title)}</h2><span class="lp-row" style="margin:0"><button type="button" class="lp-btn lp-btn--sec" data-lpdetail="${esc(r.id)}">${ic('pencil')}Change</button>${ibtn('p.sheet|why~' + r.id, 'chart-column', 'How it is going')}</span></div>${r.p.why ? `<p class="lp-lead">${esc(r.p.why)}</p>` : ''}` +
      `<div class="lp-stats"><div><b>Day ${dayNo(m, r)} <small>of ${Number(r.p.length)}</small></b></div><div><b>${r.c.done}</b><span>Kept</span></div><div><b>${Number(r.c.misses) || 0} of ${Number(r.p.misses) || 0}</b><span>Misses used</span></div><div><b>${ic('flame')} ${r.c.streak}</b><span>In a row</span></div></div><div class="lp-cal">${cells}</div>` +
      `<div class="lp-pair"><div class="lp-form">${line('gift', 'Prize', esc(prize || 'None'), 'p.sheet|ticket~' + r.id)}${line('zap', 'Ticks from', r.linked ? esc(m.srcName(r.p)) : 'You', 'p.sheet|edit~' + r.id)}</div><div class="lp-form">${line('hand', 'If I miss', '', 'p.sheet|miss~' + r.id)}${line('users', 'Partner', r.p.supporter ? esc(m.name(r.p.supporter.uid)) : 'Nobody', 'p.sheet|partner~' + r.id)}</div></div>` +
      `<div class="lp-row" style="margin:16px 0 0">${r.st === 'kept' ? btn('p.claim|' + r.id, 'Claim the prize', 'pri', 'trophy') : ''}${r.st === 'active' && !r.linked && !r.quit ? btn('p.check|' + r.id, r.today ? 'Kept, undo' : 'Kept today', r.today ? 'sec' : 'pri', 'check') : ''}${r.st === 'active' ? btn('p.rest|' + r.id, 'Take a rest day') : ''}<span class="lp-sp"></span>${btn('p.restart|' + r.id, 'Start over', 'ghost', 'rotate-ccw')}</div></div>`;
    return `<div class="lp-split"><div>${left}${foot}</div>${card}</div>`;
  },
  recap(m, U) {
    const r = m.engine.recap(weekOf(addDays(m.T(), -7 * U.back))); if (!r) return '<p class="lp-lead">Nothing to show yet.</p>';
    const rows = r.per.map((x) => `<div class="lp-fr"><span>${esc(x.title)}</span><span class="lp-dots" role="img" aria-label="${x.kept} of ${x.total}">${Array.from({ length: Math.min(x.total, 7) }, (_, i) => `<i class="${i < Math.round(x.kept * Math.min(x.total, 7) / Math.max(1, x.total)) ? 'k' : ''}"></i>`).join('')}</span><span class="v">${x.kept} of ${x.total}</span></div>`).join('');
    return `<div class="lp-cols"><div><p class="lp-total"><b>${r.kept}</b> of ${r.total} ticks kept</p><p class="lp-lead">${esc(r.headline)}</p><div class="lp-row" style="margin:12px 0">${U.back === 1 && m.engine.canRemind() ? btn('p.remind.recap', 'Remind me at ' + timeText('20:00'), 'pri', 'bell') : ''}${(U.back === 1 ? btn('p.sheet|recap', 'Why?', 'ghost') : '')}</div><div class="lp-form">${rows}</div>${r.line ? `<p class="lp-lead" style="margin-top:12px">${ic('info')} ${esc(r.line)}</p>` : ''}</div>` +
      `<div><div class="lp-blkh"><h2 class="lp-hh">New pledge ideas</h2></div><div class="lp-form">${ideas(m)}</div></div></div>`;
  },
  // as drawn (pledge-partner): what people ask of me, their pledges I help with, then mine that they help with
  partner(m, U) {
    const sq = U.sq || { supporting: [], invites: [] }, names = !!(U.cfg && U.cfg.shareTitles);
    const asks = sq.invites.map((x) => `<div class="lp-card tint"><h2 class="lp-hh">${esc(x.owner.name)} asks you</h2><p class="lp-lead">${esc(x.title)} · ${x.role === 'referee' ? 'to give them the OK before the prize' : 'to cheer them on'}</p><div class="lp-row" style="margin:10px 0 0">${btn('p.acc|' + x.id + '~' + x.owner.uid, 'Accept', 'pri')}${btn('p.dec|' + x.id + '~' + x.owner.uid, 'No thanks')}</div></div>`).join('');
    const ok = waiting(sq.supporting).map((x) => `<div class="lp-card tint"><h2 class="lp-hh">${esc(x.owner.name)} asks for your OK</h2><p class="lp-lead">${esc(askLine(x))}</p><div class="lp-row" style="margin:10px 0 0">${answerButtons(x, (act, label, main, icn) => btn('p.' + act, label, main ? 'pri' : 'sec', icn))}</div></div>`).join('');
    const seen = recent(m, sq.supporting);
    const theirs = sq.supporting.map((x) => `<div class="lp-fr"><span class="lp-av p2" aria-hidden="true">${esc(String(x.owner.name).charAt(0).toUpperCase())}</span><span>${esc(x.view.title)}<br><small>${esc(x.owner.name)} · ${esc(about(x))}</small></span><span class="v">${Number(x.view.streak) || 0} in a row</span>${x.view.cheers === false ? '<span></span>' : btn('p.cheer|' + x.owner.uid + '~' + x.view.id, 'Cheer', 'sec', 'heart-handshake')}</div>`).join('');
    const list = m.rows().filter((r) => r.p.supporter).map((r) => `<button type="button" class="lp-fr" data-act="p.sheet|partner~${esc(r.id)}"><span>${esc(r.p.title)}<br><small>${esc(m.name(r.p.supporter.uid))} is ${r.p.supporter.state === 'agreed' ? r.p.supporter.role === 'referee' ? 'referee' : 'supporter' : 'asked'}</small></span>${ic('chevron-right')}</button>`).join('');
    return header(m, sq.supporting) + `<div class="lp-cols"><div class="lp-stack">${ok}${asks}<section><h2 class="lp-hh">Pledges you help with</h2>${theirs ? `<div class="lp-form">${theirs}</div>` : '<p class="lp-lead">None yet.</p>'}<p class="lp-sub2" style="margin-top:8px">Only status and streak are shared. Notes, numbers and photos never are.</p></section></div>` +
      `<div class="lp-stack"><section><h2 class="lp-hh">Yours, shared</h2>${list ? `<div class="lp-form">${list}</div>` : '<p class="lp-lead">Nobody helps with a pledge yet.</p>'}</section><div class="lp-form"><button type="button" class="lp-fr" role="switch" aria-checked="${names}" data-act="p.cfg|shareTitles"><span>Show pledge names to my partners</span><span class="lp-sw" aria-hidden="true"></span></button></div>` +
      (seen.length ? `<section><h2 class="lp-hh">Recent</h2><div class="lp-form">${seen.map((t) => `<div class="lp-fr"><span>${esc(t)}</span></div>`).join('')}</div></section>` : '') + `</div></div>`;
  },
};

export async function mountLaptop(el, { handle, tab }) {
  const { widget, model: m } = handle, U = { show: 'active', sel: null, detail: null, back: 1, cfg: {} };
  const page = mountPage(el, { app: 'pledge', title: 'Pledge', tab: tab || 'today', seg: true, onTab: () => { U.detail = null; }, tabs: [['today', 'Today'], ['pledges', 'Pledges'], ['recap', 'Recap'], ['partner', 'Partner'], ['settings', ic('settings') + '<span class="sr-only">Settings</span>']],     // the gear: Pledge settings (Settings v2)
    draw: async (t) => {
      if (!m.b) await m.load();
      U.cfg = await m.engine.settings();
      if (t === 'partner') U.sq = { supporting: await m.engine.supporting().catch(() => []), invites: await m.engine.invites().catch(() => []) };
      const seg = t === 'pledges' ? `<div class="lp-seg" role="group" aria-label="Which pledges">${[['active', 'Active'], ['finished', 'Finished']].map(([k, l]) => `<button type="button" data-lpshow="${k}" aria-pressed="${U.show === k}">${l}</button>`).join('')}</div>` : '';
      const rec = t === 'recap' ? m.engine.recap(weekOf(addDays(m.T(), -7 * U.back))) : null, d = (k) => new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
      const weeks = rec ? `<button type="button" class="lp-ib" data-lpweek="1" aria-label="Earlier week">${ic('chevron-left')}</button><b class="lp-week">${esc(d(rec.week.from))} to ${esc(d(rec.week.to))}</b><button type="button" class="lp-ib" data-lpweek="-1" aria-label="Later week"${U.back <= 0 ? ' disabled' : ''}>${ic('chevron-right')}</button>${btn('p.card.week|' + rec.week.from, 'Share card', 'sec', 'share-2')}` : '';
      const inDetail = t === 'pledges' && U.detail && m.row(U.detail);
      return { body: pages[t](m, U), bare: !!inDetail, tools: inDetail ? '' : rec ? weeks : seg + (t === 'partner' ? btn('p.sheet|squad', 'People', 'sec', 'users') + btn('p.sheet|invite', 'Invite', 'pri', 'plus') : btn('p.new', 'New pledge', 'pri', 'plus')),
        more: [[['list-checks', 'All pledges', 'p.sheet|all'], ['trophy', 'Level and programmes', 'p.sheet|progress'], ['link', 'Outside sources', 'p.sheet|sources']], [['zap', 'Automations', 'p.sheet|auto'], ['history', 'Recently deleted', 'p.sheet|bin'], ['download', 'Save and restore', 'p.sheet|backup']]] };
    } });
  el.addEventListener('click', (e) => { const s = e.target.closest('[data-lpsel]'), w = e.target.closest('[data-lpshow]'); if (s) { U.sel = s.dataset.lpsel; page.draw(); } else if (w) { U.show = w.dataset.lpshow; page.draw(); } });
  el.addEventListener('click', (e) => { const d = e.target.closest('[data-lpdetail]'), w = e.target.closest('[data-lpweek]');
    if (d) { U.detail = d.dataset.lpdetail || null; page.draw().then(() => { const f = el.querySelector(U.detail ? '[data-lpdetail]' : '[data-lpsel][aria-pressed="true"]'); if (f) f.focus({ preventScroll: true }); }); }
    else if (w) { U.back = Math.max(0, U.back + +w.dataset.lpweek); page.draw(); } });
  widget.setHost({ refresh: () => (el.isConnected ? page.draw() : null) });
  await page.draw();
  return page;
}
