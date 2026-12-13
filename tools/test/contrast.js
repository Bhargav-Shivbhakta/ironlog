// Lists text that fails WCAG contrast (4.5:1, or 3:1 for large text) on a page, using real screenshot pixels.
// node tools/test/contrast.js <page> <width> [profileButtonText]
const srv=require('./srv');(async()=>{const [page,w,who]=process.argv.slice(2);const W=+w||1440;
const {b,p,errs}=await srv({page,viewport:{width:W,height:900},touch:W<=700});
if(who)await p.evaluate(n=>{const x=[...document.querySelectorAll('button,div,[role=button]')].find(e=>e.textContent.trim().endsWith(n)&&e.children.length<4);x&&x.click()},who);
await p.waitForTimeout(1500);
const items=await p.evaluate(()=>{const out=[];document.querySelectorAll('body *').forEach(el=>{const own=[...el.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(' ');if(!own)return;
 const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity===0)return;const r=el.getBoundingClientRect();if(r.width<3||r.height<3||r.bottom<0||r.top>innerHeight)return;
 const hit=document.elementFromPoint(r.left+Math.min(r.width/2,20),r.top+r.height/2);if(!hit||!(hit===el||el.contains(hit)||hit.contains(el)))return;
 let o=1,e=el;while(e&&e.nodeType===1){o*=+getComputedStyle(e).opacity;e=e.parentElement}
 const c=document.createElement('canvas').getContext('2d');c.fillStyle=cs.color;const fg=c.fillStyle;
 out.push({t:own.slice(0,40),fg,a:o,fs:parseFloat(cs.fontSize),fw:parseInt(cs.fontWeight),x:r.left,y:r.top,w:r.width,h:r.height})});return out});
const png=await p.screenshot();const {PNG}=(()=>{try{return require('pngjs')}catch(e){return {}}})();
if(!PNG){console.log('install pngjs (npm i pngjs) for pixel sampling');await b.close();return}
const img=PNG.sync.read(png);const px=(x,y)=>{const i=(img.width*y+x)<<2;return [img.data[i],img.data[i+1],img.data[i+2]]};
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const hex=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const bad=[];for(const it of items){let fg;if(it.fg.startsWith('#'))fg=hex(it.fg);else{const m=it.fg.match(/[\d.]+/g).map(Number);fg=m.slice(0,3);it.a*=m[3]==null?1:m[3]}
 const s=[];for(let x=Math.max(0,it.x|0);x<Math.min(img.width,it.x+it.w);x+=Math.max(1,it.w/24|0))for(let y=Math.max(0,it.y|0);y<Math.min(img.height,it.y+it.h);y+=Math.max(1,it.h/8|0))s.push(px(x|0,y|0));
 if(!s.length)continue;s.sort((A,B)=>B.reduce((q,v,i)=>q+(v-fg[i])**2,0)-A.reduce((q,v,i)=>q+(v-fg[i])**2,0));const half=s.slice(0,Math.max(1,s.length>>1));const bg=[0,1,2].map(i=>half.map(c=>c[i]).sort((a,b)=>a-b)[half.length>>1]);
 const f2=fg.map((v,i)=>v*it.a+bg[i]*(1-it.a));const L1=lum(f2),L2=lum(bg),r=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);const need=(it.fs>=24||(it.fs>=18.66&&it.fw>=700))?3:4.5;if(r<need)bad.push(r.toFixed(2)+' '+it.fs+'px "'+it.t+'"')}
bad.sort();console.log(page,W,'low-contrast:',bad.length);bad.slice(0,40).forEach(x=>console.log('  ',x));console.log('JS errors:',errs.length?errs:'none');await b.close()})();
