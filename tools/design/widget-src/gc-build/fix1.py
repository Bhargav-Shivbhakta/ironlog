s=open('cook.js',encoding='utf-8').read()
rep=[("""<b>'+(m.pot&&!m.pot.cooked?'<span class="about">about </span>':'')+x.big+' '+x.unit+'</b>""","""<b>'+x.big+' '+x.unit+'</b>"""),
("""<small>'+WHO[p][0]+' · '+x.what.replace(' per plate','')+'</small>""","""<small>'+WHO[p][0]+' · '+(m.pot&&!m.pot.cooked?'about, ':'')+x.what.replace(' per plate','')+'</small>""")]
for a,b in rep:
  print(a in s); s=s.replace(a,b)
open('cook.js','w',encoding='utf-8').write(s)
