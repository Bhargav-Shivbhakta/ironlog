// Icons: one SVG sprite (design/kit/icons.svg, Lucide, ISC). icon('plus') -> <svg class="icon"><use href="icons.svg#i-plus"/></svg>
// A page that is not in design/kit/ calls setIconBase('/design/kit/icons.svg') once at boot.
let base = 'icons.svg';
export const setIconBase = url => { base = url; };
export const iconBase = () => base;
// The release build splits the sprite: the icons the shell draws stay in `base`, the rest are in a second file fetched only when one of them is drawn (setIconMap).
let more = null, moreHref = '';
export const setIconMap = (map, root) => { more = map && map.names ? new Set(map.names) : null; moreHref = map && map.file ? new URL(map.file, root).href : ''; };
export const icon = (name, cls = '') => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="${more && more.has(name) ? moreHref : base}#i-${name}"/></svg>`;
