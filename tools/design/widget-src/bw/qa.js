// QA for design/widgets/<app>.html: errors, sideways scroll, text >= 13 px, targets >= 44 px, text overlap and clipping inside widgets and sheets
const srv=require('./srv.js');const app=process.argv[2];
const SHEETS={budget:['tx','tx|2','month','needs'],water:['custom','plan','days']}[app];
(async()=>{let bad=0;for(const W of [390,1440]){const {b,p,errs}=await srv('design/widgets/'+app+'.html',W,900,1);
for(const look of ['precision','almanac','daylight'])for(const dev of ['phone','laptop'])for(const sh of ['',...SHEETS]){
 const [t,a]=sh.split('|');await p.goto('http://hub.test/design/widgets/'+app+'.html?look='+look+'&dev='+dev+(t?'&sheet='+t+(a?'&arg='+a:''):''));await p.waitForTimeout(350);
 const r=await p.evaluate((W)=>{const out=[];const de=document.documentElement;if(de.scrollWidth>W+0.5)out.push('sideways scroll '+de.scrollWidth);
  const root=document.querySelector('#f-main');const sheet=root.querySelector('.wsheet');const scope=sheet?[sheet]:[...root.querySelectorAll('.widget')];
  const vis=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&e.offsetParent!==null};
  // text size (whole page)
  const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const texts=[];
  while((n=tw.nextNode())){if(!n.textContent.trim())continue;const el=n.parentElement;if(!el||el.closest('svg,script,style,.sr-only'))continue;if(!vis(el))continue;const fs=parseFloat(getComputedStyle(el).fontSize);if(fs<13)out.push('text '+fs+'px "'+n.textContent.trim().slice(0,30)+'"');
   const rg=document.createRange();rg.selectNodeContents(n);for(const q of rg.getClientRects())if(q.width>1&&q.height>1)texts.push({q,el,t:n.textContent.trim().slice(0,24)})}
  // targets inside the device
  root.querySelectorAll('button,a,input,select,[role=radio]').forEach(e=>{if(!vis(e))return;if(sheet&&!sheet.contains(e))return;if(e.closest('.chips--scroll')&&0)return;const w=e.offsetWidth,h=e.offsetHeight;if(e.type==='checkbox'){if(h<44)out.push('target '+w+'x'+h+' toggle');return}if(h<44||(w<44&&!/^(INPUT)$/.test(e.tagName)))out.push('target '+w+'x'+h+' '+(e.getAttribute('aria-label')||e.textContent.trim()).slice(0,30))});
  // overlap and clipping per widget / sheet
  for(const box of scope){const B=box.getBoundingClientRect();const clip=box.classList.contains('wsheet')?box.querySelector('.sheet-body').getBoundingClientRect():B;
   const T=texts.filter(x=>box.contains(x.el)&&!x.el.closest('.chips--scroll,.toast')&&!(x.el.closest('.sheet-body')&&(x.q.top>=clip.bottom-1||x.q.bottom<=clip.top+1)));
   for(const x of T){const q=x.q;const inBody=box.classList.contains('wsheet')&&x.el.closest('.sheet-body');const c=inBody?clip:B;
    if(!inBody&&(q.right>c.right+1||q.left<c.left-1||q.bottom>c.bottom+1||q.top<c.top-1))out.push('clipped "'+x.t+'" in '+(box.getAttribute('aria-label')||'sheet'));
    if(!inBody&&!box.classList.contains('wsheet')){}
    const cs=getComputedStyle(x.el);if(cs.textOverflow==='ellipsis'&&x.el.scrollWidth>x.el.clientWidth+1)out.push('ellipsis "'+x.t+'"')}
   for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const A=T[i].q,C=T[j].q;if(T[i].el===T[j].el)continue;const ix=Math.min(A.right,C.right)-Math.max(A.left,C.left),iy=Math.min(A.bottom,C.bottom)-Math.max(A.top,C.top);if(ix>2&&iy>2)out.push('overlap "'+T[i].t+'" / "'+T[j].t+'"')}}
  return [...new Set(out)]},W);
 if(r.length||errs.length){bad+=r.length+errs.length;console.log(W,look,dev,sh||'-',r.slice(0,12),errs.splice(0))}}
await b.close()}console.log(app,'issues:',bad)})();
