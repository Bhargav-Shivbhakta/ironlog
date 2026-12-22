// The Apps screen, editing it (HUB-040…043) and the counts on To-Do and Chores (HUB-095). Loaded when the Apps screen opens.
import { APPS } from './chrome.js';
import * as A from './apps-model.js';
import * as P from './today/settings-prefs.js';
import { esc, ic, say, formSheet, head, list, button } from './today/settings-ui.js';

export function appsView({ owned, saved = null }) {
  const own = Object.keys(APPS).filter((k) => owned(k)), more = Object.keys(APPS).filter((k) => !owned(k)), cfg = A.normalize(saved, Object.keys(APPS));
  const DESC = { budget: 'Plan the month together', pledge: 'Promises with streaks and a prize', skin: 'Routine, timers and progress' };
  const tile = (k) => `<button type="button" class="appbtn" data-app="${k}" data-act="open|${k}"><span class="app-tile">${ic(APPS[k][1])}</span><span class="appname">${APPS[k][0]}</span></button>`;
  const section = (name, apps) => (apps.length ? `<section class="card apps-card"><p class="list-head">${esc(name)}</p><div class="appsgrid">${apps.map(tile).join('')}</div></section>` : '');
  const shown = (apps) => apps.filter((k) => own.includes(k) && !cfg.hidden.includes(k));
  return `<div class="lt"><h1>Apps</h1></div>` + cfg.cats.map((c) => section(c.name, shown(c.apps))).join('') + section('Not sorted', shown(A.unsorted(cfg, own))) +
    `<p><button type="button" class="btn btn--neutral" data-act="apps.edit">${ic('pencil', 'icon--s')}Edit apps</button></p>` +
    (more.length ? `<p class="list-head">More apps</p><ul class="list" role="list">${more.map((k) => `<li><div class="row row--app" data-app="${k}"><span class="app-tile app-tile--row">${ic(APPS[k][1])}</span><span class="row-text"><span class="row-title">${APPS[k][0]}</span><span class="row-sub">${DESC[k] || ''}</span></span><button type="button" class="btn btn--s btn--secondary btn--get" data-act="paywall|${k}" aria-label="Get ${APPS[k][0]}">Get</button></div></li>`).join('')}</ul>` : '') +
    `<p class="list-head">All apps bundle</p><section class="card"><p class="t-subhead">Every app for one price. Price coming soon.</p><div class="wfoot" style="margin-top:var(--space-3)"><button type="button" class="btn btn--secondary" data-act="paywall|skin">See the bundle</button></div></section>`;
}

export const readApps = () => A.normalize(P.getJSON('apps', null), Object.keys(APPS));
export function editApps({ owned, redraw }) {
  const own = () => Object.keys(APPS).filter((k) => owned(k));
  const move = (act, label, icon) => `<button type="button" class="btn btn--s btn--neutral" data-act="${esc(act)}" aria-label="${esc(label)}">${ic(icon, 'icon--s')}</button>`;
  return formSheet('Edit apps', () => {
    const c = readApps();
    const row = (app) => { const at = A.catOf(c, app), name = APPS[app][0], off = c.hidden.includes(app);
      return `<li><div class="row row--static apps-edit" data-app="${app}"><span class="app-tile app-tile--row">${ic(APPS[app][1])}</span><span class="row-text"><span class="row-title">${esc(name)}</span></span><select class="input" data-act="ap.cat|${app}" aria-label="Category for ${esc(name)}">${at < 0 ? '<option value="-1" selected>Not sorted</option>' : ''}${c.cats.map((x, i) => `<option value="${i}"${i === at ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` +
        `${move(`ap.left|${app}`, `Move ${name} earlier`, 'chevron-left')}${move(`ap.right|${app}`, `Move ${name} later`, 'chevron-right')}<button type="button" class="btn btn--s ${off ? 'btn--primary' : 'btn--neutral'}" data-act="ap.hide|${app}" aria-label="${off ? 'Show' : 'Hide'} ${esc(name)}">${off ? 'Show' : 'Hide'}</button></div></li>`; };
    const order = [...c.cats.flatMap((x) => x.apps), ...A.unsorted(c, own())].filter((a) => owned(a));
    return head('Apps') + list(order.map(row).join('')) + head('Categories') +
      list(c.cats.map((x, i) => `<li><div class="row row--static apps-edit"><input class="input" maxlength="24" value="${esc(x.name)}" data-act="ap.name|${i}" aria-label="Name of category ${i + 1}">${move(`ap.up|${i}`, `Move ${x.name} earlier`, 'chevron-left')}${move(`ap.down|${i}`, `Move ${x.name} later`, 'chevron-right')}<button type="button" class="btn btn--s btn--neutral" data-act="ap.del|${i}" aria-label="Remove category ${esc(x.name)}">${ic('trash-2', 'icon--s')}</button></div></li>`).join('')) +
      `<label class="set-field"><span>New category</span><input class="input" data-new data-enter="ap.add" maxlength="24"></label>` + button('ap.add', 'Add category') + button('ap.reset', 'Reset apps', 'btn--neutral', 'rotate-ccw');
  }, async (k, v, el, s) => {
    const c = readApps(), was = P.get('apps');
    let next = null, message = 'Changed';
    if (k === 'ap.cat') next = A.place(c, v, +el.value);
    else if (k === 'ap.left' || k === 'ap.right') next = A.shift(c, v, k === 'ap.left' ? -1 : 1);
    else if (k === 'ap.hide') { const on = !c.hidden.includes(v); next = A.setHidden(c, v, on); message = APPS[v][0] + (on ? ' hidden' : ' showing'); }
    else if (k === 'ap.name') next = A.rename(c, +v, el.value);
    else if (k === 'ap.up' || k === 'ap.down') next = A.shiftCat(c, +v, k === 'ap.up' ? -1 : 1);
    else if (k === 'ap.del') { next = A.removeCat(c, +v); message = 'Category removed'; }
    else if (k === 'ap.add') { next = A.addCat(c, s.el.querySelector('[data-new]').value); message = 'Category added'; }
    else if (k === 'ap.reset') { next = null; P.set('apps', null); redraw(); say('Apps reset', () => { P.set('apps', was); redraw(); s.draw(); }); return true; }
    if (!next || JSON.stringify(next) === JSON.stringify(c)) return false;
    P.setJSON('apps', next); redraw(); say(message, () => { P.set('apps', was); redraw(); s.draw(); });
    return true;
  });
}
// open tasks for today on To-Do, chores due on Chores
export async function badges(root, hub, owned) {
  const h = await hub(), count = { todo: owned('todo') ? async () => (await h.engine('todo')).todayOpen().length : null, chores: owned('chores') ? async () => (await (await h.adapter('chores')).due(h.today())).filter((x) => !x.who || x.who === h.me()).length : null };
  for (const [app, f] of Object.entries(count)) {
    if (!f) continue; const n = await f().catch(() => 0), el = root.querySelector(`.appbtn[data-app="${app}"]`);
    if (!el) continue; el.querySelector('.app-badge')?.remove();
    if (n) { el.insertAdjacentHTML('beforeend', `<span class="app-badge" aria-hidden="true">${n}</span>`); el.setAttribute('aria-label', `${APPS[app][0]}, ${n} due`); }
  }
}
