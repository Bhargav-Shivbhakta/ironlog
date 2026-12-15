const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const ROOT='/home/claude/ironlog';
module.exports=async function(page,{w=1440,h=900,dpr=2,look,dev,touch}={}){const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:!!touch,isMobile:!!touch});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.host==='hub.test'){const f=path.join(ROOT,decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile()){const ct={'.html':'text/html','.css':'text/css','.js':'application/javascript'}[path.extname(f)]||'application/octet-stream';return r.fulfill({status:200,contentType:ct,body:fs.readFileSync(f)})}return r.fulfill({status:404,body:''})}return r.fulfill({status:200,body:''})});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
 await p.addInitScript(()=>{try{localStorage.clear()}catch(e){}});
 await p.goto('http://hub.test/'+page+(look||dev?'#look='+(look||'precision')+'&dev='+(dev||'phone'):''));await p.waitForTimeout(500);
 return {b,p,errs}}
