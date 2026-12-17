// Private-data move check: the plan (assets/plan-loader.js + plan-engine.js) and every other personal value
// (assets/personal-loader.js: weight goals, nutrition goals, Training profile values, daily routine, weather place)
// come from Firestore instead of the public files. Compares every page against BASE, a checkout of the version before the move
// (git archive <old commit> | tar -x -C $BASE); BASE may be the plan-in-code version or the plan-from-Firestore version.
//   BASE=/path/to/old-checkout [REPO=/path/to/new-checkout] [PLAN_DATA=plan.json] [PERSONAL_DATA=personal.json] node tools/test/plan-move.js
// PLAN_DATA is the plan JSON (Release-1 seed assets/bhargav-plan.js: window.BHARGAV_PLAN_SEED);
// PERSONAL_DATA is the personal-values JSON (Release-1 seed assets/owner-personal.js: window.HUB_PERSONAL_SEED).
// With the seed files gone (release2b), pass both; the migration checks (C) are then skipped and 'no data' checks run instead.
const fs=require('fs'),path=require('path'),srv=require('./srv');
const REPO=process.env.REPO||path.resolve(__dirname,'../..'),BASE=process.env.BASE;
if(!BASE){console.log('set BASE=<old checkout>');process.exit(2)}
const PLAN_PATH='users/u1/apps/hub/data/plan';
const SEED=fs.existsSync(path.join(REPO,'assets/bhargav-plan.js'));
let PLAN=process.env.PLAN_DATA?fs.readFileSync(process.env.PLAN_DATA,'utf8'):null;
if(!PLAN&&!SEED){console.log('Release 2: set PLAN_DATA=<plan json>');process.exit(2)}
if(!PLAN){const f=path.join(REPO,'assets/bhargav-plan.js');const m=/BHARGAV_PLAN_SEED=([\s\S]*);\s*$/.exec(fs.readFileSync(f,'utf8'));PLAN=m[1]}
const PSEED=fs.existsSync(path.join(REPO,'assets/owner-personal.js'));
let PERS=process.env.PERSONAL_DATA?fs.readFileSync(process.env.PERSONAL_DATA,'utf8'):null;
if(!PERS&&!PSEED){console.log('Release 2b: set PERSONAL_DATA=<personal json>');process.exit(2)}
if(!PERS){const f=path.join(REPO,'assets/owner-personal.js');const m=/HUB_PERSONAL_SEED=([\s\S]*);\s*$/.exec(fs.readFileSync(f,'utf8'));PERS=m[1]}
const PERS_PATH='users/u1/apps/hub/data/personal';
const BASE_LOADER=fs.existsSync(path.join(BASE,'assets/plan-loader.js')); // BASE already reads the plan from Firestore
// a pace pledge + weigh-ins, so Pledge's weight line (planPath) matters
const weigh={};for(let i=0;i<45;i++){const d=new Date('2026-11-02T12:00:00');d.setDate(d.getDate()+i);const k=d.toISOString().slice(0,10);weigh['users/u1/profiles/bhargav/dailyLogs/'+k]={date:k,weight:+(93-i*0.08).toFixed(2)}}
const pledge={id:'p1',owner:'Bhargav',title:'Stay on weight pace',why:'',kind:'linked',src:{type:'pace'},days:[0,1,2,3,4,5,6],mode:'days',perWeek:3,length:56,start:'2026-11-02',misses:0,prize:{name:'',url:'',image:''},log:{},claimed:null,createdAt:1,u:1};
const BASE_DATA={...weigh,'users/u1/apps/pledge-v3/data/state':{json:JSON.stringify({version:3,pledges:[pledge]})}};
const PAGES={gym:'gym/index.html?profile=',diet:'apps/diet.html?profile=',pledge:'apps/pledge.html?profile=',schedule:'apps/schedule.html?profile=',hub:'index.html'};
const WHO={owner:{gym:'Bhargav',diet:'bhargav',pledge:'Bhargav',schedule:'Bhargav',hub:'Bhargav'},other:{gym:'Anusha',diet:'anusha',pledge:'Anusha',schedule:'Anusha',hub:'Anusha'}};
const BOTH={[PLAN_PATH]:{json:PLAN,v:1},[PERS_PATH]:{json:PERS,v:1}};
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
  out.ls=await r.p.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k==='hub-plan-cache'||k==='hub-personal-cache')o[k]=localStorage.getItem(k)}return o});
  out.hasPlan=await r.p.evaluate(()=>!!window.BHARGAV_PLAN);
  await r.b.close();return out;
}
let fail=0;const say=(ok,msg,extra)=>{console.log((ok?'PASS ':'FAIL ')+msg+(extra?'  '+extra:''));if(!ok)fail++};
const diffAt=(a,b)=>{let i=0;while(i<a.length&&a[i]===b[i])i++;return 'first diff @'+i+': …'+a.slice(Math.max(0,i-40),i+60)+' | '+b.slice(Math.max(0,i-40),i+60)};
const dietAct=async p=>{await p.waitForTimeout(500);const v=await p.evaluate(()=>{const e=document.getElementById('phaseMenuCard');return e&&e.style.display!=='none'});if(v){p.on('dialog',d=>d.accept());await p.evaluate(()=>{const b=document.getElementById('phaseMenuApply');b&&b.click()});await p.waitForTimeout(800)}};
const baseDb=(who)=>({...BASE_DATA,...(BASE_LOADER&&who==='owner'?{[PLAN_PATH]:{json:PLAN,v:1}}:{})});
const wrote=(n,p)=>n.log.filter(l=>l==='W '+p).length;
(async()=>{
  const PAGE_LIST=['gym','diet','pledge','schedule','hub'];
  for(const w of [390,1440]){
    for(const page of PAGE_LIST){
      const act=page==='diet'?dietAct:null;
      // A. owner: before (version without the move) vs plan + personal values from Firestore
      const base=await open(BASE,page,'owner',{db:baseDb('owner'),w,act});
      const neu=await open(REPO,page,'owner',{db:{...BASE_DATA,...BOTH},w,act});
      say(base.text===neu.text,`${page}@${w} owner: page text identical to before (${neu.text.length} chars)`,base.text===neu.text?'':diffAt(base.text,neu.text));
      say(page==='schedule'||neu.hasPlan,`${page}@${w} owner: window.BHARGAV_PLAN set from Firestore`);
      say(neu.errs.length===0&&base.errs.length===0,`${page}@${w} owner: no JS errors`,neu.errs.concat(base.errs).join(' | '));
      // A2. other profile (same login, so the same documents exist)
      const ob2=await open(BASE,page,'other',{db:baseDb('owner'),w,act});
      const on2=await open(REPO,page,'other',{db:{...BASE_DATA,...BOTH},w,act});
      say(ob2.text===on2.text&&on2.errs.length===0,`${page}@${w} other profile: page text identical to before, no JS errors`,ob2.text===on2.text?on2.errs.join('|'):diffAt(ob2.text,on2.text));
      // B. other profile, empty database
      const ob=await open(BASE,page,'other',{db:{...BASE_DATA},w});
      const on=await open(REPO,page,'other',{db:{...BASE_DATA},w});
      if(PSEED){
        say(ob.text===on.text&&on.errs.length===0,`${page}@${w} other profile, empty database: identical to before (values seeded once), no JS errors`,ob.text===on.text?on.errs.join('|'):diffAt(ob.text,on.text));
        say(!on.hasPlan&&wrote(on,PLAN_PATH)===0&&wrote(on,PERS_PATH)<=1,`${page}@${w} other profile, empty database: no plan, plan document never written, personal document written at most once`);
      }else{
        say(on.errs.length===0&&on.text.length>200&&!on.hasPlan&&wrote(on,PERS_PATH)===0&&wrote(on,PLAN_PATH)===0,`${page}@${w} no data at all (after the seed is gone): page opens, no JS errors, nothing written`,on.errs.join('|'));
      }
    }
  }
  // C. migration: owner, empty database -> both documents written once, then read from Firestore
  if(SEED&&PSEED){
    let db={...BASE_DATA};
    const first=await open(REPO,'gym','owner',{db});db=first.db;
    say(wrote(first,PLAN_PATH)===1&&!!db[PLAN_PATH]&&db[PLAN_PATH].json===JSON.stringify(JSON.parse(PLAN)),'migration: first owner sign-in writes the plan document once, equal to the seed');
    say(wrote(first,PERS_PATH)===1&&!!db[PERS_PATH]&&db[PERS_PATH].json===JSON.stringify(JSON.parse(PERS)),'migration: first owner sign-in writes the personal-values document once, equal to the seed');
    const base=await open(BASE,'gym','owner',{db:baseDb('owner')});
    say(first.text===base.text&&first.errs.length===0,'migration: Training right after seeding equals the version before the move');
    for(const page of ['diet','pledge','schedule','hub','gym']){const n=await open(REPO,page,'owner',{db});say(wrote(n,PLAN_PATH)===0&&wrote(n,PERS_PATH)===0&&(page==='schedule'||n.hasPlan)&&n.errs.length===0,`migration: later ${page} load reads both documents, writes nothing`);db=n.db}
    // D. offline with the device copy
    const off0=await open(REPO,'gym','owner',{db});
    const off=await open(REPO,'gym','owner',{db,offline:true,ls:off0.ls});
    const baseOff=await open(BASE,'gym','owner',{db:(({[PLAN_PATH]:_,[PERS_PATH]:__,...rest})=>rest)(db),offline:true,ls:BASE_LOADER?off0.ls:null});
    say(off.text===baseOff.text&&off.hasPlan&&off.errs.length===0,'offline second load (device copy): Training equals the version before the move, no errors',off.text===baseOff.text?off.errs.join('|')+' plan='+off.hasPlan:diffAt(baseOff.text,off.text));
  }
  const offNoCache=await open(REPO,'gym','owner',{db:{},offline:true});
  say(!offNoCache.hasPlan&&offNoCache.errs.length===0&&offNoCache.text.length>100,'offline first start (no copy, no data): Training opens without a plan or personal values, no errors');
  for(const page of ['diet','pledge','schedule','hub']){const o=await open(REPO,page,'owner',{db:{},offline:true});say(o.errs.length===0&&o.text.length>100,`offline first start: ${page} opens, no errors`,o.errs.join('|'))}
  // E. the data arrives late (slower than every page waits): pages redraw and end up identical
  for(const page of ['gym','diet','pledge','schedule','hub']){
    for(const which of ['plan','personal']){
      const act=page==='diet'?async p=>{await p.waitForTimeout(3000);await dietAct(p)}:async p=>p.waitForTimeout(2500);
      const b=await open(BASE,page,'owner',{db:baseDb('owner'),act});
      const l=await open(REPO,page,'owner',{db:{...BASE_DATA,...BOTH},delay:{[which]:5000},wait:3000,act:async p=>{await p.waitForTimeout(6500);if(page==='diet')await dietAct(p)}});
      say((page==='schedule'||l.hasPlan)&&l.errs.length===0&&l.text===b.text,`late ${which} (5 s): ${page} redraws and equals the version before the move`,l.text===b.text?l.errs.join('|'):diffAt(b.text,l.text)+' '+l.errs.join('|'));
    }
  }
  // F. owner-only health flag and water target come from the personal document; the other profile keeps the neutral values
  for(const w of [390,1440]){
    const ev=async(who,db,off)=>{const r=await srv({root:REPO,page:PAGES.gym+WHO[who].gym,viewport:{width:w,height:900},wait:3500,init,initArg:{db,offline:off,profile:WHO[who].gym}});
      const o=await r.p.evaluate(()=>({knee:document.getElementById('f-knee-wrap').style.display,water:activeProfile.waterTarget,show:activeProfile.showKnee,label:document.getElementById('water-label').textContent,errs:window.__errs||[]}));await r.b.close();return o};
    const P=JSON.parse(PERS).gym.profiles;
    const o=await ev('owner',{...BASE_DATA,...BOTH}),a=await ev('other',{...BASE_DATA,...BOTH}),e=await ev('owner',{},true);
    say(o.knee==='block'&&o.show===true&&o.water===P.bhargav.waterTarget&&o.errs.length===0,`gym@${w} owner: knee field shown and water target ${P.bhargav.waterTarget} from the personal document`,JSON.stringify(o));
    say(a.knee==='none'&&a.show===false&&a.water===P.anusha.waterTarget&&a.errs.length===0,`gym@${w} other profile: knee field hidden, own water target`,JSON.stringify(a));
    say(e.knee==='none'&&e.show===false&&e.water===3&&e.errs.length===0,`gym@${w} owner, offline first start (no personal document): neutral (knee hidden, water 3.0)`,JSON.stringify(e));
  }
  console.log(fail?`\n${fail} FAILED`:'\nALL PASSED');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
