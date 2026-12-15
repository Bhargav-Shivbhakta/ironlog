// text >= 13px, visible targets >= 44px, no sideways scroll, nothing spilling out of widgets, JS errors; with each sheet open too
const srv=require('./srv2.js');
const SHEETS={grocery:['g.list','g.item|a5','g.add','g.pantry','g.finish'],cook:['c.cook','c.weight']};
(async()=>{let bad=0;for(const app of ['grocery','cook'])for(const dev of ['phone','laptop'])for(const look of ['precision','almanac','daylight'])for(const ts of ['','large']){
 const w=dev==='phone'?390:1440;const {b,p,errs}=await srv({root:'/home/claude/ironlog',page:`design/widgets/${app}.html?dev=${dev}&look=${look}`,viewport:{width:w,height:900},touch:w<=700,wait:900});
 await p.evaluate(()=>{try{localStorage.clear()}catch(e){}});await p.reload();await p.waitForTimeout(700);if(ts){await p.evaluate(()=>{document.documentElement.setAttribute('data-text-size','large');render()});await p.waitForTimeout(300)}
 for(const sh of [null].concat(SHEETS[app])){
  if(sh){await p.evaluate(a=>{A['sheet.close']();},null).catch(()=>{});await p.waitForTimeout(300);await p.evaluate(a=>{const [n,x]=a.split('|');A[n](x||'')},sh);await p.waitForTimeout(500)}
  const r=await p.evaluate(()=>{const out=[];const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return false;for(let a=e;a;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none')return false}return true};
   const scope=document.querySelector('.wsheet')||document;
   scope.querySelectorAll('*').forEach(e=>{const own=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(own&&vis(e)){const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<13)out.push('small '+fs+' '+e.textContent.trim().slice(0,30))}});
   scope.querySelectorAll('button,a,input,select,[role=radio]').forEach(e=>{if(!vis(e)||e.closest('.ctl')||e.closest('.jobs'))return;const r=e.getBoundingClientRect();if(e.closest('.widget')&&!e.closest('.widget').contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))&&!document.querySelector('.wsheet'))return;if(r.height<43.5&&!e.classList.contains('tick'))out.push('target h'+Math.round(r.height)+' '+(e.getAttribute('aria-label')||e.textContent).trim().slice(0,30));if(r.width<43.5)out.push('target w'+Math.round(r.width)+' '+(e.getAttribute('aria-label')||e.textContent).trim().slice(0,30))});
   // spill: any visible element inside a widget body that ends outside the widget (would be clipped)
   if(!document.querySelector('.wsheet'))document.querySelectorAll('.widget').forEach(wd=>{const W=wd.getBoundingClientRect();wd.querySelectorAll('.widget-body *').forEach(e=>{if(!vis(e)||e.closest('.tick')||e.closest('.hchips'))return;const r=e.getBoundingClientRect();if(r.bottom>W.bottom-6+.5||r.right>W.right-6+.5||r.left<W.left+6-.5)out.push('spill '+wd.className.split(' ')[1]+' '+(e.className.baseVal!==undefined?'svg':e.className)+' '+e.textContent.trim().slice(0,24)+' b'+Math.round(r.bottom-W.bottom)+' r'+Math.round(r.right-W.right))})});
   // clipped text (ellipsis allowed only where set)
   scope.querySelectorAll('.widget *, .wsheet *').forEach(e=>{if(!vis(e))return;const cs=getComputedStyle(e);if(e.scrollWidth>e.clientWidth+1&&cs.textOverflow!=='ellipsis'&&cs.overflowX!=='visible'&&!e.matches('.hchips,.sheet-body,.widget,.widget-body,.fill,.glist,.cols,.cols>*,.wide>*,.wsheet,.tfill,.mfill'))out.push('clip '+e.className+' '+e.textContent.trim().slice(0,24))});
   if(document.documentElement.scrollWidth>innerWidth)out.push('sideways '+document.documentElement.scrollWidth);return [...new Set(out)]});
  if(r.length||errs.length){bad+=r.length+errs.length;console.log(app,dev,look,ts||'normal',sh||'rest',r.slice(0,12),errs)}}
 await b.close()}
 console.log('issues',bad)})();
