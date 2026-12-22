// Looking at a partner who lets you view but not edit (R-9, Switch person): To-Do and Notes offer no add and no change. Their screens have many controls, so this works
// on what is drawn and is closed by default: only the actions below, which read or move about, stay live; a new control is off until it is listed. The store refuses a write anyway.
// Loaded by the shell only while the other person's day is showing (features/app.js).
import { viewBar } from './today/settings-switch.js';
export const READ_ACTS = /^(td\.(view|filter\.clear|open|sheet\.close|sheet\.back|menu\.close)|un\.open|nt\.(close|menu\.close|search|bytag|folder|open|pick|sheet|who|gotask)|sheet\.close|view\.back|lay\..*|nav|open)$/;
export const READ_FIELDS = /^(td\.search|nt\.q)$/;       // typing that only filters
export const allowed = (act) => !act || !/^(td|un|nt)\./.test(String(act)) || READ_ACTS.test(String(act).split('|')[0]);
// widget type -> the record kinds its controls change
export const NEEDS = { todo: ['tasks'], upnext: ['tasks'], notes: ['notes', 'lists'] };
export const viewOnly = (type, may) => !!NEEDS[type] && !NEEDS[type].every(may);
const NAME = { todo: 'To-Do', upnext: 'To-Do', notes: 'Notes' };
export const notice = (name, type) => `You can only view ${name}’s ${NAME[type]}.`;

const CONTROL = '.btn,.icon-btn,.chip,.check,.toggle,[role="menuitem"],[role="radio"],[role="checkbox"],[role="switch"],input,select,textarea,label';
// Takes every change out of one drawn part (a widget, a sheet or a page): controls go, rows stay readable but do nothing, fields are read only.
export function strip(el) {
  el.querySelectorAll('form').forEach((f) => { if (![...f.querySelectorAll('[data-in]')].some((i) => READ_FIELDS.test(i.dataset.in.split('|')[0]))) f.remove(); });
  el.querySelectorAll('[data-drag],[data-swipe],[draggable="true"]').forEach((x) => { x.removeAttribute('data-drag'); x.removeAttribute('data-swipe'); x.removeAttribute('draggable'); });
  el.querySelectorAll('[data-act]').forEach((x) => {
    if (allowed(x.dataset.act)) return;
    if (x.matches(CONTROL) && !x.matches('.row,.wrow')) x.remove(); else { x.removeAttribute('data-act'); x.setAttribute('aria-disabled', 'true'); }
  });
  el.querySelectorAll('input,textarea,select,[contenteditable]').forEach((x) => {
    if (READ_FIELDS.test(String(x.dataset.in || '').split('|')[0])) return;
    if (x.matches('[type="checkbox"],[type="radio"],[type="file"]')) { (x.closest('label') || x).remove(); return; }
    x.removeAttribute('data-in'); x.removeAttribute('data-chg'); x.removeAttribute('contenteditable'); x.readOnly = true; if (x.tagName === 'SELECT') x.disabled = true;
  });
}

// may(kind): may I change their records of this kind. Returns a stop function.
export function guard(doc, { may, name }) {
  const parts = () => [...doc.querySelectorAll('.widget[data-type="todo"],.widget[data-type="upnext"],.widget[data-type="notes"],.sheet[data-app="todo"],.sheet[data-app="notes"],.sheet[data-app="schedule"][data-sheet-name^="u"]')];
  const pass = () => {
    for (const el of parts()) {
      const sheet = el.matches('.sheet'), type = sheet ? (el.dataset.app === 'notes' ? 'notes' : 'todo') : el.dataset.type;
      if (!viewOnly(type, may)) continue;
      strip(el);
      const body = el.querySelector(sheet ? '.sheet-body' : '.widget-body');
      if (body && !el.querySelector('[data-view-only]')) body.insertAdjacentHTML('afterbegin', `<p class="wsub" data-view-only role="note">${notice(name.replace(/[<&>]/g, ''), type)}</p>`);
    }
  };
  const mo = new doc.defaultView.MutationObserver(() => { mo.disconnect(); pass(); watch(); });       // our own changes are not watched
  const watch = () => mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-act', 'data-in', 'data-chg'] });
  pass(); watch();
  return () => mo.disconnect();
}

// The bar over their screen, no Add when nothing of theirs can be written, and the guard (started once). -> the guard's stop function
const ADDS = ['tasks', 'routines', 'notes'];
export function viewScreen(root, people, name, stop) {
  const canAdd = !people.canEdit || ADDS.some((k) => people.canEdit(k));
  viewBar(root, name, canAdd ? '' : ' You can only view it.');
  if (!canAdd) root.querySelectorAll('[data-act="quick.open"]').forEach((b) => b.remove());
  return stop || (people.canEdit ? guard(root.ownerDocument, { may: people.canEdit, name }) : null);
}
