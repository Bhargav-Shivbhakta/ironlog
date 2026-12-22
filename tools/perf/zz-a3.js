const srv=require('../test/srv.js'),fs=require('fs');
(async()=>{const out=process.env.CI_SHOTS||'/tmp/a3';fs.mkdirSync(out,{recursive:true});
for(const [w,h] of [[1440,900],[390,844]])for(const look of ['precision','almanac','daylight']){
 const {b,p,errs}=await srv({page:'app/index.html',viewport:{width:w,height:h},touch:w<500,wait:500,init:(l)=>{localStorage.setItem('hub.look',l)},initArg:look});
 const n=w>500?'laptop':'phone';await p.waitForTimeout(4000);
 const shot=async(s)=>{await p.screenshot({path:`${out}/${n}-${look}-${s}.png`});};
 const info=()=>p.evaluate(()=>{const o=[...document.querySelectorAll('.tpage')].map((g,i)=>g.scrollHeight>g.clientHeight+1?'p'+(i+1)+' over '+(g.scrollHeight-g.clientHeight):'').filter(Boolean);return 'pages '+document.querySelectorAll('.tpage').length+' '+o.join(',')+' cards '+document.querySelectorAll('.day-card').length+' greet '+(document.querySelector('.td-ah h1,.p-greet,.hero-c h1,.mast .hi')||{}).textContent;});
 console.log(n,look,'rest',await info());await shot('1');
 if(w>500){await p.screenshot({path:`${out}/${n}-${look}-full.png`,fullPage:true});
  const t=p.locator('#shell [data-act="panel.toggle"]:visible').first();
  if(await t.count()){await t.click();await p.waitForTimeout(2500);await shot('panel');console.log(await info());await p.locator('#shell [data-act="panel.toggle"]:visible').first().click();await p.waitForTimeout(1200);}else console.log('no panel button');
  await p.locator('#shell [data-act="lay.edit"]:visible').first().click();await p.waitForTimeout(3000);await shot('edit');
  const s=p.locator('select.wsz').first();if(await s.count()){const before=await s.inputValue();await s.selectOption(before==='M'?'L':'M');await p.waitForTimeout(1500);console.log('size',before,'->',await p.locator('select.wsz').first().inputValue());}
  const add=p.locator('.td-gal [data-act^="lay.quickadd"]').first();const c0=await p.locator('.wgrid .widget').count();if(await add.count()){await add.click();await p.waitForTimeout(1500);console.log('gallery add',c0,'->',await p.locator('.wgrid .widget').count());}
  await p.locator('#shell [data-act="lay.presets"]:visible').first().click();await p.waitForTimeout(1200);await shot('layouts');
 } else for(let i=1;i<4;i++){await p.locator('.tp-dot').nth(i).click({force:true}).catch(()=>{});await p.waitForTimeout(1200);await shot(String(i+1));}
 if(errs.length)console.log('ERRORS',errs.join('|'));
 await b.close();}})().catch(e=>{console.log(e.message);process.exit(1)});
