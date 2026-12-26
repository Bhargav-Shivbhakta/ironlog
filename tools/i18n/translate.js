// AI first draft of every language (CEO 2026-12-26: AI translates, paid native speakers check before the language ships).
// For each language and area it sends the English messages that have no translation yet (or whose English changed) to Claude in batches,
// with the glossary (i18n/glossary.json: Wren and Wrenna never translated, the app names per language, fixed terms, the tone), checks every answer
// (same {placeholders}, same plural/select options, same HTML tags, no new quote marks, Wren kept) and writes:
//   i18n/<lang>/<area>.json    { key: message }                 the translation
//   i18n/review/<lang>.json    { key: { needsReview: true, src, by, at, priority, flags } }   every AI string waits for a native reviewer
// The key is read from the environment and never written anywhere: ANTHROPIC_API_KEY=… node tools/i18n/translate.js --lang=de --area=settings
//   --lang=de,fr | all     --area=settings,shell | all     --batch=60     --model=claude-opus-5-6     --dry (counts and cost only, no calls)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ROOT, readCatalogue, wordsOf } from './extract.js';
import { argsOf, optionsOf } from '../../core/i18n/icu.js';
import { LANGS } from '../../core/i18n/langs.js';

export const srcHash = (en) => crypto.createHash('sha1').update(en).digest('hex').slice(0, 10);
const tags = (m) => (String(m).match(/<\/?[a-z][a-z0-9]*/gi) || []).map((x) => x.toLowerCase()).sort().join(' ');
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

// is this translation safe to use in place of the English? [] when it is, else the reasons
export function problems(en, tr, { keep = ['Wren', 'Wrenna'] } = {}) {
  const out = [];
  if (typeof tr !== 'string' || !tr.trim()) return ['empty'];
  let a, b; try { a = argsOf(en); } catch { return []; }
  try { b = argsOf(tr); } catch (e) { return ['does not parse: ' + e.message]; }
  if (a.join() !== b.join()) out.push(`placeholders ${b.join(',') || 'none'}, English has ${a.join(',') || 'none'}`);
  const oa = optionsOf(en), ob = optionsOf(tr);
  for (const k of Object.keys(oa)) if (ob[k] && !ob[k].includes('other')) out.push(`plural/select ${k} has no "other"`);
  if (tags(en) !== tags(tr)) out.push('HTML tags differ');
  if ((tr.match(/"/g) || []).length > (en.match(/"/g) || []).length) out.push('a new " (it would break an attribute)');
  for (const w of keep) if (new RegExp(`\\b${w}\\b`).test(en) && !tr.includes(w)) out.push(`"${w}" must stay as it is`);
  return out;
}

export function glossaryFor(lang, g) {
  const apps = Object.entries(g.apps || {}).map(([, v]) => `${v.en} = ${v[lang] || v.en}`).join('; ');
  const terms = Object.entries(g.terms || {}).map(([k, v]) => `${k} = ${v[lang] || k} (${v.note})`).join('; ');
  return `Never translate: ${(g.keep || []).join(', ')}. ${g.keepNote || ''}\nApp names: ${apps}.\nTerms: ${terms}.\nTone: ${(g.style || {}).all || ''} ${(g.style || {})[lang] || ''}`;
}
export function promptFor(lang, g, batch, meta) {
  const L = LANGS.find((x) => x.code === lang);
  const items = batch.map(([k, en]) => ({ key: k, en, note: [meta[k]?.kind, meta[k]?.html ? 'contains HTML: keep every tag exactly' : '', meta[k]?.flags?.length ? meta[k].flags.join('/') + ' wording: be exact and careful' : ''].filter(Boolean).join('; ') }));
  return {
    system: `You translate the words of Wrenna, a household app (meals, training, chores, money, plans), from English into ${L.english} (${lang}).\n` +
      `Rules: keep ICU MessageFormat exactly: every {placeholder} as it is, never translated; in {n, plural, …} write the plural forms ${L.english} needs (Intl plural categories) and always "other"; '#' is the number. Keep HTML tags and entities exactly. Short, plain, friendly words: the same length or shorter than the English when you can (screens are small). Health and money words: exact, never stronger or softer than the English, no medical claims. Search-word lists ("kind": search): give the words a ${L.english} speaker would type, space-separated.\n${glossaryFor(lang, g)}\n` +
      'Answer with one JSON object only: {"<key>": "<translation>", …}, every key given, nothing else.',
    user: JSON.stringify(items),
  };
}

async function callClaude({ system, user }, { model, key }) {
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 16000, system, messages: [{ role: 'user', content: user }] }) });
  if (!r.ok) throw new Error(`API ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json(), text = (j.content || []).map((c) => c.text || '').join('');
  const m = /\{[\s\S]*\}/.exec(text); if (!m) throw new Error('no JSON in the answer');
  return { out: JSON.parse(m[0]), usage: j.usage || {} };
}

export async function translate({ langs, areas, batchSize = 60, model = 'claude-opus-5-6', dry = false, key = process.env.ANTHROPIC_API_KEY, call = callClaude, log = console.log, root = ROOT } = {}) {
  const en = readCatalogue('en', root), meta = readJson(path.join(root, 'i18n/meta.json'), {}), g = readJson(path.join(root, 'i18n/glossary.json'), {});
  if (!dry && !key && call === callClaude) throw new Error('ANTHROPIC_API_KEY is not set (it is read from the environment only)');
  const report = { calls: 0, sent: 0, written: 0, refused: [], words: 0, inTok: 0, outTok: 0 };
  for (const lang of langs) {
    const revFile = path.join(root, 'i18n/review', lang + '.json'), review = readJson(revFile, {});
    for (const area of areas) {
      if (!en[area]) continue;
      const file = path.join(root, 'i18n', lang, area + '.json'), have = readJson(file, {});
      // a translation stays only while its English is the same (review.src); otherwise it is drafted again
      const todo = Object.entries(en[area]).filter(([k, e]) => have[k] == null || (review[k] && review[k].src !== srcHash(e)));
      report.sent += todo.length; report.words += todo.reduce((n, [, e]) => n + wordsOf(e), 0);
      if (dry || !todo.length) continue;
      for (let i = 0; i < todo.length; i += batchSize) {
        const batch = todo.slice(i, i + batchSize);
        let res; try { res = await call(promptFor(lang, g, batch, meta), { model, key }); } catch (e) { log(`${lang}/${area}: batch ${i / batchSize + 1} failed: ${e.message}`); continue; }
        report.calls++; report.inTok += res.usage.input_tokens || 0; report.outTok += res.usage.output_tokens || 0;
        let again = [];
        for (const [k, e] of batch) { const p = problems(e, res.out[k], g); if (p.length) again.push([k, e, p]); else { have[k] = res.out[k]; review[k] = { needsReview: true, src: srcHash(e), by: 'ai:' + model, at: new Date().toISOString().slice(0, 10), priority: meta[k]?.priority || 'normal', flags: meta[k]?.flags || [] }; report.written++; } }
        if (again.length) {          // one more try for the ones that broke a rule, told what was wrong
          try {
            const p = promptFor(lang, g, again.map(([k, e]) => [k, e]), meta); p.user += '\nLast time these broke a rule: ' + JSON.stringify(Object.fromEntries(again.map(([k, , pr]) => [k, pr])));
            const r2 = await call(p, { model, key }); report.calls++;
            for (const [k, e] of again) { const pr = problems(e, r2.out[k], g); if (pr.length) report.refused.push(`${lang} ${k}: ${pr.join('; ')}`); else { have[k] = r2.out[k]; review[k] = { needsReview: true, src: srcHash(e), by: 'ai:' + model, at: new Date().toISOString().slice(0, 10), priority: meta[k]?.priority || 'normal', flags: meta[k]?.flags || [] }; report.written++; } }
          } catch (e) { for (const [k] of again) report.refused.push(`${lang} ${k}: ${e.message}`); }
        }
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(have).sort()), null, 1) + '\n');
        fs.mkdirSync(path.dirname(revFile), { recursive: true });
        fs.writeFileSync(revFile, JSON.stringify(Object.fromEntries(Object.entries(review).sort()), null, 0).replace(/\},"/g, '},\n"') + '\n');
        log(`${lang}/${area}: ${Math.min(i + batchSize, todo.length)} of ${todo.length}`);
      }
    }
  }
  return report;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
  const all = LANGS.map((l) => l.code).filter((c) => c !== 'en'), en = readCatalogue('en');
  const langs = arg('lang', 'all') === 'all' ? all : arg('lang').split(','), areas = arg('area', 'all') === 'all' ? Object.keys(en) : arg('area').split(',');
  const r = await translate({ langs, areas, batchSize: +arg('batch', 60), model: arg('model', 'claude-opus-5-6'), dry: process.argv.includes('--dry') });
  console.log(`${r.sent} messages (${r.words} English words) to draft over ${langs.length} languages; written ${r.written}; refused ${r.refused.length}; calls ${r.calls}; tokens in ${r.inTok} out ${r.outTok}`);
  for (const x of r.refused.slice(0, 50)) console.log('  refused ' + x);
}
