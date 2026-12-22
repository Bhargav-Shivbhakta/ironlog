set -e
node tools/release/build.js >/dev/null
cp tools/release/build.js /tmp/build-new.js; cp tools/perf/_before/build.js tools/release/build.js
node tools/release/build.js --out dist-before --no-budget >/dev/null; cp /tmp/build-new.js tools/release/build.js
if [ "$1" = shots ]; then node tools/perf/shotdiff.js dist-before dist; else
echo "== BEFORE"; node tools/perf/profile.js --root dist-before --runs 3 --json $CI_SHOTS/before.json
echo "== AFTER"; node tools/perf/profile.js --root dist --runs 3 --json $CI_SHOTS/after.json; fi
