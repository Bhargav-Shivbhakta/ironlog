// Theme data of the Hub's choosable looks (theme modes, the theme gallery, Glass, wallpapers, person colours). It lives with the design
// tokens (rules check U-2: design/** is the one home of hand-written colours). features/today/settings-look.js builds the stylesheet from it.
export const GLASS_DEFAULT = { c1: '#7a2b3a', c2: '#2c5d8f', base: '#1a1320', gold: '#e6b866', op: 8, blur: 28 };
export const HUES = ['Crimson', 'Coral', 'Amber', 'Gold', 'Olive', 'Lime', 'Sage', 'Fern', 'Emerald', 'Jade', 'Mint', 'Teal', 'Cyan', 'Sky', 'Azure', 'Cobalt', 'Indigo', 'Violet', 'Purple', 'Orchid', 'Magenta', 'Rose', 'Blush', 'Ruby', 'Mono'];
export const PAIRS = [['Original', '#ad7b20', '#b25c78'], ['Ocean & Coral', '#2a78d6', '#eb6834'], ['Forest & Berry', '#2f7c5a', '#a8517a'], ['Slate & Gold', '#3a3d52', '#e8b84b'],
  ['Teal & Rose', '#16a37a', '#b25c78'], ['Plum & Amber', '#7a2c49', '#c9922e'], ['Indigo & Coral', '#4a5ed6', '#eb6834'], ['Clay & Sage', '#b8563a', '#5c8a6e']];
const grad = (deg, ...c) => `linear-gradient(${deg}deg,${c.map((x, i) => `${x} ${Math.round((i * 100) / (c.length - 1))}%`).join(',')})`;
export const WALLPAPERS = [['none', 'Plain', ''], ['sunrise', 'Sunrise', grad(135, '#fdf6e3', '#fbead1', '#f7dcc4')], ['dawn', 'Dawn Rose', grad(135, '#fbeff3', '#f6e1e8', '#f0d9e6')],
  ['meadow', 'Meadow', grad(135, '#eef6ee', '#e3f1e6', '#dceee0')], ['sky', 'Sky', grad(135, '#eaf2fb', '#e2eefa', '#dce9f7')], ['dusk', 'Dusk', grad(135, '#f3eef7', '#ece4f2', '#e5dcec')],
  ['sand', 'Sand', grad(135, '#f7f3ea', '#f1e9d8', '#ebdfc4')], ['aurora', 'Aurora', grad(120, '#e7f6ef', '#dcf0f5', '#e8ecf8', '#f3e9f6', '#f7ecdf'), true],
  ['ember', 'Ember Drift', grad(120, '#fdf1e3', '#fbe3d6', '#f8d9d9', '#fbe6e0', '#fdf1e3'), true], ['tide', 'Tide', grad(120, '#e3f1fb', '#dbeef4', '#e2f4ec', '#eaf6e5', '#e3f1fb'), true]];

export const FIXED_TINTS = {
  midnight: { bg: '#060811', surface: '#131829', soft: '#1b2238', line: '#262e4a', ink: '#f2f4ff', ink2: '#c3c9e0', ink3: '#9aa2c0' },
  sepia: { bg: '#fbf5e8', surface: '#fffaf0', soft: '#f2e8d2', line: '#e1cfa8', ink: '#2c2413', ink2: '#54472c', ink3: '#6d5d3b' },
};
export const WHITE = '#ffffff', BLACK = '#000000';
export const GLASS_INK = { ink: WHITE, ink2: '#e2e2ea', ink3: '#c6c6d2' };
export const whiteAt = (a) => `rgba(255,255,255,${a})`;
export const SCRIM = { light: 'rgba(255,255,255,.8)', dark: 'rgba(0,0,0,.88)' };      // over a wallpaper, so text keeps its contrast
// the named colours offered for the two people
export const NAMED = [['blue', '#2862d9'], ['green', '#1f7a44'], ['orange', '#a35605'], ['pink', '#c93b76'], ['purple', '#7b52c9'], ['teal', '#0b7474']];
