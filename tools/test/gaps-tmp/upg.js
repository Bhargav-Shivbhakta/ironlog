const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
(async()=>{const br=await chromium.launch(),cx=await br.newContext({viewport:{width:+(process.env.WD||1440),height:900}});await cx.clock.setFixedTime(new Date('2026-12-14T07:20:00'));
await cx.addInitScript(()=>{window.__u=[];document.addEventListener('hub:upgraded',e=>window.__u.push([e.detail,Math.round(performance.now())]))});
await cx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='hub.test')return r.fulfill({status:200,body:''});const f=path.join(process.cwd(),decodeURIComponent(u.pathname));if(!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({status:200,contentType:/\.html$/.test(f)?'text/html':/\.css$/.test(f)?'text/css':/\.js$/.test(f)?'application/javascript':/\.svg$/.test(f)?'image/svg+xml':'application/octet-stream',body:fs.readFileSync(f)})});
const p=await cx.newPage();await p.goto('http://hub.test/'+(process.env.PG||'app/index.html'));await p.waitForTimeout(9000);
console.log(JSON.stringify(await p.evaluate(()=>({u:window.__u,apps:[...new Set([...document.querySelectorAll('.widget[data-app]')].map(w=>w.dataset.app))]}))));await br.close()})();
