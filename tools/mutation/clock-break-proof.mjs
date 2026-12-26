// Proof that the golden tests bite: break five real functions one at a time, run the goldens, expect a failure, restore the file.
// Run: node tools/mutation/clock-break-proof.mjs   (the file is always restored, even on a crash)
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const dir = new URL('../../engines/clock/', import.meta.url).pathname, golden = new URL('../../engines/clock/test/golden.test.js', import.meta.url).pathname;
const BREAKS = [
  ['alarms.js', 'next alarm scans 8 days', (s) => s.replace('for (let k = 0; k < 8; k++)', 'for (let k = 0; k < 2; k++)')],
  ['ring.js', 'watcher looks back 10 minutes', (s) => s.replace('now - CFG.ring.catchUpMin * CFG.ring.minuteMs', 'now - 1 * CFG.ring.minuteMs')],
  ['timers.js', 'timer restore floors the seconds', (s) => s.replace('Math.floor((now - l.startedAt) / 1000)', 'Math.ceil((now - l.startedAt) / 1000)')],
  ['timers.js', 'timer restore: done at 0 or less', (s) => s.replace('if (r <= 0) remaining = 0', 'if (r < -5) remaining = 0')],
  ['timers.js', 'timer display rounds up', (s) => s.replace('Math.max(0, Math.ceil((t.endAt - now) / 1000))', 'Math.max(0, Math.floor((t.endAt - now) / 1000))')],
  ['cities.js', 'a trip counts from its first day', (s) => s.replace('date >= x.from', 'date > x.from')],
  ['sleep.js', 'bedtime nudge is before bed', (s) => s.replace('toMin(bed) - s.windDownMin', 'toMin(bed) + s.windDownMin')],
  ['sleep.js', 'a night is at most 16 hours', (s) => s.replace('h <= 16', 'h <= 24')],
  ['sleep.js', 'the sleep goal stays within 4 to 12 hours', (s) => s.replace('S.minHours, S.maxHours', 'S.minHours, 24')],
  ['alarms.js', 'a skipped day stays quiet', (s) => s.replace(' && !(a.skip || []).includes(date)', '')],
  ['cities.js', 'tomorrow and yesterday the right way round', (s) => s.replace("dayDiff > 0 ? 'tomorrow' : dayDiff < 0 ? 'yesterday'", "dayDiff > 0 ? 'yesterday' : dayDiff < 0 ? 'tomorrow'")],
  ['alarms.js', 'Sunday (day 0) stays an alarm day', (s) => s.replace('filter((d) => d >= 0 && d <= 6)', 'filter((d) => d > 0 && d <= 6)')],
  ['focus.js', 'minutes = round(seconds / 60)', (s) => s.replaceAll('Math.round(worked / 60)', 'Math.floor(worked / 60)')],
];
let bad = 0;
for (const [file, what, fn] of BREAKS) {
  const path = dir + file, orig = fs.readFileSync(path, 'utf8'), broken = fn(orig);
  if (broken === orig) { console.log('NOT APPLIED  ', file, what); bad++; continue; }
  try { fs.writeFileSync(path, broken); const r = spawnSync('node', ['--test', golden], { encoding: 'utf8' }); console.log(r.status === 0 ? 'MISSED       ' : 'caught       ', file, '-', what); if (r.status === 0) bad++; }
  finally { fs.writeFileSync(path, orig); }
}
const after = spawnSync('node', ['--test', golden], { encoding: 'utf8' }); console.log(after.status ? 'RESTORE FAILED' : 'restored: goldens pass again');
process.exit(bad || after.status ? 1 : 0);
