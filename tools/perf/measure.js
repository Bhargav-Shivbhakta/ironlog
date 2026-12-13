#!/usr/bin/env node
/* Home Hub performance baseline (task T-010). Re-run:  NODE_PATH=$(npm root -g) node tools/perf/measure.js [--runs 3] [--wait 3500] [--only apps/diet.html] [--json out.json]
   Serves the repo offline (same idea as tools/test/srv.js, Firebase stubbed by tools/test/fbstub.js), and for every page at
   phone (390, touch) and laptop (1440) reports: own-code bytes (raw + gzip), requests, outside scripts (ESTIMATED sizes),
   FCP / LCP / "settled" under emulated mid-phone-on-4G, long tasks, CPU/script time, Firestore reads/writes (window.__fsLog),
   Firebase SDK script loads, plus the service-worker precache size. Prints markdown tables.
   Network model: Playwright's route.fulfill bypasses the network stack, so CDP network throttling would do nothing. Each response
   is instead delayed by RTT + queueing on one shared 9 Mbps link using its (estimated) gzip size. CPU: CDP Emulation.setCPUThrottlingRate 4. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const ROOT=path.resolve(__dirname,'../..'),argv=process.argv.slice(2),arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1]};
const RUNS=+arg('runs',3),WAIT=+arg('wait',3500),ONLY=arg('only',null),OUT=arg('json',null);
const BW=9e6/8/1000,RTT=150,CPU=4; // bytes per ms, ms, slowdown
const STUB=fs.readFileSync(path.join(ROOT,'tools/test/fbstub.js'),'utf8');
// ESTIMATED outside-script sizes in bytes {raw,gz} (the sandbox cannot fetch them; +/-30%)
const EXT=[[/firebase-app-compat/,'firebase-app-compat 10.12.2',35e3,13e3],[/firebase-auth-compat/,'firebase-auth-compat 10.12.2',280e3,65e3],
 [/firebase-firestore-compat/,'firebase-firestore-compat 10.12.2',340e3,85e3],[/chart\.umd/,'Chart.js 4.4.1 umd',205e3,71e3],[/lucide/,'Lucide 0.468.0 umd',390e3,75e3]];
const extInfo=u=>{for(const[r,n,raw,gz]of EXT)if(r.test(u))return{name:n,raw,gz};return null};
const MIME={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.webmanifest':'application/json'};
const CTX={phone:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'},
 laptop:{viewport:{width:1440,height:900},deviceScaleFactor:1}};
const INIT=`(()=>{window.__lt=[];window.__paint={};window.__mut=0;window.__lcp=0;
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>{__paint[e.name]=Math.round(e.startTime)})).observe({type:'paint',buffered:true})}catch(e){}
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>{__lcp=Math.round(e.startTime)})).observe({type:'largest-contentful-paint',buffered:true})}catch(e){}
 new MutationObserver(()=>{__mut=Math.round(performance.now())}).observe(document,{subtree:true,childList:true,attributes:true,characterData:true});})()`;
const pages=()=>{let l=['index.html','gym/index.html'].concat(fs.readdirSync(path.join(ROOT,'apps')).filter(f=>f.endsWith('.html')).sort().map(f=>'apps/'+f),['budget.html','migrate.html']);
 return ONLY?l.filter(p=>p===ONLY):l.filter(p=>fs.existsSync(path.join(ROOT,p)))};
const gz=b=>zlib.gzipSync(b,{level:6}).length,med=a=>{a=a.filter(x=>x!=null).sort((x,y)=>x-y);return a.length?a[a.length>>1]:null};
const kb=n=>n==null?'-':(n/1024).toFixed(0),sec=n=>n==null?'-':(n/1000).toFixed(2);

async function once(b,page,vp){
 const ctx=await b.newContext(CTX[vp]);const reqs=[],fire=[];let linkFree=0;const t0={v:0};
 await ctx.addInitScript(INIT);
 await ctx.route('**/*',async r=>{const rq=r.request(),u=new URL(rq.url());let status=200,body='',ct='text/plain',raw=0,gzb=0,ext=null,kind='local';
  if(u.host==='hub.test'){const f=path.join(ROOT,decodeURIComponent(u.pathname));
   if(fs.existsSync(f)&&fs.statSync(f).isFile()){body=fs.readFileSync(f);ct=MIME[path.extname(f)]||'application/octet-stream';raw=body.length;gzb=/^(text|application\/(javascript|json)|image\/svg)/.test(ct)?gz(body):raw}else{status=404;body=''}}
  else{kind='outside';ext=extInfo(u.href);
   if(/gstatic\.com\/firebasejs/.test(u.href)){body=/app-compat/.test(u.href)?STUB:'';ct='application/javascript'}
   else if(/lucide/.test(u.href)){body='window.lucide={createIcons(){},icons:{}};';ct='application/javascript'}
   else if(/chart\.umd/.test(u.href)){body='window.Chart=function(){return{destroy(){},update(){},data:{datasets:[]},options:{}}};Chart.register=function(){};Chart.defaults={font:{},plugins:{legend:{}}};';ct='application/javascript'}
   if(ext){raw=ext.raw;gzb=ext.gz}}
  const now=Date.now(),st=Math.max(now,linkFree);linkFree=st+gzb/BW;const delay=RTT+(linkFree-now);
  reqs.push({url:u.href.replace('http://hub.test/',''),kind,type:rq.resourceType(),raw,gz:gzb,ext:ext&&ext.name,status,fonts:/fonts\.(googleapis|gstatic)/.test(u.host),fw:/firebasejs/.test(u.href)});
  await new Promise(s=>setTimeout(s,delay));try{await r.fulfill({status,contentType:ct,body})}catch(e){}});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');await cdp.send('Emulation.setCPUThrottlingRate',{rate:CPU});
 await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:RTT,downloadThroughput:BW*1000,uploadThroughput:BW*1000/3});
 let res={};const go=Date.now();
 try{await p.goto('http://hub.test/'+PAGE,{waitUntil:'load',timeout:60000})}catch(e){errs.push('goto: '+e.message)}
 const loadMs=Date.now()-go;await p.waitForTimeout(WAIT);
 const m={};(await cdp.send('Performance.getMetrics')).metrics.forEach(x=>m[x.name]=x.value);
 const d=await p.evaluate(()=>{const nav=performance.getEntriesByType('navigation')[0]||{};return{fcp:__paint['first-contentful-paint']||null,lcp:__lcp||null,lt:__lt,mut:__mut,dcl:Math.round(nav.domContentLoadedEventEnd||0),load:Math.round(nav.loadEventEnd||0),
  fs:(window.__fsLog||[]).slice(),fb:window.firebase&&firebase.__stub?1:0,nodes:document.getElementsByTagName('*').length}}).catch(()=>({lt:[],fs:[]}));
 // after the profile picker (most apps ask "who?"): click Bhargav, see what extra reads happen
 let after=null;try{const n0=reqs.length,f0=d.fs.length,lt0=d.lt.length;const el=p.getByText(/Bhargav/i).first();if(await el.count()&&await el.isVisible()){
  const tc=await p.evaluate(()=>performance.now());await el.click({timeout:1500});await p.waitForTimeout(WAIT);
  const a2=await p.evaluate(()=>({fs:(window.__fsLog||[]).slice(),mut:__mut,lt:__lt.slice(),nodes:document.getElementsByTagName('*').length}));
  const nr=reqs.slice(n0).filter(r=>r.kind==='local'&&r.status===200),nf=a2.fs.slice(f0);
  after={reads:nf.filter(x=>x[0]==='R').length,writes:nf.filter(x=>x[0]==='W').length,readPaths:[...new Set(nf.filter(x=>x[0]==='R'))],reqs:reqs.length-n0,rawKB:nr.reduce((s,r)=>s+r.raw,0)/1024,files:nr.map(r=>r.url),
   settleMs:Math.max(0,a2.mut-tc),longTasks:a2.lt.length-lt0,nodes:a2.nodes}}}catch(e){}
 const fsl=d.fs||[],lt=d.lt||[];
 const own=reqs.filter(r=>r.kind==='local'&&r.status===200),outs=reqs.filter(r=>r.kind==='outside'&&!r.fonts);
 const sum=(a,k)=>a.reduce((s,r)=>s+r[k],0),by=t=>own.filter(r=>t.includes(r.type));
 res={page:PAGE,vp,
  codeRaw:sum(by(['document','script','stylesheet','xhr','fetch','other','manifest']),'raw'),codeGz:sum(by(['document','script','stylesheet','xhr','fetch','other','manifest']),'gz'),
  imgRaw:sum(by(['image']),'raw'),imgGz:sum(by(['image']),'gz'),jsRaw:sum(by(['script']),'raw'),cssRaw:sum(by(['stylesheet']),'raw'),htmlRaw:sum(by(['document']),'raw'),
  outRaw:sum(outs,'raw'),outGz:sum(outs,'gz'),outEstimated:outs.filter(r=>r.ext).map(r=>r.ext),fontReqs:reqs.filter(r=>r.fonts).length,
  reqLocal:own.length,reqOutside:reqs.filter(r=>r.kind==='outside').length,reqTotal:reqs.length,missing:reqs.filter(r=>r.status===404).map(r=>r.url),
  fwLoads:reqs.filter(r=>r.fw).length,sdkLoads:reqs.filter(r=>/firebase-app-compat/.test(r.url)).length,
  fcp:d.fcp,lcp:d.lcp,dcl:d.dcl,load:d.load||loadMs,settled:d.mut,
  longTasks:lt.length,longMs:lt.reduce((s,x)=>s+x[1],0),longMax:lt.reduce((s,x)=>Math.max(s,x[1]),0),
  scriptMs:Math.round((m.ScriptDuration||0)*1000),taskMs:Math.round((m.TaskDuration||0)*1000),layoutMs:Math.round((m.LayoutDuration||0)*1000),styleMs:Math.round((m.RecalcStyleDuration||0)*1000),heapMB:+((m.JSHeapUsedSize||0)/1048576).toFixed(1),nodes:d.nodes,
  reads:fsl.filter(x=>x[0]==='R').length,writes:fsl.filter(x=>x[0]==='W').length,readPaths:[...new Set(fsl.filter(x=>x[0]==='R'))],afterPick:after,errs:errs.length,
  files:own.map(r=>({u:r.url,raw:r.raw,gz:r.gz,t:r.type}))};
 await ctx.close();return res}
let PAGE;
(async()=>{const b=await chromium.launch();const all=[];
 for(const pg of pages())for(const vp of['phone','laptop']){PAGE=pg;const rs=[];for(let i=0;i<RUNS;i++)rs.push(await once(b,pg,vp));
  const r=Object.assign({},rs[0]);['fcp','lcp','load','settled','longTasks','longMs','longMax','scriptMs','taskMs','layoutMs'].forEach(k=>r[k]=med(rs.map(x=>x[k])));r.runs=RUNS;all.push(r);
  process.stderr.write(`${pg} ${vp} code ${kb(r.codeRaw)}KB fcp ${r.fcp} reads ${r.reads}\n`)}
 await b.close();
 // service-worker precache
 const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8'),arr=sw.slice(sw.indexOf('const ASSETS'),sw.indexOf('];',sw.indexOf('const ASSETS')));
 const list=[...arr.matchAll(/'(\.\/[^']*)'/g)].map(x=>x[1]).filter(x=>x!=='./'),pre={files:0,raw:0,gz:0,missing:[]};
 for(const f of list){const fp=path.join(ROOT,f);if(!fs.existsSync(fp)){pre.missing.push(f);continue}const bf=fs.readFileSync(fp);pre.files++;pre.raw+=bf.length;pre.gz+=/\.(png|webp|jpg)$/.test(f)?bf.length:gz(bf)}
 pre.cacheName=(sw.match(/CACHE_NAME\s*=\s*'([^']+)'/)||[])[1];
 if(OUT)fs.writeFileSync(OUT,JSON.stringify({when:new Date().toISOString(),runs:RUNS,precache:pre,results:all},null,1));
 const budget=p=>p==='index.html'?150:80,bud=p=>p==='index.html'?'S-1 150':'S-2 80';
 for(const vp of['phone','laptop']){console.log(`\n### ${vp}\n\n| Page | Code KB raw | gzip | Imgs KB | Outside KB (est, gz) | Req | FCP s | LCP s | Settled s | Long tasks (n / ms) | Script ms | Reads | Writes | SDK loads | After profile pick: reads / settle s / +KB | Budget KB |\n|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--|--|`);
  for(const r of all.filter(x=>x.vp===vp))console.log(`| ${r.page} | ${kb(r.codeRaw)} | ${kb(r.codeGz)} | ${kb(r.imgRaw)} | ${kb(r.outGz)} | ${r.reqTotal} | ${sec(r.fcp)} | ${sec(r.lcp)} | ${sec(r.settled)} | ${r.longTasks} / ${r.longMs} | ${r.scriptMs} | ${r.reads} | ${r.writes} | ${r.sdkLoads} | ${r.afterPick?r.afterPick.reads+' / '+sec(r.afterPick.settleMs)+' / '+r.afterPick.rawKB.toFixed(0):'-'} | ${bud(r.page)}${r.codeRaw/1024>budget(r.page)?' OVER':''} |`)}
 console.log(`\nService-worker precache (${pre.cacheName}): ${pre.files} files, ${kb(pre.raw)} KB raw, ${kb(pre.gz)} KB gzip-estimate${pre.missing.length?', missing: '+pre.missing.join(', '):''}`);
})().catch(e=>{console.error(e);process.exit(1)});
