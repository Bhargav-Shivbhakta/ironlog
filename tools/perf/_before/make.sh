#!/usr/bin/env bash
# temporary: builds dist (after) and dist-before (this performance change undone, everything else the same)
set -e
node tools/release/build.js --no-budget >/dev/null
cp tools/perf/_before/build.js tools/perf/_before/css.js tools/release/; cp tools/perf/_before/snap.js tools/perf/_before/door.js doors/
node tools/release/build.js --out dist-before --no-budget >/dev/null
git checkout -q tools/release/build.js tools/release/css.js doors/door.js doors/snap.js
