// stock.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
export const pct = (state, id) => { const p = state[id]; return p && p.capacity ? Math.max(0, Math.min(100, Math.round(p.remaining / p.capacity * 100))) : 0; };
