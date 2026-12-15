const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900}});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='hub.test'){const f=path.join('/home/claude/ironlog',u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,contentType:f.endsWith('.css')?'text/css':'text/html',body:fs.readFileSync(f)});return r.fulfill({status:404,body:''})}return r.fulfill({status:200,body:''})});
const p=await ctx.newPage();p.setDefaultTimeout(3000);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://hub.test/design/widgets/notes.html');await p.waitForTimeout(500);
const W='#dv-p2 .nw--L';
await p.locator(W+' >> text=Clear ticked').click();await p.waitForTimeout(400);
try{await p.locator('#dv-p2 .toast-action').click()}catch(e){console.log(e.message.split('\n').filter(l=>/intercept|visible|outside/.test(l)).slice(0,3).join('\n'))}
await p.click('#c-reset');await p.waitForTimeout(300);
await p.locator(W+' .nw-hrow [data-act^="open|"]').click();await p.waitForTimeout(500);
const bt=p.locator('#dv-p2 .sheet [data-act="share|packing|me"]');console.log('share btn',await bt.count(),await bt.boundingBox());
await bt.click();await p.waitForTimeout(400);console.log(await p.evaluate(()=>window.__notes.S.lists[0].share), await p.evaluate(()=>document.querySelector('#dv-p2 .toast')&&document.querySelector('#dv-p2 .toast').textContent));
console.log(errs);await b.close()})();
