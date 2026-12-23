// The private-term guard of the public CI snapshots (tools/ci/submit.js; launch audit B10). FAILS CLOSED: with no local terms file, or a
// file with no terms in it, nothing is sent. The file is tools/check/private-terms.local.txt, one term a line (# starts a comment), made
// by the owner on each computer that sends snapshots, and never committed (.gitignore). How to make it: tools/ci/README.md.
// The same file feeds the rules check's personal-data scan (tools/check/rc-privacy.js, P-9).
const fs = require('fs');

const HOWTO = 'create tools/check/private-terms.local.txt (one private term a line: the owners\' surnames and any other word that must never be public; ' +
  'see tools/ci/README.md). It is git-ignored: never commit it.';
// -> {ok:true, terms:[lower-case]} or {ok:false, why}
function load(file) {
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { return { ok: false, why: 'not sent: no private-terms file, so the snapshot cannot be checked. To send, ' + HOWTO }; }
  const terms = text.split('\n').map((t) => t.trim().toLowerCase()).filter((t) => t && !t.startsWith('#'));
  return terms.length ? { ok: true, terms } : { ok: false, why: 'not sent: the private-terms file lists no term. ' + HOWTO };
}
// true when the text holds a term outside the allowed context (e.g. the repository's own address, which holds the owner's account name)
function hit(text, terms, allowed) {
  const t = allowed ? String(text).replace(new RegExp(allowed.source, allowed.flags.includes('g') ? allowed.flags : allowed.flags + 'g'), ' ') : String(text);
  const lo = t.toLowerCase(); return terms.some((w) => lo.includes(w));
}
module.exports = { load, hit, HOWTO };
