// Visible-text contrast from real pixels: the method and visibility rule of tools/test/contrast.js, as a function.
const {PNG}=require('pngjs');
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const collect=p=>p.evaluate(()=>{const U=window.__uc,seen=window.__cseen||(window.__cseen=new WeakSet());const out=[];
 for(const t of U.texts(true)){if(seen.has(t.el))continue;seen.add(t.el);const c=document.createElement('canvas').getContext('2d');c.fillStyle=t.color;out.push({t:t.t,fg:c.fillStyle,a:t.a,fs:t.fs*t.s,fw:t.fw,x:t.x,y:t.y,w:t.w,h:t.h})}return out});
const hex=h=>{h=h.replace('#','');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
module.exports=async function(p){const bad=[];let total=0;const H=await p.evaluate(()=>Math.max(document.documentElement.scrollHeight,document.body.scrollHeight));const vh=await p.evaluate(()=>innerHeight);
 await p.evaluate(()=>{window.__cseen=new WeakSet()});
 for(let y=0;y<60000;y+=Math.floor(vh*.8)){await p.evaluate(v=>window.scrollTo(0,v),y);await p.waitForTimeout(120);const items=await collect(p);
  if(items.length){const img=PNG.sync.read(await p.screenshot());const px=(x,y)=>{const i=(img.width*y+x)<<2;return [img.data[i],img.data[i+1],img.data[i+2]]};
   for(const it of items){let fg,a=it.a;if(it.fg.startsWith('#'))fg=hex(it.fg);else{const srgb=/^color\(srgb/.test(it.fg);const m=it.fg.replace(/^color\(srgb/,'').match(/[\d.]+/g).map(Number);fg=m.slice(0,3).map(v=>srgb?Math.round(v*255):v);a*=m[3]==null?1:m[3]}/* color-mix() values come back as color(srgb r g b [/ a]) in 0..1 */
    const s=[];for(let x=Math.max(0,it.x|0);x<Math.min(img.width,it.x+it.w);x+=Math.max(1,it.w/24|0))for(let yy=Math.max(0,it.y|0);yy<Math.min(img.height,it.y+it.h);yy+=Math.max(1,it.h/8|0))s.push(px(x|0,yy|0));
    if(!s.length)continue;total++;s.sort((A,B)=>B.reduce((q,v,i)=>q+(v-fg[i])**2,0)-A.reduce((q,v,i)=>q+(v-fg[i])**2,0));const half=s.slice(0,Math.max(1,s.length>>1));const bg=[0,1,2].map(i=>half.map(c=>c[i]).sort((a,b)=>a-b)[half.length>>1]);
    const f2=fg.map((v,i)=>v*a+bg[i]*(1-a));const L1=lum(f2),L2=lum(bg),r=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);const need=(it.fs>=24||(it.fs>=18.66&&it.fw>=700))?3:4.5;
    if(r<need)bad.push(r.toFixed(2)+':1 '+it.fs.toFixed(0)+'px "'+it.t+'"')}}
  if(await p.evaluate(()=>Math.ceil(scrollY+innerHeight))>=H)break}
 await p.evaluate(()=>window.scrollTo(0,0));return {fails:bad,warns:[],total}};
