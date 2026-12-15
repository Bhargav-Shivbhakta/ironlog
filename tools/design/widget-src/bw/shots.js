const srv=require('./srv.js');const app=process.argv[2],W=+(process.argv[3]||1440);const out='../widgets/'+app+'/';
(async()=>{const {b,p,errs}=await srv('design/widgets/'+app+'.html',W,900,2);
for(const look of (process.env.LOOKS||'precision,almanac,daylight').split(',')){await p.click('#c-look [data-v='+look+']');
 for(const dev of (process.env.DEVS||'phone,laptop').split(',')){await p.click('#c-dev [data-v='+dev+']');await p.waitForTimeout(300);
  const f=await p.$('#f-main .frame-box');await f.scrollIntoViewIfNeeded();await f.screenshot({path:out+W+'-'+look+'-'+dev+'.png'});
  await p.evaluate(()=>{const c=document.querySelector('#wcontent');c.scrollTop=c.scrollHeight});await p.waitForTimeout(200);await f.screenshot({path:out+W+'-'+look+'-'+dev+'-end.png'});
  await p.evaluate(()=>{document.querySelector('#wcontent').scrollTop=0});
  if(process.env.NOSHEETS)continue;
  const n=await p.$$eval('[data-open]',x=>x.length);
  for(let i=0;i<n;i++){const o=await p.$$('[data-open]');const k=await o[i].getAttribute('data-open');await o[i].click();await p.waitForTimeout(650);const g=await p.$('#f-main .frame-box');await g.screenshot({path:out+W+'-'+look+'-'+dev+'-sheet-'+k.replace('|','')+'.png'});await p.keyboard.press('Escape');await p.waitForTimeout(400)}
 }}
await p.screenshot({path:out+W+'-page.png',fullPage:true});
console.log(app,W,'errors:',errs);await b.close()})();
