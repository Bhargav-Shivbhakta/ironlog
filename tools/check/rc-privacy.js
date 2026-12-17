// P-9 / G-4: personal-data scan. Pure functions (tested in rc-scanners.test.js) + run() for the repo.
// Values are never printed: findings carry the kind, the place and a length only.
const crypto = require('crypto'), fs = require('fs');
const L = require('./lib');
const C = require('./rc-config.json').privacy;

const sha = w => crypto.createHash('sha256').update(w.toLowerCase()).digest('hex');
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;
const KG = /(?<![\w.])(\d{2,3}(?:\.\d+)?)\s?kg\b/gi;
const KEYS = /\b(?:startWeight|targetWeight|goalWeight|bodyWeight|bodyFat|weightKg|start_weight|target_weight)["']?\s*[:=]\s*["']?[1-9]/g;
const SEED = /"start"\s*:\s*\d{2,3}(?:\.\d+)?\s*,\s*"target"\s*:\s*\d/g;
const BF = /body[ -]?fat[^\n\d]{0,24}\d{1,2}(?:\.\d)? ?%/gi;
const MONEY = /(?:[$₹£€]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]{2,}(?:\.\d+)?\s?(?:USD|INR|AUD|GBP|EUR|dollars|rupees)\b)/g;

function terms(extra) {
  const hashes = new Set(C.surnameHashes);
  const plain = [...(extra || []), ...(process.env.RULES_CHECK_TERMS || '').split(',')];
  try { plain.push(...fs.readFileSync(require('path').join(__dirname, 'private-terms.local.txt'), 'utf8').split('\n')); } catch (e) { }
  for (const p of plain.map(s => s.trim()).filter(Boolean)) hashes.add(sha(p));
  return hashes;
}

// Returns [{kind, line, len}] for one file's text. opts: {money:boolean, hashes:Set}
function scanText(text, opts) {
  opts = opts || {};
  const t = text.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=\s]+/g, m => ' '.repeat(m.length));
  const out = [], push = (kind, m) => out.push({ kind, line: L.lineOf(t, m.index), len: m[0].length });
  for (const m of t.matchAll(EMAIL)) {
    const e = m[0].toLowerCase(), d = m[1].toLowerCase();
    if (C.allowedEmails.includes(e) || C.allowedEmailDomains.some(x => d === x || d.endsWith('.' + x))) continue;
    if (/^[\w.-]+@\d/.test(e) || /\.(png|jpe?g|svg|webp|gif)$/.test(d)) continue;   // package@1.2.3, image@2x.png
    push('email', m);
  }
  for (const m of t.matchAll(KG)) { if (/privacy-ok|weightRange|loadRange|\bkgs?Range/.test(t.split('\n')[L.lineOf(t, m.index) - 1] || '')) continue; const n = +m[1]; if (n >= C.weightRange[0] && n <= C.weightRange[1]) push('weight (kg)', m); }
  for (const re of [KEYS, SEED]) for (const m of t.matchAll(re)) push('weight/body value', m);
  for (const m of t.matchAll(BF)) push('body fat', m);
  if (opts.money) {
    const pw = new RegExp(C.moneyPersonalWords, 'i'), xw = new RegExp(C.moneyProductWords, 'i'), lines = t.split('\n');
    for (const m of t.matchAll(MONEY)) { const ln = lines[L.lineOf(t, m.index) - 1] || ''; if (pw.test(ln) && !xw.test(ln)) push('money amount', m); }
  }
  if (opts.hashes && opts.hashes.size) {
    const ok = new RegExp(C.surnameAllowedContext);
    for (const m of t.matchAll(/[A-Za-z]{4,}/g)) {
      if (!opts.hashes.has(sha(m[0]))) continue;
      const ctx = t.slice(Math.max(0, m.index - 12), m.index + m[0].length + 14);
      if (!ok.test(ctx)) push('owner surname', m);
    }
  }
  return out;
}

const classify = file => C.seedFiles.includes(file) ? 'seed' : L.matches(file, C.sampleFiles) ? 'sample' : 'live';
// WARN (allowlisted) or FAIL for one finding. Emails and surnames are never allowlisted.
const isWarn = (kind, cls) => !['email', 'owner surname'].includes(kind) && (cls === 'seed' || cls === 'sample');

module.exports = {
  id: 'P-9', title: 'Personal data scan', scanText, classify, isWarn, sha, terms,
  async run() {
    const hashes = terms(), fails = new Map(), warns = new Map();
    let scanned = 0;
    for (const f of L.listFiles(C.scan, C.skip)) {
      let t; try { t = L.read(f); } catch (e) { continue; }
      if (t.includes('\u0000')) continue;
      scanned++;
      const cls = classify(f);
      for (const h of scanText(t, { money: L.matches(f, C.moneyScan), hashes })) {
        const bag = isWarn(h.kind, cls) ? warns : fails, key = f + '|' + h.kind;
        const e = bag.get(key) || { f, kind: h.kind, first: h.line, n: 0, cls }; e.n++; bag.set(key, e);
      }
    }
    const sum = m => [...m.values()].reduce((a, e) => a + e.n, 0);
    const row = e => [e.f + ':' + e.first, e.kind, e.n, e.cls === 'seed' ? 'seed file pending removal' : e.cls === 'sample' ? 'mockup/doc sample: reviewer confirms' : 'FAIL'];
    const rows = [...[...fails.values()].map(row), ...[...warns.values()].slice(0, 12).map(row)];
    const fc = sum(fails), wc = sum(warns);
    return { id: this.id, title: this.title, status: fc ? 'FAIL' : wc ? 'WARN' : 'PASS',
      summary: `${fc} findings, ${wc} allowlisted warnings (${warns.size} files/kinds), in ${scanned} files`,
      head: ['first hit', 'kind', 'hits', 'class'], rows, count: fc };
  },
};
