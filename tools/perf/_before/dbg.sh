set -e
for v in plain timer warm; do cp tools/perf/_before/snap-$v.js doors/snap.js; node tools/release/build.js --out dist-nm --no-minify --no-budget >/dev/null; echo "===== $v"; node tools/perf/longtasks.js --root dist-nm --net --min 40 --doors training,todo --runs 3; done
