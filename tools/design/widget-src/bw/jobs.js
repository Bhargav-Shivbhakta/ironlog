// Real pointer clicks for every core job of a widget page. node jobs.js budget|water
const srv=require('./srv.js');const app=process.argv[2];
(async()=>{const {b,p,errs}=await srv('design/widgets/'+app+'.html',1440,1500,1);const res=[];
const F='#f-main ';const W=s=>F+'.widget[data-size-key="'+s+'"] ';
const click=async(sel)=>{for(let k=0;k<4;k++){try{const l=p.locator(sel).first();await l.scrollIntoViewIfNeeded({timeout:4000});await l.click({timeout:4000});await p.waitForTimeout(320);return}catch(e){if(k===3){console.log('FAIL click '+sel+' · '+e.message.split('\n')[0]);res.push('FAIL click');return}await p.waitForTimeout(400)}}};
const toast=async()=>{const t=p.locator(F+'.toast span').first();return (await t.count())?await t.textContent():''};
const txt=async sel=>(await p.locator(sel).first().textContent())||'';
const ok=(n,c,info)=>{const r=(c?'PASS ':'FAIL ')+n+(info?' · '+info:'');res.push(r);console.log(r)};
const closeSheet=async()=>{await click(F+'.wsheet .sheet-head [data-act="sheet.close"]');await p.waitForTimeout(300)};
const sheetOpen=async()=>(await p.locator(F+'.wsheet').count())>0;
async function dragClose(){const g=p.locator(F+'.wsheet .sheet-grab');await g.evaluate(e=>e.scrollIntoView({block:'center'}));const bb=await g.boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+2);await p.mouse.down();await p.mouse.move(bb.x+bb.width/2,bb.y+80,{steps:5});await p.mouse.move(bb.x+bb.width/2,bb.y+220,{steps:5});await p.mouse.up();await p.waitForTimeout(500);return !(await sheetOpen())}
async function scrimClose(){await p.locator(F+'.wsheet').evaluate(e=>e.scrollIntoView({block:'end'}));const sb=await p.locator(F+'.wsheet').boundingBox();await p.mouse.click(sb.x+24,sb.y-140);await p.waitForTimeout(500);return !(await sheetOpen())}
if(app==='budget'){
 ok('1 money left and pace',/\$1,388/.test(await txt(W('S')))&&/On pace/.test(await txt(W('L'))));
 await p.locator(W('L')+'#q-amt').fill('12');await click(W('L')+'[data-act="bud.qcat|Eating out"]');await p.locator(W('L')+'#q-amt').fill('12');await click(W('L')+'button[type=submit]');
 ok('2 quick add amount + category',/\$12 added to Eating out/.test(await toast()),await toast());ok('2 S updates',/\$1,376/.test(await txt(W('S'))));
 await click(W('L')+'[data-act="bud.qwho|sam"]');await p.locator(W('L')+'#q-amt').fill('20');await click(W('L')+'button[type=submit]');
 ok('3 shared, who paid',/Sam paid/.test(await toast()),await toast());
 await click(F+'.toast-action');ok('4 undo',/\$1,376/.test(await txt(W('S'))),await toast());
 await click(W('L')+'[data-act="bud.more"]');ok('5 more details opens sheet',await sheetOpen());await click(F+'.wsheet [data-act="bud.d|inc|1"]');await p.locator(F+'#tx-amt').fill('50');await click(F+'.wsheet [data-act="bud.d|date|Other"]');await click(F+'.wsheet [data-act="bud.d|rep|Monthly"]');await click(F+'.wsheet [data-act="bud.save"]');await p.waitForTimeout(400);
 ok('5 income, date, repeat saved',/\$50 income added · repeats monthly/.test(await toast()),await toast());
 await click(W('S')+'[data-act="bud.new"]');await click(F+'.wsheet [data-act="bud.d|shared|1"]');await click(F+'.wsheet [data-act="bud.d|split|exact"]');await p.locator(F+'#tx-amt').fill('30');await p.locator(F+'#tx-share').fill('10');await p.locator(F+'#tx-n').fill('Lunch');await click(F+'.wsheet [data-act="bud.save"]');await p.waitForTimeout(400);
 ok('5 split exact + note',/\$30 added/.test(await toast()),await toast());
 await click(W('S')+'[data-act="bud.new"]');await click(F+'.wsheet [data-act="bud.save"]');ok('5 empty amount shows an error (C-3)',(await p.locator(F+'.ferr').count())>0);ok('sheet closes by dragging the grabber',await dragClose());
 await click(W('L')+'[data-act="bud.panel|recent"]');ok('6 recent rows',(await p.locator(W('L')+'.rowbtn').count())>=1);
 await click(W('L')+'[data-act="bud.filter|Shared"]');const sub=await p.locator(W('L')+'.rowbtn small').allTextContents();ok('7 filter Shared',sub.length>0&&sub.every(s=>/shared/.test(s)),sub.join(' | '));
 await click(W('L')+'[data-act="bud.filter|All"]');await click(W('L')+'.rowbtn');ok('8 tap row opens edit sheet',/Edit/.test(await txt(F+'.wsheet h3')));await p.locator(F+'#tx-amt').fill('$31');await click(F+'.wsheet [data-act="bud.save"]');await p.waitForTimeout(400);ok('8 edit saved',/Saved/.test(await toast()),await toast());
 await click(W('L')+'.rowbtn');await click(F+'.wsheet [data-act^="bud.again"]');await p.waitForTimeout(400);ok('8 add again (repeat)',/again for today/.test(await toast()),await toast());
 await click(W('L')+'.rowbtn');await click(F+'.wsheet [data-act^="bud.del"]');await p.waitForTimeout(400);ok('8 delete',/Deleted/.test(await toast()),await toast());await click(F+'.toast-action');ok('8 delete undone',(await p.locator(W('L')+'.rowbtn').count())>=1);
 await click(W('L')+'[data-act="bud.panel|bills"]');ok('9 coming up: bills, payday, debt minimum',/Payday/.test(await txt(W('L')))&&/Electricity/.test(await txt(W('L'))));
 await click(W('L')+'[data-act="bud.needs"]');ok('10 needs you sheet',/Needs you/.test(await txt(F+'.wsheet h3')));await click(F+'.wsheet [data-act="bud.bill|1"]');ok('11 pay from needs sheet',/Electricity paid/.test(await toast()),await toast());ok('sheet closes on tap outside',await scrimClose());
 await click(W('L')+'[data-act="bud.bill|1"]');ok('11 unpay in Bills',/marked unpaid/.test(await toast()),await toast());
 await click(W('M')+'[data-act="bud.settle"]');ok('12 settle all from M',/Settled up with Sam/.test(await toast()),await toast());await click(F+'.toast-action');
 await click(W('L')+'[data-act="bud.panel|shared"]');await click(W('L')+'[data-act^="bud.settle1"]');ok('12 settle one in L Shared',/settled/.test(await toast()),await toast());
 await click(W('L')+'[data-act="bud.settle"]');ok('12 settle all in L',/Settled up/.test(await toast()),await toast());
 await click(W('L')+'[data-act="bud.month"]');ok('13 + 14 month sheet: categories and projection',/Health/.test(await txt(F+'.wsheet'))&&/In 30 days/.test(await txt(F+'.wsheet')));await p.keyboard.press('Escape');await p.waitForTimeout(400);ok('sheet closes on Escape',!(await sheetOpen()));
 await click('#c-dev [data-v=laptop]');ok('13 Wide: top categories; 14 Tall: projection',/Closest to their budget/.test(await txt(W('W')))&&/In 30 days/.test(await txt(W('T'))));
}else{
 const ml=async()=>(await txt(W('M')+'.wbig')).trim();
 await click(W('S')+'[data-act^="w.add|250"]');ok('1 S Add 250 ml',/250 ml/.test(await toast())&&(await ml())==='1.5 L',await ml());
 await click(W('M')+'[data-act="w.add|500|Bottle"]');ok('1 M Bottle',(await ml())==='2 L',await toast());
 await click(F+'.toast-action');ok('6 undo last drink (toast)',(await ml())==='1.5 L');
 await click(W('L')+'[data-act="w.custom"]');await click(F+'.wsheet [data-act="w.cset|330"]');await click(F+'.wsheet [data-act="w.cstep|50"]');await click(F+'.wsheet [data-act="w.clog"]');await p.waitForTimeout(400);ok('2 custom amount',/380 ml logged/.test(await toast()),await toast());
 await click(W('M')+'[data-act^="w.plan|"]');ok('3 planned drink drunk',/12:30 drink logged/.test(await toast()),await toast());
 await click(W('L')+'[data-act="w.undo"]');ok('6 Undo button in L',/Last drink removed/.test(await toast()),await toast());
 await click(W('L')+'[data-act="w.snooze"]');ok('5 snooze',/moved to 12:45/.test(await toast()),await toast());
 await click(W('L')+'[data-act="w.skip"]');ok('5 skip',/skipped/.test(await toast()),await toast());await click(F+'.toast-action');
 await click(W('L')+'[data-act="w.planopen"]');ok('4 plan sheet',/Today's plan/.test(await txt(F+'.wsheet h3')));await p.locator(F+'.wsheet input[type=time]').fill('16:15');await click(F+'.wsheet [data-act="w.pml|300"]');await click(F+'.wsheet [data-act="w.addplan"]');ok('4 plan a drink at a time',/Planned 300 ml at 16:15/.test(await toast()),await toast());
 await click(F+'.wsheet [data-act="w.ptick|0"]');ok('6 untick a planned drink',/unticked/.test(await toast()),await toast());
 await click(F+'.wsheet .toggle');ok('8 reminders switch in sheet',/Reminders off/.test(await toast()),await toast());ok('sheet closes by dragging the grabber',await dragClose());
 await click(W('L')+'[data-act="w.bell"]');ok('8 bell',/Reminders on/.test(await toast()),await toast());
 await click(W('L')+'[data-act="w.auto"]');ok('7 auto-plan',/planned/.test(await toast()),await toast());
 ok('9 pace and streak',/pace · \d+-day streak/.test(await txt(W('L'))),(await txt(W('L')+'p.wsub')));
 await click(W('L')+'[data-act="w.days"]');ok('10 30-day sheet',/Last 30 days/.test(await txt(F+'.wsheet h3')));const r1=await txt(F+'.chart30 .nav b');await click(F+'.wsheet [data-act="w.dnav|1"]');const r2=await txt(F+'.chart30 .nav b');ok('10 back 30 days',r1!==r2,r1+' -> '+r2);
 const bx=await p.locator(F+'.wsheet [data-scrub]').boundingBox();await p.mouse.click(bx.x+5,bx.y+bx.height-10);ok('10 tap a bar picks a day',/Nov|Oct/.test(await txt(F+'.chart30 p.t-subhead')),await txt(F+'.chart30 p.t-subhead'));
 ok('sheet closes on tap outside',await scrimClose());
 await click('#c-dev [data-v=laptop]');ok('10 Wide shows the 30-day chart',(await p.locator(W('W')+'[data-scrub]').count())===1);
 await click(W('T')+'[data-act^="w.ptick|"]');ok('3 Tall tick',/logged|unticked/.test(await toast()),await toast());
}
console.log(app,'fail:',res.filter(r=>r.startsWith('FAIL')).length,'of',res.length,'JS errors:',errs.length?errs:'none');await b.close()})();
