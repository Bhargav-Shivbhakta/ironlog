// TEMPORARY verifier probe (not committed): preload that removes MessageChannel so features/notes/widget.js pause() resolves at once.
const srvPath = require.resolve('./srv'); const orig = require(srvPath);
require.cache[srvPath].exports = (o) => orig({ ...o, init: () => { window.MessageChannel = undefined; } });
