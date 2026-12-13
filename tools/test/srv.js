const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
// Serves the repo at http://hub.test/ with Firebase, Chart.js and Lucide stubbed, so pages run offline.
// opt: {root, page, viewport, touch, wait}. Returns {b, p, errs}.
module.exports=async function(opt){const root=opt.root||require('path').resolve(__dirname,'../..');const b=await chromium.launch();const ctx=await b.newContext({viewport:opt.viewport||{width:1440,height:900},deviceScaleFactor:1,hasTouch:!!opt.touch,isMobile:!!opt.touch});
const stub=fs.readFileSync(__dirname+'/fbstub.js','utf8');
await ctx.route('**/*',async r=>{const u=new URL(r.request().url());
 if(/gstatic\.com\/firebasejs/.test(u.href))return r.fulfill({status:200,contentType:'application/javascript',body:/app-compat/.test(u.href)?stub:''});
 if(/lucide/.test(u.href))return r.fulfill({status:200,contentType:'application/javascript',body:'window.lucide={createIcons(){},icons:{}};'});
 if(/chart\.umd/.test(u.href))return r.fulfill({status:200,contentType:'application/javascript',body:'window.Chart=function(){return{destroy(){},update(){},data:{datasets:[]},options:{}}};Chart.register=function(){};Chart.defaults={font:{},plugins:{legend:{}}};'});
 if(u.host==='hub.test'){let f=path.join(root,decodeURIComponent(u.pathname));if(fs.existsSync(f)&&fs.statSync(f).isFile()){const ext=path.extname(f);const ct={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'}[ext]||'application/octet-stream';return r.fulfill({status:200,contentType:ct,body:fs.readFileSync(f)})}return r.fulfill({status:404,body:''})}
 return r.fulfill({status:200,body:''})});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://hub.test/'+opt.page);await p.waitForTimeout(opt.wait||3000);return {b,p,errs}}
