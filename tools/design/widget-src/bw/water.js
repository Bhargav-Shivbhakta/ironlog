/* ---------- Water: sample data (made up), the widget at every size, its sheets and actions ---------- */
function tm(m){m=((m%1440)+1440)%1440;return Math.floor(m/60)+':'+('0'+m%60).slice(-2)}
function tmin(s){var p=String(s).split(':');return (+p[0])*60+(+p[1]||0)}
function litres(ml){var v=Math.round(ml/10)/100;return String(v)}
function hist(){var x=7,o=[];for(var i=0;i<89;i++){x=(x*9301+49297)%233280;o.push(Math.round(64+(x/233280)*54))}for(i=83;i<89;i++)o[i]=Math.max(o[i],100+(i%3)*4);o[82]=78;return o}
var APP={name:'Water',app:'today',icon:'droplet',
 apps:[['today','Water','droplet'],['budget','Budget','wallet'],['diet','Diet','apple'],['todo','To-Do','circle-check-big'],['grocery','Grocery','shopping-basket']],
 init:function(){return {ml:1250,goal:2500,start:420,end:1260,now:790,remind:true,streak:6,off:0,sel:-1,nb:1388,
  btn:[['Glass',250],['Bottle',500],['Mug',300]],
  plan:[[480,250,'done'],[630,500,'done'],[750,500,''],[900,250,''],[1050,500,''],[1200,500,'']].map(function(p){return {t:p[0],ml:p[1],st:p[2],sn:0}}),
  log:[],h:hist()}},
 phone:[['S'],['N'],['M'],['L']],
 laptop:[['W','1 / span 8','1 / span 4'],['T','9 / span 4','1 / span 8'],['L','1 / span 4','5 / span 4'],['M','5 / span 4','5 / span 2'],['S','5 / span 2','7 / span 2'],['N','7 / span 2','7 / span 2']]};
function nextI(){for(var i=0;i<S.plan.length;i++)if(!S.plan[i].st)return i;return -1}
function nextP(){var i=nextI();return i<0?null:S.plan[i]}
function doneN(){return S.plan.filter(function(p){return p.st==='done'}).length}
function paceTxt(){var f=Math.max(0,Math.min(1,(S.now-S.start)/(S.end-S.start))),d=Math.round((S.ml-S.goal*f)/50)*50;return S.ml>=S.goal?'Goal reached':d>=0?(d?d+' ml ahead of pace':'On pace'):(-d)+' ml behind pace'}
function streakN(){return S.streak+(S.ml>=S.goal?1:0)}
function pct(){return Math.round(S.ml/S.goal*100)}
function topRow(){var n=nextP(),i=nextI();return '<div class="wl"><span class="t"><b class="wbig" style="font-size:var(--type-title-3-size);line-height:var(--type-title-3-line)">'+litres(S.ml)+' L</b> <span class="wsub">of '+litres(S.goal)+' L</span></span>'+(n?'<button type="button" class="btn btn--neutral btn--s" data-act="w.plan|'+i+'" aria-label="Drank the '+tm(n.t)+' drink, '+n.ml+' ml">'+tm(n.t)+' · Drank it</button>':'<span class="wsub">Plan done</span>')+'</div>'}
function btnRow(){return '<div class="wrow2 nowrap">'+S.btn.map(function(b){return '<button type="button" class="btn btn--secondary btn--s" style="flex:1;flex-direction:column;gap:0;line-height:1.1;padding:0 var(--space-2)" data-act="w.add|'+b[1]+'|'+b[0]+'" aria-label="'+b[0]+', '+b[1]+' ml"><span>'+b[0]+'</span><small style="font-weight:var(--font-weight-medium);font-size:var(--type-footnote-size)">'+b[1]+' ml</small></button>'}).join('')+ibtn('w.custom','plus','Custom amount')+'</div>'}
function paceLine(){return '<p class="wsub">'+paceTxt()+' · '+streakN()+'-day streak</p>'}
function planRow(){var n=nextP();return '<div class="wl"><span class="t"><button type="button" class="wbtnline" data-act="w.planopen" aria-label="Plan, '+doneN()+' of '+S.plan.length+' drinks. Open today\'s plan">Plan · '+doneN()+' of '+S.plan.length+' drinks '+ic('chevron-right','icon--s chev')+'<small>'+(n?'Next '+tm(n.t)+' · '+n.ml+' ml'+(n.sn?' · snoozed':''):'Nothing left to drink')+'</small></button></span>'+(n?ibtn('w.snooze','clock','Snooze the next drink 15 minutes')+ibtn('w.skip','x','Skip the next drink'):'')+ibtn('w.bell',S.remind?'bell':'bell-off',S.remind?'Reminders on':'Reminders off','',S.remind)+'</div>'}
function last7(){var a=S.h.slice(-6).concat([pct()]);return a}
function bars7(){var a=last7(),L=['T','W','T','F','S','S','M'];return '<button type="button" class="bars7btn" data-act="w.days" aria-label="Last 7 days, percent of goal: '+a.join(', ')+'. Open the last 30 days"><span class="bars7" aria-hidden="true">'+a.map(function(v){return '<span'+(v<100?' class="off"':'')+' style="height:'+Math.max(8,Math.min(100,v))+'%"></span>'}).join('')+'</span><span class="lbls" aria-hidden="true">'+L.map(function(l){return '<span>'+l+'</span>'}).join('')+'</span></button>'}
function footRow(){return '<div class="wrow2">'+btn('w.auto','Auto-plan','btn--neutral','wand-sparkles','Auto-plan the rest of the day')+(S.log.length?btn('w.undo','Undo','btn--plain',null,'Undo the last drink'):'')+'</div>'}
function planList(){return S.plan.map(function(p,i){var nx=i===nextI();return '<div class="wl'+(p.st==='done'?' past':p.st==='skip'?' past':nx?' now':'')+'">'+tk('w.ptick|'+i,p.st==='done',(p.st==='done'?'Not drunk: ':'Drank: ')+tm(p.t)+', '+p.ml+' ml')+'<span class="t">'+tm(p.t)+' · '+p.ml+' ml<small>'+(p.st==='done'?'Drunk':p.st==='skip'?'Skipped':nx?'Next'+(p.sn?' · snoozed':''):'Planned')+'</small></span></div>'}).join('')}
/* the 30-day chart (sheet and Wide) */
function days30(off){var all=S.h.concat([pct()]),end=all.length-off*30,st=Math.max(0,end-30);return {v:all.slice(st,end),st:st,end:end,all:all}}
function dlabel(idx,all){var d=new Date(2026,11,14-(all-1-idx));return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()]+' '+d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]}
function dshort(idx,all){var d=new Date(2026,11,14-(all-1-idx));return d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]}
function chart30(compact){var D=days30(S.off),n=D.all.length,max=125,h=compact?96:120,sel=S.sel>=D.st&&S.sel<D.end?S.sel:D.end-1;
  var at=D.v.filter(function(v){return v>=100}).length,avg=Math.round(D.v.reduce(function(a,b){return a+b},0)/D.v.length*S.goal/100/10)/100,best=0,run=0;D.v.forEach(function(v){run=v>=100?run+1:0;best=Math.max(best,run)});
  var sv=D.all[sel];
  return '<div class="chart30"><div class="nav">'+ibtn('w.dnav|1','chevron-left','Earlier 30 days','',null).replace('<button','<button'+(D.st<=0?' disabled':''))+'<b>'+dshort(D.st,n)+' – '+dshort(D.end-1,n)+'</b>'+ibtn('w.dnav|-1','chevron-right','Later 30 days','',null).replace('<button','<button'+(S.off<=0?' disabled':''))+'</div>'+
   '<div class="bars" style="height:'+h+'px" role="slider" tabindex="0" data-scrub="'+D.st+'|'+D.v.length+'" aria-label="Day in the chart. Tap a bar, or use the arrow keys" aria-valuemin="'+D.st+'" aria-valuemax="'+(D.end-1)+'" aria-valuenow="'+sel+'" aria-valuetext="'+dlabel(sel,n)+', '+D.all[sel]+' % of goal"><span class="goal" style="bottom:'+(100/max*100).toFixed(1)+'%"><span>Goal</span></span>'+D.v.map(function(v,k){var i=D.st+k;return '<span class="bb'+(v<100?' off':'')+(i===sel?' on':'')+'" aria-hidden="true"><i style="height:'+(Math.min(max,v)/max*100).toFixed(1)+'%"></i></span>'}).join('')+'</div>'+
   '<div class="axis" aria-hidden="true"><span>'+dshort(D.st,n)+'</span><span>'+dshort(D.st+Math.floor(D.v.length/2),n)+'</span><span>'+(S.off?dshort(D.end-1,n):'Today')+'</span></div>'+
   '<p class="t-subhead" aria-live="polite"><b>'+(sel===n-1?'Today':dlabel(sel,n))+'</b> · '+litres(sv*S.goal/100)+' L · '+sv+' % of goal</p>'+
   (compact?'<p class="wsub">Average '+avg+' L · at goal '+at+' of '+D.v.length+' days · longest streak '+best+' days</p>':'<div class="stats3">'+statsInner()+'</div>')+'</div>'}
function statsInner(){var D=days30(S.off),at=D.v.filter(function(v){return v>=100}).length,avg=Math.round(D.v.reduce(function(a,b){return a+b},0)/D.v.length*S.goal/100/10)/100,best=0,run=0;D.v.forEach(function(v){run=v>=100?run+1:0;best=Math.max(best,run)});return '<div><b>'+avg+' L</b><span>a day</span></div><div><b>'+at+' / '+D.v.length+'</b><span>at goal</span></div><div><b>'+best+' days</b><span>best streak</span></div>'}
function upcoming(){var l=S.plan.map(function(p,i){return [p,i]}).filter(function(x){return !x[0].st}).slice(1);if(!l.length)return '';return xr('<p class="wsec">Later today</p>')+l.map(function(x){var p=x[0],i=x[1];return xr('<div class="wl">'+tk('w.ptick|'+i,false,'Drank: '+tm(p.t)+', '+p.ml+' ml')+'<span class="t">'+tm(p.t)+' · '+p.ml+' ml<small>Planned</small></span></div>')}).join('')}
APP.W={
 S:function(){var lk=look(),g=Math.round(S.ml/250),segs='<div class="t-segs" aria-hidden="true">'+Array.apply(null,Array(10)).map(function(_,i){return '<i'+(i<g?' class="f"':'')+'></i>'}).join('')+'</div>',nx=nextP(),bt=btn('w.add|250|Glass',lk==='almanac'?'Add a glass':'Add 250 ml','btn--secondary');
  if(lk==='daylight')return tileMeter(S.ml/S.goal,litres(S.ml)+' L','of '+litres(S.goal)+' L')+'<div class="wfoot">'+bt+'</div>';
  return (lk==='almanac'?tileNum(litres(S.ml),'litres of '+litres(S.goal))+segs:tileNum(litres(S.ml),'of '+litres(S.goal)+' L')+segs+'<p class="wsub">'+(nx?'Next at '+tm(nx.t):'Goal reached')+'</p>')+'<div class="wfoot">'+bt+'</div>'},
 M:function(){return topRow()+btnRow()},
 L:function(){return topRow()+btnRow()+paceLine()+planRow()+bars7()+footRow()},
 W:function(){return '<div class="wsplit"><div>'+topRow()+btnRow()+paceLine()+planRow()+footRow()+upcoming()+'</div><div>'+chart30(true)+'</div></div>'},
 T:function(){return topRow()+btnRow()+paceLine()+'<p class="wsec">Today\'s plan</p>'+planList()+'<div class="wl">'+(nextP()?ibtn('w.snooze','clock','Snooze the next drink 15 minutes')+ibtn('w.skip','x','Skip the next drink'):'')+ibtn('w.bell',S.remind?'bell':'bell-off',S.remind?'Reminders on':'Reminders off','',S.remind)+'<span class="t"></span>'+btn('w.planopen','Plan a drink','btn--plain','plus')+'</div><p class="wsec">This week</p>'+bars7()+footRow()+xr('<div class="stats3">'+statsInner()+'</div>')}};
APP.neighbour=function(st){var lk=look(),b=btn('note|Opens Add spending in Budget','Add spending','btn--secondary'),left='$'+S.nb.toLocaleString('en-US');
  var body=lk==='daylight'?tileMeter(1012/2400,left,'left')+'<div class="wfoot">'+b+'</div>':lk==='almanac'?tileNum(left,'left of $2,400')+tbar(1012/2400)+'<div class="wfoot">'+b+'</div>':tileNum(left,'left')+tbar(1012/2400)+'<p class="wsub">On pace</p><div class="wfoot">'+b+'</div>';
  return '<section class="widget widget--S" data-app="budget" aria-label="Budget widget, size S (small)"'+st+'><a class="widget-head" href="#budget" data-act="note|Opens Budget">'+ic('wallet','icon--s')+'<span>Budget</span>'+ic('chevron-right','icon--s chev')+'</a><div class="widget-body">'+body+'</div></section>'};

/* ---------- sheets ---------- */
APP.draft={custom:function(){return {ml:S.lastCustom||150}},plan:function(){var last=S.plan.length?S.plan[S.plan.length-1].t:S.now,free=Math.max(S.now+30,0);var t=Math.ceil(free/30)*30;while(S.plan.some(function(p){return p.t===t}))t+=30;return {t:tm(Math.min(t,1410)),ml:'250'}}};
APP.sheets={
 custom:function(){var d=UI.draft,v=+d.ml||0;return {title:'Custom amount',sub:litres(S.ml)+' L of '+litres(S.goal)+' L so far',
   body:'<div class="stepline">'+ibtn('w.cstep|-50','minus','50 ml less')+'<p class="big-ml" aria-live="polite">'+v+'<small>ml</small></p>'+ibtn('w.cstep|50','plus','50 ml more')+'</div>'+chips('Sizes',[['100','100 ml'],['150','150 ml'],['200','200 ml'],['330','330 ml'],['750','750 ml']],String(v),'w.cset')+'<p class="wsub" style="text-align:center">After this: '+litres(S.ml+v)+' L, '+Math.min(999,Math.round((S.ml+v)/S.goal*100))+' % of today\'s goal</p>',
   foot:'<button type="button" class="btn btn--primary" data-act="w.clog"'+(v>0?'':' disabled')+'>'+ic('check','icon--s')+'Log '+v+' ml</button>'}},
 plan:function(){var d=UI.draft;return {title:'Today\'s plan',sub:doneN()+' of '+S.plan.length+' drinks · '+paceTxt(),
   body:'<div class="slist">'+S.plan.map(function(p,i){var nx=i===nextI();return '<div class="wl'+(p.st==='done'?' past':p.st==='skip'?' past':nx?' now':'')+'">'+tk('w.ptick|'+i,p.st==='done',(p.st==='done'?'Not drunk: ':'Drank: ')+tm(p.t)+', '+p.ml+' ml')+'<span class="t">'+tm(p.t)+' · '+p.ml+' ml<small>'+(p.st==='done'?'Drunk':p.st==='skip'?'Skipped':nx?'Next'+(p.sn?' · snoozed':''):'Planned')+'</small></span>'+(nx?ibtn('w.snooze','clock','Snooze '+tm(p.t)+' 15 minutes')+ibtn('w.skip','x','Skip '+tm(p.t)):'')+ibtn('w.rm|'+i,'trash-2','Remove '+tm(p.t)+' from the plan')+'</div>'}).join('')+'</div>'+
    '<div class="frow"><span class="lab">Plan a drink</span><input class="input timein" type="time" aria-label="Time" data-bind="t" value="'+esc(d.t)+'" step="900">'+seg('Amount',[['250','250 ml'],['300','300 ml'],['500','500 ml']],d.ml,'w.pml','seg--block')+''+btn('w.addplan','Add to plan','btn--primary','plus')+'</div>'+
    '<div class="wrow2">'+btn('w.auto','Auto-plan the rest of the day','btn--secondary','wand-sparkles')+'</div>'+
    '<ul class="list" role="list"><li><label class="row"><span class="row-text"><span class="row-title">Reminders</span><span class="row-sub">A nudge at each planned time</span></span><input type="checkbox" class="toggle" role="switch" data-chg="w.bellset"'+(S.remind?' checked':'')+'></label></li></ul>'}},
 days:function(){return {title:'Last 30 days',sub:streakN()+'-day streak · goal '+litres(S.goal)+' L',body:chart30(false)+'<p class="wsub">Goal, units and drink sizes are set in the Water settings.</p>'}}};
APP.prep=function(t){if(t==='days'){S.off=0;S.sel=-1}};

/* ---------- actions ---------- */
A['w.add']=function(a){var p=a.split('|'),v=+p[0];S.ml+=v;S.log.push({ml:v,plan:-1});return (p[1]||'Drink')+' logged · '+v+' ml'};
A['w.plan']=function(i){var p=S.plan[+i];if(!p||p.st==='done')return false;p.st='done';S.ml+=p.ml;S.log.push({ml:p.ml,plan:+i});return tm(p.t)+' drink logged · '+p.ml+' ml'};
A['w.ptick']=function(i){var p=S.plan[+i];if(p.st==='done'){p.st='';S.ml-=p.ml;S.log=S.log.filter(function(l){return l.plan!==+i});return tm(p.t)+' drink unticked'}p.st='done';S.ml+=p.ml;S.log.push({ml:p.ml,plan:+i});return tm(p.t)+' drink logged · '+p.ml+' ml'};
A['w.undo']=function(){var l=S.log.pop();if(!l)return false;S.ml-=l.ml;if(l.plan>=0)S.plan[l.plan].st='';return 'Last drink removed · '+l.ml+' ml'};
A['w.snooze']=function(){var p=nextP();if(!p)return false;p.t+=15;p.sn++;return 'Next drink moved to '+tm(p.t)};
A['w.skip']=function(){var p=nextP();if(!p)return false;p.st='skip';return tm(p.t)+' drink skipped'};
A['w.bell']=function(){S.remind=!S.remind;return S.remind?'Reminders on':'Reminders off'};
A['w.bellset']=function(v){S.remind=!!v;return S.remind?'Reminders on':'Reminders off'};
A['w.auto']=function(){var done=S.plan.filter(function(p){return p.st==='done'}),left=Math.max(0,S.goal-S.ml),t0=Math.ceil((S.now+20)/30)*30,span=Math.max(60,S.end-t0),n=Math.max(1,Math.round(left/400)),each=Math.max(250,Math.round(left/n/50)*50);
  var np=[];for(var k=0;k<n;k++)np.push({t:n>1?t0+Math.round(span*k/(n-1)/30)*30:t0,ml:each,st:'',sn:0});S.plan=done.concat(np);S.log.forEach(function(l){l.plan=-1});return left?'Rest of the day planned: '+n+' drink'+(n>1?'s':'')+' of '+each+' ml':'Goal reached, nothing left to plan'};
A['w.custom']=function(){openSheet('custom');return 0};
A['w.cstep']=function(d){UI.draft.ml=Math.max(0,Math.min(2000,(+UI.draft.ml||0)+(+d)));return 0};
A['w.cset']=function(v){UI.draft.ml=+v;return 0};
A['w.clog']=function(){var v=+UI.draft.ml||0;if(!v)return false;S.ml+=v;S.lastCustom=v;S.log.push({ml:v,plan:-1});return {close:true,msg:v+' ml logged'}};
A['w.planopen']=function(){openSheet('plan');return 0};
A['w.pml']=function(v){UI.draft.ml=v;return 0};
A['w.addplan']=function(){var d=UI.draft,t=tmin(d.t||'');if(!d.t||isNaN(t)){toast('Pick a time first');return false}var p={t:t,ml:+d.ml||250,st:'',sn:0};S.plan.push(p);S.plan.sort(function(a,b){return a.t-b.t});S.log.forEach(function(l){l.plan=-1});UI.draft=APP.draft.plan();return 'Planned '+p.ml+' ml at '+tm(t)};
A['w.rm']=function(i){var p=S.plan.splice(+i,1)[0];if(p&&p.st==='done'){}S.log.forEach(function(l){l.plan=-1});return tm(p.t)+' removed from the plan'};
A['w.days']=function(){S.off=0;S.sel=-1;openSheet('days');return 0};
A['w.dnav']=function(d){var D=days30(S.off);if(+d>0&&D.st<=0)return false;S.off=Math.max(0,S.off+(+d));S.sel=-1;return 0};
A['w.dsel']=function(i){S.sel=+i;return 0};
APP.jobs=[
 ['Log a drink with a named button','Daily · WID-147','S: Add 250 ml. M, L, Wide, Tall: Glass, Bottle, Mug','1'],
 ['Log a custom amount','Daily · WID-148','M, L, Wide, Tall: + next to the drink buttons opens Custom amount (remembers the last size): Log','2'],
 ['Mark a planned drink drunk','Daily · WID-149','M, L, Wide, Tall: "12:30 · Drank it"; Tall and the plan sheet: tick the drink','1'],
 ['Plan a drink at a time','Weekly · WID-149','L, Wide: tap the Plan line; Tall: Plan a drink. Plan sheet: time (next free half hour), size, Add to plan','2'],
 ['Snooze or skip a planned drink','Daily · WID-151','L, Wide, Tall: clock (15 minutes) and × next to the plan; the plan sheet too','1'],
 ['Untick a planned drink; undo the last drink','Daily · WID-151, 152','Toast Undo after every drink; L, Wide, Tall: Undo; Tall and the plan sheet: tick again to untick','1'],
 ['Auto-plan the day','Weekly · WID-150','L, Wide, Tall: Auto-plan; the plan sheet too','1'],
 ['Reminders on or off','Weekly · WID-154','L, Wide, Tall: the bell; the plan sheet: Reminders switch','1'],
 ['See pace and streak','Daily · WID-166, 170','L, Wide, Tall: "150 ml ahead of pace · 6-day streak"; S: next drink time','0'],
 ['See the last 30 days','Weekly · WID-153','Wide: the 30-day chart with Back and Next in the widget. L, Tall: tap the 7-day bars for the Last 30 days sheet','0–1']];

/* the chart is one large target: tap anywhere on it to pick that day; arrow keys step a day */
document.addEventListener('click',function(e){var c=e.target.closest('[data-scrub]');if(!c)return;var p=c.getAttribute('data-scrub').split('|'),r=c.getBoundingClientRect(),k=Math.max(0,Math.min(+p[1]-1,Math.floor((e.clientX-r.left)/r.width*(+p[1]))));S.sel=(+p[0])+k;render();var n=$('[data-scrub]');if(n)n.focus({preventScroll:true})});
document.addEventListener('keydown',function(e){var c=e.target.closest&&e.target.closest('[data-scrub]');if(!c||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;e.preventDefault();var p=c.getAttribute('data-scrub').split('|'),lo=+p[0],hi=lo+(+p[1])-1,cur=+c.getAttribute('aria-valuenow');S.sel=Math.max(lo,Math.min(hi,cur+(e.key==='ArrowLeft'?-1:1)));render();var n=$('[data-scrub]');if(n)n.focus({preventScroll:true})});
