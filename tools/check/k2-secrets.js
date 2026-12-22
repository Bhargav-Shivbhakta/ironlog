// K-2: no secrets in the repo. Scans every text file (config checks["K-2"]) for private keys, cloud/AI keys,
// tokens and hard-coded passwords. The public Firebase web config (assets/firebase-config.js) is allowed, and the
// same public key found elsewhere is reported as a note, not a failure. base64 data: URIs are skipped.
// Matches are masked in the output, so this script never prints a secret.
// Test fixtures (config testFixtures): a made-up password that a test types into the fake sign-in service. One entry is
// one exact value in one *.test.js file; any other value, file or kind of secret is still reported.
const L = require('./lib');

const PATTERNS = [
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g],
  ['Google/Gemini API key', /AIza[0-9A-Za-z_-]{35}/g],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/g],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/g],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{40,}/g],
  ['AWS key', /\bAKIA[0-9A-Z]{16}\b/g],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ['Stripe key', /\b[sr]k_live_[A-Za-z0-9]{20,}/g],
  ['service account', /"private_key_id"\s*:|"type"\s*:\s*"service_account"/g],
  ['hard-coded password', /\b(?:password|passwd|pwd|secret)\s*[:=]\s*["'`](?=[^"'`\s]*[0-9!@#$%^&*])[^"'`\s]{6,}["'`]/gi],
  ['bearer token', /\bBearer\s+[A-Za-z0-9._-]{30,}/g],
];
const mask = s => s.length <= 8 ? '****' : s.slice(0, 4) + '…' + s.slice(-2) + ` (${s.length} chars)`;
const isFixture = (list, file, kind, match) => kind === 'hard-coded password' && /\.test\.js$/.test(file) &&
  list.some(x => x.file === file && x.value === (match.match(/["'`]([^"'`]*)["'`]$/) || [])[1]);
const looksBinary = t => /\u0000/.test(t.slice(0, 4000));

module.exports = {
  rule: 'K-2', title: 'Secret scan', browser: false, isFixture,
  async run({ cfg }) {
    const c = cfg.checks['K-2'];
    const publicKeys = new Set();
    for (const f of c.publicFirebaseConfig) if (L.exists(f)) for (const m of L.read(f).matchAll(/AIza[0-9A-Za-z_-]{35}/g)) publicKeys.add(m[0]);
    const rows = [], notes = [];
    let scanned = 0, fixtures = 0;
    for (const f of L.listFiles(c.include, c.exclude)) {
      let t;
      try { t = L.read(f); } catch (e) { continue; }
      if (looksBinary(t)) continue;
      scanned++;
      t = t.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=\s]+/g, m => ' '.repeat(m.length));
      for (const [kind, re] of PATTERNS) for (const m of t.matchAll(re)) {
        const ln = L.lineOf(t, m.index);
        if (kind === 'Google/Gemini API key' && publicKeys.has(m[0])) {
          if (!c.publicFirebaseConfig.includes(f)) notes.push(`public Firebase web key also written in ${f}:${ln} (allowed by K-2; better read from the config file)`);
          continue;
        }
        if (kind === 'hard-coded password' && /placeholder|example|\*\*\*/i.test(m[0])) continue;
        if (isFixture(c.testFixtures, f, kind, m[0])) { fixtures++; continue; }
        rows.push([f + ':' + ln, kind, mask(m[0])]);
      }
    }
    return L.result(module.exports, {
      pass: rows.length === 0, total: rows.length,
      summary: `${rows.length} possible secrets in ${scanned} text files`,
      head: ['where', 'kind', 'match (masked)'], rows, notes: fixtures ? [`${fixtures} made-up test passwords allowed (config testFixtures)`, ...notes] : notes,
    });
  },
};
L.cli(module);
