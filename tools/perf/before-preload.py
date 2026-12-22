# CI helper (temporary): the same build without the Today-only preload condition
import re
p='tools/release/build.js'; s=open(p).read()
a="const todayLate = rel(f) === 'app/index.html' && todayOnly.size ?"; assert a in s; s=s.replace(a,"const todayLate = false ?")
b="[...todaySet].filter((e) => !todayOnly.has(e))"; assert b in s; s=s.replace(b,"todaySet")
c="if (src === 'features/today/today.css' && !process.env.NO_SPLIT)"; assert c in s; s=s.replace(c,"if (false)")
open(p,'w').write(s)
