'use strict';
// Grocery "Recipe from a link": reads ONE public web page the person typed and returns its ingredient lines (schema.org Recipe, the data recipe sites
// publish for search engines) or, failing that, the page's own description (a video's caption). Nothing is stored or logged but the outcome.
// The address comes from a person, so it is treated as hostile: https on port 443 only, no user:password, every hop's address checked at connect
// time (no private, loopback, link-local or reserved ranges, so it cannot be pointed at the cloud's own services), 3 redirects, 1.5 MB, 8 s.
const https = require('node:https');
const dns = require('node:dns');
const net = require('node:net');
const { fail } = require('./lib/errors');
const { requireEntitled } = require('./lib/entitled');
const limit = require('./lib/limit');

const RATE = { limit: 10, windowSec: 60 };
const MAX_BYTES = 1.5 * 1024 * 1024;

const V4 = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) V4.addSubnet(a, n);
function publicAddress(ip) {
  const fam = net.isIP(ip);
  if (fam === 4) return !V4.check(ip);
  if (fam !== 6) return false;
  const head = ip.toLowerCase().split(':'), first = parseInt(head[0] || '0', 16);
  return first >= 0x2000 && first <= 0x3fff && first !== 0x2002 && !(first === 0x2001 && (head[1] === '' || parseInt(head[1], 16) === 0 || head[1] === 'db8'));
}
function parseUrl(raw) {
  let u; try { u = new URL(String(raw || '').slice(0, 1000)); } catch { return null; }
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') || !host.includes('.') && !host.includes(':')) return null;
  return net.isIP(host) && !publicAddress(host) ? null : u;
}
const lookup = (host, opts, cb) => dns.lookup(host, { all: true }, (err, list) => {
  if (err) return cb(err);
  if (!list.length || !list.every((a) => publicAddress(a.address))) return cb(new Error('blocked address'));
  return opts && opts.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
});
function getOnce(u, ms) {
  return new Promise((resolve, reject) => {
    const req = https.get(u, { lookup, headers: { accept: 'text/html', 'accept-encoding': 'identity', 'user-agent': 'HomeHubRecipeReader/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.destroy(); return resolve({ location: res.headers.location }); }
      if (res.statusCode !== 200 || !/text\/html/i.test(res.headers['content-type'] || '')) { res.destroy(); return resolve({ html: '' }); }
      let size = 0; const parts = [];
      res.on('data', (c) => { size += c.length; parts.push(c); if (size >= MAX_BYTES) { res.destroy(); resolve({ html: Buffer.concat(parts).toString('utf8') }); } });
      res.on('end', () => resolve({ html: Buffer.concat(parts).toString('utf8') }));
      res.on('error', reject);
    });
    const timer = setTimeout(() => req.destroy(new Error('timeout')), ms);
    req.on('close', () => clearTimeout(timer)); req.on('error', reject);
  });
}
async function fetchPage(first) {
  const end = Date.now() + 8000; let u = first;
  for (let hop = 0; hop <= 3; hop++) {
    const r = await getOnce(u, Math.max(1, end - Date.now()));
    if (!r.location) return r.html;
    u = parseUrl(new URL(r.location, u).href); if (!u) return '';
  }
  return '';
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾' };
const decode = (s) => String(s).replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m; const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m; });
const clean = (s, max) => decode(decode(String(s))).replace(/<[^>]*>/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, max);
function findRecipe(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  if ([].concat(node['@type']).includes('Recipe') && Array.isArray(node.recipeIngredient)) return node;
  for (const v of Object.values(node)) { const hit = findRecipe(v, depth + 1); if (hit) return hit; }
  return null;
}
function extract(html) {
  for (const m of String(html).matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data; try { data = JSON.parse(m[1].trim()); } catch { continue; }
    const r = findRecipe(data);
    if (r) { const ingredients = r.recipeIngredient.filter((x) => typeof x === 'string').map((x) => clean(x, 120)).filter(Boolean).slice(0, 80); if (ingredients.length) return { title: clean(r.name || '', 120), ingredients, text: '' }; }
  }
  const meta = (key) => { for (const t of String(html).match(/<meta\s[^>]*>/gi) || []) { if (!new RegExp(`(property|name)\\s*=\\s*["']${key}["']`, 'i').test(t)) continue; const c = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(t); if (c) return c[1] ?? c[2]; } return ''; };
  return { title: clean(meta('og:title'), 120), ingredients: [], text: clean(meta('og:description') || meta('description'), 2000) };
}

async function read(ctx, req, get = fetchPage) {
  const { uid } = await requireEntitled(ctx, req, { bundle: 'h' });           // Grocery is Home (ENTITLEMENTS §5.3)
  await limit.hit(ctx, uid, 'recipe', RATE);
  const u = parseUrl((req.data || {}).url); if (!u) fail('input.invalid');
  let html = ''; try { html = await get(u); } catch { ctx.log.info('recipe', { fn: 'groceryRecipe', uid, outcome: 'unreachable' }); }
  const out = extract(html);
  ctx.log.info('recipe', { fn: 'groceryRecipe', uid, outcome: out.ingredients.length ? 'ingredients' : out.text ? 'caption' : 'nothing' });
  return out;
}
module.exports = { read, extract, parseUrl, publicAddress, lookup, fetchPage };
