/* ===== widget-sheet kit (T-202): state, undo, actions, sheets with drag-to-close, toasts, fill ===== */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function ic(n,c){return '<svg class="icon '+(c||'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>'}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function money(v){v=Math.round(v*100)/100;return '$'+(v%1?v.toFixed(2):v.toFixed(0))}
function money2(v){return '$'+(Math.round(v*100)/100).toFixed(2)}
function fmtN(n){return Math.round(n).toLocaleString('en-US')}
function tk(act,on,label){return '<button class="tick" data-act="'+act+'" aria-pressed="'+(!!on)+'" aria-label="'+esc(label)+'"><span>'+ic('check')+'</span></button>'}
function btn(act,label,cls,icon,extra){return '<button type="button" class="btn btn--s '+(cls||'btn--neutral')+'" data-act="'+act+'"'+(extra||'')+'>'+(icon?ic(icon,'icon--s'):'')+label+'</button>'}
function bar(v){return '<div class="bar"><span style="--v:'+Math.round(Math.max(0,Math.min(1,v))*100)+'%"></span></div>'}
function seg(name,opts,cur,act,block){return '<div class="seg'+(block?' seg--block':'')+'" role="radiogroup" aria-label="'+esc(name)+'">'+opts.map(function(o){var A2=Array.isArray(o),v=A2?o[0]:o,l=A2?o[1]:o;return '<button role="radio" aria-checked="'+(String(v)===String(cur))+'" data-act="'+act+'|'+esc(v)+'">'+l+'</button>'}).join('')+'</div>'}
function sel(act,opts,cur,label){return '<div class="selwrap"><select class="input" data-chg="'+act+'" aria-label="'+esc(label)+'">'+opts.map(function(o){var A2=Array.isArray(o),v=A2?o[0]:o,l=A2?o[1]:o;return '<option value="'+esc(v)+'"'+(String(v)===String(cur)?' selected':'')+'>'+esc(l)+'</option>'}).join('')+'</select>'+ic('chevron-down')+'</div>'}

var UI={dev:'phone',look:'precision',stack:[],closing:false};
var A={},C={},F={},S=null,UNDO=[];
/* every change: snapshot first, so the toast's Undo puts everything back */
function snap(){UNDO.push(JSON.stringify(S));if(UNDO.length>40)UNDO.shift()}
function undo(){if(!UNDO.length)return;S=JSON.parse(UNDO.pop());render();toast('Undone')}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function load(){try{var v=localStorage.getItem(KEY);if(v)return JSON.parse(v)}catch(e){}return null}

/* toasts: inside the phone, at the foot of the screen on laptop */
function toast(msg,canUndo){var host=UI.dev==='phone'?$('.phone .toast-layer'):$('#toasts');if(!host)return;
  var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.innerHTML=ic('circle-check','icon--s')+'<span>'+msg+'</span>'+(canUndo?'<button class="toast-action" data-act="undo">Undo</button>':'');
  $$('.toast-layer').forEach(function(l){l.innerHTML='';l.classList.remove('at-top')});
  /* the toast stays where it appears: at the top only while a sheet stays open (a sheet that is closing leaves it at the foot) */
  if(UI.stack.length&&!UI.closing)host.classList.add('at-top');host.appendChild(t);
  /* long enough to read and reach Undo (5 s, 7 s with Undo); paused while pointed at, touched or focused */
  clearTimeout(toast.t);var ms=canUndo?7000:5000,end=Date.now()+ms,held=0;
  function go(d){clearTimeout(toast.t);toast.t=setTimeout(function(){if(held)return;t.remove();host.classList.remove('at-top')},d)}
  function hold(){held++;clearTimeout(toast.t)}function free(){held=Math.max(0,held-1);if(!held)go(Math.max(2500,end-Date.now()))}
  t.addEventListener('pointerenter',hold);t.addEventListener('pointerleave',free);t.addEventListener('focusin',hold);t.addEventListener('focusout',free);go(ms)}
A.undo=function(){undo();return false};

/* ---------- sheets ---------- */
function openSheet(type,arg,push){var s={type:type,arg:arg};if(push&&UI.stack.length)UI.stack.push(s);else UI.stack=[s];renderSheet(!push||UI.stack.length===1)}
function backSheet(){UI.stack.pop();if(!UI.stack.length)return closeSheet();renderSheet(false)}
function closeSheet(){var host=sheetHost();var sh=host&&$('.wsheet',host),sc=host&&$('.host-scrim',host);if(!sh){UI.stack=[];return}
  UI.closing=true;sh.classList.add('closing');sc&&sc.classList.add('closing');setTimeout(function(){UI.stack=[];UI.closing=false;host.innerHTML='';document.body.classList.remove('has-sheet');render()},230)}
A['sheet.close']=function(){closeSheet();return false};
A['sheet.back']=function(){backSheet();return false};
function sheetHost(){return UI.dev==='phone'?$('.phone .sheet-host'):$('.lap-host')}
function head(title,sub){var back=UI.stack.length>1;return '<div class="grabzone"><div class="sheet-grab" aria-hidden="true"></div><div class="sheet-head'+(back?' has-back':'')+'">'+(back?'<button class="icon-btn" data-act="sheet.back" aria-label="Back">'+ic('chevron-left')+'</button>':'')+'<h3>'+title+(sub?'<span class="sub">'+sub+'</span>':'')+'</h3><button class="icon-btn" data-act="sheet.close" aria-label="Close">'+ic('x')+'</button></div></div>'}
function renderSheet(fresh){var host=sheetHost();if(!host)return;$$('.sheet-host,.lap-host').forEach(function(h){if(h!==host)h.innerHTML=''});
  var top=UI.stack[UI.stack.length-1];if(!top){host.innerHTML='';return}
  var html=SHEETS[top.type](top.arg);var label=(html.match(/<h3>([^<]*)/)||[])[1]||'Sheet';
  var sh=$('.wsheet',host);
  if(fresh||!sh){host.innerHTML='<div class="host-scrim" data-act="sheet.close"></div><div class="sheet wsheet" data-app="'+APP+'" role="dialog" aria-modal="true" aria-label="'+esc(label)+'">'+html+'</div>';sh=$('.wsheet',host);setTimeout(chipEnds,0);var f=$('[autofocus]',sh);if(f)setTimeout(function(){f.focus({preventScroll:true})},60)}
  else{var b=$('.sheet-body',sh),st=b?b.scrollTop:0,same=sh.dataset.t===top.type+'|'+top.arg,ae=document.activeElement,fid=ae&&sh.contains(ae)&&ae.id;sh.innerHTML=html;if(fid&&same){var fe=document.getElementById(fid);if(fe){fe.focus({preventScroll:true});if(fe.setSelectionRange&&fe.type==='text')try{fe.setSelectionRange(fe.value.length,fe.value.length)}catch(x){}}}sh.setAttribute('aria-label',label);if(same&&$('.sheet-body',sh))$('.sheet-body',sh).scrollTop=st}
  sh.dataset.t=top.type+'|'+top.arg;document.body.classList.add('has-sheet');$$('.toast-layer').forEach(function(l){if(l.firstChild)l.classList.add('at-top')})}

/* drag the grabber or the sheet's head down to close (pointer: mouse, pen and touch) */
var drag=null;
document.addEventListener('pointerdown',function(e){var z=e.target.closest('.wsheet .grabzone');if(!z||e.target.closest('button,a,input,select'))return;var sh=z.closest('.wsheet');drag={sh:sh,y:e.clientY,t:Date.now(),dy:0};sh.classList.add('dragging');try{z.setPointerCapture(e.pointerId)}catch(x){}});
document.addEventListener('pointermove',function(e){if(!drag)return;drag.dy=Math.max(0,e.clientY-drag.y);drag.sh.style.transform='translateY('+drag.dy+'px)'});
function endDrag(){if(!drag)return;var d=drag;drag=null;d.sh.classList.remove('dragging');var v=d.dy/Math.max(1,Date.now()-d.t);
  if(d.dy>110||(d.dy>40&&v>.6)){d.sh.style.setProperty('--dy',d.dy+'px');d.sh.style.transform='';closeSheet()}else{d.sh.classList.add('snap');d.sh.style.transform='';setTimeout(function(){d.sh.classList.remove('snap')},320)}}
document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&UI.stack.length)closeSheet()});

/* ---------- actions: data-act="name|arg"; a string result is a toast with Undo ---------- */
document.addEventListener('click',function(e){var el=e.target.closest('[data-act]');if(!el)return;if(el.tagName==='SELECT'||(el.tagName==='INPUT'&&el.type!=='checkbox'))return;
  var p=el.dataset.act.split('|'),fn=A[p[0]];if(!fn)return;e.preventDefault();
  var r=fn(p.slice(1).join('|'),el);if(r===false)return;save();render();if(typeof r==='string')toast(r,true);else if(r&&r.msg)toast(r.msg,r.undo!==false)});
document.addEventListener('change',function(e){var el=e.target.closest('[data-chg]');if(!el)return;var p=el.dataset.chg.split('|'),fn=C[p[0]];if(!fn)return;
  var r=fn(p.slice(1).join('|'),el.type==='checkbox'?el.checked:el.value,el);if(r===false)return;save();render();if(typeof r==='string')toast(r,true)});
document.addEventListener('submit',function(e){var f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();var fn=F[f.dataset.form];if(!fn)return;var r=fn(new FormData(f),f);if(r===false)return;save();render();if(typeof r==='string')toast(r,true)});

/* rows beyond the first n are extra: shown only while they fit their box (as on Today) */
function xr(list,n,fn){return list.map(function(x,i){var h=fn(x,i);return i<n?h:h.replace(/class="(wl|glabel|sug)/,'class="$1 xr').replace(/class="(xbk)/,'class="xb $1')}).join('')}
function fill(){$$('.fill').forEach(function(b){var xs=b.querySelectorAll('.xr,.xb');for(var i=0;i<xs.length;i++)xs[i].classList.remove('xr-on');for(i=0;i<xs.length;i++){xs[i].classList.add('xr-on');if(b.scrollHeight>b.clientHeight+.5){xs[i].classList.remove('xr-on');break}}
  /* a store label with no visible row under it hides too */
  $$('.glabel.xr-on',b).forEach(function(l){var n=l.nextElementSibling;if(!n||(n.classList.contains('xr')&&!n.classList.contains('xr-on')))l.classList.remove('xr-on')})})}
window.addEventListener('resize',function(){requestAnimationFrame(fill)});
/* chip rows: no fade once scrolled to the end, or when everything fits */
function chipEnds(){$$('.hchips').forEach(function(h){h.classList.toggle('at-end',h.scrollLeft+h.clientWidth>=h.scrollWidth-34)})}
document.addEventListener('scroll',function(e){if(e.target.classList&&e.target.classList.contains('hchips'))chipEnds()},true);
/* row titles get their own span so Almanac's strike runs under the words only */

/* ---------- shell: device and look ---------- */
function widget(kind,size,app,icon,title,body,cls){return '<section class="widget widget--'+size+(cls?' '+cls:'')+'" data-app="'+app+'" aria-label="'+esc(title)+' widget, '+({S:'small',M:'medium',L:'large',W:'wide',T:'tall'})[size]+'"><a class="widget-head" href="#'+app+'" data-act="openapp|'+esc(title)+'">'+ic(icon,'icon--s')+'<span>'+title+'</span>'+ic('chevron-right','icon--s chev')+'</a><div class="widget-body fill">'+body+'</div></section>'}
A.openapp=function(t){toast('Opens '+t);return false};
function clockS(){return widget('clock','S','clock','alarm-clock','Clock','<p class="wbig">17:40</p><p class="wsub">Next alarm 6:30 · Wednesday</p>','other')}
function deviceHTML(){var d=UI.dev;
  var hd='<header class="today-h"><span class="d">Tuesday, 15 December</span><h2>Good evening, Alex</h2><span class="s" id="tline"></span></header>';
  if(d==='phone')return '<div class="phone" data-app="today"><div class="sbar"><span>17:40</span><span class="island"></span><svg class="sb-icons" aria-hidden="true"><use href="#i-status"/></svg></div><div class="scr">'+hd+'<div class="wgrid-wrap"><div class="wgrid" id="wg"></div></div></div><div class="sheet-host"></div><div class="toast-layer" aria-live="polite"></div></div>';
  return '<div class="board" data-app="today"><nav class="bside" aria-label="Home Hub"><span class="brand">Home Hub</span><button aria-current="page" data-act="openapp|Today">'+ic('house')+'Today</button><button data-act="openapp|Apps">'+ic('layout-grid')+'Apps</button><button data-act="openapp|Search">'+ic('search')+'Search</button><button data-act="openapp|Settings">'+ic('settings')+'Settings</button></nav><div class="bmain">'+hd+'<div class="wgrid-wrap"><div class="wgrid bgrid" id="wg"></div></div></div></div>'}
function widgets(){return UI.dev==='phone'?W('S','mine')+clockS()+W('M')+W('L'):W('T')+W('W')+W('L')+W('M')+W('S','mine')+clockS()}
function frame(){$('#device').innerHTML=deviceHTML();$('#stage').className='stage stage--'+UI.dev;render()}
function render(){if(UI.closing)return;var g=$('#wg');if(!g)return frame();g.innerHTML=widgets();$('#tline').innerHTML=TODAY_LINE();
  if(UI.stack.length)renderSheet(false);
  wrap();fill();requestAnimationFrame(function(){fill();chipEnds()});$('#guide').innerHTML=GUIDE()}
function wrap(){$$('.wl .t').forEach(function(t){var n=t.firstChild;if(n&&n.nodeType===3&&n.textContent.trim()){var sp=document.createElement('span');sp.className='tt';sp.textContent=n.textContent;t.replaceChild(sp,n)}})}
function setSeg(id,v){$$('#'+id+' button').forEach(function(b){b.setAttribute('aria-checked',String(b.dataset.v===v))})}
function boot(){S=load()||SEED();
  $('#c-dev').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var keep=UI.stack.slice();$$('.sheet-host,.lap-host').forEach(function(h){h.innerHTML=''});UI.dev=b.dataset.v;setSeg('c-dev',UI.dev);UI.stack=[];frame();if(keep.length){UI.stack=keep;renderSheet(true)}});
  $('#c-look').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;UI.look=b.dataset.v;document.documentElement.setAttribute('data-look',UI.look);setSeg('c-look',UI.look);requestAnimationFrame(fill)});
  $('#c-reset').addEventListener('click',function(){S=SEED();UNDO=[];save();UI.stack=[];$$('.sheet-host,.lap-host').forEach(function(h){h.innerHTML=''});render();toast('Sample data reset')});
  var q=new URLSearchParams(location.search);if(q.get('dev')==='laptop'){UI.dev='laptop';setSeg('c-dev','laptop')}
  if(q.get('look')){UI.look=q.get('look');document.documentElement.setAttribute('data-look',UI.look);setSeg('c-look',UI.look)}
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){requestAnimationFrame(fill)});
  frame();$('#jobs').innerHTML=JOBS()}
