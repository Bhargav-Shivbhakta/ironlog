(function(){
'use strict';
var PAGE=document.documentElement.getAttribute('data-page');
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function ic(n,c){return '<svg class="icon '+(c||'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var NOW=580; /* 9:40 on Monday 14 December, the spec's sample day */
var DAYN=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
var APPN={todo:'To-Do',schedule:'Schedule',calendar:'Calendar',diet:'Diet',training:'Training',today:'Water'};
var APPI={todo:'circle-check-big',schedule:'calendar-clock',calendar:'calendar-days',diet:'apple',training:'dumbbell',today:'droplet'};
var SIZEN={S:'small',M:'medium',L:'large',W:'wide',T:'tall'};
function dow(o){return ((o%7)+7)%7}
function dnum(o){var d=14+o;return d>31?d-31:d}
function dmon(o){return 14+o>31?'Jan':'Dec'}
function dLabel(o){if(o==null)return 'Someday';if(o===-1)return 'Yesterday';if(o<0)return (-o)+' days ago';if(o===0)return 'Today';if(o===1)return 'Tomorrow';if(o<7)return DAYN[dow(o)];return DAYN[dow(o)].slice(0,3)+' '+dnum(o)+' '+dmon(o)}
function dShort(o){if(o==null)return 'Someday';if(o===0)return 'Today';if(o===1)return 'Tomorrow';return DAYN[dow(o)].slice(0,3)+' '+dnum(o)}
function toMin(t){if(!t)return null;var m=String(t).match(/^(\d{1,2}):(\d\d)$/);return m?+m[1]*60+ +m[2]:null}
function fmt(m){m=Math.max(0,Math.min(1439,m));return Math.floor(m/60)+':'+('0'+m%60).slice(-2)}

function fresh(){
  function T(id,n,due,o){o=o||{};return {id:id,n:n,due:due,time:o.time||'',list:o.list||'',tags:o.tags||[],pri:o.pri||0,rep:o.rep||'',link:o.link||'',notes:o.notes||'',subs:o.subs||[],deps:o.deps||[],blocks:o.blocks||[],who:o.who||'',done:!!o.done,by:o.by||'',at:o.at||''}}
  return {
    tasks:[
      T(1,'Call the dentist',0,{time:'12:00',list:'Home',tags:['call'],pri:3,notes:'Ask about a check-up in January.'}),
      T(2,'Reply to Sam about Saturday',0,{list:'Home',who:'from'}),
      T(3,'Pick up the dry cleaning',0,{list:'Errands',tags:['outside'],blocks:['Lunch with Sam']}),
      T(4,'Pay the water bill',-1,{list:'Home',pri:2,rep:'Monthly',link:'https://example.com/water'}),
      T(5,'Book flights for March',2,{list:'Travel',subs:[{n:'Compare prices',d:true},{n:'Check passport dates',d:false},{n:'Pick seats',d:false}]}),
      T(6,'Pack for the trip',4,{list:'Travel',deps:[5]}),
      T(7,'Return the library books',4,{list:'Errands',tags:['outside','quick']}),
      T(8,'Buy a card for Jo’s birthday',5,{list:'Errands',who:'to'}),
      T(9,'Renew the parking permit',1,{list:'Home',tags:['quick']}),
      T(10,'Fix the squeaky hall door',null,{list:'Home'}),
      T(11,'Plan the spring garden',null,{list:'Home'}),
      T(12,'Water the plants',0,{list:'Home',done:true,by:'Sam',at:'8:12'}),
      T(13,'Send the weekly report',0,{list:'Work',done:true,by:'You',at:'9:05',rep:'Weekly'}),
      T(14,'Prepare the team update',3,{list:'Work',time:'14:00'})
    ],
    nextId:40,
    lists:['Home','Errands','Work','Travel'],
    tags:['call','quick','outside'],
    blocks:['Breakfast','Deep work','Lunch with Sam','Team call','Gym, legs'],
    up:[
      {id:'u1',app:'schedule',n:'Deep work',m:540,until:'11:00',now:true,act:'tick',day:0},
      {id:'u2',app:'today',n:'Glass of water',sub:'250 ml',m:630,act:'drank',day:0},
      {id:'u3',app:'diet',n:'Lunch with Sam',sub:'Chicken rice bowl, 640 kcal',m:750,act:'ate',day:0},
      {id:'u4',app:'calendar',n:'Team call',m:840,day:0},
      {id:'u5',app:'training',n:'Gym, legs',sub:'5 exercises',m:1050,day:0},
      {id:'u6',app:'diet',n:'Dinner with Sam',sub:'Dal, rice and greens',m:1170,act:'ate',day:0},
      {id:'u7',app:'schedule',n:'Morning run',m:420,act:'tick',day:1},
      {id:'u8',app:'diet',n:'Breakfast',sub:'Oats and berries',m:480,act:'ate',day:1},
      {id:'u9',app:'calendar',n:'Dentist check-up',m:600,day:1},
      {id:'u10',app:'schedule',n:'Deep work',m:660,act:'tick',day:1}
    ],
    src:{schedule:true,calendar:true,todo:true,training:true,diet:true,today:true}
  };
}
var S=fresh();
var UI={look:'precision',dev:'phone',view:{L:'today',W:'today'},filter:{},draft:{},sheet:null,menu:null,focus:null,tsel:null,tdone:false,scale:1};
var HIST=[];
function snap(){HIST.push(JSON.stringify(S));if(HIST.length>40)HIST.shift()}
function task(id){id=+id;for(var i=0;i<S.tasks.length;i++)if(S.tasks[i].id===id)return S.tasks[i];return null}
function blockedBy(t){for(var i=0;i<t.deps.length;i++){var d=task(t.deps[i]);if(d&&!d.done)return d}return null}
function blocking(t){return S.tasks.filter(function(x){return x.deps.indexOf(t.id)>=0})}
function passes(t,f){if(!f)return true;if(f.list)return t.list===f.list;if(f.tag)return t.tags.indexOf(f.tag)>=0;return true}
function smart(a,b){var ad=a.due==null?99:a.due,bd=b.due==null?99:b.due;if(ad!==bd)return ad-bd;var ab=blockedBy(a)?1:0,bb=blockedBy(b)?1:0;if(ab!==bb)return ab-bb;if(a.pri!==b.pri)return b.pri-a.pri;var at=toMin(a.time),bt=toMin(b.time);if(at!=null||bt!=null)return (at==null?2000:at)-(bt==null?2000:bt);return a.id-b.id}
function todayOpen(f){return S.tasks.filter(function(t){return !t.done&&t.due!=null&&t.due<=0&&passes(t,f)}).sort(function(a,b){var ao=a.due<0?0:1,bo=b.due<0?0:1;if(ao!==bo)return ao-bo;return smart(a,b)})}
function viewTasks(v,f){var L=S.tasks.filter(function(t){return passes(t,f)});
  if(v==='today')return todayOpen(f).concat(L.filter(function(t){return t.done&&t.due===0}));
  if(v==='upcoming')return L.filter(function(t){return !t.done&&t.due!=null&&t.due>=1}).sort(smart);
  if(v==='week')return L.filter(function(t){return !t.done&&t.due!=null&&t.due<=6}).sort(smart);
  if(v==='pending')return L.filter(function(t){return !t.done}).sort(smart);
  if(v==='done')return L.filter(function(t){return t.done});
  return L.filter(function(t){return !t.done}).sort(smart).concat(L.filter(function(t){return t.done}))}
var VIEWN={today:'Today',upcoming:'Upcoming',week:'Week',pending:'Pending',all:'All',done:'Done'};

/* ---------- smart text: dates, times, #list, @tag, ! priority ---------- */
function parse(q){var r={n:'',due:0,time:'',list:'',tags:[],pri:0,got:{}},s=' '+q.replace(/\s+/g,' ')+' ';
  s=s.replace(/\s(!{1,3})(?=\s)/g,function(_,b){r.pri=3;r.got.pri=1;return ' '});
  s=s.replace(/\s#([\w-]+)(?=\s)/g,function(_,l){var f=S.lists.filter(function(x){return x.toLowerCase()===l.toLowerCase()})[0];r.list=f||(l.charAt(0).toUpperCase()+l.slice(1));r.got.list=1;return ' '});
  s=s.replace(/\s@([\w-]+)(?=\s)/g,function(_,t){r.tags.push(t.toLowerCase());r.got.tags=1;return ' '});
  s=s.replace(/\s(?:at\s)?(\d{1,2})(?::(\d\d))?\s?(am|pm)(?=\s)/i,function(_,h,m,ap){h=+h%12+(ap.toLowerCase()==='pm'?12:0);r.time=h+':'+(m||'00');r.got.time=1;return ' '});
  if(!r.got.time)s=s.replace(/\s(?:at\s)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/,function(_,h,m){r.time=+h+':'+m;r.got.time=1;return ' '});
  var W={mon:0,tue:1,wed:2,thu:3,fri:4,sat:5,sun:6};
  s=s.replace(/\s(today|tonight|tomorrow|tmrw|someday|next week|(mon|tue|wed|thu|fri|sat|sun)[a-z]*)(?=\s)/i,function(_,w){w=w.toLowerCase();r.got.due=1;
    if(w==='today')r.due=0;else if(w==='tonight'){r.due=0;if(!r.time)r.time='19:00'}else if(w==='tomorrow'||w==='tmrw')r.due=1;else if(w==='someday')r.due=null;else if(w==='next week')r.due=7;else{var d=W[w.slice(0,3)];r.due=d===0?7:d}return ' '});
  r.n=s.replace(/\s+/g,' ').trim();if(r.n)r.n=r.n.charAt(0).toUpperCase()+r.n.slice(1);return r}
function parseChips(p){var c=[];c.push('<span class="pchip">'+ic('calendar-days')+dLabel(p.due)+'</span>');if(p.time)c.push('<span class="pchip">'+ic('clock')+p.time+'</span>');if(p.list)c.push('<span class="pchip">'+ic('list')+p.list+'</span>');p.tags.forEach(function(t){c.push('<span class="pchip">'+ic('tag')+t+'</span>')});if(p.pri)c.push('<span class="pchip">'+ic('flag')+'High</span>');return c.join('')+'<span class="hint">Return to add</span>'}

/* ---------- To-Do rows ---------- */
function av(l){return '<span class="av-s" aria-hidden="true">'+l+'</span>'}
function subline(t,view,first,short){var p=[];
  if(t.done){return t.by==='Sam'?'<span class="pi">'+av('S')+'Sam ticked it at '+t.at+'</span>':'Done at '+t.at}
  if(first)p.push('<span class="first">Do this first</span>');
  if(UI.focus&&UI.focus.id===t.id)p.push('<span class="due">'+ic('timer')+'Focus <span data-focus-left>'+focusLeft()+'</span></span>');
  if(t.due!=null&&t.due<0)p.push('<span class="late">'+dLabel(t.due)+'</span>');
  else if(t.due===0&&t.time)p.push('<span class="due">By '+t.time+'</span>');
  else if(view!=='today'&&t.due!==0)p.push(dLabel(t.due)+(t.time?' '+t.time:''));
  var b=blockedBy(t);
  if(b)p.push('<span class="pi">'+ic('lock')+'Waiting on '+esc(b.n)+'</span>');
  else if(t.who==='to')p.push('<span class="pi">'+av('S')+'Given to Sam</span>');
  else if(t.who==='from')p.push('<span class="pi">'+av('S')+'From Sam</span>');
  else if(t.subs.length)p.push(t.subs.filter(function(s){return s.d}).length+' of '+t.subs.length+' steps');
  else if(p.length<2&&t.list)p.push(esc(t.list));
  return p.slice(0,short?1:3).map(function(x,i,a){return '<span class="pi">'+x+(i<a.length-1?'<span class="dot" aria-hidden="true">·</span>':'')+'</span>'}).join('')}
function trow(t,o){o=o||{};var b=blockedBy(t),sub=subline(t,o.view||'today',o.first,o.short),lead;
  if(o.sel)lead='<button class="sbox" data-act="tsel|'+t.id+'" aria-pressed="'+(o.sel.indexOf(t.id)>=0)+'" aria-label="Select '+esc(t.n)+'"><span>'+ic('check')+'</span></button>';
  else lead='<button class="tick'+(b&&!t.done?' blocked':'')+'" data-act="tick|'+t.id+'" aria-pressed="'+t.done+'" aria-label="'+(t.done?'Mark not done: ':b?'Waiting, explain: ':'Done: ')+esc(t.n)+'"><span>'+ic('check')+'</span></button>';
  return '<div class="wl'+(t.done?' done':'')+'" data-tid="'+t.id+'">'+lead+'<button class="tb t" data-act="'+(o.sel?'tsel|':'task|')+t.id+'"><span class="tl"><span class="tt">'+esc(t.n)+'</span>'+(t.pri>=3&&!t.done?ic('flag'):'')+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</button>'+(o.more&&!o.sel?'<button class="icon-btn more" data-act="rowmenu|'+t.id+'" aria-label="More for '+esc(t.n)+'">'+ic('ellipsis')+'</button>':'')+'</div>'}
function xr(list,n,fn){return list.map(function(x,i){var h=fn(x,i);return i<n?h:h.replace(/class="(wl|glab)/,'class="$1 xr')}).join('')}

function focusLeft(){var f=UI.focus;if(!f)return '';var ms=f.paused?f.left:Math.max(0,f.end-Date.now()),s=Math.ceil(ms/1000);return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
function focusHTML(){var f=UI.focus;if(!f)return '';var t=task(f.id);if(!t)return '';
  return '<div class="focus" role="group" aria-label="Focus"><svg class="icon" aria-hidden="true"><use href="#i-timer"/></svg><span class="ft"><b data-focus-left>'+focusLeft()+'</b><span>'+(f.paused?'Paused · ':'Focus · ')+esc(t.n)+'</span></span><button class="icon-btn" data-act="focus.pause" aria-label="'+(f.paused?'Resume focus':'Pause focus')+'">'+ic(f.paused?'play':'pause')+'</button><button class="icon-btn" data-act="focus.end" aria-label="End focus">'+ic('x')+'</button></div>'}
function addField(size){var d=UI.draft[size]||'',p=d?parse(d):null;
  return '<form class="addf" data-form="add|'+size+'" autocomplete="off">'+ic('plus','lead')+'<input class="input mini-input" name="q" data-in="add|'+size+'" value="'+esc(d)+'" aria-label="Add a task. Type a day, a time, #list, @tag or ! for high priority" placeholder="Add a task"><button type="button" class="icon-btn trail" data-act="new|'+size+'" aria-label="Add with all details">'+ic('settings')+'</button></form><div class="parse" id="pp-'+size+'"'+(p&&d.trim()?'':' hidden')+'>'+(p?parseChips(p):'')+'</div>'}
function tabsHTML(size){var v=UI.view[size]||'today',more=['pending','all','done'].indexOf(v)>=0;
  return '<div class="wtabs" role="tablist" aria-label="To-Do view">'+['today','upcoming','week'].map(function(k){return '<button role="tab" aria-selected="'+(v===k)+'" data-act="view|'+size+'|'+k+'">'+VIEWN[k]+'</button>'}).join('')+'<button role="tab" aria-selected="'+more+'" aria-haspopup="menu" data-act="menu|views|'+size+'">'+(more?VIEWN[v]:'More')+ic('chevron-down')+'</button></div>'+filterChip(size)}
function filterChip(size){var f=UI.filter[size];if(!f)return '';var lab=f.list||('@'+f.tag);return '<div class="fchip"><span class="wsub">Showing</span><button class="chip" data-act="filter.clear|'+size+'" aria-label="Showing '+lab+' only. Show all tasks">'+esc(lab)+ic('x')+'</button></div>'}
function listRows(size,n){var v=UI.view[size]||'today',f=UI.filter[size],L=viewTasks(v,f);
  if(!L.length)return '<div class="wempty">'+ic('circle-check')+'<span>'+(v==='today'?'All done for today':v==='done'?'Nothing done yet':'Nothing here')+'</span></div>';
  var firstId=v==='today'&&!f&&L[0]&&!L[0].done?L[0].id:null;
  return xr(L,n,function(t){return trow(t,{view:v,more:true,first:t.id===firstId})})}
function doneLine(){var d=S.tasks.filter(function(t){return t.done&&t.due===0}).length;return d}

var TD={};
TD.S=function(){var L=todayOpen(),late=L.filter(function(t){return t.due<0}).length;
  return '<p class="wbig">'+L.length+'<small>left today</small></p>'+(L[0]?trow(L[0],{short:true}):'<div class="wempty">'+ic('circle-check')+'<span>All done</span></div>')+(late?'<p class="wsub xr" style="color:var(--color-danger)">'+late+' overdue</p>':'')};
TD.M=function(){var L=todayOpen();if(!L.length)return '<div class="wempty">'+ic('circle-check')+'<span>All done for today. Next: '+esc((viewTasks('upcoming')[0]||{n:'nothing planned'}).n)+'</span></div>';return focusHTML()+xr(L,UI.focus?1:2,function(t){return trow(t,{})})};
TD.L=function(){return focusHTML()+addField('L')+tabsHTML('L')+listRows('L',2)+'<div class="wfoot2"><button class="btn btn--plain btn--s" data-act="view|L|done">'+doneLine()+' done today</button><span class="wsub" style="text-align:end">'+S.tasks.filter(function(t){return !t.done}).length+' open in all</span></div>'};
TD.W=function(){var up=S.tasks.filter(function(t){return !t.done&&t.due!=null&&t.due>=1&&t.due<=7&&passes(t,UI.filter.W)}).sort(smart),last=null,h='';
  up.forEach(function(t){if(t.due!==last){h+='<p class="glab xr">'+dLabel(t.due)+'</p>';last=t.due}h+=trow(t,{view:'upcoming',more:true}).replace('class="wl','class="wl xr')});
  return '<div class="wcols"><div class="wcol">'+focusHTML()+addField('W')+tabsHTML('W')+listRows('W',2)+'</div><div class="wcol"><p class="glab" style="padding-top:12px">Next 7 days <span class="c">'+up.length+'</span></p>'+(h||'<div class="wempty">'+ic('circle-check')+'<span>Nothing planned</span></div>')+'</div></div>'};
TD.T=function(){var f=UI.filter.T,sel=UI.tsel,open=S.tasks.filter(function(t){return !t.done&&passes(t,f)}).sort(smart),G=[['Overdue',function(t){return t.due!=null&&t.due<0},'late'],['Today',function(t){return t.due===0}],['Tomorrow',function(t){return t.due===1}],['Later this week',function(t){return t.due!=null&&t.due>1&&t.due<=6}],['Later',function(t){return t.due!=null&&t.due>6}],['Someday',function(t){return t.due==null}]],h='';
  G.forEach(function(g){var L=open.filter(g[1]);if(!L.length)return;h+='<p class="glab'+(g[2]?' '+g[2]:'')+'">'+g[0]+' <span class="c">'+L.length+'</span></p>'+L.map(function(t){return trow(t,{view:g[0]==='Today'?'today':'all',more:true,sel:sel})}).join('')});
  var done=S.tasks.filter(function(t){return t.done&&passes(t,f)});
  h+='<button class="btn btn--plain btn--s" style="justify-self:start;margin-inline-start:-10px;flex:none" data-act="tdone" aria-expanded="'+UI.tdone+'">'+ic(UI.tdone?'chevron-down':'chevron-right')+(UI.tdone?'Hide ':'Show ')+done.length+' done</button>'+(UI.tdone?done.map(function(t){return trow(t,{view:'all',more:true,sel:sel})}).join(''):'');
  var bar=sel?'<div class="selbar" role="group" aria-label="Selected tasks"><div class="r1"><b>'+sel.length+' selected</b><button class="btn btn--plain btn--s" data-act="tsel.all">Select all</button><button class="btn btn--plain btn--s" data-act="tsel.cancel">Cancel</button></div><div class="r2"><button class="btn btn--secondary btn--s" data-act="bulk.done|T"'+(sel.length?'':' disabled')+'>'+ic('check')+'Complete</button><button class="btn btn--secondary btn--s" data-act="menu|bulkmove|T"'+(sel.length?'':' disabled')+'>'+ic('calendar-days')+'Move</button><button class="btn btn--secondary btn--s" data-act="bulk.del|T"'+(sel.length?'':' disabled')+'>'+ic('trash-2')+'Delete</button></div></div>':'';
  return (sel?'':focusHTML()+addField('T'))+h+bar};

/* ---------- Up next ---------- */
function upItems(day){var o=[];S.up.forEach(function(x){if(x.done||x.day!==day||!S.src[x.app])return;o.push({k:x.id,app:x.app,n:x.n,m:x.m,sub:x.sub,now:x.now,until:x.until,act:x.act})});
  if(S.src.todo)S.tasks.forEach(function(t){if(t.done||t.due!==day)return;var m=toMin(t.time);o.push({k:'t'+t.id,app:'todo',n:t.n,m:m==null?1260:m,untimed:m==null,by:t.time,act:blockedBy(t)?null:'tick',ref:t.id})});
  return o.sort(function(a,b){return a.m-b.m})}
function uLabel(x){return x.now?'Now · until '+x.until:x.untimed?(x.app==='todo'?'Any time':''):x.app==='todo'?'By '+fmt(x.m):fmt(x.m)}
var ALAB={tick:'Done',ate:'Ate it',drank:'Drank it'};
function urow(x,o){o=o||{};var lead=x.act?'<button class="tick" data-app="'+x.app+'" data-act="udo|'+x.k+'" aria-pressed="false" aria-label="'+ALAB[x.act]+': '+esc(x.n)+'"><span>'+ic('check')+'</span></button>':'<span class="umk" data-app="'+x.app+'">'+ic(APPI[x.app])+'</span>';
  var lab=uLabel(x),sub=(lab?'<span class="'+(x.now?'now':'')+'">'+lab+'</span><span class="dot" aria-hidden="true">·</span>':'')+'<span class="ap">'+APPN[x.app]+'</span>'+(x.sub&&!o.short?'<span class="dot" aria-hidden="true">·</span>'+esc(x.sub):'');
  return '<div class="wl un" data-ukey="'+x.k+'">'+lead+'<button class="tb t" data-act="uopen|'+x.k+'" aria-label="'+esc(x.n)+', '+esc(lab)+'. Open in '+APPN[x.app]+'"><span class="tl"><span class="tt">'+esc(x.n)+'</span></span><small>'+sub+'</small></button>'+(o.more!==false?'<button class="icon-btn more" data-act="menu|ulater|'+x.k+'" aria-label="Later or open: '+esc(x.n)+'">'+ic('ellipsis')+'</button>':'')+'</div>'}
var UN={};
UN.S=function(){var x=upItems(0)[0];if(!x)return '<div class="wempty">'+ic('circle-check')+'<span>Nothing left today</span></div>';
  return '<p class="s-lab">'+(uLabel(x)||'Today')+'</p><button class="s-ttl" data-act="uopen|'+x.k+'">'+esc(x.n)+'</button><p class="wsub s-app xr" data-app="'+x.app+'">'+ic(APPI[x.app])+APPN[x.app]+'</p><div class="wfoot"><button class="btn btn--secondary btn--s" data-app="'+x.app+'" data-act="'+(x.act?'udo|':'uopen|')+x.k+'">'+(x.act?ALAB[x.act]:'Open')+'</button></div>'};
UN.M=function(){var L=upItems(0);if(!L.length)return '<div class="wempty">'+ic('circle-check')+'<span>Nothing left today</span></div>';return xr(L,2,function(x){return urow(x,{short:true})})};
UN.L=function(){var L=upItems(0),T=upItems(1);return (L.length?xr(L,3,function(x){return urow(x)}):'<div class="wempty">'+ic('circle-check')+'<span>Nothing left today</span></div>')+'<div class="wfoot2"><button class="btn btn--plain btn--s" data-act="sheet|utom">'+ic('sunrise')+'Tomorrow'+(T[0]?': '+esc(T[0].n)+' '+fmt(T[0].m):'')+'</button></div>'};
UN.W=function(){var L=upItems(0),T=upItems(1);return '<div class="wcols"><div class="wcol"><p class="glab">Today <span class="c">'+L.length+' left</span></p>'+(L.length?xr(L,3,function(x){return urow(x)}):'<div class="wempty">'+ic('circle-check')+'<span>Nothing left today</span></div>')+'</div><div class="wcol"><p class="glab">Tomorrow, '+DAYN[1]+' 15 <span class="c">'+T.length+'</span></p>'+xr(T,2,function(x){return urow(x)})+'</div></div>'};
UN.T=function(){var L=upItems(0),T=upItems(1),later=L.filter(function(x){return x.m>=1080&&!x.untimed}),soon=L.filter(function(x){return x.m<1080&&!x.untimed}),any=L.filter(function(x){return x.untimed});
  function grp(name,list){return list.length?'<p class="glab">'+name+' <span class="c">'+list.length+'</span></p>'+list.map(function(x){return urow(x)}).join(''):''}
  return (L.length?grp('Next',soon)+grp('This evening',later)+grp('Any time today',any):'<div class="wempty">'+ic('circle-check')+'<span>Nothing left today</span></div>')+grp('Tomorrow, Tuesday 15',T)};

/* ---------- widget frame ---------- */
function widget(kind,size){var td=kind==='todo',app=td?'todo':'schedule',name=td?'To-Do':'Up next',L=td?todayOpen():upItems(0),late=td&&L.some(function(t){return t.due<0});
  var meta=td?(L.length?L.length+' left':'All done'):(L.length?L.length+' left':'');
  var tools='';if(size!=='S'&&size!=='M'){tools=td?'<button class="icon-btn" data-act="menu|filter|'+size+'" aria-pressed="'+!!UI.filter[size]+'" aria-label="Show a list or tag" aria-haspopup="menu">'+ic('list-filter')+'</button><button class="icon-btn" data-act="sheet|search" aria-label="Search tasks">'+ic('search')+'</button><button class="icon-btn" data-act="menu|tmore|'+size+'" aria-label="More To-Do actions" aria-haspopup="menu">'+ic('ellipsis')+'</button>':'<button class="icon-btn" data-act="menu|umore|'+size+'" aria-label="More Up next actions" aria-haspopup="menu">'+ic('ellipsis')+'</button>'}
  var body=(td?TD:UN)[size]();
  return '<section class="widget widget--'+size+'" data-app="'+app+'" data-kind="'+kind+'" data-size="'+size+'" aria-label="'+name+' widget, '+SIZEN[size]+'"><div class="whead"><a class="widget-head" href="#'+kind+'" data-act="open|'+app+'">'+ic(td?'circle-check-big':'zap','icon--s')+'<span>'+name+'</span>'+(size!=='S'&&meta?'<em class="cnt">'+meta+'</em>':'')+(tools?'':ic('chevron-right','icon--s chev'))+'</a>'+tools+'</div><div class="widget-body">'+body+'</div></section>'}
function board(){var a=PAGE,b=PAGE==='todo'?'upnext':'todo';
  if(UI.dev==='phone')return [[a,'S'],[b,'S'],[a,'M'],[a,'L']];
  return [[a,'T'],[a,'W'],[a,'L'],[a,'M'],[a,'S'],[b,'S']]}

/* ---------- menus ---------- */
function mi(act,label,icon,o){o=o||{};return '<button role="menuitem'+(o.check!=null?'radio':'')+'"'+(o.check!=null?' aria-checked="'+!!o.check+'"':'')+' class="'+(o.danger?'danger':'')+'" data-act="'+act+'">'+(icon?ic(icon):'')+'<span>'+label+(o.small?' <small>'+o.small+'</small>':'')+'</span>'+(o.check!=null?ic('check','ck'):'')+'</button>'}
function menuHTML(m){var h='';
  if(m.type==='row'){var t=task(m.arg);if(!t)return '';h='<p class="mh">'+esc(t.n)+'</p>'+mi('move|'+t.id+'|0','Today','sun',{small:t.due===0?'now':''})+mi('move|'+t.id+'|1','Tomorrow','sunrise')+mi('date|'+t.id,'Pick a date…','calendar-days')+'<hr>'+(t.who==='to'?mi('give|'+t.id,'Take back from Sam','users'):t.who==='from'?'':mi('give|'+t.id,'Give to Sam','users'))+mi('task|'+t.id,'Details…','pencil')+'<hr>'+mi('del|'+t.id,'Delete','trash-2',{danger:1})}
  else if(m.type==='views'){h='<p class="mh">Show</p>'+['pending','all','done'].map(function(v){return mi('view|'+m.arg+'|'+v,VIEWN[v],null,{check:UI.view[m.arg]===v,small:v==='pending'?'every open task':v==='all'?'open and done':''})}).join('')}
  else if(m.type==='filter'){var f=UI.filter[m.arg]||{};h='<p class="mh">Show tasks from</p>'+mi('filter|'+m.arg+'|','Every list',null,{check:!f.list&&!f.tag})+S.lists.map(function(l){return mi('filter|'+m.arg+'|list:'+l,l,null,{check:f.list===l,small:S.tasks.filter(function(t){return !t.done&&t.list===l}).length+''})}).join('')+'<hr><p class="mh">Tags</p>'+S.tags.map(function(g){return mi('filter|'+m.arg+'|tag:'+g,'@'+g,null,{check:f.tag===g})}).join('')}
  else if(m.type==='tmore'){h=mi('select|'+m.arg,'Select tasks…','square-check-big')+mi('sheet|templates','Templates…','layers')+mi('sheet|search','Search tasks','search')+'<hr>'+mi('open|todo','Open To-Do','circle-check-big')}
  else if(m.type==='bulkmove'){h='<p class="mh">Move '+selIds(m.arg).length+' tasks to</p>'+mi('bulk.move|'+m.arg+'|0','Today','sun')+mi('bulk.move|'+m.arg+'|1','Tomorrow','sunrise')+mi('bulk.date|'+m.arg,'Pick a date…','calendar-days')+mi('bulk.move|'+m.arg+'|null','Someday','inbox')}
  else if(m.type==='ulater'){var x=ufind(m.arg);if(!x)return '';h='<p class="mh">'+esc(x.n)+'</p><p class="mh" style="padding-top:0;color:var(--color-ink)">Later</p>'+(x.m<1410?mi('ulater|'+x.k+'|30','In 30 minutes','clock',{small:fmt(laterBase(x)+30)})+mi('ulater|'+x.k+'|60','In 1 hour','clock',{small:fmt(laterBase(x)+60)}):'')+(laterBase(x)<1140?mi('ulater|'+x.k+'|eve','This evening','moon',{small:'19:00'}):'')+mi('ulater|'+x.k+'|tom','Tomorrow','sunrise')+'<hr>'+mi('uopen|'+x.k,'Open in '+APPN[x.app],APPI[x.app])}
  else if(m.type==='umore'){h=mi('sheet|utom','Tomorrow’s first things','sunrise')+mi('sheet|usrc','Choose what shows…','settings')+'<hr>'+mi('open|schedule','Open Schedule','calendar-clock')}
  return '<div class="mscrim" data-act="menu.close"></div><div class="menu" role="menu" data-app="'+(m.app||'')+'" style="left:'+m.x+'px;top:'+m.y+'px">'+h+'</div>'}
function laterBase(x){return x.untimed?NOW:Math.max(NOW,x.m)}

/* ---------- sheets ---------- */
function sheetHead(t,extra){return (UI.dev==='laptop'?'':'<div class="sheet-grab" aria-hidden="true"></div>')+'<div class="sheet-head"><h3>'+t+'</h3>'+(extra||'')+'<button class="icon-btn" data-act="sheet.close" aria-label="Close">'+ic('x')+'</button></div>'}
function seg(act,opts,cur,label){return '<div class="seg" role="radiogroup" aria-label="'+label+'">'+opts.map(function(o){return '<button role="radio" aria-checked="'+(o[0]===cur)+'" data-act="'+act+'|'+o[0]+'">'+o[1]+'</button>'}).join('')+'</div>'}
function sheetTask(sh){var isNew=sh.id==='new',t=isNew?sh.draft:task(sh.id);if(!t)return '';var b=isNew?null:blockedBy(t),bl=isNew?[]:blocking(t),focusing=UI.focus&&UI.focus.id===t.id;
  var when='<div class="sg"><p class="sg-h">When</p><div class="chips">'+[[0,'Today','sun'],[1,'Tomorrow','sunrise']].map(function(o){return '<button class="chip" data-act="ts.due|'+o[0]+'" aria-pressed="'+(t.due===o[0])+'">'+ic(o[2],'icon--s')+o[1]+'</button>'}).join('')+'<button class="chip" data-act="ts.date" aria-pressed="'+(t.due!=null&&(t.due<0||t.due>1))+'">'+ic('calendar-days','icon--s')+(t.due!=null&&(t.due<0||t.due>1)?dShort(t.due):'Pick a date')+'</button><button class="chip" data-act="ts.due|null" aria-pressed="'+(t.due==null)+'">'+ic('inbox','icon--s')+'Someday</button></div>'+
    '<div class="input-wrap">'+ic('clock','icon--s lead')+'<input class="input" inputmode="numeric" data-in="ts.time" value="'+esc(t.time)+'" placeholder="Add a time, like 18:00" aria-label="Time"></div></div>';
  var acts=isNew?'':'<div class="acts">'+(t.done?'<button class="btn btn--secondary" data-act="ts.done">'+ic('undo-2')+'Mark not done</button>':'<button class="btn btn--primary" data-act="ts.done"'+(b?' aria-disabled="true"':'')+'>'+ic('check')+'Mark done</button>')+(t.done?'':'<button class="btn btn--secondary" data-act="'+(focusing?'focus.end':'ts.focus')+'">'+ic('timer')+(focusing?'End focus':'Focus 25 min')+'</button>')+'</div>';
  var subs='<div class="sg"><p class="sg-h">Steps <span class="c">'+(t.subs.length?t.subs.filter(function(s){return s.d}).length+' of '+t.subs.length:'')+'</span></p>'+(t.subs.length?'<div class="inlist">'+t.subs.map(function(s,i){return '<div class="wl'+(s.d?' done':'')+'"><button class="tick" data-act="ts.sub|'+i+'" aria-pressed="'+s.d+'" aria-label="'+(s.d?'Untick ':'Tick ')+esc(s.n)+'"><span>'+ic('check')+'</span></button><span class="t"><span class="tt">'+esc(s.n)+'</span></span><button class="icon-btn" data-act="ts.subdel|'+i+'" aria-label="Delete step '+esc(s.n)+'">'+ic('x')+'</button></div>'}).join('')+'</div>':'')+'<form class="input-wrap" data-form="ts.subadd">'+ic('plus','icon--s lead')+'<input class="input" name="q" placeholder="Add a step" aria-label="Add a step"></form></div>';
  var deps=isNew?'':(t.deps.length||bl.length?'<div class="sg"><p class="sg-h">Order</p><div class="inlist">'+t.deps.map(function(id){var d=task(id);if(!d)return '';return '<div class="wl">'+'<span class="umk">'+ic(d.done?'circle-check':'lock')+'</span><span class="t">'+esc(d.n)+'<small style="display:block;color:var(--color-ink-2);font-size:13px">'+(d.done?'Done, so this can start':'Do this first')+'</small></span><button class="btn btn--plain btn--s" data-act="ts.unlink|'+id+'">'+ic('link')+'Unlink</button></div>'}).join('')+bl.map(function(d){return '<div class="wl"><span class="umk">'+ic('chevron-right')+'</span><span class="t">'+esc(d.n)+'<small style="display:block;color:var(--color-ink-2);font-size:13px">Waits for this one</small></span><button class="btn btn--plain btn--s" data-act="ts.unlinkb|'+d.id+'">'+ic('link')+'Unlink</button></div>'}).join('')+'</div></div>':'');
  var blocks='<div class="sg"><p class="sg-h">Do it during <span class="c">Schedule, today</span></p><div class="chips">'+S.blocks.map(function(n){return '<button class="chip" data-app="schedule" data-act="ts.block|'+esc(n)+'" aria-pressed="'+(t.blocks.indexOf(n)>=0)+'">'+esc(n)+'</button>'}).join('')+'</div></div>';
  var pri='<div class="sg"><p class="sg-h">Priority</p>'+seg('ts.pri',[[0,'None'],[1,'Low'],[2,'Medium'],[3,'High']],t.pri,'Priority')+'</div>';
  var rep='<div class="sg"><p class="sg-h">Repeat</p>'+seg('ts.rep',[['','Never'],['Daily','Daily'],['Weekly','Weekly'],['Monthly','Monthly']],t.rep,'Repeat')+'</div>';
  var list='<div class="sg"><p class="sg-h">List</p><div class="chips">'+S.lists.map(function(l){return '<button class="chip" data-act="ts.list|'+l+'" aria-pressed="'+(t.list===l)+'">'+l+'</button>'}).join('')+'</div></div>';
  var tags='<div class="sg"><p class="sg-h">Tags</p><div class="chips">'+S.tags.map(function(g){return '<button class="chip" data-act="ts.tag|'+g+'" aria-pressed="'+(t.tags.indexOf(g)>=0)+'">@'+g+'</button>'}).join('')+'</div></div>';
  var share=isNew?'':'<div class="sg"><p class="sg-h">Shared</p><div class="share">'+av('S')+'<span>'+(t.who==='to'?'Given to Sam<small>Sam sees it on their list'+(t.done&&t.by==='Sam'?'; ticked at '+t.at:'')+'</small>':t.who==='from'?'From Sam<small>Sam gave this to you</small>':t.done&&t.by==='Sam'?'Sam ticked it<small>at '+t.at+'</small>':'Only you<small>Give it to Sam to share the load</small>')+'</span>'+(t.who==='from'?'':'<button class="btn btn--secondary btn--s" data-act="give|'+t.id+'">'+(t.who==='to'?'Take back':'Give to Sam')+'</button>')+'</div></div>';
  var link='<div class="sg"><p class="sg-h">Link</p><div class="input-wrap">'+ic('link','icon--s lead')+'<input class="input" type="url" data-in="ts.link" value="'+esc(t.link)+'" placeholder="Paste a link" aria-label="Link"></div></div>';
  var notes='<div class="sg"><p class="sg-h">Notes</p><textarea class="input" data-in="ts.notes" placeholder="Add notes" aria-label="Notes">'+esc(t.notes)+'</textarea></div>';
  var blockedNote=b&&!t.done?'<div class="notice">'+ic('lock')+'<div class="notice-text"><p class="notice-title">Waiting on “'+esc(b.n)+'”</p><p>Finish that first, or unlink it below.</p></div></div>':'';
  var foot=isNew?'<div class="sheet-foot"><button class="btn btn--neutral" data-act="sheet.close">Cancel</button><button class="btn btn--primary" data-act="ts.add">'+ic('plus')+'Add task</button></div>':'<div class="sheet-foot"><button class="btn btn--del" data-act="del|'+t.id+'">'+ic('trash-2')+'Delete</button><span style="flex:1"></span><button class="btn btn--neutral" data-act="sheet.close" style="flex:none">Done</button></div>';
  return sheetHead(isNew?'New task':(sh.back?'<button class="icon-btn" data-act="sheet.back" aria-label="Back" style="margin-inline-start:-12px">'+ic('chevron-left')+'</button>':'')+'Task',sh.back?'':'')+'<div class="sheet-body"><input class="input ttl-in" data-in="ts.n" value="'+esc(t.n)+'" aria-label="Title" placeholder="What needs doing?">'+blockedNote+acts+when+subs+deps+blocks+pri+rep+list+tags+share+link+notes+'</div>'+foot}
function sheetDate(sh){var cur=sh.cur,h='<div class="sg"><p class="sg-h">Time <span class="c">optional</span></p><div class="chips">'+['','9:00','12:00','18:00','20:00'].map(function(x){return '<button class="chip" data-act="dt.time|'+x+'" aria-pressed="'+((sh.time||'')===x)+'">'+(x||'No time')+'</button>'}).join('')+'</div></div>';
  h+='<div class="sg"><p class="sg-h">Day</p><div class="cal" role="group" aria-label="Pick a day">'+['M','T','W','T','F','S','S'].map(function(d,i){return '<span class="dow" aria-hidden="true">'+d+'</span>'}).join('');
  for(var o=0;o<21;o++){h+='<button data-act="dt.pick|'+o+'" class="'+(o===0?'today':'')+'" aria-pressed="'+(cur===o)+'" aria-label="'+dLabel(o)+', '+dnum(o)+' '+dmon(o)+'">'+(dnum(o)===1?'<small>'+dmon(o)+'</small>':'')+dnum(o)+'</button>'}
  h+='</div></div><div class="chips"><button class="chip" data-act="dt.pick|null" aria-pressed="'+(cur===null)+'">'+ic('inbox','icon--s')+'Someday</button></div>';
  var n=sh.ids.length===1?task(sh.ids[0]):null;
  return sheetHead(n?'Move “'+esc(n.n)+'”':'Move '+sh.ids.length+' tasks')+'<div class="sheet-body"><p class="pv-note" style="font-size:15px">Tap a day to move '+(n?'it':'them')+'. You can undo.</p>'+h+'</div>'}
function sheetSearch(sh){var q=(sh.q||'').toLowerCase().trim(),R=S.tasks.filter(function(t){if(!q)return !t.done;return (t.n+' '+t.list+' '+t.tags.join(' ')+' '+t.notes).toLowerCase().indexOf(q)>=0}).sort(smart),open=R.filter(function(t){return !t.done}),done=R.filter(function(t){return t.done});
  function grp(n,L){return L.length?'<div class="sg"><p class="sg-h">'+n+' <span class="c">'+L.length+'</span></p><div class="inlist">'+L.map(function(t){return trow(t,{view:'all'}).replace('data-act="task|','data-act="stask|')}).join('')+'</div></div>':''}
  return sheetHead('Search To-Do')+'<div class="sheet-body srch"><div class="input-wrap">'+ic('search','icon--s lead')+'<input class="input" data-in="search" value="'+esc(sh.q||'')+'" placeholder="Titles, lists, tags and notes" aria-label="Search tasks" autofocus></div><div id="sres" style="display:grid;gap:18px">'+(R.length?grp(q?'Open':'Open tasks',open)+grp('Done',done):'<div class="wempty">'+ic('search')+'<span>No tasks match “'+esc(sh.q)+'”</span></div>')+'</div></div>'}
function sheetSelect(sh){var L=S.tasks.filter(function(t){return !t.done}).sort(smart),sel=sh.sel;
  return sheetHead(sel.length?sel.length+' selected':'Select tasks','<button class="btn btn--plain btn--s" data-act="ss.all">'+(sel.length===L.length?'None':'All')+'</button>')+'<div class="sheet-body"><div class="inlist" style="border-radius:16px;background:var(--color-fill);padding:0 12px 0 16px;display:grid">'+L.map(function(t){return trow(t,{view:'all',sel:sel}).replace(/tsel\|/g,'ss|')}).join('')+'</div></div><div class="sheet-foot"><button class="btn btn--secondary" data-act="bulk.done|sheet"'+(sel.length?'':' disabled')+'>'+ic('check')+'Complete</button><button class="btn btn--secondary" data-act="menu|bulkmove|sheet"'+(sel.length?'':' disabled')+'>'+ic('calendar-days')+'Move</button><button class="btn btn--secondary" data-act="bulk.del|sheet"'+(sel.length?'':' disabled')+'>'+ic('trash-2')+'Delete</button></div>'}
var TPL=[['Weekly reset','Home',0,['Tidy the desk','Plan meals for the week','Check the calendar together','Back up photos']],['Trip prep','Travel',4,['Check passports','Pack chargers','Hold the post','Ask a neighbour to water the plants','Print the tickets']],['Guests this weekend','Home',5,['Make up the guest room','Buy fresh flowers','Plan Saturday dinner']]];
function sheetTemplates(){return sheetHead('Templates')+'<div class="sheet-body"><p class="pv-note" style="font-size:15px">Add a set of tasks in one go. Make and edit templates in the To-Do app.</p>'+TPL.map(function(p,i){return '<div class="tpl"><div class="tr1"><span><b>'+p[0]+'</b><small>'+p[3].length+' tasks · '+p[1]+' · due '+dLabel(p[2]).toLowerCase()+'</small></span><button class="btn btn--primary btn--s" data-act="tpl|'+i+'">Add</button></div><ul>'+p[3].map(function(x){return '<li>'+x+'</li>'}).join('')+'</ul></div>'}).join('')+'</div>'}
function sheetTomorrow(){var T=upItems(1);return sheetHead('Tomorrow, Tuesday 15')+'<div class="sheet-body"><div class="inlist" style="display:grid;border-radius:16px;background:var(--color-fill);padding:0 12px 0 16px">'+(T.length?T.map(function(x){return urow(x)}).join(''):'<div class="wempty">Nothing yet</div>')+'</div><p class="pv-note" style="font-size:15px">Tick one now if it is already done. Move items here with Later › Tomorrow.</p></div>'}
function sheetSources(){return sheetHead('What Up next shows')+'<div class="sheet-body"><div class="inlist" style="display:grid;border-radius:16px;background:var(--color-fill);padding:0 12px 0 16px">'+['schedule','calendar','todo','training','diet','today'].map(function(a){return '<label class="toggle-row" data-app="'+a+'"><span>'+ic(APPI[a])+APPN[a]+'</span><input type="checkbox" class="toggle" data-chg="src|'+a+'"'+(S.src[a]?' checked':'')+' aria-label="Show '+APPN[a]+'"></label>'}).join('')+'</div><p class="pv-note" style="font-size:15px">Up next lists the next things from these apps, in time order.</p></div>'}
function sheetHTML(sh){var inner={task:sheetTask,date:sheetDate,search:sheetSearch,select:sheetSelect,templates:sheetTemplates,utom:sheetTomorrow,usrc:sheetSources}[sh.type](sh);var app=sh.type==='utom'||sh.type==='usrc'?'schedule':'todo';
  return '<div class="frame-scrim" data-act="sheet.close"></div><div class="sheet '+(UI.dev==='laptop'?'sheet--side':'sheet--bottom')+' wsheet" data-app="'+app+'" role="dialog" aria-modal="true" aria-label="'+({task:'Task',date:'Pick a date',search:'Search To-Do',select:'Select tasks',templates:'Templates',utom:'Tomorrow',usrc:'What Up next shows'}[sh.type])+'">'+inner+'</div>'}

/* ---------- the device ---------- */
function shellHTML(){var lap=UI.dev==='laptop',navApp=PAGE==='todo'?'todo':'schedule';
  var tabs='<div class="tabbar-wrap"><nav class="navbar glass glass-float" aria-label="Main" style="grid-template-columns:repeat(3,minmax(0,1fr))"><a href="#today" aria-current="page" data-act="nav|Today"><span class="nav-pill">'+ic('house')+'</span><span class="nav-label">Today</span></a><a href="#apps" data-act="nav|Apps"><span class="nav-pill">'+ic('layout-grid')+'</span><span class="nav-label">Apps</span></a><a href="#settings" data-act="nav|Settings"><span class="nav-pill">'+ic('settings')+'</span><span class="nav-label">Settings</span></a></nav><button class="tab-add" data-act="'+(PAGE==='todo'?'new|L':'nav|Add')+'" aria-label="Add">'+ic('plus')+'</button><button class="tab-search glass glass-float" data-act="nav|Search" aria-label="Search">'+ic('search')+'</button></div>';
  var side='<nav class="nav-side glass glass-float" aria-label="Home Hub"><div class="side-head"><span class="app-mark" data-app="today">'+ic('house')+'</span><b>Home Hub</b></div><button class="btn btn--primary side-add" data-act="'+(PAGE==='todo'?'new|L':'nav|Add')+'">'+ic('plus')+'Add</button><a href="#today" aria-current="page" data-act="nav|Today">'+ic('house')+'Today</a><a href="#apps" data-act="nav|Apps">'+ic('layout-grid')+'Apps</a><a href="#search" data-act="nav|Search">'+ic('search')+'Search</a><a href="#settings" data-act="nav|Settings">'+ic('settings')+'Settings</a><p class="side-label">Your apps</p>'+['todo','schedule','calendar','diet','training'].map(function(a){return '<a href="#'+a+'" data-app="'+a+'" data-act="open|'+a+'">'+ic(APPI[a])+APPN[a]+'</a>'}).join('')+'</nav>';
  var grid='<div class="wgrid-wrap"><div class="wgrid '+(lap?'g12':'g4')+'">'+board().map(function(w){return widget(w[0],w[1])}).join('')+'</div></div>',bh='<div class="bhead"><p>Monday, 14 December</p><h1>Today</h1></div>';
  /* phone: Today as pages, as in today-mockup.html (one screen each, swipe sideways, dots above the tab bar), so nothing sits under the tab bar at rest */
  var main=lap?'<main class="content" data-fid="board">'+bh+grid+'</main>':'<main class="content content--paged" data-fid="board"><div class="tpages" data-tp="board" aria-roledescription="pages" aria-label="Today pages"><div class="tpage">'+bh+grid+'</div></div></main>';
  return '<div class="shell" data-app="today"'+(UI.sheet?' data-overlay="1"':'')+'><div class="shell-grid">'+(lap?side:'')+'<div class="shell-main"><div class="topbar glass glass-bar"><div class="statusbar"><span>9:40</span><span class="island" aria-hidden="true"></span><svg class="sb-icons" aria-hidden="true"><use href="#i-status"/></svg></div></div>'+main+'</div></div>'+(lap?'':'<div class="edge" aria-hidden="true"></div><div class="tp-dots" role="group" aria-label="Pages"></div>'+tabs)+(UI.menu?menuHTML(UI.menu):'')+(UI.sheet?sheetHTML(UI.sheet):'')+'<div class="tlayer" id="toasts" aria-live="polite"></div></div>'}

var keepToast='';
function render(){var ae=document.activeElement,key=ae&&(ae.getAttribute('data-in')||ae.getAttribute('data-act')),caret=ae&&ae.selectionStart!=null?ae.selectionStart:null;
  var host=$('#dev'),c=$('.content',host),sb=$('.sheet-body',host),sc=c?c.scrollTop:0,ss=sb?sb.scrollTop:0,tb=$('.widget--T .widget-body',host),ts=tb?tb.scrollTop:0,tl=$('#toasts');keepToast=tl?tl.innerHTML:'';var tpb=$('.tpages',host);if(tpb&&tpb.clientWidth)UI.page=Math.round(tpb.scrollLeft/tpb.clientWidth);
  var box=$('#fbox');box.className='frame-box'+(UI.dev==='laptop'?' lap':'');
  host.setAttribute('data-size',UI.dev==='laptop'?'laptop':'compact');
  host.innerHTML=shellHTML();$('#toasts').innerHTML=keepToast;
  layout();paginate();fill();
  c=$('.content',host);if(c){c.scrollTop=sc;c.addEventListener('scroll',onScroll);onScroll.call(c)}sb=$('.sheet-body',host);if(sb&&UI.sheetKeep)sb.scrollTop=ss;UI.sheetKeep=true;tb=$('.widget--T .widget-body',host);if(tb)tb.scrollTop=ts;
  if(key){var el=host.querySelector('[data-in="'+key+'"]')||host.querySelector('[data-act="'+key.replace(/"/g,'\\"')+'"]');if(el){try{el.focus({preventScroll:true});if(caret!=null&&el.setSelectionRange)el.setSelectionRange(caret,caret)}catch(e){}}}
  var af=host.querySelector('.wsheet [autofocus]');if(af&&UI.sheet&&UI.sheet.fresh){UI.sheet.fresh=false;try{af.focus({preventScroll:true})}catch(e){}}
  $('#cap').innerHTML=UI.dev==='laptop'?'<b>Laptop 1440</b> · Tall 4 × 8, Wide 8 × 4, Large 4 × 4, Medium 4 × 2 and Small 2 × 2'+(PAGE==='todo'?', with Up next small beside it':', with To-Do small beside it'):'<b>Phone 390</b> · Small 2 × 2 (with '+(PAGE==='todo'?'Up next':'To-Do')+' small beside it), Medium 4 × 2 and Large 4 × 4. Scroll inside the phone.'}
/* deal the phone's widgets onto pages: a widget that would end below the page (above the dots) starts the next page */
function paginate(){var box=$('#dev .tpages');if(!box)return;var pg=$('.tpage',box),grid=$('.wgrid',pg),pages,lim=function(p){return p.getBoundingClientRect().bottom-parseFloat(getComputedStyle(p).paddingBottom)+.5};
  $$(':scope > .widget',grid).forEach(function(w){if(w.parentNode!==grid)grid.appendChild(w);if(w.getBoundingClientRect().bottom<=lim(pg)||grid.children.length===1)return;
    var np=document.createElement('div');np.className='tpage';np.innerHTML='<div class="wgrid-wrap"><div class="wgrid g4"></div></div>';box.appendChild(np);pg=np;grid=$('.wgrid',np);grid.appendChild(w)});
  pages=$$('.tpage',box);pages.forEach(function(p,i){p.setAttribute('aria-label','Page '+(i+1)+' of '+pages.length)});
  UI.page=Math.max(0,Math.min(UI.page||0,pages.length-1));box.scrollLeft=UI.page*box.clientWidth;tpDots();
  box.addEventListener('scroll',function(){clearTimeout(box._t);box._t=setTimeout(function(){UI.page=Math.round(box.scrollLeft/box.clientWidth);tpDots()},60)})}
function tpDots(){var box=$('#dev .tpages'),d=$('#dev .tp-dots');if(!box||!d)return;var n=$$('.tpage',box).length;d.innerHTML=n>1?Array.from({length:n},function(_,i){return '<button type="button" class="tp-dot" data-tp-go="'+i+'" aria-label="Page '+(i+1)+' of '+n+'"'+(i===UI.page?' aria-current="true"':'')+'><span></span></button>'}).join(''):''}
function tpGo(i,smooth){var box=$('#dev .tpages');if(!box)return;UI.page=i;box.scrollTo({left:i*box.clientWidth,behavior:smooth?'smooth':'auto'});tpDots()}
/* the page that holds an element (launch shortcuts show it before opening a menu on it) */
function tpShow(el){var box=$('#dev .tpages'),p=el&&el.closest('.tpage');if(!box||!p)return;tpGo($$('.tpage',box).indexOf(p),false)}
document.addEventListener('click',function(e){var d=e.target.closest('#dev .tp-dot');if(d)tpGo(+d.getAttribute('data-tp-go'),true)});
/* mouse: drag the page sideways like a swipe (not from a control) */
var tpd=null;
document.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse'||e.button!==0)return;var box=e.target.closest('#dev .tpages');if(!box||e.target.closest('button,a,input,textarea,select,label'))return;tpd={box:box,x:e.clientX,l:box.scrollLeft,moved:false}});
document.addEventListener('pointermove',function(e){if(!tpd)return;var dx=e.clientX-tpd.x;if(!tpd.moved&&Math.abs(dx)>8){tpd.moved=true;tpd.box.classList.add('tp-dragging');clearTimeout(press.t)}if(tpd.moved)tpd.box.scrollLeft=tpd.l-dx});
document.addEventListener('pointerup',function(e){if(!tpd)return;var t=tpd;tpd=null;if(!t.moved)return;press.fired=true;var w=t.box.clientWidth,dx=e.clientX-t.x,i=Math.round(t.l/w)+(dx<-40?1:dx>40?-1:0);t.box.classList.remove('tp-dragging');tpGo(Math.max(0,Math.min(i,$$('.tpage',t.box).length-1)),true)});
function onScroll(){var tb=this.parentNode.querySelector('.topbar');if(tb)tb.classList.toggle('is-scrolled',this.scrollTop>8)}
function layout(){var box=$('#fbox'),dev=$('#dev'),avail=box.parentNode.parentNode.clientWidth;
  if(UI.dev==='phone'){var w=Math.min(390,avail);dev.style.width=w+'px';dev.style.height='844px';dev.style.transform='';box.style.width=w+'px';box.style.height='844px';UI.scale=1;box.parentNode.style.width=w+'px'}
  else{var s=Math.min(1,avail/1440);dev.style.width='1440px';dev.style.height='auto';var h=Math.max(900,dev.scrollHeight);dev.style.height=h+'px';dev.style.transform='scale('+s+')';box.style.width=Math.floor(1440*s)+'px';box.style.height=Math.floor(h*s)+'px';box.parentNode.style.width=Math.floor(1440*s)+'px';UI.scale=s}}
function fill(){$$('#dev .widget-body, #dev .wcol').forEach(function(b){var xs=$$(':scope > .xr',b);if(!xs.length)return;xs.forEach(function(x){x.classList.remove('xr-on')});for(var i=0;i<xs.length;i++){xs[i].classList.add('xr-on');if(b.scrollHeight>b.clientHeight+.5){xs[i].classList.remove('xr-on');if(xs[i].classList.contains('wl')&&i>0&&xs[i-1].classList.contains('glab'))xs[i-1].classList.remove('xr-on');break}}})}

/* ---------- toast ---------- */
function toast(msg,undo,extra){var L=$('#toasts');if(!L)return;L.innerHTML='<div class="toast" role="status">'+ic('circle-check','icon--s')+'<span>'+msg+'</span>'+(extra?'<button class="toast-action" data-act="'+extra[1]+'">'+extra[0]+'</button>':'')+(undo?'<button class="toast-action" data-act="undo">Undo</button>':'')+'</div>';clearTimeout(toast.t);toast.t=setTimeout(function(){L.innerHTML=''},5200)}

/* ---------- actions ---------- */
function ufind(k){var all=upItems(0).concat(upItems(1));for(var i=0;i<all.length;i++)if(all[i].k===k)return all[i];return null}
function selIds(where){return where==='T'?(UI.tsel||[]):(UI.sheet&&UI.sheet.sel)||[]}
function draftOf(){return UI.sheet&&UI.sheet.id==='new'?UI.sheet.draft:task(UI.sheet&&UI.sheet.id)}
function closeSheet(){var sh=UI.sheet;if(sh&&sh.type==='task'&&sh.id!=='new'&&sh.open&&sh.open!==JSON.stringify(S)){HIST.push(sh.open);var t=task(sh.id);UI.sheet=null;render();toast('Saved changes to “'+esc(t?t.n:'task')+'”',true);return}
  UI.sheet=null;render()}
function openSheet(o){o.fresh=true;if(o.type==='task'&&o.id!=='new')o.open=JSON.stringify(S);UI.sheet=o;UI.menu=null;UI.sheetKeep=false;render()}
function moveTask(t,due){t.due=due;if(due==null||due>0){}return t}
var A={};
A.open=function(a){toast('Opens '+(APPN[a]||a));return 0};
A.nav=function(a){toast('Opens '+a);return 0};
A.undo=function(){var s=HIST.pop();if(s)S=JSON.parse(s);UI.menu=null;if(UI.sheet&&UI.sheet.type==='task'&&UI.sheet.id!=='new'&&!task(UI.sheet.id))UI.sheet=null;if(UI.sheet&&UI.sheet.type==='task'&&UI.sheet.id!=='new')UI.sheet.open=JSON.stringify(S);$('#toasts').innerHTML='';render();return 0};
A.tick=function(id,el){var t=task(id);if(!t)return;var b=blockedBy(t);if(b&&!t.done){toast('Waiting on “'+esc(b.n)+'”. Finish it first.',false,['Show','task|'+b.id]);return 0}
  snap();var slow=!t.done&&el&&el.closest('.widget--S,.widget--M,.un');t.done=!t.done;t.by='You';t.at='9:40';if(t.done&&UI.focus&&UI.focus.id===t.id)UI.focus=null;
  var msg=t.done?'Done: '+esc(t.n):'Not done: '+esc(t.n);if(slow){el.setAttribute('aria-pressed','true');setTimeout(function(){render();toast(msg,true)},380);return 0}render();toast(msg,true);return 0};
A.task=function(id){openSheet({type:'task',id:+id});return 0};
A.stask=function(id){openSheet({type:'task',id:+id,back:{type:'search',q:UI.sheet&&UI.sheet.q}});return 0};
A['sheet.back']=function(){var b=UI.sheet&&UI.sheet.back;if(UI.sheet&&UI.sheet.open&&UI.sheet.open!==JSON.stringify(S))HIST.push(UI.sheet.open);UI.sheet=null;if(b)openSheet(b);else render();return 0};
A.new=function(size){var p=parse(UI.draft[size]||'');openSheet({type:'task',id:'new',size:size,draft:{id:0,n:p.n,due:p.due,time:p.time,list:p.list||'Home',tags:p.tags,pri:p.pri,rep:'',link:'',notes:'',subs:[],deps:[],blocks:[],who:'',done:false}});return 0};
A.rowmenu=function(id,el){openMenu('row',id,el);return 0};
A.menu=function(type,arg,el){openMenu(type,arg,el);return 0};
A['menu.close']=function(){UI.menu=null;render();return 0};
A.move=function(id,due){var t=task(id);UI.menu=null;snap();t.due=due==='null'?null:+due;render();toast('Moved to '+dLabel(t.due).toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)/,function(x){return x.charAt(0).toUpperCase()+x.slice(1)})+': '+esc(t.n),true);return 0};
A.date=function(id){var t=task(id);openSheet({type:'date',ids:[+id],cur:t.due,time:t.time});return 0};
A.give=function(id){var t=task(id);UI.menu=null;snap();t.who=t.who==='to'?'':'to';if(UI.sheet&&UI.sheet.open)UI.sheet.open=JSON.stringify(S);render();toast(t.who==='to'?'Given to Sam: '+esc(t.n):'Taken back: '+esc(t.n),true);return 0};
A.del=function(id){var t=task(id);UI.menu=null;snap();S.tasks=S.tasks.filter(function(x){return x!==t});S.tasks.forEach(function(x){x.deps=x.deps.filter(function(d){return d!==t.id})});if(UI.focus&&UI.focus.id===t.id)UI.focus=null;if(UI.sheet&&UI.sheet.type==='task')UI.sheet=null;render();toast('Deleted “'+esc(t.n)+'”',true);return 0};
A.view=function(size,v){UI.view[size]=v;UI.menu=null;render();return 0};
A.filter=function(size,v){UI.menu=null;if(!v)delete UI.filter[size];else{var p=v.split(':');UI.filter[size]=p[0]==='list'?{list:p[1]}:{tag:p[1]}}render();return 0};
A['filter.clear']=function(size){delete UI.filter[size];render();return 0};
A.select=function(size){UI.menu=null;if(size==='T'){UI.tsel=[];render()}else openSheet({type:'select',sel:[]});return 0};
A.tsel=function(id){var i=UI.tsel.indexOf(+id);if(i>=0)UI.tsel.splice(i,1);else UI.tsel.push(+id);render();return 0};
A['tsel.all']=function(){UI.tsel=S.tasks.filter(function(t){return !t.done&&passes(t,UI.filter.T)}).map(function(t){return t.id});render();return 0};
A['tsel.cancel']=function(){UI.tsel=null;render();return 0};
A.ss=function(id){var s=UI.sheet.sel,i=s.indexOf(+id);if(i>=0)s.splice(i,1);else s.push(+id);render();return 0};
A['ss.all']=function(){var L=S.tasks.filter(function(t){return !t.done});UI.sheet.sel=UI.sheet.sel.length===L.length?[]:L.map(function(t){return t.id});render();return 0};
function bulkEnd(where,msg){if(where==='T')UI.tsel=null;else UI.sheet=null;UI.menu=null;render();toast(msg,true)}
A['bulk.done']=function(where){var ids=selIds(where).slice();snap();ids.forEach(function(id){var t=task(id);if(t){t.done=true;t.by='You';t.at='9:40'}});bulkEnd(where,'Completed '+ids.length+' task'+(ids.length===1?'':'s'));return 0};
A['bulk.del']=function(where){var ids=selIds(where).slice();snap();S.tasks=S.tasks.filter(function(t){return ids.indexOf(t.id)<0});bulkEnd(where,'Deleted '+ids.length+' task'+(ids.length===1?'':'s'));return 0};
A['bulk.move']=function(where,due){var ids=selIds(where).slice();snap();var d=due==='null'?null:+due;ids.forEach(function(id){var t=task(id);if(t)t.due=d});bulkEnd(where,'Moved '+ids.length+' to '+dLabel(d).toLowerCase());return 0};
A['bulk.date']=function(where){var ids=selIds(where).slice();if(where==='T')UI.tsel=null;openSheet({type:'date',ids:ids,cur:-99,time:''});return 0};
A['dt.time']=function(x){UI.sheet.time=x;render();return 0};
A['dt.pick']=function(o){var sh=UI.sheet,d=o==='null'?null:+o;if(sh.back){var t=draftOf.call(null);var bk=sh.back;UI.sheet=bk;t=draftOf();t.due=d;if(sh.time!==undefined)t.time=sh.time;UI.sheetKeep=false;render();return 0}
  snap();sh.ids.forEach(function(id){var t=task(id);if(t){t.due=d;t.time=sh.ids.length===1?(sh.time||''):t.time}});UI.sheet=null;render();var one=sh.ids.length===1?task(sh.ids[0]):null;toast('Moved '+(one?'“'+esc(one.n)+'”':sh.ids.length+' tasks')+' to '+dLabel(d)+(one&&one.time?' '+one.time:''),true);return 0};
A.tpl=function(i){var p=TPL[i];snap();p[3].forEach(function(n){S.tasks.push({id:S.nextId++,n:n,due:p[2],time:'',list:p[1],tags:[],pri:0,rep:'',link:'',notes:'',subs:[],deps:[],blocks:[],who:'',done:false,by:'',at:''})});UI.sheet=null;render();toast('Added '+p[3].length+' tasks from '+p[0],true);return 0};
A.tdone=function(){UI.tdone=!UI.tdone;render();return 0};
A.sheet=function(type){UI.menu=null;openSheet({type:type,q:'',sel:[]});return 0};
A['sheet.close']=function(){closeSheet();return 0};
/* task sheet */
A['ts.due']=function(v){var t=draftOf();t.due=v==='null'?null:+v;render();return 0};
A['ts.date']=function(){var t=draftOf(),back=UI.sheet;openSheet({type:'date',ids:[t.id],cur:t.due,time:t.time,back:back});return 0};
A['ts.pri']=function(v){draftOf().pri=+v;render();return 0};
A['ts.rep']=function(v){draftOf().rep=v;render();return 0};
A['ts.list']=function(v){var t=draftOf();t.list=t.list===v?'':v;render();return 0};
A['ts.tag']=function(v){var t=draftOf(),i=t.tags.indexOf(v);if(i>=0)t.tags.splice(i,1);else t.tags.push(v);render();return 0};
A['ts.block']=function(v){var t=draftOf(),i=t.blocks.indexOf(v);if(i>=0)t.blocks.splice(i,1);else t.blocks.push(v);render();return 0};
A['ts.sub']=function(i){var s=draftOf().subs[+i];s.d=!s.d;render();return 0};
A['ts.subdel']=function(i){var t=draftOf(),s=t.subs[+i];if(UI.sheet.id!=='new'){snap();t.subs.splice(+i,1);UI.sheet.open=UI.sheet.open;render();toast('Deleted step “'+esc(s.n)+'”',true)}else{t.subs.splice(+i,1);render()}return 0};
A['ts.unlink']=function(id){var t=draftOf(),d=task(id);snap();t.deps=t.deps.filter(function(x){return x!==+id});render();toast('Unlinked “'+esc(d.n)+'”',true);return 0};
A['ts.unlinkb']=function(id){var t=draftOf(),d=task(id);snap();d.deps=d.deps.filter(function(x){return x!==t.id});render();toast('Unlinked “'+esc(d.n)+'”',true);return 0};
A['ts.done']=function(){var t=draftOf();var b=blockedBy(t);if(b&&!t.done){toast('Waiting on “'+esc(b.n)+'”. Finish it first.',false);return 0}if(UI.sheet.open)HIST.push(UI.sheet.open);else snap();t.done=!t.done;t.by='You';t.at='9:40';if(t.done&&UI.focus&&UI.focus.id===t.id)UI.focus=null;UI.sheet=null;render();toast((t.done?'Done: ':'Not done: ')+esc(t.n),true);return 0};
A['ts.focus']=function(){var t=draftOf();UI.focus={id:t.id,end:Date.now()+25*60000,paused:false};if(UI.sheet.open&&UI.sheet.open!==JSON.stringify(S))HIST.push(UI.sheet.open);UI.sheet=null;render();toast('Focus 25 min: '+esc(t.n),false,['End','focus.end']);return 0};
A['focus.pause']=function(){var f=UI.focus;if(!f)return 0;if(f.paused){f.end=Date.now()+f.left;f.paused=false}else{f.left=Math.max(0,f.end-Date.now());f.paused=true}render();return 0};
A['focus.end']=function(){var f=UI.focus;if(!f)return 0;var t=task(f.id),mins=Math.max(1,Math.round((25*60000-(f.paused?f.left:Math.max(0,f.end-Date.now())))/60000));UI.focus=null;if(UI.sheet&&UI.sheet.type==='task')UI.sheet.open=UI.sheet.open;render();toast('Focus ended after '+mins+' min'+(t?': '+esc(t.n):''),false,t&&!t.done?['Mark done','tick|'+t.id]:null);return 0};
A['ts.add']=function(){var t=UI.sheet.draft;if(!t.n.trim()){var i=$('#dev [data-in="ts.n"]');if(i){i.focus();i.setAttribute('aria-invalid','true')}toast('Give the task a name first');return 0}snap();t.id=S.nextId++;S.tasks.unshift(t);if(UI.sheet.size)UI.draft[UI.sheet.size]='';UI.sheet=null;render();toast('Added “'+esc(t.n)+'” · '+dLabel(t.due)+(t.time?' '+t.time:''),true);return 0};
/* Up next */
A.udo=function(k,el){var x=ufind(k);if(!x)return 0;snap();if(x.app==='todo'){var t=task(x.ref);t.done=true;t.by='You';t.at='9:40'}else{S.up.forEach(function(u){if(u.id===k)u.done=true})}
  var msg={tick:'Done: ',ate:'Eaten: ',drank:'Drank: '}[x.act]+esc(x.n);if(el&&el.classList.contains('tick')){el.setAttribute('aria-pressed','true');setTimeout(function(){render();toast(msg,true)},380)}else{render();toast(msg,true)}return 0};
A.uopen=function(k){var x=ufind(k);UI.menu=null;if(x&&x.app==='todo'){openSheet({type:'task',id:x.ref});return 0}render();toast('Opens '+(x?esc(x.n)+' in '+APPN[x.app]:'the app'));return 0};
A.ulater=function(k,how){var x=ufind(k);UI.menu=null;if(!x)return 0;snap();var base=laterBase(x),m=how==='eve'?1140:how==='tom'?null:base+ +how,lab;
  if(x.app==='todo'){var t=task(x.ref);if(m==null){t.due=1;lab='tomorrow'}else{t.time=fmt(m);lab=fmt(m)}}
  else S.up.forEach(function(u){if(u.id!==k)return;if(m==null){u.day=1;u.now=false;lab='tomorrow'}else{u.m=m;u.now=false;lab=fmt(m)}});
  render();toast('Moved to '+lab+': '+esc(x.n),true);return 0};
function openMenu(type,arg,el){var host=$('#dev .shell'),r=host.getBoundingClientRect(),a=el?el.getBoundingClientRect():r,s=UI.scale||1,W=host.offsetWidth,H=host.offsetHeight;
  var x=(a.right-r.left)/s-240,y=(a.bottom-r.top)/s+6;x=Math.max(8,Math.min(W-248,x));UI.menu={type:type,arg:arg,x:x,y:y,app:(type==='ulater'||type==='umore')?'schedule':'todo'};render();
  var m=$('#dev .menu');if(m){var mh=m.offsetHeight;if(y+mh>H-12){y=Math.max(8,(a.top-r.top)/s-mh-6);m.style.top=y+'px';UI.menu.y=y}var f=m.querySelector('button');if(f)try{f.focus({preventScroll:true})}catch(e){}}}

/* ---------- events ---------- */
var press={t:0,fired:false};
document.addEventListener('pointerdown',function(){press.fired=false},true);
document.addEventListener('click',function(e){if(press.fired){press.fired=false;e.preventDefault();return}
  var el=e.target.closest('[data-act]');if(!el)return;if(el.tagName==='A')e.preventDefault();if(el.disabled||el.getAttribute('aria-disabled')==='true'&&el.getAttribute('data-act')!=='ts.done')return;
  var p=el.getAttribute('data-act').split('|'),k=p[0];
  if(k==='launch'){launch(p[1]);return}
  if(A[k]){A[k].apply(null,p.slice(1).concat([el]))}});
document.addEventListener('submit',function(e){var f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();var p=f.getAttribute('data-form').split('|'),q=f.q?f.q.value.trim():'';
  if(p[0]==='add'){if(!q)return;var r=parse(q);if(!r.n){toast('Add a few words for the task');return}snap();var t={id:S.nextId++,n:r.n,due:r.due,time:r.time,list:r.list||(r.due==null?'Home':'Home'),tags:r.tags,pri:r.pri,rep:'',link:'',notes:'',subs:[],deps:[],blocks:[],who:'',done:false,by:'',at:''};S.tasks.unshift(t);UI.draft[p[1]]='';
    if(t.due!==0&&UI.view[p[1]]==='today'){}render();var inp=$('#dev [data-in="add|'+p[1]+'"]');if(inp)inp.focus();toast('Added “'+esc(t.n)+'” · '+dLabel(t.due)+(t.time?' '+t.time:''),true)}
  else if(p[0]==='ts.subadd'){if(!q)return;draftOf().subs.push({n:q.charAt(0).toUpperCase()+q.slice(1),d:false});render();var si=$('#dev [data-form="ts.subadd"] input');if(si)si.focus()}});
document.addEventListener('input',function(e){var el=e.target,k=el.getAttribute('data-in');if(!k)return;var p=k.split('|');
  if(p[0]==='add'){UI.draft[p[1]]=el.value;var pp=$('#pp-'+p[1]);if(pp){var r=parse(el.value);pp.hidden=!el.value.trim();pp.innerHTML=parseChips(r)}fill();return}
  if(p[0]==='search'){UI.sheet.q=el.value;var holder=document.createElement('div');holder.innerHTML=sheetSearch(UI.sheet);$('#sres').innerHTML=$('#sres',holder).innerHTML;return}
  var t=draftOf();if(!t)return;if(k==='ts.n'){t.n=el.value;el.removeAttribute('aria-invalid')}else if(k==='ts.time'){var v=el.value.trim();t.time=/^\d{1,2}:\d\d$/.test(v)?v:(v===''?'':t.time)}else if(k==='ts.link')t.link=el.value;else if(k==='ts.notes')t.notes=el.value});
document.addEventListener('change',function(e){var el=e.target,k=el.getAttribute('data-chg');if(!k)return;var p=k.split('|');if(p[0]==='src'){S.src[p[1]]=el.checked;render()}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(UI.menu){UI.menu=null;render()}else if(UI.sheet)closeSheet()}});
/* press and hold (or right-click) a row for its menu */
document.addEventListener('pointerdown',function(e){var row=e.target.closest('#dev .widget [data-tid],#dev .widget [data-ukey]');if(!row||e.target.closest('.tick,.sbox,.more')||UI.tsel)return;clearTimeout(press.t);press.fired=false;
  press.t=setTimeout(function(){press.fired=true;var id=row.getAttribute('data-tid');if(id)openMenu('row',id,row);else openMenu('ulater',row.getAttribute('data-ukey'),row)},520)});
['pointerup','pointercancel','pointerleave'].forEach(function(ev){document.addEventListener(ev,function(){clearTimeout(press.t)},true)});
document.addEventListener('pointermove',function(e){if(press.t&&(Math.abs(e.movementX)+Math.abs(e.movementY))>6)clearTimeout(press.t)});
document.addEventListener('contextmenu',function(e){var row=e.target.closest('#dev .widget [data-tid],#dev .widget [data-ukey]');if(!row)return;e.preventDefault();var id=row.getAttribute('data-tid');if(id)openMenu('row',id,row);else openMenu('ulater',row.getAttribute('data-ukey'),row)});
/* drag the grabber or the sheet's header down to close */
var drag=null;
document.addEventListener('pointerdown',function(e){var g=e.target.closest('#dev .wsheet.sheet--bottom .sheet-grab,#dev .wsheet.sheet--bottom .sheet-head');if(!g||e.target.closest('button,input'))return;var sh=g.closest('.wsheet');drag={y:e.clientY,sh:sh,dy:0};sh.classList.add('dragging');try{g.setPointerCapture(e.pointerId)}catch(x){}});
document.addEventListener('pointermove',function(e){if(!drag)return;drag.dy=Math.max(0,(e.clientY-drag.y)/(UI.scale||1));drag.sh.style.transform='translateY('+drag.dy+'px)'});
document.addEventListener('pointerup',function(){if(!drag)return;var d=drag;drag=null;d.sh.classList.remove('dragging');if(d.dy>90){closeSheet()}else{d.sh.classList.add('settle');d.sh.style.transform='';setTimeout(function(){d.sh.classList.remove('settle')},320)}});
setInterval(function(){if(!UI.focus)return;var v=focusLeft();$$('[data-focus-left]').forEach(function(n){n.textContent=v});if(!UI.focus.paused&&UI.focus.end<=Date.now()){var t=task(UI.focus.id);UI.focus=null;render();toast('Focus done: '+esc(t?t.n:''),false,t&&!t.done?['Mark done','tick|'+t.id]:null)}},1000);

/* ---------- page controls ---------- */
function segSet(id,v){$$('#'+id+' [data-v]').forEach(function(b){b.setAttribute('aria-checked',String(b.getAttribute('data-v')===v))})}
$('#c-look').addEventListener('click',function(e){var b=e.target.closest('[data-v]');if(!b)return;UI.look=b.getAttribute('data-v');document.documentElement.setAttribute('data-look',UI.look);segSet('c-look',UI.look);try{localStorage.setItem('hh-look',UI.look)}catch(x){}render()});
$('#c-dev').addEventListener('click',function(e){var b=e.target.closest('[data-v]');if(!b)return;UI.dev=b.getAttribute('data-v');UI.menu=null;segSet('c-dev',UI.dev);render()});
$('#c-reset').addEventListener('click',function(){S=fresh();HIST=[];UI.sheet=null;UI.menu=null;UI.focus=null;UI.tsel=null;UI.filter={};UI.view={L:'today',W:'today'};UI.draft={};render();toast('Sample data reset')});
function launch(what){var f=$('#s-board');UI.menu=null;
  var L={task:function(){A.task(1)},blocked:function(){A.task(6)},newtask:function(){UI.draft.L='Call Sam fri 6pm #errands @call !';A.new('L')},date:function(){A.date(4)},search:function(){A.sheet('search')},select:function(){A.select('L')},templates:function(){A.sheet('templates')},
    utom:function(){A.sheet('utom')},usrc:function(){A.sheet('usrc')},
    row:function(){var b=$('#dev .widget--L [data-act^="rowmenu|"]');UI.sheet=null;render();b=$('#dev .widget--L [data-act^="rowmenu|"]');if(b)A.rowmenu(b.getAttribute('data-act').split('|')[1],b)},
    views:function(){UI.sheet=null;render();var b=$('#dev .widget--L [data-act="menu|views|L"]');if(b)A.menu('views','L',b)},
    filter:function(){UI.sheet=null;render();var b=$('#dev .widget--L [data-act="menu|filter|L"]');if(b)A.menu('filter','L',b)},
    tmore:function(){UI.sheet=null;render();var b=$('#dev .widget--L [data-act="menu|tmore|L"]');if(b)A.menu('tmore','L',b)},
    ulater:function(){UI.sheet=null;render();var b=$('#dev .widget--L [data-act^="menu|ulater|"]');if(b)A.menu('ulater',b.getAttribute('data-act').split('|')[2],b)},
    umore:function(){UI.sheet=null;render();var b=$('#dev .widget--L [data-act="menu|umore|L"]');if(b)A.menu('umore','L',b)},
    focus:function(){UI.sheet=null;UI.focus={id:1,end:Date.now()+25*60000,paused:false};render()},
    tall:function(){if(UI.dev!=='laptop'){UI.dev='laptop';segSet('c-dev','laptop')}UI.sheet=null;UI.tsel=[];render()}};
  if(L[what]){if(/^(row|views|filter|tmore|ulater|umore)$/.test(what)){var w=$('#dev .widget--L');if(w&&UI.dev==='phone')tpShow(w)}L[what]()}
  f.scrollIntoView({behavior:'smooth',block:'start'})}
window.addEventListener('resize',function(){layout()});
try{var lk=localStorage.getItem('hh-look');if(lk&&/^(precision|almanac|daylight)$/.test(lk)){UI.look=lk;document.documentElement.setAttribute('data-look',lk);segSet('c-look',lk)}}catch(x){}
$('#jobs').innerHTML=jobsHTML();
render();
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){layout();fill()});

function jobsHTML(){var J=PAGE==='todo'?[
  ['Quick add with smart text (dates, times, #list, @tag, !priority) and its preview','L, Wide, Tall: add field; chips under it show what was understood','1 + typing'],
  ['Add with all details','Settings icon in the add field (or the Add button) opens the task sheet, then Add task','2'],
  ['See today’s list and “Do this first”','S count and first task; M today’s tasks; L, Wide: Today tab, first row says Do this first','0'],
  ['Tick a task done or undone (blocked tasks explain why)','Tick circle on every row in S, M, L, Wide, Tall; a dashed circle explains the wait','1'],
  ['Undo','Undo in the toast after every change','1'],
  ['Switch view: Today, Pending, Upcoming, Week, All, Done','L, Wide tabs: Today, Upcoming, Week (1 tap); More: Pending, All, Done (2 taps); Tall shows the whole week','1–2'],
  ['Filter by list or tag','Filter icon in the L, Wide, Tall header › a list or @tag; chip with × clears it','2'],
  ['Edit the title and details (dates, priority, repeat, list, link, notes)','Tap a task › task sheet; changes save as you go, Undo on close','2'],
  ['Subtasks: add, tick, delete','Task sheet › Steps','2'],
  ['Dependencies: see and unlink','Row says Waiting on…; task sheet › Order › Unlink','2'],
  ['Attach a task to Schedule blocks','Task sheet › Do it during (today’s blocks)','2'],
  ['Reschedule an overdue task (today, tomorrow, a date)','Row … (or press and hold) › Today or Tomorrow; Pick a date › a day','2 (date: 3)'],
  ['Hand a task to the partner; see who ticked it','Row … › Give to Sam; rows say Given to Sam, From Sam, Sam ticked it','2'],
  ['Delete a task','Row … › Delete, or Delete in the task sheet; Undo','2'],
  ['Focus 25 minutes on a task','Task sheet › Focus 25 min; the focus strip in L, Wide, Tall pauses or ends it','2'],
  ['Search all tasks','Search icon in the L, Wide, Tall header › type','1 + typing'],
  ['Bulk select: complete, move, delete','Header … › Select tasks: in place on Tall, a sheet elsewhere › tick tasks › Complete, Move or Delete','3 + one per task'],
  ['Apply a saved template','Header … › Templates › Add','3']]:[
  ['See the next things with time and app','S: the next thing and its action; M: next two; L: next three or more; Wide: today and tomorrow; Tall: next, evening, tomorrow','0'],
  ['Open an item in its app','Tap the item (a To-Do item opens its task sheet right here)','1'],
  ['Do the next item in place (tick, Ate it, Drank it)','The circle on the row, in the item’s app colour; S has the labelled button','1'],
  ['Move an item later','Row … (or press and hold) › In 30 minutes, In 1 hour, This evening, Tomorrow','2'],
  ['See tomorrow’s first items','Wide and Tall show Tomorrow; L: Tomorrow line opens the sheet; header … › Tomorrow','0 (Wide, Tall), 1 (L)']];
  return '<table class="jobs"><thead><tr><th>#</th><th>Core job</th><th>Where it is done</th><th>Taps from Today</th></tr></thead><tbody>'+J.map(function(j,i){return '<tr><td>'+(i+1)+'</td><td>'+j[0]+'</td><td>'+j[1]+'</td><td class="n">'+j[2]+'</td></tr>'}).join('')+'</tbody></table>'}
})();
