// Finds every word people read in the app (the 14 apps, the shell, Settings, the paywall, sign-in, notifications, toasts, errors, emails,
// help pages and the legal page titles) and writes the English catalogue, one file per area: i18n/en/<area>.json ({ key: ICU message }).
// i18n/meta.json says where each message comes from (file:line), what it is (text, label, search words, error) and whether it is
// a health or money string (high priority for the native reviewers). Keys are stable: a message keeps the key it already has.
//   node tools/i18n/extract.js            write i18n/en/*.json and i18n/meta.json, print the counts
//   node tools/i18n/extract.js --stats    print the counts only
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lex, contextOf, isText, exprRole, htmlRuns, areaOf, wanted, AREAS } from './classify.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCAN_DIRS = ['core', 'data', 'engines', 'features', 'doors', 'app', 'functions'];

export function listFiles(root = ROOT) {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walk(p); } else if (wanted(p)) out.push(p); } };
  for (const d of SCAN_DIRS) if (fs.existsSync(path.join(root, d))) walk(d);
  return out.sort();
}

const squash = (s) => s.replace(/[ \t\r\n]+/g, ' ').trim();
const MARK = /\u0001(\d+)\u0002/g;
// "<b>Saved</b>" -> "Saved": a tag around the whole message is the screen's, not the sentence's
const unwrap = (s) => { let m; s = s.replace(/^(<([a-z]+)\b[^>]*><\/\2>\s*)+|(\s*<([a-z]+)\b[^>]*><\/\4>)+$/gi, '').trim(); while ((m = /^<([a-z]+)\b[^>]*>([\s\S]*)<\/\1>$/i.exec(s)) && !new RegExp('</?' + m[1] + '\\b', 'i').test(m[2])) s = m[2].trim(); return s; };

// a run of text with expression markers -> messages ({ msg, vars, plural, joined })
function messagesOf(run, roles, exprs) {
  const segs = [[]];
  let last = 0, m; MARK.lastIndex = 0;
  while ((m = MARK.exec(run))) { segs[segs.length - 1].push(run.slice(last, m.index)); const r = roles[+m[1]]; if (r.split) segs.push([]); else segs[segs.length - 1].push(r); last = m.index + m[0].length; }
  segs[segs.length - 1].push(run.slice(last));
  const out = [];
  const textSegs = segs.filter((parts) => isText(parts.map((x) => (typeof x === 'string' ? x : x.name ? `{${x.name}}` : '')).join('')));
  for (const parts of segs) {
    const used = new Map(); let plural = null;
    const body = parts.map((x) => {
      if (typeof x === 'string') return x;
      if (x.plural) { plural = x; return '\u0003'; }
      let nm = x.name; while (used.has(nm) && used.get(nm) !== x) nm += '2'; used.set(nm, x); return `{${nm}}`;
    }).join('');
    let msg = unwrap(squash(body));
    if (!isText(msg.replace('\u0003', ''))) continue;
    if (plural) { const one = msg.replace('\u0003', plural.one), other = msg.replace('\u0003', plural.other); msg = `{${plural.plural}, plural, one {${one}} other {${other}}}`; }
    out.push({ msg, joined: textSegs.length > 1, vars: [...used.keys()] });
  }
  return out;
}

const HEALTH = /\b(kcal|kJ|calor|protein|carb|fat\b|fibre|fiber|sugar|salt|sodium|weight|body|BMI|allerg|gluten|lactose|vegan|diet|meal|food|drink|water|hydrat|caffeine|alcohol|sleep|heart|pulse|blood|medic|pill|dose|doctor|health|injur|pain|pregnan|period|cycle|skin|acne|rash|SPF|sunscreen|retinol|workout|exercise|lift|rep|set\b|cardio|steps?\b|fast(ing)?\b|symptom|nutri|vitamin|eating|hungry|kg|lb)\w*/i;
const MONEY = /\b(pay|paid|price|refund|charge|card|bank|money|subscription|subscribe|trial|billing|bill|budget|spend|spent|debt|loan|cost|fee|plan\b|tax|income|salary|savings?|invest|transfer|balance|account number|currency|dollar|euro|pound|rupee|purchase|buy|bought|credit|wallet|stake|wager|owe|settle)\w*|[$€£₹¥]/i;
const HEALTH_AREAS = new Set(['training', 'diet', 'water', 'skin']), MONEY_AREAS = new Set(['budget', 'paywall']);
export const priorityOf = (area, msg) => (HEALTH_AREAS.has(area) || MONEY_AREAS.has(area) || HEALTH.test(msg) || MONEY.test(msg) ? 'high' : 'normal');
export const flagOf = (area, msg) => [HEALTH_AREAS.has(area) || HEALTH.test(msg) ? 'health' : null, MONEY_AREAS.has(area) || MONEY.test(msg) ? 'money' : null].filter(Boolean);

// a long lowercase list of words is a keyword list (search words, aisle matching): it is translated as a list, not a sentence
const kindOf = (kind, msg) => (kind === 'text' && /^[a-z]/.test(msg) && msg.split(' ').length >= 6 && !/[.,!?:;]/.test(msg) && !/\b(the|a|to|of|your|you|is|it|and|for|on|in|with)\b/.test(msg) ? 'search' : kind);
export const INTL_NAMES = /^(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/;
// t( 'key' , … : core/i18n's t has a key that looks like area.word and a second argument
const isCoreT = (toks, k) => (toks[k - 1] || {}).value === '(' && /^(t|tt)$/.test((toks[k - 2] || {}).value) && (toks[k - 3] || {}).value !== '.' && (toks[k + 1] || {}).value === ',' && /^[a-z][\w-]*\.[\w.-]+$/.test(toks[k].value);
// every message in one JS source -> [{ msg, kind, line, wrapped, joined, html }]
export function scanJs(src, { baseLine = 0 } = {}) {
  const toks = lex(src), lines = src.split('\n'), found = [];
  const lineOf = (t) => lines[t.line - 1] || '';
  // templates that hold text: a string inside one of their ${…} is a piece of a sentence
  const textTpl = new Set();
  const done = new Set();
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k];
    if (t.type !== 'str' && t.type !== 'tpl') continue;
    if (done.has(k)) continue;
    // t('area.key', 'English', vars): the app's own translator (core/i18n/i18n.js). The English must be one plain string.
    if (t.type === 'str' && isCoreT(toks, k)) {
      const m = toks[k + 2];
      if (m && (m.type === 'str' || m.type === 'tpl')) { done.add(k + 2); found.push({ msg: m.type === 'str' ? m.value : m.quasis.join('${}'), kind: 'text', line: t.line + baseLine, wrapped: true, key: t.value, bad: m.type === 'tpl' ? 'template' : null }); }
      continue;
    }
    const ctx = contextOf(toks, k, lineOf(t));
    if (ctx.skip) continue;
    const kind = ctx.kind || 'text', line = t.line + baseLine;
    if (t.type === 'str') {
      const v = t.value;
      if (/<[a-z][^>]*>/i.test(v)) { for (const r of htmlRuns(v)) for (const m of messagesOf(r.text, [], [])) found.push({ msg: m.msg, kind: r.attr ? 'label' : kind, line, wrapped: false, joined: m.joined || t.inTpl != null, html: /<[a-z]/i.test(m.msg) }); continue; }
      const msg = squash(v);
      if (ctx.wrapped ? !isText(msg) && !/\s/.test(msg) : !isText(msg)) continue;
      const plus = (toks[k - 1] || {}).value === '+' || (toks[k + 1] || {}).value === '+';
      found.push({ msg, kind: kindOf(kind, msg), line, wrapped: !!ctx.wrapped, joined: plus || (t.inTpl != null && textTpl.has(t.inTpl)), key: ctx.key });
      continue;
    }
    const roles = t.exprs.map((e) => exprRole(e.src));
    const flat = t.quasis.map((q, i) => q + (i < t.exprs.length ? `\u0001${i}\u0002` : '')).join('');
    const html = /<[a-z!/][^>]*>/i.test(flat);
    const runs = html ? htmlRuns(flat) : [{ text: flat, attr: null }];
    let any = false;
    for (const r of runs) for (const m of messagesOf(r.text, roles, t.exprs)) { any = true; found.push({ msg: m.msg, kind: r.attr ? 'label' : kind, line, wrapped: !!ctx.wrapped, joined: m.joined, html: /<[a-z]/i.test(m.msg) }); }
    if (any) textTpl.add(k);
  }
  // strings inside a text template's ${…} come before the template closes; mark them now
  return found;
}

// an HTML page: text and labels, inline scripts as JS. Legal pages: only the title and the heading (the bodies are lawyers' text).
export function scanHtml(src, file) {
  if (/^app\/legal\//.test(file)) {
    const out = [];
    for (const re of [/<title>([\s\S]*?)<\/title>/i, /<h1[^>]*>([\s\S]*?)<\/h1>/i]) { const m = re.exec(src); if (m && isText(squash(m[1].replace(/<[^>]+>/g, '')))) out.push({ msg: squash(m[1].replace(/<[^>]+>/g, '')), kind: 'title', line: src.slice(0, m.index).split('\n').length }); }
    return out;
  }
  const out = [];
  src.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (all, attrs, body, at) => { if (!/src=/.test(attrs) && !/application\/(ld\+)?json/.test(attrs)) out.push(...scanJs(body, { baseLine: src.slice(0, at).split('\n').length - 1 })); return all; });
  const page = src.replace(/<script\b[\s\S]*?<\/script>/gi, (m) => m.replace(/[^\n]/g, ' ')).replace(/<style\b[\s\S]*?<\/style>/gi, (m) => m.replace(/[^\n]/g, ' '));
  // walk the page in order so each message knows its line
  const re = /<\/?[A-Za-z][^>]*>|[^<]+/g; let m, run = '', runAt = 0;
  const flush = () => { const s = squash(run); if (s && isText(s)) out.push({ msg: s, kind: 'text', line: page.slice(0, runAt).split('\n').length }); run = ''; };
  while ((m = re.exec(page))) {
    const tok = m[0];
    if (tok[0] === '<') {
      for (const r of htmlRuns(tok)) if (r.attr && isText(squash(r.text))) out.push({ msg: squash(r.text), kind: 'label', line: page.slice(0, m.index).split('\n').length });
      const name = (/^<\/?([A-Za-z][\w-]*)/.exec(tok) || [])[1]?.toLowerCase();
      if (['b', 'strong', 'i', 'em', 'small', 'span', 'a', 'code', 'br', 'abbr'].includes(name)) { run += tok; continue; }
      flush(); continue;
    }
    if (!run) runAt = m.index;
    run += tok;
  }
  flush();
  return out;
}

export function scanFile(file, root = ROOT) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const all = /\.html$/.test(file) ? scanHtml(src, file) : scanJs(src);
  // a message that starts in lower case and is an error, or comes from the server, is for developers and logs (people never see it)
  return all.filter((f) => !(/^[a-z]/.test(f.msg) && (f.kind === 'error' || /^(functions|data)\//.test(file))));
}

// ---------- keys ----------
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 5);
export function slugOf(msg) {
  const base = msg.replace(/\{(\w+), plural,.*?other \{(.*)\}\}$/s, '$2').replace(/<[^>]*>/g, ' ').replace(/\{(\w+)\}/g, ' $1 ').toLowerCase()
    .normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return base.length > 40 ? base.slice(0, 40).replace(/_[^_]*$/, '') || base.slice(0, 40) : base || 'x';
}
export function readCatalogue(lang, root = ROOT) {
  const dir = path.join(root, 'i18n', lang), out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) out[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  return out;
}

export function buildCatalogue(root = ROOT) {
  const old = readCatalogue('en', root), files = listFiles(root);
  const byArea = new Map(), meta = {}, explicit = new Map(), problems = [], perFile = {};
  for (const file of files) {
    const area = areaOf(file);
    const pf = { unwrapped: 0, wrapped: 0, joined: 0, msgs: [] }; perFile[file] = pf;
    for (const f of scanFile(file, root)) {
      if (f.wrapped && f.key) pf.wrapped++; else { pf.unwrapped++; pf.msgs.push([f.line, f.msg]); if (f.joined || /^[a-z]/.test(f.msg)) pf.joined++; }
      if (!byArea.has(area)) byArea.set(area, new Map());
      const msgs = byArea.get(area);
      if (f.key && f.wrapped) {               // a key given in the code: it is the key, whatever the area
        if (explicit.has(f.key) && explicit.get(f.key).msg !== f.msg) problems.push(`${file}:${f.line} key ${f.key} has two English texts`);
        if (f.bad) problems.push(`${file}:${f.line} t('${f.key}', …): the English text must be one plain string, not a template`);
        const e = explicit.get(f.key) || { msg: f.msg, at: [], area: f.key.split('.')[0] }; e.at.push(`${file}:${f.line}`); explicit.set(f.key, e);
        continue;
      }
      if (!msgs.has(f.msg)) msgs.set(f.msg, { kinds: new Set(), at: [], wrapped: true, joined: false, html: false });
      const e = msgs.get(f.msg); e.kinds.add(f.kind); e.at.push(`${file}:${f.line}`); e.wrapped = e.wrapped && !!f.wrapped; e.joined = e.joined || !!f.joined || (/^[a-z]/.test(f.msg) && f.kind !== 'search'); e.html = e.html || !!f.html;
    }
  }
  const cats = {};
  for (const [k, e] of explicit) if (!byArea.has(e.area)) byArea.set(e.area, new Map());
  for (const area of [...byArea.keys()].sort()) {
    const msgs = byArea.get(area), prev = old[area] || {}, byMsg = new Map(Object.entries(prev).map(([k, v]) => [v, k]));
    const taken = new Set(), cat = {};
    for (const [k, e] of explicit) if (e.area === area) { cat[k] = e.msg; taken.add(k); msgs.delete(e.msg); }
    // keep every key that still has its message
    for (const [msg] of msgs) { const k = byMsg.get(msg); if (k) { cat[k] = msg; taken.add(k); } }
    for (const [msg] of [...msgs].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (byMsg.has(msg)) continue;
      let k = `${area}.${slugOf(msg)}`;
      if (taken.has(k) || prev[k] != null) k = `${k}_${hash(msg)}`;
      cat[k] = msg; taken.add(k);
    }
    cats[area] = Object.fromEntries(Object.entries(cat).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    for (const [k, msg] of Object.entries(cats[area])) {
      const x = explicit.get(k), e = x ? { kinds: new Set(['text']), at: x.at, wrapped: true } : msgs.get(msg);
      meta[k] = { area, kind: [...e.kinds].sort().join(','), priority: priorityOf(area, msg), flags: flagOf(area, msg), at: e.at.slice(0, 3), uses: e.at.length,
        ...(INTL_NAMES.test(msg) ? { intl: true } : {}), ...(e.wrapped ? { wrapped: true } : {}), ...(e.joined ? { joined: true } : {}), ...(e.html ? { html: true } : {}) };
    }
  }
  return { cats, meta, files, problems, perFile };
}

export const wordsOf = (msg) => (msg.replace(/\{(\w+), plural, one \{(.*?)\} other \{(.*)\}\}$/s, '$3').replace(/<[^>]*>/g, ' ').replace(/\{\w+\}/g, ' ').match(/[A-Za-z’'-]+/g) || []).length;
export function stats({ cats, meta }) {
  const rows = [], all = { strings: 0, words: 0, uses: 0, wrapped: 0, joined: 0, high: 0, uniqueEn: new Set() };
  for (const [area, cat] of Object.entries(cats)) {
    const r = { area, strings: 0, words: 0, uses: 0, wrapped: 0, joined: 0, high: 0 };
    for (const [k, msg] of Object.entries(cat)) { const m = meta[k]; r.strings++; r.words += wordsOf(msg); r.uses += m.uses; r.wrapped += m.wrapped ? 1 : 0; r.joined += m.joined ? 1 : 0; r.high += m.priority === 'high' ? 1 : 0; all.uniqueEn.add(msg); }
    rows.push(r); for (const x of ['strings', 'words', 'uses', 'wrapped', 'joined', 'high']) all[x] += r[x];
  }
  all.uniqueWords = [...all.uniqueEn].reduce((n, m) => n + wordsOf(m), 0); all.unique = all.uniqueEn.size; delete all.uniqueEn;
  return { rows, all };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const built = buildCatalogue(), s = stats(built);
  console.log('area          strings  words  uses  in t()  joined  high');
  for (const r of s.rows) console.log(`${r.area.padEnd(13)} ${String(r.strings).padStart(7)} ${String(r.words).padStart(6)} ${String(r.uses).padStart(5)} ${String(r.wrapped).padStart(7)} ${String(r.joined).padStart(7)} ${String(r.high).padStart(5)}`);
  console.log(`TOTAL         ${String(s.all.strings).padStart(7)} ${String(s.all.words).padStart(6)} ${String(s.all.uses).padStart(5)} ${String(s.all.wrapped).padStart(7)} ${String(s.all.joined).padStart(7)} ${String(s.all.high).padStart(5)}`);
  console.log(`unique English messages ${s.all.unique}, ${s.all.uniqueWords} words; files scanned ${built.files.length}`);
  if (!process.argv.includes('--stats')) {
    const dir = path.join(ROOT, 'i18n', 'en'); fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.json') && !built.cats[f.slice(0, -5)]) fs.rmSync(path.join(dir, f));
    for (const [area, cat] of Object.entries(built.cats)) fs.writeFileSync(path.join(dir, area + '.json'), JSON.stringify(cat, null, 1) + '\n');
    fs.writeFileSync(path.join(ROOT, 'i18n', 'meta.json'), JSON.stringify(built.meta, null, 0).replace(/\},"/g, '},\n"') + '\n');
    console.log('wrote i18n/en/*.json and i18n/meta.json');
  }
}
void AREAS;
