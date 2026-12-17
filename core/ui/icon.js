// Icons: one SVG sprite (design/kit/icons.svg, Lucide, ISC). icon('plus') -> <svg class="icon"><use href="icons.svg#i-plus"/></svg>
// A page that is not in design/kit/ calls setIconBase('/design/kit/icons.svg') once at boot.
let base = 'icons.svg';
export const setIconBase = url => { base = url; };
export const iconBase = () => base;
export const icon = (name, cls = '') => `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="${base}#i-${name}"/></svg>`;
