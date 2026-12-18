#!/bin/sh
# Proves the finish-round tests bite: breaks one function at a time, expects finish.test.js to FAIL, then restores the file. Run from the repo root.
set -u
run() { f=$1; from=$2; to=$3; cp "$f" "$f.bak"; python3 - "$f" "$from" "$to" <<'PY'
import sys
p,a,b=sys.argv[1:]; s=open(p).read(); assert a in s, 'pattern not found: '+a; open(p,'w').write(s.replace(a,b,1))
PY
  if node --test engines/budget/test/finish.test.js >/dev/null 2>&1; then echo "NOT CAUGHT: $f ($from)"; else echo "caught: $f ($from -> $to)"; fi; mv "$f.bak" "$f"; }
run engines/budget/find.js "if (f.from && (t.date || '') < f.from) continue;" "if (f.from && (t.date || '') > f.from) continue;"
run engines/budget/whatif.js "a += b.net; w += b.net + delta;" "a += b.net; w += b.net - delta;"
run engines/budget/advisor.js "if (now >= link.expiresAt) return { ok: false, code: 'expired' };" "if (now > link.expiresAt + 99999999999) return { ok: false, code: 'expired' };"
run engines/budget/assistant.js "if (!grant.scopes.includes(sc.id)) return { ok: false, code: 'scope' };" ""
run engines/budget/reviews.js "const a = sc === 'shared' ? myShareOf(t, me) : n(t.amount);" "const a = n(t.amount);"
run engines/budget/cache.js "if (isWin && key === 'transactions' && !inWin(rec, from)) return;" ""
run engines/budget/settleup.js "if (!h || !(a > 0)) return null;" "if (!(a > 0)) return null;"
node --test engines/budget/test/finish.test.js >/dev/null 2>&1 && echo "restored: all finish tests pass" || echo "RESTORE FAILED"
