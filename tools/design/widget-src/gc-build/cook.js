/* ===== Cook together: data, widget sizes, sheets ===== */
var WHO={A:['Alex','A',''],S:['Sam','S',' avatar--2']};
function SEED(){return {slot:'Dinner',shared:true,ticks:{Lunch:{},Dinner:{}},steps:{Lunch:{},Dinner:{}},
  served:{Lunch:{A:true,S:true,t:'12:45'},Dinner:null},
  meals:{
   Lunch:{time:'12:30',dish:'Chicken rice bowl',pot:null,
     method:['Rinse the rice and cook it for 12 minutes','Season the chicken and pan-fry 6 minutes a side','Steam the broccoli for 4 minutes','Slice the chicken and plate each bowl by weight'],
     people:{A:{items:[['Chicken breast',180,'g'],['Jasmine rice',80,'g dry'],['Broccoli',120,'g'],['Soy sauce',10,'ml']],kcal:640,prot:52,rule:['Protein 45 g+','prot',45,1]},
             S:{items:[['Chicken breast',120,'g'],['Jasmine rice',60,'g dry'],['Broccoli',100,'g'],['Soy sauce',10,'ml']],kcal:480,prot:36,rule:['Under 500 kcal','kcal',500,0]}}},
   Dinner:{time:'19:30',dish:'Dal and rice',pot:{n:'Dal',est:1350,cooked:null,potW:820,share:{A:.28,S:.22},
       raw:[['Red lentils',300,'g'],['Onion',150,'g'],['Tomatoes',200,'g'],['Garlic',4,'cloves'],['Ghee',30,'g'],['Turmeric',1,'tsp'],['Cumin seeds',1,'tsp'],['Water',1.2,'L']]},
     method:['Rinse the lentils until the water runs clear','Simmer with water, turmeric and salt for 25 minutes','Fry the onion, garlic and cumin in ghee, add the tomatoes','Stir into the lentils and rest 5 minutes','Weigh the pot, then plate each serving by weight'],
     people:{A:{items:[['Basmati rice',75,'g dry'],['Spinach',60,'g']],kcal:610,prot:32,rule:['Protein 30 g+','prot',30,1]},
             S:{items:[['Basmati rice',55,'g dry'],['Spinach',60,'g']],kcal:470,prot:24,rule:['Under 500 kcal','kcal',500,0]}}}}}}
function M(){return S.meals[S.slot]}
function r5(v){return Math.round(v/5)*5}
function potW(m){return m.pot?(m.pot.cooked||m.pot.est):0}
function days(m){return Math.round(1/(m.pot.share.A+m.pot.share.S))}
function amt(a,u){return (a%1?a.toFixed(1):a)+' '+u}
/* the plate as people use it: grams of cooked food from the pot, or the main ingredient */
function plate(m,p){var P=m.people[p];if(m.pot)return {big:r5(potW(m)*m.pot.share[p]),unit:'g',what:m.pot.n.toLowerCase()+' per plate',rest:P.items.map(function(i){return amt(i[1],i[2].replace(' dry',''))+' '+i[0].toLowerCase().replace('basmati ','')}).join(' · ')};
  var f=P.items[0];return {big:f[1],unit:f[2],what:f[0].split(' ')[0].toLowerCase(),rest:P.items.slice(1,3).map(function(i){return amt(i[1],i[2].replace(' dry',''))+' '+i[0].toLowerCase().replace('jasmine ','')}).join(' · ')}}
function ruleOk(P){var r=P.rule;return r[3]?P[r[1]]>=r[2]:P[r[1]]<r[2]}
function sv(){return S.served[S.slot]||{}}
function bothLogged(){var s=sv();return s.A&&s.S===true}
function totals(m){var out=[];if(m.pot)m.pot.raw.forEach(function(r){out.push({n:r[0],tot:amt(r[1],r[2]),sub:'For the pot · '+days(m)+' days'})});
  var names=[];['A','S'].forEach(function(p){m.people[p].items.forEach(function(i){if(names.indexOf(i[0])<0)names.push(i[0])})});
  names.forEach(function(n){var a=m.people.A.items.filter(function(i){return i[0]===n})[0],s=m.people.S.items.filter(function(i){return i[0]===n})[0],u=(a||s)[2];out.push({n:n,tot:amt((a?a[1]:0)+(s?s[1]:0),u),sub:'Alex '+(a?amt(a[1],u.replace(' dry','')):'none')+' · Sam '+(s?amt(s[1],u.replace(' dry','')):'none')})});return out}
function now(){return '17:52'}

/* ---------- parts ---------- */
function slotSeg(){return seg('Meal',[['Lunch','Lunch · '+S.meals.Lunch.time],['Dinner','Dinner · '+S.meals.Dinner.time]],S.slot,'c.slot',true)}
function logState(p){var s=sv();if(s[p]===true)return '<span class="logged">'+ic('check')+'Logged</span>';if(p==='S'&&s.S==='asked')return '<span class="logged asked">'+ic('send')+'Asked</span>';return ''}
function plateCard(m,p,opt){opt=opt||{};var P=m.people[p],pl=plate(m,p),ok=ruleOk(P);
  var lines=(opt.full?'<p class="pwhat">'+pl.what+'</p>':'')+(pl.rest&&!opt.items?'<p class="prest'+(opt.full?'':' xb')+'">+ '+pl.rest+'</p>':'')+'<p class="pk">'+P.kcal+' kcal · '+P.prot+' g protein</p><p class="prule'+(ok?' ok':'')+'">'+ic(ok?'circle-check':'info')+'<span>'+P.rule[0]+'</span></p>';
  var list=opt.items?'<ul class="pitems">'+(m.pot?'<li><span>'+m.pot.n+'</span><b>'+(m.pot.cooked?'':'about ')+pl.big+' g</b></li>':'')+P.items.map(function(i){return '<li><span>'+i[0]+'</span><b>'+amt(i[1],i[2])+'</b></li>'}).join('')+'</ul>':'';
  var act='';if(opt.log){var s=sv();act='<div class="pact">'+(s[p]===true?'<button class="btn btn--s btn--plain" data-act="c.unlog|'+p+'">Undo log</button>':p==='S'&&!S.shared?(s.S==='asked'?'<span class="note">Sam has the request</span>':btn('c.log|S','Ask Sam to log','btn--neutral','send')):btn('c.log|'+p,p==='A'?'Log mine':'Log Sam’s','btn--neutral','check'))+'</div>'}
  return '<div class="plate"><div class="ph"><span class="avatar'+WHO[p][2]+'" aria-hidden="true">'+WHO[p][1]+'</span><b>'+WHO[p][0]+'</b>'+logState(p)+'</div><p class="wbig">'+(m.pot&&!m.pot.cooked?'<span class="about">about </span>':'')+pl.big+'<small>'+pl.unit+(opt.full?'':' '+pl.what.replace(' per plate',''))+'</small></p>'+lines+list+act+'</div>'}
function plates(m,opt){return '<div class="plates">'+plateCard(m,'A',opt)+plateCard(m,'S',opt)+'</div>'}
function potLine(m){if(!m.pot)return '';var c=m.pot.cooked;return '<button class="wl potl" data-act="c.weight" aria-label="Big pot of '+m.pot.n.toLowerCase()+': '+(c?fmtN(c)+' g cooked. Change the weight':'add the cooked weight')+'"><span class="row-lead" aria-hidden="true">'+ic('scale')+'</span><span class="t">'+(c?fmtN(c)+' g pot · '+days(m)+' days':'About '+fmtN(m.pot.est)+' g · '+days(m)+' days')+'<small>'+(c?'Cooked weight saved · change it':'Weigh the pot after cooking')+'</small></span>'+(c?ic('chevron-right','icon--s chev'):'<span class="pill pill--ok">Add weight</span>')+'</button>'}
function serveBtn(full){var s=sv();if(bothLogged())return '<span class="okline">'+ic('circle-check')+'Logged for both · '+s.t+'</span>'+btn('c.unserve','Undo','btn--plain');
  if(s.A&&s.S==='asked')return '<span class="okline">'+ic('circle-check')+'Logged · Sam asked</span>'+btn('c.unserve','Undo','btn--plain');
  return btn('c.serve',full?'Serve to both':'Serve to both','btn--primary','check')}
function method(m,n,ticks){return '<ol class="steps">'+m.method.map(function(t,i){var on=!!S.steps[S.slot][i];var h='<li class="wl'+(on?' done':'')+'">'+(ticks?tk('c.step|'+i,on,(on?'Untick step ':'Step done: ')+(i+1)):'<span class="sn">'+(i+1)+'</span>')+'<span class="t">'+t+'</span></li>';return i>=n?h.replace('class="wl','class="wl xr'):h}).join('')+'</ol>'}

/* ---------- the widget in each size ---------- */
function W(size,cls){var m=M(),body='',a=plate(m,'A'),b=plate(m,'S');var when=S.slot+' · '+m.time;
  if(size==='S')body='<p class="wsub xb">'+when+'</p><p class="t-headline sdish">'+m.dish+'</p><p class="wsub">Alex '+a.big+' · Sam '+b.big+' '+b.unit+'</p><div class="wfoot">'+(bothLogged()?'<span class="okline">'+ic('circle-check')+'Logged for both</span>':btn('c.serve','Serve to both','btn--primary'))+'</div>';
  else if(size==='M')body='<p class="wsub xb">'+when+' · '+m.dish+'</p><button class="tap mplates" data-act="c.cook" aria-label="Open cooking: Alex '+a.big+' '+a.unit+', Sam '+b.big+' '+b.unit+'">'+['A','S'].map(function(p){var x=p==='A'?a:b;return '<span class="mp"><span class="avatar'+WHO[p][2]+'" aria-hidden="true">'+WHO[p][1]+'</span><span class="t"><b>'+x.big+' '+x.unit+'</b><small>'+WHO[p][0]+(m.pot&&!m.pot.cooked?' · estimated':'')+'</small></span>'+(sv()[p]===true?ic('circle-check','icon--s okic'):'')+'</span>'}).join('')+'</button><div class="wfoot">'+(bothLogged()?'<span class="okline">'+ic('circle-check')+'Logged for both</span>':btn('c.serve','Serve to both','btn--primary','check'))+'</div>';
  else if(size==='L')body=slotSeg()+'<p class="wsub xb">'+m.dish+(m.pot?' · one big pot':'')+'</p>'+plates(m)+potLine(m)+'<div class="wfoot split">'+(bothLogged()?'':btn('c.cook','Start cooking','btn--neutral'))+serveBtn()+'</div>';
  else if(size==='W')body='<div class="wide cw"><div>'+slotSeg()+plates(m,{items:1,full:1})+'</div><div><p class="glabel">Method<span>'+m.dish+'</span></p><div class="fill mfill">'+method(m,2,true)+'</div>'+potLine(m)+'<div class="wfoot split">'+(bothLogged()?'':btn('c.cook','Start cooking','btn--neutral'))+serveBtn()+'</div></div></div>';
  else if(size==='T'){var T=totals(m),tk2=S.ticks[S.slot];body=slotSeg()+'<p class="wsub">'+m.dish+(m.pot?' · one big pot':'')+'</p>'+plates(m,{full:1})+potLine(m)+'<p class="glabel">You need in total<span>'+Object.keys(tk2).filter(function(k){return tk2[k]}).length+' of '+T.length+' ticked</span></p><div class="fill tfill">'+T.map(function(t,i){var on=!!tk2[i];var h='<div class="wl'+(on?' done':'')+'">'+tk('c.tick|'+i,on,(on?'Untick ':'Got it: ')+t.n)+'<span class="t">'+t.n+'<small>'+t.sub+'</small></span><span class="v">'+t.tot+'</span></div>';return i>1?h.replace('class="wl','class="wl xr'):h}).join('')+'</div><div class="wfoot split">'+btn('c.cook','Method','btn--neutral','list')+serveBtn()+'</div>'}
  return widget('cook',size,'diet','cooking-pot',size==='S'?'Cooking':'Cook together',body,cls).replace('<div class="widget-body fill">','<div class="widget-body'+(size==='W'?'':' fill')+'">')}
function TODAY_LINE(){var m=S.meals.Dinner;return bothLogged()&&S.slot==='Dinner'?'Dinner is logged for both of you.':'Dinner at '+m.time+': '+m.dish.toLowerCase()+' for both of you.'}

/* ---------- actions ---------- */
A['c.slot']=function(v){S.slot=v;return null};
A['c.cook']=function(){openSheet('cook','');return false};
A['c.weight']=function(){openSheet('weight','',UI.stack.length>0);return false};
A['c.serve']=function(){snap();S.served[S.slot]={A:true,S:S.shared?true:'asked',t:now()};return S.shared?'Logged in Alex’s and Sam’s diaries':'Logged in your diary · Sam is asked to log it'};
A['c.unserve']=function(){snap();S.served[S.slot]=null;return 'Taken out of the diaries'};
A['c.log']=function(p){snap();var s=S.served[S.slot]||{t:now()};if(p==='S')s.S=S.shared?true:'asked';else s.A=true;s.t=now();S.served[S.slot]=s;return p==='A'?'Logged in your diary':S.shared?'Logged in Sam’s diary':'Sam is asked to log it'};
A['c.unlog']=function(p){snap();var s=S.served[S.slot];s[p]=false;if(!s.A&&!s.S)S.served[S.slot]=null;return (p==='A'?'Your':'Sam’s')+' log is taken out'};
A['c.tick']=function(i){var t=S.ticks[S.slot];t[i]=!t[i];return null};
A['c.step']=function(i){var t=S.steps[S.slot];t[i]=!t[i];return null};
A['c.saveweight']=function(){var m=M(),v=parseFloat(($('#cw').value||'').replace(/,/g,'')),inpot=$('#cw-pot').checked;if(isNaN(v)||v<=0){toast('Enter the weight in grams');return false}var c=Math.round(inpot?v-m.pot.potW:v);if(c<=0){toast('That is less than the empty pot');return false}snap();m.pot.cooked=c;UI.stack.length>1?backSheet():closeSheet();return 'Cooked weight saved: '+fmtN(c)+' g'};
function prev(){var m=M(),v=parseFloat((($('#cw')||{}).value||'').replace(/,/g,'')),inpot=($('#cw-pot')||{}).checked;var c=isNaN(v)?potW(m):(inpot?v-m.pot.potW:v);if(c<=0)return 'That is less than the empty pot ('+m.pot.potW+' g).';return 'Alex <b>'+r5(c*m.pot.share.A)+' g</b> · Sam <b>'+r5(c*m.pot.share.S)+' g</b> per plate · '+fmtN(c)+' g of '+m.pot.n.toLowerCase()+', '+days(m)+' days'}
document.addEventListener('input',function(e){if(e.target.id==='cw'){var p=$('#cw-prev');if(p)p.innerHTML=prev()}});
document.addEventListener('change',function(e){if(e.target.id==='cw-pot'){var p=$('#cw-prev');if(p)p.innerHTML=prev()}});

/* ---------- sheets ---------- */
var SHEETS={};
SHEETS.cook=function(){var m=M(),T=totals(m),t=S.ticks[S.slot],n=T.filter(function(x,i){return t[i]}).length,sn=m.method.filter(function(x,i){return S.steps[S.slot][i]}).length;
  return head('Cooking '+S.slot.toLowerCase(),m.dish+' · '+m.time)+'<div class="sheet-body">'+slotSeg()+plates(m,{full:1,log:1})+(m.pot?'<ul class="list" role="list"><li>'+potLine(m).replace('class="wl potl"','class="row potl"')+'</li></ul>':'')+
   '<div class="sec"><p class="sec-h">You need in total<span>'+n+' of '+T.length+' ticked</span></p><ul class="list" role="list">'+T.map(function(x,i){var on=!!t[i];return '<li><div class="row'+(on?' done':'')+'">'+tk('c.tick|'+i,on,(on?'Untick ':'Got it: ')+x.n)+'<span class="row-text"><span class="row-title">'+x.n+'</span><span class="row-sub">'+x.sub+'</span></span><span class="v">'+x.tot+'</span></div></li>'}).join('')+'</ul></div>'+
   '<div class="sec"><p class="sec-h">Method<span>'+sn+' of '+m.method.length+' done</span></p><ul class="list" role="list">'+m.method.map(function(x,i){var on=!!S.steps[S.slot][i];return '<li><div class="row'+(on?' done':'')+'">'+tk('c.step|'+i,on,(on?'Untick step ':'Step done: ')+(i+1))+'<span class="row-text"><span class="row-title">'+x+'</span><span class="row-sub">Step '+(i+1)+'</span></span></div></li>'}).join('')+'</ul></div>'+
   '<p class="note">'+(S.shared?'Sam shares their diary with you, so Serve logs straight into both.':'Sam’s diary is not shared, so Sam gets a request to log their plate.')+'</p></div><div class="sheet-foot sfoot2">'+serveBtn(1).replace('btn btn--s btn--primary','btn btn--primary btn--block')+'</div>'};
SHEETS.weight=function(){var m=M();if(!m.pot)return head('Cooked weight')+'<div class="sheet-body"><p class="note">'+m.dish+' is not cooked in a big pot.</p></div>';var c=m.pot.cooked;
  return head('Cooked weight',m.pot.n+' · '+m.dish)+'<div class="sheet-body"><p class="note">Weigh the '+m.pot.n.toLowerCase()+' after cooking. Each plate is worked out from the weight, so the calories stay right.</p>'+
   '<label class="field"><span class="field-label">Weight</span><div class="input-wrap"><input class="input bigin" id="cw" inputmode="numeric" value="'+(c?c:'')+'" placeholder="'+fmtN(m.pot.est)+'" aria-label="Cooked weight in grams" autofocus><span class="affix">g</span></div></label>'+
   '<label class="toggle-row"><span><span class="t-callout">Weighed in the pot</span><span class="note" style="display:block">Takes off the empty pot, '+m.pot.potW+' g</span></span><input type="checkbox" class="toggle" role="switch" id="cw-pot" aria-label="Weighed in the pot"></label>'+
   '<p class="wprev" id="cw-prev">'+prev()+'</p></div><div class="sheet-foot"><button class="btn btn--primary btn--block" data-act="c.saveweight">Save weight</button></div>'};

/* ---------- guide and jobs ---------- */
function GUIDE(){var rows=[['cooking-pot','Cooking','Both plates, log each, total ingredients, method','c.cook'],['scale','Cooked weight','Weigh the big pot, with or without the pot','c.weight']];
  return '<div class="sec"><h3>Sheets</h3><p>Each one opens from the widget. You can also open them from here.</p></div><ul class="list" role="list" data-app="diet">'+rows.map(function(r){return '<li><button class="row" data-act="'+r[3]+'"><span class="row-lead" aria-hidden="true">'+ic(r[0])+'</span><span class="row-text"><span class="row-title">'+r[1]+'</span><span class="row-sub">'+r[2]+'</span></span>'+ic('chevron-right','icon--s chev')+'</button></li>'}).join('')+'</ul>'+
  '<div class="sec"><h3>Sizes</h3><p>'+(UI.dev==='phone'?'<b>Small</b>: the meal, both portions and Serve to both. <b>Medium</b>: both plates; tap them to start cooking. <b>Large</b>: Lunch or Dinner, both plates with calories, protein and each meal rule, the big pot, Start cooking and Serve to both.':'<b>Wide 8 × 4</b>: both plates with every ingredient beside the method, ticked as you go. <b>Tall 4 × 8</b>: both plates, the pot and the total shopping-style list to tick. Large, Medium and Small as on the phone.')+'</p></div>'}
function JOBS(){var J=[
 ['Pick which meal to cook','L, Wide, Tall: Lunch · Dinner switch (opens on the next meal by time of day)','0 · 1'],
 ['See both recipes side by side with each person’s amounts','S: both portions · M, L: two plates · Wide, Tall: two plates with every ingredient','0'],
 ['See the method','Wide: method beside the plates · L, M: Start cooking (M: tap the plates) → Method','0 (Wide) · 1'],
 ['Tick ingredients while cooking','Tall: tick the total list · L: Start cooking → tick','1 (Tall) · 2'],
 ['See the total ingredients for both','Tall: You need in total · L: Start cooking sheet','0 (Tall) · 1'],
 ['Big pot: grams to serve each person, pot weight and days','L, Wide, Tall: grams per plate and the pot line (S: both portions)','0'],
 ['Enter the cooked weight of a big pot','Tap the pot line → Cooked weight sheet (in the pot or not) → Save weight','2'],
 ['See the meal rule and to-serve kcal and protein','L, Wide, Tall: under each plate, with a tick when the rule is met','0'],
 ['Log it in both diaries','S, L, Wide, Tall: Serve to both. Shared diary: straight into Sam’s diary; not shared: Sam gets a request. Each person alone: Start cooking → Log mine / Log in Sam’s diary','1 · 2']];
 return '<div class="summary"><span class="pill pill--ok">9 of 9 core jobs from the widget</span><span class="pill">Every job: 0 to 2 taps</span></div><div class="jobs-wrap" style="margin-top:12px"><table class="jobs"><thead><tr><th>#</th><th>Core job</th><th>Where (size and control, or sheet)</th><th>Taps</th></tr></thead><tbody>'+J.map(function(j,i){return '<tr><td class="n">'+(i+1)+'</td><td>'+j[0]+'</td><td>'+j[1]+'</td><td class="taps">'+j[2]+'</td></tr>'}).join('')+'</tbody></table></div>'}
/* page control: whether Sam shares their diary (a Diet setting, shown here to try both cases) */
document.addEventListener('click',function(e){var b=e.target.closest('#c-share button');if(!b)return;S.shared=b.dataset.v==='1';$$('#c-share button').forEach(function(x){x.setAttribute('aria-checked',String(x===b))});save();render()});
var _boot=boot;boot=function(){_boot();$$('#c-share button').forEach(function(x){x.setAttribute('aria-checked',String((x.dataset.v==='1')===!!S.shared))})};
