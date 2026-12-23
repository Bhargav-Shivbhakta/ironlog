import { ordinal } from '../../engines/budget/core.js';
import * as LOCK from './lock.js';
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
const say = async (message, undo) => (await import('../today/settings-ui.js')).say(message, undo);
const DAYS = Array.from({ length: 28 }, (_, i) => [i + 1, i === 0 ? '1st, the calendar month' : ordinal(i + 1)]);
const setBudget = async (s, k, v) => { const was = s.budget.set[k] ?? null; await s.budget.eng.settings({ [k]: v }); s.budget.set = await s.budget.eng.settings();
  return async () => { await s.budget.eng.settings({ [k]: was }); s.budget.set = await s.budget.eng.settings(); }; };

export const SETTINGS = {
  app: 'budget',
  help: 'Alerts, how shared costs are split, and the things you set up in Budget.',
  soon: 'Bank connection, receipt photos, a weekly recap in words, advisor link, assistant connector',
  summary: (s) => (s.budget ? s.region.currency : ''),
  notifications: [
    alertRow('bills', 'A bill is due', 'bill reminders due pay'),
    alertRow('subs', 'A subscription renews', 'subscriptions renew'),
    alertRow('pace', 'Spending is ahead of pace', 'overspending budget pace'),
    { id: 'al-low-on', kind: 'toggle', label: 'A balance runs low', owner: 'budget.alerts.lowOn', show: on, syn: 'low balance account', value: (s) => al(s).low > 0, rec: false,
      set: (s, v) => alerts(s, { low: v ? (al(s).low || 200) : 0 }) },
    { id: 'al-low', kind: 'pick', label: 'Below', said: 'A balance runs low below', owner: 'budget.alerts.low', show: (s) => on(s) && al(s).low > 0,
      opts: (s) => { const cur = al(s).low; return [...LOW, ...(cur && !LOW.includes(cur) ? [cur] : [])].map((v) => [v, money(s, v)]); }, value: (s) => al(s).low, rec: 200, noReset: true, set: (s, v) => alerts(s, { low: +v }) },
  ],
  groups: [
    { id: 'budget', title: 'Your budget', help: 'The currency is one for the household and is set in Language and region. Changing it converts nothing. Your budget month can start on your payday.', rows: [
      { id: 'currency', kind: 'link', label: 'Currency', to: 'region', row: 'currency', pick: 'currency', where: 'Language and region', value: (s) => s.region.currency },      // opens the one currency picker at once (4 taps from Budget)
      { id: 'month-start', kind: 'pick', label: 'Month starts on', owner: 'budget.monthStart', show: on, syn: 'payday pay day budget month period start day salary',
        opts: DAYS, value: (s) => +s.budget.set.monthStart || 1, rec: 1, set: (s, v) => setBudget(s, 'monthStart', +v === 1 ? null : +v) },
      { id: 'lock', kind: 'toggle', label: 'Lock with Face ID', owner: 'budget.lock', show: (s) => on(s) && (s.budget.lockOk || LOCK.isOn()), noReset: true, syn: 'face id touch id fingerprint passcode privacy lock',
        value: () => LOCK.isOn(), rec: false, set: async (s, v) => { const r = v ? await LOCK.enable() : await LOCK.disable(); if (!r.ok) throw new Error(r.error); return null; } },
      { id: 'bills-day', kind: 'link', label: 'Bills due in your day', to: 'app:schedule', row: 'show-bills', where: 'Schedule', syn: 'schedule today timeline bills show' },          // its one home: Schedule › What your day shows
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
    { id: 'delete', kind: 'danger', label: 'Delete Budget data', show: on, syn: 'erase remove clear wipe start over',
      confirm: 'Everything of yours in Budget goes to Recently deleted: spending, categories, accounts, bills and repeats. What you share with your household stays. You can undo this.',
      open: async (s) => { const r = await s.budget.eng.deleteMine(); s.budget.set = await s.budget.eng.settings(); await say(r.msg, r.count ? r.undo : null); } },
  ],
  // first-run setup (SPEC §5c): every answer writes a normal setting above
  setup: [
    { q: 'How do you share costs?', show: (s) => !!s.partner, row: 'split', answers: [[50, 'Half each'], [60, 'I pay a bit more'], [40, 'They pay a bit more']] },
    { q: 'When should Budget tell you something?', answers: [['pace', 'When spending runs ahead of plan'], ['low', 'Only when a balance runs low'], ['never', 'Never']], rec: 'pace',
      apply: (s, v) => alerts(s, v === 'never' ? { bills: false, subs: false, pace: false, low: 0 } : v === 'low' ? { pace: false, low: al(s).low || 200 } : { pace: true }) },
  ],
  // nothing in Budget yet: no transaction, account or bill of either kind
  fresh: async (hub) => { const b = await (await hub.engine('budget')).book(); return !['personal', 'shared'].some((sc) => ['transactions', 'accounts', 'bills'].some((k) => ((b[sc] || {})[k] || []).length)); },
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('budget'); s.budget = { eng, set: await eng.settings(), lockOk: await LOCK.supported() }; } catch { s.budget = null; } },
};
