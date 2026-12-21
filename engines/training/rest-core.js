// rest.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
export const remainingSec = (t, now) => Math.max(0, Math.round((t.endAt - now) / 1000));
export function restoreRests(map, now) {
  const out = {}; for (const [id, t] of Object.entries(map || {})) if (t && t.endAt > now) out[id] = t;
  return out;
}

