// Lists text that fails WCAG contrast (4.5:1, or 3:1 for large text) on a page, using real screenshot pixels.
// node tools/test/contrast.js <page> <width> [profileButtonText]
// Scans the WHOLE page: scrolls in steps and measures each text element where it actually renders.
// A text element counts only if it is genuinely visible: inside the viewport and inside the visible area of every
// clipping/scrolling ancestor, and elementFromPoint at its sample point returns the element or one of its descendants.
// Text scrolled out of view inside an inner scroll container (e.g. a phone frame) is therefore not reported.
const srv=require('/home/claude/ironlog/tools/test/srv');(async()=>{const [page,w,who]=process.argv.slice(2).filter(a=>!a.startsWith('--'));const W=+w||1440;
const {b,p,errs}=await srv({page,viewport:{width:W,height:900},touch:W<=700});
if(who)await p.evaluate(n=>{const x=[...document.querySelectorAll('button,div,[role=button]')].find(e=>e.textContent.trim().endsWith(n)&&e.children.length<4);x&&x.click()},who);
await p.waitForTimeout(800);if(process.env.DEV==='laptop'){await p.click('#c-dev [data-v=laptop]');await p.waitForTimeout(1200)}
const {PNG}=(()=>{try{return require('pngjs')}catch(e){return {}}})();
if(!PNG){console.log('install pngjs (npm i pngjs) for pixel sampling');await b.close();return}
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const collect=()=>p.evaluate(()=>{const seen=window.__cseen||(window.__cseen=new WeakSet());const out=[];
 document.querySelectorAll('body *').forEach(el=>{if(seen.has(el))return;const own=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');if(!own)return;
 const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity===0||cs.display==='none')return;const r=el.getBoundingClientRect();if(r.width<3||r.height<3)return;
 // visible rect = element rect clipped by the viewport and by every ancestor that clips (overflow not visible)
 let L=Math.max(0,r.left),T=Math.max(0,r.top),R=Math.min(innerWidth,r.right),B=Math.min(innerHeight,r.bottom);
 for(let a=el.parentElement;a&&a!==document.documentElement;a=a.parentElement){const s=getComputedStyle(a);if(a===document.body&&s.overflow==='visible')continue;
  if(s.overflowX==='visible'&&s.overflowY==='visible'&&!/hidden|clip|scroll|auto/.test(s.contain||''))continue;
  const ar=a.getBoundingClientRect();if(s.overflowX!=='visible'){L=Math.max(L,ar.left);R=Math.min(R,ar.right)}if(s.overflowY!=='visible'){T=Math.max(T,ar.top);B=Math.min(B,ar.bottom)}}
 if(R-L<3||B-T<3)return;
 const hit=document.elementFromPoint(L+Math.min((R-L)/2,20),T+(B-T)/2);if(!hit||!(hit===el||el.contains(hit)))return;
 seen.add(el);
 let o=1,e=el;while(e&&e.nodeType===1){o*=+getComputedStyle(e).opacity;e=e.parentElement}
 const c=document.createElement('canvas').getContext('2d');c.fillStyle=cs.color;const fg=c.fillStyle;
 out.push({t:own.slice(0,40),fg,a:o,fs:parseFloat(cs.fontSize),fw:parseInt(cs.fontWeight),x:L,y:T,w:R-L,h:B-T})});return out});
const bad=[];let total=0;
const measure=(items,img)=>{const px=(x,y)=>{const i=(img.width*y+x)<<2;return [img.data[i],img.data[i+1],img.data[i+2]]};
 for(const it of items){let fg;if(it.fg.startsWith('#'))fg=hex(it.fg);else{const m=it.fg.match(/[\d.]+/g).map(Number);fg=m.slice(0,3);it.a*=m[3]==null?1:m[3]}
 const s=[];for(let x=Math.max(0,it.x|0);x<Math.min(img.width,it.x+it.w);x+=Math.max(1,it.w/24|0))for(let y=Math.max(0,it.y|0);y<Math.min(img.height,it.y+it.h);y+=Math.max(1,it.h/8|0))s.push(px(x|0,y|0));
 if(!s.length)continue;total++;s.sort((A,B)=>B.reduce((q,v,i)=>q+(v-fg[i])**2,0)-A.reduce((q,v,i)=>q+(v-fg[i])**2,0));const half=s.slice(0,Math.max(1,s.length>>1));const bg=[0,1,2].map(i=>half.map(c=>c[i]).sort((a,b)=>a-b)[half.length>>1]);
 const f2=fg.map((v,i)=>v*it.a+bg[i]*(1-it.a));const L1=lum(f2),L2=lum(bg),r=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);const need=(it.fs>=24||(it.fs>=18.66&&it.fw>=700))?3:4.5;if(r<need)bad.push(r.toFixed(2)+' '+it.fs+'px "'+it.t+'"')}};
// scroll the page in steps of ~80% of the viewport; each element is measured once, where it first becomes visible
const H=await p.evaluate(()=>Math.max(document.documentElement.scrollHeight,document.body.scrollHeight));const step=Math.floor(900*.8);
for(let y=0;;y+=step){await p.evaluate(v=>window.scrollTo(0,v),y);await p.waitForTimeout(150);
 const items=await collect();if(items.length)measure(items,PNG.sync.read(await p.screenshot()));
 const at=await p.evaluate(()=>Math.ceil(scrollY+innerHeight));if(at>=H||y>60000)break}
bad.sort();console.log(page,W,'checked:',total,'low-contrast:',bad.length);bad.slice(0,40).forEach(x=>console.log('  ',x));console.log('JS errors:',errs.length?errs:'none');await b.close()})();
