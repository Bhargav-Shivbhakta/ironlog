#!/usr/bin/env node
'use strict';
/* Restore drill (LAUNCH-READINESS OP-7; runbook docs/runbooks/data-restore.md). Restores one daily backup into a SCRATCH database in the same
   project, never into (default), then counts the documents and compares them with the counts the backup recorded (ops/backups/runs/<day>,
   written by functions/ops/backup.js). It prints how long each step took: that is the restore time to quote in the runbook.

     node tools/release/restore-drill.js --project <id> [--day YYYY-MM-DD] [--scratch restore-drill-YYYYMMDD]            dry run: prints the plan
     node tools/release/restore-drill.js --project <id> --day 2026-12-21 --bucket <BACKUP_BUCKET> --run [--cleanup]      does it (type DRILL)

   Needs on the CEO's Mac (docs/RELEASE.md A0): gcloud logged in, `gcloud auth application-default login`, and `cd functions && npm ci`
   (the Admin SDK). Writes nothing to (default). The scratch database costs storage while it exists: --cleanup deletes it at the end
   (otherwise: gcloud firestore databases delete --database=<scratch> --project <id>).
   An export is not one frozen moment, so a collection may differ by a few documents written during the export: within
   --tolerance (default 0.5 %, at least 5 documents) is a PASS with a note; more, or a collection missing, is a FAIL. */
const path = require('path'), cp = require('child_process'), readline = require('readline');
const ROOT = path.resolve(__dirname, '../..');

// recorded / restored: { top: {name: n}, groups: {name: n} } -> rows and verdict
function compare(recorded, restored, { tolerance = 0.005, floor = 5 } = {}) {
  const rows = []; let pass = true;
  for (const kind of ['top', 'groups']) for (const [name, want] of Object.entries((recorded && recorded[kind]) || {})) {
    const got = ((restored && restored[kind]) || {})[name];
    const allowed = Math.max(floor, Math.ceil(want * tolerance)); const diff = got === undefined ? null : got - want;
    const verdict = got === undefined ? 'MISSING' : diff === 0 ? 'same' : Math.abs(diff) <= allowed ? 'close' : 'DIFFERENT';
    if (verdict === 'MISSING' || verdict === 'DIFFERENT') pass = false;
    rows.push({ kind: kind === 'top' ? 'collection' : 'group', name, want, got: got === undefined ? '-' : got, verdict });
  }
  if (!rows.length) pass = false;                                  // nothing recorded: nothing proved
  return { rows, pass };
}
function plan({ project, day, bucket, scratch }) {
  const uri = `gs://${bucket || '<BACKUP_BUCKET>'}/daily/${day}`;
  return [
    ['gcloud', ['firestore', 'databases', 'create', `--database=${scratch}`, '--location=nam5', `--project=${project}`]],
    ['gcloud', ['firestore', 'import', uri, `--database=${scratch}`, `--project=${project}`]],
  ];
}
const scratchName = (d) => `restore-drill-${d.replace(/-/g, '')}`;
const SCRATCH_OK = /^restore-drill-[a-z0-9-]{1,40}$/;

function table(rows) { const w = Math.max(10, ...rows.map((r) => r.name.length)); return rows.map((r) => `${r.kind.padEnd(10)} ${r.name.padEnd(w)} ${String(r.want).padStart(9)} ${String(r.got).padStart(9)}  ${r.verdict}`).join('\n'); }

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const project = arg('project'); const day = arg('day', new Date(Date.now() - 86400000).toISOString().slice(0, 10));
  const scratch = arg('scratch', scratchName(day)); const bucket = arg('bucket'); const run = argv.includes('--run');
  if (!project || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) throw new Error('--project <id> is required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('--day YYYY-MM-DD');
  if (!SCRATCH_OK.test(scratch)) throw new Error('the scratch database name must start with restore-drill- (never (default))');
  const steps = plan({ project, day, bucket, scratch });
  console.log(`Restore drill: backup ${day} -> scratch database ${scratch} in ${project}`);
  for (const [c, a] of steps) console.log('  ' + [c, ...a].join(' '));
  console.log('  then: count every recorded collection in the scratch database and compare with ops/backups/runs/' + day);
  if (!run) { console.log('\nDry run: nothing was done. Add --bucket <name> --run to do it.'); return 0; }
  if (!bucket) throw new Error('--bucket <BACKUP_BUCKET> is needed with --run');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); const ans = await new Promise((r) => rl.question('Type DRILL to go on: ', r)); rl.close();
  if (ans.trim() !== 'DRILL') { console.log('Stopped.'); return 1; }
  const need = (m) => require(require.resolve(m, { paths: [path.join(ROOT, 'functions')] }));
  const { initializeApp } = need('firebase-admin/app'); const { getFirestore } = need('firebase-admin/firestore');
  const app = initializeApp({ projectId: project }, 'restore-drill');
  const rec = await getFirestore(app).doc(`ops/backups/runs/${day}`).get();
  if (!rec.exists || !rec.data().counts) throw new Error(`no recorded counts for ${day} (ops/backups/runs/${day}); the backup function writes them`);
  const t = { start: Date.now() };
  for (const [c, a] of steps) { const t0 = Date.now(); const r = cp.spawnSync(c, a, { stdio: 'inherit' }); if (r.status !== 0) throw new Error(`${c} ${a[1]} failed (exit ${r.status})`); console.log(`  ${a[1]}: ${Math.round((Date.now() - t0) / 1000)} s`); }
  t.imported = Date.now();
  const { countAll } = require(path.join(ROOT, 'functions/ops/backup.js'));
  const recorded = rec.data().counts; const restored = await countAll(getFirestore(app, scratch));
  const out = compare(recorded, restored, { tolerance: Number(arg('tolerance', 0.005)) });
  console.log('\nkind       name' + ' '.repeat(8) + '      backup  restored\n' + table(out.rows));
  console.log(`\nRestore took ${Math.round((t.imported - t.start) / 60000)} min; counted in ${Math.round((Date.now() - t.imported) / 1000)} s.`);
  console.log(out.pass ? 'DRILL PASS' : 'DRILL FAIL: see the rows marked MISSING or DIFFERENT (runbook: docs/runbooks/data-restore.md)');
  if (argv.includes('--cleanup')) { const r = cp.spawnSync('gcloud', ['firestore', 'databases', 'delete', `--database=${scratch}`, `--project=${project}`, '--quiet'], { stdio: 'inherit' }); console.log(r.status === 0 ? `scratch database ${scratch} deleted` : `delete it by hand: gcloud firestore databases delete --database=${scratch} --project=${project}`); }
  return out.pass ? 0 : 1;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('restore-drill: ' + e.message); process.exit(1); });
module.exports = { compare, plan, scratchName, SCRATCH_OK, table };
