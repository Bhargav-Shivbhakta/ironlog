// Grocery 10, builder B's screens: shopping mode and Finish trip, quick capture, Send to my store.
import shop from './shop-plugin.js';
import capture from './capture-plugin.js';
import send from './send-plugin.js';
const all = [shop, capture, send], join = (k) => Object.assign({}, ...all.map((p) => p[k] || {}));
export default { sheets: join('sheets'), large: all.flatMap((p) => p.large || []), more: [['g.sheet|send', 'share', 'Send to my store', 'Text, picture, print or Kroger cart']], prep: join('prep'),
  actions: (api) => Object.assign({}, ...all.map((p) => (p.actions ? p.actions(api) : {}))) };
