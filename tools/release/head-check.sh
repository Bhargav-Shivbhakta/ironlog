#!/usr/bin/env bash
# Lead's pre-push check (2026-12-22, after two broken mains): build the STAGED tree in a clean worktree, so a commit can never import a file that is not in it.
# Usage: bash tools/release/head-check.sh   (run after `git add`, before `git commit`)
set -e
root=$(git rev-parse --show-toplevel); tmp=$(mktemp -d); tree=$(git write-tree)
git worktree add -q --detach "$tmp" HEAD >/dev/null
( cd "$tmp" && git read-tree "$tree" && git checkout-index -a -f -q && git clean -fdq \
  && node tools/release/build.js --no-budget >/tmp/head-check.log 2>&1 && echo "head-check: staged tree builds" ) || { echo "head-check: FAILED (see /tmp/head-check.log)"; tail -15 /tmp/head-check.log; git worktree remove --force "$tmp"; exit 1; }
git worktree remove --force "$tmp"
