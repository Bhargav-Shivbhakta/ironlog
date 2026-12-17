#!/bin/sh
# Proves the golden tests bite: breaks one function at a time, expects the tests to FAIL, then restores the file. Run from the repo root.
set -u
run() { f=$1; from=$2; to=$3; cp "$f" "$f.bak"; python3 - "$f" "$from" "$to" <<'PY'
import sys
p,a,b=sys.argv[1:]; s=open(p).read(); assert a in s, 'pattern not found: '+a; open(p,'w').write(s.replace(a,b,1))
PY
  if node --test engines/budget/test/golden-*.test.js >/dev/null 2>&1; then echo "NOT CAUGHT: $f ($from)"; else echo "caught: $f ($from -> $to)"; fi; mv "$f.bak" "$f"; }
run engines/budget/dates.js "Math.min(d, dim(ty, tmo + 1))" "Math.min(d, 28)"
run engines/budget/month.js "return t.who === me ? Math.max(0, amt - owed) : Math.min(amt, owed);" "return t.who === me ? Math.max(0, amt - owed) : Math.min(amt, owed) + 1;"
run engines/budget/bills.js "if (day > due) return 'overdue';" "if (day >= due) return 'overdue';"
run engines/budget/tax.js "const seTax = f.freelance > 0 ? f.freelance * 0.9235 * 0.153 : 0;" "const seTax = f.freelance > 0 ? f.freelance * 0.9235 * 0.15 : 0;"
node --test engines/budget/test/golden-*.test.js >/dev/null 2>&1 && echo "restored: all golden tests pass" || echo "RESTORE FAILED"
