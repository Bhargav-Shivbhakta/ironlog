// c2 hero: the working mini Wrenna that takes typed or spoken commands (design/landing-c2.html, mini()). Its changes go to the c2 household,
// so the tiles and the two screens on the same page follow.
import { rm, $, $$, h, ic, esc, APPS, S, on, emit, spring, wren, setWren, seg, W, parse, wait, raf2, expose } from '../../kits/c2/kit.js';

/* ---------- the mini Wrenna ---------- */
function mini(host, root){
  const BRAND=document.documentElement.dataset.lpBrand||'';
  const order=Object.keys(APPS); let cur='today';
  const groups=['Plan','Health','Home'];
  const wa=h(`<div class="wa c-today" aria-label="${BRAND}, running on sample data" role="region">
    <div class="wa-ring" aria-hidden="true"></div>
    <nav class="side" aria-label="Apps"><div class="hl" aria-hidden="true"></div>
      <div class="hh"><span class="avs" aria-hidden="true"><span class="av alex">A</span><span class="av sam">S</span></span><b>Alex and Sam</b></div>
      <button class="row c-today" type="button" data-k="today">${ic('house')}Today</button>
      ${groups.map(g=>`<div class="grp">${g}</div>`+order.filter(k=>APPS[k][2]===g).map(k=>`<button class="row c-${k}" type="button" data-k="${k}">${ic(APPS[k][1])}${APPS[k][0]}</button>`).join('')).join('')}
    </nav>
    <div class="main">
      <div class="strip" role="navigation" aria-label="Apps"><button type="button" class="c-today" data-k="today">${ic('house')}Today</button>${order.map(k=>`<button type="button" class="c-${k}" data-k="${k}">${ic(APPS[k][1])}${APPS[k][0]}</button>`).join('')}</div>
      <div class="mh"><div class="t">${ic('house')}<h3>Today</h3></div><div class="share"><span class="d">Tuesday 22 December</span></div></div>
      <div class="view"></div>
      <div class="wbar"><div class="sugg"><button class="chip" type="button" tabindex="-1" inert></button></div><div class="said" aria-live="polite"></div>${wren('idle')}<label class="vh" for="c2-hero-playground--wren-in">Tell Wren what to do</label><input id="c2-hero-playground--wren-in" autocomplete="off" placeholder="Type to Wren, like milk"><button class="heybtn" type="button" aria-label="Hey Wren">${ic('mic')}<span>Hey Wren</span></button></div>
    </div></div>`);
  host.append(wa);
  const view=$('.view',wa), mh=$('.mh',wa), hl=$('.hl',wa), mz=$('.wbar .mz',wa), input=$('#c2-hero-playground--wren-in',wa), chip=$('.chip',wa), said=$('.said',wa), heyB=$('.heybtn',wa);
  let dispose=[];
  const setColour=(k)=>{ wa.className=wa.className.replace(/c-\w+/,'c-'+k); };
  function moveHl(instant){ const b=$(`.side button[data-k="${cur}"]`,wa); if(!b) return; hl.className='hl c-'+cur; if(instant){ hl.style.transition='none'; } hl.style.transform=`translateY(${b.offsetTop}px)`; if(instant){ void hl.offsetWidth; hl.style.transition=''; } }
  function open(k,{instant=false}={}){
    if(k===cur && view.children.length) return; cur=k; dispose.forEach(f=>f()); dispose=[];
    $$('[data-k]',wa).forEach(b=>{ if(b.dataset.k===k) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
    setColour(k); moveHl(instant);
    const sb=$(`.strip [data-k="${k}"]`,wa); if(sb){ const st=$('.strip',wa); const x=sb.offsetLeft-st.clientWidth/2+sb.clientWidth/2; st.scrollTo({left:x,behavior:rm()?'auto':'smooth'}); }
    const t=$('.t',mh); t.innerHTML = k==='today' ? ic('house')+'<h3>Today</h3>' : ic(APPS[k][1])+`<h3>${APPS[k][0]}</h3>`;
    const sh=$('.share',mh); sh.className='share';
    if(k==='today'){ sh.innerHTML='<span class="d">Tuesday 22 December</span>'; }
    else { if(!S.share[k]) S.share[k]= (k==='budget'||k==='skin'||k==='training'||k==='diet')?'view':'edit';
      sh.innerHTML=`<span class="avs" aria-hidden="true"><span class="av sam">S</span></span><span id="c2-hero-playground--sl-${k}">Sam can</span><div class="seg" role="group" aria-labelledby="c2-hero-playground--sl-${k}"></div>`;
      const sg=$('.seg',sh); const paint=seg(sg,[ic('eye')+'View',ic('pencil')+'Edit'],()=>S.share[k]==='edit'?1:0,(i)=>{ S.share[k]=i?'edit':'view'; emit('share',{app:k}); });
      dispose.push(on('share',paint)); }
    view.innerHTML=''; view.classList.remove('in'); void view.offsetWidth; if(!instant) view.classList.add('in');
    if(k==='today'){
      const g=h('<div class="today"></div>'); view.append(g);
      const card=(app,cls,fn,meta)=>{ const c=h(`<div class="card c-${app} ${cls}"><div class="card-h"><button type="button" aria-label="Open ${APPS[app][0]}">${ic(APPS[app][1])}${APPS[app][0]}</button><small>${meta}</small></div><div></div></div>`); g.append(c); $('.card-h button',c).addEventListener('click',()=>open(app)); dispose.push(fn($('.card-h + div',c),{max:5,cook:false,who:'alex'})); return c; };
      const gc=card('grocery','',W.grocery,'Shop Saturday'); gc.style.gridRow='span 1';
      card('chores','',W.chores,'This week');
      card('schedule','span',W.schedule,'Drag a block');
    } else {
      const a=h(`<div class="appview c-${k}"></div>`); view.append(a); dispose.push(W[k](a,{who:'alex'}));
    }
  }
  $$('[data-k]',wa).forEach(b=>b.addEventListener('click',()=>open(b.dataset.k)));
  open('today',{instant:true});
  new ResizeObserver(()=>moveHl(true)).observe(wa);

  /* suggestion as you type */
  let pending=null;
  const showChip=(p)=>{ pending=p; chip.inert=!p; if(!p){ chip.classList.remove('show'); return; }
    chip.className='chip show c-'+p.app; chip.innerHTML=`<span class="dot">${ic(APPS[p.app][1])}</span><span>${p.text.map(x=>Array.isArray(x)?`<b>${esc(x[0])}</b>`:esc(x)).join('')}</span><kbd>Enter</kbd>`; };
  input.addEventListener('input',()=>{ said.innerHTML=''; showChip(parse(input.value)); });
  input.addEventListener('keydown',(e)=>{ if(e.key==='Enter'){ e.preventDefault(); if(pending) commit(pending,chip); } if(e.key==='Escape'){ input.value=''; showChip(null);} });
  chip.addEventListener('click',()=>pending&&commit(pending,chip));

  let busy=false;
  async function commit(p,fromEl){
    if(busy) return; busy=true;
    const from=fromEl.getBoundingClientRect(); const ghost=fromEl.cloneNode(true); ghost.classList.add('fly'); ghost.removeAttribute('tabindex');
    input.value=''; showChip(null);
    setWren(mz,'think');
    await wait(rm()?0:260);
    open(p.app);
    const before=new Set($$('.wr,.blk',view).map(x=>x));
    const id=p.run('alex');
    await raf2();
    let target=[...$$('.wr,.blk',view)].find(x=>!before.has(x)) || (id!=null && $(`.wr[data-id="${id}"]`,view)) || $('.big',view) || view;
    setWren(mz,'done'); setTimeout(()=>setWren(mz,'idle'),1300);
    if(rm()||!target){ busy=false; return; }
    // the chip flies to the row it made; the row waits for it
    const to=target.getBoundingClientRect(); target.style.opacity='0';
    root.append(ghost); ghost.style.width=from.width+'px'; ghost.style.margin='0';
    const sx=from.left, sy=from.top, dx=to.left-sx, dy=to.top+to.height/2-from.height/2-sy;
    let px=0,py=0; let n=0; const done=()=>{ if(++n<2) return; ghost.style.transition='opacity 120ms'; ghost.style.opacity='0'; target.style.opacity=''; target.classList.remove('enter'); void target.offsetWidth; target.classList.add('enter'); setTimeout(()=>ghost.remove(),140); busy=false; };
    const put=()=>{ const tprog=Math.min(1,Math.abs(py)/Math.max(1,Math.abs(dy))); ghost.style.transform=`translate(${sx+px}px,${sy+py}px) scale(${1-.12*tprog})`; };
    put();
    spring({from:0,to:dx,k:300,c:30,onUpdate:x=>{px=x;put();},onDone:done});
    spring({from:0,to:dy,v:-900,k:300,c:28,onUpdate:y=>{py=y;put();},onDone:done});
  }
  /* "Hey Wren": a voice demo with scripted phrases (no microphone is used) */
  const phrases=['Gym at 6','Add oat milk to the list','Coffee $4.50','Laundry for Sam tonight','Log a glass of water','Cook tacos on Friday'];
  let pi=0, listening=false;
  async function hey(){
    if(listening||busy) return; listening=true;
    input.value=''; showChip(null);
    wa.classList.add('listening'); setWren(mz,'listen'); heyB.setAttribute('aria-pressed','true');
    const ph=phrases[pi++%phrases.length]; said.innerHTML=ph.split(' ').map(w=>`<span>${esc(w)}</span>`).join('');
    await wait(rm()?0:450);
    for(const s of $$('span',said)){ s.classList.add('on'); await wait(rm()?0:190); }
    await wait(rm()?100:420);
    wa.classList.remove('listening'); heyB.setAttribute('aria-pressed','false');
    const p=parse(ph); said.innerHTML=''; showChip(p); await wait(rm()?0:520);
    listening=false; if(p) commit(p,chip);
  }
  heyB.addEventListener('click',hey);
  /* a typed hint in the empty bar, until the visitor's first command; it pauses on hover and focus */
  const hints=['milk','gym at 6','coffee $4.50','laundry for Sam','a glass of water'];
  let hi=0, used=false, paused=false; const base='Type to Wren, like ';
  const stopHint=()=>{ used=true; input.placeholder='Type to Wren, like milk'; };
  input.addEventListener('keydown',()=>{ if(!used) stopHint(); },{once:true}); heyB.addEventListener('click',()=>{ if(!used) stopHint(); });
  wa.addEventListener('pointerenter',()=>paused=true); wa.addEventListener('pointerleave',()=>paused=false);
  input.addEventListener('focus',()=>paused=true); input.addEventListener('blur',()=>paused=false);
  (async function loop(){ if(rm()) return; await wait(1400);
    while(!used && hi<hints.length){ const w=hints[hi++];
      for(let i=1;i<=w.length&&!used;i++){ while(paused&&!used) await wait(200); input.placeholder=base+w.slice(0,i); await wait(70); }
      await wait(1700);
      if(hi===hints.length) break;
      for(let i=w.length;i>0&&!used;i--){ while(paused&&!used) await wait(200); input.placeholder=base+w.slice(0,i-1); await wait(28); } await wait(250); }
    if(!used) input.placeholder=base+'milk';
  })();
  return {hey, input, el:wa, type:async(txt)=>{ input.focus({preventScroll:true}); for(const c of txt){ input.value+=c; input.dispatchEvent(new Event('input')); await wait(85); } }};
}

export function mount(root){
  const app=mini(root.querySelector('#c2-hero-playground--wa-host'), root);
  root.querySelector('#c2-hero-playground--heroHey').addEventListener('click',()=>{ app.hey(); });
  expose({app});
  return app;
}
