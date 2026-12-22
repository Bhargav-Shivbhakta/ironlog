set -e
node tools/release/build.js --out dist-nm --no-minify --no-budget >/dev/null
node tools/perf/longtasks.js --root dist-nm --net --min 48 --doors training,budget,todo --runs 2
