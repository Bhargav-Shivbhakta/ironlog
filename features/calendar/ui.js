// Everything the widget needs only once something is opened or touched: the sheets, the menu, the actions, keys and dragging.
// widget.js fetches this file right after the first draw (or on the first tap), so the first screen loads far less code.
import { SHEETS } from './sheets.js';
import { SHEETS2 } from './sheets2.js';
import { SHEETS3 } from './sheets3.js';
import { EXTRA_SHEETS, makeExtraActs } from './extras.js';
import { makeActs } from './acts.js';
import { makeActs2 } from './acts2.js';
import { makeActs3 } from './acts3.js';
import { makeQuickActs } from './quick.js';
import { installKeys } from './keys.js';
import { installDrag } from './drag.js';
import { installGridMove } from './gridmove.js';
export { menuHTML } from './menus.js';

export const ALL = { ...SHEETS, ...SHEETS2, ...SHEETS3, ...EXTRA_SHEETS };
export function install(ctx) {
  ctx.acts = { ...makeActs(ctx), ...makeActs2(ctx), ...makeActs3(ctx), ...makeExtraActs(ctx), ...makeQuickActs(ctx) };
  installKeys(ctx); installDrag(ctx); installGridMove(ctx);
  return ctx.acts;
}
