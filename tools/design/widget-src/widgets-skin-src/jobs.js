// real pointer clicks for every core job, from a fresh Today, counting taps. node jobs.js skin|pledge [look] [dev]
const L=require('./lib.js');const app=process.argv[2],look=process.argv[3]||'precision',dev=process.argv[4]||'phone';
(async()=>{const res=[];let fails=0;
 async function job(name,fn){const {b,p,errs}=await L('design/widgets/'+app+'.html',{look,dev,w:dev==='phone'?390:1440,dpr:1});let taps=0;
  const tap=async sel=>{const l=p.locator('#f '+sel).first();await l.scrollIntoViewIfNeeded();await l.click();taps++;await p.waitForTimeout(450)};
  const has=async (sel,txt)=>{const t=await p.locator('#f '+sel).first().textContent().catch(()=>'' );if(txt&&!(t||'').includes(txt))throw new Error('expected "'+txt+'" in '+sel+', got "'+(t||'').slice(0,80)+'"');return t};
  const attr=async (sel,a,v)=>{const x=await p.locator('#f '+sel).first().getAttribute(a);if(x!==v)throw new Error(sel+' '+a+'='+x+' expected '+v)};
  const toast=async txt=>{const t=await p.locator('#toasts').textContent();if(!t.includes(txt))throw new Error('toast "'+t+'" lacks "'+txt+'"')};
  let ok=true,msg='';try{await fn({p,tap,has,attr,toast,taps:()=>taps})}catch(e){ok=false;msg=e.message.split('\n')[0];fails++}
  if(errs.length){ok=false;msg+=' JS: '+errs.join(';');fails++}
  res.push((ok?'PASS':'FAIL')+'  '+taps+' tap'+(taps===1?'':'s')+'  '+name+(msg?'  -- '+msg:''));await b.close()}
 const W=s=>'.widget--'+s+' ';
 if(app==='skin'){const Lw=dev==='phone'?W('L'):W('W');
  await job('1 tick a step (L)',async({tap,attr})=>{await tap(Lw+'[data-act="sk.tick|n3~0"]');await attr(Lw+'[data-act="sk.tick|n3~0"]','aria-pressed','true')});
  await job('1 switch section and tick',async({tap,attr})=>{await tap(Lw+'[data-act="sk.sec|Morning"]');await tap(Lw+'[data-act="sk.tick|m1~0"]');await attr(Lw+'[data-act="sk.tick|m1~0"]','aria-pressed','false')});
  await job('1 S ticks the next step',async({tap,toast})=>{await tap(W('S')+'[data-act="sk.tick|n2~0"]');await toast('Retinol serum done')});
  await job('2 product and amount shown',async({has})=>{await has(Lw+'[data-act="sheet|step~n2"]','3 drops · 12 % left')});
  await job('3 read instructions',async({tap,has})=>{await tap(Lw+'[data-act="sheet|step~n2"]');await has('.wsheet','On fully dry skin')});
  await job('4 due note (Shower)',async({tap,has})=>{await tap(Lw+'[data-act="sk.sec|Shower"]');await has(Lw+'[data-act="sheet|step~s2"]','next Wednesday')});
  await job('5 tick all (menu)',async({tap,attr})=>{await tap(Lw+'[data-act="pop|skin"]');await tap('.wpop [data-act="sk.all|Night~0"]');await attr(Lw+'[data-act="sk.tick|n3~0"]','aria-pressed','true')});
  await job('6 wait timer starts on tick, pause',async({tap,toast,p})=>{await tap(Lw+'[data-act="sk.tick|n2~0"]');await toast('wait 2 min');await tap(Lw+'[data-act="sk.timer|n3"]');await toast('Wait paused')});
  await job('7 how it feels (one tap)',async({tap,attr,toast})=>{await tap(Lw+'[data-act="sk.feel|Better"]');await attr(Lw+'[data-act="sk.feel|Better"]','aria-checked','true');await toast('saved')});
  await job('7 spots count',async({tap,has})=>{if(dev==='phone')await tap(Lw+'[data-act="sheet|tonight"]');await tap((dev==='phone'?'.wsheet ':Lw)+'[data-act="sk.pim|1"]');await has((dev==='phone'?'.wsheet ':Lw)+'.stepper output','3')});
  await job('8 reaction',async({tap,attr})=>{if(dev==='phone')await tap(Lw+'[data-act="sheet|tonight"]');const s=(dev==='phone'?'.wsheet ':Lw)+'[data-act="sk.react|Redness"]';await tap(s);await attr(s,'aria-pressed','true')});
  await job('8 one observation',async({tap,p,toast})=>{await tap(Lw+'[data-act="sheet|tonight"]');await p.locator('#sk-note').fill('Less tight today');await p.locator('#f .sh-t').click();await p.waitForTimeout(300);await toast('Observation saved')});
  await job('9 another day',async({tap,has})=>{await tap(Lw+'[data-act="pop|skin"]');await tap('.wpop [data-act="sheet|routine"]');await tap('.wsheet [data-act="sk.day|-1"]');await has('.wsheet .sh-t','Saturday')});
  await job('10+11 weekly check-in and notes',async({tap,p,toast})=>{await tap(Lw+'[data-act="sheet|weekly"]');await p.locator('#sk-imp').fill('Smoother');await tap('.wsheet [data-act="sk.wpim|-1"]');await tap('.wsheet [data-act="sk.wsave"]');await toast('Weekly check-in saved')});
  await job('12 face photos',async({tap,p})=>{await tap(Lw+'[data-act="sheet|tonight"]');await tap('.wsheet .toggle');if(!await p.locator('#f .wsheet .toggle').isChecked())throw new Error('not checked')});
  await job('13 product stock',async({tap,has})=>{await tap(Lw+'[data-act="pop|skin"]');await tap('.wpop [data-act="sheet|products"]');await has('.wsheet .sh-t','2 running low')});
  await job('14 refilled',async({tap,toast})=>{await tap(Lw+'[data-act="sheet|step~n2"]');await tap('.wsheet [data-act="sk.refill|retinol"]');await toast('marked refilled')});
  await job('15 send to Grocery',async({tap,attr,toast})=>{await tap(Lw+'[data-act="sk.send|retinol"]');await toast('added to Grocery');await attr(Lw+'[data-act="sk.send|retinol"]','aria-pressed','true')});
  await job('16 streak and days complete',async({has})=>{await has(Lw+'.widget-head .pill','10')});
  await job('undo from the toast',async({tap,attr,p})=>{await tap(Lw+'[data-act="sk.tick|n3~0"]');await p.locator('#toasts [data-act="undo"]').click();await p.waitForTimeout(400);await attr(Lw+'[data-act="sk.tick|n3~0"]','aria-pressed','false')})}
 if(app==='pledge'){const Lw=dev==='phone'?W('L'):W('W');
  await job('1 every active pledge, kept today',async({has})=>{await has(Lw+'.sumbtn','1 of 3')});
  await job('2 check in (S) and undo',async({tap,p,has})=>{await tap(W('S')+'[data-act="pl.check|p1"]');await has(W('S')+'[data-act="pl.check|p1"]','Checked in');await p.locator('#toasts [data-act="undo"]').click();await p.waitForTimeout(400);await has(W('S')+'[data-act="pl.check|p1"]','Check in')});
  await job('2 check in from the list (tick)',async({tap,attr})=>{await tap(Lw+'.tick[data-act="pl.check|p2"]');await attr(Lw+'.tick[data-act="pl.check|p2"]','aria-pressed','true')});
  await job('3 untick a past day',async({tap,p})=>{if(dev==='phone'){await tap(Lw+'[data-act="sheet|ticket~p1"]');await tap('.wsheet [data-act="pl.day|p1~11"]');if(!(await p.locator('#f .wsheet [data-act="pl.day|p1~11"]').getAttribute('class')).includes('miss'))throw new Error('not missed')}else{await tap(Lw+'[data-act="pl.day|p1~11"]');if(!(await p.locator('#f '+Lw+'[data-act="pl.day|p1~11"]').getAttribute('class')).includes('miss'))throw new Error('not missed')}});
  await job('4 progress',async({tap,has})=>{await has(Lw+'[data-act$="p1"].tn','11-day streak');await tap(Lw+'.tn[data-act$="p1"]');await has(dev==='phone'?'.wsheet .kv':Lw+'.kv','Missed')});
  await job('5 linked pledge ticks itself',async({p})=>{const n=await p.locator('#f '+Lw+'[data-act="pl.check|p3"]').count();if(n)throw new Error('linked pledge has a check-in');const t=await p.locator('#f '+Lw).textContent();if(!t.includes('Ticked itself from Skin'))throw new Error('no linked text')});
  await job('6 see the prize',async({tap,has})=>{if(dev==='phone')await tap(Lw+'[data-act="sheet|ticket~p1"]');await has(dev==='phone'?'.wsheet .prize':Lw+'.prize','Movie night')});
  await job('7 claim the prize',async({tap,toast})=>{await tap(Lw+'[data-act="pl.claim|p5"]');await toast('Claimed. You earned it')});
  await job('8 start over',async({tap,toast})=>{await tap(Lw+'.sumbtn');await tap('.wsheet [data-act="pl.restart|p6"]');await toast('Started again today')})}
 // sheets close: drag down, tap outside, Escape
 await job('sheet closes by dragging the grabber down',async({p,tap})=>{const sel=app==='skin'?'.widget--'+(dev==='phone'?'L':'W')+' [data-act="sheet|tonight"]':'.widget--'+(dev==='phone'?'L':'W')+' .sumbtn';await tap(sel);await p.waitForTimeout(500);await p.evaluate(()=>{document.querySelector('#f').scrollIntoView({block:'start'});scrollBy(0,-90)});await p.waitForTimeout(200);const h=await p.locator('#f .wsheet .sheet-head').boundingBox();if(dev==='phone'){await p.mouse.move(h.x+h.width/2,h.y+10);await p.mouse.down();await p.mouse.move(h.x+h.width/2,h.y+200,{steps:8});await p.mouse.up()}else{await p.mouse.move(h.x+h.width/2,h.y+10);await p.mouse.down();await p.mouse.move(h.x+h.width/2+220,h.y+10,{steps:8});await p.mouse.up()}await p.waitForTimeout(600);if(await p.locator('#f .wsheet').count())throw new Error('sheet still open')});
 await job('sheet closes by tapping outside',async({p,tap})=>{const sel=app==='skin'?'.widget--'+(dev==='phone'?'L':'W')+' [data-act="sheet|tonight"]':'.widget--'+(dev==='phone'?'L':'W')+' .sumbtn';await tap(sel);await p.waitForTimeout(500);await p.evaluate(()=>{document.querySelector('#f').scrollIntoView({block:'start'});scrollBy(0,-90)});await p.waitForTimeout(200);const f=await p.locator('#f .wsheet').boundingBox();await p.mouse.click(dev==='phone'?f.x+40:f.x-60,dev==='phone'?f.y-20:f.y+60);await p.waitForTimeout(600);if(await p.locator('#f .wsheet').count())throw new Error('sheet still open')});
 console.log(app,look,dev);res.forEach(r=>console.log('  '+r));console.log('  failures:',fails)})();
