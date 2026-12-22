// Looking at a partner who lets you view but not edit (R-9, Switch person): no app offers add, edit, tick or delete. The screens have many controls, so this works on what is
// drawn and is closed by default: in an app that may not be changed, only the actions listed here (they read or move about) stay live; a new control is off until it is
// listed. The store refuses a write anyway. Loaded by the shell only while the other person's day is showing (features/app.js).
import { viewBar } from './today/settings-switch.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { PARTNER_APPS } from '../data/sharing-levels.js';

// app -> the actions that only look. Opening a sheet or a page is looking: what it holds goes through this same rule.
const READ = {
  todo: /^(td\.(view|filter\.clear|open|sheet\.close|sheet\.back|menu\.close)|un\.open)$/,
  notes: /^nt\.(close|menu\.close|search|bytag|folder|open|pick|sheet|gotask)$/,
  calendar: /^cal\.(view|today|day|lday|jump|item|browse|agenda|menu\.close|app|map|join|open\.mail|link\.copy|exp)$/,
  diet: /^d\.(day|wk|wsel|close|sheet|menu|ins\.why|slot\.open)$/,
  training: /^(t\.(day\.open|day\.today|sheet|why|media|volview|lib\.mu|jump)|tp(\.(back|page|info|tv|week|help|help\.ok|filters|pick))?)$/,
  water: /^wt\.(days|ins\.why|planopen)$/,
  skin: /^k\.(tab|sheet|day|close|why|why\.adapt|metric|mrper)$/,
  pledge: /^p\.(day|sheet|ins\.why)$/,
  chores: /^c\.(open|page|page\.close|lists\.open|all\.open|who\.view|why|ins\.open|fair\.open|menu)$/,
  schedule: /^s\.(day\.open|week\.open|week\.mode|v|v\.day|wk\.day|srch\.go|why|b\.open|cat\.only|rv\.open|menu)$/,
  budget: /^b\.(month|why|rwhy|wiwhy|rrow|hcat)$/,
  grocery: /^g\.(wk|why|sheet|close|cat|card|more|pcat|pacat|pantry|lap|lapgo|lapsort|lapmore|lapmenuclose|lappickclose|lapitemclose)$/,
  clock: /^ck\.map\.tap$/,
  today: /^(a\.|c\.|w\.|i\.|gal\.back|wx\.|ban\.replay|person\.)/,
};
// the household's shopping list is mine as much as theirs
const LIST = /^g\.(list|add|addc|addforce|addnew|tick|item|saveitem|rm)$/;
const GLOBAL = /^(sheet\.close|view\.back|nav|open|stack\.go|paywall|quick\.open|weather\.open)$/;
export const READ_FIELDS = /^(td\.search|nt\.q|cal\.search|s\.srch|srch|city\.q|lib\|q|hist\.q|all\.q)$/;       // typing that only filters

// which records an app's controls change. Chores and Grocery are household records with no share of their own: open when the partner lets me change anything at all.
const KINDS_OF = { ...PARTNER_APPS, upnext: PARTNER_APPS.todo, cook: PARTNER_APPS.diet };
export function editable(app, may) {
  if (app === 'chores' || app === 'grocery') return Object.values(PARTNER_APPS).flat().some(may);
  return !KINDS_OF[app] || KINDS_OF[app].every(may);
}
const alias = (app) => (app === 'upnext' ? 'todo' : app === 'cook' ? 'diet' : app);
// is this action still offered in that app, when the app may not be changed?
export function allowed(app, act) {
  const name = String(act || '').split('|')[0];
  return !name || GLOBAL.test(name) || !!READ[alias(app)]?.test(name) || (app === 'grocery' && LIST.test(name));
}
const NAME = { todo: 'To-Do', upnext: 'To-Do', notes: 'Notes', calendar: 'Calendar', diet: 'Diet', cook: 'Diet', training: 'Training', water: 'Water', skin: 'Skin', pledge: 'Pledge', chores: 'Chores', schedule: 'Schedule', budget: 'Budget', grocery: 'Grocery', clock: 'Clock' };
export const notice = (name, app) => (app === 'grocery' ? 'View only, except the household shopping list.' : app === 'chores' ? `Looking at ${name}’s day: Chores is view only.` : `You can only view ${name}’s ${NAME[app]}.`);

const CONTROL = '.btn,.icon-btn,.chip,.check,.toggle,[role="menuitem"],[role="radio"],[role="checkbox"],[role="switch"],input,select,textarea,label';
// Takes every change out of one drawn part (a widget, a sheet or a page): controls go, rows stay readable but do nothing, fields are read only.
export function strip(el, app) {
  const list = app === 'grocery' && !!el.querySelector('[data-act^="g.saveitem"],[data-act^="g.addnew"],[data-form="g.addq"],[data-sheet-name="add"]');
  el.querySelectorAll('form').forEach((f) => {
    if (app === 'grocery' && f.dataset.form === 'g.addq') return;
    if (![...f.querySelectorAll('[data-in]')].some((i) => READ_FIELDS.test(i.dataset.in))) f.remove();
  });
  el.querySelectorAll('[data-drag],[data-swipe],[data-grip],[draggable="true"]').forEach((x) => { ['data-drag', 'data-swipe', 'data-grip', 'draggable'].forEach((a) => x.removeAttribute(a)); });
  el.querySelectorAll('[data-act]').forEach((x) => {
    if (allowed(app, x.dataset.act)) return;
    if (x.matches(CONTROL) && !x.matches('.row,.wrow')) x.remove(); else { x.removeAttribute('data-act'); x.setAttribute('aria-disabled', 'true'); }
  });
  if (list) return;       // the shopping list's own fields stay usable
  el.querySelectorAll('input,textarea,select,[contenteditable]').forEach((x) => {
    if (READ_FIELDS.test(x.dataset.in || '') || x.type === 'search' || (app === 'grocery' && x.closest('[data-form="g.addq"]'))) return;
    if (x.matches('[type="checkbox"],[type="radio"],[type="file"]')) { (x.closest('label') || x).remove(); return; }
    x.removeAttribute('data-in'); x.removeAttribute('data-chg'); x.removeAttribute('contenteditable'); x.readOnly = true; if (x.tagName === 'SELECT' || x.type === 'range') x.disabled = true;
  });
}

const PARTS = '.widget[data-type],.sheet,.menu,.cm-menu,.c-page,.d-page,.g-lap,.g-page,.t-page,.tr-page';
const BY_PREFIX = { td: 'todo', un: 'todo', nt: 'notes', cal: 'calendar', d: 'diet', t: 'training', tp: 'training', wt: 'water', k: 'skin', p: 'pledge', c: 'chores', s: 'schedule', b: 'budget', g: 'grocery', ck: 'clock' };
const prefixApp = (el, only) => { for (const x of el.querySelectorAll('[data-act]')) { const p = x.dataset.act.split(/[.|]/)[0]; if (BY_PREFIX[p] && (!only || only.includes(p))) return BY_PREFIX[p]; } return null; };
// whose app a drawn part belongs to; null = the shell's own (Settings, Add, the gallery), left alone
function appOf(el) {
  if (el.matches('.widget')) return el.dataset.type;
  if (el.matches('.menu,.cm-menu')) return prefixApp(el);
  const a = el.dataset.app;
  if (a === 'schedule' && /^u/.test(el.dataset.sheetName || '')) return 'todo';
  if (a && a !== 'today') return a;
  return prefixApp(el, ['wt']);       // Water's sheets are marked as Today's
}

// may(kind): may I change their records of this kind. Returns a stop function.
export function guard(doc, { may, name }) {
  const safe = esc(name);
  const pass = () => {
    for (const el of doc.querySelectorAll(PARTS)) {
      const app = appOf(el); if (!app || editable(app, may)) continue;
      strip(el, app);
      const body = el.matches('.menu,.cm-menu') ? null : el.matches('.widget') ? el.querySelector('.widget-body') : el.querySelector('.sheet-body') || el;
      if (body && NAME[app] && !el.querySelector('[data-view-only]') && !(el.matches('.widget') && el.dataset.state !== 'ready')) body.insertAdjacentHTML('afterbegin', `<p class="wsub" data-view-only role="note">${notice(safe, app)}</p>`);
    }
    // Today's edit mode is a change to their day
    if (!editable('today', may)) doc.querySelectorAll('[data-act="lay.edit"],[data-act="you.edit"]').forEach((x) => x.remove());
  };
  const mo = new doc.defaultView.MutationObserver(() => { mo.disconnect(); pass(); watch(); });       // our own changes are not watched
  const watch = () => mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-act', 'data-in', 'data-chg'] });
  pass(); watch();
  return () => mo.disconnect();
}

// The bar over their screen and the guard (started once). -> the guard's stop function
export function viewScreen(root, people, name, stop) {
  const any = !people.canEdit || Object.values(PARTNER_APPS).flat().some((k) => people.canEdit(k));
  viewBar(root, name, any ? '' : ' View only, except the shopping list.');
  return stop || (people.canEdit ? guard(root.ownerDocument, { may: people.canEdit, name }) : null);
}
