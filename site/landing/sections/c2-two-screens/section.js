// c2 two screens: Alex's phone and Sam's laptop on one Grocery list, with the share switch and the scripted Tuesday (design/landing-c2.html, duo()).
import { rm, $$, ic, esc, S, on, emit, seg, W, listRows, chkBtn, parse, cap, wait, newId, expose } from '../../kits/c2/kit.js';

/* ---------- two people, one list ---------- */
function duo(root){
  const $ = (s,r=root)=>r.querySelector(s);
  const A=$('#c2-two-screens--scrA'), Sm=$('#c2-two-screens--scrS'), wire=$('.wire i'), duoEl=$('#c2-two-screens--duo');
  A.innerHTML=`<div class="scr-h"><div class="ht">${ic('shopping-basket')}<h3>Grocery</h3></div><span class="pres"><span class="av sam" aria-hidden="true">S</span><span data-p>Sam is here</span></span></div><div class="pane"></div><form class="add"><label class="vh" for="c2-two-screens--addA">Add to the list on Alex’s phone</label><input id="c2-two-screens--addA" placeholder="Add to the list" autocomplete="off"><button class="wbtn" type="submit">${ic('plus')}Add</button></form><div class="toast" role="status"></div>`;
  Sm.innerHTML=`<div class="col"><div class="scr-h"><div class="ht">${ic('shopping-basket')}<h3>Grocery</h3></div><span class="pres"><span class="av alex" aria-hidden="true">A</span>Alex is shopping</span></div><div class="pane"></div><form class="add"><label class="vh" for="c2-two-screens--addS">Add to the list on Sam’s laptop</label><input id="c2-two-screens--addS" placeholder="Add to the list" autocomplete="off"><button class="wbtn" type="submit">${ic('plus')}Add</button></form></div><div class="col c-chores"><div class="scr-h"><div class="ht">${ic('spray-can')}<h3>Chores</h3></div></div><div class="pane"></div></div><div class="toast" role="status"></div>`;
  const delay = ()=>rm()?0:440;
  const zap=(dir)=>{ if(rm()) return; const w=$('.wire'); wire.style.setProperty('--wl',(w.clientWidth-10)+'px'); wire.className=''; void wire.offsetWidth; wire.className=dir; };
  // each screen keeps its own copy of the list, and the other person's change arrives after a beat
  const screen=(root,who)=>{
    const pane=$('.pane',root);
    let local = JSON.parse(JSON.stringify(S.grocery));
    const items=()=>local;
    let ro = who==='sam' && S.share.grocery!=='edit';
    const o={who,cook:false}; Object.defineProperty(o,'readonly',{get:()=>ro});
    const draw=listRows(pane,items,o,(it)=>`<li class="wr">${chkBtn('Tick '+it.name)}<span class="tx">${esc(it.name)}</span>${it.merged?'<span class="badge">merged</span>':''}<span class="mt">${esc(it.qty||'')}</span></li>`,
      (id)=>{ if(ro) return; const it=S.grocery.find(x=>x.id===id); it.done=!it.done; emit('grocery',{ping:id,by:who,verb:it.done?'ticked':'unticked',name:it.name}); });
    const toast=$('.toast',root);
    const say=(t)=>{ toast.innerHTML=`<span class="av ${who==='sam'?'alex':'sam'}" aria-hidden="true">${who==='sam'?'A':'S'}</span>${esc(t)}`; toast.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>toast.classList.remove('show'),2200); };
    const sync=(m={})=>{ local=JSON.parse(JSON.stringify(S.grocery)); draw(m.by&&m.by!==who?{...m,hideFor:null}:m); };
    on('grocery',(m)=>{ if(m.by && m.by!==who){ zap(who==='sam'?'go':'back'); setTimeout(()=>{ sync(m); if(m.name) say(`${m.by==='sam'?'Sam':'Alex'} ${m.verb} ${m.name}`); },delay()); } else sync(m); });
    const f=$('form',root), inp=$('input',root), btn=$('button',f);
    const lock=()=>{ ro = who==='sam' && S.share.grocery!=='edit'; if(who==='sam'){ inp.disabled=ro; btn.disabled=ro; inp.placeholder=ro?'Sam can view this list':'Add to the list'; } draw(); };
    on('share',lock); lock();
    f.addEventListener('submit',(e)=>{ e.preventDefault(); const v=inp.value.trim(); if(!v||ro) return; inp.value=''; const p=parse(v); if(p&&p.app==='grocery') p.run(who); else { const id=newId(); S.grocery.unshift({id,name:cap(v),qty:''}); emit('grocery',{added:id,by:who,name:cap(v),verb:'added'}); } });
    draw(); return {root,inp,f};
  };
  const a=screen(A,'alex'), s=screen(Sm,'sam');
  W.chores($('.col.c-chores .pane',Sm),{who:'sam'});
  const sg=$('#c2-two-screens--duoSeg'); const paint=seg(sg,[ic('eye')+'View',ic('pencil')+'View and edit'],()=>S.share.grocery==='edit'?1:0,(i)=>{ S.share.grocery=i?'edit':'view'; emit('share',{app:'grocery'}); });
  on('share',paint);
  /* the scripted moment: once on first view, and on Play */
  let playing=false;
  async function play(){
    if(playing) return; playing=true; $('#c2-two-screens--play').disabled=true;
    if(S.share.grocery!=='edit'){ S.share.grocery='edit'; emit('share',{app:'grocery'}); await wait(500); }
    const eggs=S.grocery.find(x=>x.name==='Eggs'); if(eggs&&!eggs.done){ await wait(300); $(`.wr[data-id="${eggs.id}"] .chk`,a.root).click(); await wait(1500); }
    const lem='Ginger'; if(!S.grocery.some(x=>x.name===lem)){ for(const c of lem){ s.inp.value+=c; await wait(rm()?0:90);} await wait(250); s.f.requestSubmit(); await wait(1600); }
    const sp=S.grocery.find(x=>x.name==='Spinach'); if(sp&&!sp.done){ $(`.wr[data-id="${sp.id}"] .chk`,a.root).click(); }
    await wait(1200); playing=false; $('#c2-two-screens--play').disabled=false;
  }
  $('#c2-two-screens--play').addEventListener('click',play);
  if(!rm()){ const io=new IntersectionObserver((es)=>{ if(es.some(e=>e.isIntersecting)){ io.disconnect(); setTimeout(play,500); } },{threshold:.55}); io.observe(duoEl); }
  return {play};
}

export function mount(root){ const pair=duo(root); expose({pair}); return pair; }
