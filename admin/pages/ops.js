// Flags, AI and costs, Health, Users, Support, Activity.
import { esc, card, line, table, status, field, icon, at, onDay, num, usd, toast, confirmDialog, message } from '../ui.js';

const head = (title) => `<div class="adm-head"><h1>${esc(title)}</h1></div>`;
const fail = (e) => toast({ message: message(e), kind: 'error' });

export async function flagsPage(el, app) {
  let data = await app.call('getStats', { section: 'flags' });
  const render = () => {
    const groups = [...new Set(data.flags.map((f) => f.group))];
    el.innerHTML = head('Flags') + groups.map((g) => card(g, data.flags.filter((f) => f.group === g).map((f) => line(f.label, f.help,
      `<input class="toggle" type="checkbox" data-flag="${esc(f.id)}" aria-label="${esc(f.label)}"${f.value ? ' checked' : ''}${f.lock === 'on' && !f.value ? ' disabled' : ''}>`)).join(''))).join('');
  };
  const save = async (f, value) => {
    await app.call('setFlag', { flag: f.id, value, confirm: true });
    data = await app.call('getStats', { section: 'flags' }); render();
    el.querySelector(`[data-flag="${f.id}"]`).focus();
  };
  el.addEventListener('change', async (e) => {
    const f = data.flags.find((x) => x.id === e.target.dataset.flag); if (!f) return;
    const value = e.target.checked; e.target.checked = f.value;   // shows the old value until the server has it
    if (!await confirmDialog({ title: `Turn ${value ? 'on' : 'off'} “${f.label}”?`, body: f.help, confirm: value ? 'Turn on' : 'Turn off', danger: f.danger })) return;
    try {
      await save(f, value);
      const undo = f.lock === 'on' ? null : { label: 'Undo', run: () => save(f, !value).catch(fail) };
      toast({ message: `${f.label}: ${value ? 'on' : 'off'}.`, action: undo });
    } catch (err) { fail(err); }
  });
  render();
}

const meter = (name, used, cap) => `<div class="meter"><div class="meter-top"><b>${esc(name)}</b><span>${usd(used)} of ${usd(cap)}</span></div><div class="bar" role="progressbar" aria-label="${esc(name)}" aria-valuemin="0" aria-valuemax="${cap}" aria-valuenow="${Math.min(used, cap)}"><span style="--v:${Math.min(100, cap ? 100 * used / cap : 0).toFixed(1)}%"></span></div></div>`;
export async function costsPage(el, app) {
  let c = await app.call('getStats', { section: 'costs' });
  const render = () => {
    const stopped = c.aiStopped ? `<p class="status status--danger">AI on our key is stopped${c.auto ? ' by the spending limit' : ''}</p>` : '';
    const caps = Object.entries(c.perPerson.ai).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), `${v.day} / ${v.month}`, `${usd(v.costUsdDay)} / ${usd(v.costUsdMonth)}`, `${c.perPerson.voice[k] ? c.perPerson.voice[k].day : 0}`]);
    const fire = ['reads', 'writes'].map((k) => { const f = c.firestore[k]; return line(k === 'reads' ? 'Database reads' : 'Database writes', f ? `Usual hour ${num(f.baseline)}, checked ${at(f.at)}` : 'Not measured yet', f ? `<span class="adm-num">${num(f.current)} ${f.anomaly ? status(false, '', 'unusual') : ''}</span>` : ''); }).join('');
    el.innerHTML = head('AI and costs') +
      card('Spend on our AI key', `<div class="adm-stack">${stopped}${meter('Today', c.dayUsd, c.budget.dayUsd)}${meter('This month', c.monthUsd, c.budget.monthUsd)}</div>`) +
      card('Budget', `<form class="adm-stack" novalidate><div class="adm-grid">${field('Daily limit ($)', 'type="text" inputmode="decimal" name="dayUsd" autocomplete="off"', c.budget.dayUsd)}${field('Monthly limit ($)', 'type="text" inputmode="decimal" name="monthUsd" autocomplete="off"', c.budget.monthUsd)}${field('Expected per day ($)', 'type="text" inputmode="decimal" name="expectedDayUsd" autocomplete="off"', c.budget.expectedDayUsd)}</div><div><button class="btn btn--primary" type="submit">Save budget</button></div></form>`,
        'At a limit, AI stops until the next day or month.') +
      card('Per person', table([{ t: 'Plan' }, { t: 'Calls a day / month', num: true }, { t: 'Cost a day / month', num: true }, { t: 'Voice a day', num: true }], caps)) +
      card('Database, last full hour', fire);
  };
  el.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = new FormData(e.target); const v = Object.fromEntries(['dayUsd', 'monthUsd', 'expectedDayUsd'].map((k) => [k, Number(f.get(k))]));
    if (Object.values(v).some((n) => !Number.isFinite(n) || n <= 0) || v.dayUsd > v.monthUsd || v.expectedDayUsd > v.dayUsd) { toast({ message: 'Use numbers: expected ≤ daily ≤ monthly.', kind: 'error' }); return; }
    if (!await confirmDialog({ title: 'Change the AI budget?', body: `${usd(v.dayUsd)} a day, ${usd(v.monthUsd)} a month.`, confirm: 'Save budget' })) return;
    const before = { dayUsd: c.budget.dayUsd, monthUsd: c.budget.monthUsd, expectedDayUsd: c.budget.expectedDayUsd };
    const save = async (b) => { await app.call('setBudget', b); c = await app.call('getStats', { section: 'costs' }); render(); };
    try { await save(v); toast({ message: 'Budget saved.', action: { label: 'Undo', run: () => save(before).catch(fail) } }); } catch (err) { fail(err); }
  });
  render();
}

export async function healthPage(el, app) {
  const h = await app.call('getStats', { section: 'health' });
  const up = h.uptime ? Object.entries(h.uptime.results).map(([k, r]) => line(k, r.ok ? '' : `Failed ${h.uptime.streak[k] || 1} checks in a row`, status(r.ok, 'Up', 'Down'))).join('') : '<p class="adm-note">No check has run yet.</p>';
  const counts = (c) => (c && c.top ? Object.entries(c.top).map(([k, v]) => `${k} ${num(v)}`).join(', ') : 'No counts');
  const last = h.backups[0];
  const errs = h.errors.map((x) => `<details class="adm-line"><summary><b>${esc(x.message)}</b> <small>${num(x.count)} times, ${esc(x.door)}, last ${esc(at(x.last))}</small></summary><p class="adm-note">${esc([x.kind, x.browser, x.route, 'version ' + x.v].filter(Boolean).join(', '))}</p>${x.frames.map((f) => `<p class="adm-note">${esc(f)}</p>`).join('')}</details>`).join('');
  el.innerHTML = head('Health') + card('Uptime', up, h.uptime ? `Checked ${at(h.uptime.at)}` : '') +
    card('Backups', last ? line('Last export', `${last.day}, started ${at(last.startedAt)}`) + table([{ t: 'Day' }, { t: 'Documents' }], h.backups.map((b) => [b.day, counts(b.counts)])) : '<p class="adm-note">No backup has run yet.</p>') +
    card('Errors from the apps', errs || '<p class="adm-note">No errors reported.</p>') +
    vitalsCard(h.vitals) +
    featureCard(h.features);
}
// real-user speed (functions/ops/web-vitals.js, launch audit B4): p75 per door over 30 days, from histogram bins (so "at most" the bin's edge)
const VITALS = [['lcp', 'Largest paint', (v) => `${(v / 1000).toFixed(1)} s`], ['inp', 'Tap to response', (v) => `${num(v)} ms`], ['cls', 'Layout shift', (v) => String(v)], ['ttfb', 'First byte', (v) => `${num(v)} ms`]];
function vitalsCard(v) {
  const rows = v && v.doors ? v.doors : [];
  const cell = (r, [k, , f]) => (r.p75[k] == null ? '–' : `${f(r.p75[k])}, ${r.rating[k]}`);
  return card('Speed for real people, last 30 days (p75)', rows.length ? table([{ t: 'Door' }, ...VITALS.map(([, t]) => ({ t, num: true })), { t: 'Page loads', num: true }],
    rows.map((r) => [r.door[0].toUpperCase() + r.door.slice(1), ...VITALS.map((m) => cell(r, m)), num(Math.max(...Object.values(r.n)))])) : '<p class="adm-note">No speed counts yet.</p>',
  'Three in four page loads were this fast or faster. Good is at most 2.5 s, 200 ms, 0.1 and 0.8 s. Counts only: no account, device or time. Off switch in Flags.');
}
// anonymous screen counts (functions/ops/feature-count.js, MK-5): a name and a number, nothing about who
const FEATURE_NAME = (n) => { const r = String(n).replace(/^open\./, ''); const [app, page] = r.split('-'); return (app[0].toUpperCase() + app.slice(1)) + (page ? ' › ' + page : ''); };
function featureCard(f) {
  const rows = f && f.top ? f.top : [];
  return card('Screens opened, last 30 days', rows.length ? table([{ t: 'Screen' }, { t: 'Times', num: true }], rows.map((r) => [FEATURE_NAME(r.name), num(r.count)])) : '<p class="adm-note">No counts yet.</p>',
    'Counts only: no account, device or time is kept. Off switch in Flags.');
}

export async function usersPage(el, app) {
  const u = await app.call('getStats', { section: 'users' });
  const tile = (name, v) => `<div class="card"><p class="adm-note">${esc(name)}</p><p class="big">${num(v)}</p></div>`;
  const max = Math.max(1, ...u.signups.map((d) => d.count));
  const total30 = u.signups.reduce((a, d) => a + d.count, 0);
  el.innerHTML = head('Users') + `<div class="adm-grid">${tile('Accounts', u.total)}${tile('Active in 30 days', u.active30)}${tile('Active households', u.activeHouseholds)}</div>` +
    card('Sign-ups, last 30 days', `<div class="adm-bars" role="img" aria-label="${total30} sign-ups in 30 days, at most ${max} in a day">${u.signups.map((d) => `<i style="height:${(100 * d.count / max).toFixed(0)}%" title="${esc(onDay(d.day))}: ${d.count}"></i>`).join('')}</div>` +
      `<details><summary class="adm-line">Numbers by day</summary>${table([{ t: 'Day' }, { t: 'Sign-ups', num: true }], u.signups.slice().reverse().map((d) => [onDay(d.day), num(d.count)]))}</details>`) +
    card('Plans', Object.entries(u.plans).sort((a, b) => b[1] - a[1]).map(([k, v]) => line(k[0].toUpperCase() + k.slice(1), '', `<span class="adm-num">${num(v)}</span>`)).join(''), `Counted ${at(u.at)}${u.truncated ? ', first 200,000 accounts only' : ''}`) +
    card('Support case', `<form class="adm-stack">${field('User id', 'name="uid" autocomplete="off" spellcheck="false" required maxlength="128"')}<div><button class="btn btn--neutral" type="submit">${icon('search')}Look up</button></div><div role="status" data-found></div></form>`, 'Shows the account’s status and plan. Nothing the person saved. Each lookup is logged.');
  el.addEventListener('submit', async (e) => {
    e.preventDefault(); const out = el.querySelector('[data-found]');
    try {
      const r = await app.call('getStats', { section: 'user', uid: String(new FormData(e.target).get('uid')).trim() });
      const yes = (v) => (v ? 'Yes' : 'No');
      out.innerHTML = !r.found ? '<p class="adm-note">No account with that id.</p>' : [['Status', r.disabled ? 'Disabled' : 'Active'], ['Created', onDay(r.created)], ['Last active', onDay(r.lastActive)], ['Email verified', yes(r.emailVerified)], ['Plan', r.plan], ['Plan until', r.planUntil ? onDay(r.planUntil) : 'No end date'], ['Trial used', yes(r.trialUsed)], ['In a household', yes(r.inHousehold)], ['Deletion', r.deletionPending ? 'Due ' + onDay(r.deletionOn) : 'Not asked'], ['Admin', yes(r.admin)]].map(([k, v]) => line(k, '', `<span class="adm-num">${esc(v)}</span>`)).join('');
    } catch (err) { out.innerHTML = ''; fail(err); }
  });
}

const EMAILS = [['supportEmail', 'Support email'], ['privacyEmail', 'Privacy email'], ['securityEmail', 'Security email']];
export async function supportPage(el, app) {
  let s = (await app.call('getStats', { section: 'support' })).support || {};
  const render = () => { el.innerHTML = head('Support') + card('Help centre addresses', `<form class="adm-stack">${EMAILS.map(([k, n]) => field(n, `type="email" name="${k}" required maxlength="200" autocomplete="off"`, s[k] || '')).join('')}<div><button class="btn btn--primary" type="submit">Save addresses</button></div></form>`, 'The help pages use them from the next deploy.'); };
  el.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = new FormData(e.target); const next = Object.fromEntries(EMAILS.map(([k]) => [k, String(f.get(k)).trim()]));
    const before = s;
    const save = async (v) => { s = await app.call('setSupport', v); render(); };
    try { await save(next); toast({ message: 'Addresses saved.', action: before.supportEmail ? { label: 'Undo', run: () => save(before).catch(fail) } : null }); } catch (err) { fail(err); }
  });
  render();
}

const ACTIONS = { setLanding: 'Published the landing page', restoreLanding: 'Restored a landing version', setFlag: 'Changed a switch', setBudget: 'Changed the AI budget', setSupport: 'Changed support addresses', lookupUser: 'Looked up an account',
  communityReview: 'Reviewed a community post', waitlistList: 'Opened the waitlist', waitlistDelete: 'Deleted a waitlist address' };
export async function activityPage(el, app) {
  const { entries } = await app.call('getStats', { section: 'log' });
  el.innerHTML = head('Activity') + card('Last 50 admin actions', entries.map((x) => `<details class="adm-line"><summary><b>${esc(ACTIONS[x.action] || x.action)}</b> <small>${esc(at(x.at))}, ${esc(x.target)}</small></summary><p class="adm-note">By ${esc(x.by)}</p><p class="adm-note">Before: ${esc(JSON.stringify(x.before))}</p><p class="adm-note">After: ${esc(JSON.stringify(x.after))}</p></details>`).join('') || '<p class="adm-note">Nothing yet.</p>');
}
