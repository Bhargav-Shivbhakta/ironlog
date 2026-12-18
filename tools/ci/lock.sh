#!/usr/bin/env bash
# One browser at a time on the shared workspace: bash tools/ci/lock.sh <command...>
# Waits for the lock (up to 30 min), runs the command, releases it. Use it for every local Playwright run.
exec 9>/tmp/hub-browser.lock
flock -w 1800 9 || { echo "lock.sh: waited 30 min for the browser lock"; exit 75; }
"$@"
