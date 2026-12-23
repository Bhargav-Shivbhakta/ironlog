// Injected into the page (p.evaluate(inpage)): window.__uc helpers shared by every ui-check rule.
module.exports=function(){const U=window.__uc={};
const INTER='button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=radio],[role=tab],[role=switch],[role=checkbox],[role=menuitem],[role=link],[tabindex]:not([tabindex="-1"])';
// product of scale() on every ancestor (scaled device frames): real CSS size = rect / scale
U.scale=el=>{let s=1;for(let a=el.parentElement;a;a=a.parentElement){const t=getComputedStyle(a).transform;const m=t&&t!=='none'&&t.match(/matrix\(([^)]+)\)/);if(m){const v=m[1].split(',').map(Number);s*=Math.hypot(v[0],v[1])||1}}return s};
U.opacity=el=>{let o=1;for(let e=el;e&&e.nodeType===1;e=e.parentElement)o*=+getComputedStyle(e).opacity;return o};
// rect clipped by every clipping/scrolling ancestor (and by the viewport when vp is true), contrast.js's visibility rule
U.clip=(el,vp)=>{const r=el.getBoundingClientRect();let L=r.left,T=r.top,R=r.right,B=r.bottom;if(vp){L=Math.max(0,L);T=Math.max(0,T);R=Math.min(innerWidth,R);B=Math.min(innerHeight,B)}
 for(let a=el.parentElement;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(a===document.body&&s.overflow==='visible')continue;if(s.overflowX==='visible'&&s.overflowY==='visible')continue;
  const ar=a.getBoundingClientRect();if(s.overflowX!=='visible'){L=Math.max(L,ar.left);R=Math.min(R,ar.right)}if(s.overflowY!=='visible'){T=Math.max(T,ar.top);B=Math.min(B,ar.bottom)}}
 return {L,T,R,B,w:R-L,h:B-T}};
U.shown=el=>{const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')return false;if(el.checkVisibility&&!el.checkVisibility())return false;   // not rendered at all (a closed <details>, display:none above it)
 return U.opacity(el)>0.05};
U.name=el=>{const n=(el.getAttribute('aria-label')||el.textContent||'').trim().replace(/\s+/g,' ').slice(0,28);const a=el.dataset&&el.dataset.act;return (n||el.id||el.className||el.tagName)+(a?' ['+a+']':'')};
U.ownText=el=>[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');
U.hits=(el,x,y)=>{const h=document.elementFromPoint(x,y);return !!h&&(h===el||el.contains(h))};
U.sheetOpen=()=>[...document.querySelectorAll('.sheet,[role=dialog]')].filter(e=>e.getBoundingClientRect().height>20&&U.shown(e));
// visible text elements (own text), at the current scroll position; vp=true also requires being in the viewport and un-covered
U.texts=vp=>{const out=[];document.querySelectorAll('body *').forEach(el=>{if(el.closest('svg,script,style,noscript'))return;const t=U.ownText(el);if(!t||!U.shown(el))return;
 const c=U.clip(el,vp);if(c.w<3||c.h<3)return;if(vp&&!U.hits(el,c.L+Math.min(c.w/2,20),c.T+c.h/2))return;
 const cs=getComputedStyle(el);out.push({el,t:t.slice(0,32),fs:parseFloat(cs.fontSize),fw:parseInt(cs.fontWeight)||400,color:cs.color,a:U.opacity(el),s:U.scale(el),x:c.L,y:c.T,w:c.w,h:c.h})});return out};
U.targets=()=>{const out=[];document.querySelectorAll(INTER).forEach(el=>{if(!U.shown(el))return;const cs=getComputedStyle(el);if(cs.display==='inline'&&el.tagName==='A')return;if(el.closest('[inert],[aria-hidden=true]')&&0)return;
 const c=U.clip(el,false);const r=el.getBoundingClientRect();if(r.width<3||r.height<3||c.w<3||c.h<3)return;if(el.disabled)return;out.push({el,r,c,s:U.scale(el)})});return out};
U.INTER=INTER};
