import * as A from '../../engines/budget/automations.js';
// Budget's settings page (Settings v2, SPEC §5 Budget): the rows that are Budget's own. The template (features/settings/template.js) adds the groups
// every app shares (Notifications switch, Sharing, Make it yours › App icon and Today widget, Automations, About). Rows only (features/settings/rows.js).
// Values are read from and written to the Budget engine (engines/budget: settings() keeps alerts and the usual split); its own sheets for the things
// you make (categories, accounts, goals) and its files open from here.
const ALERTS = { bills: true, subs: true, low: 0, pace: false };          // the engine's defaults (features/budget/more.js)
const al = (s) => ({ ...ALERTS, ...((s.budget && s.budget.set.alerts) || {}) });
const on = (s) => !!s.budget;
async function alerts(s, patch) {
  const before = (s.budget.set.alerts) || null;
  await s.budget.eng.settings({ alerts: { ...al(s), ...patch } }); s.budget.set = await s.budget.eng.settings();
  return async () => { await s.budget.eng.settings({ alerts: before || ALERTS }); s.budget.set = await s.budget.eng.settings(); };
}
const alertRow = (k, label, syn) => ({ id: 'al-' + k, kind: 'toggle', label, owner: 'budget.alerts.' + k, show: on, syn, value: (s) => !!al(s)[k], rec: ALERTS[k], set: (s, v) => alerts(s, { [k]: v }) });
const money = (s, v) => s.money(v);
const LOW = [50, 100, 200, 500, 1000, 2000];
const SPLIT = [[50, 'Half each'], [60, 'You 60 · them 40'], [40, 'You 40 · them 60'], [70, 'You 70 · them 30'], [30, 'You 30 · them 70']];
const open = (a) => (s) => s.ctx.openApp('budget', a);
// the two rules only Budget runs (its old Automations sheet): their modes stay in Budget's own settings (engines/budget/automations.js)
const owner = (s) => { const h = s.ctx.account && s.ctx.account.household && s.ctx.account.household(), me = s.ctx.account && s.ctx.account.me && s.ctx.account.me(); return !!(h && me && h.createdBy === me.uid); };
const setMode = (id) => async (s, v) => { const was = { ...(s.budget.set.modes || {}) }; await s.budget.eng.settings({ modes: { ...was, [id]: v } }); s.budget.set = await s.budget.eng.settings(); return async () => { await s.budget.eng.settings({ modes: was }); s.budget.set = await s.budget.eng.settings(); }; };

export const SETTINGS = {
  app: 'budget',
  help: 'Alerts, how shared costs are split, and the things you set up in Budget.',
  soon: 'Month start, Lock with Face ID, Delete Budget data, bank connection, receipt photos, a weekly recap in words, advisor link, assistant connector',
  summary: (s) => (s.budget ? s.region.currency : ''),
  notifications: [
    alertRow('bills', 'A bill is due', 'bill reminders due pay'),
    alertRow('subs', 'A subscription renews', 'subscriptions renew'),
    alertRow('pace', 'Spending is ahead of pace', 'overspending budget pace'),
    { id: 'al-low-on', kind: 'toggle', label: 'A balance runs low', owner: 'budget.alerts.lowOn', show: on, syn: 'low balance account', value: (s) => al(s).low > 0, rec: false,
      set: (s, v) => alerts(s, { low: v ? (al(s).low || 200) : 0 }) },
    { id: 'al-low', kind: 'pick', label: 'Below', said: 'A balance runs low below', owner: 'budget.alerts.low', show: (s) => on(s) && al(s).low > 0,
      opts: (s) => { const cur = al(s).low; return [...LOW, ...(cur && !LOW.includes(cur) ? [cur] : [])].map((v) => [v, money(s, v)]); }, value: (s) => al(s).low, rec: 200, noReset: true, set: (s, v) => alerts(s, { low: +v }) },
    { id: 'aut017', kind: 'rule', label: 'Overdue bills, in the evening', owner: 'budget.mode.AUT-017', show: on, syn: 'remind late bills nudge', opts: [['do', 'Do it'], ['ask', 'Ask me'], ['off', 'Off']],
      value: (s) => A.modeFor('AUT-017', s.budget.set, { ownerHousehold: owner(s) }), rec: 'do', set: setMode('AUT-017') },
  ],
  groups: [
    { id: 'budget', title: 'Your budget', help: 'The currency is one for the household and is set in Language and region. Changing it converts nothing.', rows: [
      { id: 'currency', kind: 'link', label: 'Currency', to: 'region', row: 'currency', where: 'Language and region', value: (s) => s.region.currency },
      { id: 'show-bills', kind: 'toggle', label: 'Show bills in Today and Schedule', owner: 'budget.show.AUT-021', show: on, syn: 'day timeline', value: (s) => (((s.budget.set.show || {})['AUT-021']) || 'on') === 'on', rec: true,
        set: async (s, v) => { const was = { ...(s.budget.set.show || {}) }; await s.budget.eng.settings({ show: { ...was, 'AUT-021': v ? 'on' : 'off' } }); s.budget.set = await s.budget.eng.settings(); return async () => { await s.budget.eng.settings({ show: was }); s.budget.set = await s.budget.eng.settings(); }; } },
      { id: 'hide', kind: 'link', label: 'Hide amounts', to: 'privacy', row: 'hide', where: 'Privacy and data', value: (s) => (s.prefs.get('hidePrivate') === '1' ? 'On' : 'Off') },
    ] },
    // the outside services (bank, receipts, recap, advisor, assistant): their switches stay in Budget's own Connections sheet, which marks what has no server key yet
    { id: 'connections', title: 'Connections', rows: [{ id: 'connections', kind: 'nav', label: 'Connections', icon: 'link', open: open('b.services'), syn: 'bank receipts recap advisor assistant ai' }] },
    { id: 'shared', title: 'Shared money', help: 'How a new shared cost is split between the two of you. You can still change the split on each one.', rows: [
      { id: 'split', kind: 'pick', label: 'Split shared costs', owner: 'budget.splitShare', show: (s) => on(s) && !!s.partner, syn: 'half each share percent 50 50', opts: SPLIT,
        value: (s) => (Number.isFinite(s.budget.set.splitShare) ? s.budget.set.splitShare : 50), rec: 50,
        set: async (s, v) => { const was = s.budget.set.splitShare ?? null; await s.budget.eng.settings({ splitShare: +v === 50 ? null : +v }); s.budget.set = await s.budget.eng.settings(); return async () => { await s.budget.eng.settings({ splitShare: was }); s.budget.set = await s.budget.eng.settings(); }; } },
    ] },
  ],
  make: [
    { id: 'categories', kind: 'nav', label: 'Categories', icon: 'tag', open: open('b.sec|categories'), syn: 'budgets limits envelopes roll over' },
    { id: 'accounts', kind: 'nav', label: 'Accounts', icon: 'wallet', open: open('b.sec|accounts'), syn: 'bank cds savings' },
    { id: 'goals', kind: 'nav', label: 'Goals', icon: 'target', open: open('b.sec|goals'), syn: 'saving targets' },
  ],
  data: [
    { id: 'import', kind: 'button', label: 'Import a file', icon: 'upload', open: open('b.import'), syn: 'csv bank statement' },
    { id: 'export', kind: 'button', label: 'Export as CSV', icon: 'download', open: open('b.export'), syn: 'spreadsheet download' },
  ],
  // first-run setup (SPEC §5c): every answer writes a normal setting above
  setup: [
    { q: 'How do you share costs?', show: (s) => !!s.partner, row: 'split', answers: [[50, 'Half each'], [60, 'I pay a bit more'], [40, 'They pay a bit more']] },
    { q: 'When should Budget tell you something?', answers: [['pace', 'When spending runs ahead of plan'], ['low', 'Only when a balance runs low'], ['never', 'Never']], rec: 'pace',
      apply: (s, v) => alerts(s, v === 'never' ? { bills: false, subs: false, pace: false, low: 0 } : v === 'low' ? { pace: false, low: al(s).low || 200 } : { pace: true }) },
  ],
  // nothing in Budget yet: no transaction, account or bill of either kind
  fresh: async (hub) => { const b = await (await hub.engine('budget')).book(); return !['personal', 'shared'].some((sc) => ['transactions', 'accounts', 'bills'].some((k) => ((b[sc] || {})[k] || []).length)); },
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('budget'); s.budget = { eng, set: await eng.settings() }; } catch { s.budget = null; } },
};
