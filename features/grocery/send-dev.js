// Dev page of shopping mode, capture and Send (send-dev.html): the normal dev page plus a made-up Kroger (the real one is functions/grocery-kroger.js).
// ?kr=off|out|in picks what the stub says (not available, not connected, connected). Test scaffolding.
import { setKrogerCall } from './send-kroger.js';

const mode = new URLSearchParams(location.search).get('kr') || 'in'; let connected = mode === 'in';
setKrogerCall(async (name, data) => {
  if (name === 'krogerStatus') return { available: mode !== 'off', connected };
  if (name === 'krogerConnect') { connected = true; return { url: 'https://api.kroger.com/v1/connect/oauth2/authorize?stub=1' }; }
  if (name === 'krogerDisconnect') { connected = false; return { ok: true }; }
  if (name === 'krogerStores') return { stores: [{ id: '00000001', name: 'Sample Kroger-family store with a long name', address: '1 Example Street, Sampletown, OH' }, { id: '00000002', name: 'Second sample store', address: '2 Example Road, Sampletown, OH' }] };
  if (name === 'krogerMatch') return { matches: data.items.slice(1).map((i, n) => ({ name: i.name, qty: i.qty, upc: '000000000000' + (n % 10), product: 'Store brand ' + i.name + ', family size', size: '1 ct', price: 2.5 })), missed: data.items.slice(0, 1).map((i) => i.name) };
  if (name === 'krogerAdd') return { added: data.items.length };
  return {};
});
await import('./dev-page.js');
