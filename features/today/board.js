// Today's board markup. Phone and tablet with pages: every unit goes into a staging element and paginate.js deals them onto screens.
// Laptop (or Long scroll): the mockup's single board, top, widget grid, then the rest.
import { widgetHTML } from './frames.js';
import { bannerHTML, nowHTML, ringsHTML, stackHTML, reviewHTML, partnerHTML, weekHTML } from './units.js';
import { SIZES, spanFor } from '../../core/widgets/layout.js';

// the size a frame is drawn at: on a 4-column grid Wide and Tall are Large (CEO 2026-12-17)
export const drawnSize = (item, cols) => { const [c, r] = spanFor(item.size, cols); return SIZES[item.size][0] === c && SIZES[item.size][1] === r ? item.size : 'L'; };

// ctx: {look, name, partnerName, minutes, date, weekday, band, big, panelOn, edit, paged, cols, layout, registry, owned, stackIdx, stackBodies}
export function boardHTML(ctx) {
  const ev = ctx.band === 'evening' || ctx.band === 'night';
  const st = { precision: 'thread', almanac: 'arc', daylight: 'sky' }[ctx.look] || 'thread', aside = st === 'thread' ? `<div class="top-aside">${ringsHTML()}</div>` : '';
  const topIn = `${bannerHTML(ctx)}${nowHTML(ctx)}${aside}`;
  const top = `<div class="tp-u tp-top board-top board-top--${st}" data-u="top">${topIn}</div>`;
  const frames = ctx.layout.map((it) => widgetHTML(it, { registry: ctx.registry, owned: ctx.owned, edit: ctx.edit, size: drawnSize(it, ctx.cols) })).join('');
  const rings = `<div class="mid-rings">${ringsHTML()}</div><div style="height:12.4em">${stackHTML({ band: ctx.band, idx: ctx.stackIdx, registry: ctx.registry, bodies: ctx.stackBodies })}</div>`;
  const shared = `<div class="sec-title"><h3>Shared with ${ctx.partnerName || 'your partner'}</h3></div>${partnerHTML(ctx.partnerName, ctx.owned)}`;
  if (ctx.paged) {
    const u = top + frames + (ev ? `<div class="tp-u tp-rest board-mid" data-u="pri">${reviewHTML()}</div>` : '') + `<div class="tp-u tp-rest board-mid" data-u="pri">${rings}</div>` +
      `<div class="tp-u tp-rest" data-u="rest">${shared}</div><div class="tp-u tp-rest" data-u="rest">${weekHTML()}</div>`;
    return `<div class="board board--${st} board--paged"><div class="tpages" data-tp aria-roledescription="pages" aria-label="Today pages"><div class="tp-src">${u}</div></div></div>`;
  }
  return `<div class="board board--${st}"><div class="board-top stage board-top--${st}">${topIn}</div>${ctx.edit ? '<div class="sec-title"><h3>Widgets</h3><span class="wsub">Drag to move · tap a widget to resize</span></div>' : ''}` +
    `<div class="wgrid-wrap stage"><div class="wgrid">${frames}</div></div><div class="board-rest stage">${ev ? `<div class="board-mid">${reviewHTML()}${weekHTML()}</div>` : ''}<div class="board-mid">${rings}</div>${shared}${ev ? '' : weekHTML()}</div></div>`;
}

// the laptop's right panel: Calendar and Notes at Large
export function panelHTML({ registry, owned, edit }) {
  const f = (type) => `<div class="pw" style="height:${type === 'calendar' ? '21em' : '29.2em'}">${widgetHTML({ id: 'panel-' + type, type, size: 'L' }, { registry, owned, edit: false, size: 'L' })}</div>`;
  return `<aside class="panel" aria-label="Side panel: agenda and notes">${f('calendar')}${f('notes')}</aside>`;
}
