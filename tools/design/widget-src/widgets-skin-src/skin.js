/* ---------- Skin: widget S / M / L / Wide / Tall and its sheets. Sample data only (Alex), no real routine or health data. ---------- */
var APP={key:'skin',name:'Skin',icon:'sparkles',clock:'21:40',date:'Sunday, 13 December',lapH:1080};
var SECS=['Morning','Shower','Night'],NOW='Night';
var DAYS=['Sunday 13 December','Saturday 12 December','Friday 11 December','Thursday 10 December','Wednesday 9 December','Tuesday 8 December','Monday 7 December'];
UI.sec=NOW;UI.day=0;UI.rsec=NOW;
APP.fresh=function(){
  var st={
    Morning:[['m1','Cleanser','cleanser','1 pump','Massage onto damp skin for 30 seconds, then rinse with lukewarm water and pat dry.'],
             ['m2','Vitamin C serum','vitc','3 drops','Press into dry skin. Give it a minute to sink in before the next layer.',{wait:1}],
             ['m3','Moisturiser','moist','Pea size','Warm between your fingertips and press over face and neck.'],
             ['m4','Sunscreen','spf','Two finger lengths','Last step every morning. Reapply after two hours outdoors.']],
    Shower:[['s1','Body wash','wash','1 pump','Lather between your palms, rinse well.'],
            ['s2','Body scrub','scrub','A palmful','Gentle circles on damp skin; skip any broken skin. Wednesdays and Saturdays.',{freq:'twice'}],
            ['s3','Body lotion','lotion','2 pumps','On towel-dried skin, while it is still a little damp.']],
    Night:[['n1','Cleanser','cleanser','2 pumps','Two rounds: the first lifts sunscreen, the second cleans.'],
           ['n2','Retinol serum','retinol','3 drops','On fully dry skin. Keep away from the eyes and the corners of the nose. Wait two minutes before moisturiser.',{wait:2,freq:'alt'}],
           ['n3','Moisturiser','moist','Pea size','A thin, even layer over face and neck.'],
           ['n4','Lip balm','balm','Thin layer','Optional: it does not count towards a complete day.',{opt:true}]]};
  var steps={};SECS.forEach(function(s){steps[s]=st[s].map(function(x){var o={id:x[0],n:x[1],prod:x[2],a:x[3],how:x[4]};var e=x[5]||{};for(var k in e)o[k]=e[k];return o})});
  var all={};SECS.forEach(function(s){steps[s].forEach(function(x){all[x.id]=1})});
  var log={'0':{m1:1,m2:1,m3:1,m4:1,s1:1,s3:1,n1:1}};for(var d=1;d<=6;d++){var L={};Object.keys(all).forEach(function(k){L[k]=1});if(d%2)delete L.n2;if(d!==1&&d!==4)delete L.s2;delete L.n4;log['-'+d]=L}
  return {steps:steps,log:log,
    prod:{cleanser:['Gentle gel cleanser','150 ml',45],vitc:['Vitamin C serum','30 ml',70],moist:['Barrier moisturiser','50 ml',30],spf:['Sunscreen SPF 50','50 ml',60],wash:['Body wash','400 ml',55],scrub:['Body scrub','200 ml',80],lotion:['Body lotion','250 ml',25],retinol:['Retinol serum','30 ml',12],balm:['Lip balm','10 g',0]},
    sent:{},timer:null,
    track:{'0':{feel:'',pim:2,react:[],note:'',photos:false},'-1':{feel:'Same',pim:2,react:['No reaction'],note:'',photos:false}},
    /* days -27 .. -7, oldest first: complete or not */
    hist:[1,1,0,1,1,1,1,0,1,1,1,1,0,1,1,1,0,1,1,1,1].map(Boolean),
    weekly:{done:false,pim:2,improved:'',unc:''}}};
APP.restore=function(){};
function S_(){return APP.S}
function stepById(id){var r=null;SECS.forEach(function(s){S_().steps[s].forEach(function(x){if(x.id===id)r=x})});return r}
function secOf(id){var r='';SECS.forEach(function(s){S_().steps[s].forEach(function(x){if(x.id===id)r=s})});return r}
function isDue(x,d){if(x.freq==='alt')return (Math.abs(d)%2)===0;if(x.freq==='twice')return d===-1||d===-4;return true}
function dueNote(x,d){if(x.freq==='alt')return isDue(x,d)?'Alternate nights · due tonight':'Alternate nights · next tomorrow';if(x.freq==='twice')return isDue(x,d)?'Twice a week · due today':'Twice a week · next Wednesday, in 3 days';return ''}
function done(id,d){var L=S_().log[String(d||0)];return !!(L&&L[id])}
function req(sec,d){return S_().steps[sec].filter(function(x){return isDue(x,d)&&!x.opt})}
function secDone(sec,d){var r=req(sec,d);return r.filter(function(x){return done(x.id,d)}).length}
function dayComplete(d){return SECS.every(function(s){return secDone(s,d)===req(s,d).length})}
function last28(){var a=S_().hist.slice();for(var d=-6;d<=-1;d++)a.push(dayComplete(d));a.push(dayComplete(0));return a}
function streak(){var a=last28(),n=0,i=a.length-1;if(!a[i])i--;for(;i>=0&&a[i];i--)n++;return n}
function daysComplete(){return last28().filter(Boolean).length}
function nextStep(sec,d){var all=S_().steps[sec].filter(function(x){return isDue(x,d)});return all.filter(function(x){return !done(x.id,d)&&!x.opt})[0]||all.filter(function(x){return !done(x.id,d)})[0]}
function pr(k){var p=S_().prod[k];return {k:k,n:p[0],size:p[1],left:p[2],low:p[2]<=15,out:p[2]<=0}}
function lowList(){return Object.keys(S_().prod).map(pr).filter(function(p){return p.low})}
function T(){return S_().track['0']}
function tleft(){var t=S_().timer;if(!t)return 0;return t.run?Math.max(0,Math.round((t.end-Date.now())/1000)):t.left}
function mmss(s){return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2)}
function tileNum(big,small){return look()==='almanac'?'<div class="t-num">'+big+'<small>'+small+'</small></div>':'<div class="t-big">'+big+'<small>'+small+'</small></div>'}
function tileMeter(p,big,small){var c=119.4;return '<div class="t-meter" role="img" aria-label="'+esc(big+' '+small)+'"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="'+c+'" stroke-dashoffset="'+(c*(1-p)).toFixed(1)+'"/></svg><div><div class="numc">'+big+'</div><div class="lbl2">'+small+'</div></div></div>'}
function streakPill(){return '<span class="pill" aria-label="'+streak()+'-day streak">'+ic('flame')+streak()+'</span>'}
/* one step row: tick, name with product and amount (tap for the step sheet), then the wait chip or the running-low basket */
function stepRow(x,d,o){o=o||{};var on=done(x.id,d),due=isDue(x,d),p=pr(x.prod),t=S_().timer,waiting=t&&d===0&&t.prev===x.id;
  var sub=due?(x.a+(p.low&&d===0?' · '+(p.out?'out':p.left+' % left'):'')):dueNote(x,d);if(due&&o.notes&&x.freq)sub=x.a+' · '+dueNote(x,d);if(x.opt&&due)sub+=' · optional';
  var trail='';
  if(d===0&&t&&t.id===x.id){var s=tleft();trail='<button type="button" class="chipbtn" data-act="sk.timer|'+x.id+'" aria-label="'+(t.run?'Pause wait timer, ':'Resume wait timer, ')+mmss(s)+' left"><span class="pill'+(t.run?' pill--on':'')+'">'+ic(t.run?'timer':'play')+'<span data-tleft>'+mmss(s)+'</span></span></button>'}
  else if(d===0&&x.wait&&!on&&due&&!o.nowait){trail='<button type="button" class="chipbtn" data-act="sk.timer|'+x.id+'" aria-label="Start a '+x.wait+'-minute wait after '+esc(x.n)+'"><span class="pill pill--plain">'+ic('timer')+x.wait+' min</span></button>'}
  if(d===0&&p.low&&due&&!o.nobasket){var sent=S_().sent[p.k];trail+='<button type="button" class="icon-btn'+(sent?' icon-btn--tinted':'')+'" data-act="sk.send|'+p.k+'" aria-label="'+(sent?esc(p.n)+' is on the Grocery list':esc(p.n)+' is running low ('+p.left+' % left). Send to Grocery')+'"'+(sent?' aria-pressed="true"':'')+'>'+ic(sent?'check':'shopping-basket','icon--s')+'</button>'}
  return '<div class="wl'+(on?' done':'')+(due?'':' off')+'"'+(o.drop?' data-drop="'+o.drop+'"':'')+'>'+tk('sk.tick|'+x.id+'~'+d,on,(on?'Untick ':'Tick ')+x.n,!due)+'<button type="button" class="tn" data-act="sheet|step~'+x.id+'"><span class="tt">'+x.n+'</span><small>'+sub+'</small></button>'+trail+'</div>'}
function feelSeg(cls){return segHTML('sk.feel',['Better','Same','Worse'],T().feel,'How your skin feels tonight','seg--fill'+(cls?' '+cls:''))}
function stepper(act,v,label){return '<div class="stepper" role="group" aria-label="'+label+'"><button type="button" data-act="'+act+'|-1" aria-label="One fewer"'+(v<=0?' disabled':'')+'>'+ic('minus','icon--s')+'</button><output aria-live="polite">'+v+'</output><button type="button" data-act="'+act+'|1" aria-label="One more">'+ic('plus','icon--s')+'</button></div>'}
var REACT=['No reaction','Mild dryness','Redness','Peeling','Burning','More bumps','Irritation','Other'];
function reactChips(n){return '<div class="chips">'+REACT.slice(0,n||REACT.length).map(function(r){var on=T().react.indexOf(r)>=0;return '<button type="button" class="chip" aria-pressed="'+on+'" data-act="sk.react|'+r+'">'+r+'</button>'}).join('')+'</div>'}
function weeklyMoment(drop){var W=S_().weekly;if(W.done)return '';return '<button type="button" class="moment linkline"'+(drop?' data-drop="'+drop+'"':'')+' data-act="sheet|weekly" style="margin:0;min-height:56px">'+ic('calendar-check')+'<span class="mt"><b>Weekly check-in is due</b><small>Spots, notes and weight from Training</small></span>'+ic('chevron-right','chev')+'</button>'}
function map28(){var a=last28(),w=['M','T','W','T','F','S','S'];return '<div class="map28" role="img" aria-label="Last 28 days: '+daysComplete()+' complete"><div class="m-h">'+w.map(function(x){return '<span>'+x+'</span>'}).join('')+'</div><div class="m-g">'+a.map(function(v,i){return '<i class="'+(v?'on':'')+(i===27?' today':'')+'"></i>'}).join('')+'</div></div>'}
APP.menu=function(){var low=lowList().length;return {label:'Skin',items:[['list-checks',UI.sec+': tick all','sk.all|'+UI.sec+'~0'],['calendar-days','All steps and other days','sheet|routine'],['moon','Tonight’s check-in','sheet|tonight'],['calendar-check','Weekly check-in','sheet|weekly',S_().weekly.done?'Done':'Due today'],['package','Products and stock','sheet|products',low?low+' low':'']]}};
/* ---------- the widget, per size ---------- */
function body(size){var K=S_(),d=0,nx=nextStep(NOW,0),r=req(NOW,0),dn=secDone(NOW,0),t=K.timer;
  if(size==='S')return null;
  if(size==='M'){var rows=K.steps[NOW].filter(function(x){return isDue(x,0)&&!done(x.id,0)}).slice(0,2);
    var top='<div class="sumline"><span class="grow"><b>Night</b> · '+dn+' of '+r.length+' done</span>'+streakPill()+'</div>';
    if(!rows.length)return top+'<p class="wq">How does your skin feel?</p>'+feelSeg();
    return top+rows.map(function(x){return stepRow(x,0)}).join('')}
  var sec=UI.sec,list=K.steps[sec];
  var head='<div class="wrow">'+segHTML('sk.sec',SECS,sec,'Routine','seg--fill grow')+'<button type="button" class="icon-btn" data-act="pop|skin" aria-haspopup="menu" aria-label="More: tick all, other days, check-ins, products">'+ic('ellipsis')+'</button></div>';
  var off=(size==='W'||size==='T')?4:0;var rows=list.map(function(x){var dr=!isDue(x,0)?1:done(x.id,0)?1:x.opt?2:0;return stepRow(x,0,{drop:dr?dr+off:null})}).join('');
  var night=sec==='Night';
  var foot=night?'<div class="feel"><div class="wrow"><p class="wq grow">How’s your skin tonight?'+(T().feel?'<small>Saved</small>':'')+'</p><button type="button" class="btn btn--plain btn--s" data-act="sheet|tonight" style="margin:-8px -12px -8px 0">Details</button></div>'+feelSeg()+'</div>'
    :'<p class="sumline" data-drop="1">'+(secDone(sec,0)===req(sec,0).length?ic('circle-check','icon--s')+'<span class="grow">'+sec+' done · '+secDone(sec,0)+' of '+req(sec,0).length+'</span>':'<span class="grow">'+secDone(sec,0)+' of '+req(sec,0).length+' done</span>')+'</p>';
  if(size==='L')return head+rows+'<div class="wfoot wfoot--col">'+(night?weeklyMoment(3):'')+foot+'</div>';
  if(size==='W'){var low=lowList();
    var lowl=low.length?'<button type="button" class="linkline" data-drop="3" data-act="sheet|products">'+ic('package','icon--s')+'<span class="grow"><b>'+low.length+' running low</b> · '+low.map(function(p){return p.n}).join(', ')+'</span>'+ic('chevron-right','chev')+'</button>':'';
    return '<div class="wcols"><div class="wcol">'+head+rows+(night?'':foot)+'<div class="wcol-foot">'+lowl+'</div></div><div class="wcol wcol--side">'+
     '<div class="sgroup"><div class="wrow"><h4 class="grow">How’s your skin tonight?</h4>'+(T().feel?'<span class="pill pill--plain">Saved</span>':'')+'</div>'+feelSeg()+'</div>'+
     '<div class="wrow"><p class="wq grow">Spots today</p>'+stepper('sk.pim',T().pim,'Spots today')+'</div>'+
     '<div class="sgroup" data-drop="1"><div class="wrow"><h4 class="grow">Reaction</h4><button type="button" class="btn btn--plain btn--s" data-act="sheet|tonight" style="margin:-8px -12px">Note and photos</button></div>'+reactChips(5)+'</div>'+
     weeklyMoment(2)+'</div></div>'}
  if(size==='T'){var low=lowList();
    return head+rows+(night?'':foot)+
     (night?'<div class="tsec"><div class="wrow"><h4 class="grow">How’s your skin tonight?'+(T().feel?' <small class="saved">Saved</small>':'')+'</h4><button type="button" class="btn btn--plain btn--s" data-act="sheet|tonight" style="margin:-8px -12px">Details</button></div>'+feelSeg()+'<div class="wrow"><p class="wq grow">Spots today</p>'+stepper('sk.pim',T().pim,'Spots today')+'</div><div data-drop="3">'+reactChips(5)+'</div></div>':'')+
     '<div class="tsec" data-drop="2"><div class="wrow"><h4 class="grow">Last 28 days</h4><span class="wsub">'+daysComplete()+' of 28 complete</span></div>'+map28()+'</div>'+
     (low.length?'<div class="tsec" data-drop="1"><button type="button" class="linkline" data-act="sheet|products">'+ic('package','icon--s')+'<span class="grow"><b>'+low.length+' running low</b> · '+low.map(function(p){return p.n}).join(', ')+'</span>'+ic('chevron-right','chev')+'</button></div>':'')+
     weeklyMoment(3)}}
function prodLine(p){var sent=S_().sent[p.k];return '<div class="prod"><div class="wrow"><span class="grow"><b>'+p.n+'</b><small>'+p.size+' · '+(p.out?'Out':p.left+' % left')+'</small></span><span class="pill '+(p.out?'pill--bad':p.low?'pill--warn':'pill--plain')+'">'+(p.out?'Out':p.low?'Low':'OK')+'</span></div><div class="t-bar"><i style="width:'+p.left+'%"></i></div>'+
   (p.low?'<div class="btnrow">'+(sent?'<button type="button" class="btn btn--neutral btn--s" data-act="sk.send|'+p.k+'">'+ic('check','icon--s')+'<span>On the list</span></button>':btn('sk.send|'+p.k,'Add to Grocery','btn--secondary','shopping-basket'))+btn('sk.refill|'+p.k,'Refilled','btn--neutral','refresh-cw')+'</div>':'')+'</div>'}
function sSmall(v){var nx=nextStep(NOW,0),r=req(NOW,0),dn=secDone(NOW,0),t=S_().timer;
  if(v==='streak')return tileMeter(daysComplete()/28,streak(),'day streak')+'<p class="wsub" data-drop="1">'+daysComplete()+' of 28 days complete</p><div class="wfoot">'+btn('sheet|routine','Routine','btn--secondary','list-checks')+'</div>';
  if(!nx)return tileNum(r.length+' of '+r.length,'tonight')+'<p class="wsub">Night done · '+streak()+'-day streak</p><div class="wfoot">'+btn('sheet|tonight','Check-in','btn--secondary','moon')+'</div>';
  var line=t?'<span data-tleft>'+mmss(tleft())+'</span> wait, then '+esc(nx.n):'Next: '+esc(nx.n);
  return tileNum(dn,'of '+r.length+' tonight')+'<p class="wsub" data-drop="1">'+line+'</p><div class="wfoot">'+btn('sk.tick|'+nx.id+'~0','Done','btn--primary','check',' aria-label="Mark '+esc(nx.n)+' done"')+'</div>'}
APP.board=function(L){var w=function(s,o){return widget(s,s==='S'?sSmall(o.v2):body(s),o)};var tools='<span class="htools">'+streakPill()+'</span>';
  if(!L)return '<div class="wgrid-wrap"><div class="wgrid">'+w('S',{v:'next step',v2:'next'})+w('S',{v:'streak',v2:'streak'})+w('M',{})+w('L',{tools:tools})+'</div></div>';
  return '<div class="wgrid-wrap"><div class="wgrid">'+w('W',{tools:tools,style:'grid-column:1/span 8;grid-row:1/span 4'})+w('T',{tools:tools,style:'grid-column:9/span 4;grid-row:1/span 8'})+w('L',{tools:tools,style:'grid-column:1/span 4;grid-row:5/span 4'})+w('M',{style:'grid-column:5/span 4;grid-row:5/span 2'})+w('S',{v:'next step',v2:'next',style:'grid-column:5/span 2;grid-row:7/span 2'})+w('S',{v:'streak',v2:'streak',style:'grid-column:7/span 2;grid-row:7/span 2'})+'</div></div>'};
/* ---------- sheets ---------- */
APP.sheet=function(sh){var K=S_();
  if(sh.type==='step'){var x=stepById(sh.arg);if(!x)return null;var p=pr(x.prod),on=done(x.id,0),t=K.timer,due=isDue(x,0);
    var mine=t&&t.prev===x.id;var tim=x.wait?'<div class="sgroup"><h4>Wait before the next step</h4><div class="timer"><span class="tbig"'+(mine?' data-tleft':'')+'>'+(mine?mmss(tleft()):mmss(x.wait*60))+'</span><div class="btnrow">'+(mine?btn('sk.timer|'+t.id,t.run?'Pause':'Resume','btn--secondary',t.run?'pause':'play')+btn('sk.treset|'+x.id,'Reset','btn--neutral','refresh-cw'):btn('sk.timer|'+x.id,'Start '+x.wait+'-min wait','btn--secondary','timer'))+'</div></div><p class="prose-2">Starts by itself when you tick this step. Keep Home Hub open, or you’ll get a reminder.</p></div>':'';
    return {title:x.n,sub:secOf(x.id)+' · '+x.a+(x.opt?' · optional':''),body:
      '<p class="prose">'+esc(x.how)+'</p>'+
      '<div class="kv" style="--n:3"><div><small>Amount</small><b class="kv-t">'+x.a+'</b></div><div><small>How often</small><b class="kv-t">'+(x.freq==='alt'?'Alternate nights':x.freq==='twice'?'Twice a week':'Every day')+'</b></div><div><small>Today</small><b class="kv-t">'+(due?(on?'Done':'Due'):'Not due')+'</b></div></div>'+
      (x.freq?'<p class="prose-2">'+dueNote(x,0)+'.</p>':'')+tim+
      '<div class="sgroup"><h4>Product</h4><div class="sbox" style="padding:12px 14px">'+prodLine(p).replace('class="prod"','class="prod prod--flat"')+(p.low?'':'<div class="btnrow" style="margin-top:8px">'+btn('sk.refill|'+p.k,'Refilled','btn--neutral','refresh-cw')+'</div>')+'</div></div>',
      foot:due?(on?'<button type="button" class="btn btn--neutral btn--block" data-act="sk.tick|'+x.id+'~0">'+ic('check','icon--s')+'<span>Done · tap to untick</span></button>':'<button type="button" class="btn btn--primary btn--block" data-act="sk.tick|'+x.id+'~0">'+ic('check','icon--s')+'<span>Mark done</span></button>'):'<p class="prose-2">Not due today. '+dueNote(x,0)+'.</p>'}}
  if(sh.type==='routine'){var d=UI.day,sec=UI.rsec,list=K.steps[sec],r=req(sec,d),dn=secDone(sec,d),all=list.filter(function(x){return isDue(x,d)}).every(function(x){return done(x.id,d)});
    return {title:'Routine',sub:(d===0?'Today, ':'')+DAYS[-d],body:
      '<div class="daynav"><button type="button" class="icon-btn icon-btn--tinted" data-act="sk.day|-1" aria-label="Previous day"'+(d<=-6?' disabled':'')+'>'+ic('chevron-left')+'</button><div class="dn-t"><b>'+DAYS[-d].replace(/ \d.*/,'')+'</b><small>'+DAYS[-d].replace(/^\w+ /,'')+(dayComplete(d)?' · complete':'')+'</small></div>'+(d<0?'<button type="button" class="btn btn--plain btn--s" data-act="sk.day|0">Today</button>':'')+'<button type="button" class="icon-btn icon-btn--tinted" data-act="sk.day|1" aria-label="Next day"'+(d>=0?' disabled':'')+'>'+ic('chevron-right')+'</button></div>'+
      segHTML('sk.rsec',SECS,sec,'Routine section','seg--fill')+
      '<div class="sgroup"><div class="wrow"><h4 class="grow">'+sec+' · '+dn+' of '+r.length+' done</h4>'+btn('sk.all|'+sec+'~'+d,all?'Untick all':'Tick all','btn--plain','list-checks',' style="margin:-8px -12px"')+'</div><div class="sbox">'+list.map(function(x){return stepRow(x,d,{notes:true})}).join('')+'</div></div>'+
      '<div class="kv" style="--n:2"><div><small>Streak</small><b>'+streak()+' days</b></div><div><small>Last 28 days</small><b>'+daysComplete()+' complete</b></div></div>'+map28()}}
  if(sh.type==='tonight'){var t=T();
    return {title:'Tonight’s check-in',sub:'Sunday 13 December · saves as you go',body:
      '<div class="sgroup"><h4>How does your skin feel?</h4>'+feelSeg()+'</div>'+
      '<div class="wrow"><div class="grow"><p class="wq">Spots today</p><p class="wsub">Yesterday: 2</p></div>'+stepper('sk.pim',t.pim,'Spots today')+'</div>'+
      '<div class="sgroup"><h4>Reaction <small>· pick any</small></h4>'+reactChips()+'</div>'+
      '<div class="sgroup"><h4><label for="sk-note">One observation</label></h4><textarea class="input" id="sk-note" data-chg="sk.note" placeholder="For example: less tight after the new moisturiser">'+esc(t.note)+'</textarea></div>'+
      '<label class="toggle-row"><span>Face photos taken today<small class="wsub" style="display:block">Same light, same place each time</small></span><input type="checkbox" class="toggle" data-chg="sk.photos"'+(t.photos?' checked':'')+'></label>'+
      (K.weekly.done?'':weeklyMoment()),
      foot:'<button type="button" class="btn btn--primary btn--block" data-act="sheet.close">Done</button>'}}
  if(sh.type==='weekly'){var W=K.weekly;
    return {title:'Weekly check-in',sub:'Week 50 · same conditions each Sunday',body:
      '<div class="kv" style="--n:3"><div><small>Routine</small><b>6 of 7</b><small>days complete</small></div><div><small>Skin felt</small><b>4 better</b><small>of 7 nights</small></div><div><small>Weight</small><b>70.4 kg</b><small>from Training</small></div></div>'+
      '<div class="wrow"><div class="grow"><p class="wq">Active spots</p><p class="wsub">Last week: 4</p></div>'+stepper('sk.wpim',W.pim,'Active spots')+'</div>'+
      '<div class="sgroup"><h4><label for="sk-imp">What improved?</label></h4><textarea class="input" id="sk-imp" data-chg="sk.wtext|improved" placeholder="Texture, redness, how it feels in the morning">'+esc(W.improved)+'</textarea></div>'+
      '<div class="sgroup"><h4><label for="sk-unc">What got uncomfortable?</label></h4><textarea class="input" id="sk-unc" data-chg="sk.wtext|unc" placeholder="Dryness, stinging, a product to pause">'+esc(W.unc)+'</textarea></div>',
      foot:W.done?'<button type="button" class="btn btn--neutral btn--block" data-act="sk.wsave">'+ic('check','icon--s')+'<span>Saved · tap to reopen</span></button>':'<button type="button" class="btn btn--primary btn--block" data-act="sk.wsave">'+ic('check','icon--s')+'<span>Save check-in</span></button>'}}
  if(sh.type==='products'){var low=lowList(),uns=low.filter(function(p){return !K.sent[p.k]}),ps=Object.keys(K.prod).map(pr).sort(function(a,b){return a.left-b.left});
    return {title:'Products',sub:low.length?low.length+' running low':'Everything is stocked',body:
      (uns.length?'<div class="moment">'+ic('shopping-basket')+'<span class="mt"><b>'+uns.length+' to buy</b><small>'+uns.map(function(p){return p.n}).join(', ')+'</small></span>'+btn('sk.sendall','Send all','btn--primary')+'</div>':'')+
      '<div class="sgroup"><h4>By what’s left</h4><div class="sbox prods">'+ps.map(prodLine).join('')+'</div></div><p class="prose-2">Stock goes down a little each time you tick a step, and goes back up when you untick it.</p>'}}
  return null};
/* ---------- actions ---------- */
A['sk.sec']=function(v){UI.sec=v;return false};
A['sk.rsec']=function(v){UI.rsec=v;return false};
A['sk.day']=function(v){v=+v;UI.day=v===0?0:Math.max(-6,Math.min(0,UI.day+v));return false};
A['sk.tick']=function(a){var p=a.split('~'),id=p[0],d=+(p[1]||0),K=S_(),k=String(d),x=stepById(id);K.log[k]=K.log[k]||{};var on=!K.log[k][id];if(on)K.log[k][id]=1;else delete K.log[k][id];
  if(d===0){var P=K.prod[x.prod];P[2]=Math.max(0,Math.min(100,P[2]+(on?-1:1)));
    if(on&&x.wait){var sec=secOf(id),list=K.steps[sec],i=list.indexOf(x),nx=list.slice(i+1).filter(function(y){return isDue(y,0)&&!done(y.id,0)})[0];if(nx){K.timer={id:nx.id,prev:id,secs:x.wait*60,end:Date.now()+x.wait*60000,left:x.wait*60,run:true};return x.n+' done · wait '+x.wait+' min before '+nx.n}}
    if(!on&&K.timer&&K.timer.prev===id)K.timer=null;
    if(on&&K.timer&&K.timer.id===id)K.timer=null}
  if(on&&dayComplete(d))return (d===0?'Routine complete · '+streak()+'-day streak':DAYS[-d].replace(/ \d.*/,'')+' complete');
  return (on?x.n+' done':x.n+' unticked')+(d===0?'':' · '+DAYS[-d].replace(/ \d.*/,''))};
A['sk.all']=function(a){var p=a.split('~'),sec=p[0],d=+(p[1]||0),K=S_(),k=String(d);K.log[k]=K.log[k]||{};var due=K.steps[sec].filter(function(x){return isDue(x,d)}),all=due.every(function(x){return done(x.id,d)});
  due.forEach(function(x){var was=!!K.log[k][x.id];if(all)delete K.log[k][x.id];else K.log[k][x.id]=1;if(d===0&&was===all){var P=K.prod[x.prod];P[2]=Math.max(0,Math.min(100,P[2]+(all?1:-1)))}});if(!all&&K.timer&&secOf(K.timer.id)===sec)K.timer=null;UI.pop=null;
  return all?sec+': all unticked':(dayComplete(d)&&d===0?'Routine complete · '+streak()+'-day streak':sec+': all ticked')};
A['sk.timer']=function(id){var K=S_(),t=K.timer,x=stepById(id);
  if(t&&t.id===id){if(t.run){t.left=tleft();t.run=false;return 'Wait paused at '+mmss(t.left)}t.end=Date.now()+t.left*1000;t.run=true;return 'Wait resumed'}
  if(t&&t.prev===id){return false}
  var sec=secOf(id),list=K.steps[sec],i=list.indexOf(x),nx=list.slice(i+1).filter(function(y){return isDue(y,0)})[0];
  K.timer={id:nx?nx.id:id,prev:id,secs:x.wait*60,end:Date.now()+x.wait*60000,left:x.wait*60,run:true};return 'Wait started · '+x.wait+' min'};
A['sk.treset']=function(id){S_().timer=null;return 'Wait reset'};
A['sk.send']=function(k){var K=S_(),n=K.prod[k][0];if(K.sent[k]){delete K.sent[k];return n+' taken off the Grocery list'}K.sent[k]=1;return n+' added to Grocery'};
A['sk.sendall']=function(){var K=S_(),n=0;lowList().forEach(function(p){if(!K.sent[p.k]){K.sent[p.k]=1;n++}});return n+' products added to Grocery'};
A['sk.refill']=function(k){var K=S_();K.prod[k][2]=100;delete K.sent[k];return K.prod[k][0]+' marked refilled'};
A['sk.feel']=function(v){var t=T();if(t.feel===v){t.feel='';return 'Cleared how it feels'}t.feel=v;return 'Tonight: '+v.toLowerCase()+' · saved'};
A['sk.pim']=function(dv){var t=T();t.pim=Math.max(0,t.pim+(+dv));return 'Spots today: '+t.pim};
A['sk.react']=function(r){var t=T(),i=t.react.indexOf(r);if(i>=0)t.react.splice(i,1);else{if(r==='No reaction')t.react=[];else{var j=t.react.indexOf('No reaction');if(j>=0)t.react.splice(j,1)}t.react.push(r)}return 'Reaction: '+(t.react.length?t.react.join(', ').toLowerCase():'none')};
A['sk.note']=function(v){T().note=v;return 'Observation saved'};
A['sk.photos']=function(v){T().photos=v==='1';return v==='1'?'Face photos marked as taken':'Face photos unmarked'};
A['sk.wpim']=function(dv){var W=S_().weekly;W.pim=Math.max(0,W.pim+(+dv));return 'Active spots: '+W.pim};
A['sk.wtext']=function(f,el){S_().weekly[f]=el.value;return 'Note saved'};
A['sk.wsave']=function(){var W=S_().weekly;W.done=!W.done;if(W.done){UI.sheet=null;return 'Weekly check-in saved'}return 'Check-in open again'};
/* timer: the chip and the sheet count down in place; when it ends, the next step is named */
APP.tickTimer=function(){var t=S_()&&S_().timer;if(!t||!t.run)return;var s=tleft();$$('[data-tleft]').forEach(function(e){e.textContent=mmss(s)});
  if(s<=0){var nx=stepById(t.id);S_().timer=null;render();toast('Wait over · next: '+(nx?nx.n:'the next step'))}};
/* ---------- page: sheet list and the core-jobs table ---------- */
APP.sheetList=function(){return [['routine','Routine','Any day and section: tick steps, Tick all, due notes, streak and the last 28 days.'],['step~n2','Step','Instructions, amount, how often, the wait timer and the product’s stock with Refilled and Send to Grocery.'],['tonight','Tonight’s check-in','How it feels, spots, reactions, one observation and face photos. Saves as you go.'],['weekly','Weekly check-in','Sunday counts, weight read from Training and the weekly review notes.'],['products','Products','Stock for every product, low and out first, Send all and Refilled.']].map(function(s){return '<div class="sheetcard" data-app="skin"><h3>'+s[1]+'</h3><p>'+s[2]+'</p>'+btn('demo|'+s[0],'Open in the frame','btn--secondary','chevron-up')+'</div>'}).join('')};
APP.jobs=function(){var J=[
 ['See and tick today’s steps by section','L, Wide, Tall: section switch and a tick per step; S ticks the next step, M the next two','1','2 with a section switch'],
 ['See product and amount per step','Under each step name (M, L, Wide, Tall)','0','shown'],
 ['Read a step’s instructions','Tap the step name: Step sheet','1',''],
 ['See due notes for alternate-day steps','Under the step (“Alternate nights · due tonight”, “Twice a week · next Wednesday”)','0','1 for another section'],
 ['Tick all steps','L menu: Tick all; Routine sheet: Tick all','2',''],
 ['Wait timer between steps','Starts by itself on the tick; the chip on the next step counts down, tap to pause or resume; Step sheet: Start, Pause, Reset','1','0 when it starts on the tick'],
 ['Nightly tracking: how it feels, spots, save','L: Better / Same / Worse (saves on tap); spots: Details, then + or −. Wide and Tall: inline','1','2 for spots on phone'],
 ['Nightly tracking: reaction and one observation','Tonight’s check-in sheet (L: Details); Wide and Tall: reaction chips inline','2','1 on Wide and Tall'],
 ['Look at another day','L menu: All steps and other days, then the day arrows; Routine sheet ticks any of the last 7 days','3','weekly'],
 ['Weekly check-in (counts, weight from Training)','Sunday prompt in L, Wide and Tall (or the L menu when it does not fit): Weekly check-in sheet, Save check-in','2','3 through the menu'],
 ['Weekly review notes','Weekly check-in sheet: What improved, What got uncomfortable','2','plus typing'],
 ['Mark face photos taken today','Tonight’s check-in sheet: Face photos taken today','2',''],
 ['See product stock (low, out)','“12 % left” under the step; Tall: Running low; L menu: Products and stock','0','2 for every product'],
 ['Mark a product refilled','Step sheet or Products sheet: Refilled','2','tap step name, then Refilled'],
 ['Send a running-low product to Grocery','Basket on the step row (L, Wide, Tall); Products sheet: Send all','1',''],
 ['See streak and days complete','Streak in the header (L, Wide, Tall) and M; S “streak” shows days complete; Routine sheet has the 28-day map','0','shown']];
 return '<div class="jobs-wrap"><table class="jobs"><thead><tr><th>#</th><th>Core job (core-jobs-2.md §8)</th><th>Where from the widget</th><th>Taps from Today</th></tr></thead><tbody>'+J.map(function(j,i){return '<tr><td class="n">'+(i+1)+'</td><td class="job">'+j[0]+'</td><td class="where">'+j[1]+'</td><td class="tap">'+j[2]+(j[3]?'<small>'+j[3]+'</small>':'')+'</td></tr>'}).join('')+'</tbody></table></div><p class="legend">16 of 16 core jobs from the widget. Daily jobs take at most 2 taps, weekly jobs at most 3. Every change shows a toast with Undo. Stays in the app (setup and deep history): profile and theme, programme dates, Schedule links, product sizes, milestones and month review, heatmap and trend charts, backup.</p>'};
