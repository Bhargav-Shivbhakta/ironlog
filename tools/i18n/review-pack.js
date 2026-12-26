// The native reviewers' packs and the runtime tables.
//   node tools/i18n/review-pack.js [--out=<dir>] [--lang=de,…]   one CSV per language: key, area, priority, flags, English, translation,
//        screenshot, notes, words. Health and money first, then by area. Opens in any spreadsheet (UTF-8 with BOM). Plus summary.csv:
//        messages and words per language, and how many still need review (the reviewer cost).
//   node tools/i18n/review-pack.js --build                       i18n/<lang>.json, every area merged: the one table core/i18n loads at run time.
// A reviewed row: the reviewer edits the translation column and sets nothing else; tools/i18n/review-in.js (after launch) reads it back,
// checks it like translate.js does and clears needsReview.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { ROOT, readCatalogue, wordsOf } from './extract.js';
import { LANGS } from '../../core/i18n/langs.js';

const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const csv = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const AREA_ORDER = ['paywall', 'account', 'settings', 'shell', 'common', 'notify', 'server', 'legal', 'today', 'insights', 'automations', 'help'];

export function notesOf(en, m = {}) {
  const n = [];
  if (/\{\w+, plural,/.test(en)) n.push('plural: write every form your language needs, keep "other"');
  const ph = [...new Set((en.match(/\{(\w+)\}/g) || []))]; if (ph.length) n.push('keep ' + ph.join(' ') + ' as they are');
  if (m.html) n.push('keep the HTML tags');
  if ((m.kind || '').includes('search')) n.push('search words: what people type, not a sentence');
  if ((m.kind || '').includes('label')) n.push('read aloud by screen readers');
  if ((m.kind || '').includes('error')) n.push('an error message');
  if (m.joined) n.push('a piece of a sentence today: it will become one message when its screen moves to the catalogue');
  if (m.intl) n.push('a month or day name: will come from the system (Intl), no need to review');
  if (/\bWren(na)?\b/.test(en)) n.push('Wren / Wrenna stay as they are');
  if (m.at && m.at[0]) n.push('used in ' + m.at[0]);
  return n.join('; ');
}

export function packFor(lang, { root = ROOT } = {}) {
  const en = readCatalogue('en', root), tr = readCatalogue(lang, root), meta = readJson(path.join(root, 'i18n/meta.json'), {}), review = readJson(path.join(root, 'i18n/review', lang + '.json'), {});
  const rows = [];
  for (const [area, cat] of Object.entries(en)) for (const [k, e] of Object.entries(cat)) {
    const m = meta[k] || {}, t = (tr[area] || {})[k] ?? '';
    rows.push({ key: k, area, priority: m.priority || 'normal', flags: (m.flags || []).join(' '), en: e, tr: t, shot: `shots/${lang}/${area}-390.png`, notes: notesOf(e, m), words: wordsOf(e), needs: !t || !review[k] || review[k].needsReview !== false, intl: !!m.intl });
  }
  const ai = (a) => (AREA_ORDER.includes(a) ? AREA_ORDER.indexOf(a) : 50);
  rows.sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'high' ? -1 : 1) || ai(a.area) - ai(b.area) || (a.area < b.area ? -1 : a.area > b.area ? 1 : 0) || (a.key < b.key ? -1 : 1));
  return rows;
}

export function writePacks(out, langs, { root = ROOT } = {}) {
  fs.mkdirSync(out, { recursive: true });
  const sum = [['language', 'code', 'messages', 'words', 'high priority messages', 'high priority words', 'translated', 'to review', 'words to review (excluding month and day names)']];
  for (const lang of langs) {
    const L = LANGS.find((x) => x.code === lang), rows = packFor(lang, { root });
    const head = ['key', 'area', 'priority', 'flags', 'English', `${L.english} (${lang})`, 'screenshot', 'notes', 'words'];
    fs.writeFileSync(path.join(out, `${lang}.csv`), '\uFEFF' + [head, ...rows.map((r) => [r.key, r.area, r.priority, r.flags, r.en, r.tr, r.shot, r.notes, r.words])].map((r) => r.map(csv).join(',')).join('\r\n') + '\r\n');
    const hi = rows.filter((r) => r.priority === 'high'), rv = rows.filter((r) => r.needs && !r.intl);
    sum.push([L.english, lang, rows.length, rows.reduce((n, r) => n + r.words, 0), hi.length, hi.reduce((n, r) => n + r.words, 0), rows.filter((r) => r.tr).length, rv.length, rv.reduce((n, r) => n + r.words, 0)]);
  }
  fs.writeFileSync(path.join(out, 'summary.csv'), '\uFEFF' + sum.map((r) => r.map(csv).join(',')).join('\r\n') + '\r\n');
  return sum;
}

// i18n/<lang>.json: every area's translations in one table (what core/i18n/i18n.js fetches)
export function buildTables({ root = ROOT, langs = LANGS.map((l) => l.code).filter((c) => c !== 'en') } = {}) {
  const made = [];
  for (const lang of langs) {
    const cats = readCatalogue(lang, root); if (!Object.keys(cats).length) continue;
    const all = Object.assign({}, ...Object.values(cats));
    fs.writeFileSync(path.join(root, 'i18n', lang + '.json'), JSON.stringify(Object.fromEntries(Object.entries(all).sort())) + '\n'); made.push([lang, Object.keys(all).length]);
  }
  return made;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
  if (process.argv.includes('--build')) { for (const [l, n] of buildTables()) console.log(`i18n/${l}.json: ${n} messages`); }
  else {
    const langs = arg('lang', 'all') === 'all' ? LANGS.map((l) => l.code).filter((c) => c !== 'en') : arg('lang').split(',');
    const s = writePacks(arg('out', path.join(os.tmpdir(), 'wrenna-i18n-review')), langs);
    for (const r of s) console.log(r.join('\t'));
  }
}
