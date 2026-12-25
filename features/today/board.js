// Today's board markup. Phone and tablet with pages: every unit goes into a staging element and paginate.js deals them onto screens.
// Laptop (or Long scroll): the mockup's single board, top, widget grid, then the rest.
import { widgetHTML } from './frames.js';
import { bannerHTML, nowHTML, ringsHTML, stackHTML, bandOf } from './units.js';
import { SIZES, spanFor } from '../../core/widgets/layout.js';
import { icon as ic } from '../../core/ui/icon.js';
import { KINDS, SUGGESTED } from './catalog.js';
import { SIZE_NAMES, sizesFor } from '../../core/widgets/layout.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';

// the Day / Week switch (CEO 2026-12-25): on the Day view's top, beside the weather line; the Week page draws it too (week-view.js)
export const viewSeg = (v) => `<div class="seg td-vseg" role="radiogroup" aria-label="Day or week">${[['day', 'Day'], ['week', 'Week']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${v === k}" data-act="today.view|${k}">${l}</button>`).join('')}</div>`;

// a new board (design/laptop-pages-b.html today-empty): what the starter board puts on it
export const STARTER = [['schedule', 'T', 'Your day', 'Tall'], ['diet', 'L', 'Diet', 'Large'], ['water', 'M', 'Water', 'Medium'], ['todo', 'M', 'To-Do', 'Medium']];
const emptyHTML = () => `<div class="td-empty"><span class="td-empty-ic" aria-hidden="true">${ic('layout-grid')}</span><h2>Make Today yours</h2><p>Pick the widgets you want to see each morning. You can move and resize them at any time.</p>` +
  `<div class="td-empty-btns"><button type="button" class="btn btn--primary" data-act="lay.starter">Use the starter board</button><button type="button" class="btn btn--secondary" data-act="lay.add">Choose widgets</button></div>` +
  `<h3>Starter board</h3><ul role="list">${STARTER.map(([type, , name, size]) => `<li data-app="${KINDS[type][1]}">${ic(KINDS[type][2], 'icon--s')}<span>${name}</span><small>${size}</small></li>`).join('')}</ul></div>`;

// the size a frame is drawn at: on a 4-column grid Wide and Tall are Large (CEO 2026-12-17)
export const drawnSize = (item, cols) => { const [c, r] = spanFor(item.size, cols); return SIZES[item.size][0] === c && SIZES[item.size][1] === r ? item.size : 'L'; };

// ----- laptop (design/laptop-pages-b.html today-board, today-edit) -----
// the header: the greeting (it opens "whose day"), then add, edit and the side panel. No date: the sidebar has it.
function headHTML(ctx, cards) {
  if (ctx.edit) return `<header class="td-ah"><h1>Edit Today</h1></header>`;       // Layouts, undo, redo and Done are the top bar's
  const tool = (act, icon, label, more = '') => `<button type="button" class="icon-btn" data-act="${act}" aria-label="${label}"${more}>${ic(icon)}</button>`;
  return `<header class="td-ah banner-slot"><h1><button type="button" class="who-btn" aria-haspopup="menu" data-act="person.menu">${bandOf(ctx.minutes).greet}</button></h1>${ctx.wx()}<div class="td-tools">` +
    tool('lay.add', 'plus', 'Add a widget') + tool('lay.edit', 'pencil', 'Edit Today') +
    tool('panel.toggle', 'panel-right', `${ctx.panelOn ? 'Hide' : 'Show'} side panel${cards && !ctx.panelOn ? `, ${cards} cards` : ''}`, ` aria-pressed="${ctx.panelOn}"`) + `</div></header>`;
}
// edit: every widget has its size menu, and the gallery sits beside the board
const sizeMenu = (it, cols) => `<select class="wsz" data-size-of="${it.id}" aria-label="Size of ${esc(KINDS[it.type]?.[0] || it.type)}">${sizesFor(cols).map((s) => `<option value="${s}"${s === it.size ? ' selected' : ''}>${SIZE_NAMES[s][0].toUpperCase() + SIZE_NAMES[s].slice(1)}</option>`).join('')}</select>`;
export function galleryHTML(ctx) {
  const row = (k) => `<li data-app="${KINDS[k][1]}" data-name="${esc(KINDS[k][0].toLowerCase())}"><span class="td-tile">${ic(KINDS[k][2], 'icon--s')}</span><span class="td-name">${esc(KINDS[k][0])}</span><button type="button" class="btn btn--s btn--secondary" data-act="lay.quickadd|${k}" aria-label="Add ${esc(KINDS[k][0])}">Add</button></li>`;
  const has = new Set(ctx.layout.map((w) => w.type)), now = SUGGESTED[ctx.band].filter((k) => !has.has(k));
  const rest = Object.keys(KINDS).filter((k) => !now.includes(k) && (!has.has(k) || k === 'photos'));
  return `<aside class="td-gal" aria-label="Add widgets"><h2>Add widgets</h2><p>Click Add, then drag on the board to move</p><input class="input" type="search" data-td-q aria-label="Search widgets" placeholder="Search widgets">` +
    `${now.length ? `<h3>Suggested now</h3><ul role="list">${now.map(row).join('')}</ul>` : ''}<h3>All widgets</h3><ul role="list">${rest.map(row).join('')}</ul></aside>`;
}

// ctx: {look, name, partnerName, minutes, date, weekday, band, big, panelOn, edit, paged, cols, layout, registry, owned, stackIdx, stackBodies}
export function boardHTML(ctx) {
  if (!ctx.edit && ctx.wx) { const wx = ctx.wx; ctx = { ...ctx, wx: () => wx() + viewSeg('day') }; }
  const st = { precision: 'thread', almanac: 'arc', daylight: 'sky' }[ctx.look] || 'thread';
  // on a laptop the board is the widgets (approved mockup): no day thread or rings beside them
  const shown = new Set(ctx.lap ? [...ctx.layout.map((w) => w.type), 'schedule', 'todo', 'diet', 'water', 'training'] : ctx.layout.map((w) => w.type)), ringCard = ringsHTML(132, shown), aside = st === 'thread' && ringCard ? `<div class="top-aside">${ringCard}</div>` : '';
  const seen = { ...ctx, shown }, plain = ctx.lap && st === 'thread';
  const now = plain ? '' : nowHTML(seen), topIn = plain ? headHTML(ctx, (ctx.dayCards || []).length) : `${bannerHTML(seen)}${now}${aside}`;
  const solo = !aside && !now ? ' board-top--solo' : '';        // nothing beside the banner: it takes the row
  const top = `<div class="tp-u tp-top board-top board-top--${st}${solo}" data-u="top">${topIn}</div>`;
  const frames = ctx.layout.map((it) => { const size = drawnSize(it, ctx.cols), h = widgetHTML(it, { registry: ctx.registry, owned: ctx.owned, edit: ctx.edit, size }); return ctx.lap && ctx.edit ? h.replace('</section>', sizeMenu({ ...it, size }, ctx.cols) + '</section>') : h; }).join('');
  const stack = stackHTML({ band: ctx.band, idx: ctx.stackIdx, registry: ctx.registry, bodies: ctx.stackBodies, shown: new Set(ctx.layout.map((w) => w.type)) });
  const rings = `${ringCard ? `<div class="mid-rings">${ringCard}</div>` : ''}${stack ? `<div style="height:12.4em">${stack}</div>` : ''}`;
  // the day's cards (day-cards.js): drawn from what was last read, one page unit each on a phone
  const cards = ctx.dayCards || [];
  if (ctx.paged) {
    const u = top + cards.map((c) => `<div class="tp-u tp-rest board-mid" data-u="pri">${c}</div>`).join('') + frames + (rings ? `<div class="tp-u tp-rest board-mid" data-u="pri">${rings}</div>` : '');
    return `<div class="board board--${st} board--paged"><div class="tpages" data-tp aria-roledescription="pages" aria-label="Today pages"><div class="tp-src">${u}</div></div></div>`;
  }
  const inPanel = ctx.lap && ctx.panelOn;       // the side panel holds the day's cards while it is open
  const grid = `<div class="wgrid-wrap stage"><div class="wgrid">${frames}</div></div>`;
  const widgets = ctx.lap && ctx.edit ? `<div class="td-edit"><div class="td-edit-board">${grid}</div>${galleryHTML(ctx)}</div>` : `${ctx.edit ? '<div class="sec-title"><h3>Widgets</h3><span class="wsub">Drag to move · tap a widget to resize</span></div>' : ''}${grid}`;
  const dayCards = inPanel ? '' : `<div class="day-cards">${cards.join('')}</div>`;
  return `<div class="board board--${st}${ctx.lap ? ' board--lap' : ''}"><div class="board-top stage board-top--${st}${solo}">${topIn}</div>${!ctx.layout.length && !ctx.edit ? emptyHTML() : ''}` +
    `${ctx.lap ? widgets + dayCards : dayCards + widgets}<div class="board-rest stage"><div class="board-mid">${rings}</div></div></div>`;
}

// the laptop's right panel: Calendar and Notes at Large
export const PANEL = ['calendar', 'notes'];
export const panelTypes = (layout) => PANEL.filter((t) => !layout.some((w) => w.type === t));      // never the same widget twice on one screen
export function panelHTML({ registry, owned, edit, layout = [], dayCards = [] }) {
  const f = (type) => `<div class="pw" style="height:${type === 'calendar' ? '21em' : '29.2em'}">${widgetHTML({ id: 'panel-' + type, type, size: 'L' }, { registry, owned, edit: false, size: 'L' })}</div>`;
  const types = panelTypes(layout), cards = dayCards.length ? `<div class="day-cards">${dayCards.join('')}</div>` : '';
  return types.length || cards ? `<aside class="panel" aria-label="Side panel: today’s cards, agenda and notes">${cards}${types.map(f).join('')}</aside>` : '';
}
