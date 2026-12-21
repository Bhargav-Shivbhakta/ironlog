#!/usr/bin/env bash
# The Chores check set on GitHub (real fonts): the css-check (chores-widget.css draws S, M and L like chores.css, BAD 0), the widget looks, and every job file.
# Run: bash features/chores/ci.sh [name]   (results: node tools/ci/fetch.js <name> <sha>; see tools/ci/README.md)
N=${1:-chores-set}; U=features/chores/dev.html; J=tools/test/jobs
node tools/ci/submit.js --name "$N" --no-wait --minutes 25 \
  --cmd "node features/chores/css-check.js" \
  --cmd "node tools/test/ui-check.js '$U?widgets=chores:S' --widths 390,820,1440 --larger --jobs $J/chores-s.json" \
  --cmd "node tools/test/ui-check.js '$U?widgets=chores:M' --widths 390,820,1440 --larger --jobs $J/chores-m.json" \
  --cmd "node tools/test/ui-check.js '$U?widgets=chores:L&history=1' --widths 390,820,1440 --larger --jobs $J/chores-l.json" \
  --cmd "node tools/test/ui-check.js '$U?widgets=chores:L&history=1&merge=1' --widths 390,820,1440 --larger --jobs $J/chores-extra.json" \
  --cmd "node tools/test/ui-check.js '$U?widgets=chores:L&history=1&svc=1&merge=1' --widths 390,820,1440 --larger --no-toast --jobs $J/chores-app.json" \
  --preset node
