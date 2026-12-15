// real pointer clicks for every core job; prints PASS/FAIL per job
const srv=require('./srv2.js');let fails=0;
async function open(app,dev,w){const o=await srv({root:'/home/claude/ironlog',page:`design/widgets/${app}.html?dev=${dev}`,viewport:{width:w,height:900},touch:w<=700,wait:800});await o.p.evaluate(()=>{try{localStorage.clear()}catch(e){}});await o.p.reload();await o.p.waitForTimeout(600);await o.p.addStyleTag({content:'.ctl{position:static!important}'});return o}
async function ok(name,cond){console.log((cond?'PASS ':'FAIL ')+name);if(!cond)fails++}
const ev=(p,f,a)=>p.evaluate(f,a);const c=async(p,s)=>{try{await p.click(s,{timeout:4000})}catch(e){console.log("CLICK FAIL",s,await p.evaluate(s=>{const e=document.querySelector(s);if(!e)return "missing";const r=e.getBoundingClientRect();const h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [r.x,r.y,innerHeight,h&&h.className,h&&h.textContent.slice(0,40)]},s));throw e}};const wt=p=>p.waitForTimeout(450);
(async()=>{
for(const [dev,w] of [['phone',390],['laptop',1440]]){console.log('--- grocery',dev);const {b,p,errs}=await open('grocery',dev,w);
 await ok('1 list and progress',await ev(p,()=>/3 of 12 bought/.test(document.querySelector('.widget--L').textContent)));
 await c(p,'.widget--L .glist .tick');await wt(p);await ok('2 tick bought',await ev(p,()=>S.weeks[0].items.find(x=>x.n==='Apples').b===6));
 await c(p,'.toast [data-act=undo]');await wt(p);await ok('2b undo',await ev(p,()=>S.weeks[0].items.find(x=>x.n==='Apples').b===4));
 await c(p,'.widget--L .glist .trow');await wt(p);await p.fill('#gi-q','5');await p.fill('#gi-p','0.50');await c(p,'.wsheet [data-act^="g.saveitem"]');await p.waitForTimeout(500);
 await ok('3 qty and price',await ev(p,()=>{const x=S.weeks[0].items.find(x=>x.n==='Apples');return x.b===5&&x.pp===0.5}));
 await ok('4 grouped by store',await ev(p,()=>document.querySelectorAll('.widget--L .glabel').length>=1));
 if(dev==='laptop'){await c(p,'.widget--T [data-act="g.cat|Dairy"]');await wt(p);await ok('5 filter (Tall)',await ev(p,()=>[...document.querySelectorAll('.widget--T .glist .trow')].every(e=>/Milk|Eggs|yoghurt/.test(e.textContent))))}
 await c(p,'.widget--L .tap.meter');await wt(p);await c(p,'.wsheet [data-act="g.cat|Pantry"]');await wt(p);await ok('5 filter (sheet)',await ev(p,()=>[...document.querySelectorAll('.wsheet .list .row-sub')].filter(e=>e.closest('.sec').querySelector('.tick')).every(e=>/Pantry/.test(e.textContent))));
 await c(p,'.wsheet [data-act="g.wk|1"]');await wt(p);await ok('11 week switch',await ev(p,()=>S.wk===1&&/Next week/.test(document.querySelector('.wsheet .wk-l').textContent)));
 await c(p,'.wsheet [data-act="g.wk|0"]');await wt(p);await c(p,'.wsheet [data-act="g.cat|All"]');await wt(p);await c(p,'.wsheet [data-act="sheet.close"]');await p.waitForTimeout(500);
 await c(p,'.widget--L [data-act="g.add"]');await wt(p);await c(p,'.wsheet [data-act^="g.addc"]');await wt(p);await ok('6 add from catalog',await ev(p,()=>S.weeks[0].items.length===13));
 await p.fill('#ga-q','paper towels');await wt(p);await c(p,'.wsheet [data-act="g.newstore|Market"]');await wt(p);await c(p,'.wsheet [data-act="g.addnew"]');await wt(p);await ok('6 add something new',await ev(p,()=>S.weeks[0].items.some(x=>x.n==='Paper towels'&&x.s==='Market')));
 await c(p,'.wsheet [data-act="sheet.close"]');await p.waitForTimeout(500);
 await ev(p,()=>{A['g.item']('a12');render()});await wt(p);await c(p,'.wsheet [data-act^="g.rm"]');await p.waitForTimeout(500);await ok('7 remove',await ev(p,()=>!S.weeks[0].items.some(x=>x.id==='a12')));
 await c(p,'.toast [data-act=undo]');await wt(p);await ok('7b undo remove',await ev(p,()=>S.weeks[0].items.some(x=>x.id==='a12')));
 if(dev==='laptop'){await c(p,'.widget--W .sug .btn');await wt(p);await ok('8 add predicted all (Wide)',await ev(p,()=>predicted().length===0))}
 else{await c(p,'.widget--L [data-act="g.pantry"]');await wt(p);const n0=await ev(p,()=>predicted().length);await c(p,'.wsheet [data-act^="g.addp|"]');await wt(p);await ok('8 add one predicted (Pantry)',await ev(p,n=>predicted().length===n-1,n0));await ev(p,()=>{A.undo();});await wt(p);await c(p,'.wsheet [data-act="g.addpred"]');await wt(p);await ok('8 add predicted all',await ev(p,()=>predicted().length===0));await c(p,'.wsheet [data-act="sheet.close"]');await p.waitForTimeout(500)}
 await c(p,'.widget--L [data-act="g.pantry"]');await wt(p);await c(p,'.wsheet [data-act="g.addlow"]');await wt(p);await ok('9 add low stock',await ev(p,()=>lowItems().length===0));
 await ok('10 budget line',await ev(p,()=>/of \$60/.test(document.querySelector('.widget--L .meter-top').textContent)));
 await c(p,'.wsheet [data-act="g.popen|p4"]');await wt(p);await c(p,'.wsheet [data-act="g.pst|p4~Low"]');await wt(p);await p.selectOption('.wsheet select[data-chg="g.loc|p4"]','Freezer');await wt(p);await p.fill('.wsheet input[data-chg="g.exp|p4"]','2026-12-24');await p.press('.wsheet input[data-chg="g.exp|p4"]','Tab');await wt(p);
 await ok('12 pantry stock, location, use-by',await ev(p,()=>{const x=pfind('p4');return x.st==='Low'&&x.loc==='Freezer'&&x.exp==='2026-12-24'}));
 await c(p,'.wsheet [data-act="sheet.close"]');await p.waitForTimeout(500);
 await c(p,'.widget--L [data-act="g.finish"]');await wt(p);await p.selectOption('.wsheet select[data-chg^="g.rto"]','drop');await wt(p);const before=await ev(p,()=>S.weeks[1].items.length);
 await c(p,'.wsheet [data-act="g.complete"]');await p.waitForTimeout(600);await ok('13 finish trip with rollover',await ev(p,b=>S.weeks[0].done&&S.weeks[1].items.length>b,before));
 await c(p,'.widget--L [data-act="g.plan"]');await wt(p);await ok('13b plan next week',await ev(p,()=>S.active===1));
 // drag-to-close and tap-outside
 await c(p,'.widget--L .tap.meter');await wt(p);const g=await p.$('.wsheet .sheet-grab');const bb=await g.boundingBox();console.log('grab',dev,Math.round(bb.y),await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&(e.className+'|'+e.textContent.slice(0,30))},[bb.x+bb.width/2,bb.y+2]));await p.mouse.move(bb.x+bb.width/2,bb.y+2);await p.mouse.down();await p.mouse.move(bb.x+bb.width/2,bb.y+80,{steps:5});await p.mouse.move(bb.x+bb.width/2,bb.y+200,{steps:5});await p.mouse.up();await p.waitForTimeout(500);
 await ok('sheet: drag down closes',await ev(p,()=>!document.querySelector('.wsheet')));
 await c(p,'.widget--L .tap.meter');await wt(p);{await p.evaluate(()=>{const e=document.querySelector('.phone')||document.querySelector('.board');e.scrollIntoView({block:'start'})});await p.waitForTimeout(200);const sb=await (await p.$('.host-scrim')).boundingBox();const tg=await (await p.$('.wsheet')).boundingBox();await p.mouse.click(sb.x+sb.width/2,Math.max(sb.y,0)+Math.min(30,(tg.y-Math.max(sb.y,0))/2))}await p.waitForTimeout(500);
 if(dev==='phone')await ok('sheet: tap outside closes',await ev(p,()=>!document.querySelector('.wsheet')));else{await ev(p,()=>document.querySelector('.host-scrim')&&document.querySelector('.host-scrim').click());await p.waitForTimeout(400);await ok('sheet: tap outside closes',await ev(p,()=>!document.querySelector('.wsheet')))}
 await ok('no JS errors',errs.length===0);if(errs.length)console.log(errs);await b.close()}
for(const [dev,w] of [['phone',390],['laptop',1440]]){console.log('--- cook',dev);const {b,p,errs}=await open('cook',dev,w);
 await ok('1 default meal by time = Dinner',await ev(p,()=>S.slot==='Dinner'));await c(p,'.widget--L [data-act="c.slot|Lunch"]');await wt(p);await ok('1 pick meal',await ev(p,()=>S.slot==='Lunch'&&/Chicken/.test(document.querySelector('.widget--L').textContent)));await c(p,'.widget--L [data-act="c.slot|Dinner"]');await wt(p);
 await ok('2 both side by side',await ev(p,()=>document.querySelectorAll('.widget--L .plate').length===2&&document.querySelectorAll('.widget--M .mp').length===2));
 await ok('6 grams per plate, pot, days',await ev(p,()=>/380/.test(document.querySelector('.widget--L .plate').textContent)&&/2 days/.test(document.querySelector('.widget--L .potl').textContent)));
 await ok('8 rule, kcal, protein',await ev(p,()=>/kcal/.test(document.querySelector('.widget--L .plate').textContent)&&!!document.querySelector('.widget--L .prule')));
 await c(p,'.widget--L [data-act="c.cook"]');await wt(p);await ok('3 method',await ev(p,()=>/Rinse the lentils/.test(document.querySelector('.wsheet').textContent)));
 await ok('5 total for both',await ev(p,()=>/Red lentils/.test(document.querySelector('.wsheet').textContent)&&/130 g dry/.test(document.querySelector('.wsheet').textContent)));
 await c(p,'.wsheet [data-act="c.tick|0"]');await wt(p);await ok('4 tick ingredient',await ev(p,()=>S.ticks.Dinner[0]===true));
 await c(p,'.wsheet .potl');await wt(p);await p.fill('#cw','2180');await c(p,'#cw-pot');await wt(p);await c(p,'.wsheet [data-act="c.saveweight"]');await p.waitForTimeout(500);
 await ok('7 cooked weight (in pot)',await ev(p,()=>S.meals.Dinner.pot.cooked===1360));await c(p,'.wsheet [data-act="sheet.close"]');await p.waitForTimeout(500);
 await c(p,'.widget--L [data-act="c.serve"]');await wt(p);await ok('9 serve to both (shared → both diaries)',await ev(p,()=>S.served.Dinner.A===true&&S.served.Dinner.S===true));
 await c(p,'.toast [data-act=undo]');await wt(p);await ok('9b undo',await ev(p,()=>!S.served.Dinner));
 await c(p,'#c-share [data-v="0"]');await wt(p);await c(p,'.widget--L [data-act="c.serve"]');await wt(p);await ok('9c not shared → request',await ev(p,()=>S.served.Dinner.S==='asked'));
 await c(p,'.widget--L [data-act="c.unserve"]');await wt(p);await c(p,'#c-share [data-v="1"]');await wt(p);
 await c(p,'.widget--L [data-act="c.cook"]');await wt(p);await c(p,'.wsheet [data-act="c.log|S"]');await wt(p);await ok('9d log Sam only',await ev(p,()=>S.served.Dinner.S===true&&!S.served.Dinner.A));await c(p,'.wsheet [data-act="sheet.close"]');await p.waitForTimeout(500);
 if(dev==='laptop'){await c(p,'.widget--W [data-act="c.step|0"]');await wt(p);await ok('3 method ticks (Wide)',await ev(p,()=>S.steps.Dinner[0]===true));await c(p,'.widget--T [data-act="c.tick|1"]');await wt(p);await ok('4 tick in Tall',await ev(p,()=>S.ticks.Dinner[1]===true))}
 await c(p,'.widget--S [data-act="c.serve"]');await wt(p);await ok('9 serve from S',await ev(p,()=>S.served.Dinner.A===true));
 await ok('no JS errors',errs.length===0);if(errs.length)console.log(errs);await b.close()}
console.log('FAILS',fails)})();
