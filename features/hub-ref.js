// The one getter for the hub (features/integration/hub-core.js) that Today's own modules use (weather, search). The door sets it.
let fn = null;
export const setHub = (f) => { fn = f; };
export async function getHub() { const h = fn && (await fn()); if (!h) throw new Error('Still starting. Try again.'); return h; }
