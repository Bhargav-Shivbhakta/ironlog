// App screens, part C: Points and rewards with the leaderboard (off by default), Seasons and projects, Weather, Helper links.
import { sec, list, li, t2, note, err, empty, onOff, field, input, checkRow, chorePick, ic, esc, btn, chip, av, shortDay } from './app-html.js';
import { PERIODS } from '../../engines/chores/points.js';
import { SEASONS, seasonLabel } from '../../engines/chores/season.js';
import { NEEDS } from '../../engines/chores/weather.js';
import { HELPER_DAYS, leftText } from '../../engines/chores/helper.js';

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];

// each person's badges (engines/chores/badges.js), a helper's under the helper's name, and the next one with how far along it is
function badgesSec(m, D) {
  const rows = (D.badges || []).filter((x) => x.got.length || x.counts.done).map((x) => li(`${x.helper ? `<span class="row-lead" aria-hidden="true">${ic('heart-handshake')}</span>` : av(m.real(x.id), m.idx(x.id), x.id === m.me())}${t2(x.helper ? esc(x.id) : m.name(x.id),
    (x.got.length ? x.got.map((g) => g.name).join(' · ') : 'No badges yet') + (x.next ? ' · next: ' + x.next.name + ', ' + x.next.have + ' of ' + x.next.need : ''))}<span class="ch-badges" aria-hidden="true">${x.got.slice(-3).map((g) => ic(g.icon, 'icon--s')).join('')}</span>`));
  return sec('star', 'Badges', '', rows.length ? list(rows) : empty('Badges come with the chores you do: the first one, ten, a week in a row, every room.'));
}
function points(m, D) {
  const s = D.s, st = D.st;
  let b = sec('trophy', 'Points', '', note('Points count effort. Off until you switch them on.') + onOff('pts.on', s.on, 'Points'));
  b += badgesSec(m, D);          // badges show whether points are on or not
  if (!s.on) return b;
  b += sec('star', 'You', '', `<div class="tiles2"><div><b>${D.bal.left}</b><small>to spend</small></div><div><b>${D.bal.earned}</b><small>earned</small></div><div><b>${D.bal.spent}</b><small>spent</small></div><div><b>${D.bal.streak}</b><small>${D.bal.streak === 1 ? 'day' : 'days'} in a row</small></div></div>`);
  b += sec('users', 'Leaderboard', '', note('Everyone sees it. Anyone can hide it for themselves.') + onOff('pts.board', s.leaderboard, 'Leaderboard') +
    (s.leaderboard ? `<div class="chips" role="radiogroup" aria-label="Period">${PERIODS.map(([v, t]) => chip('pts.period|' + v, t, st.period === v, 'radio')).join('')}</div>` +
      (st.board ? list(st.rows.map((r) => li(`<span class="rank" aria-label="Place ${r.rank}">${r.rank}</span>${av(m.real(r.id), m.idx(r.id), r.id === m.me())}${t2(m.name(r.id), r.count + (r.count === 1 ? ' chore' : ' chores') + (r.streak > 1 ? ' · ' + r.streak + ' days in a row' : ''))}<span class="v">${r.points} ${r.points === 1 ? 'point' : 'points'}</span>`))) + `<div class="btnrow">${btn('pts.hide|1', 'Hide it for me', 'btn--plain', 'x')}</div>`
        : `<p class="note">${ic('info', 'icon--s')}Hidden for you.</p><div class="btnrow">${btn('pts.hide|0', 'Show it again', 'btn--secondary', 'rotate-ccw')}</div>`) : ''));
  const rw = D.s.rewards.map((r) => li(`${t2(r.name, r.cost + (r.cost === 1 ? ' point' : ' points'))}<button type="button" class="btn btn--s btn--secondary" data-act="c.rw.redeem|${esc(r.id)}"${D.bal.left < r.cost ? ' disabled' : ''}>Get it</button><button type="button" class="icon-btn" data-act="c.rw.del|${esc(r.id)}" aria-label="Remove ${esc(r.name)}">${ic('trash-2')}</button>`));
  const got = D.s.redeemed.filter((x) => !x.undone).slice(-5).reverse().map((x) => li(`${t2(x.name, (x.by === m.me() ? 'You' : m.name(x.by)) + ' · ' + shortDay(x.date) + ' · ' + x.cost + ' points')}<button type="button" class="lnk lnk--quiet" data-act="c.rw.undo|${esc(x.id)}">Undo</button>`));
  b += sec('gift', 'Rewards', rw.length, (rw.length ? list(rw) : empty('No rewards yet. Add something to work towards.')) + `<div class="datef">${field('rw-n', 'Reward', input('rw-n', 'rw.name', D.rw.name, 'Movie night', ' maxlength="60"'))}${field('rw-c', 'Points', input('rw-c', 'rw.cost', D.rw.cost, '50', ' inputmode="numeric"'))}</div>${err(D.err)}<div class="btnrow">${btn('rw.add', 'Add reward', 'btn--secondary', 'plus')}</div>`);
  if (got.length) b += sec('history', 'Recently got', '', list(got));
  return b;
}
function season(m, D) {
  const P = D.proj, pv = D.pv, sea = SEASONS[D.hemi];
  const rest = D.resting.map((r) => li(`${t2(r.name, 'Back ' + shortDay(r.back) + (r.label ? ' · ' + r.label : ''))}<button type="button" class="lnk" data-act="c.ss.off|${esc(r.id)}" aria-label="Start ${esc(r.name)} now">Start now</button>`));
  const all = D.seasonal.filter((r) => !D.resting.some((x) => x.id === r.id)).map((r) => li(`${t2(r.name, seasonLabel(r.season) + ' · in season now')}<button type="button" class="lnk lnk--quiet" data-act="c.ss.off|${esc(r.id)}" aria-label="Make ${esc(r.name)} all year">All year</button>`));
  return sec('leaf', 'Resting now', D.resting.length, (rest.length ? list(rest) : empty('Nothing is resting. A chore with a season rests outside it.'))) + (all.length ? sec('calendar-days', 'In season', all.length, list(all)) : '') +
    sec('plus', 'Give a chore a season', '', (D.all.length ? chorePick('ss.pick', D.all, D.ss.id, D.ssq) : empty('Add a chore first.')) +
      `<div class="chips" role="radiogroup" aria-label="Half of the world">${chip('ss.hemi|north', 'Northern', D.hemi === 'north', 'radio')}${chip('ss.hemi|south', 'Southern', D.hemi === 'south', 'radio')}</div>` +
      `<div class="chips" role="radiogroup" aria-label="Season">${sea.map(([id, t, f, to]) => chip('ss.preset|' + id, t, D.ss.from === f && D.ss.to === to, 'radio')).join('')}</div>` +
      `<div class="datef">${field('ss-f', 'From (day and month)', input('ss-f', 'ss.from', D.ss.fromDate, '', ' type="date"'))}${field('ss-t', 'To (day and month)', input('ss-t', 'ss.to', D.ss.toDate, '', ' type="date"'))}</div><p class="note">${ic('info', 'icon--s')}The year is ignored.</p>${err(D.errS)}<div class="btnrow">${btn('ss.save', 'Save the season', 'btn--primary', 'check')}</div>`) +
    sec('list-checks', 'A seasonal project', '', note('One job a week, shared in turn.') + field('pj-n', 'Project', input('pj-n', 'pj.name', P.name, 'Autumn clean-up', ' maxlength="60"')) +
      field('pj-j', 'Jobs (one a line)', `<textarea class="input" id="pj-j" data-in="pj.jobs" rows="4" placeholder="Clear the gutters&#10;Wash the windows" aria-label="Jobs, one a line">${esc(P.jobs)}</textarea>`) +
      `<div class="datef">${field('pj-f', 'From', input('pj-f', 'pj.from', P.from, '', ' type="date"'))}${field('pj-t', 'To', input('pj-t', 'pj.to', P.to, '', ' type="date"'))}</div>` +
      `<div class="chips" role="radiogroup" aria-label="Day of the week">${DAYS.map(([n, l]) => chip('pj.day|' + n, l, P.day === n, 'radio')).join('')}</div><div class="chips" role="group" aria-label="Who">${m.people().map((p) => chip('pj.who|' + esc(p), esc(m.name(p)), P.who.includes(p))).join('')}</div>` +
      (pv && pv.chores ? `<p class="cline"><b>${pv.chores.length}</b> ${pv.chores.length === 1 ? 'job' : 'jobs'} over <b>${pv.weeks}</b> ${pv.weeks === 1 ? 'week' : 'weeks'}.</p>${list(pv.chores.slice(0, 8).map((c) => li(t2(c.name, shortDay(c.startDate) + (c.assignedTo[0] ? ' · ' + m.name(c.assignedTo[0]) : '')))))}` : pv && pv.message && P.touched ? `<p class="note late">${esc(pv.message)}</p>` : '') +
      err(D.errP) + `<div class="btnrow">${btn('pj.add', 'Add the project', 'btn--primary', 'plus', pv && pv.chores ? '' : ' disabled')}</div>`);
}
function weather(m, D) {
  const w = D.w; let top = '';
  if (w.state === 'off' || w.state === 'nokey') top = sec('cloud-sun', 'Weather', '', note(w.message) + `<div class="btnrow">${btn('page|services', 'Open Connections', 'btn--secondary', 'layout-grid')}</div>`);
  else if (w.state === 'place') top = sec('cloud-sun', 'Your place', '', note(w.message) + `<div class="datef">${field('wx-a', 'Latitude', input('wx-a', 'wx.lat', D.lat, '51.50', ' inputmode="decimal"'))}${field('wx-o', 'Longitude', input('wx-o', 'wx.lng', D.lng, '-0.12', ' inputmode="decimal"'))}</div>${err(D.err)}<div class="btnrow">${btn('wx.geo', 'Use my location', 'btn--secondary', 'sun')}${btn('wx.place', 'Save place', 'btn--primary', 'check')}</div>`);
  else if (w.state === 'error') top = sec('cloud-rain', 'Weather', '', `<p class="note late" role="alert">${esc(w.message)}</p>` + (w.retry ? `<div class="btnrow">${btn('wx.retry', 'Try again', 'btn--secondary', 'rotate-ccw')}</div>` : ''));
  else { const mv = w.items.filter((x) => x.kind === 'move');
    top = sec('cloud-sun', 'Outdoor chores', w.items.length, (w.stale ? note('Showing the last forecast. The weather service is not answering.') : '') + (w.items.length ? list(w.items.map((x) => li(`${t2(x.name, x.text)}` + (x.kind === 'move' ? `<button type="button" class="btn btn--s btn--secondary" data-act="c.wx.move|${esc(x.choreId)}~${esc(x.to)}">Move</button>` : '')))) : empty('Nothing outdoor is due today.')) +
      (mv.length > 1 ? `<div class="btnrow">${btn('wx.all', 'Move all ' + mv.length, 'btn--primary', 'check')}</div>` : '')) + `<div class="btnrow">${btn('wx.change', 'Change place', 'btn--plain', 'pencil')}</div>`; }
  const have = D.needs.map((r) => li(`${t2(r.name, 'Needs ' + (r.weather === 'dry' ? 'a dry day' : 'a mild day'))}<button type="button" class="lnk lnk--quiet" data-act="c.wx.off|${esc(r.id)}" aria-label="${esc(r.name)} does not need weather">Remove</button>`));
  return top + sec('leaf', 'Chores that need weather', have.length, (have.length ? list(have) : '') + chorePick('wx.pick', D.all, D.pick, D.wxq) +
    `<div class="chips" role="radiogroup" aria-label="What it needs">${NEEDS.map(([v, t]) => chip('wx.need|' + v, t, D.need === v, 'radio')).join('')}</div><div class="btnrow">${btn('wx.save', 'Save', 'btn--secondary', 'check')}</div>`);
}
function helpers(m, D) {
  const st = D.status, F = D.f;
  if (st.state !== 'on') return sec('link', 'Helper links', '', note(st.state === 'nokey' ? st.text : 'Helper links are switched off.') + `<div class="btnrow">${btn('page|services', 'Open Connections', 'btn--secondary', 'layout-grid')}</div>`);
  const live = D.live.map((l) => li(`${t2(l.label, `${l.choreIds.length} ${l.choreIds.length === 1 ? 'chore' : 'chores'} · ${leftText(l, D.now)}`)}<button type="button" class="lnk lnk--quiet" data-act="c.hl.stop|${esc(l.id)}" aria-label="Stop the link for ${esc(l.label)}">Stop link</button>`));
  const q = (F.q || '').toLowerCase(), shown = D.all.filter((r) => !q || (r.name + ' ' + r.room).toLowerCase().includes(q));
  const made = D.made ? sec('check', 'Link ready', '', `<p class="cline">Send this to <b>${esc(D.made.label)}</b>. It is shown once.</p><div class="urlbox" id="hl-url" tabindex="0">${esc(D.made.url)}</div><div class="btnrow">${btn('hl.copy', 'Copy link', 'btn--primary', 'link')}</div>`) : '';
  const auto = sec('check', 'Helper ticks', '', note('A helper’s tick waits for your tap.') + onOff('hl.auto', D.auto, 'Confirm ticks after 24 hours'));
  return made + auto + sec('link', 'Live links', live.length, live.length ? list(live) : empty('No links yet.')) +
    sec('plus', 'New link', '', field('hl-n', 'Name (like Cleaner)', input('hl-n', 'hl.label', F.label, 'Cleaner', ' maxlength="40"')) + `<div class="chips" role="radiogroup" aria-label="How long">${HELPER_DAYS.map(([n, t]) => chip('hl.days|' + n, t, F.days === n, 'radio')).join('')}</div>` +
      `<div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="hl-q" data-in="hl.q" value="${esc(F.q)}" placeholder="Find a chore" autocomplete="off" aria-label="Find a chore"></div>` +
      (shown.length ? list(shown.slice(0, 40).map((r) => checkRow('hl.tog|' + esc(r.id), F.ids.has(r.id), r.name, r.room))) : empty('No chore matches.')) + `<p class="note">${ic('info', 'icon--s')}${F.ids.size} picked. Only these chores are shared.</p>${err(D.err)}<div class="btnrow">${btn('hl.create', 'Make the link', 'btn--primary', 'check')}</div>`);
}
export const views = { points: (m, D) => ({ t: 'Points and rewards', sub: D.s.on ? 'On' : 'Off', b: points(m, D) }), season: (m, D) => ({ t: 'Seasons and projects', sub: 'Chores for one time of year', b: season(m, D) }),
  weather: (m, D) => ({ t: 'Weather', sub: 'Outdoor chores by the forecast', b: weather(m, D) }), helpers: (m, D) => ({ t: 'Helper links', sub: 'No account needed', b: helpers(m, D) }) };

export function prepare({ m, eng }) {
  const allRows = () => m.b.all.slice().sort((a, b) => a.name.localeCompare(b.name));
  return {
    points: async () => { const s = await eng.points.get(), st = await eng.points.standings(); return { s, st, bal: await eng.points.balance(), badges: eng.points.badges ? await eng.points.badges().catch(() => []) : [], rw: { name: '', cost: '' }, err: '' }; },
    season: async (arg, D) => { await m.load(); const proj = D.proj || { name: '', jobs: '', from: '', to: '', day: 6, who: m.people().slice(), touched: false };
      return { resting: await eng.season.resting(), seasonal: m.b.all.filter((r) => r.season), all: allRows(), hemi: D.hemi || 'north', ssq: '', ss: { id: '', from: '', to: '', fromDate: '', toDate: '' }, proj, pv: null, errS: '', errP: '' }; },
    weather: async (arg, D) => { await m.load(); return { w: await eng.weather.suggest(), place: await eng.weather.place(), lat: '', lng: '', all: allRows(), needs: m.b.all.filter((r) => r.weather), pick: '', wxq: '', need: 'dry', err: '' }; },
    helpers: async () => { const [status, h, auto] = await Promise.all([eng.services.status(), eng.helper.list(), eng.helper.autoConfirm()]); return { auto, status: status.helper, live: h.live, now: eng.now(), all: allRows(), f: { label: '', days: 7, ids: new Set(), q: '' }, made: null, err: '' }; },
  };
}
