// Widget sizes and grid placement (architecture 6.7, design-system/layout.md). Pure functions.
// S 2x2, M 4x2, L 4x4 on every screen; Wide 8x4 and Tall 4x8 are the tablet and laptop sizes. On a 4-column grid (phone)
// the approved sizes are S, M and L only, so Wide and Tall are drawn as Large (CEO decision 2026-12-17).
export const SIZES = { S: [2, 2], M: [4, 2], L: [4, 4], W: [8, 4], T: [4, 8] };
export const SIZE_NAMES = { S: 'small', M: 'medium', L: 'large', W: 'wide', T: 'tall' };
export const COLUMNS = [4, 8, 12];

export function spanFor(size, cols) {
  const s = SIZES[size];
  if (!s) throw new Error('Unknown widget size: ' + size);
  if (cols <= 4 && (size === 'W' || size === 'T')) return SIZES.L.slice();
  return [Math.min(s[0], cols), s[1]];
}

// sizes a person can pick: phone S/M/L, tablet and laptop add Wide and Tall
export const sizesFor = cols => (cols <= 4 ? ['S', 'M', 'L'] : Object.keys(SIZES));

// Where each item lands, in saved order, like CSS grid-auto-flow: dense (each item takes the earliest free spot).
export function place(items, cols) {
  const used = [];
  const free = (c, r, w, h) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (used[y] && used[y][x]) return false; return true; };
  const out = [];
  let rows = 0;
  for (const it of items) {
    const [w, h] = spanFor(it.size, cols);
    let r = 0, c = 0, found = false;
    for (r = 0; !found; r++) for (c = 0; c + w <= cols; c++) if (free(c, r, w, h)) { found = true; break; }
    r -= 1;
    for (let y = r; y < r + h; y++) { used[y] = used[y] || []; for (let x = c; x < c + w; x++) used[y][x] = 1; }
    rows = Math.max(rows, r + h);
    out.push({ ...it, col: c, row: r });
  }
  out.rows = rows;
  return out;
}

// A row that carries this class shows once the widget (a size container) is at least that tall in px at 17 px text;
// the CSS turns it into em, so rows also follow Larger text. Steps of 10, 100..700, as in the kit's widgets.css.
export function rowFit(px, always = false) {
  if (always) return '';
  return ' h' + Math.min(700, Math.max(100, Math.ceil(px / 10) * 10));
}

// A saved layout: [{id, type, size, settings}]. Drops unknown sizes, fills in missing ids and sizes.
export function normalize(list) {
  const out = [];
  (list || []).forEach((w, i) => {
    if (!w || !w.type) return;
    if (w.size != null && !SIZES[w.size]) return;
    out.push({ ...w, size: w.size || 'M', id: w.id || `${w.type}-${i}` });
  });
  return out;
}
