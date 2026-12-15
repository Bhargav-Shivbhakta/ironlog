// node shots.js [look] [device] : 2x screenshots of the page sections
const {chromium}=require('playwright');const path=require('path');
const srvRoot='/home/claude/ironlog';
(async()=>{const look=process.argv[2]||'precision',dev=process.argv[3]||'phone',W=+(process.argv[4]||1440);
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:W,height:900},deviceScaleFactor:2});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='hub.test'){const f=path.join(srvRoot,u.pathname);const fs=require('fs');if(fs.existsSync(f))return r.fulfill({status:200,contentType:f.endsWith('.css')?'text/css':'text/html',body:fs.readFileSync(f)});return r.fulfill({status:404,body:''})}if(/fonts\.g/.test(u.host))return r.abort();return r.fulfill({status:200,body:''})});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text())});
await p.goto('http://hub.test/design/widgets/notes.html');await p.waitForTimeout(600);
await p.click('#c-look [data-v='+look+']');await p.click('#c-dev [data-v='+dev+']');await p.waitForTimeout(800);await p.addStyleTag({content:'.ctl{position:static!important}'});
const out=__dirname+'/'+look+'-'+dev+'-'+W;
await (await p.$('#f-live')).screenshot({path:out+'-live.png'});
await (await p.$('#f-sheets')).screenshot({path:out+'-sheets.png'});
await (await p.$('#h-jobs')).evaluate(e=>e.closest('section').scrollIntoView());
await (await p.$('#h-jobs')).evaluate(e=>0);
const sec=await p.$('section:last-of-type');await sec.screenshot({path:out+'-jobs.png'});
const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
console.log('errors',errs,'scrollWidth',sw,'vw',W);await b.close()})();
