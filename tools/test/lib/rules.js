// DOM rules. Each returns {fails:[strings], warns:[strings]}. All run after inpage is injected.
const R={};
R.scroll=p=>p.evaluate(()=>{const d=document.documentElement,b=document.body;const w=Math.max(d.scrollWidth,b.scrollWidth)-d.clientWidth;return {fails:w>1?['page is '+w+'px wider than the screen']:[],warns:[]}});
R.text13=p=>p.evaluate(()=>{const U=window.__uc,f=[];const seen=new Set();for(const t of U.texts(false)){if(t.fs<12.95){const k=t.fs.toFixed(1)+t.t;if(!seen.has(k)){seen.add(k);f.push(t.fs.toFixed(1)+'px "'+t.t+'"')}}}return {fails:f,warns:[]}});
// target size by the pointer the page reports (DECISIONS 2026-12-22): 44 px on touch (pointer: coarse) and on every phone width (<= 700, unchanged),
// 24 px (WCAG 2.2 AA) on a fine pointer, where the approved laptop rows are 32 px. A fine-pointer miss names the 24 px rule.
R.targets=p=>p.evaluate(()=>{const U=window.__uc,f=[],m=new Map();const coarse=matchMedia('(pointer: coarse)').matches||innerWidth<=700,min=coarse?43.5:23.5,tag=coarse?'':' (fine pointer, 24 px)';for(const t of U.targets()){const w=t.r.width/t.s,h=t.r.height/t.s;if(w<min||h<min){const k=w.toFixed(0)+'x'+h.toFixed(0)+' '+U.name(t.el).replace(/\d+/g,'N');m.set(k,(m.get(k)||0)+1)}}for(const [k,c] of m)f.push(k+(c>1?' x'+c:'')+tag);return {fails:f,warns:[]}});
R.overlap=p=>p.evaluate(()=>{const U=window.__uc,f=[],w=[];const items=[];const sc=[window,...[...document.querySelectorAll('*')].filter(e=>e.scrollTop||e.scrollLeft)].map(e=>e===window?[e,scrollX,scrollY]:[e,e.scrollLeft,e.scrollTop]);
 const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=tw.nextNode())){const el=n.parentElement;if(!n.textContent.trim()||!el||el.closest('svg,script,style,noscript')||!U.shown(el))continue;const c=U.clip(el,false);if(c.w<3||c.h<3)continue;
  const rg=document.createRange();rg.selectNodeContents(n);const q=[...rg.getClientRects()].filter(r=>r.width>2&&r.height>2).map(r=>({L:Math.max(r.left,c.L),T:Math.max(r.top,c.T),R:Math.min(r.right,c.R),B:Math.min(r.bottom,c.B)})).filter(r=>r.R-r.L>2&&r.B-r.T>2);
  if(q.length)items.push({el,n,q,t:n.textContent.trim().slice(0,22)})}
 const seen=new Set();
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const A=items[i],B=items[j];if(A.el===B.el)continue;let hit=0;
  for(const a of A.q)for(const b of B.q){const ow=Math.min(a.R,b.R)-Math.max(a.L,b.L),oh=Math.min(a.B,b.B)-Math.max(a.T,b.T);if(ow>2&&oh>0.3*Math.min(a.B-a.T,b.B-b.T))hit=1}
  if(!hit)continue;
  // is the overlap really painted? scroll it into view and ask the browser what is on top (a sheet or scrim may cover one of the two)
  const rc=n=>{const g=document.createRange();g.selectNodeContents(n);return [...g.getClientRects()].filter(r=>r.width>2&&r.height>2)};
  A.el.scrollIntoView({block:'center',inline:'center'});let ok=false;
  const inn=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  const vis=(el,r,o)=>{const ys=r.top+r.height/2;const pts=[r.left+2,r.left+r.width/2,r.right-2].filter(x=>x>0&&x<innerWidth&&ys>0&&ys<innerHeight&&!inn(o,x,ys));if(!pts.length){/* every probe point lies inside the other text: covered only if an open sheet or dialog that does not hold this text is on top here */const h=document.elementFromPoint(r.left+r.width/2,ys),d=h&&!el.contains(h)&&h.closest('.sheet,[role=dialog]');return !(d&&!d.contains(el))}return pts.some(x=>U.hits(el,x,ys))};
  for(const a of rc(A.n))for(const b of rc(B.n)){const ow=Math.min(a.right,b.right)-Math.max(a.left,b.left),oh=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(ow>2&&oh>1&&vis(A.el,a,b)&&vis(B.el,b,a))ok=true}
  if(!ok)continue;
  const k=A.t+'|'+B.t;if(!seen.has(k)){seen.add(k);f.push('"'+A.t+'" over "'+B.t+'"')}}
 sc.forEach(([e,x,y])=>e===window?scrollTo(x,y):(e.scrollLeft=x,e.scrollTop=y));
 const sd=new Set();document.querySelectorAll('body *').forEach(el=>{if(el.closest('svg,script,style'))return;const cs=getComputedStyle(el);if(!/hidden|clip/.test(cs.overflowX+cs.overflowY)||!U.shown(el))return;
  if(!el.textContent.trim()||el.clientWidth<3)return;if(el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1)return;if(U.clip(el,false).w<3)return;
  const ell=cs.textOverflow==='ellipsis'||/-webkit-box/.test(cs.display);const k=U.name(el);if(sd.has(k))return;sd.add(k);
  // a box that hides only its own non-text children (carousels, decor) is not reported unless text is cut
  (ell||!U.ownText(el)?w:f).push((ell?'ellipsis ':'clipped ')+U.name(el)+' '+el.scrollWidth+'>'+el.clientWidth)});
 return {fails:f,warns:w}});
// anything clickable under the phone tab bar at rest (scroll top and bottom)
R.tabbar=(p,W)=>W>700?Promise.resolve({fails:[],warns:[],na:1}):p.evaluate(()=>{const U=window.__uc,f=[];const bars=[...document.querySelectorAll('.tabbar-wrap,.tabbar,nav.navbar,[role=tablist].bottom,[data-tabbar]')].filter(b=>U.shown(b)&&b.getBoundingClientRect().height>20);
 if(!bars.length)return {fails:[],warns:[],na:1};
 const scrollers=[window,...[...document.querySelectorAll('*')].filter(e=>/auto|scroll/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+4)];
 const check=lab=>{for(const t of U.targets()){if(bars.some(b=>b.contains(t.el)||t.el.contains(b)))continue;const c=t.c;if(c.R<=0||c.L>=innerWidth||c.B<=0||c.T>=innerHeight)continue;
  const xs=[.2,.5,.8].map(k=>c.L+c.w*k),ys=[.2,.5,.8].map(k=>c.T+c.h*k);let under=0;for(const x of xs)for(const y of ys){if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;const h=document.elementFromPoint(x,y);if(h&&bars.some(b=>b.contains(h)))under++}
  if(under)f.push(U.name(t.el)+' ('+lab+')')}};
 check('top');for(const s of scrollers){if(s===window)window.scrollTo(0,1e6);else s.scrollTop=1e6}check('bottom');for(const s of scrollers){if(s===window)window.scrollTo(0,0);else s.scrollTop=0}
 return {fails:[...new Set(f)],warns:[]}});
module.exports=R;
