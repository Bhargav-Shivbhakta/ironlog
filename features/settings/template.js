// The page every app's settings follow (SPEC §2): Notifications, Sharing, the app's own groups, Make it yours, Automations, Data, About, then one
// "Coming soon" line. The groups every app shares are made here from the one engine that owns them (notify, sharing, automations), so an app's
// file (features/<app>/settings.js) holds only what is its own. Pure.
import { NAMES } from './whole.js';

const HELP = typeof location === 'undefined' ? 'app/help/apps.html' : new URL('../../app/help/apps.html', import.meta.url).href;      // the help pages (app/help)

// m: the app's model {app, notifications?, sharing?, groups?, make?, data?, about?, setup?, soon?, help?}
export function appPage(m) {
  const app = m.app, name = NAMES[app] || app, rows = (x) => (Array.isArray(x) ? x : []);
  const groups = [];
  if (app !== 'today') {
    groups.push({ id: 'notifications', title: 'Notifications', help: `What ${name} may tell you about, and when. Quiet hours and the lock screen are set once for every app, in Notifications.`, rows: [
      { id: 'n-allow', kind: 'toggle', label: `Allow ${name} notifications`, owner: 'notify.app.' + app, show: (s) => !!s.notify && s.notifyApp(app) != null, value: (s) => !!s.notifyApp(app), rec: true,
        set: async (s, on) => { await s.notifySet({ apps: { [app]: on } }); return () => s.notifySet({ apps: { [app]: !on } }); } },
      ...rows(m.notifications),
      // the kinds of notice the app has sent (the engine learns them), each its own switch
      { id: 'n-kinds', kind: 'kinds', show: () => false },
      { id: 'n-quiet', kind: 'link', label: 'Quiet hours', to: 'notifications', row: 'quiet', where: 'Notifications', show: (s) => !!s.notify, value: (s) => s.quietText },
    ] });
    groups.push({ id: 'sharing', title: 'Sharing', help: `What the other person in your household can do in ${name}. The level is set in one place, Settings › Sharing.`, rows: [
      { id: 's-level', kind: 'link', label: (s) => `${s.partner} can`, to: 'root', row: 'sharing', where: 'Sharing', show: (s) => !!s.partner && s.shareable(app), value: (s) => s.shareText(app) },
      ...rows(m.sharing),
    ] });
  }
  for (const g of rows(m.groups)) groups.push(g);
  groups.push({ id: 'make', title: 'Make it yours', help: `Everything you made in ${name}: rename, reorder, hide or delete it. Hidden items are kept, never lost.`, rows: [
    ...rows(m.make),
    ...(app === 'today' ? [] : [{ id: 'm-widget', kind: 'link', label: 'Today widget', to: 'app:today', row: 'edit', where: 'Today', value: () => '' }]),
    ...(app === 'today' ? [] : [{ id: 'm-icon', kind: 'link', label: 'App icon', to: 'appearance', row: 'icons', where: 'Appearance', value: (s) => (s.icons[app] ? 'Your icon' : 'Default') }]),
  ] });
  if (app !== 'today') groups.push({ id: 'automations', title: '', rows: [...rows(m.automations), { id: 'a-rules', kind: 'nav', label: 'Automations', to: 'auto:' + app, show: (s) => (!!s.auto && s.rulesOf(app).length > 0) || (m.rules || []).length > 0, value: (s) => { const n = s.rulesOf(app).length + (m.rules || []).length; return n + (n === 1 ? ' rule' : ' rules'); } }] });          // an app whose engine also runs its own rules (Chores) adds its own row first
  groups.push({ id: 'data', title: 'Data', rows: rows(m.data) });
  groups.push({ id: 'about', title: 'About', rows: [
    ...(m.setup ? [{ id: 'b-setup', kind: 'nav', label: `Run ${name} setup again`, to: 'setup:' + app, syn: 'first run start questions' }] : []),
    { id: 'b-reset', kind: 'button', label: 'Reset to recommended', run: 'resetApp', show: (s) => s.resettable(app), confirm: `Every ${name} setting goes back to the recommended one. Your ${name} data stays.` },
    ...rows(m.about),
    { id: 'b-help', kind: 'nav', label: 'Help', icon: 'book-open', href: HELP, value: () => '' },
  ] });
  return { id: 'app:' + app, title: `${name} settings`, app, back: 'root', groups, soon: m.soon || null, help: m.help || null, setup: m.setup || null };
}
// an app's rules (the app that starts a rule owns it, CEO 2026-12-23): Do it / Ask me / Off with the label above it
export function rulesPage(app, m = {}) {
  const name = NAMES[app] || app;
  return { id: 'auto:' + app, title: `${name} automations`, app, back: 'app:' + app, need: ['auto'],
    groups: [{ id: 'rules', title: 'Rules', help: 'Do it runs the rule by itself, with Undo in Recent activity. Ask me waits in Needs you. Off never runs it.', rows: [{ id: 'rules', kind: 'rules', show: () => false }, ...(Array.isArray(m.rules) ? m.rules : [])] }] };
}
// the state's rule rows for an app, made when the page is drawn (the rules come from the one automations engine)
export function ruleRows(s, app) {
  const MODE = { do: 'Do it', ask: 'Ask me', off: 'Off', on: 'On', show: 'On' };
  return (s.auto ? s.rulesOf(app) : []).map((r) => ({ id: 'rule-' + r.id, kind: 'rule', label: r.title, owner: 'auto.rule.' + r.id, opts: r.modes.map((x) => [x, MODE[x] || x]), value: () => r.mode, rec: r.def || r.modes[0],
    set: async (s2, v) => { const was = r.mode; await s2.auto.A.setMode(r.id, v); return () => s2.auto.A.setMode(r.id, was); } }));
}
export function kindRows(s, app) {
  const a = s.notify && s.notify.catalog.find((x) => x.id === app);
  return (a ? a.kinds : []).filter((k) => !k.locked).map((k) => ({ id: 'kind-' + k.id, kind: 'toggle', label: k.label, owner: 'notify.kind.' + k.id, show: () => !!a.on, value: () => !!k.on, rec: true,
    set: async (s2, on) => { await s2.notifySet({ kinds: { [k.id]: on } }); return () => s2.notifySet({ kinds: { [k.id]: !on } }); } }));
}
// the placeholders 'kinds' and 'rules' become the live rows ('rules' with from(s): an app's own rules, made from its engine when the page is drawn)
export function expand(page, s) {
  return { ...page, groups: page.groups.map((g) => ({ ...g, rows: g.rows.flatMap((r) => (r.kind === 'kinds' ? kindRows(s, page.app) : r.kind === 'rules' ? (r.from ? r.from(s) || [] : ruleRows(s, page.app)) : [r])) })) };
}
