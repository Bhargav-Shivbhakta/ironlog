// node s2.js <query> <width> <name> [js to eval] [selector]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const out='/tmp/claude-0/-home-claude/55cf15d4-84c0-565e-b024-e280841ef272/scratchpad/widgets/diet/';
(async()=>{const [q,w,name,code,sel]=process.argv.slice(2);const W=+w;const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:W,height:W>700?1000:844},deviceScaleFactor:2,hasTouch:W<=700,isMobile:W<=700});
await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.host==='hub.test'){let f=path.join('/home/claude/ironlog',decodeURIComponent(u.pathname));if(fs.existsSync(f)){const ext=path.extname(f);return r.fulfill({status:200,contentType:{'.html':'text/html','.css':'text/css','.js':'application/javascript'}[ext]||'application/octet-stream',body:fs.readFileSync(f)})}return r.fulfill({status:404,body:''})}return r.fulfill({status:200,body:''})});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://hub.test/design/widgets/diet.html'+(q&&q!=='-'?'?'+q:''));await p.waitForTimeout(1200);
if(code&&code!=='-'){await p.evaluate(code);await p.waitForTimeout(900)}
const el=await p.$(sel||(/laptop/.test(q)?'#lapwrap':'#stage'));await el.scrollIntoViewIfNeeded();await p.waitForTimeout(200);await el.screenshot({path:out+name+'.png'});
console.log(name,'errors:',errs);await b.close()})();
