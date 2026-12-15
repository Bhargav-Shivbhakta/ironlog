/* ---------- Pledge: all pledges in one widget (S / M / L / Wide / Tall) and its sheets. Sample data only (Alex). ---------- */
var APP={key:'pledge',name:'Pledge',icon:'flag',clock:'20:40',date:'Sunday, 13 December',lapH:1080};
UI.sel='p1';
var WD=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],WDL=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'],MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
APP.fresh=function(){function L(a){var o={};a.forEach(function(i){o[i]=1});return o}function R(n,skip){var a=[];for(var i=0;i<n;i++)if(skip.indexOf(i)<0)a.push(i);return a}
  return {list:[
    {id:'p1',n:'No sugar after 8 pm',why:'Sleep better and wake up clear-headed.',kind:'self',sched:'daily',len:21,t:12,miss:2,prize:'Movie night',log:L(R(12,[0]))},
    {id:'p2',n:'10-minute stretch',why:'Less stiff after long days at the desk.',kind:'self',sched:'daily',len:30,t:7,miss:3,prize:'Yoga class with Sam',log:L(R(7,[3]))},
    {id:'p3',n:'Skin routine every day',why:'Give the new routine a fair test.',kind:'linked',src:'Skin',srcT:'any routine step',at:'7:42',sched:'daily',len:14,t:5,miss:1,prize:'Face mask night',log:L(R(6,[]))},
    {id:'p4',n:'Read 20 minutes',why:'Finish the book club book before January.',kind:'self',sched:'weekdays',len:28,t:20,miss:2,prize:'A new book',log:null},
    {id:'p5',n:'Drink 2 litres a day',why:'Fewer afternoon headaches.',kind:'linked',src:'Water',srcT:'2 L water goal',sched:'daily',len:14,t:14,miss:1,prize:'Spa afternoon',log:L(R(14,[6]))},
    {id:'p6',n:'Up by 7:00',why:'Mornings for myself before work.',kind:'self',sched:'daily',len:30,t:10,miss:3,prize:'Weekend brunch',log:L([0,1,3,5,6,8])},
    {id:'p7',n:'Walk 8,000 steps',why:'',kind:'linked',src:'Training',srcT:'steps',sched:'daily',len:21,t:40,miss:2,prize:'Concert tickets',log:L(R(21,[4])),claimed:true}].map(function(p){
      if(p.id==='p4'){var o={};for(var i=0;i<20;i++){if(isDueDay(p,i)&&i!==17)o[i]=1}p.log=o}return p})}};
APP.restore=function(){};
function P_(){return APP.S.list}
function byId(id){return P_().filter(function(p){return p.id===id})[0]}
/* day i of a pledge falls on today + (i - t); today is Sunday (index 6 from Monday) */
function dow(p,i){return ((6+(i-p.t))%7+7)%7}
function isDueDay(p,i){return p.sched==='weekdays'?dow(p,i)<5:true}
function dateOf(p,i){var d=new Date(2026,11,13+(i-p.t));return d}
function dname(p,i){var d=dateOf(p,i);return WDL[(d.getDay()+6)%7]+' '+d.getDate()+' '+MON[d.getMonth()]}
function calc(p){var t=p.t,done=0,missed=0,due=0;for(var i=0;i<p.len;i++){if(!isDueDay(p,i))continue;due++;if(p.log[i])done++;else if(i<t)missed++}
  var target=due-p.miss,need=Math.max(0,target-done),failed=missed>p.miss,fin=t>=p.len,kept=need===0&&!failed;
  var st=0,i=Math.min(t,p.len-1);if(!p.log[i]||!isDueDay(p,i))i--;for(;i>=0;i--){if(!isDueDay(p,i))continue;if(p.log[i])st++;else break}
  var todayDue=!fin&&t<p.len&&isDueDay(p,t);
  return {done:done,missed:missed,due:due,target:target,need:need,failed:failed,fin:fin,kept:kept,streak:st,left:Math.max(0,p.len-t),todayDue:todayDue,today:!!p.log[t],day:Math.min(t+1,p.len),
    status:p.claimed?'earned':failed?'failed':kept&&(fin||need===0)?'kept':'active'}}
function active(){return P_().filter(function(p){var c=calc(p);return c.status==='active'})}
function dueToday(){return active().filter(function(p){return calc(p).todayDue})}
function keptToday(){return dueToday().filter(function(p){return calc(p).today})}
function nextSelf(){return dueToday().filter(function(p){return p.kind==='self'&&!calc(p).today})[0]}
function bestStreak(){return Math.max.apply(null,active().map(function(p){return calc(p).streak}).concat([0]))}
function tileNum(big,small){return look()==='almanac'?'<div class="t-num">'+big+'<small>'+small+'</small></div>':'<div class="t-big">'+big+'<small>'+small+'</small></div>'}
function checkBtn(p,cls){var c=calc(p);if(c.today)return '<button type="button" class="btn btn--neutral btn--s'+(cls?' '+cls:'')+'" data-act="pl.check|'+p.id+'" aria-label="Checked in today for '+esc(p.n)+'. Tap to undo">'+ic('check','icon--s')+'<span>Checked in</span></button>';return btn('pl.check|'+p.id,'Check in','btn--primary'+(cls?' '+cls:''),'check',' aria-label="Check in today: '+esc(p.n)+'"')}
function subOf(p,short){var c=calc(p);
  if(p.kind==='linked'&&c.todayDue)return c.today?'Ticked itself from '+p.src+(p.at?' at '+p.at:''):'Ticks itself from '+p.src+' · '+p.srcT;
  if(!c.todayDue&&c.status==='active')return 'Rest day · weekdays only · '+c.streak+'-day streak';
  return c.streak+'-day streak · '+(short?c.left+' days left':c.left+' days left · '+c.need+' more for '+p.prize)}
/* one pledge row: check-in tick (or the linked mark), name and progress (tap for the ticket) */
function prow(p,o){o=o||{};var c=calc(p),lead;
  if(p.kind==='linked')lead='<span class="ico-auto" role="img" aria-label="'+(c.today?'Ticked itself today':'Ticks itself')+'">'+ic(c.today?'circle-check':'zap')+'</span>';
  else lead=tk('pl.check|'+p.id,c.today,(c.today?'Undo check-in: ':'Check in: ')+p.n,!c.todayDue);
  return '<div class="wl'+(c.today?' done-ok':'')+(c.todayDue?'':' off')+'"'+(o.drop?' data-drop="'+o.drop+'"':'')+'>'+lead+'<button type="button" class="tn" data-act="'+(o.sel?'pl.sel|':'sheet|ticket~')+p.id+'"'+(o.sel&&UI.sel===p.id?' aria-current="true"':'')+'><span class="tt">'+esc(p.n)+'</span><small>'+subOf(p,o.short)+'</small></button>'+(o.stamps?'':(o.chev?ic('chevron-right','icon--s chev'):''))+'</div>'+(o.stamps?stamps(p,o.drop):'')}
/* this week's stamps (Mon to Sun): tap a past day to tick or untick it (self-ticked pledges only) */
function stamps(p,drop,big){var c=calc(p),h='';for(var k=0;k<7;k++){var i=p.t-6+k,cls='',lab=WD[k],dis=false,state;
    if(i<0||i>=p.len){cls='none';dis=true;state='not in this pledge'}else if(!isDueDay(p,i)){cls='rest';dis=true;state='rest day'}else if(p.log[i]){cls='on';state='kept'}else if(i<p.t){cls='miss';state='missed'}else{cls='open';state='not yet'}
    if(i===p.t)cls+=' today';if(p.kind==='linked')dis=true;
    h+='<button type="button" class="stamp '+cls+'" data-act="pl.day|'+p.id+'~'+i+'"'+(dis?' disabled':'')+' aria-label="'+WDL[k]+(i===p.t?', today':'')+': '+state+(dis?'':'. Tap to '+(p.log[i]?'untick':'tick'))+'"><span>'+(cls.indexOf('on')===0?ic('check'):cls.indexOf('miss')===0?ic('x'):lab.charAt(0))+'</span></button>'}
  return '<div class="stamps2'+(big?' stamps2--big':'')+'" role="group" aria-label="This week for '+esc(p.n)+'"'+(drop?' data-drop="'+drop+'"':'')+'>'+h+'</div>'}
function moments(dropBase){var out='';P_().forEach(function(p){var c=calc(p);
  if(c.status==='kept')out+='<div class="moment"'+(dropBase?' data-drop="'+(dropBase+2)+'"':'')+'>'+ic('gift')+'<button type="button" class="mt mt-btn" data-act="sheet|ticket~'+p.id+'"><b>'+esc(p.n)+' is kept</b><small>Your prize: '+esc(p.prize)+'</small></button>'+btn('pl.claim|'+p.id,'Claim','btn--primary')+'</div>';
  if(c.status==='failed')out+='<div class="moment moment--plain"'+(dropBase?' data-drop="'+dropBase+'"':'')+'>'+ic('rotate-ccw')+'<button type="button" class="mt mt-btn" data-act="sheet|ticket~'+p.id+'"><b>'+esc(p.n)+' · '+c.missed+' missed</b><small>'+p.miss+' misses were allowed</small></button>'+btn('pl.restart|'+p.id,'Start over','btn--secondary')+'</div>'});return out}
function order(){var a=active();return a.slice().sort(function(x,y){var X=calc(x),Y=calc(y);var rx=(X.todayDue?0:2)+(X.today||x.kind==='linked'?1:0),ry=(Y.todayDue?0:2)+(Y.today||y.kind==='linked'?1:0);return rx-ry})}
function summary(){var d=dueToday(),k=keptToday();return '<div class="sumline"><span class="grow">'+(k.length===d.length&&d.length?'<b>Every pledge kept today</b>':'<b>'+k.length+' of '+d.length+'</b> kept today')+'</span><span class="pill" aria-label="Best streak '+bestStreak()+' days">'+ic('flame')+bestStreak()+'</span></div>'}
/* ticket preview inside Wide */
function ticketMini(p){var c=calc(p);return '<div class="tk-mini"><div class="wrow"><div class="grow"><p class="tk-t">'+esc(p.n)+'</p><p class="wsub">Day '+c.day+' of '+p.len+' · '+(p.kind==='linked'?'ticks itself from '+p.src:'I tick it')+'</p></div>'+(p.kind==='self'&&c.todayDue?checkBtn(p):'')+'</div>'+stamps(p,0,true)+
  '<div class="kv" style="--n:3"><div><small>Streak</small><b>'+c.streak+'</b></div><div><small>Missed</small><b>'+c.missed+' of '+p.miss+'</b></div><div><small>Days left</small><b>'+c.left+'</b></div></div>'+prize(p)+'</div>'}
function prize(p){var c=calc(p),v=Math.min(1,c.done/Math.max(1,c.target));return '<div class="prize">'+ic('gift')+'<div class="grow"><div class="meter-top"><b>'+esc(p.prize)+'</b><span>'+(c.need?c.need+' more tick'+(c.need>1?'s':''):'Earned')+'</span></div><div class="t-bar"><i style="width:'+Math.round(v*100)+'%"></i></div></div></div>'}
APP.board=function(L){var w=function(s,o){return widget(s,body(s,o.v2),o)};
  if(!L)return '<div class="wgrid-wrap"><div class="wgrid">'+w('S',{v:'one pledge',v2:'one'})+w('S',{v:'all pledges',v2:'all'})+w('M',{})+w('L',{})+'</div></div>';
  return '<div class="wgrid-wrap"><div class="wgrid">'+w('W',{style:'grid-column:1/span 8;grid-row:1/span 4'})+w('T',{style:'grid-column:9/span 4;grid-row:1/span 8'})+w('L',{style:'grid-column:1/span 4;grid-row:5/span 4'})+w('M',{style:'grid-column:5/span 4;grid-row:5/span 2'})+w('S',{v:'one pledge',v2:'one',style:'grid-column:5/span 2;grid-row:7/span 2'})+w('S',{v:'all pledges',v2:'all',style:'grid-column:7/span 2;grid-row:7/span 2'})+'</div></div>'};
function body(size,v){var p1=byId('p1');
  if(size==='S'&&v==='one'){var c=calc(p1);if(c.status!=='active')return tileNum(c.status==='kept'?'Kept':'—','')+'<p class="wsub">'+esc(p1.n)+'</p><div class="wfoot">'+btn('sheet|ticket~p1','Open','btn--secondary')+'</div>';
    return tileNum(c.streak,'day streak')+'<p class="wsub" data-drop="1">'+esc(p1.n)+'</p><div class="wfoot">'+checkBtn(p1)+'</div>'}
  if(size==='S'){var d=dueToday(),k=keptToday(),nx=nextSelf();
    return tileNum(k.length+' of '+d.length,'kept')+'<div class="t-segs" aria-hidden="true" data-drop="2">'+d.map(function(p){return '<i class="'+(calc(p).today?'f':'')+'"></i>'}).join('')+'</div><p class="wsub" data-drop="1">'+(nx?'Next: '+esc(nx.n):'All kept today')+'</p><div class="wfoot">'+(nx?btn('pl.check|'+nx.id,'Check in','btn--primary','check',' aria-label="Check in today: '+esc(nx.n)+'"'):btn('sheet|all','All pledges','btn--secondary'))+'</div>'}
  var rows=order();
  if(size==='M'){var due=rows.filter(function(p){var c=calc(p);return c.todayDue&&!c.today&&p.kind==='self'});var show=(due.length?due:rows).slice(0,2);
    return '<button type="button" class="linkline sumbtn" data-act="sheet|all" aria-label="All pledges">'+summary().replace('<div class="sumline">','<span class="sumline grow">').replace(/<\/div>$/,'</span>')+ic('chevron-right','chev')+'</button>'+show.map(function(p,i){return prow(p,{short:true,drop:i?1:null})}).join('')}
  if(size==='L')return '<button type="button" class="linkline sumbtn" data-act="sheet|all" aria-label="All pledges">'+summary().replace('<div class="sumline">','<span class="sumline grow">').replace(/<\/div>$/,'</span>')+ic('chevron-right','chev')+'</button>'+rows.map(function(p,i){var c=calc(p);return prow(p,{short:true,drop:!c.todayDue?2:null})}).join('')+'<div class="wfoot wfoot--col">'+moments(1)+'</div>';
  if(size==='W'){var sel=byId(UI.sel)||rows[0];
    return '<div class="wcols"><div class="wcol">'+'<button type="button" class="linkline sumbtn" data-act="sheet|all" aria-label="All pledges">'+summary().replace('<div class="sumline">','<span class="sumline grow">').replace(/<\/div>$/,'</span>')+ic('chevron-right','chev')+'</button>'+rows.map(function(p){return prow(p,{short:true,sel:true})}).join('')+'<div class="wcol-foot">'+moments(1)+'</div></div><div class="wcol wcol--side">'+ticketMini(sel)+'</div></div>'}
  if(size==='T')return '<button type="button" class="linkline sumbtn" data-act="sheet|all" aria-label="All pledges">'+summary().replace('<div class="sumline">','<span class="sumline grow">').replace(/<\/div>$/,'</span>')+ic('chevron-right','chev')+'</button>'+rows.map(function(p){return '<div class="tp">'+prow(p,{short:true,stamps:true})+'</div>'}).join('')+'<div class="wfoot wfoot--col">'+moments(1)+'</div>'}
/* ---------- sheets ---------- */
function bigCal(p){var c=calc(p),first=dow(p,0),h='<div class="cal-h">'+WD.map(function(x){return '<span>'+x.charAt(0)+'</span>'}).join('')+'</div><div class="cal-g">';for(var k=0;k<first;k++)h+='<span class="pad"></span>';
  for(var i=0;i<p.len;i++){var d=dateOf(p,i),cls,state,dis=p.kind==='linked'||i>p.t;if(!isDueDay(p,i)){cls='rest';state='rest day';dis=true}else if(p.log[i]){cls='on';state='kept'}else if(i<p.t){cls='miss';state='missed'}else if(i===p.t){cls='open';state='not yet'}else{cls='fut';state='to come'}if(i===p.t)cls+=' today';
    h+='<button type="button" class="cday '+cls+'" data-act="pl.day|'+p.id+'~'+i+'"'+(dis?' disabled':'')+' aria-label="'+dname(p,i)+': '+state+'"><span>'+d.getDate()+'</span></button>'}
  return '<div class="cal" role="group" aria-label="Every day of the pledge">'+h+'</div></div>'}
APP.sheet=function(sh){
  if(sh.type==='ticket'){var p=byId(sh.arg);if(!p)return null;var c=calc(p);
    var st={active:'<span class="pill">Active · day '+c.day+' of '+p.len+'</span>',kept:'<span class="pill pill--good">Kept</span>',failed:'<span class="pill pill--bad">Too many misses</span>',earned:'<span class="pill pill--good">Prize claimed</span>'}[c.status];
    var foot=c.status==='kept'?'<button type="button" class="btn btn--primary btn--block" data-act="pl.claim|'+p.id+'">'+ic('gift','icon--s')+'<span>Claim '+esc(p.prize)+'</span></button>'
      :c.status==='failed'||c.status==='earned'?'<button type="button" class="btn btn--primary btn--block" data-act="pl.restart|'+p.id+'">'+ic('rotate-ccw','icon--s')+'<span>Start over today</span></button>'
      :p.kind==='self'&&c.todayDue?(c.today?'<button type="button" class="btn btn--neutral btn--block" data-act="pl.check|'+p.id+'">'+ic('check','icon--s')+'<span>Checked in today · tap to undo</span></button>':'<button type="button" class="btn btn--primary btn--block" data-act="pl.check|'+p.id+'">'+ic('check','icon--s')+'<span>Check in today</span></button>')
      :'';
    return {title:esc(p.n),sub:p.kind==='linked'?'Ticks itself from '+p.src+' · '+p.srcT:(p.sched==='weekdays'?'I tick it · weekdays':'I tick it · every day'),body:
      '<div class="wrow">'+st+(p.why?'<p class="why grow">“'+esc(p.why)+'”</p>':'')+'</div>'+
      '<div class="kv"><div><small>Streak</small><b>'+c.streak+'</b><small>days</small></div><div><small>Kept</small><b>'+c.done+'</b><small>of '+c.target+' needed</small></div><div><small>Missed</small><b>'+c.missed+'</b><small>'+p.miss+' allowed</small></div><div><small>Left</small><b>'+c.left+'</b><small>of '+p.len+' days</small></div></div>'+
      prize(p)+
      '<div class="sgroup"><h4>Every day <small>· '+(p.kind==='linked'?'filled in by '+p.src:'tap a past day to tick or untick it')+'</small></h4>'+bigCal(p)+'</div>'+
      (c.status==='kept'?'<p class="prose-2">Kept: you have every tick you need. Claim the prize, then start a new round whenever you like.</p>':'')+
      (c.status==='active'&&!c.todayDue?'<p class="prose-2">Nothing due today: this pledge rests at the weekend.</p>':'')+
      (c.status==='active'?'<div class="btnrow">'+btn('pl.restart|'+p.id,'Start over today','btn--neutral','rotate-ccw')+'</div>':'')+
      '<p class="prose-2">To change the promise, the days, the prize or its photo, open the Pledge app.</p>',foot:foot}}
  if(sh.type==='all'){var d=dueToday(),rest=active().filter(function(p){return !calc(p).todayDue}),fin=P_().filter(function(p){var s=calc(p).status;return s==='kept'||s==='failed'}),earned=P_().filter(function(p){return p.claimed});
    var grp=function(h,list,o){return list.length?'<div class="sgroup"><h4>'+h+'</h4><div class="sbox">'+list.map(function(p){return prow(p,Object.assign({chev:true},o||{}))}).join('')+'</div></div>':''};
    return {title:'All pledges',sub:keptToday().length+' of '+d.length+' kept today · best streak '+bestStreak()+' days',body:
      grp('Due today',d)+grp('Resting today',rest)+(fin.length?'<div class="sgroup"><h4>Finished</h4>'+moments(0)+'</div>':'')+
      (earned.length?'<details class="earned"><summary>Earned ('+earned.length+')'+ic('chevron-down','icon--s')+'</summary><div class="sbox">'+earned.map(function(p){return '<div class="wl"><span class="ico-auto">'+ic('gift')+'</span><button type="button" class="tn" data-act="sheet|ticket~'+p.id+'"><span class="tt">'+esc(p.n)+'</span><small>Claimed: '+esc(p.prize)+'</small></button>'+ic('chevron-right','icon--s chev')+'</div>'}).join('')+'</div></details>':'')+
      '<p class="prose-2">New pledges, templates and edits are in the Pledge app.</p>'}}
  return null};
/* ---------- actions ---------- */
A['pl.check']=function(id){var p=byId(id),c=calc(p);if(p.kind!=='self'||!c.todayDue)return false;if(p.log[p.t]){delete p.log[p.t];return 'Check-in undone · '+esc(p.n)}p.log[p.t]=1;var k=keptToday().length,d=dueToday().length;return 'Checked in · '+calc(p).streak+'-day streak'+(k===d?' · every pledge kept today':'')};
A['pl.day']=function(a){var q=a.split('~'),p=byId(q[0]),i=+q[1];if(p.kind!=='self'||i>p.t||i<0||!isDueDay(p,i))return false;if(p.log[i]){delete p.log[i];return dname(p,i).replace(/ \d.*/,'')+' unticked · '+esc(p.n)}p.log[i]=1;return dname(p,i).replace(/ \d.*/,'')+' ticked · '+esc(p.n)};
A['pl.claim']=function(id){var p=byId(id);p.claimed=true;if(UI.sheet&&UI.sheet.type==='ticket')UI.sheet=null;return 'Claimed. You earned it: '+esc(p.prize)};
A['pl.restart']=function(id){var p=byId(id);p.log={};p.t=0;p.claimed=false;if(p.len<p.t+1)p.len=p.len;return 'Started again today · day 1 of '+p.len};
A['pl.sel']=function(id){UI.sel=id;return false};
/* ---------- page: sheet list and core jobs ---------- */
APP.sheetList=function(){return [['ticket~p1','Pledge ticket','Streak, kept, missed and days left, the prize meter and every day of the pledge: tap a past day to tick or untick it. Check in or undo.'],['ticket~p5','Ticket: kept','A linked pledge that is kept: its days fill in by themselves; Claim the prize.'],['ticket~p6','Ticket: too many misses','Start over today after a failure (or after claiming a prize).'],['all','All pledges','Due today, resting today, finished (Claim, Start over) and the earned pledges folded away.']].map(function(s){return '<div class="sheetcard" data-app="pledge"><h3>'+s[1]+'</h3><p>'+s[2]+'</p>'+btn('demo|'+s[0],'Open in the frame','btn--secondary','chevron-up')+'</div>'}).join('')};
APP.jobs=function(){var J=[
 ['See every active pledge and what is kept today','M: summary and the two still due; L, Tall: every active pledge with its own check-in; All pledges sheet','0','shown'],
 ['Check in today, and undo','S, M, L, Wide, Tall: Check in (button or tick); tap again or the toast’s Undo','1','2 with Undo'],
 ['Tick or untick a past day','Ticket sheet: tap the day (L: tap the pledge, then the day); Wide and Tall: tap this week’s stamp','2','1 on Wide and Tall'],
 ['See progress: streak, misses, days left, ticks needed','Row sub-line (streak, days left); Ticket sheet: kept, missed of allowed, days left, ticks to the prize','0','1 for the full ticket'],
 ['Linked pledges tick themselves','Lightning mark and “Ticks itself from Skin”; its days are read-only','0','shown'],
 ['See the prize','Ticket sheet and Wide: prize meter (“8 more ticks”); kept pledges show it in L','1','0 on Wide'],
 ['Claim the prize when earned','L, Wide, Tall: Claim on the kept pledge; Ticket sheet: Claim','1',''],
 ['Start over after a failure or a finish','Start over on the pledge in L, Wide or Tall when there is room; otherwise the summary line opens All pledges: Start over','2','1 when shown in the widget']];
 return '<div class="jobs-wrap"><table class="jobs"><thead><tr><th>#</th><th>Core job (core-jobs-2.md §10)</th><th>Where from the widget</th><th>Taps from Today</th></tr></thead><tbody>'+J.map(function(j,i){return '<tr><td class="n">'+(i+1)+'</td><td class="job">'+j[0]+'</td><td class="where">'+j[1]+'</td><td class="tap">'+j[2]+(j[3]?'<small>'+j[3]+'</small>':'')+'</td></tr>'}).join('')+'</tbody></table></div><p class="legend">8 of 8 core jobs from the widget; all pledges are in one widget. Daily jobs take 1 tap, weekly jobs at most 2. Every change shows a toast with Undo. Stays in the app (setup and history): new pledge, templates, edit, delete, prize photo, the full earned history.</p>'};
