/* ---------- shared widget-page frame: looks, devices, Today board, sheets, toast with Undo ---------- */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function ic(n,c){return '<svg class="icon '+(c||'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function tk(act,on,label,dis){return '<button type="button" class="tick" data-act="'+act+'" aria-pressed="'+(!!on)+'" aria-label="'+esc(label)+'"'+(dis?' disabled':'')+'><span>'+ic('check')+'</span></button>'}
function btn(act,label,cls,icon,extra){return '<button type="button" class="btn btn--s '+(cls||'btn--secondary')+'" data-act="'+act+'"'+(extra||'')+'>'+(icon?ic(icon,'icon--s'):'')+'<span>'+label+'</span></button>'}
function segHTML(act,opts,cur,label,cls){return '<div class="seg'+(cls?' '+cls:'')+'" role="radiogroup" aria-label="'+esc(label)+'">'+opts.map(function(o){var v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return '<button type="button" role="radio" aria-checked="'+(cur===v)+'" data-act="'+act+'|'+v+'">'+t+'</button>'}).join('')+'</div>'}
var UI={look:'precision',dev:'phone',sheet:null,enter:false,pop:null};
var HIST=[];
function look(){return UI.look}
function lap(){return UI.dev==='laptop'}
/* a widget: the header opens the app (WID-017); body per size */
function widget(size,body,o){o=o||{};var cls={S:'S',M:'M',L:'L',W:'W',T:'T'}[size];
  return '<section class="widget widget--'+cls+'" data-app="'+APP.key+'" data-size="'+size+'" aria-label="'+esc(APP.name+' widget, '+({S:'small',M:'medium',L:'large',W:'wide',T:'tall'}[size])+(o.v?', '+o.v:''))+'"'+(o.style?' style="'+o.style+'"':'')+'>'+
   '<a class="widget-head" href="#open" data-act="open">'+ic(APP.icon,'icon--s')+'<span>'+(o.title||APP.name)+'</span>'+(o.tools||'')+ic('chevron-right','icon--s chev')+'</a><div class="widget-body">'+body+'</div></section>'}
/* ---------- the frame: Today on a phone (390 x 844) or a laptop (1440, board context) ---------- */
function statusbar(){return '<div class="statusbar"><span class="sb-time">'+APP.clock+'</span><span class="island" aria-hidden="true"></span><svg class="sb-icons" aria-hidden="true"><use href="#i-status"/></svg></div>'}
var NAV=[['house','Today','today'],['layout-grid','Apps','apps'],['search','Search','search'],['settings','Settings','settings']];
var SIDEAPPS=[['skin','Skin','sparkles'],['pledge','Pledge','flag'],['diet','Diet','apple'],['todo','To-Do','circle-check-big'],['schedule','Schedule','calendar-clock'],['training','Training','dumbbell'],['chores','Chores','spray-can'],['grocery','Grocery','shopping-basket']];
function shellHTML(){var L=lap(),sh=UI.sheet;
  var side='<nav class="nav-side glass glass-float" aria-label="Home Hub"><div class="side-head"><span class="app-mark">'+ic('house')+'</span><b>Home Hub</b></div><button class="btn btn--primary side-add" data-act="nav|add" aria-label="Add">'+ic('plus')+'<span class="side-only">Add</span></button>'+
   NAV.map(function(n){return '<a href="#'+n[2]+'" data-act="nav|'+n[2]+'"'+(n[2]==='today'?' aria-current="page"':'')+'><span class="nav-pill">'+ic(n[0])+'</span><span class="nav-label">'+n[1]+'</span></a>'}).join('')+
   '<p class="side-label">Your apps</p>'+SIDEAPPS.map(function(a){return '<a href="#'+a[0]+'" class="side-only" data-app="'+a[0]+'" data-act="nav|'+a[1]+'"><span class="nav-pill" style="color:var(--color-graphic)">'+ic(a[2])+'</span>'+a[1]+'</a>'}).join('')+'</nav>';
  var tabbar='<div class="tabbar-wrap"><nav class="navbar glass glass-float" aria-label="Main" style="grid-template-columns:repeat(3,minmax(0,1fr))">'+NAV.filter(function(n){return n[2]!=='search'}).map(function(n){return '<a href="#'+n[2]+'" aria-label="'+n[1]+'" data-act="nav|'+n[1]+'"'+(n[2]==='today'?' aria-current="page"':'')+'><span class="nav-pill">'+ic(n[0])+'</span><span class="nav-label">'+n[1]+'</span></a>'}).join('')+'</nav><button class="tab-add" data-act="nav|add" aria-label="Add">'+ic('plus')+'</button><button class="tab-search glass glass-float" data-act="nav|Search" aria-label="Search">'+ic('search')+'</button></div>';
  var sky=look()==='daylight'?'<div class="sky sky--band wsky" aria-hidden="true"></div>':'';
  return '<div class="shell'+(sh?' has-sheet':'')+'" data-app="today" id="shell"'+(sh?' data-overlay="1"':'')+'><div class="shell-grid">'+side+
   '<div class="shell-main">'+(look()==='daylight'?'<div class="c-topbar" aria-hidden="true">Today</div>':'')+'<div class="topbar glass glass-bar">'+statusbar()+'<header class="appbar"><span></span><h2 class="appbar-small">Today</h2><div class="trail"></div></header></div>'+
   '<main class="content" data-fid="f">'+sky+'<div class="lt"><p class="lt-date">'+APP.date+'</p><h1>Today</h1></div>'+APP.board(L)+'</main></div></div>'+
   (L?'':'<div class="edge" aria-hidden="true"></div>'+tabbar)+(sh?sheetWrap(sh):'')+(UI.pop?popHTML():'')+'</div>'}
function sheetWrap(sh){var o=APP.sheet(sh);if(!o)return '';var L=lap();
  return '<div class="frame-scrim" data-act="sheet.close" aria-hidden="true"></div><div class="sheet wsheet '+(L?'sheet--side':'sheet--bottom')+(UI.enter?' enter':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(o.title)+'" data-app="'+(o.app||APP.key)+'">'+
   (L?'':'<div class="grab-zone" data-grab="1"><div class="sheet-grab"></div></div>')+
   '<div class="sheet-head" data-grab="1">'+(o.back?'<button class="icon-btn" data-act="'+o.back+'" aria-label="Back">'+ic('chevron-left')+'</button>':'')+'<div class="sh-t"><h3>'+o.title+'</h3>'+(o.sub?'<p>'+o.sub+'</p>':'')+'</div><button class="icon-btn icon-btn--close" data-act="sheet.close" aria-label="Close">'+ic('x')+'</button></div>'+
   '<div class="sheet-body">'+o.body+'</div>'+(o.foot?'<div class="sheet-foot">'+o.foot+'</div>':'')+'</div>'}
function popHTML(){var p=UI.pop;return '<div class="pop-scrim" data-act="pop.close" aria-hidden="true"></div><div class="popover glass glass-float wpop" role="menu" aria-label="'+esc(p.label)+'" data-app="'+APP.key+'" style="top:'+p.y+'px;left:'+p.x+'px">'+p.items.map(function(i){return '<button type="button" role="menuitem" data-act="'+i[2]+'">'+ic(i[0])+'<span>'+i[1]+'</span>'+(i[3]?'<small>'+i[3]+'</small>':'')+'</button>'}).join('')+'</div>'}
/* ---------- render, fit, scale ---------- */
function render(){var c=$('#f .content'),y=c?c.scrollTop:0,sb=$('#f .sheet-body'),sy=sb?sb.scrollTop:0;var act=document.activeElement,fa=act&&act.getAttribute&&act.getAttribute('data-act');
  var D=lap()?{w:1440,h:APP.lapH||1040,size:'large'}:{w:390,h:844,size:'compact'};
  $('#stage').innerHTML='<figure class="frame"><div class="frame-box" data-w="'+D.w+'" data-h="'+D.h+'"><div class="device" id="f" data-size="'+D.size+'" data-theme="light" data-app="today" style="width:'+D.w+'px;height:'+D.h+'px">'+shellHTML()+'</div></div><figcaption>'+(lap()?'<b>Laptop</b> · 1440, Today board with the right panel hidden (12 columns): Wide 8 × 4, Tall 4 × 8, Large, Medium and Small':'<b>Phone</b> · 390 × 844, Today: Small, Medium and Large')+'</figcaption></figure>';
  scaleFrames();fit();var c2=$('#f .content');if(c2){c2.scrollTop=y;onScroll(c2);c2.addEventListener('scroll',function(){onScroll(c2)},{passive:true})}
  var sb2=$('#f .sheet-body');if(sb2&&!UI.enter)sb2.scrollTop=sy;
  if(UI.enter){var s=$('#f .wsheet');setTimeout(function(){if(s){s.classList.remove('enter');var f=s.querySelector('.sheet-body button,.sheet-body input,.sheet-body textarea')||s.querySelector('[data-act="sheet.close"]');}},420);UI.enter=false}
  if(fa){var el=$('#f [data-act="'+fa.replace(/"/g,'\\"')+'"]')||$('[data-act="'+fa.replace(/"/g,'\\"')+'"]');if(el)try{el.focus({preventScroll:true})}catch(e){}}
  $$('#c-look button').forEach(function(b){b.setAttribute('aria-checked',b.dataset.v===UI.look)});$$('#c-dev button').forEach(function(b){b.setAttribute('aria-checked',b.dataset.v===UI.dev)});
  if(APP.after)APP.after()}
function onScroll(c){var sh=c.closest('.shell'),tb=sh.querySelector('.topbar');if(tb)tb.classList.toggle('is-scrolled',c.scrollTop>40);sh.classList.toggle('c-scrolled',c.scrollTop>60)}
/* calm: rows marked data-drop leave (lowest number first) when they don't fit the widget; text never shrinks */
function over(b){var B=b.getBoundingClientRect().bottom,m=0;$$('*',b).forEach(function(e){if(e.closest('svg')&&e.tagName!=='svg')return;var r=e.getBoundingClientRect();if(r.height&&r.bottom>m)m=r.bottom});return (m-B)/(UI.scale||1)>1}
function fit(){$$('#f .widget-body').forEach(function(b){var d=$$('[data-drop]',b).sort(function(x,y){return (+x.dataset.drop)-(+y.dataset.drop)});var i=0;while(over(b)&&i<d.length){d[i].style.display='none';i++}})}
function scaleFrames(){var box=$('#stage .frame-box');if(!box)return;var avail=$('#stage').clientWidth,w=+box.dataset.w,h=+box.dataset.h,s=Math.min(1,avail/w);box.style.width=Math.floor(w*s)+'px';box.style.height=Math.floor(h*s)+'px';box.parentNode.style.width=Math.floor(w*s)+'px';box.firstChild.style.transform=s<1?'scale('+s+')':'';UI.scale=s}
window.addEventListener('resize',function(){scaleFrames()});
/* ---------- toast with Undo (every data change) ---------- */
function toast(msg,undo){var L=$('#toasts');var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.innerHTML=ic('circle-check','icon--s')+'<span>'+msg+'</span>'+(undo?'<button type="button" class="toast-action" data-act="undo">Undo</button>':'');L.innerHTML='';L.appendChild(t);clearTimeout(toast.t);toast.t=setTimeout(function(){t.remove()},5000)}
/* ---------- actions ---------- */
var A={};
A.undo=function(){var s=HIST.pop();if(s){APP.S=JSON.parse(s);APP.restore&&APP.restore()}$('#toasts').innerHTML='';setTimeout(function(){toast('Undone')},0);return false};
A.open=function(){return '@Opens '+APP.name};
A.nav=function(v){return '@'+(v==='add'?'Opens Add':'Opens '+v)};
A.sheet=function(arg){var p=String(arg).split('~');var was=!!UI.sheet;UI.sheet={type:p[0],arg:p[1]};UI.pop=null;UI.enter=!was;return false};
A['sheet.close']=function(){closeSheet();return null};
A['pop.close']=function(){UI.pop=null;return false};
A.look=function(v){UI.look=v;document.documentElement.setAttribute('data-look',v);try{localStorage.setItem('ww-look',v)}catch(e){}return false};
A.dev=function(v){UI.dev=v;UI.pop=null;try{localStorage.setItem('ww-dev',v)}catch(e){}return false};
A.reset=function(){HIST=[];APP.S=APP.fresh();UI.sheet=null;UI.pop=null;$('#toasts').innerHTML='';setTimeout(function(){toast('Sample data reset')},0);return false};
A.demo=function(arg){var p=String(arg).split('~');UI.sheet={type:p[0],arg:p[1]};UI.enter=true;UI.pop=null;var f=$('#stage');if(f)f.scrollIntoView({block:'start',behavior:'smooth'});return false};
function run(name,arg,el){var fn=A[name];if(!fn)return;var before=JSON.stringify(APP.S);var r=fn(arg,el);if(r===null)return;
  var changed=JSON.stringify(APP.S)!==before;
  if(changed&&name!=='undo'&&name!=='reset'){HIST.push(before);if(HIST.length>60)HIST.shift()}
  render();
  if(name==='undo'||name==='reset')return;if(typeof r==='string'){if(r.charAt(0)==='@')toast(r.slice(1));else toast(r,changed)}else if(changed&&r!==false)toast('Saved',true)}
document.addEventListener('click',function(e){var t=e.target.closest('[data-act]');if(!t||t.disabled)return;if(t.tagName==='A')e.preventDefault();if(t.closest('.sheet')&&dragMoved){dragMoved=false;return}
  var a=t.getAttribute('data-act'),i=a.indexOf('|'),n=i<0?a:a.slice(0,i),arg=i<0?'':a.slice(i+1);
  if(n==='pop'){var r=t.getBoundingClientRect(),fr=$('#f').getBoundingClientRect(),s=UI.scale||1;UI.pop=APP.menu(arg);var pw=260;UI.pop.x=Math.max(8,Math.min((r.right-fr.left)/s-pw,(fr.width/s)-pw-8));UI.pop.y=(r.bottom-fr.top)/s+4;var ph=UI.pop.items.length*52+16;if(UI.pop.y+ph>(fr.height/s)-12)UI.pop.y=(r.top-fr.top)/s-ph-4;render();return}
  run(n,arg,t)});
document.addEventListener('change',function(e){var t=e.target.closest('[data-chg]');if(!t)return;var a=t.getAttribute('data-chg'),i=a.indexOf('|'),v=t.type==='checkbox'?(t.checked?'1':'0'):t.value;if(i<0)run(a,v,t);else run(a.slice(0,i),a.slice(i+1),t)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(UI.pop){UI.pop=null;render()}else if(UI.sheet)closeSheet()}});
/* ---------- sheets: drag the grabber or header down (phone) or right (laptop) to close; tap outside to close ---------- */
var drag=null,dragMoved=false;
function closeSheet(){var s=$('#f .wsheet');if(!s){UI.sheet=null;render();return}if(s.classList.contains('leaving'))return;s.classList.add('leaving');var sc=$('#f .frame-scrim');if(sc)sc.classList.add('leaving');s.style.transform=lap()?'translateX(105%)':'translateY(105%)';setTimeout(function(){UI.sheet=null;render()},260)}
document.addEventListener('pointerdown',function(e){var g=e.target.closest('[data-grab]');if(!g||e.target.closest('button,a,input,textarea'))return;var s=g.closest('.wsheet');if(!s)return;drag={s:s,x:e.clientX,y:e.clientY,t:Date.now(),d:0};dragMoved=false;s.style.transition='none';try{g.setPointerCapture(e.pointerId)}catch(x){}});
document.addEventListener('pointermove',function(e){if(!drag)return;var sc=UI.scale||1,d=lap()?(e.clientX-drag.x)/sc:(e.clientY-drag.y)/sc;drag.d=Math.max(0,d);if(drag.d>4)dragMoved=true;drag.s.style.transform=lap()?'translateX('+drag.d+'px)':'translateY('+drag.d+'px)'});
document.addEventListener('pointerup',function(e){if(!drag)return;var d=drag,v=d.d/Math.max(1,Date.now()-d.t);drag=null;d.s.style.transition='';if(d.d>110||(d.d>30&&v>.6)){closeSheet()}else{d.s.style.transform=''}setTimeout(function(){dragMoved=false},0)});
/* ---------- page controls and start ---------- */
function start(){try{var l=localStorage.getItem('ww-look'),d=localStorage.getItem('ww-dev');if(l)UI.look=l;if(d)UI.dev=d}catch(e){}
  var q=location.hash.match(/look=(\w+)/);if(q)UI.look=q[1];q=location.hash.match(/dev=(\w+)/);if(q)UI.dev=q[1];
  document.documentElement.setAttribute('data-look',UI.look);APP.S=APP.fresh();q=location.hash.match(/sheet=([\w~]+)/);if(q){var sp=q[1].split('~');UI.sheet={type:sp[0],arg:sp[1]}}render();if(/scroll=end/.test(location.hash)){var c=$('#f .content');c.scrollTop=c.scrollHeight;onScroll(c)}$('#jobs').innerHTML=APP.jobs();$('#sheets').innerHTML=APP.sheetList();
  setInterval(function(){if(APP.tickTimer)APP.tickTimer()},1000)}
