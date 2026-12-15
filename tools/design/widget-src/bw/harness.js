/* ---------- page harness: look and device switches, the Today frame, sheets, toasts with Undo ---------- */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function ic(n,c){return '<svg class="icon '+(c||'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>'}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function look(){return document.documentElement.getAttribute('data-look')||'precision'}
function bar(v,over){return '<div class="bar'+(over?' over':'')+'"><span style="--v:'+Math.round(Math.max(0,Math.min(1,v))*100)+'%"></span></div>'}
function btn(act,label,cls,icon,aria){return '<button type="button" class="btn btn--s '+(cls||'btn--secondary')+'" data-act="'+act+'"'+(aria?' aria-label="'+esc(aria)+'"':'')+'>'+(icon?ic(icon,'icon--s'):'')+label+'</button>'}
function ibtn(act,icon,aria,cls,pressed){return '<button type="button" class="icon-btn '+(cls||'')+'" data-act="'+act+'" aria-label="'+esc(aria)+'"'+(pressed!=null?' aria-pressed="'+pressed+'"':'')+'>'+ic(icon)+'</button>'}
function tk(act,on,label){return '<button type="button" class="tick" data-act="'+act+'" aria-pressed="'+(!!on)+'" aria-label="'+esc(label)+'"><span>'+ic('check')+'</span></button>'}
function seg(name,opts,cur,act,cls){return '<div class="seg '+(cls||'')+'" role="radiogroup" aria-label="'+esc(name)+'">'+opts.map(function(o){var v=o[0],l=o[1]||o[0];return '<button type="button" role="radio" aria-checked="'+(cur===v)+'" data-act="'+act+'|'+esc(v)+'">'+l+'</button>'}).join('')+'</div>'}
function chips(name,opts,cur,act){return '<div class="chips" role="group" aria-label="'+esc(name)+'">'+opts.map(function(o){var v=o[0],l=o[1]||o[0];return '<button type="button" class="chip" aria-pressed="'+(cur===v)+'" data-act="'+act+'|'+esc(v)+'">'+l+'</button>'}).join('')+'</div>'}
function tileNum(big,small,lk){lk=lk||look();return lk==='almanac'?'<div class="t-num">'+big+'<small>'+small+'</small></div>':'<div class="t-big">'+big+'<small>'+small+'</small></div>'}
function tileMeter(p,big,small){var c=119.4;return '<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="'+c+'" stroke-dashoffset="'+(c*(1-Math.max(0,Math.min(1,p)))).toFixed(1)+'"/></svg><div><div class="numc">'+big+'</div><div class="lbl2">'+small+'</div></div></div>'}
function tbar(v){return '<div class="t-bar"><i style="width:'+Math.round(Math.max(0,Math.min(1,v))*100)+'%"></i></div>'}

var S=null,UI={dev:(window.innerWidth<=700?'phone':'laptop'),sheet:null,fresh:false,draft:{},err:''};
var A={};
function reset(){S=APP.init();UI.sheet=null;UI.draft={};UI.err=''}
function widgetHTML(size,extra){var k=APP;var body=APP.W[size]();var label={S:'small',M:'medium',L:'large',W:'wide',T:'tall'}[size];
  return '<section class="widget widget--'+size+'" data-app="'+k.app+'" data-size-key="'+size+'" aria-label="'+k.name+' widget, size '+size+' ('+label+')"'+(extra||'')+'><a class="widget-head" href="#'+k.app+'" data-act="open">'+ic(k.icon,'icon--s')+'<span>'+k.name+'</span>'+ic('chevron-right','icon--s chev')+'</a><div class="widget-body">'+body+'</div></section>'}
function navSide(){var apps=APP.apps;return '<nav class="nav-side glass glass-float" aria-label="Home Hub"><div class="side-head"><span class="app-mark">'+ic('house')+'</span><b>Home Hub</b></div><button class="btn btn--primary side-add" data-act="note|Add opens the quick add sheet" aria-label="Add">'+ic('plus')+'<span class="side-only">Add</span></button>'+
  [['house','Today',1],['layout-grid','Apps'],['search','Search'],['settings','Settings']].map(function(n){return '<a href="#t" data-act="note|'+n[1]+' is not part of this page"'+(n[2]?' aria-current="page"':'')+'><span class="nav-pill">'+ic(n[0])+'</span><span class="nav-label">'+n[1]+'</span></a>'}).join('')+
  '<p class="side-label">Your apps</p>'+apps.map(function(a){return '<a href="#t" class="side-only" data-app="'+a[0]+'" data-act="note|Opens '+a[1]+'"><span class="nav-pill" style="color:var(--color-accent-ink)">'+ic(a[2])+'</span>'+a[1]+'</a>'}).join('')+'</nav>'}
function tabbar(){return '<div class="tabbar-wrap"><nav class="navbar glass glass-float" aria-label="Main" style="grid-template-columns:repeat(3,minmax(0,1fr))">'+[['house','Today',1],['layout-grid','Apps'],['settings','Settings']].map(function(n){return '<a href="#t" aria-label="'+n[1]+'" data-act="note|'+n[1]+' is not part of this page"'+(n[2]?' aria-current="page"':'')+'><span class="nav-pill">'+ic(n[0])+'</span><span class="nav-label">'+n[1]+'</span></a>'}).join('')+'</nav><button class="tab-add" data-act="note|Add opens the quick add sheet" aria-label="Add">'+ic('plus')+'</button><button class="tab-search glass glass-float" data-act="note|Search is not part of this page" aria-label="Search">'+ic('search')+'</button></div>'}
function boardHTML(){var ph=UI.dev==='phone',L=ph?APP.phone:APP.laptop;
  return '<div class="wtoday"><p class="d">Monday, 14 December</p><h1>Good afternoon, Alex</h1></div><div class="wgrid-wrap"><div class="wgrid">'+L.map(function(w){var st=w[1]?' style="grid-column:'+w[1]+';grid-row:'+w[2]+'"':'';return w[0]==='N'?APP.neighbour(st):widgetHTML(w[0],st)}).join('')+'</div></div><p class="wnote">'+(ph?'Phone · S, M and L on Today. Tap a header to open the app; every other control works here.':'Laptop board · 12 columns · Wide 8 × 4, Tall 4 × 8, L, M and S.')+'</p>'}
function sheetHTML(){var sh=UI.sheet;if(!sh)return '';var d=APP.sheets[sh.type](sh.arg);var ph=UI.dev==='phone';
  return '<div class="frame-scrim'+(UI.fresh?'':' still')+'" data-act="sheet.close"></div><div class="sheet sheet--bottom wsheet'+(ph?'':' wsheet--center')+(UI.fresh?'':' still')+'" data-app="'+(d.app||APP.app)+'" role="dialog" aria-modal="true" aria-label="'+esc(d.label||d.title)+'" data-sheet="'+sh.type+'"><div class="sheet-grab" aria-hidden="true"></div><div class="sheet-head"><h3>'+d.title+(d.sub?'<small>'+d.sub+'</small>':'')+'</h3><button class="icon-btn" data-act="sheet.close" aria-label="Close">'+ic('x')+'</button></div><div class="sheet-body">'+d.body+'</div>'+(d.foot?'<div class="sheet-foot'+(d.footCls?' '+d.footCls:'')+'">'+d.foot+'</div>':'')+'</div>'}
function shellHTML(){var ph=UI.dev==='phone',sky=look()==='daylight';
  return '<div class="shell v-today'+(sky?' on-sky':'')+'" data-app="today" data-panel="hidden"'+(UI.sheet?' data-overlay="1"':'')+'><div class="shell-grid">'+(ph?'':navSide())+'<div class="shell-main"><div class="topbar glass glass-bar"><div class="statusbar"><span class="sb-time">13:10</span><span class="island" aria-hidden="true"></span><svg class="sb-icons" aria-hidden="true"><use href="#i-status"/></svg></div><header class="appbar"><span></span><h2 class="appbar-small">Today</h2><div class="trail"></div></header></div><main class="content" id="wcontent">'+boardHTML()+'</main></div></div>'+(ph?tabbar():'')+sheetHTML()+'</div>'}
function frameSize(){var ph=UI.dev==='phone';var w=ph?390:1440,h=ph?844:900;if(ph&&window.innerWidth<=430){w=window.innerWidth}return [w,h]}
function render(){var host=$('#f-main');if(!host)return;var c=$('#wcontent'),sy=c?c.scrollTop:0,sb=$('.wsheet .sheet-body'),sby=sb?sb.scrollTop:0;
  var act=document.activeElement,fa=act&&act.getAttribute&&(act.getAttribute('data-act')||(act.id?'#'+act.id:null));
  var dv=host.querySelector('.device'),fs=frameSize();
  if(!dv||dv.dataset.dev!==UI.dev){host.innerHTML='<figure class="frame wframe"><div class="frame-box"><div class="device" data-dev="'+UI.dev+'" data-size="'+(UI.dev==='phone'?'compact':'large')+'" data-theme="light" data-app="today"><div class="shell-host"></div><div class="wtoasts" aria-live="polite"></div></div></div><figcaption><b>'+(UI.dev==='phone'?'Phone':'Laptop')+'</b> · '+(UI.dev==='phone'?'390 × 844 · 4 columns':'1440 × 900 · sidebar and a 12-column board')+'</figcaption></figure>';dv=host.querySelector('.device');sy=0}
  dv.style.width=fs[0]+'px';dv.style.height=fs[1]+'px';
  dv.querySelector('.shell-host').innerHTML=shellHTML();dv.querySelector('.shell-host').style.height='100%';
  layoutFrame();
  c=$('#wcontent');if(c){c.scrollTop=sy;c.addEventListener('scroll',onScroll,{passive:true});onScroll.call(c)}
  sb=$('.wsheet .sheet-body');if(sb&&!UI.fresh)sb.scrollTop=sby;
  $('.wtoasts').classList.toggle('top',!!UI.sheet);
  if(UI.fresh){UI.fresh=false;var f=$('.wsheet [autofocus]')||$('.wsheet .sheet-head .icon-btn');if(f)try{f.focus({preventScroll:true})}catch(e){}}
  else if(fa){var el=fa.charAt(0)==='#'?$(fa):$('.device [data-act="'+fa.replace(/"/g,'\\"')+'"]');if(el)try{el.focus({preventScroll:true})}catch(e){}}
  APP.after&&APP.after();fillWidgets();renderTable()}
function fillWidgets(){$$('#f-main .widget-body').forEach(function(b){var xs=b.querySelectorAll('.xr');for(var i=0;i<xs.length;i++)xs[i].classList.remove('xr-on');for(i=0;i<xs.length;i++){xs[i].classList.add('xr-on');if(b.scrollHeight>b.clientHeight+.5){xs[i].classList.remove('xr-on');break}}})}
function xr(h){return h.replace(/class="/,'class="xr ')}
function onScroll(){var tb=$('.device .topbar');if(tb)tb.classList.toggle('is-scrolled',this.scrollTop>40)}
function layoutFrame(){var box=$('#f-main .frame-box'),dv=$('#f-main .device');if(!box||!dv)return;var fs=frameSize(),avail=$('#f-main').clientWidth;var s=window.innerWidth<=430&&UI.dev==='phone'?1:Math.min(1,avail/fs[0]);
  box.style.width=Math.floor(fs[0]*s)+'px';box.style.height=Math.floor(fs[1]*s)+'px';dv.style.transformOrigin='0 0';dv.style.transform=s<1?'scale('+s+')':'';box.parentNode.style.width=Math.floor(fs[0]*s)+'px'}
var toastT;
function toast(msg,undo){var L=$('.wtoasts');if(!L)return;var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.innerHTML=ic('circle-check','icon--s')+'<span>'+msg+'</span>'+(undo?'<button class="toast-action" type="button">Undo</button>':'');L.innerHTML='';L.appendChild(t);
  if(undo)t.querySelector('.toast-action').addEventListener('click',function(e){e.stopPropagation();undo();t.remove();toast('Undone')});clearTimeout(toastT);toastT=setTimeout(function(){t.remove()},5200)}
function openSheet(type,arg){UI.sheet={type:type,arg:arg};UI.fresh=true;UI.err='';if(APP.draft&&APP.draft[type])UI.draft=APP.draft[type](arg)||{};}
function closeSheet(){var sh=$('.wsheet'),sc=$('.device .frame-scrim');if(!sh){UI.sheet=null;render();return}
  sh.classList.remove('still');sh.style.transition='';sh.style.transform='';void sh.offsetWidth;sh.classList.add('closing');if(sc){sc.style.transition='opacity .26s';sc.style.opacity='0'}
  setTimeout(function(){UI.sheet=null;UI.err='';render()},230)}
A['sheet.close']=function(){closeSheet();return false};
A.open=function(){toast('Opens the '+APP.name+' app');return false};
A.note=function(m){toast(m);return false};
/* run an action: snapshot first, so every change can be undone from the toast */
function run(name,arg,el){var f=A[name];if(!f){console.warn('no action',name);return}var before=JSON.stringify(S);var r=f(arg,el);if(r===false)return;
  if(r&&r.close){var m=r.msg;UI.sheet=null;UI.err='';var sh=$('.wsheet');if(sh){closeSheetThen(function(){render();done(m)});return}r=m}
  render();done(r);
  function done(m){if(typeof m==='string'&&m){var changed=JSON.stringify(S)!==before;toast(m,changed?function(){S=JSON.parse(before);render()}:null)}}}
function closeSheetThen(cb){var sh=$('.wsheet'),sc=$('.device .frame-scrim');sh.classList.remove('still');sh.style.transform='';void sh.offsetWidth;sh.classList.add('closing');if(sc){sc.style.transition='opacity .26s';sc.style.opacity='0'}setTimeout(cb,230)}
document.addEventListener('click',function(e){var t=e.target.closest('[data-act]');if(!t)return;if(t.tagName==='A'||t.type==='submit')e.preventDefault();if(t.disabled)return;var a=t.getAttribute('data-act'),i=a.indexOf('|');run(i<0?a:a.slice(0,i),i<0?'':a.slice(i+1),t)});
document.addEventListener('submit',function(e){var f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();var o={};$$('input,select,textarea',f).forEach(function(x){if(x.name)o[x.name]=x.value});run(f.getAttribute('data-form'),o,f)});
document.addEventListener('input',function(e){var b=e.target.getAttribute&&e.target.getAttribute('data-bind');if(b){if(b.indexOf('q.')===0){UI.q=UI.q||{};UI.q[b.slice(2)]=e.target.value;return}UI.draft[b]=e.target.value;if(UI.err){UI.err='';var er=$('.ferr');if(er)er.remove()}}});
document.addEventListener('change',function(e){var c=e.target.getAttribute&&e.target.getAttribute('data-chg');if(c){var i=c.indexOf('|');run(i<0?c:c.slice(0,i),e.target.type==='checkbox'?e.target.checked:e.target.value,e.target)}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&UI.sheet)closeSheet()});
/* drag the sheet down to close it (grabber or header) */
var drag=null;
document.addEventListener('pointerdown',function(e){var sh=e.target.closest('.wsheet');if(!sh)return;if(!e.target.closest('.sheet-grab,.sheet-head')||e.target.closest('button'))return;drag={sh:sh,y:e.clientY,dy:0,id:e.pointerId};sh.classList.add('still');sh.style.transition='none';try{sh.setPointerCapture(e.pointerId)}catch(x){}});
document.addEventListener('pointermove',function(e){if(!drag)return;var sc=parseFloat(($('#f-main .device').style.transform.match(/scale\(([\d.]+)/)||[0,1])[1]);drag.dy=Math.max(0,(e.clientY-drag.y)/sc);drag.sh.style.transform='translateY('+drag.dy+'px)'});
document.addEventListener('pointerup',function(e){if(!drag)return;var d=drag;drag=null;if(d.dy>90){closeSheet()}else{d.sh.style.transition='transform .25s cubic-bezier(.2,1,.3,1)';d.sh.style.transform=''}});
document.addEventListener('pointercancel',function(){if(drag){drag.sh.style.transform='';drag=null}});
/* the page controls */
function setSeg(id,v){$$('#'+id+' [data-v]').forEach(function(b){b.setAttribute('aria-checked',String(b.dataset.v===v))})}
function initCtl(){
  $$('#c-look [data-v]').forEach(function(b){b.addEventListener('click',function(){document.documentElement.setAttribute('data-look',b.dataset.v);setSeg('c-look',b.dataset.v);try{localStorage.setItem('wlook',b.dataset.v)}catch(e){}render()})});
  $$('#c-dev [data-v]').forEach(function(b){b.addEventListener('click',function(){UI.dev=b.dataset.v;UI.sheet=null;setSeg('c-dev',UI.dev);render()})});
  $('#c-reset').addEventListener('click',function(){reset();render();toast('Sample data reset')});
  $$('[data-open]').forEach(function(b){b.addEventListener('click',function(){var o=b.getAttribute('data-open').split('|');if(o[2]&&UI.dev!==o[2]){UI.dev=o[2];setSeg('c-dev',UI.dev)}APP.prep&&APP.prep(o[0]);openSheet(o[0],o[1]||'');render();$('#s-today').scrollIntoView({block:'start'})})});
  var lk='precision';try{lk=localStorage.getItem('wlook')||lk}catch(e){}if(!/^(precision|almanac|daylight)$/.test(lk))lk='precision';document.documentElement.setAttribute('data-look',lk);setSeg('c-look',lk);setSeg('c-dev',UI.dev)}
function renderTable(){var t=$('#jobs-body');if(!t||t.dataset.done)return;t.dataset.done=1;t.innerHTML=APP.jobs.map(function(j,i){return '<tr><td class="n" data-l="Job">'+(i+1)+'</td><td data-l="">'+j[0]+'<small>'+j[1]+'</small></td><td data-l="Where:">'+j[2]+'</td><td class="tp" data-l="Taps from Today:">'+j[3]+'</td></tr>'}).join('');
  var d=APP.jobs.filter(function(j){return /Daily/.test(j[1])}),w=APP.jobs.filter(function(j){return !/Daily/.test(j[1])});var mx=function(l){return Math.max.apply(null,l.map(function(j){return parseInt(j[3],10)||0}))};
  $('#jobs-sum').innerHTML='<span class="chip" role="note">'+APP.jobs.length+' of '+APP.jobs.length+' core jobs from the widget</span><span class="chip" role="note">Daily: '+(d.length?'at most '+mx(d)+' taps':'none')+'</span><span class="chip" role="note">Weekly: at most '+mx(w)+' taps</span>'}
window.addEventListener('resize',function(){var fs=frameSize(),dv=$('#f-main .device');if(dv&&dv.style.width!==fs[0]+'px')render();else layoutFrame()});
function boot(){reset();initCtl();var q={};location.search.replace(/[?&]([^=&]+)=([^&]*)/g,function(_,k,v){q[k]=decodeURIComponent(v)});
  if(q.dev==='phone'||q.dev==='laptop'){UI.dev=q.dev;setSeg('c-dev',UI.dev)}if(q.look&&/^(precision|almanac|daylight)$/.test(q.look)){document.documentElement.setAttribute('data-look',q.look);setSeg('c-look',q.look)}
  if(q.panel&&S.panel!=null)S.panel=q.panel;if(q.sheet&&APP.sheets[q.sheet]){APP.prep&&APP.prep(q.sheet);openSheet(q.sheet,q.arg||'');UI.fresh=false}render()}
