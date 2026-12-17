// Plan move check: the plan comes from Firestore (assets/plan-loader.js + plan-engine.js) instead of a bundled file.
// Compares every page against BASE (a checkout of the version that still bundles the plan: git archive <old commit> | tar -x -C $BASE).
//   BASE=/path/to/old-checkout PLAN_DATA=/path/to/plan-data.json node tools/test/plan-move.js
// PLAN_DATA is the plan JSON (the Release-1 seed file assets/bhargav-plan.js carries it as window.BHARGAV_PLAN_SEED).
const fs=require('fs'),path=require('path'),srv=require('./srv');
const REPO=path.resolve(__dirname,'../..'),BASE=process.env.BASE;
if(!BASE){console.log('set BASE=<old checkout>');process.exit(2)}
const SEED=fs.existsSync(path.join(REPO,'assets/bhargav-plan.js'));
let PLAN=process.env.PLAN_DATA?fs.readFileSync(process.env.PLAN_DATA,'utf8'):null;
if(!PLAN&&!SEED){console.log('Release 2: set PLAN_DATA=<plan json>');process.exit(2)}
if(!PLAN){const f=path.join(REPO,'assets/bhargav-plan.js');const m=/BHARGAV_PLAN_SEED=([\s\S]*);\s*$/.exec(fs.readFileSync(f,'utf8'));PLAN=m[1]}
const PLAN_PATH='users/u1/apps/hub/data/plan';
// a pace pledge + weigh-ins, so Pledge's weight line (planPath) matters
const weigh={};for(let i=0;i<45;i++){const d=new Date('2026-11-02T12:00:00');d.setDate(d.getDate()+i);const k=d.toISOString().slice(0,10);weigh['users/u1/profiles/bhargav/dailyLogs/'+k]={date:k,weight:+(93-i*0.08).toFixed(2)}}
const pledge={id:'p1',owner:'Bhargav',title:'Stay on weight pace',why:'',kind:'linked',src:{type:'pace'},days:[0,1,2,3,4,5,6],mode:'days',perWeek:3,length:56,start:'2026-11-02',misses:0,prize:{name:'',url:'',image:''},log:{},claimed:null,createdAt:1,u:1};
const BASE_DATA={...weigh,'users/u1/apps/pledge-v3/data/state':{json:JSON.stringify({version:3,pledges:[pledge]})}};
const PAGES={gym:'gym/index.html?profile=',diet:'apps/diet.html?profile=',pledge:'apps/pledge.html?profile=',hub:'index.html'};
const WHO={owner:{gym:'Bhargav',diet:'bhargav',pledge:'Bhargav',hub:'Bhargav'},other:{gym:'Anusha',diet:'anusha',pledge:'Anusha',hub:'Anusha'}};
const init=(a)=>{window.__fsData=a.db;window.__fsOffline=!!a.offline;window.__fsDelay=a.delay||null;window.__errs=[];
  addEventListener('unhandledrejection',e=>window.__errs.push('rej '+(e.reason&&e.reason.message||e.reason)));
  const ce=console.error;console.error=function(){window.__errs.push('console.error '+[].map.call(arguments,String).join(' ').slice(0,160));return ce.apply(console,arguments)};
  try{if(a.profile)localStorage.setItem('hub-active-profile',a.profile);if(a.keepLS)for(const k in a.keepLS)localStorage.setItem(k,a.keepLS[k])}catch(e){}};
const norm=s=>s.replace(/\s+/g,' ').trim();
async function open(root,page,who,o){ // -> {text, errs, db, ls, plan}
  const w=o.w||1440;
  const r=await srv({root,page:PAGES[page]+(page==='hub'?'':WHO[who][page]).replace(/^$/,''),viewport:{width:w,height:900},wait:o.wait||3500,init,initArg:{db:o.db,offline:o.offline,delay:o.delay,profile:page==='hub'?WHO[who].hub:WHO[who].gym,keepLS:o.ls}});
  const out={};
  if(o.act)await o.act(r.p);
  out.text=norm(await r.p.evaluate(()=>{const t=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const e=n.parentElement;if(e&&!/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName))t.push(n.nodeValue)}return t.join(' ')})).replace(/\d{1,2}:\d{2}(:\d{2})? ?[AP]M/g,'<time>').replace(/\d+ ml (behind|ahead)/g,'<n> ml $1');
  out.errs=r.errs.concat(await r.p.evaluate(()=>window.__errs||[]));
  out.db=await r.p.evaluate(()=>window.__fsData);out.log=await r.p.evaluate(()=>window.__fsLog||[]);
  out.ls=await r.p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k==='hub-plan-cache')o[k]=localStorage.getItem(k)}return o});
  out.hasPlan=await r.p.evaluate(()=>!!window.BHARGAV_PLAN);
  await r.b.close();return out;
}
let fail=0;const say=(ok,msg,extra)=>{console.log((ok?'PASS ':'FAIL ')+msg+(extra?'  '+extra:''));if(!ok)fail++};
const diffAt=(a,b)=>{let i=0;while(i<a.length&&a[i]===b[i])i++;return 'first diff @'+i+': …'+a.slice(Math.max(0,i-40),i+60)+' | '+b.slice(Math.max(0,i-40),i+60)};
const dietAct=async p=>{await p.waitForTimeout(500);const v=await p.evaluate(()=>{const e=document.getElementById('phaseMenuCard');return e&&e.style.display!=='none'});if(v){p.on('dialog',d=>d.accept());await p.evaluate(()=>{const b=document.getElementById('phaseMenuApply');b&&b.click()});await p.waitForTimeout(800)}};
(async()=>{
  for(const w of [390,1440]){
    for(const page of ['gym','diet','pledge','hub']){
      const act=page==='diet'?dietAct:null;
      // A. owner: baseline (bundled file) vs plan from Firestore
      const base=await open(BASE,page,'owner',{db:{...BASE_DATA},w,act});
      const neu=await open(REPO,page,'owner',{db:{...BASE_DATA,[PLAN_PATH]:{json:PLAN,v:1}},w,act});
      say(base.text===neu.text,`${page}@${w} owner: page text identical to the bundled-file version (${neu.text.length} chars)`,base.text===neu.text?'':diffAt(base.text,neu.text));
      say(neu.hasPlan,`${page}@${w} owner: window.BHARGAV_PLAN set from Firestore`);
      say(neu.errs.length===0&&base.errs.length===0,`${page}@${w} owner: no JS errors`,neu.errs.concat(base.errs).join(' | '));
      // B. other person: no plan doc
      const ob=await open(BASE,page,'other',{db:{...BASE_DATA},w});
      const on=await open(REPO,page,'other',{db:{...BASE_DATA},w});
      say(ob.text===on.text,`${page}@${w} other profile, no plan: identical to before`,ob.text===on.text?'':diffAt(ob.text,on.text));
      say(on.errs.length===0,`${page}@${w} other profile: no JS errors`,on.errs.join(' | '));
      say(!on.hasPlan&&!on.log.some(l=>l==='W '+PLAN_PATH),`${page}@${w} other profile: no plan, nothing written`);
    }
  }
  // C. migration: owner, empty plan doc -> written once, then read from Firestore
  let db=SEED?{...BASE_DATA}:{...BASE_DATA,[PLAN_PATH]:{json:PLAN,v:1}};
  const first=await open(REPO,'gym','owner',{db});db=first.db;
  const wr=n=>n.log.filter(l=>l==='W '+PLAN_PATH).length;
  if(SEED)say(wr(first)===1&&!!db[PLAN_PATH]&&db[PLAN_PATH].json===JSON.stringify(JSON.parse(PLAN)),'migration: first owner sign-in writes the plan doc once, equal to the bundled data');
  const base=await open(BASE,'gym','owner',{db:{...BASE_DATA}});
  say(first.text===base.text&&first.errs.length===0,'migration: Training right after seeding equals the bundled-file version');
  for(const page of ['diet','pledge','hub','gym']){const n=await open(REPO,page,'owner',{db});say(wr(n)===0&&n.hasPlan&&n.errs.length===0,`migration: later ${page} load reads it, writes nothing`);db=n.db}
  // D. second load / offline
  const cacheLS=first.ls;
  const off=await open(REPO,'gym','owner',{db,offline:true,ls:cacheLS});
  const baseOff=await open(BASE,'gym','owner',{db:(({[PLAN_PATH]:_,...rest})=>rest)(db),offline:true});
  say(off.text===baseOff.text&&off.hasPlan&&off.errs.length===0,'offline second load (device copy): Training equals the bundled-file version offline, no errors',off.text===baseOff.text?off.errs.join('|')+' plan='+off.hasPlan:diffAt(baseOff.text,off.text));
  const offNoCache=await open(REPO,'gym','owner',{db:{},offline:true});
  say(!offNoCache.hasPlan&&offNoCache.errs.length===0,'offline first start (no copy, no data): page opens without a plan, no errors');
  // E. plan arrives late (slower than every page waits): pages redraw and end up identical
  for(const page of ['gym','diet','pledge']){
    const act=page==='diet'?async p=>{await p.waitForTimeout(3000);await dietAct(p)}:async p=>p.waitForTimeout(2500);
    const b=await open(BASE,page,'owner',{db:{...BASE_DATA},act});
    const l=await open(REPO,page,'owner',{db:{...BASE_DATA,[PLAN_PATH]:{json:PLAN,v:1}},delay:{plan:5000},wait:3000,act:async p=>{await p.waitForTimeout(6500);if(page==='diet')await dietAct(p)}});
    say(l.hasPlan&&l.errs.length===0&&l.text===b.text,`late plan (5 s): ${page} redraws and equals the bundled-file version`,l.text===b.text?'':diffAt(b.text,l.text)+' '+l.errs.join('|'));
  }
  console.log(fail?`\n${fail} FAILED`:'\nALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
