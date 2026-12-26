#!/usr/bin/env node
'use strict';
/* Firestore TTL policies (release hardening 2026-12-26). The server writes an `expireAt` time on short-lived records (IP counters, sign-up
   tickets, invites, caches, finished reminders, deletion tombstones, billing events after 400 days ...), and the privacy policy promises
   those times. Firestore deletes them only where a TTL policy exists for that collection group (and within about a day after expireAt):
   without one they are kept for ever. The list is functions/config/ttl.js; `firebase deploy --only firestore:indexes` sets the same
   policies from firestore.indexes.json (functions/scripts/make-indexes.js). This script sets or re-checks them with gcloud.

     node tools/release/ttl-policies.js --project <id>            dry run: prints the gcloud commands
     node tools/release/ttl-policies.js --project <id> --run      runs them (each one returns at once; the policy takes a while to build)
     gcloud firestore fields ttls list --project <id>             shows what is on

   The list is checked against the code by tools/release/ttl-policies.test.js: a new `expireAt` in functions/ without a policy here fails. */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '../..');

const TTL = require('../../functions/config/ttl');
const GROUPS = TTL.ALL;                // set every policy the indexes file holds (ACTIVE + RETIRED); the test checks ACTIVE against the code
// lines whose path is built elsewhere (a helper), by file
const FILE_GROUP = { 'account/account.js': 'signupTickets', 'calendar/share.js': 'calendarShares', 'ops/client-error.js': 'opsRate', 'push/reminders.js': 'reminders' };

// every `expireAt:` the functions code writes -> the collection group of the record (last literal collection name of the path nearby)
function scan(dir = path.join(ROOT, 'functions')) {
  const files = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', 'test', 'scripts'].includes(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } };
  walk(dir);
  const groupsIn = (line) => { const out = [];
    for (const m of line.matchAll(/`([a-zA-Z]+\/[^`]*)`/g)) { const segs = m[1].split('/'); let last = null; for (let i = 0; i < segs.length; i += 2) if (/^[a-zA-Z]+$/.test(segs[i])) last = segs[i]; if (last) out.push(last); }
    for (const m of line.matchAll(/collection(?:Group)?\('([a-zA-Z]+)'\)/g)) out.push(m[1]);
    return out; };
  const found = [];
  for (const f of files) {
    const rel = path.relative(dir, f).split(path.sep).join('/'); const L = fs.readFileSync(f, 'utf8').split('\n');
    L.forEach((l, i) => {
      if (!/\bexpireAt\s*:|[{,]\s*expireAt\s*[,}]/.test(l) || /^\s*\/\//.test(l)) return;      // `expireAt: x` and the shorthand `{ expireAt }`
      let g = []; for (let k = i; k >= Math.max(0, i - 3) && !g.length; k--) g = groupsIn(L[k]);
      found.push({ at: `${rel}:${i + 1}`, group: g.length ? g[g.length - 1] : FILE_GROUP[rel] || null });
    });
  }
  return found;
}
const commands = (project) => GROUPS.map((g) => ['gcloud', ['firestore', 'fields', 'ttls', 'update', 'expireAt', `--collection-group=${g}`, '--enable-ttl', '--async', `--project=${project}`]]);

function main(argv) {
  const i = argv.indexOf('--project'); const project = i < 0 ? null : argv[i + 1];
  if (!project || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) { console.error('give --project <id>'); return 2; }
  const cmds = commands(project);
  for (const [c, a] of cmds) console.log([c, ...a].join(' '));
  if (!argv.includes('--run')) { console.log(`\nDry run: ${cmds.length} TTL policies (field expireAt). Add --run to set them.`); return 0; }
  let bad = 0; for (const [c, a] of cmds) { const r = cp.spawnSync(c, a, { stdio: 'inherit' }); if (r.status !== 0) bad++; }
  console.log(bad ? `${bad} command(s) failed: run again, or set them in the console (Firestore -> TTL)` : 'TTL policies requested. Check: gcloud firestore fields ttls list --project ' + project);
  return bad ? 1 : 0;
}
if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { GROUPS, ACTIVE: TTL.ACTIVE, RETIRED: TTL.RETIRED, scan, commands };
