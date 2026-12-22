#!/usr/bin/env python3
# One-time extraction of the approved mockups' local CSS (run from the repo root: python3 features/todo/extract_css.py).
# Keeps the rules the kit does not hold; drops the mockup pages' own chrome (device frames, launch buttons, tables, captions).
import re,sys

def rules(css):
    out=[];i=0;n=len(css)
    while i<n:
        while i<n and css[i] in ' \n\t': i+=1
        if i>=n: break
        if css.startswith('/*',i):
            j=css.index('*/',i)+2; out.append(css[i:j]); i=j; continue
        d=0;j=i
        while j<n:
            if css[j]=='{': d+=1
            elif css[j]=='}':
                d-=1
                if d==0: j+=1;break
            j+=1
        out.append(css[i:j]); i=j
    return out

import re
def keep2(r,pat):
    if r.startswith('/*') or '{' not in r: return None
    h=r.split('{',1)[0]
    if r.startswith('@media') or r.startswith('@container'):
        inner=r[r.index('{')+1:r.rindex('}')]
        ins=''.join(x for x in (keep2(y,pat) for y in rules(inner)) if x)
        return (h+'{'+ins+'}') if ins.strip() else None
    if r.startswith('@keyframes'): return r if re.search(pat,h) else None
    sels=[s.strip() for s in h.split(',')]
    sels=[s for s in sels if re.search(pat,s) and not re.search(r'\.(device|fr-box|fsheet|frames|ctl|pv)\b',s)]
    return (','.join(sels)+'{'+r.split('{',1)[1]) if sels else None
def run(src,a,b,pat,dst):
    L=open(src).read().split('\n'); css='\n'.join(L[a:b]); res=[x for x in (keep2(r,pat) for r in rules(css)) if x]
    open(dst,'w').write('/* Lifted from '+src+' (approved); only the Notes rules: the kit holds the rest, page chrome left out (features/notes/extract_css.py). */\n'+'\n'.join(res)+'\n'); print(dst,len(res),'rules')
run('design/widgets/notes.html',11,625,r'\.nt-|\.nt\b|\.nw|\.xr|\.sh-sub|nw-|fillbox|\.wl\.sub|aria-pressed="mixed"','features/notes/notes.css')

open('features/notes/notes.css','a').write("""/* ours: the menu, the tag form, long words never push a row wider */
.nmenu-scrim{position:fixed;inset:0;z-index:var(--z-menu,90);background:transparent}
.nmenu{position:fixed;z-index:calc(var(--z-menu,90) + 1)}
.nt-tagf{display:inline-block}
.nt-key{margin:var(--space-3) 0}
.nt-title,.nw-title b,.tt,.row-title,.row-sub,.chip{overflow-wrap:anywhere}
.nw-title{min-width:0}
.nw-chips{overflow-x:auto}
.nw-chips .chip{max-width:min(70%,16em);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:none}
.nw-others .nw-sec .btn{margin-inline-end:0}
.row-title,.row-sub{min-width:0}
.sheet[data-app="notes"] .row{min-width:0}
.sheet[data-app="notes"] .sheet-body{display:grid;gap:14px;align-content:start;padding:2px 20px 24px}
""")
# The row separator must not use a sibling selector: ".nt-it+.nt-it" made the browser restyle every following row when one row moved (a tick in a 500-item list).
_p='features/notes/notes.css'; _s=open(_p).read()
open(_p,'w').write(_s.replace('.nt-it+.nt-it.sub::before{left:108px}','.nt-it.sub::before{left:108px}').replace('.nt-it+.nt-it::before{content:"";position:absolute;top:0;left:80px;right:0;border-top:1px solid var(--color-line);z-index:2}','.nt-it::before{content:"";position:absolute;top:0;left:80px;right:0;border-top:1px solid var(--color-line);z-index:2}.nt-it:first-child::before{display:none}'))
