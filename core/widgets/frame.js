// The widget frame (design-system/components-surfaces.md "Widget frame"): card, header that opens the app,
// states (ready, loading, empty, error, locked), partner badge, edit buttons. A widget supplies only its body (HTML string).
import { icon } from '../ui/icon.js';
import { SIZE_NAMES } from './layout.js';

// Widgets whose body must never be kept on the device as a picture of the screen (the first-screen snapshot, core/kv/snapshot.js): locked notes, Skin's end-to-end data.
// A widget can also say `private: true` when it registers. The frame marks it data-private.
export const PRIVATE_TYPES = new Set(['notes', 'skin', 'budget', 'pledge', 'pledge-one']);   // money and pledges too (CEO 2026-12-18, review M4): no body in the saved screen
export const escapeHTML = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function stateBody(o) {
  const st = o.state || 'ready';
  if (st === 'loading') return '<div class="wstate wsk" aria-hidden="true"><i></i><i></i><i></i></div>';
  if (st === 'empty') {
    const e = o.empty || {};
    return `<div class="wstate">${icon(o.icon, 'icon--s')}<p>${escapeHTML(e.text || 'Nothing here yet')}</p>` +
      (e.action ? `<button type="button" class="btn btn--secondary btn--s" data-act="${escapeHTML(e.act || 'add')}">${escapeHTML(e.action)}</button>` : '') + '</div>';
  }
  if (st === 'error') return `<div class="wstate">${icon('circle-alert')}<p>Couldn’t load ${escapeHTML(o.title)}</p><button type="button" class="btn btn--secondary btn--s" data-act="retry">${icon('refresh-cw')}Retry</button></div>`;
  if (st === 'locked') return `<div class="wstate">${icon('lock')}<p><b>${escapeHTML(o.title)}</b><br>Not in your apps yet</p><button type="button" class="btn btn--primary btn--s" data-act="get|${escapeHTML(o.app)}">${icon('lock')}Get</button></div>`;
  return o.body || '';
}

export function frameHTML(o) {
  const size = o.size || 'M', st = o.state || 'ready', title = escapeHTML(o.title), app = escapeHTML(o.app);
  const spoken = `${o.title} widget, ${SIZE_NAMES[size]}`;
  const partner = o.partner ? `<span class="avatar avatar--2" role="img" aria-label="Showing ${escapeHTML(o.partner.name)}">${escapeHTML(o.partner.initial)}</span>` : '';
  const edit = o.edit ? `<span class="wtools"><button type="button" class="icon-btn" data-act="w.move|${escapeHTML(o.id || o.type)}" aria-label="Move ${title} widget">${icon('move')}</button><button type="button" class="icon-btn" data-act="w.size|${escapeHTML(o.id || o.type)}" aria-label="Resize ${title} widget">${icon('maximize-2')}</button></span>` : '';
  const tools = o.edit ? edit : (o.tools ? `<span class="wtools">${o.tools}</span>` : '');
  const meta = o.meta && size !== 'S' ? `<em class="cnt">${escapeHTML(o.meta)}</em>` : '';
  return `<section class="widget widget--${size}${st === 'locked' ? ' widget--locked' : ''}" data-app="${app}" data-size="${size}" data-type="${escapeHTML(o.type)}"${o.private || PRIVATE_TYPES.has(o.type) ? ' data-private="1"' : ''}` +
    `${o.id ? ` data-id="${escapeHTML(o.id)}"` : ''} data-state="${st}" aria-label="${escapeHTML(spoken)}"${st === 'loading' ? ' aria-busy="true"' : ''}>` +
    `<div class="whrow"><a class="widget-head" href="#${app}" data-act="open|${app}">${icon(o.icon, 'icon--s')}<span>${title}</span>${meta}${o.edit ? '' : icon('chevron-right', 'icon--s chev')}</a>${partner}${tools}</div>` +
    `<div class="widget-body">${stateBody(o)}</div></section>`;
}
