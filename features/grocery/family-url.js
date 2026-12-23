// Ways in from outside the app: Siri Shortcuts and links (?add=milk,eggs), the Android / desktop share sheet (?title=&text=&url=) and the home-screen shortcuts
// (?view=family). Nothing is ever added straight from a link: it opens "Check what we heard" and the person presses Add. Text is read by the rules (no network).
import { parseItems } from '../../engines/grocery/addtext.js';

export const VIEWS = ['list', 'add', 'family', 'onway', 'automations', 'pantry'];
const KEYS = ['add', 'items', 'title', 'text', 'url', 'view', 'shared', 'photo'];
export function readIncoming(href) {
  const u = new URL(href, 'https://x.invalid/'), q = new URLSearchParams(u.search), hash = u.hash.replace(/^#/, ''), i = hash.indexOf('?');
  if (i >= 0) for (const [k, v] of new URLSearchParams(hash.slice(i + 1))) q.append(k, v);
  if (!KEYS.some((k) => q.has(k))) return null;
  const view = VIEWS.includes(q.get('view')) ? q.get('view') : null;
  // a shared page gives its title and address: web addresses are dropped, so a bare link adds nothing
  const text = [...q.getAll('add'), ...q.getAll('items'), ...q.getAll('text'), q.get('text') ? '' : q.get('title') || ''].join('\n').replace(/https?:\/\/\S+/g, ' ').replace(/^\s*(add|buy|get)\s+/i, '').replace(/\s+(to|on) (my |the )?(grocery |shopping )?list\s*$/i, '').slice(0, 2000);
  const items = parseItems(text).map((x) => ({ name: x.name.slice(0, 60), qty: x.qty })).filter((x) => x.name).slice(0, 60);
  const clean = new URL(u); for (const k of KEYS) clean.searchParams.delete(k); if (i >= 0) clean.hash = hash.slice(0, i);
  return { view, items, ...(q.get('photo') === '1' ? { photo: true } : {}), clean: clean.pathname + clean.search + clean.hash };
}
