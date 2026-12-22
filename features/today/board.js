// Today's board markup. Phone and tablet with pages: every unit goes into a staging element and paginate.js deals them onto screens.
// Laptop (or Long scroll): the mockup's single board, top, widget grid, then the rest.
import { widgetHTML } from './frames.js';
import { bannerHTML, nowHTML, ringsHTML, stackHTML } from './units.js';
import { SIZES, spanFor } from '../../core/widgets/layout.js';
import { icon as ic } from '../../core/ui/icon.js';
import { KINDS } from './catalog.js';

// a new board (design/laptop-pages-b.html today-empty): what the starter board puts on it
export const STARTER = [['schedule', 'T', 'Your day', 'Tall'], ['diet', 'L', 'Diet', 'Large'], ['water', 'M', 'Water', 'Medium'], ['todo', 'M', 'To-Do', 'Medium']];
const emptyHTML = () => `<div class="td-empty"><span class="td-empty-ic" aria-hidden="true">${ic('layout-grid')}</span><h2>Make Today yours</h2><p>Pick the widgets you want to see each morning. You can move and resize them at any time.</p>` +
  `<div class="td-empty-btns"><button type="button" class="btn btn--primary" data-act="lay.starter">Use the starter board</button><button type="button" class="btn btn--secondary" data-act="lay.add">Choose widgets</button></div>` +
  `<h3>Starter board</h3><ul role="list">${STARTER.map(([type, , name, size]) => `<li data-app="${KINDS[type][1]}">${ic(KINDS[type][2], 'icon--s')}<span>${name}</span><small>${size}</small></li>`).join('')}</ul></div>`;

// the size a frame is drawn at: on a 4-column grid Wide and Tall are Large (CEO 2026-12-17)
export const drawnSize = (item, cols) => { const [c, r] = spanFor(item.size, cols); return SIZES[item.size][0] === c && SIZES[item.size][1] === r ? item.size : 'L'; };

// ctx: {look, name, partnerName, minutes, date, weekday, band, big, panelOn, edit, paged, cols, layout, registry, owned, stackIdx, stackBodies}
export function boardHTML(ctx) {
  const st = { precision: 'thread', almanac: 'arc', daylight: 'sky' }[ctx.look] || 'thread';
  const shown = new Set(ctx.layout.map((w) => w.type)), ringCard = ringsHTML(132, shown), aside = st === 'thread' && ringCard ? `<div class="top-aside">${ringCard}</div>` : '';
  const seen = { ...ctx, shown };
  const now = nowHTML(seen), topIn = `${bannerHTML(seen)}${now}${aside}`;
  const solo = !aside && !now ? ' board-top--solo' : '';        // nothing beside the banner: it takes the row
  const top = `<div class="tp-u tp-top board-top board-top--${st}${solo}" data-u="top">${topIn}</div>`;
  const frames = ctx.layout.map((it) => widgetHTML(it, { registry: ctx.registry, owned: ctx.owned, edit: ctx.edit, size: drawnSize(it, ctx.cols) })).join('');
  const rings = `${ringCard ? `<div class="mid-rings">${ringCard}</div>` : ''}<div style="height:12.4em">${stackHTML({ band: ctx.band, idx: ctx.stackIdx, registry: ctx.registry, bodies: ctx.stackBodies })}</div>`;
  // the day's cards (day-cards.js): drawn from what was last read, one page unit each on a phone
  const cards = ctx.dayCards || [];
  if (ctx.paged) {
    const u = top + cards.map((c) => `<div class="tp-u tp-rest board-mid" data-u="pri">${c}</div>`).join('') + frames + `<div class="tp-u tp-rest board-mid" data-u="pri">${rings}</div>`;
    return `<div class="board board--${st} board--paged"><div class="tpages" data-tp aria-roledescription="pages" aria-label="Today pages"><div class="tp-src">${u}</div></div></div>`;
  }
  return `<div class="board board--${st}"><div class="board-top stage board-top--${st}${solo}">${topIn}</div>${!ctx.layout.length && !ctx.edit ? emptyHTML() : ''}<div class="day-cards">${cards.join('')}</div>${ctx.edit ? '<div class="sec-title"><h3>Widgets</h3><span class="wsub">Drag to move · tap a widget to resize</span></div>' : ''}` +
    `<div class="wgrid-wrap stage"><div class="wgrid">${frames}</div></div><div class="board-rest stage"><div class="board-mid">${rings}</div></div></div>`;
}

// the laptop's right panel: Calendar and Notes at Large
export const PANEL = ['calendar', 'notes'];
export const panelTypes = (layout) => PANEL.filter((t) => !layout.some((w) => w.type === t));      // never the same widget twice on one screen
export function panelHTML({ registry, owned, edit, layout = [] }) {
  const f = (type) => `<div class="pw" style="height:${type === 'calendar' ? '21em' : '29.2em'}">${widgetHTML({ id: 'panel-' + type, type, size: 'L' }, { registry, owned, edit: false, size: 'L' })}</div>`;
  const types = panelTypes(layout);
  return types.length ? `<aside class="panel" aria-label="Side panel: agenda and notes">${types.map(f).join('')}</aside>` : '';
}
