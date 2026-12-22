// The old Hub's looks (theme modes, the theme gallery, Glass colours, wallpaper, person colours; HUB-052..058) as one small
// stylesheet built from the saved choices. settings-prefs.js writes it into the page and keeps a copy that doors/look-boot.js
// puts back before the first paint. Every choice is clamped so text stays readable.
export const GLASS_DEFAULT = { c1: '#7a2b3a', c2: '#2c5d8f', base: '#1a1320', gold: '#e6b866', op: 8, blur: 28 };
export const HUES = ['Crimson', 'Coral', 'Amber', 'Gold', 'Olive', 'Lime', 'Sage', 'Fern', 'Emerald', 'Jade', 'Mint', 'Teal', 'Cyan', 'Sky', 'Azure', 'Cobalt', 'Indigo', 'Violet', 'Purple', 'Orchid', 'Magenta', 'Rose', 'Blush', 'Ruby', 'Mono'];
export const TINTS = [['', 'Standard'], ['midnight', 'Midnight'], ['sepia', 'Sepia'], ['glass', 'Glass']];
export const PALETTES = HUES.flatMap((n) => [['p-' + n + '-light', n], ['p-' + n + '-dark', n + ' Night']]);
export const tintName = (id) => ([...TINTS, ...PALETTES].find((t) => t[0] === (id || '')) || TINTS[0])[1];
export const tintMode = (id) => (id === 'midnight' || id === 'glass' || /-dark$/.test(id || '') ? 'dark' : 'light');
export const PAIRS = [['Original', '#ad7b20', '#b25c78'], ['Ocean & Coral', '#2a78d6', '#eb6834'], ['Forest & Berry', '#2f7c5a', '#a8517a'], ['Slate & Gold', '#3a3d52', '#e8b84b'],
  ['Teal & Rose', '#16a37a', '#b25c78'], ['Plum & Amber', '#7a2c49', '#c9922e'], ['Indigo & Coral', '#4a5ed6', '#eb6834'], ['Clay & Sage', '#b8563a', '#5c8a6e']];
const grad = (deg, ...c) => `linear-gradient(${deg}deg,${c.map((x, i) => `${x} ${Math.round((i * 100) / (c.length - 1))}%`).join(',')})`;
export const WALLPAPERS = [['none', 'Plain', ''], ['sunrise', 'Sunrise', grad(135, '#fdf6e3', '#fbead1', '#f7dcc4')], ['dawn', 'Dawn Rose', grad(135, '#fbeff3', '#f6e1e8', '#f0d9e6')],
  ['meadow', 'Meadow', grad(135, '#eef6ee', '#e3f1e6', '#dceee0')], ['sky', 'Sky', grad(135, '#eaf2fb', '#e2eefa', '#dce9f7')], ['dusk', 'Dusk', grad(135, '#f3eef7', '#ece4f2', '#e5dcec')],
  ['sand', 'Sand', grad(135, '#f7f3ea', '#f1e9d8', '#ebdfc4')], ['aurora', 'Aurora', grad(120, '#e7f6ef', '#dcf0f5', '#e8ecf8', '#f3e9f6', '#f7ecdf'), true],
  ['ember', 'Ember Drift', grad(120, '#fdf1e3', '#fbe3d6', '#f8d9d9', '#fbe6e0', '#fdf1e3'), true], ['tide', 'Tide', grad(120, '#e3f1fb', '#dbeef4', '#e2f4ec', '#eaf6e5', '#e3f1fb'), true]];
export const PHOTO = '__HUB_PHOTO__';       // stands for the uploaded picture's data URL (kept once, not twice)

// ----- colour arithmetic -----
export const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
export const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
export const darkenTo = (c, ok) => { let x = c; for (let i = 1; i <= 20 && !ok(x); i++) x = mix(c, '#000000', i / 20); return x; };
export const lightenTo = (c, ok) => { let x = c; for (let i = 1; i <= 20 && !ok(x); i++) x = mix(c, '#ffffff', i / 20); return x; };
export const onLight = (c) => darkenTo(c, (x) => contrast(x, '#ffffff') >= 4.6);      // under white text
export const onDark = (c) => lightenTo(c, (x) => contrast(x, '#000000') >= 6);        // under black text
function hsl(h, s, l) {
  s = Math.max(0, s) / 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hex([f(0), f(8), f(4)]);
}

// ----- tokens -----
const set = (o) => Object.entries(o).map(([k, v]) => `--color-${k}:${v}`).join(';');
const surfaces = ({ bg, surface, soft, line, ink, ink2, ink3 }) => set({ bg, surface, raised: surface, fill: soft, line, 'line-strong': mix(line, ink, 0.35), ink, 'ink-2': ink2, 'ink-3': ink3 });
function tintColours(id) {
  if (id === 'midnight') return { bg: '#060811', surface: '#131829', soft: '#1b2238', line: '#262e4a', ink: '#f2f4ff', ink2: '#c3c9e0', ink3: '#9aa2c0' };
  if (id === 'sepia') return { bg: '#fbf5e8', surface: '#fffaf0', soft: '#f2e8d2', line: '#e1cfa8', ink: '#2c2413', ink2: '#54472c', ink3: '#6d5d3b' };
  const m = /^p-(\w+)-(light|dark)$/.exec(id || ''), i = m ? HUES.indexOf(m[1]) : -1; if (i < 0) return null;
  const h = (i * 15) % 360, s = m[1] === 'Mono' ? 0 : 1;
  return m[2] === 'dark' ? { bg: hsl(h, 18 * s, 8), surface: hsl(h, 16 * s, 12), soft: hsl(h, 15 * s, 16), line: hsl(h, 15 * s, 22), ink: hsl(h, 14 * s, 94), ink2: hsl(h, 10 * s, 78), ink3: hsl(h, 10 * s, 68) }
    : { bg: hsl(h, 26 * s, 95), surface: hsl(h, 32 * s, 99), soft: hsl(h, 24 * s, 93), line: hsl(h, 18 * s, 88), ink: hsl(h, 20 * s, 15), ink2: hsl(h, 12 * s, 30), ink3: hsl(h, 10 * s, 38) };
}
export function glassOf(g = {}) {
  const x = { ...GLASS_DEFAULT, ...g }, col = (k) => (isHex(x[k]) ? x[k] : GLASS_DEFAULT[k]), dim = (c) => darkenTo(c, (y) => lum(y) <= 0.05);
  return { c1: dim(col('c1')), c2: dim(col('c2')), base: darkenTo(col('base'), (y) => lum(y) <= 0.03), gold: lightenTo(col('gold'), (y) => lum(y) >= 0.35),
    op: Math.max(3, Math.min(14, +x.op || GLASS_DEFAULT.op)), blur: Math.max(0, Math.min(50, Number.isFinite(+x.blur) ? +x.blur : GLASS_DEFAULT.blur)) };
}
const R = 'html:root:root';                         // beats the kit's own [data-theme] and [data-look] token blocks
const HUB = `${R}[data-door="today"]:not([data-inapp])`;              // wallpaper and the glass glow sit behind the Hub's screens; apps keep their own

// look: {tint, glass, wallpaper: id | 'custom', theme, solid, mine: hex, theirs: hex}
export function buildCss(look = {}) {
  const out = [], { tint = '', wallpaper = 'none', theme = 'light' } = look;
  const t = tintColours(tint); if (t) out.push(`${R}{${surfaces(t)}}`);
  const wp = wallpaper === 'custom' ? ['custom', 'Photo', `url("${PHOTO}") center/cover`] : WALLPAPERS.find((w) => w[0] === wallpaper && w[2]);
  if (tint === 'glass') {
    const g = glassOf(look.glass), panel = mix(g.base, '#ffffff', 0.08);
    out.push(`${R}{${surfaces({ bg: g.base, surface: panel, soft: mix(g.base, '#ffffff', 0.09), line: mix(g.base, '#ffffff', 0.2), ink: '#ffffff', ink2: '#e2e2ea', ink3: '#c6c6d2' })}}`);
    out.push(`${R}{--app-today-accent:${g.gold};--app-today-graphic:${g.gold};--app-today-ink:${g.gold};--app-today-button:${g.gold};--app-today-on-button:#000000;--app-today-on-accent:#000000;--app-today-hover:${mix(g.gold, '#ffffff', 0.1)};--app-today-pressed:${mix(g.gold, '#ffffff', 0.2)};--app-today-soft:${mix(g.base, g.gold, 0.18)}}`);
    // the tab bar sits over whatever scrolls under it: its labels need a solid ground (LAUNCH A5: "Apps" 4.37 and "Profile" 3.99 to 1 on glass)
    out.push(`${R} .shell .hn-bar{--color-surface:${panel};background:${panel}}`);
    out.push(`${R} .shell :is(.btn--plain,.btn--secondary){color:color-mix(in srgb,var(--color-accent-ink),#fff 30%)}`);     // an app's own accent is too dim as small text on glass
    if (!wp) out.push(`${HUB} body{background:radial-gradient(900px 600px at 12% 8%,${g.c1} 0%,transparent 62%),radial-gradient(1100px 760px at 95% 100%,${g.c2} 0%,transparent 62%),${g.base};background-attachment:fixed}${HUB} .shell{background:transparent}`);
    if (!look.solid) out.push(`${R} .shell{--color-surface:rgba(255,255,255,${g.op / 100});--color-raised:rgba(255,255,255,${(g.op + 5) / 100})}${R} .shell :is(.widget,.card,.list){-webkit-backdrop-filter:blur(${g.blur}px);backdrop-filter:blur(${g.blur}px)}`);
  }
  if (wp) {
    const paint = (dark) => { const v = dark ? 'rgba(0,0,0,.88)' : 'rgba(255,255,255,.8)'; return `${HUB} body{background:linear-gradient(${v},${v}),${wp[2]};background-attachment:fixed}`; };
    const dim = (dark) => `${R}{--color-ink-3:var(--color-ink-2)}` + paint(dark);
    if (theme === 'auto' && !t) out.push(dim(false), `@media (prefers-color-scheme:dark){${dim(true)}}`); else out.push(dim(theme === 'dark' || tint === 'glass'));
    out.push(`${HUB} .shell{background:transparent}`);
    if (wp[3]) out.push(`@media (prefers-reduced-motion:no-preference){${HUB} body{background-size:100% 100%,300% 300%;animation:hub-drift 36s ease-in-out infinite}@keyframes hub-drift{0%,100%{background-position:0 0,0% 50%}50%{background-position:0 0,100% 50%}}}`);
  }
  const mine = isHex(look.mine) ? look.mine : null, theirs = isHex(look.theirs) ? look.theirs : null;
  if (mine || theirs) {
    const vars = (f) => `{${[mine && `--color-person-1:${f(mine)}`, theirs && `--color-person-2:${f(theirs)}`].filter(Boolean).join(';')}}`;
    out.push(`${R}${vars(onLight)}`, `${R}[data-theme="dark"]${vars(onDark)}`, `@media (prefers-color-scheme:dark){${R}[data-theme="auto"]${vars(onDark)}}`);
  }
  return out.join('\n');
}
