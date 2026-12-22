// c2 vault: real AES-256-GCM in the tab; Wren's 16 x 16 picture (or the visitor's own photo) turns into ciphertext and falls into the lock
// (design/landing-c2.html, vault()).
import { rm, $$, ic, spring, wait, expose } from '../../kits/c2/kit.js';

/* ---------- the vault: real AES-256-GCM in this tab ---------- */
function vault(root){
  const $ = (s,r=root)=>r.querySelector(s);
  const N=16, mos=$('#c2-vault--mosaic'), lockv=$('#c2-vault--lockv'), cnt=$('#c2-vault--vcnt'), btn=$('#c2-vault--vlock');
  const cv=document.createElement('canvas'); cv.width=cv.height=N; const cx=cv.getContext('2d',{willReadFrequently:true});
  let state='open', pixels=null, key=null, iv=null, ct=null;
  const paintWren=()=>{ // Wren, drawn from the mascot's own paths at 12 px
    const st=getComputedStyle(root), v=(n)=>st.getPropertyValue(n).trim();
    cx.save(); cx.fillStyle=v('--color-paper-3'); cx.fillRect(0,0,N,N); cx.scale(N/120,N/120); cx.translate(0,-6);
    cx.fillStyle=v('--wren-tail'); cx.fill(new Path2D('M78 56 C80 40 88 28 102 22 C106 36 100 52 86 62 Z'));
    cx.fillStyle=v('--wren-body'); cx.beginPath(); cx.arc(58,70,32,0,7); cx.fill();
    cx.fillStyle=v('--wren-belly'); cx.beginPath(); cx.ellipse(57,84,19,14,0,0,7); cx.fill();
    cx.fillStyle=v('--wren-eye'); cx.beginPath(); cx.ellipse(47,64,5,6,0,0,7); cx.ellipse(69,64,5,6,0,0,7); cx.fill();
    cx.fillStyle=v('--wren-beak'); cx.fill(new Path2D('M52 70 L58 78 L64 70 Z')); cx.restore(); };
  const fromCanvas=()=>{ pixels=cx.getImageData(0,0,N,N).data; mos.innerHTML='';
    for(let i=0;i<N*N;i++){ const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2]; const c=document.createElement('b'); c.style.setProperty('--cell',`rgb(${r} ${g} ${b})`); mos.append(c); } };
  paintWren(); fromCanvas();
  $('#c2-vault--vfile').addEventListener('change',(e)=>{ const f=e.target.files[0]; if(!f) return; const url=URL.createObjectURL(f); const im=new Image(); im.onload=()=>{ const s=Math.min(im.width,im.height); cx.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,N,N); URL.revokeObjectURL(url); reset(); fromCanvas(); mos.setAttribute('aria-label','Your photo at 16 by 16 pixels. It stays in this tab.'); }; im.src=url; });
  const hex=(u8,n)=>[...u8.slice(0,n)].map(b=>b.toString(16).padStart(2,'0')).join('');
  const crock=(u8)=>{ const A='0123456789ABCDEFGHJKMNPQRSTVWXYZ'; let s=''; for(const b of u8) s+=A[b&31]; return s.match(/.{4}/g).join('-'); };
  function reset(){ state='open'; lockv.classList.remove('shut'); cnt.textContent='Open'; btn.innerHTML=ic('lock')+'Lock'; $('#c2-vault--riv').textContent='Made when you press Lock'; $('#c2-vault--rkey').textContent='Made when you press Lock'; $$('b',mos).forEach(c=>{c.style.transform='';c.style.opacity='';c.style.setProperty('--o',0);}); }
  async function lock(){
    if(state!=='open') return; state='busy'; btn.disabled=true;
    const plain=new Uint8Array(pixels.buffer.slice(0));
    key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    iv=crypto.getRandomValues(new Uint8Array(12));
    ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain));
    $('#c2-vault--riv').textContent=hex(iv,12); $('#c2-vault--rkey').textContent=crock(crypto.getRandomValues(new Uint8Array(20)));
    const cells=$$('b',mos);
    cells.forEach((c,i)=>{ c.dataset.h=hex(ct.slice(i*4,i*4+1),1); });
    if(rm()){ cells.forEach(c=>{c.style.setProperty('--o',1);}); cells.forEach(c=>c.style.opacity='0'); lockv.classList.add('shut'); cnt.textContent=ct.length+' bytes'; done(); return; }
    // 1 each pixel turns into a byte of the real ciphertext, sweeping from the top left
    for(let i=0;i<cells.length;i++){ const c=cells[i],r=Math.floor(i/N),q=i%N; setTimeout(()=>flip(c),(r+q)*34); }
    await wait((2*N)*34+360);
    // 2 the bytes fall into the vault, nearest first
    const lb=lockv.getBoundingClientRect(), tx=lb.left+lb.width/2, ty=lb.top+lb.height*.62;
    const order=cells.map((c,i)=>{const b=c.getBoundingClientRect();return {c,dx:tx-(b.left+b.width/2),dy:ty-(b.top+b.height/2)};}).sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy));
    let landed=0;
    order.forEach((o,i)=>setTimeout(()=>{ spring({from:0,to:1,k:180,c:22,onUpdate:p=>{ o.c.style.transform=`translate(${o.dx*p}px,${o.dy*p}px) scale(${1-.75*Math.min(1,p)})`; o.c.style.opacity=String(Math.max(0,1-Math.max(0,p-.75)*4)); },onDone:()=>{ landed++; cnt.textContent=Math.round(ct.length*landed/cells.length)+' bytes'; if(landed===cells.length){ lockv.classList.add('shut'); cnt.textContent=ct.length+' bytes'; done(); } }}); }, i*7));
  }
  function flip(c){ let half=false; spring({from:1,to:-1,k:260,c:26,onUpdate:x=>{ const s=Math.abs(x); c.style.transform=`scaleX(${Math.max(.02,s)})`; if(x<0&&!half){half=true;c.style.setProperty('--o',1);} },onDone:()=>{c.style.transform='';}}); }
  function done(){ state='locked'; btn.disabled=false; btn.innerHTML=ic('unlock')+'Unlock'; }
  async function unlock(){
    if(state!=='locked') return; state='busy'; btn.disabled=true;
    const out=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,ct));
    const ok=out.every((v,i)=>v===pixels[i]); lockv.classList.remove('shut');
    const cells=$$('b',mos);
    cells.forEach((c,i)=>setTimeout(()=>{ c.style.setProperty('--o',0); const m=(c.style.transform.match(/translate\(([-\d.]+)px, ?([-\d.]+)px\)/)||[0,0,0]); const dx=+m[1],dy=+m[2];
      spring({from:1,to:0,k:240,c:26,onUpdate:p=>{ c.style.transform=`translate(${dx*p}px,${dy*p}px) scale(${1-.75*Math.max(0,p)})`; c.style.opacity=String(Math.min(1,1.2-p)); },onDone:()=>{c.style.transform='';c.style.opacity='';}}); }, rm()?0:(cells.length-i)*5));
    await wait(rm()?0:cells.length*5+700); cnt.textContent=ok?'Opened with the key':'Key did not match';
    state='open'; btn.disabled=false; btn.innerHTML=ic('lock')+'Lock';
  }
  btn.addEventListener('click',()=>state==='open'?lock():unlock());
  return {lock,unlock};
}

export function mount(root){ const v=vault(root); expose({vault:v}); return v; }
