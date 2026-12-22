const srv=require('../test/srv.js'),fs=require('fs');
(async()=>{const out=process.env.CI_SHOTS;fs.mkdirSync(out,{recursive:true});
for(const look of ['precision']){const {b,p,errs}=await srv({page:'app/index.html',viewport:{width:390,height:844},wait:1500,init:l=>localStorage.setItem('hub.look',l),initArg:look});await p.waitForTimeout(5000);
const long='Extraordinarily long task name that keeps going and going, Donaudampfschifffahrtsgesellschaftskapitaen 1234567890123';
await p.evaluate(async(t)=>{for(let i=0;i<12;i++)await(await window.__hub.adapter('todo')).add({title:t+' '+i,due:window.__hub.today()});await(await window.__hub.adapter('grocery')).addLines([{name:t}]);},long);
for(const big of [false,true]){await p.evaluate(v=>{v?document.documentElement.setAttribute('data-text-size','large'):document.documentElement.removeAttribute('data-text-size');location.hash='apps'},big);await p.waitForTimeout(800);await p.evaluate(()=>location.hash='today');await p.waitForTimeout(3500);
console.log(look,big,await p.evaluate(()=>[...document.querySelectorAll('.tpage')].map((g,i)=>(g.scrollWidth>g.clientWidth+1||g.scrollHeight>g.clientHeight+1)?`p${i+1} h ${g.scrollHeight}/${g.clientHeight} w ${g.scrollWidth}/${g.clientWidth}: `+[...g.children].map(c=>c.className.slice(0,30)+':'+(c.dataset.card||c.querySelector('[data-card]')?.dataset.card||'')+' '+c.offsetHeight+'x'+c.scrollWidth).join(' ; '):'').filter(Boolean).join(' | ')));
const n=await p.locator('.tpage').count();await p.evaluate(()=>{const t=document.querySelector('.tpages');t.scrollTo({left:t.clientWidth,behavior:'instant'})});await p.waitForTimeout(500);await p.screenshot({path:`${out}/long-${big?'big':'normal'}-2.png`});}
await b.close();}})();
