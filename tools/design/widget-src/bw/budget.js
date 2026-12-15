/* ---------- Budget: sample data (made up), the widget at every size, its sheets and actions ---------- */
function money(v,opt){var a=Math.round(Math.abs(v)*100)/100,c=Math.abs(a%1)>0.004&&!(opt&&opt.round);if(opt&&opt.round)a=Math.round(a);return (v<0?'−':'')+'$'+a.toLocaleString('en-US',{minimumFractionDigits:c?2:0,maximumFractionDigits:c?2:0})}
var CATS=['Groceries','Eating out','Transport','Home','Fun','Health'];
var APP={name:'Budget',app:'budget',icon:'wallet',
 apps:[['today','Water','droplet'],['budget','Budget','wallet'],['diet','Diet','apple'],['todo','To-Do','circle-check-big'],['grocery','Grocery','shopping-basket']],
 init:function(){return {limit:2400,day:14,days:31,bal:1840,nid:7,panel:'add',filter:'All',q:{cat:'Groceries',who:'mine'},nw:1250,
  cats:[[312,600],[164,200],[96,160],[300,700],[80,200],[60,140]].map(function(x,i){return {n:CATS[i],s:x[0],b:x[1]}}),
  tx:[{id:1,n:'Coffee',cat:'Eating out',amt:4.5,date:'Today'},{id:2,n:'Weekly shop',cat:'Groceries',amt:64.4,shared:true,paid:'Sam',date:'Today'},{id:3,n:'Bus pass',cat:'Transport',amt:32,date:'Yesterday'},{id:4,n:'Dinner out',cat:'Eating out',amt:58,shared:true,paid:'You',date:'Sat 12'},{id:5,n:'Taxi home',cat:'Transport',amt:40,shared:true,paid:'You',date:'Sat 12'},{id:6,n:'Salary',inc:true,amt:2100,date:'Mon 1',rep:'Monthly'}].map(function(t){return fillTx(t)}),
  bills:[{n:'Internet',a:40,due:'Wed 16',d:16,paid:true,k:'Bill'},{n:'Electricity',a:64,due:'Fri 18',d:18,paid:false,k:'Bill'},{n:'Card minimum',a:35,due:'Mon 28',d:28,paid:false,k:'Debt minimum'}],
  pay:[{n:'Payday',a:2100,due:'Thu 31',d:31}]}},
 phone:[['S'],['N'],['M'],['L']],
 laptop:[['W','1 / span 8','1 / span 4'],['T','9 / span 4','1 / span 8'],['L','1 / span 4','5 / span 4'],['M','5 / span 4','5 / span 2'],['S','5 / span 2','7 / span 2'],['N','7 / span 2','7 / span 2']]};
function fillTx(t){var d={n:'',cat:'Groceries',amt:0,inc:false,shared:false,paid:'You',split:'half',share:'',date:'Today',dateOther:'',rep:'Never',note:'',settled:false};for(var k in t)d[k]=t[k];return d}
function spent(){return S.cats.reduce(function(a,c){return a+c.s},0)}
function myShare(t){if(!t.shared)return t.amt;return t.split==='exact'?(+t.share||0):t.amt/2}
function cat(n){return S.cats.filter(function(c){return c.n===n})[0]}
function applyTx(t,sign){if(t.inc){S.bal+=sign*t.amt;return}var c=cat(t.cat);if(c)c.s=Math.round((c.s+sign*myShare(t))*100)/100;if(!t.shared||t.paid==='You')S.bal-=sign*t.amt}
function unsettled(){return S.tx.filter(function(t){return t.shared&&!t.inc&&!t.settled})}
function net(){return Math.round(unsettled().reduce(function(a,t){return a+(t.paid==='You'?t.amt-myShare(t):-myShare(t))},0)*100)/100}
function oweText(){var n=net();return n>0?'Sam owes you '+money(n):n<0?'You owe Sam '+money(-n):'All settled with Sam'}
function pace(){var exp=S.limit*S.day/S.days,d=exp-spent();return d>=0?{ok:true,t:'On pace',l:money(d,{round:1})+' under'}:{ok:false,t:'Over pace',l:money(-d,{round:1})+' over'}}
function daysLeft(){return S.days-S.day}
function needs(){var o=[];S.bills.forEach(function(b,i){if(!b.paid&&b.d-S.day<=7)o.push({k:'bill',i:i,t:'Pay '+b.n})});if(Math.abs(net())>0.004)o.push({k:'settle',t:'settle '+money(Math.abs(net()))+' with Sam'});return o}
function txSub(t){var d=t.date==='Other'?fmtDate(t.dateOther):t.date;if(t.inc)return 'Income · '+d+(t.rep!=='Never'?' · '+t.rep.toLowerCase():'');return t.cat+' · '+d+' · '+(t.shared?(t.settled?'shared, settled':t.paid==='You'?'shared, you paid':'shared, Sam paid'):'mine')}
function fmtDate(s){if(!s)return 'Pick a date';var p=s.split('-');var m=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+p[1]-1];return (+p[2])+' '+m}
/* projected balance for the next 30 days: today's balance, the rest of this month's budget spread over its days, unpaid bills on their day, payday */
function projection(){var b=S.bal,pts=[b],left=Math.max(0,S.limit-spent()),dl=daysLeft(),jan=S.limit/31;
  for(var i=1;i<=30;i++){var d=S.day+i;if(d<=S.days){b-=left/dl;S.bills.forEach(function(x){if(!x.paid&&x.d===d)b-=x.a});S.pay.forEach(function(x){if(x.d===d)b+=x.a})}else b-=jan;pts.push(b)}
  var mn=Math.min.apply(null,pts),mi=pts.indexOf(mn);return {pts:pts,end:pts[30],min:mn,minDay:mi}}
function dayName(off){var d=new Date(2026,11,14+off);return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]+' '+d.getDate()+(d.getMonth()===0?' Jan':'')}
function sparkSVG(){var P=projection(),pts=P.pts,mx=Math.max.apply(null,pts),mn=Math.min(0,P.min),W=300,H=56,pad=4,y=function(v){return pad+(H-2*pad)*(1-(v-mn)/((mx-mn)||1))},x=function(i){return i*(W/30)};
  var d=pts.map(function(v,i){return (i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)}).join(' ');
  return '<svg class="spark" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="Projected balance for 30 days: from '+money(pts[0],{round:1})+' today to about '+money(P.end,{round:1})+', lowest '+money(P.min,{round:1})+'"><path class="ar" d="'+d+' L'+W+' '+H+' L0 '+H+' Z"/><path class="ln" d="'+d+'" vector-effect="non-scaling-stroke"/></svg>'}
function projLine(short){var P=projection();if(short)return '<div class="meter-top"><b>In 30 days, about '+money(P.end,{round:1})+'</b><span>lowest '+money(P.min,{round:1})+'</span></div>'+sparkSVG();return '<div class="meter-top"><b>In 30 days, about '+money(P.end,{round:1})+'</b><span>now '+money(S.bal,{round:1})+'</span></div>'+sparkSVG()+'<p class="wsub">Lowest '+money(P.min,{round:1})+' on '+dayName(P.minDay)+', before payday. Bills and payday included.</p>'}

/* ---------- the widget ---------- */
function monthMeter(){var sp=spent(),p=pace();return '<button type="button" class="meterbtn" data-act="bud.month" aria-label="'+money(sp,{round:1})+' spent of '+money(S.limit)+', '+p.t.toLowerCase()+'. Open the month: categories and projected balance"><span class="meter-top"><b>'+money(sp,{round:1})+' of '+money(S.limit)+'</b><span>'+p.t+' · '+p.l+' '+ic('chevron-right','icon--s chev')+'</span></span>'+bar(sp/S.limit,sp>S.limit)+'</button>'}
function needsLine(){var n=needs();if(!n.length)return '<button type="button" class="needs calm" data-act="bud.needs">'+ic('circle-check','icon--s')+'<span class="t">Nothing needs you<small>Bills paid, shared money even</small></span>'+ic('chevron-right','icon--s chev')+'</button>';
  return '<button type="button" class="needs" data-act="bud.needs">'+ic('bell','icon--s')+'<span class="t">'+n.length+' thing'+(n.length>1?'s need':' needs')+' you<small>'+n.map(function(x){return x.t}).join(' · ')+'</small></span>'+ic('chevron-right','icon--s chev')+'</button>'}
function catMeter(c){var o=c.s>c.b;return '<div class="cm"><div class="meter-top"><b>'+c.n+'</b><span>'+money(c.s,{round:1})+' of '+money(c.b)+'</span></div>'+bar(c.s/c.b,o)+'</div>'}
function topCats(n){return S.cats.slice().sort(function(a,b){return b.s/b.b-a.s/a.b}).slice(0,n)}
var WHO=[['mine','Mine'],['you','Shared, I paid'],['sam','Sam paid']];
function panelAdd(){var q=S.q,amt=(UI.q&&UI.q.amt)||'';return '<form data-form="bud.quick" class="wrow2 nowrap"><div class="input-wrap flex1"><input class="input mini-input" id="q-amt" name="amt" inputmode="decimal" autocomplete="off" aria-label="Amount in dollars" placeholder="Amount" data-bind="q.amt" value="'+esc(amt)+'"><span class="affix">$</span></div>'+ibtn('bud.more','ellipsis','More details: income, date, note, split, repeat')+'<button class="btn btn--primary btn--s" type="submit">'+ic('plus','icon--s')+'Add</button></form>'+
  chips('Category',CATS.map(function(c){return [c]}),q.cat,'bud.qcat').replace('class="chips"','class="chips chips--scroll"')+
  seg('Whose spending',WHO,q.who,'bud.qwho','seg--block seg--grow')+
  xr('<div class="wrow2">'+btn('bud.more','More details','btn--plain btn--flush',null,'More details: income, date, note, split, repeat')+'</div>')}
function txRow(t){return '<button type="button" class="wl rowbtn" data-act="bud.edit|'+t.id+'" aria-label="'+esc(t.n+', '+money(t.amt)+', '+txSub(t))+'. Edit"><span class="t"><span>'+esc(t.n)+'</span><small>'+txSub(t)+'</small></span><span class="v'+(t.inc?' pos':'')+'">'+(t.inc?'+':'')+money(t.amt)+'</span>'+ic('chevron-right','icon--s chev')+'</button>'}
function recentList(n){var f=S.filter,l=S.tx.filter(function(t){return f==='All'||(f==='Mine'?!t.shared:t.shared)});return l.length?l.slice(0,n).map(function(t,i){return i?xr(txRow(t)):txRow(t)}).join(''):'<p class="wsub" style="padding:12px 0">Nothing '+(f==='Mine'?'of your own':'shared')+' yet this month.</p>'}
function panelRecent(n){return chips('Show',[['All'],['Mine'],['Shared']],S.filter,'bud.filter')+recentList(n)}
function comingItems(){var o=S.bills.map(function(b,i){return {d:b.d,h:'<div class="wl"><span class="t">'+b.n+'<small>'+money(b.a)+' · '+(b.paid?'paid':'due '+b.due)+(b.k!=='Bill'?' · '+b.k.toLowerCase():'')+'</small></span>'+btn('bud.bill|'+i,b.paid?'Unpay':'Pay',b.paid?'btn--plain':'btn--secondary',null,(b.paid?'Mark '+b.n+' unpaid':'Pay '+b.n+', '+money(b.a)))+'</div>'}});
  S.pay.forEach(function(p){o.push({d:p.d,h:'<div class="wl"><span class="t">'+p.n+'<small>'+p.due+' · into checking</small></span><span class="v pos">+'+money(p.a)+'</span></div>'})});return o.sort(function(a,b){return a.d-b.d}).map(function(x,i){return i>1?xr(x.h):x.h}).join('')}
function panelBills(){return comingItems()}
function sharedHead(){var n=net();return '<div class="wl"><span class="t"><b>'+oweText()+'</b><small>'+(unsettled().length?unsettled().length+' shared, not settled':'Nothing to settle')+'</small></span>'+(Math.abs(n)>0.004?btn('bud.settle','Settle all','btn--primary',null,'Settle all with Sam'):'')+'</div>'}
function sharedRow(t){var mine=myShare(t);return '<div class="wl"><span class="t">'+esc(t.n)+'<small>'+(t.paid==='You'?'You paid '+money(t.amt)+' · Sam owes '+money(t.amt-mine):'Sam paid '+money(t.amt)+' · you owe '+money(mine))+'</small></span>'+btn('bud.settle1|'+t.id,'Settle','btn--secondary',null,'Settle '+t.n)+'</div>'}
function panelShared(n){var u=unsettled();return sharedHead()+(u.length?u.slice(0,n).map(function(t,i){return i?xr(sharedRow(t)):sharedRow(t)}).join(''):'<p class="wsub">New shared spending shows here until you settle it.</p>')}
function tabs(){return seg('Budget panel',[['add','Add'],['recent','Recent'],['bills','Bills'],['shared','Shared']],S.panel,'bud.panel','seg--block')}
function panel(n){return S.panel==='add'?panelAdd():S.panel==='recent'?panelRecent(n||3):S.panel==='bills'?panelBills():panelShared(n||2)}
APP.W={
 S:function(){var lk=look(),sp=spent(),left=S.limit-sp,p=pace(),b=btn('bud.new','Add spending','btn--secondary');
  if(lk==='daylight')return tileMeter(sp/S.limit,money(left,{round:1}),'left')+'<div class="wfoot">'+b+'</div>';
  if(lk==='almanac')return tileNum(money(left,{round:1}),'left of '+money(S.limit))+tbar(sp/S.limit)+'<div class="wfoot">'+b+'</div>';
  return tileNum(money(left,{round:1}),'left')+tbar(sp/S.limit)+'<p class="wsub">'+p.t+'</p><div class="wfoot">'+b+'</div>'},
 M:function(){var sp=spent(),left=S.limit-sp,p=pace(),n=net(),nb=needs().filter(function(x){return x.k==='bill'})[0];
  var act=Math.abs(n)>0.004?'<div class="wl"><span class="t">'+oweText()+'<small>Shared this month</small></span>'+btn('bud.settle','Settle all','btn--secondary',null,'Settle all with Sam')+'</div>'
   :nb?'<div class="wl"><span class="t">'+S.bills[nb.i].n+' · '+money(S.bills[nb.i].a)+'<small>Due '+S.bills[nb.i].due+'</small></span>'+btn('bud.bill|'+nb.i,'Pay','btn--secondary',null,'Pay '+S.bills[nb.i].n)+'</div>'
   :'<div class="wl"><span class="t">All settled<small>No bills due this week</small></span></div>';
  return '<div class="wl"><span class="t"><button type="button" class="wbtnline" data-act="bud.month" aria-label="'+money(left,{round:1})+' left of '+money(S.limit)+'. Open the month"><b class="wbig" style="font-size:var(--type-title-2-size);line-height:var(--type-title-2-line)">'+money(left,{round:1})+'</b> <span class="wsub">left of '+money(S.limit)+' · '+p.t.toLowerCase()+'</span></button></span>'+ibtn('bud.new','plus','Add spending','icon-btn--filled')+'</div>'+bar(sp/S.limit,sp>S.limit)+act+xr(catMeter(topCats(1)[0]))},
 L:function(){return monthMeter()+needsLine()+tabs()+panel()},
 W:function(){return '<div class="wsplit"><div>'+monthMeter()+needsLine()+'<p class="wsec">Closest to their budget</p>'+topCats(3).map(function(c,i){return i>1?xr(catMeter(c)):catMeter(c)}).join('')+xr('<div class="meter"><p class="wsec">Projected balance</p>'+projLine(true)+'</div>')+'</div><div>'+tabs()+panel(4)+(S.panel==='add'?xr('<p class="wsec">Latest</p>')+S.tx.slice(0,2).map(function(t){return xr(txRow(t))}).join(''):'')+'</div></div>'},
 T:function(){return monthMeter()+needsLine()+'<p class="wsec">Categories</p>'+S.cats.map(function(c,i){return i>2?xr(catMeter(c)):catMeter(c)}).join('')+'<p class="wsec">Projected balance</p><div class="meter">'+projLine()+'</div>'+tabs()+panel(4)}};
/* the neighbouring widget on Today (Water, small), so the board reads like a real Today */
APP.neighbour=function(st){var lk=look(),ml=S.nw,g=Math.round(ml/250),segs='<div class="t-segs" aria-hidden="true">'+Array.apply(null,Array(10)).map(function(_,i){return '<i'+(i<g?' class="f"':'')+'></i>'}).join('')+'</div>',l=(ml/1000).toFixed(2).replace(/0$/,'').replace(/\.0$/,''),b=btn('nw.add',lk==='almanac'?'Add a glass':'Add 250 ml','btn--secondary');
  var body=lk==='daylight'?tileMeter(ml/2500,l+' L','of 2.5 L')+'<div class="wfoot">'+b+'</div>':lk==='almanac'?tileNum(l,'litres of 2.5')+segs+'<div class="wfoot">'+b+'</div>':tileNum(l,'of 2.5 L')+segs+'<p class="wsub">Next at 12:30</p><div class="wfoot">'+b+'</div>';
  return '<section class="widget widget--S" data-app="today" aria-label="Water widget, size S (small)"'+st+'><a class="widget-head" href="#water" data-act="note|Opens Water">'+ic('droplet','icon--s')+'<span>Water</span>'+ic('chevron-right','icon--s chev')+'</a><div class="widget-body">'+body+'</div></section>'};
A['nw.add']=function(){S.nw+=250;return '250 ml of water logged'};

/* ---------- sheets ---------- */
APP.draft={tx:function(id){if(id){var t=S.tx.filter(function(x){return x.id===+id})[0];var d=JSON.parse(JSON.stringify(t));d.amt=t.amt%1?t.amt.toFixed(2):String(t.amt);return d}
  var q=S.q;return fillTx({id:0,amt:(UI.q&&UI.q.amt)||'',cat:q.cat,shared:q.who!=='mine',paid:q.who==='sam'?'Sam':'You',inc:UI.draftInc||false})}};
APP.sheets={
 tx:function(id){var d=UI.draft,edit=!!d.id,inc=d.inc;
  var body=(edit?'':seg('Kind',[['0','Spending'],['1','Income']],inc?'1':'0','bud.d|inc','seg--block'))+
   '<label class="amt-wrap"><span class="lbl">'+(inc?'Amount received':'Amount spent')+'</span><span class="amt-big"><input class="input" id="tx-amt" inputmode="decimal" autocomplete="off" aria-label="Amount in dollars" placeholder="$0" data-bind="amt" value="'+esc(d.amt?(String(d.amt).charAt(0)==='$'?d.amt:'$'+d.amt):'')+'"'+(edit?'':' autofocus')+'></span></label>'+(UI.err?'<p class="ferr" role="alert">'+ic('info','icon--s')+UI.err+'</p>':'')+
   '<div class="field"><label class="field-label" for="tx-n">'+(inc?'From':'What for')+' <span class="ink-3">(optional)</span></label><input class="input" id="tx-n" autocomplete="off" placeholder="'+(inc?'Salary':'Lunch with Sam')+'" data-bind="n" value="'+esc(d.n)+'"></div>'+
   (inc?'':'<div class="frow"><span class="lab">Category</span>'+chips('Category',CATS.map(function(c){return [c]}),d.cat,'bud.d|cat')+'</div>'+
    '<div class="frow"><span class="lab">Whose</span>'+seg('Whose',[['0','Mine'],['1','Shared with Sam']],d.shared?'1':'0','bud.d|shared','seg--block')+'</div>'+
    (d.shared?'<div class="frow"><span class="lab">Paid by</span>'+seg('Paid by',[['You','You'],['Sam','Sam']],d.paid,'bud.d|paid','seg--block')+'</div><div class="frow"><span class="lab">Split</span>'+seg('Split',[['half','50 / 50'],['exact','Exact amounts']],d.split,'bud.d|split','seg--block')+
     (d.split==='exact'?'<div class="field"><label class="field-label" for="tx-share">Your share</label><div class="input-wrap"><input class="input" id="tx-share" inputmode="decimal" autocomplete="off" placeholder="0" data-bind="share" value="'+esc(d.share)+'"><span class="affix">$</span></div><p class="field-help" style="color:var(--color-ink-2)">Sam pays the rest.</p></div>':'')+'</div>':''))+
   '<div class="frow"><span class="lab">Date</span>'+seg('Date',[['Today'],['Yesterday'],['Other','Pick a date']],/^(Today|Yesterday)$/.test(d.date)?d.date:'Other','bud.d|date','seg--block')+(d.date!=='Today'&&d.date!=='Yesterday'?'<input class="input" type="date" aria-label="Date" data-bind="dateOther" value="'+esc(d.dateOther||'2026-12-10')+'" min="2026-01-01" max="2026-12-31">':'')+'</div>'+
   '<div class="frow"><span class="lab">Repeat</span>'+seg('Repeat',[['Never'],['Weekly'],['Monthly']],d.rep,'bud.d|rep','seg--block')+'</div>'+
   (edit?'<div class="wrow2">'+btn('bud.again|'+d.id,'Add again today','btn--secondary','repeat')+'<button type="button" class="btn btn--s btn--danger" data-act="bud.del|'+d.id+'">'+ic('trash-2','icon--s')+'Delete</button></div>':'');
  return {title:edit?'Edit '+esc(d.n||'transaction'):inc?'Add income':'Add spending',sub:edit?txSub(S.tx.filter(function(x){return x.id===d.id})[0]):'Saved to December',body:body,foot:'<button type="button" class="btn btn--primary" data-act="bud.save">'+ic('check','icon--s')+(edit?'Save changes':'Save')+'</button>'}},
 month:function(){var sp=spent(),p=pace();return {title:'December',sub:'Day '+S.day+' of '+S.days+' · '+daysLeft()+' days to go',body:'<div class="meter"><div class="meter-top"><b>'+money(sp,{round:1})+' of '+money(S.limit)+'</b><span>'+p.t+' · '+p.l+'</span></div>'+bar(sp/S.limit,sp>S.limit)+'</div><div class="frow"><span class="lab">Categories</span>'+S.cats.map(catMeter).join('')+'</div><div class="frow"><span class="lab">Projected balance</span><div class="meter">'+projLine()+'</div></div><p class="wsub">Budgets and categories are set in the Budget app.</p>'}},
 needs:function(){var n=needs(),bills=n.filter(function(x){return x.k==='bill'}),later=S.bills.filter(function(b){return !b.paid&&b.d-S.day>7});
  var body=(n.length?'':'<p class="t-subhead">Nothing needs you right now. Bills due this week are paid and shared money is even.</p>')+
   (bills.length?'<div class="frow"><span class="lab">Due this week</span><div class="slist">'+bills.map(function(x){var b=S.bills[x.i];return '<div class="wl"><span class="t">'+b.n+'<small>'+money(b.a)+' · due '+b.due+'</small></span>'+btn('bud.bill|'+x.i,'Pay','btn--primary',null,'Pay '+b.n+', '+money(b.a))+'</div>'}).join('')+'</div></div>':'')+
   (Math.abs(net())>0.004?'<div class="frow"><span class="lab">Shared with Sam</span><div class="slist">'+sharedHead()+'</div></div>':'')+
   (later.length?'<div class="frow"><span class="lab">Later this month</span><div class="slist">'+later.map(function(b){var i=S.bills.indexOf(b);return '<div class="wl"><span class="t">'+b.n+'<small>'+money(b.a)+' · due '+b.due+'</small></span>'+btn('bud.bill|'+i,'Pay','btn--secondary',null,'Pay '+b.n)+'</div>'}).join('')+'</div></div>':'');
  return {title:'Needs you',sub:n.length?n.length+' to do':'All clear',body:body}}};
APP.prep=function(t){if(t==='tx'){UI.draftInc=false}};

/* ---------- actions ---------- */
A['bud.panel']=function(p){S.panel=p;return 0};
A['bud.filter']=function(f){S.filter=f;return 0};
A['bud.qcat']=function(c){S.q.cat=c;return 0};
A['bud.qwho']=function(w){S.q.who=w;return 0};
function parseAmt(v){v=parseFloat(String(v||'').replace(/[^0-9.]/g,''));return isFinite(v)&&v>0?Math.round(v*100)/100:0}
A['bud.quick']=function(o){var v=parseAmt(o.amt);if(!v){toast('Type an amount first, then Add');var i=$('#q-amt');if(i)i.focus();return false}
  var q=S.q,t=fillTx({id:S.nid++,n:q.cat,cat:q.cat,amt:v,shared:q.who!=='mine',paid:q.who==='sam'?'Sam':'You'});applyTx(t,1);S.tx.unshift(t);UI.q={amt:''};
  return money(v)+' added to '+q.cat+(t.shared?(t.paid==='Sam'?' · Sam paid':' · shared'):'')};
A['bud.new']=function(){UI.draftInc=false;openSheet('tx','');return 0};
A['bud.more']=function(){UI.draftInc=false;openSheet('tx','');return 0};
A['bud.edit']=function(id){openSheet('tx',id);return 0};
A['bud.month']=function(){openSheet('month');return 0};
A['bud.needs']=function(){openSheet('needs');return 0};
/* draft field setters: data-act="bud.d|field|value" */
A['bud.d']=function(a){var i=a.indexOf('|'),k=a.slice(0,i),v=a.slice(i+1);if(k==='inc'||k==='shared')v=v==='1';UI.draft[k]=v;UI.err='';return 0};
A['bud.save']=function(){var d=UI.draft,v=parseAmt(d.amt);if(!v){UI.err='Enter an amount';return 0}
  if(d.shared&&d.split==='exact'){var sh=parseAmt(d.share);if(!sh||sh>v){UI.err='Your share must be between $0 and '+money(v);return 0}d.share=sh}
  var t=fillTx(d);t.amt=v;if(!t.n)t.n=t.inc?'Income':t.cat;if(t.inc){t.shared=false}
  if(d.id){var old=S.tx.filter(function(x){return x.id===d.id})[0];applyTx(old,-1);var i=S.tx.indexOf(old);S.tx[i]=t;applyTx(t,1);return {close:true,msg:'Saved '+t.n}}
  t.id=S.nid++;applyTx(t,1);S.tx.unshift(t);UI.q={amt:''};return {close:true,msg:money(v)+(t.inc?' income added':' added to '+t.cat)+(t.rep!=='Never'?' · repeats '+t.rep.toLowerCase():'')}};
A['bud.del']=function(id){var t=S.tx.filter(function(x){return x.id===+id})[0];if(!t)return false;applyTx(t,-1);S.tx.splice(S.tx.indexOf(t),1);return {close:true,msg:'Deleted '+t.n}};
A['bud.again']=function(id){var t=S.tx.filter(function(x){return x.id===+id})[0];if(!t)return false;var c=fillTx(JSON.parse(JSON.stringify(t)));c.id=S.nid++;c.date='Today';c.settled=false;c.rep='Never';applyTx(c,1);S.tx.unshift(c);return {close:true,msg:'Added '+c.n+' again for today'}};
A['bud.bill']=function(i){var b=S.bills[+i];b.paid=!b.paid;S.bal+=b.paid?-b.a:b.a;return b.paid?b.n+' paid · '+money(b.a):b.n+' marked unpaid'};
A['bud.settle']=function(){var n=net(),u=unsettled();if(!u.length)return false;u.forEach(function(t){t.settled=true});S.bal+=n;return 'Settled up with Sam · '+money(Math.abs(n))};
A['bud.settle1']=function(id){var t=S.tx.filter(function(x){return x.id===+id})[0];if(!t)return false;t.settled=true;var o=t.paid==='You'?t.amt-myShare(t):-myShare(t);S.bal+=o;return t.n+' settled'};
APP.jobs=[
 ['See money left against the budget, and the pace','Daily · BUD-030, 051','S, M, L, Wide and Tall: the big number (or the month line), its bar and "On pace"','0'],
 ['Quick add: amount and category','Daily · BUD-012','L, Wide, Tall: Add tab (open first): type the amount, tap a category chip, Add. S and M: Add spending opens the transaction sheet','1–2'],
 ['Quick add: Mine or Shared, who paid','Daily · BUD-012','L Add tab: Mine / Shared, I paid / Sam paid, in the same row; remembers the last choice','2'],
 ['Undo','Daily · BUD-013','Every change ends with a toast: Undo','1'],
 ['Full transaction: income, date, note, split 50/50 or exact, repeat','Weekly · BUD-070…072','L Add tab: More details (or S / M: Add spending) opens the transaction sheet; Save','3'],
 ['See recent transactions','Daily · BUD-078','L Recent tab; Wide and Tall show four','1'],
 ['Filter recent: All, Mine, Shared','Weekly · BUD-076','L Recent tab: All / Mine / Shared chips','2'],
 ['Edit, delete or repeat a transaction','Weekly · BUD-073…075','L Recent tab: tap a row, transaction sheet: Save changes, Delete, Add again today, Repeat','3'],
 ['See what is coming up: bills, paydays, debt minimums','Weekly · BUD-031, 091','L Bills tab (paydays and the card minimum included); Needs you sheet: Later this month','1'],
 ['Things needing action: bills due, unsettled','Daily · BUD-032','L, Wide, Tall: the Needs you line; tap it for the Needs you sheet with Pay and Settle all','0'],
 ['Pay or unpay a bill','Weekly · BUD-092, 095','M: Pay when a bill is due; L Bills tab: Pay / Unpay; Needs you sheet: Pay','1–2'],
 ['Who owes whom; settle all or one','Weekly · BUD-190, 191','M: Settle all. L Shared tab: Settle all and Settle per item. Needs you sheet: Settle all','1–2'],
 ['Category budgets progress','Weekly · BUD-053','Wide: the three closest to their budget; Tall: all six; S, M, L: tap the month line for the December sheet','0–1'],
 ['30-day projected balance','Weekly · BUD-210','Tall: projected balance chart; L and M: tap the month line for the December sheet','0–1']];
