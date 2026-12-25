// Widget frames for the Today board: the kit's frame (core/widgets/frame.js) plus the mockup's edit design (a remove badge
// outside the top-left corner, and the whole widget is one button that opens its sheet), then bodies loaded through the registry.
import { typingIn, whenNotTyping } from '../../core/ui/typing.js';
import { frameHTML } from '../../core/widgets/frame.js';
import { icon } from '../../core/ui/icon.js';
import { SHORT, SHORT_S } from './catalog.js';
import { yieldFrame } from '../../core/ui/yield.js';

const SIZE_WORDS = { S: 'small', M: 'medium', L: 'large', W: 'wide', T: 'tall' };

export function widgetHTML(item, { registry, owned, edit, state = 'loading', body = '', tools = '', partner = null, size = item.size }) {
  const def = registry.get(item.type) || { app: item.type, title: item.type, icon: 'layout-grid' };
  const locked = !owned(def.app);
  let html = frameHTML({ id: item.id, type: item.type, app: def.app, title: (size === 'S' && SHORT_S[item.type]) || SHORT[item.type] || def.title, icon: def.icon, size,
    state: locked ? 'locked' : state, private: !!def.private, body, tools: edit ? '' : tools, partner });
  html = html.replace(/ aria-label="[^"]*"/, ` aria-label="${def.title} widget, size ${size}"`).replace('<section class="widget', `<section data-title="${def.title.replace(/"/g, '')}" class="widget`);
  if (item.br) html = html.replace('<section ', '<section data-br="1" ');
  if (edit) html = html.replace(/(<section [^>]*>)/, `$1<button type="button" class="wedit" data-act="lay.set|${item.id}" aria-label="Edit ${def.title} widget: size ${SIZE_WORDS[item.size]}, settings"></button><button type="button" class="wbadge rm" data-act="lay.rm|${item.id}" aria-label="Remove ${def.title}"><span>${icon('minus', 'icon--s')}</span></button>`);
  return html;
}

// Loads every body after the frames are in place (their size does not depend on the body, so pages are dealt first).
// Each body is put in its own task (yieldToMain), so a screen of widgets never becomes one long task; `current()` says whether this pass is still the latest one.
export async function fillBodies(root, items, { registry, owned, edit, partner = null, size = (it) => it.size, current = () => true }) {
  await Promise.all(items.map(async (item) => {
    const def = registry.get(item.type); if (!def || !owned(def.app)) return;
    const el = root.querySelector(`.widget[data-id="${CSS.escape(item.id)}"]`); if (!el) return;
    const sz = size(item);
    let html;
    try { const r = await registry.load(item.type, sz); const o = typeof r === 'string' ? { body: r } : r || {}; html = widgetHTML(item, { registry, owned, edit, state: o.empty ? 'empty' : 'ready', body: o.body, tools: o.tools, partner, size: sz }); }
    catch (e) { if (globalThis.__hubDebug) console.error('widget ' + item.type + ': ' + (e && e.stack || e)); html = widgetHTML(item, { registry, owned, edit, state: 'error', size: sz }); }
    await swapSlot(); if (!current()) return;
    const live = root.querySelector(`.widget[data-id="${CSS.escape(item.id)}"]`); if (!live) return;
    // never swap a widget someone is typing in: filled again (fresh) once they leave it
    if (typingIn(live)) { whenNotTyping('widget:' + item.id, () => root.querySelector(`.widget[data-id="${CSS.escape(item.id)}"]`), () => fillBodies(root, [item], { registry, owned, edit, partner, size, current })); return; }
    const t = document.createElement('template'); t.innerHTML = html; live.replaceWith(t.content.firstElementChild);
    document.dispatchEvent(new CustomEvent('hub:filled', { detail: item.type }));          // a widget that hides what another one shows looks again (features/calendar/fit.js markRepeats)
  }));
}
// At most SWAPS_PER_FRAME bodies go in per frame, so a screen of widgets whose code arrived together is laid out over a few frames, not in one long one.
const SWAPS_PER_FRAME = 3;
let slots = 0, next = null;
function swapSlot() {
  if (!next) { slots = 0; next = yieldFrame().then(() => { next = null; }); }
  if (slots < SWAPS_PER_FRAME) { slots++; return next; }
  return next.then(swapSlot);
}
