// A port another app's screen waits on must answer offline: the fresh answer if it comes at once, else what this device already holds.
// `fresh` is the normal read (it may never settle on a dead connection); `cached` reads the local cache only.
export async function quick(fresh, cached, { online = true, ms = 150, newDeviceMs = 1200 } = {}) {
  const held = Promise.resolve().then(cached).catch(() => []);
  const live = Promise.resolve().then(fresh);
  let timer;
  // a device with nothing cached yet gives the server a little longer, so a slow first load is not read as "nothing there"
  const late = held.then((c) => new Promise((done) => { timer = setTimeout(() => done(c), c.length || !online ? ms : newDeviceMs); }));
  try { return await Promise.race([live.catch(() => held), late]); } finally { clearTimeout(timer); }
}
