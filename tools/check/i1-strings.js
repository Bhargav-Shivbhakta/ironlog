// I-1..I-4 (docs/RULES.md "I: Languages"): every word people read is in the message catalogue and comes through core/i18n t().
//   FAIL  a word on screen that is not in i18n/en (run `node tools/i18n/extract.js`)
//   FAIL  a file with more words outside t() than tools/check/i18n-baseline.json allows (a new file allows none): words can't slip back in
//   FAIL  t('key', …) with a template as its English, or one key with two English texts
//   FAIL  a translation with a key English does not have, a message that does not parse, other {placeholders}, other HTML tags, a plural without "other"
//   WARN  translations still marked needsReview (i18n/review/<lang>.json); English keys no code uses any more
//   node tools/check/i1-strings.js [--verbose] [--strict] [--update-baseline]   (--update-baseline only after moving words into t(), never to let new ones in)
const L = require('./lib');
const fs = require('fs'), path = require('path');
const BASE = path.join(__dirname, 'i18n-baseline.json');
const tags = (m) => (String(m).match(/<\/?[a-z][a-z0-9]*/gi) || []).map((x) => x.toLowerCase()).sort().join(' ');

async function check() {
  const X = await import('../i18n/extract.js'), I = await import('../../core/i18n/icu.js'), { CODES } = await import('../../core/i18n/langs.js');
  const built = X.buildCatalogue(L.ROOT), disk = X.readCatalogue('en', L.ROOT), rows = [], warn = [];
  // 1. in the catalogue
  const onDisk = new Set(Object.values(disk).flatMap((c) => Object.values(c)));
  const diskKeys = new Map(Object.values(disk).flatMap((c) => Object.entries(c)));
  let missing = 0;
  for (const [area, cat] of Object.entries(built.cats)) for (const [k, msg] of Object.entries(cat)) if (!onDisk.has(msg) || (built.meta[k].wrapped && diskKeys.get(k) !== msg)) { missing++; if (missing <= 40) rows.push(['not in catalogue', built.meta[k].at[0], msg.slice(0, 90)]); }
  const used = new Set(Object.values(built.cats).flatMap((c) => Object.values(c)));
  const stale = [...onDisk].filter((m) => !used.has(m)).length;
  if (stale) warn.push(`${stale} English messages no code uses any more (extract.js removes them)`);
  // 2. the ratchet
  const base = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')).files || {} : {};
  let grew = 0, outside = 0, wrapped = 0;
  for (const [file, pf] of Object.entries(built.perFile)) {
    outside += pf.unwrapped; wrapped += pf.wrapped;
    const allow = base[file] || 0;
    if (pf.unwrapped > allow) { grew++; rows.push(['outside t()', `${file}`, `${pf.unwrapped} words outside t() (allowed ${allow}); e.g. line ${pf.msgs[0][0]}: ${JSON.stringify(pf.msgs[pf.msgs.length - 1][1]).slice(0, 70)}`]); }
  }
  // 3. the calls
  for (const p of built.problems) rows.push(['t() call', p.split(' ')[0], p.slice(p.indexOf(' ') + 1)]);
  // 4. translations
  const en = new Map(Object.values(disk).flatMap((c) => Object.entries(c)));
  let bad = 0, langs = 0, review = 0, translated = 0;
  for (const code of CODES.filter((c) => c !== 'en')) {
    const cats = X.readCatalogue(code, L.ROOT); if (!Object.keys(cats).length) continue; langs++;
    for (const [area, cat] of Object.entries(cats)) for (const [k, msg] of Object.entries(cat)) {
      translated++;
      const src = en.get(k), at = `i18n/${code}/${area}.json`;
      const fail = (why) => { bad++; if (bad <= 40) rows.push(['translation', at, `${k}: ${why}`]); };
      if (src == null) { fail('no such English key'); continue; }
      if (!k.startsWith(area + '.') && area !== 'common') { fail('key is in the wrong area file'); continue; }
      let a, b; try { a = I.argsOf(src); } catch { continue; }
      try { b = I.argsOf(msg); } catch (e) { fail('does not parse: ' + e.message); continue; }
      if (a.join() !== b.join()) { fail(`placeholders ${b.join(',') || 'none'} (English: ${a.join(',') || 'none'})`); continue; }
      if (tags(src) !== tags(msg)) fail('HTML tags differ from the English');
    }
    const rv = path.join(L.ROOT, 'i18n', 'review', code + '.json');
    if (fs.existsSync(rv)) review += Object.values(JSON.parse(fs.readFileSync(rv, 'utf8'))).filter((x) => x && x.needsReview).length;
  }
  if (review) warn.push(`${review} translations wait for a native reviewer (needsReview)`);
  const joined = Object.values(built.perFile).reduce((n, p) => n + p.joined, 0);
  if (joined) warn.push(`${joined} words outside t() are pieces of a sentence joined in code: rewrite each as one message when its file moves into t()`);
  const clean = missing === 0 && grew === 0 && built.problems.length === 0 && bad === 0;
  // Before languages are on (core/i18n/current.js LANGUAGES_ON, CEO 2026-12-26: launch in English) the check reports and does not block other
  // builders' launch work; --strict or I18N_STRICT=1 judges it as it will be judged after launch.
  const { LANGUAGES_ON } = await import('../../core/i18n/current.js');
  const strict = LANGUAGES_ON || process.argv.includes('--strict') || !!process.env.I18N_STRICT;
  if (!strict && !clean) warn.push('report only until languages are on: with --strict this is a FAIL');
  return { pass: clean || !strict, clean, strict, rows, warn, built, outside, wrapped, missing, grew, bad, langs, translated };
}

module.exports = {
  rule: 'I-1', title: 'Words in the catalogue', browser: false,
  async run() {
    const r = await check();
    if (L.flags.verbose) for (const w of r.warn) console.log('WARN ' + w);
    return L.result(module.exports, {
      pass: r.pass, total: r.missing + r.grew + r.built.problems.length + r.bad,
      summary: `${r.strict ? '' : r.clean ? '' : '[report only until languages are on] '}${r.missing} not in catalogue, ${r.grew} files with new words outside t(), ${r.built.problems.length} bad t() calls, ${r.bad} bad translations · ${r.wrapped} in t(), ${r.outside} still outside (baseline) · ${r.langs} languages, ${r.translated} translations`,
      head: ['what', 'where', 'detail'], rows: r.rows,
    });
  },
  check,
};

if (require.main === module && process.argv.includes('--update-baseline')) {
  check().then((r) => {
    const old = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')).files || {} : {}, files = {};
    for (const [f, pf] of Object.entries(r.built.perFile)) if (pf.unwrapped) files[f] = old[f] != null && !process.argv.includes('--init') ? Math.min(old[f], pf.unwrapped) : pf.unwrapped;
    fs.writeFileSync(BASE, JSON.stringify({ _comment: 'Words still outside core/i18n t(), per file. Only ever goes down: move a file\'s words into t() and run --update-baseline. A new file allows none (tools/check/i1-strings.js).', total: Object.values(files).reduce((a, b) => a + b, 0), files }, null, 1) + '\n');
    console.log('baseline written: ' + Object.keys(files).length + ' files');
  });
} else L.cli(module);
