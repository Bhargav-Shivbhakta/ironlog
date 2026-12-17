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
def keep(r,drop):
    if r.startswith('/*') or '{' not in r: return False
    head=r.split('{',1)[0]
    if r.startswith('@media'):
        inner=r[r.index('{')+1:r.rindex('}')]
        inner=''.join(x for x in rules(inner) if keep(x,drop))
        return (head+'{'+inner+'}') if inner.strip() else None
    sels=[s.strip() for s in head.split(',')]
    sels=[s for s in sels if not re.search(drop,s)]
    return (','.join(sels)+'{'+r.split('{',1)[1]) if sels else None
def run(src,a,b,drop,dst):
    L=open(src).read().split('\n'); css='\n'.join(L[a:b])
    res=[]
    for r in rules(css):
        if r.startswith('@media'):
            head=r.split('{',1)[0]; inner=r[r.index('{')+1:r.rindex('}')]
            ins=[]
            for x in rules(inner):
                k=keep(x,drop)
                if k: ins.append(k)
            if ins: res.append(head+'{'+''.join(ins)+'}')
        else:
            k=keep(r,drop)
            if k: res.append(k)
    open(dst,'w').write('/* Lifted from '+src+' (approved); page chrome left out (features/todo/extract_css.py). */\n'+'\n'.join(res)+'\n')
    print(dst,len(res),'rules')
run('design/widgets/todo.html',631,874,r'^(\.pv-|\.ctl|\.frame|\.device|\.bhead|\.launch|\.jobs|\.tbl-wrap|\.sum|\.tlayer|\.shell|\.tpages|\.tpage|\.tp-|\.mscrim|html|body|\.wsheet\.dragging|\.wsheet\.settle|\.edge|\.statusbar|\.content)','features/todo/todo.css')
