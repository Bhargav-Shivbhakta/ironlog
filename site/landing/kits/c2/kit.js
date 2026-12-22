// The c2 kit (from design/landing-c2.html): one sample household (the store every c2 section reads), springs, the mascot, and the widgets
// shared by the hero, the tiles and the two screens. A module: every c2 section on a page imports the same copy, so they share one household
// whichever of them are on the page, in any order. Scoped CSS: site/landing/kits/c2/kit.css.
document.documentElement.classList.add('js');
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const rm = () => RM.matches;
const $ = (s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const h = (html)=>{const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild;};
const ALIAS = {lock:'lock-c2', play:'play-c2'};   // the c2 drawings of these two (site/landing/sprite.svg)
const ic = (n)=>`<svg class="ic" aria-hidden="true"><use href="#i-${ALIAS[n]||n}"/></svg>`;
const esc = (s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt$ = (n)=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
const hhmm = (t)=>{const hh=Math.floor(t),mm=Math.round((t-hh)*60);return String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');};
let uid=0;

const APPS = {
  todo:['To-Do','circle-check-big','Plan'], schedule:['Schedule','calendar-clock','Plan'], calendar:['Calendar','calendar-days','Plan'], clock:['Clock','alarm-clock','Plan'], notes:['Notes','notebook-pen','Plan'],
  training:['Training','dumbbell','Health'], diet:['Diet','apple','Health'], water:['Water','droplet','Health'], skin:['Skin','sparkles','Health'], pledge:['Pledge','flag','Health'],
  grocery:['Grocery','shopping-basket','Home'], chores:['Chores','spray-can','Home'], budget:['Budget','wallet','Home']
};

/* ---------- one household: the store every view reads ---------- */
const S = {
  grocery:[{id:1,name:'Pasta',qty:'2 packs'},{id:2,name:'Spinach',qty:'1 bag'},{id:3,name:'Eggs',qty:'12'},{id:4,name:'Onions',qty:'2'},{id:5,name:'Lemons',qty:'4'}],
  chores:[{id:1,name:'Bins out',when:'Tonight',who:'sam'},{id:2,name:'Water the plants',when:'Today',who:'alex'},{id:3,name:'Vacuum the hall',when:'Thursday',who:'alex'}],
  todo:[{id:1,name:'Book dinner for Sam’s birthday',when:'Friday'},{id:2,name:'Renew car registration',when:'Tomorrow'},{id:3,name:'Call the plumber',when:'Today, Sam'}],
  schedule:[{id:2,name:'Deep work',start:9,dur:3},{id:3,name:'Lunch',start:12.5,dur:1},{id:4,name:'Gym',start:15,dur:1.5},{id:5,name:'Dinner',start:19.5,dur:1.25}],
  water:1250, waterGoal:2500, diet:{eaten:650,goal:2100,lunch:false}, budget:{spent:1029,cap:2000,last:{name:'Coffee',amt:4.5,when:'Eating out, today'}},
  training:0, pledge:{streak:11,today:false}, skin:[true,false,false], notesLocked:false, alarm:true, calDay:2, share:{grocery:'edit'}
};
const subs = {};
const on = (k,fn)=>{(subs[k]||(subs[k]=new Set())).add(fn);return()=>subs[k].delete(fn);};
const emit = (k,meta={})=>{(subs[k]||[]).forEach(fn=>fn(meta));};
let nextId = 100;
export const newId = ()=>nextId++;

/* ---------- springs (semi-implicit Euler on the rAF clock), transform only ---------- */
function spring({from,to,v=0,k=420,c=34,onUpdate,onDone}){
  if(rm()){onUpdate(to);onDone&&onDone();return ()=>{};}
  let x=from, vel=v, last=performance.now(), raf, dead=false;
  const step=(now)=>{ if(dead) return; let dt=Math.min(.064,(now-last)/1000); last=now;
    const n=Math.max(1,Math.ceil(dt/0.004)); const h=dt/n;
    for(let i=0;i<n;i++){ const a=-k*(x-to)-c*vel; vel+=a*h; x+=vel*h; }
    onUpdate(x);
    if(Math.abs(vel)<0.02 && Math.abs(x-to)<0.02){onUpdate(to);onDone&&onDone();return;}
    raf=requestAnimationFrame(step);};
  raf=requestAnimationFrame(step);
  return ()=>{dead=true;cancelAnimationFrame(raf);};
}

/* ---------- mascot (brand/wrenna/mascot, recoloured through tokens) ---------- */
const wren = (st='idle')=>`<svg class="mz st-${st}" viewBox="0 0 120 120" aria-hidden="true"><ellipse class="m-sh" cx="58" cy="110" rx="30" ry="4.5"/><g class="all"><path class="tail m-tail" d="M78 56 C80 40 88 28 102 22 C106 36 100 52 86 62 Z"/><circle class="m-body" cx="58" cy="70" r="32"/><ellipse class="m-belly" cx="57" cy="84" rx="19" ry="14"/><path class="m-wing" d="M84 70 C90 76 90 86 84 93"/><path class="m-feet" d="M50 100 V108 M66 100 V108"/><ellipse class="m-cheek" cx="38" cy="74" rx="4.5" ry="3"/><ellipse class="m-cheek" cx="78" cy="74" rx="4.5" ry="3"/><g class="eo"><ellipse cx="47" cy="64" rx="4.6" ry="5.3"/><ellipse cx="69" cy="64" rx="4.6" ry="5.3"/></g><g class="eh"><path d="M42 66 q5 -6 10 0"/><path d="M64 66 q5 -6 10 0"/></g><path class="m-beak" d="M53 70 L58 77 L63 70 Z"/></g><g class="wv"><path class="w w1" d="M104 60 q6 8 0 16"/><path class="w w2" d="M112 54 q10 14 0 28"/></g><g class="dts"><circle class="dt d1" cx="44" cy="22" r="4.2"/><circle class="dt d2" cx="58" cy="18" r="4.2"/><circle class="dt d3" cx="72" cy="22" r="4.2"/></g><g class="sps"><path class="sp" d="M20 30 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/></g></svg>`;
const setWren = (el,st)=>{ el.classList.remove('st-idle','st-listen','st-think','st-done'); void el.getBoundingClientRect(); el.classList.add('st-'+st); };

/* ---------- shared controls ---------- */
function ring(p){ const id='c2rc'+(++uid);
  return `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}r"><rect x="50" y="0" width="50" height="100"/></clipPath><clipPath id="${id}l"><rect x="0" y="0" width="50" height="100"/></clipPath></defs><circle class="trk" cx="50" cy="50" r="40"/><g clip-path="url(#${id}r)"><g class="h h1"><path class="arc" d="M50 10 A40 40 0 0 0 50 90"/></g></g><g clip-path="url(#${id}l)"><g class="h h2"><path class="arc" d="M50 90 A40 40 0 0 0 50 10"/></g></g></svg>`; }
function setRing(svg,p){ p=Math.max(0,Math.min(1,p)); const a=Math.min(p,.5)*360, b=Math.max(p-.5,0)*360;
  const h1=$('.h1',svg),h2=$('.h2',svg);
  // the second half waits for the first, so the arc reads as one stroke
  h1.style.transitionDelay = (p<.5 && parseFloat(h2.dataset.v||0)>0)?'300ms':'0ms';
  h2.style.transitionDelay = (p>.5 && parseFloat(h1.dataset.v||0)<180)?'300ms':'0ms';
  h1.style.transform=`rotate(${a}deg)`; h2.style.transform=`rotate(${b}deg)`; h1.dataset.v=a; h2.dataset.v=b; }
function seg(host,labels,get,set){
  host.innerHTML = labels.map((l,i)=>`<button type="button" aria-pressed="false">${l}</button>`).join('')+'<i aria-hidden="true"></i>';
  const bs=$$('button',host);
  const paint=()=>{const v=get(); host.dataset.v=v; bs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===v)));};
  bs.forEach((b,i)=>b.addEventListener('click',()=>{set(i);}));
  paint(); return paint;
}

/* ---------- widgets: W[app](host, opts) -> dispose ---------- */
const W = {};
function listRows(host, items, opts, rowHtml, onTick){
  const ul=h('<ul class="wl"></ul>'); host.append(ul);
  const draw=(meta={})=>{
    const want=items().slice(0,opts.max||99);
    const have=new Map($$('.wr',ul).map(li=>[+li.dataset.id,li]));
    want.forEach((it,i)=>{ let li=have.get(it.id);
      if(!li){ li=h(rowHtml(it)); li.dataset.id=it.id; if(meta.added===it.id){ li.classList.add('enter'); if(meta.hideFor===opts.who) { li.style.opacity='0'; } }
        const b=$('.chk',li); b&&b.addEventListener('click',()=>onTick(it.id));
      } else { have.delete(it.id); const fresh=h(rowHtml(it)); $('.mt',li)&&$('.mt',fresh)&&($('.mt',li).innerHTML=$('.mt',fresh).innerHTML); const bd=$('.badge',fresh),ob=$('.badge',li); if(bd&&!ob) $('.tx',li).after(bd); }
      li.classList.toggle('done',!!it.done); const b=$('.chk',li); if(b){ b.setAttribute('aria-pressed',String(!!it.done)); b.disabled = !!opts.readonly; }
      if(meta.ping===it.id && meta.by && meta.by!==opts.who){ li.classList.remove('ping'); void li.offsetWidth; li.classList.add('ping'); }
      const at=ul.children[i]; if(at!==li) ul.insertBefore(li,at||null);
    });
    have.forEach(li=>li.remove());
  };
  return draw;
}
const chkBtn = (label)=>`<button class="chk" type="button" aria-label="${esc(label)}">${ic('check')}</button>`;

W.grocery=(host,o={})=>{
  const box=h('<div class="wv-stack"></div>'); host.append(box);
  const draw=listRows(box,()=>S.grocery,o,(it)=>`<li class="wr">${chkBtn('Tick '+it.name)}<span class="tx">${esc(it.name)}</span>${it.merged?'<span class="badge">merged</span>':''}<span class="mt">${esc(it.qty||'')}</span></li>`,(id)=>{ if(o.readonly) return; const it=S.grocery.find(x=>x.id===id); it.done=!it.done; emit('grocery',{ping:id,by:o.who||'alex',verb:it.done?'ticked':'unticked',name:it.name}); });
  let row; if(o.cook!==false){ row=h(`<div class="wrow"><span class="sub num"></span><button class="wbtn" type="button">${ic('utensils')}Cook tacos</button></div>`); box.append(row);
    $('button',row).addEventListener('click',()=>cookTacos(o.who||'alex')); }
  const paint=(m)=>{draw(m); if(row){ $('.sub',row).textContent=`${S.grocery.filter(x=>!x.done).length} on the list`; $('button',row).disabled=S.grocery.some(x=>x.name==='Tortillas'); }};
  paint(); return on('grocery',paint);
};
function cookTacos(by){
  const add=[['Tortillas','1 pack'],['Chicken thighs','500 g'],['Limes','3']]; let first;
  add.forEach(([n,q])=>{ if(!S.grocery.some(x=>x.name===n)){ const id=newId(); first=first||id; S.grocery.push({id,name:n,qty:q}); emit('grocery',{added:id,by,name:n,verb:'added'}); }});
  const on_=S.grocery.find(x=>x.name==='Onions'); if(on_&&!on_.merged){ on_.qty='3'; on_.merged=true; emit('grocery',{ping:on_.id,by}); }
}
W.chores=(host,o={})=>{
  const draw=listRows(host,()=>S.chores,o,(it)=>`<li class="wr">${chkBtn('Done: '+it.name)}<span class="tx2"><span class="tx">${esc(it.name)}</span><span class="mt">${esc(it.when)}</span></span><button class="who" type="button" aria-label="${esc(it.name)}: ${it.who==='sam'?'Sam':'Alex'}'s turn. Swap"><span class="av ${it.who}">${it.who==='sam'?'S':'A'}</span></button></li>`,
    (id)=>{const it=S.chores.find(x=>x.id===id); it.done=!it.done; emit('chores',{ping:id,by:o.who||'alex'});});
  const wire=()=>$$('.who',host).forEach(b=>{ if(b.dataset.w) return; b.dataset.w=1; b.addEventListener('click',()=>{
      const id=+b.closest('.wr').dataset.id, it=S.chores.find(x=>x.id===id);
      if(rm()){ it.who=it.who==='sam'?'alex':'sam'; emit('chores',{}); return; }
      b.classList.add('flip'); setTimeout(()=>{ it.who=it.who==='sam'?'alex':'sam'; emit('chores',{swap:id}); },180); }); });
  const paint=(m={})=>{ draw(m); $$('.wr',host).forEach(li=>{ const it=S.chores.find(x=>x.id===+li.dataset.id); const b=$('.who',li), av=$('.av',b);
      av.className='av '+it.who; av.textContent=it.who==='sam'?'S':'A'; b.setAttribute('aria-label',`${it.name}: ${it.who==='sam'?'Sam':'Alex'}'s turn. Swap`);
      if(b.classList.contains('flip')) requestAnimationFrame(()=>b.classList.remove('flip')); }); wire(); };
  paint(); return on('chores',paint);
};
W.todo=(host,o={})=>{
  const draw=listRows(host,()=>S.todo,o,(it)=>`<li class="wr">${chkBtn('Done: '+it.name)}<span class="tx2"><span class="tx">${esc(it.name)}</span><span class="mt">${esc(it.when)}</span></span></li>`,(id)=>{const it=S.todo.find(x=>x.id===id); it.done=!it.done; emit('todo',{ping:id});});
  draw(); return on('todo',draw);
};
W.schedule=(host,o={})=>{
  const T0=8,T1=21,span=T1-T0; const el=h(`<div class="sch" role="group" aria-label="Today, 08:00 to 21:00. Drag a block or use the arrow keys to move it."><div class="tr"></div></div>`); host.append(el);
  for(let t=9;t<=18;t+=3){ el.append(h(`<span class="hr" style="left:${(t-T0)/span*100}%">${hhmm(t)}</span>`)); el.append(h(`<span class="tk" style="left:${(t-T0)/span*100}%"></span>`)); }
  el.append(h(`<span class="now" style="left:${(14.2-T0)/span*100}%" aria-hidden="true"></span>`)); const tip=h('<span class="tip num" aria-hidden="true"></span>'); el.append(tip);
  const blocks=new Map();
  const place=(b,it)=>{ b.classList.toggle('wide',it.dur>=1.5); b.style.left=((it.start-T0)/span*100)+'%'; b.style.width=`calc(${it.dur/span*100}% - 2px)`; $('small',b).textContent=hhmm(it.start); b.setAttribute('aria-label',`${it.name} at ${hhmm(it.start)}`); };
  const build=()=>{ S.schedule.forEach(it=>{ let b=blocks.get(it.id); if(!b){ b=h(`<button class="blk" type="button"><span>${esc(it.name)}</span><small></small></button>`); blocks.set(it.id,b); el.append(b); bind(b,it); if(o.added===it.id) b.classList.add('wr','enter'); }
      if(!b.classList.contains('drag')) place(b,it); }); };
  function bind(b,it){
    let sx=0,dx=0,w=0,lastX=0,lastT=0,vx=0,stop=null,moved=false;
    b.addEventListener('pointerdown',(e)=>{ if(e.button) return; stop&&stop(); w=el.clientWidth; sx=e.clientX; dx=0; moved=false; lastX=e.clientX; lastT=performance.now(); b.setPointerCapture(e.pointerId); b.classList.add('drag'); });
    b.addEventListener('pointermove',(e)=>{ if(!b.hasPointerCapture(e.pointerId)) return; dx=e.clientX-sx; if(Math.abs(dx)>3) moved=true;
      const now=performance.now(); vx=(e.clientX-lastX)/Math.max(1,now-lastT)*1000; lastX=e.clientX; lastT=now;
      const min=(T0-it.start)/span*w, max=(T1-it.dur-it.start)/span*w; dx=Math.max(min,Math.min(max,dx));
      b.style.transform=`translateX(${dx}px)`; const ts=snap(it.start+dx/w*span); $('small',b).textContent=hhmm(ts); tip.textContent=hhmm(ts); tip.style.left=b.style.left; tip.style.transform=`translateX(${dx}px)`; tip.classList.add('on'); });
    const end=(e)=>{ if(!b.classList.contains('drag')) return; b.classList.remove('drag'); tip.classList.remove('on'); if(!moved){ b.style.transform=''; return; }
      const ns=snap(it.start+dx/w*span), target=(ns-it.start)/span*w;
      stop=spring({from:dx,to:target,v:vx,k:520,c:38,onUpdate:x=>b.style.transform=`translateX(${x}px)`,onDone:()=>{ it.start=ns; b.style.transform=''; emit('schedule',{moved:it.id}); }}); };
    b.addEventListener('pointerup',end); b.addEventListener('pointercancel',end);
    b.addEventListener('keydown',(e)=>{ if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return; e.preventDefault(); const d=e.key==='ArrowLeft'?-.25:.25; const ns=Math.max(T0,Math.min(T1-it.dur,it.start+d)); if(ns===it.start) return;
      const w2=el.clientWidth; it.start=ns; place(b,it); b.style.transform=`translateX(${-d/span*w2}px)`; spring({from:-d/span*w2,to:0,k:600,c:40,onUpdate:x=>b.style.transform=`translateX(${x}px)`}); emit('schedule',{moved:it.id,from:b}); });
  }
  const snap=(t)=>Math.round(t*4)/4;
  let ag=null; if(o.agenda!==false && !o.max){ ag=h('<ul class="wl ag"></ul>'); host.append(ag); }
  const list=()=>{ if(!ag) return; ag.innerHTML=[...S.schedule].sort((x,y)=>x.start-y.start).map(it=>`<li class="wr"><span class="sw-dot" aria-hidden="true"></span><span class="tx">${esc(it.name)}</span><span class="mt">${hhmm(it.start)} to ${hhmm(it.start+it.dur)}</span></li>`).join(''); };
  build(); list(); return on('schedule',(m)=>{ o.added=m.added; build(); list(); });
};
W.water=(host,o={})=>{
  const el=h(`<div class="ringbox"><div class="glass" aria-hidden="true"><div class="fill"><svg viewBox="0 0 200 12" preserveAspectRatio="none"><path d="M0 6 Q25 0 50 6 T100 6 T150 6 T200 6 V12 H0Z"/></svg></div></div><div class="wv-stack"><div><div class="big num" data-v></div><div class="sub">of 2.5 L today</div></div><button class="wbtn" type="button">${ic('plus')}250 ml</button></div></div>`); host.append(el);
  const g=$('.glass',el);
  $('button',el).addEventListener('click',()=>{ S.water=S.water>=S.waterGoal?0:S.water+250; emit('water'); });
  const paint=()=>{ $('[data-v]',el).textContent=(S.water/1000).toFixed(2).replace(/0$/,'')+' L'; $('.fill',el).style.transform=`translateY(${(1-S.water/S.waterGoal)*100}%)`;
    $('button',el).innerHTML = S.water>=S.waterGoal? ic('check')+'Goal met, reset' : ic('plus')+'250 ml';
    if(!rm()){ g.classList.add('slosh'); clearTimeout(g._t); g._t=setTimeout(()=>g.classList.remove('slosh'),1600); } };
  paint(); g.classList.remove('slosh'); return on('water',paint);
};
W.diet=(host,o={})=>{
  const el=h(`<div class="ringbox">${ring()}<div class="wv-stack"><div><div class="big num" data-v></div><div class="sub">kcal left of 2,100</div></div><button class="wbtn" type="button"></button></div></div>`); host.append(el);
  $('button',el).addEventListener('click',()=>{ S.diet.lunch=!S.diet.lunch; S.diet.eaten+=S.diet.lunch?640:-640; emit('diet'); });
  const paint=()=>{ $('[data-v]',el).textContent=(S.diet.goal-S.diet.eaten).toLocaleString('en-US'); setRing($('.ring',el),S.diet.eaten/S.diet.goal);
    $('button',el).innerHTML=S.diet.lunch? ic('check')+'Lunch logged' : ic('plus')+'Salmon bowl, 640'; $('button',el).setAttribute('aria-pressed',String(S.diet.lunch)); };
  paint(); return on('diet',paint);
};
W.training=(host,o={})=>{
  const el=h(`<div class="wv-stack"><div class="ringbox">${ring()}<div><div class="big num" data-v></div><div class="sub">Squat, 3 sets of 5 at 60 kg</div></div></div><div class="sets"><button class="set" type="button"><span>Set 1</span></button><button class="set" type="button"><span>Set 2</span></button><button class="set" type="button"><span>Set 3</span></button></div></div>`); host.append(el);  // privacy-ok: made-up numbers in a product picture
  $$('.set',el).forEach((b,i)=>b.addEventListener('click',()=>{ S.training = S.training===i+1 ? i : i+1; emit('training'); }));
  const paint=()=>{ $('[data-v]',el).textContent=`${S.training} of 3`; setRing($('.ring',el),S.training/3); $$('.set',el).forEach((b,i)=>{ b.classList.toggle('on',i<S.training); b.setAttribute('aria-pressed',String(i<S.training)); }); };
  paint(); return on('training',paint);
};
W.budget=(host,o={})=>{
  const el=h(`<div class="wv-stack"><div class="wrow"><div><div class="big num" data-v></div><div class="sub num" data-c>of $2,000 spent</div></div><button class="wbtn" type="button"></button></div><div class="bar" aria-hidden="true"><i></i></div><div class="sub num" data-l></div></div>`); host.append(el);
  let added=false;
  $('button',el).addEventListener('click',()=>{ added=!added; spend(added?4.5:-4.5, 'Coffee', !added); });
  const paint=()=>{ const b=S.budget; $('[data-v]',el).textContent=fmt$(Math.round(b.spent*100)/100); $('.bar i',el).style.transform=`scaleX(${b.spent/b.cap})`;
    $('[data-l]',el).textContent=`${fmt$(Math.round((b.cap-b.spent)*100)/100)} left for 9 days. Last: ${b.last.name}, ${fmt$(b.last.amt)}`;
    $('button',el).innerHTML=added? ic('check')+'Coffee added' : ic('plus')+'Coffee, $4.50'; $('button',el).setAttribute('aria-pressed',String(added)); };
  paint(); return on('budget',paint);
};
function spend(amt,name,undo){ S.budget.spent=Math.round((S.budget.spent+amt)*100)/100; if(!undo) S.budget.last={name,amt:Math.abs(amt)}; emit('budget'); }
W.calendar=(host,o={})=>{
  const days=[['Mon',21],['Tue',22,'today'],['Wed',23,'Dentist','10:00'],['Thu',24,'Dinner with Jordan and Priya','19:00'],['Fri',25,'Christmas Day, at Mum’s','12:00'],['Sat',26,'Farmers market','09:00'],['Sun',27]];
  const el=h(`<div><div class="wk"><span class="sel" aria-hidden="true"></span>${days.map(([d,n,e])=>`<button type="button" aria-pressed="false">${d}<b>${n}</b>${e&&e!=='today'?'<span class="ev"></span>':''}</button>`).join('')}</div><div class="evl" aria-live="polite"></div></div>`); host.append(el);
  $$('.wk button',el).forEach((b,i)=>b.addEventListener('click',()=>{ S.calDay=i; emit('calendar'); }));
  const paint=()=>{ const i=S.calDay; $$('.wk button',el).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    $('.sel',el).style.transform=`translateX(calc(${i} * (100% + var(--space-3xs))))`;
    const d=days[i]; $('.evl',el).innerHTML = d[2]&&d[2]!=='today' ? `<p><b>${esc(d[2])}</b><span class="sub">${d[0]} ${d[1]} Dec, ${d[3]}</span></p>` : `<p><b>${i===1?'Nothing booked tonight':'A free day'}</b><span class="sub">${d[0]} ${d[1]} Dec</span></p>`; };
  paint(); return on('calendar',paint);
};
W.clock=(host,o={})=>{
  const el=h(`<div class="wv-stack"><div class="wrow"><div><div class="big num">06:45</div><div class="sub">Weekdays</div></div><button class="sw" type="button" role="switch" aria-label="Alarm at 06:45"></button></div><button class="wbtn" type="button" data-t>${ic('alarm-clock')}Pasta, 9 min</button></div>`); host.append(el);
  const sw=$('.sw',el); sw.addEventListener('click',()=>{ S.alarm=!S.alarm; emit('clock'); });
  const tb=$('[data-t]',el); let end=0,iv=0;
  tb.addEventListener('click',()=>{ if(end){ end=0; clearInterval(iv); tb.innerHTML=ic('alarm-clock')+'Pasta, 9 min'; return; }
    end=performance.now()+540000; const tick=()=>{ const s=Math.max(0,Math.round((end-performance.now())/1000)); tb.innerHTML=ic('x')+`<span class="countdown">${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}</span> left, stop`; if(!s){clearInterval(iv);end=0;} }; tick(); iv=setInterval(tick,1000); });
  const paint=()=>sw.setAttribute('aria-checked',String(S.alarm)); paint(); return on('clock',paint);
};
W.notes=(host,o={})=>{
  const el=h(`<div class="wv-stack"><div class="note"><div class="lines"><p>Hall paint: Sage 04, 2 tins</p><p>Spare key is with Priya</p><p>Boiler service due March</p></div><div class="locked">${ic('lock')}<div><b>Locked</b><div class="sub">Only Alex and Sam can open it.</div></div></div></div><button class="wbtn" type="button"></button></div>`); host.append(el);
  $('button',el).addEventListener('click',()=>{ S.notesLocked=!S.notesLocked; emit('notes'); });
  const paint=()=>{ $('.note',el).classList.toggle('lk',S.notesLocked); $('button',el).innerHTML=S.notesLocked? ic('unlock')+'Unlock' : ic('lock')+'Lock note'; $('.lines',el).setAttribute('aria-hidden',String(S.notesLocked)); };
  paint(); return on('notes',paint);
};
W.skin=(host,o={})=>{
  const steps=['Cleanser','Vitamin C serum','SPF 50'];
  const el=h(`<div class="wv-stack"><ul class="wl">${steps.map((s,i)=>`<li class="wr" data-i="${i}">${chkBtn('Done: '+s)}<span class="tx">${s}</span><span class="mt">${i===2?'Step 3':''}</span></li>`).join('')}</ul><div class="sub" style="display:flex;gap:var(--space-xs);align-items:center">${ic('lock')}Progress photos are encrypted on this device.</div></div>`); host.append(el);
  $$('.chk',el).forEach((b,i)=>b.addEventListener('click',()=>{ S.skin[i]=!S.skin[i]; emit('skin'); }));
  const paint=()=>$$('.wr',el).forEach((li,i)=>{ li.classList.toggle('done',S.skin[i]); $('.chk',li).setAttribute('aria-pressed',String(S.skin[i])); });
  paint(); return on('skin',paint);
};
W.pledge=(host,o={})=>{
  const d=['M','T','W','T','F','S','S'];
  const el=h(`<div class="wv-stack"><div class="wrow"><div><div class="big num" data-v></div><div class="sub">No phone after 22:00</div></div><button class="wbtn" type="button"></button></div><div class="pw" aria-hidden="true">${d.map((x,i)=>`<span class="${i===0?'k':''} ${i===1?'tdy':''}"><em>${x}</em></span>`).join('')}</div></div>`); host.append(el);
  $('button',el).addEventListener('click',()=>{ S.pledge.today=!S.pledge.today; S.pledge.streak+=S.pledge.today?1:-1; emit('pledge'); });
  const paint=()=>{ $('[data-v]',el).textContent=`${S.pledge.streak} days`; $$('.pw span',el)[1].classList.toggle('k',S.pledge.today);
    $('button',el).innerHTML=S.pledge.today? ic('check')+'Kept today' : ic('flag')+'Mark today kept'; $('button',el).setAttribute('aria-pressed',String(S.pledge.today)); };
  paint(); return on('pledge',paint);
};

/* ---------- Wren: what a sentence turns into ---------- */
const cap=(s)=>s.charAt(0).toUpperCase()+s.slice(1);
const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
function parse(raw){
  const t=raw.trim().toLowerCase().replace(/[.!?]+$/,''); if(!t) return null;
  let m;
  if(/\b(water|glass|drink)\b/.test(t)) return {app:'water',text:['Log ',['250 ml'],' in Water'],run:()=>{ S.water=Math.min(S.waterGoal,S.water+250); emit('water'); }};
  if((m=t.match(/\$\s?(\d+(?:\.\d{1,2})?)/))||(m=t.match(/(\d+(?:\.\d{1,2})?)\s?(?:dollars|usd)\b/))){ const amt=parseFloat(m[1]); let what=t.replace(m[0],'').replace(/\b(spent|paid|on|for|add|to budget|budget)\b/g,'').replace(/\s+/g,' ').trim()||'Spending';
    what=cap(what); return {app:'budget',text:['Add ',[`${what}, ${fmt$(amt)}`],' to Budget'],run:()=>spend(amt,what)}; }
  if((m=t.match(/^(.*?)\s*\bat\s+(\d{1,2}|\w+)(?::(\d\d))?\s*(am|pm)?$/))&&m[1]){ let hr=+m[2]||words[m[2]]; if(hr){ const pm=m[4]==='pm'||(!m[4]&&hr<7); if(pm&&hr<12) hr+=12; const st=hr+(m[3]?(+m[3])/60:0);
      if(st>=7&&st<=21){ const name=cap(m[1].replace(/^(add|put|book|schedule)\s+/,'').trim()); return {app:'schedule',text:['Move or add ',[`${name} at ${hhmm(st)}`],' in Schedule'],run:()=>{ const ex=S.schedule.find(x=>x.name.toLowerCase()===name.toLowerCase()); if(ex){ ex.start=Math.min(st,22-ex.dur); emit('schedule',{moved:ex.id}); } else { const id=newId(); S.schedule.push({id,name,start:st,dur:1}); emit('schedule',{added:id}); } }}; } } }
  if(/\b(bins?|vacuum|hoover|laundry|dishes|mop|clean|tidy|iron)\b/.test(t)){ const who=/\bsam\b/.test(t)?'sam':'alex'; const name=cap(t.replace(/\b(for|sam|alex|tonight|today|add|to chores|chores)\b/g,'').replace(/\s+/g,' ').trim()||'Chore');
    return {app:'chores',text:['Add ',[name],` to Chores, for ${who==='sam'?'Sam':'Alex'}`],run:()=>{ const id=newId(); S.chores.unshift({id,name,when:'Tonight',who}); emit('chores',{added:id}); }}; }
  if(/^(remind|call|book|renew|pay|email|text|buy a gift|todo|to-do)\b/.test(t)){ const name=cap(t.replace(/^remind me to\s+|^remind me\s+|^(todo|to-do)\s*/,''));
    return {app:'todo',text:['Add ',[name],' to To-Do'],run:()=>{ const id=newId(); S.todo.unshift({id,name,when:'Today'}); emit('todo',{added:id}); }}; }
  if(/\b(tacos?|cook)\b/.test(t)) return {app:'grocery',text:['Cook ',['tacos'],': add what is missing'],run:()=>cookTacos('alex')};
  const name=cap(t.replace(/^(please\s+)?(add|buy|get|we need|need)\s+(some\s+)?/,'').replace(/\s+(to|on)\s+(the\s+)?(grocery|groceries|list|shopping( list)?)$/,'').trim());
  if(!name) return null;
  return {app:'grocery',text:['Add ',[name],' to Grocery'],run:(by='alex')=>{ const ex=S.grocery.find(x=>x.name.toLowerCase()===name.toLowerCase()); if(ex){ ex.done=false; emit('grocery',{ping:ex.id,by}); return ex.id; } const id=newId(); S.grocery.unshift({id,name,qty:''}); emit('grocery',{added:id,by,name,verb:'added'}); return id; }};
}

const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const raf2=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
export { RM, rm, $, $$, h, ic, esc, fmt$, hhmm, APPS, S, on, emit, spring, wren, setWren, ring, setRing, seg, W, listRows, chkBtn, cookTacos, spend, cap, parse, wait, raf2 };
export const expose = (o)=>{ window.__wrenna = Object.assign(window.__wrenna || {}, o, { S }); };
