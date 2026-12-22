#!/usr/bin/env node
// A12 "Safe", the parts a script can prove for ONE app: no keys in its client code and no personal data in its files (the repo's own
// scanners: tools/check/k2-secrets.js and rc-privacy.js, run repo-wide, rows kept for this app's files), and no "safe" or medical claim
// in the words it shows (allergen wording must be the approved line). Values are never printed.
//   node tools/test/launch/a12-safe.js <app>          exit 1 on any FAIL
const fs = require('fs'), path = require('path'), A = require('./apps');
const app = process.argv[2]; if (!A.APPS.includes(app)) { console.log('usage: a12-safe.js <app>'); process.exit(2); }
process.chdir(A.ROOT);
// keys and personal data: the app's new files AND its live old-Hub files (that is repo safety, not new-app quality);
// the "safe"/medical wording check judges the new app's words only
const files = A.files(app), live = A.files(app, { live: true }), mine = new Set([...files, ...live]);
if (live.length) console.log(`info ${app}: live old-Hub files scanned for keys and personal data only: ${live.join(' ')}`);
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + m); };
// words shown to a person that make a safety or medical promise (U-10/A12). Code comments are skipped; the approved allergen line is allowed.
const CLAIM = /\b(safe (?:to|for) (?:eat|use|you|drink|take)|(?:is|are|it's|100%) safe\b|allergen[- ]free|guaranteed safe|medically (?:proven|approved)|clinically proven|cures? (?:acne|eczema|your)|heals your)/i;
const OK = /CLAIM =|not (?:a diagnosis|medical advice)|No allergen found\. Based on the labels we have\. Check the packs\.|claim-ok/;
(async () => {
  const K2 = require('../../check/k2-secrets'), cfg = JSON.parse(fs.readFileSync('tools/check/config.json', 'utf8'));
  const k = await K2.run({ cfg }), krows = (k.rows || []).filter((r) => mine.has(String(r[0]).split(':')[0]));
  say(!krows.length, `${app}: no keys or tokens in the app's ${mine.size} files (K-2)` + (krows.length ? ' | ' + krows.slice(0, 5).map((r) => r[0] + ' ' + r[1]).join('; ') : ''));
  const P = require('../../check/rc-privacy'), hashes = P.terms(), prow = [];
  for (const f of mine) { const t = fs.readFileSync(f, 'utf8'); for (const h of P.scanText(t, { money: /budget/.test(f), hashes })) if (!P.isWarn(h.kind, P.classify(f))) prow.push(`${f}:${h.line} ${h.kind}`); }
  say(!prow.length, `${app}: no personal data (emails, weights, body fat, money, owner names) in its files (P-9)` + (prow.length ? ' | ' + prow.slice(0, 5).join('; ') : ''));
  const claims = [];
  for (const f of files) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { const code = l.replace(/^\s*(\/\/|\*|\/\*).*$/, '').replace(/\/\/ .*$/, ''); if (CLAIM.test(code) && !OK.test(l)) claims.push(`${f}:${i + 1}`); });
  say(!claims.length, `${app}: no "safe" or medical claim in its words` + (claims.length ? ' | ' + claims.slice(0, 6).join(' ') : ''));
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL harness: ' + e.message); process.exit(1); });
