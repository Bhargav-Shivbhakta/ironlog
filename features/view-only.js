// Looking at a partner who lets you view but not edit (R-9, Switch person): no app offers add, edit, tick or delete. The screens have many controls, so this works on what is
// drawn and is closed by default: in an app that may not be changed, only the actions listed here (they read or move about) stay live; a new control is off until it is
// listed. The store refuses a write anyway. Loaded by the shell only while the other person's day is showing (features/app.js).
import { viewBar } from './today/settings-switch.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { PARTNER_APPS, APP_KINDS } from '../data/sharing-choice.js';

// app -> the actions that only look. Opening a sheet or a page is looking: what it holds goes through this same rule.
const READ = {
  todo: /^(td\.(view|filter\.clear|open|sheet\.close|sheet\.back|menu\.close)|un\.open)$/,
  notes: /^nt\.(close|menu\.close|search|bytag|folder|open|pick|sheet|gotask)$/,
  calendar: /^cal\.(view|today|day|lday|jump|item|browse|agenda|menu\.close|app|map|join|open\.mail|link\.copy|exp|p\.(tab|pop|close))$/,
  diet: /^d\.(day|wk|wsel|close|sheet|menu|ins\.why|slot\.open|x\.(nr|rf|rv|cmore))$/,
  training: /^(t\.(day\.open|day\.today|sheet|why|media|volview|lib\.mu|jump)|tp(\.(back|page|info|tv|week|help|help\.ok|filters|pick))?)$/,
  water: /^wt\.(tab|days|day|dayto|daytoday|dnav|pattern|insights|ins\.why|info|year|planopen)$/,
  skin: /^k\.(tab|lstep|lprod|angle|sheet|day|close|why|why\.adapt|metric|mrper)$/,
  pledge: /^p\.(sheet|sel|ins\.why|sheet\.close|hide)$/,
  chores: /^c\.(open|page|page\.close|lists\.open|all\.open|who\.view|why|ins\.open|fair\.open|menu)$/,
  schedule: /^s\.(day\.open|week\.open|week\.mode|v|v\.day|wk\.day|srch\.go|why|b\.open|cat\.only|rv\.open|menu|lpd|lpw|lpsel|lpclose|lpopen|lpday|lpspan)$/,
  budget: /^b\.(month|why|rwhy|wiwhy|rrow|hcat|taxfile|lptaxfile|lptab|lpm|lps|lpopen|lpclose|lpfc|lpclear|subs|suopen|suguide|sulow|suback|susort|sukind|sucopy)$/,
  grocery: /^g\.(wk|why|sheet|close|cat|card|more|pcat|pacat|pantry|lap|lapgo|lapsort|lapmore|lapmenuclose|lappickclose|lapitemclose|lapback|lapplace|laponly|lapcat|lapwhy|list|products|prod|lastall|shopstore|shopwhy|near)$/,
  clock: /^ck\.(tab|sheet|sheet\.close|openapp)$/,
  today: /^(a\.|c\.|w\.|i\.|gal\.back|wx\.|ban\.replay|person\.)/,
};
const DIET_WRITES = /^d\.sheet\|(log|weekly|allergies|settings|plan|importer|meds|fasting|slots|goals|backup|report)/;
// Skin sheets that only add, change or send something of theirs
const SKIN_WRITES = /^k\.sheet\|(start|tonight|weekly|add|settings|newkey|key|vault|share|face|guide|buddy|wish|scan|community|croutine|cshare|creviews)\b/;
// buttons elsewhere that change a household list: Diet puts things on the Grocery list, Today's cards tick a chore
const ELSEWHERE = [['grocery', /^d\.(buy|buyall|r\.add|p\.tolist|a\.cshop)($|\|)/], ['chores', /^day\.done\|chore:/]];
const GLOBAL = /^(person\.show|sheet\.close|view\.back|nav|open|stack\.go|paywall|quick\.open|weather\.open)$/;
export const READ_FIELDS = /^(td\.search|nt\.q|cal\.search|s\.srch|srch|city\.q|lib\|q|hist\.q|all\.q)$/;       // typing that only filters

// which records an app's controls change (Grocery and Chores are the household's, each with its own level)
const KINDS_OF = { ...APP_KINDS, upnext: PARTNER_APPS.todo, cook: PARTNER_APPS.diet };
// Pledge and Clock hold records only their owner writes (pledges; Clock's timers, stopwatch, cities and settings), so their screens are never fully editable on
// someone else's day: Pledge offers nothing, Clock offers the reminders when those are shared for editing.
const MINE_ONLY = new Set(['pledge', 'clock']);
export const editable = (app, may) => !KINDS_OF[app] || KINDS_OF[app].every(may);
const alias = (app) => (app === 'upnext' ? 'todo' : app === 'cook' ? 'diet' : app);
// is this action still offered in that app, when the app may not be changed?
export function allowed(app, act, may) {
  if (app === 'clock' && may && PARTNER_APPS.clock.every(may) && /^ck\.al\./.test(String(act))) return true;
  const name = String(act || '').split('|')[0];
  if (alias(app) === 'diet' && DIET_WRITES.test(String(act))) return false;          // sheets that only add or change
  if (app === 'skin' && SKIN_WRITES.test(String(act))) return false;
  return !name || GLOBAL.test(name) || !!READ[alias(app)]?.test(name);
}
const NAME = { todo: 'To-Do', upnext: 'To-Do', notes: 'Notes', calendar: 'Calendar', diet: 'Diet', cook: 'Diet', training: 'Training', water: 'Water', skin: 'Skin', pledge: 'Pledge', chores: 'Chores', schedule: 'Schedule', budget: 'Budget', grocery: 'Grocery', clock: 'Clock' };
const HOUSE = { grocery: 'the Grocery list', chores: 'Chores' };
export const notice = (name, app) => (HOUSE[app] ? `You can only view ${HOUSE[app]}. ${name} can give you full edit in Sharing.` : `You can only view ${name}’s ${NAME[app]}.`);

const CONTROL = '.btn,.icon-btn,.chip,.check,.toggle,[role="menuitem"],[role="radio"],[role="checkbox"],[role="switch"],input,select,textarea,label';
// Takes every change out of one drawn part (a widget, a sheet or a page): controls go, rows stay readable but do nothing, fields are read only.
export function strip(el, app, may, keep = () => false) {
  el.querySelectorAll('form').forEach((f) => { if (![...f.querySelectorAll('[data-in]')].some((i) => READ_FIELDS.test(i.dataset.in))) f.remove(); });
  el.querySelectorAll('[data-drag],[data-swipe],[data-grip],[draggable="true"]').forEach((x) => { ['data-drag', 'data-swipe', 'data-grip', 'draggable'].forEach((a) => x.removeAttribute(a)); });
  el.querySelectorAll('[data-act]').forEach((x) => { if (!allowed(app, x.dataset.act, may) && !keep(x.dataset.act)) dead(x); });
  if (app === 'clock' && may && PARTNER_APPS.clock.every(may) && el.dataset.sheetName === 'alarm') return;
  el.querySelectorAll('input,textarea,select,[contenteditable]').forEach((x) => {
    if (READ_FIELDS.test(x.dataset.in || '') || x.type === 'search') return;
    if (x.matches('[type="file"]') && x.id) el.querySelectorAll(`label[for="${x.id}"]`).forEach((l) => l.remove());
    if (x.matches('[type="checkbox"],[type="radio"],[type="file"]')) { (x.closest('label') || x).remove(); return; }
    x.removeAttribute('data-in'); x.removeAttribute('data-chg'); x.removeAttribute('contenteditable'); x.readOnly = true; if (x.tagName === 'SELECT' || x.type === 'range') x.disabled = true;
  });
}
// a control goes; a row stays readable but does nothing
function dead(x) { if (x.matches(CONTROL) && !x.matches('.row,.wrow')) x.remove(); else { x.removeAttribute('data-act'); x.setAttribute('aria-disabled', 'true'); } }

const PARTS = '.widget[data-type],.sheet,.menu,.cm-menu,.c-page,.d-page,.g-lap,.g-page,.t-page,.tr-page,.pc-shell,.lp,.scr[data-app="skin"],.d-pl,.pa,.cl';   // .cl: Calendar's laptop page and its popover
const BY_PREFIX = { td: 'todo', un: 'todo', nt: 'notes', cal: 'calendar', d: 'diet', t: 'training', tp: 'training', wt: 'water', k: 'skin', p: 'pledge', c: 'chores', s: 'schedule', b: 'budget', g: 'grocery', ck: 'clock' };
const prefixApp = (el, only) => { for (const x of el.querySelectorAll('[data-act]')) { const p = x.dataset.act.split(/[.|]/)[0]; if (BY_PREFIX[p] && (!only || only.includes(p))) return BY_PREFIX[p]; } return null; };
// whose app a drawn part belongs to; null = the shell's own (Settings, Add, the gallery), left alone
function appOf(el) {
  if (el.matches('.widget')) return el.dataset.type;
  if (el.matches('.menu,.cm-menu')) return prefixApp(el);
  if (el.matches('.pc-shell')) return 'pledge';
  const a = el.dataset.app;
  if (a === 'schedule' && /^u/.test(el.dataset.sheetName || '')) return 'todo';
  if (a && a !== 'today') return a;
  return prefixApp(el, ['wt']);
}

// controls that put something new into a household space, by the share key they need
const ADDS = [['transactions', /^b\.(settle|settle1|unsettle|supaid|d\|shared\|1)($|\|)/], ['events', /^cal\.f\.set\|scope\|home($|\|)/], ['lists', /^nt\.[^|]*space[^|]*\|household($|\|)/]];
const CARRIES = '[data-act],[data-in],[data-chg],[data-tid],[data-drag],[data-swipe]';
const valueOf = (x) => x.dataset.act || x.dataset.in || x.dataset.chg || x.dataset.tid || x.dataset.drag || x.dataset.swipe || '';
// Household records that are view only for me, one by one: an app's screen mixes them with my own. A control that names one and would change it goes; a sheet
// about just that one record is read only as a whole.
export function lockRecords(doc, house, may) {
  for (const el of doc.querySelectorAll(PARTS)) {
    const app = appOf(el); if (!app) continue;
    const named = new Set(), locked = new Set();
    const keep = (act) => /^td\.tick\|/.test(act) && !!house.tickable?.(act.split('|')[1]);        // a task given to me is mine to tick
    for (const x of el.querySelectorAll(CARRIES)) {
      const v = String(valueOf(x));
      if (ADDS.some(([key, re]) => re.test(v) && house.lockedKey(key))) { dead(x); continue; }
      const parts = v.split(/[|~@:]/), ids = x.dataset.act || x.dataset.in || x.dataset.chg ? parts.slice(1) : parts, mine = ids.filter((id) => house.locked(id));     // the first part is the action's name
      ids.filter((s) => s.length > 5 && !/^(personal|shared|household)$/.test(s)).forEach((s) => named.add(s));
      if (!mine.length) continue;
      mine.forEach((id) => locked.add(id));
      ['data-drag', 'data-swipe', 'data-grip', 'draggable'].forEach((a) => x.removeAttribute(a));
      if (x.dataset.in || x.dataset.chg) { x.removeAttribute('data-in'); x.removeAttribute('data-chg'); x.readOnly = true; if (x.matches('select,[type="checkbox"],[type="radio"],[type="range"]')) x.disabled = true; }
      if (x.dataset.act && !keep(x.dataset.act) && !allowed(app, x.dataset.act, may)) dead(x);
    }
    if (el.matches('.sheet') && locked.size === 1 && named.size === 1) strip(el, app, may, keep);
  }
}

// may(kind): may I change the records of this kind. viewing: it is the other person's day. house: the household's records that are view only. Returns a stop function.
export function guard(doc, { may, name, viewing = true, house = null }) {
  const safe = esc(name);
  const pass = () => {
    for (const [kind, re] of ELSEWHERE) if (!may(kind)) doc.querySelectorAll('[data-act^="d."],[data-act^="day."]').forEach((x) => { if (re.test(x.dataset.act)) dead(x); });
    for (const el of doc.querySelectorAll(PARTS)) {
      const app = appOf(el); if (!app || (editable(app, may) && !(viewing && MINE_ONLY.has(app)))) continue;
      strip(el, app, may);
      const body = el.matches('.menu,.cm-menu') ? null : el.matches('.widget') ? el.querySelector('.widget-body') : el.querySelector('.sheet-body') || el.querySelector('.scr-b') || el;
      if (body && NAME[app] && !el.querySelector('[data-view-only]') && !(el.matches('.widget') && el.dataset.state !== 'ready')) body.insertAdjacentHTML('afterbegin', `<p class="wsub" data-view-only role="note">${app === 'clock' && PARTNER_APPS.clock.every(may) ? `You can change ${safe}’s reminders only.` : notice(safe, app)}</p>`);
    }
    if (house) lockRecords(doc, house, may);
    // Today's edit mode, and adding a widget or a page, are changes to their day (A9: Add a widget showed on the laptop board, 2026-12-23)
    if (!editable('today', may)) doc.querySelectorAll('[data-act="lay.edit"],[data-act="you.edit"],[data-act="lay.add"],[data-act="lay.addpage"],[data-act="lay.starter"]').forEach((x) => x.remove());
  };
  const mo = new doc.defaultView.MutationObserver(() => { mo.disconnect(); pass(); watch(); });       // our own changes are not watched
  const watch = () => mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-act', 'data-in', 'data-chg', 'data-tid'] });
  pass(); watch();
  return () => mo.disconnect();
}

// The bar over their screen and the guard (started once). On my own day the guard runs when the household's lists are view only for me. -> the guard's stop function
// the apps that may not be changed now, for the engines' own guard (engines/water: canWrite): <html data-readonly-apps="water,skin">
export const markReadOnly = (doc, may) => { const list = may ? Object.keys(APP_KINDS).filter((a) => !editable(a, may)) : []; if (list.length) doc.documentElement.dataset.readonlyApps = list.join(','); else delete doc.documentElement.dataset.readonlyApps; };
export function viewScreen(root, people, name, stop) {
  const viewing = people.viewing !== false;
  markReadOnly(root.ownerDocument, viewing ? people.canEdit || (() => false) : null);
  if (viewing) viewBar(root, name, !people.canEdit || Object.values(APP_KINDS).flat().some((k) => people.canEdit(k)) ? '' : ' View only.');
  return stop || (people.canEdit ? guard(root.ownerDocument, { may: people.canEdit, name: viewing ? name : people.partner?.()?.displayName || 'They', viewing, house: people.house }) : null);
}
