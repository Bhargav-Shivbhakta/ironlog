// Training widget: real pointer clicks for the 22 core jobs. node jobs.js [phone|laptop] [look]
const srv=require('/home/claude/ironlog/tools/test/srv.js');
(async()=>{const dev=process.argv[2]||'phone',look=process.argv[3]||'precision',W=dev==='phone'?390:1440;
const base='design/widgets/training.html?look='+look+'&dev='+dev;
const {b,p,errs}=await srv({page:base+'&moment=morning',viewport:{width:W,height:dev==='phone'?844:1000},wait:1200});
const res=[];let fail=0;const ok=(n,c,info)=>{res.push((c?'PASS ':'FAIL ')+n+(info&&!c?' — '+String(info).replace(/\s+/g,' ').slice(0,160):''));if(!c)fail++};
const L='#stage .widget--L',M='#stage .widget--M',Sm='#stage .widget--S';
const txt=s=>p.$eval(s,e=>e.innerText).catch(()=>'');const open=async()=>!!(await p.$('#ov .sheet'));const sheet=()=>txt('#ov .sheet');
const toast=async()=>(await txt('#toasts'))+(await txt('#ov .sheet-toast'));
async function click(sel,i){const els=await p.$$(sel);const el=els[i||0];if(!el)throw new Error('missing '+sel);await el.evaluate(e=>e.scrollIntoView({block:e.closest('#ov')?'nearest':'center',behavior:'instant'}));await p.waitForTimeout(120);const bb=await el.boundingBox();await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);await p.waitForTimeout(250)}
async function close(){if(await open())await click('#ov .sheet-head [data-act="close"]')}
const moment=async m=>{await click('#ctl #c-moment [data-v="'+m+'"]');await p.waitForTimeout(250)};
try{
ok('1 S/M/L show workout',/exercises/.test(await txt(Sm))&&/Push|day/i.test(await txt(M)),await txt(M));
await click(L+' .cichip');ok('5 check-in sheet opens',/Weight/.test(await sheet()));
await click('#ov [data-act="ck.step|sleep|1"]').catch(()=>{});
await p.fill('#ov input[data-chg="ck|weight"]','78.1');await p.dispatchEvent('#ov input[data-chg="ck|weight"]','change');
await click('#ov [data-act="ck.save"]');ok('5 check-in saved',/Checked in/.test(await toast())&&!(await open()),await toast());
await click(L+' .rchip');const rs=await sheet();ok('2 readiness + reasons',/Ready|Moderate|Recovery/.test(rs)&&rs.length>200,rs.slice(0,80));ok('6 goals in sheet',/Protein/.test(rs)&&/Steps/i.test(rs));ok('7 own + partner streak',/Sam/.test(rs));await close();
if(await p.$(L+' .wl.warm')){await click(L+' .wl.warm');await click('#ov [data-act^="warm|"]');ok('20 warm-up tick',/Warm-up 1 of/.test(await toast()),await toast());await close()}else ok('20 warm-up row',false,'no row');
await click(L+' .exname');ok('3 workout preview',(await sheet()).split('\n').length>8);
await click('#ov [data-act="unit|lb"]');ok('14 kg→lb',/in lb/.test(await toast())&&/lb/.test(await txt(L)));await click('#ov [data-act="unit|kg"]');
await click('#ov [data-act="sheet|plates"]');ok('17 plates sheet',/plate|bar/i.test(await sheet()));await click('#ov [data-act="pl.unit|lb"]');ok('17 plates lb',/lb/.test(await sheet()));await close();
await click(L+' .exname');await click('#ov [data-act="sheet|add"]');await click('#ov [data-act^="add.pick|"]');await click('#ov [data-act="add.save"]');ok('19 add exercise',/added|today/i.test(await toast()),await toast());
await click(L+' .exname');await click('#ov [data-act^="jump|"]',1);ok('12 jump from workout sheet',!(await open()));
await click(L+' [data-act="ex|-1"]');const n0=await txt(L+' .exname b');await click(L+' [data-act="ex|1"]');ok('12 next/prev',n0!==await txt(L+' .exname b'));await click(L+' [data-act="ex|-1"]');
await click(L+' [data-act="addset"]');ok('11 add set',/added/.test(await toast()));await click(L+' [data-act="rmset"]');ok('11 remove set',/removed/.test(await toast()));
const ex=await txt(L+' .exname b');await click(L+' .setrow.cur input[data-chg^="w|"]');await p.keyboard.press('Control+A');await p.keyboard.type('60');await p.keyboard.press('Tab');
await click(L+' .setrow.cur .tick');ok('8 log set (typed weight)',/logged|best/i.test(await toast()),await toast());ok('15 PR toast',/New best/.test(await toast()),await toast());
ok('10 last time + dots',/Last|New today/.test(await txt(L))&&!!(await p.$(L+' .dots')));
ok('16 rest starts',!!(await p.$(L+' .rest')));const r0=await txt(L+' [data-rest]');await click(L+' .rest [data-act="rest.add"]');ok('16 +15 s',await txt(L+' [data-rest]')!==r0,r0);
await click(L+' .rest [data-act="eff|Hard"]');ok('9 effort',/hard/.test(await toast()),await toast());await click(L+' .rest [data-act="rest.skip"]');ok('16 skip rest',!(await p.$(L+' .rest')));
await click(M+' [data-act="logset"]');ok('8 M Log set',/logged|best|done/i.test(await toast()),await toast());
await click(L+' [data-act="skip"]');ok('18 skip exercise',/skipped/.test(await toast()));
await click(L+' .exname');await click('#ov [data-act="remove"]');ok('18 remove for today',/removed for today/.test(await toast()));
await click(L+' [data-act="sheet|cardio"]');ok('21 cardio sheet',/min/i.test(await sheet()));await click('#ov [data-act^="cd.m|"]',1);await click('#ov [data-act="cd.split"]');await click('#ov [data-act="cd.watch"]');await click('#ov [data-act="cd.save"]');ok('21 cardio saved',/saved/.test(await toast())&&!(await open()),await toast());
await click(L+' [data-act="sheet|more"]');await click('#ov [data-act="sheet|swap"]');await click('#ov [data-act^="swap|"]',1);ok('4 swap day',/Today is now/.test(await toast()),await toast());
await click(L+' [data-act="sheet|more"]');await click('#ov [data-act="sheet|swap"]');await click('#ov [data-act="restday"]');ok('4 rest day',/rest day/.test(await toast())&&/Rest day/.test(await txt(L)));await click(L+' [data-act="plan"]');ok('4 back to plan',/Back to the plan/.test(await toast()));
await click('#toasts [data-act="undo"]');ok('Undo works',/Undone/.test(await toast()));
await moment('gym');await click(Sm+' [data-act^="logset"],'+Sm+' [data-act^="sheet|floor"]').catch(()=>{});
await click(M+' [data-act="sheet|floor"]');ok('22 floor mode',(await p.$('#ov .sheet--floor'))!==null);await click('#ov [data-act="fl.w|1"]');await click('#ov [data-act="fl.r|1"]');await click('#ov [data-act="fl.log"]');ok('22 floor log set',/logged|best|done/i.test(await toast()),await toast());await click('#ov [data-act="fl.next"]');await close();
await click(L+' [data-act="save"]');ok('13 fewer-sets warning',/missing|anyway/i.test(await sheet()));await click('#ov [data-act="save.force"]');ok('13/15 saved + finished sheet',/saved/i.test(await toast())&&/finished|next time|tip/i.test(await sheet()),await sheet());await close();
ok('1 shows saved',/saved/i.test(await txt(L))&&/Saved/.test(await txt(Sm)));
// closing
await click(L+' .exname').catch(async()=>{await click(M+' [data-act="sheet|finished"]')});const sc=await p.$('#ov .scrim');const sb=await (await p.$('#ov .sheet')).boundingBox();
await p.mouse.click(dev==='phone'?20:200,Math.max(12,sb.y-20>12?sb.y-20:20));await p.waitForTimeout(300);ok('tap outside closes',!(await open()));
await click(L+' [data-act="sheet|more"]');await p.keyboard.press('Escape');await p.waitForTimeout(250);ok('Escape closes',!(await open()));
if(dev==='phone'){await click(L+' [data-act="sheet|more"]');const g=await (await p.$('#ov .grabzone')).boundingBox();await p.mouse.move(g.x+20,g.y+6);await p.mouse.down();for(let i=1;i<=8;i++){await p.mouse.move(g.x+20,g.y+6+i*20);await p.waitForTimeout(16)}await p.mouse.up();await p.waitForTimeout(350);ok('drag down closes',!(await open()))}
else{await click(L+' [data-act="sheet|more"]');const s=await (await p.$('#ov .sheet')).boundingBox();ok('laptop side sheet right, 420',Math.round(s.width)===420&&s.x+s.width>1420,JSON.stringify(s));await close()}
}catch(e){ok('script',false,e.message)}
const sw=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);ok('no sideways scroll',sw[0]<=sw[1],sw.join('/'));ok('no JS errors',!errs.length,errs.join(' | '));
console.log(dev,look,res.length,'checks,',fail,'failed');res.filter(r=>r.startsWith('FAIL')||process.env.V).forEach(r=>console.log(' ',r));await b.close()})();
