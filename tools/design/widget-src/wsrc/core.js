/* ---------- shared engine for the widget pages: render, actions, undo, sheets, fit ---------- */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
function ic(n,c){return '<svg class="icon '+(c||'')+'" aria-hidden="true"><use href="#i-'+n+'"/></svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function pad(n){return (n<10?'0':'')+n}
function btn(act,label,cls,icon,extra){return '<button type="button" class="btn btn--s '+(cls||'btn--secondary')+'" data-act="'+act+'"'+(extra||'')+'>'+(icon?ic(icon,'icon--s'):'')+'<span>'+label+'</span></button>'}
function ibtn(act,icon,label,cls,extra){return '<button type="button" class="icon-btn '+(cls||'')+'" data-act="'+act+'" aria-label="'+esc(label)+'"'+(extra||'')+'>'+ic(icon)+'</button>'}
var UI={dev:(innerWidth<=700?'phone':'laptop'),sheet:null,tab:{},undo:null};
var A={},IN={},CH={};

/* every change goes through commit: snapshot, change, render, toast with Undo */
function commit(msg,fn,keepSheet){var snap=JSON.stringify(S);fn();renderAll();if(msg)toast(msg,snap)}
function toast(msg,snap){var L=$('#toasts');UI.undo=snap||null;L.innerHTML='<div class="toast" role="status">'+ic('circle-check','icon--s')+'<span>'+esc(msg)+'</span>'+(snap?'<button type="button" class="toast-action" data-act="undo">Undo</button>':'')+'</div>';clearTimeout(toast.t);toast.t=setTimeout(function(){L.innerHTML=''},5200)}
A.undo=function(){if(!UI.undo)return;S=JSON.parse(UI.undo);UI.undo=null;if(APP.afterUndo)APP.afterUndo();renderAll();toast('Undone')};
A.openapp=function(){toast('Opens the '+APP.name+' app')};

/* sheets */
function openSheet(type,arg){UI.sheet={type:type,arg:arg,fresh:true};renderSheet()}
function closeSheet(){var L=$('#sheet-layer');if(!UI.sheet)return;UI.sheet=null;document.body.classList.remove('sheet-open');L.classList.add('closing');clearTimeout(closeSheet.t);closeSheet.t=setTimeout(function(){if(!UI.sheet){L.innerHTML='';L.classList.remove('closing')}},240);if(UI.opener&&document.contains(UI.opener))UI.opener.focus({preventScroll:true})}
A['sheet.close']=function(){if(APP.onSheetClose)APP.onSheetClose(UI.sheet);closeSheet()};
A.sheet=function(arg,el){UI.opener=el;var p=String(arg).split(':');openSheet(p[0],p[1])};
function renderSheet(){var L=$('#sheet-layer');if(!UI.sheet)return;var sh=UI.sheet,d=APP.sheets[sh.type](sh.arg);if(!d){closeSheet();return}
  var old=$('.wsheet .sheet-body',L),st=old?old.scrollTop:0,fid=document.activeElement&&document.activeElement.id,sel=null;
  if(fid&&document.activeElement.selectionStart!=null){try{sel=[document.activeElement.selectionStart,document.activeElement.selectionEnd]}catch(e){}}
  L.classList.remove('closing');document.body.classList.add('sheet-open');
  L.innerHTML='<div class="scrim" data-act="'+(d.scrim||'sheet.close')+'"></div><div class="sheet sheet--bottom wsheet'+(sh.fresh?'':' still')+'" role="dialog" aria-modal="true" aria-label="'+esc(d.label||d.title)+'" tabindex="-1" data-app="'+(d.app||APP.appKey)+'"><div class="grab-zone" aria-hidden="true"><span class="sheet-grab"></span></div><div class="sheet-head"><h3>'+esc(d.title)+'</h3>'+(d.headTrail||'')+'<button type="button" class="icon-btn" data-act="'+(d.scrim||'sheet.close')+'" aria-label="Close">'+ic('x')+'</button></div><div class="sheet-body">'+d.body+'</div>'+(d.foot?'<div class="sheet-foot">'+d.foot+'</div>':'')+'</div>';
  var nb=$('.wsheet .sheet-body',L);nb.scrollTop=st;
  if(fid&&document.getElementById(fid)){var f=document.getElementById(fid);f.focus({preventScroll:true});if(sel)try{f.setSelectionRange(sel[0],sel[1])}catch(e){}}
  else if(sh.fresh)$('.wsheet',L).focus({preventScroll:true});
  sh.fresh=false;if(APP.afterSheet)APP.afterSheet(sh)}
/* drag the grabber or the header down to close (real pointer, mouse or touch) */
(function(){var d=null;document.addEventListener('pointerdown',function(e){var z=e.target.closest('.wsheet .grab-zone,.wsheet .sheet-head');if(!z||e.target.closest('button,input,a'))return;var s=z.closest('.wsheet');d={s:s,y:e.clientY,t:Date.now(),dy:0};s.classList.add('dragging');try{z.setPointerCapture(e.pointerId)}catch(x){}});
  document.addEventListener('pointermove',function(e){if(!d)return;d.dy=Math.max(0,e.clientY-d.y);d.s.style.transform='translateY('+d.dy+'px)'});
  function end(){if(!d)return;var s=d.s,v=d.dy/Math.max(1,Date.now()-d.t);s.classList.remove('dragging');if(d.dy>90||v>.6){A['sheet.close']()}else{s.style.transform=''}d=null}
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end)})();
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&UI.sheet)A['sheet.close']()});

/* clicks, inputs */
document.addEventListener('click',function(e){var t=e.target.closest('[data-act]');if(!t||t.disabled)return;var i=t.dataset.act.indexOf('|'),n=i<0?t.dataset.act:t.dataset.act.slice(0,i),arg=i<0?undefined:t.dataset.act.slice(i+1);if(t.tagName==='A')e.preventDefault();if(A[n])A[n](arg,t,e)});
document.addEventListener('input',function(e){var t=e.target.closest('[data-in]');if(t&&IN[t.dataset.in])IN[t.dataset.in](t.value,t)});
document.addEventListener('change',function(e){var t=e.target.closest('[data-ch]');if(t&&CH[t.dataset.ch])CH[t.dataset.ch](t.value,t)});
document.addEventListener('keydown',function(e){var t=e.target.closest('[data-enter]');if(t&&e.key==='Enter'){e.preventDefault();var n=t.dataset.enter;if(A[n])A[n](t.value,t)}});

/* page controls: Look and Device */
function setSeg(id,v){$$('#'+id+' button').forEach(function(b){b.setAttribute('aria-checked',b.dataset.v===v?'true':'false')})}
A.look=function(v){document.documentElement.setAttribute('data-look',v);setSeg('c-look',v);renderAll()};
A.dev=function(v){UI.dev=v;setSeg('c-dev',v);renderAll()};

/* widgets: frame, then the app's body; rows marked data-fit are dropped (highest first) until the body fits */
var SIZE_NAME={S:'small',M:'medium',L:'large',W:'wide',T:'tall'};
function widget(size,key,pos){return '<section class="widget widget--'+size+'" data-app="'+APP.appKey+'" data-key="'+key+'" aria-label="'+APP.name+' widget, '+SIZE_NAME[size]+'"'+(pos?' style="'+pos+'"':'')+'><a class="widget-head" href="#'+APP.appKey+'" data-act="openapp">'+ic(APP.icon,'icon--s')+'<span>'+APP.name+'</span>'+ic('chevron-right','icon--s chev')+'</a><div class="widget-body b-'+size+'">'+APP.body(size,key)+'</div></section>'}
function fit(b){var cols=[].slice.call(b.children).filter(function(x){return x.classList.contains('fitcol')});if(cols.length){cols.forEach(fit1);return}fit1(b)}
function fit1(b){var c=$$('[data-fit]',b);c.forEach(function(x){x.classList.remove('fit-hide')});c.sort(function(x,y){return y.dataset.fit-x.dataset.fit});var i=0;while(b.scrollHeight>b.clientHeight+1&&i<c.length){c[i++].classList.add('fit-hide')}}
function fitAll(){$$('.widget-body').forEach(fit)}
function boardHTML(){
  if(UI.dev==='phone')return '<div class="phone">'+
    '<div><p class="gcap">Small 2 × 2</p><div class="wgrid-wrap"><div class="wgrid">'+widget('S','pS')+'<div class="wnote" style="grid-column:span 2;grid-row:span 2">'+APP.noteS+'</div></div></div></div>'+
    '<div><p class="gcap">Medium 4 × 2</p><div class="wgrid-wrap"><div class="wgrid">'+widget('M','pM')+'</div></div></div>'+
    '<div><p class="gcap">Large 4 × 4</p><div class="wgrid-wrap"><div class="wgrid">'+widget('L','pL')+'</div></div></div></div>';
  return '<p class="gcap">Laptop board, 12 columns: Tall 4 × 8 on the left, Wide 8 × 4 at the top, then Large 4 × 4, Medium 4 × 2 and Small 2 × 2</p><div class="board-scroll"><div class="board"><div class="wgrid-wrap"><div class="wgrid">'+
    widget('T','lT','grid-column:1/span 4;grid-row:1/span 8')+widget('W','lW','grid-column:5/span 8;grid-row:1/span 4')+widget('L','lL','grid-column:5/span 4;grid-row:5/span 4')+
    widget('M','lM','grid-column:9/span 4;grid-row:5/span 2')+widget('S','lS','grid-column:9/span 2;grid-row:7/span 2')+'<div class="wnote" style="grid-column:11/span 2;grid-row:7/span 2">'+APP.noteS+'</div></div></div></div></div>'}
function renderAll(){var host=$('#board');var keep=document.activeElement&&host.contains(document.activeElement)&&document.activeElement.id;
  document.body.classList.toggle('dev-laptop',UI.dev==='laptop');host.innerHTML=boardHTML();fitAll();
  if(keep&&document.getElementById(keep))document.getElementById(keep).focus({preventScroll:true});
  if(UI.sheet)renderSheet();if(APP.afterRender)APP.afterRender()}
addEventListener('resize',function(){var w=innerWidth<=700?'phone':'laptop';clearTimeout(renderAll.r);renderAll.r=setTimeout(fitAll,60)});
function boot(){var lk=(location.hash.match(/look=(\w+)/)||[])[1]||'precision';if(!/^(precision|almanac|daylight)$/.test(lk))lk='precision';document.documentElement.setAttribute('data-look',lk);setSeg('c-look',lk);setSeg('c-dev',UI.dev);
  $('#sheets').innerHTML=APP.sheetButtons;$('#jobs').innerHTML=APP.jobs;renderAll();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitAll)}
