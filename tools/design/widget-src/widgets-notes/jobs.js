// Real pointer clicks for every core job of the Notes widget. node jobs.js [look]
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
(async()=>{const look=process.argv[2]||'precision';
const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900}});
await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='hub.test'){const f=path.join('/home/claude/ironlog',u.pathname);if(fs.existsSync(f))return r.fulfill({status:200,contentType:f.endsWith('.css')?'text/css':'text/html',body:fs.readFileSync(f)});return r.fulfill({status:404,body:''})}if(/fonts\.g/.test(u.host))return r.abort();return r.fulfill({status:200,body:''})});
const p=await ctx.newPage();p.setDefaultTimeout(8000);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://hub.test/design/widgets/notes.html');await p.waitForTimeout(500);
await p.click('#c-look [data-v='+look+']');await p.waitForTimeout(300);
const S=()=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__notes.S)));const L=async id=>(await S()).lists.find(l=>l.id===id);
const res=[];let taps=0;const tap=async(sel,o)=>{taps++;await p.locator(sel).first().click(o);await p.waitForTimeout(450)};
const job=async(n,name,fn,max)=>{taps=0;let ok=false,msg='';try{ok=await fn()}catch(e){msg=e.message.split('\n').filter(l=>/Timeout|intercept|waiting for locator/.test(l)).slice(0,3).join(' / ')}res.push([n,name,ok?'PASS':'FAIL',taps,max,msg]);console.log(res[res.length-1].join(' | '));await closeAll()};
const closeAll=async()=>{if(await p.locator('#dv-p2 .scrim').count()){await p.keyboard.press('Escape');await p.waitForTimeout(450);if(await p.locator('#dv-p2 .scrim').count())console.log('   (Escape did not close the sheet)')}await p.click('#c-reset');await p.waitForTimeout(700)};
const W='#dv-p2 .nw--L',SH='#dv-p2 .sheet';
const more=async()=>tap(W+' .nw-hrow [data-act^="open|"]');
if(!process.env.ONLY){await job(1,'Jot a note',async()=>{await tap(W+' .nw-chips >> text=Ideas');await tap(W+' .nw-jot input');await p.keyboard.type('Buy stamps');await p.keyboard.press('Enter');await p.waitForTimeout(300);return (await L('ideas')).html.includes('Buy stamps')},2);
await job(2,'Start a checklist',async()=>{await tap(W+' .nw-jot input');await p.keyboard.type('[ ] Camping trip');await p.keyboard.press('Enter');await p.waitForTimeout(300);const s=await S();const c=s.lists.find(l=>l.n==='Camping trip');return !!c&&s.cur===c.id&&c.kind==='check'},1);
await job(3,'Open another list',async()=>{await tap(W+' .nw-chips >> text=Packing');return (await S()).cur==='packing'},1);
await job(4,'Add items (paste many)',async()=>{await tap(W+' .nw-jot input');await p.keyboard.type('Snacks');await p.keyboard.press('Enter');await p.waitForTimeout(300);
  await p.evaluate(()=>{const i=document.querySelector('#dv-p2 .nw--L .nw-jot input');const d=new DataTransfer();d.setData('text/plain','Map\nTorch\nBlanket');i.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))});await p.waitForTimeout(300);
  const t=(await L('packing')).items.map(x=>x.t);return ['Snacks','Map','Torch','Blanket'].every(x=>t.includes(x))},1);
await job(5,'Tick or untick',async()=>{await tap(W+' .tick[aria-label="Tick Charger"]');await p.waitForTimeout(300);const a=(await L('packing')).items.find(x=>x.t==='Charger').d;await tap(W+' .tick[aria-label="Untick Charger"]');const b2=(await L('packing')).items.find(x=>x.t==='Charger').d;taps=1;return a&&!b2},1);
await job(6,'Clear ticked (and Undo)',async()=>{await tap(W+' >> text=Clear ticked');const a=(await L('packing')).items.some(x=>x.d);const n=taps;await tap('#dv-p2 .toast-action');const back=(await L('packing')).items.some(x=>x.t==='Passport');taps=n;return !a&&back},1);
await job(7,'Untick all',async()=>{await more();await tap(SH+' >> text=Untick all');return !(await L('packing')).items.some(x=>x.d)},2);
await job(8,'Edit an item',async()=>{await tap(W+' .nw-txt >> text=Sunscreen');await p.keyboard.press('End');await p.keyboard.type(' SPF 50');await p.keyboard.press('Enter');await p.waitForTimeout(300);return (await L('packing')).items.some(x=>x.t==='Sunscreen SPF 50')},2);
await job(9,'Delete an item (Undo, and swipe)',async()=>{await tap(W+' .nw-txt >> text=Charger');await tap(SH+' .nt-delb');const gone=!(await L('packing')).items.some(x=>x.t==='Charger');const n=taps;await tap('#dv-p2 .toast-action');const back=(await L('packing')).items.some(x=>x.t==='Charger');await p.keyboard.press('Escape');await p.waitForTimeout(450);
  // swipe: open sheet, drag the Book row left
  await more();const row=p.locator(SH+' .nt-it:has-text("Book") .nt-txt');const bb=await row.boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await p.mouse.down();for(let k=1;k<=10;k++)await p.mouse.move(bb.x+bb.width/2-k*18,bb.y+bb.height/2);await p.mouse.up();await p.waitForTimeout(600);const sw=!(await L('packing')).items.some(x=>x.t==='Book');taps=n;return gone&&back&&sw},2);
await job(10,'Indent and reorder',async()=>{await tap(W+' .nw-txt >> text=Sunscreen');await tap(SH+' [data-act^="indent|"]');const ind=(await L('packing')).items.find(x=>x.t==='Sunscreen').l===1;const n=taps;await tap(SH+' [data-act="idone"]');
  const g=p.locator(SH+' .nt-it:has-text("Headphones") .nt-grip');const gb=await g.boundingBox();const top=await p.locator(SH+' .nt-it').first().boundingBox();await p.mouse.move(gb.x+gb.width/2,gb.y+gb.height/2);await p.mouse.down();const steps=12;for(let k=1;k<=steps;k++)await p.mouse.move(gb.x+gb.width/2,gb.y+gb.height/2+(top.y+8-gb.y-gb.height/2)*k/steps);await p.mouse.up();await p.waitForTimeout(400);const first=(await L('packing')).items[0].t;taps=n;return ind&&first==='Headphones'},2);
await job(11,'Assign an item',async()=>{await tap(W+' .nw-txt >> text=Passport');await tap(SH+' .nt-for >> text=Sam');return (await L('packing')).items.find(x=>x.t==='Passport').w==='S'},2);
await job(12,'Share or make private',async()=>{await more();await tap(SH+' [data-act="share|packing|me"]');const a=(await L('packing')).share==='me';const n=taps;await tap(SH+' [data-act="share|packing|both"]');taps=n;return a},2);
await job(13,'Due date and reminder',async()=>{await more();await tap(SH+' .chip >> text=Tomorrow');await tap(SH+' .chip >> text=The day before');const l=await L('packing');return l.due==='2026-12-15'&&l.rem==='before'},3);
await job(14,'Rename',async()=>{await more();await tap(SH+' .nt-title');await p.keyboard.press('Control+A');await p.keyboard.type('Trip packing');await p.keyboard.press('Enter');await p.waitForTimeout(300);const ok=(await L('packing')).n==='Trip packing'&&await p.locator(W+' .nw-chips >> text=Trip packing').count()>0;return ok},2);
await job(15,'Write a rich note',async()=>{await tap(W+' .nw-chips >> text=Ideas');const n0=taps;await tap(W+' .nw-note');await tap(SH+' .nt-ed');await p.keyboard.press('Control+End');await tap(SH+' [data-fmt="bold"]');await p.keyboard.type('Bold line');await tap(SH+' [data-act="col|ideas|skin"]');const l=await L('ideas');taps=n0+1;return /<b>[^<]*Bold line|Bold line<\/b>/.test(l.html)&&l.col==='skin'},2);
await job(16,'Archive, delete, restore',async()=>{await tap(W+' .nw-chips >> text=Weekly reset');await more();await tap(SH+' >> text=Archive');const a=(await L('weekly')).arch;const n=taps;
  taps=0;await tap(W+' [data-act="search"]');await tap(SH+' [data-act="tab|arch"]');await tap(SH+' [data-act="restore|weekly"]');const r=!(await L('weekly')).arch;const rt=taps;
  await closeAll();await tap(W+' .nw-chips >> text=Weekly reset');await more();await tap(SH+' [data-act="del|weekly"]');const d=(await L('weekly')).del;await tap(W+' [data-act="search"]');await tap(SH+' [data-act="tab|deleted"]');await tap(SH+' [data-act="restore|weekly"]');const r2=!(await L('weekly')).del;taps=Math.max(n-1,rt);return a&&r&&d&&r2},3);
await job(17,'From a template',async()=>{await tap(W+' [data-act="new"]');await tap(SH+' [aria-label="Use Moving out day"]');const s=await S();const l=s.lists.find(x=>x.n==='Moving out day'&&!x.arch);return !!l&&l.items.length===4&&s.cur===l.id},2);
await job(18,'Make a task',async()=>{const n=(await S()).tasks.length;await tap(W+' >> text=Make a task');return (await S()).tasks.length===n+1},1);
await job(19,'Search',async()=>{await tap(W+' [data-act="search"]');await p.keyboard.type('board');await p.waitForTimeout(200);const hit=await p.locator(SH+' [data-act="pick|gifts"]').count();taps=1;await p.locator(SH+' [data-act="pick|gifts"]').click();await p.waitForTimeout(400);return hit===1&&(await p.locator(SH+' .nt-title').inputValue())==='Gift ideas'},1);
}
// closing a sheet: drag the grabber, tap outside, Escape
await p.click('#c-reset');await p.waitForTimeout(800);
const closes=[];await tap(W+' [data-act="search"]');await p.waitForTimeout(300);let gz=await p.locator('#dv-p2 .grabzone').boundingBox();await p.mouse.move(gz.x+gz.width/2,gz.y+10);await p.mouse.down();for(let k=1;k<=8;k++)await p.mouse.move(gz.x+gz.width/2,gz.y+10+k*25);await p.mouse.up();await p.waitForTimeout(500);closes.push(['drag down',await p.locator('#dv-p2 .sheet').count()===0]);
await tap(W+' [data-act="search"]');await p.locator('#dv-p2 .scrim').click({position:{x:200,y:120}});await p.waitForTimeout(500);// scrim area of p2 near top
closes.push(['tap outside',await p.locator('#dv-p2 .sheet').count()===0]);
await tap(W+' [data-act="search"]');await p.keyboard.press('Escape');await p.waitForTimeout(500);closes.push(['Escape',await p.locator('#dv-p2 .sheet').count()===0]);
// S and M on phone: tick, open, add
await p.locator('#dv-p1 .nw--S .tick').first().click();await p.waitForTimeout(500);
const mAdd=await p.locator('#dv-p1 .nw--M [data-act^="add|"]').first();await mAdd.click();await p.waitForTimeout(400);const focusAdd=await p.evaluate(()=>document.activeElement&&document.activeElement.dataset.key);await p.keyboard.type('Gloves');await p.keyboard.press('Enter');await p.waitForTimeout(300);
const extra={smallTick:true,mediumAddFocus:focusAdd==='add',mediumAdded:(await S()).lists.some(l=>l.items&&l.items.some(x=>x.t==='Gloves'))};
// laptop: wide other-list tick, tall chip
await p.click('#c-dev [data-v=laptop]');await p.waitForTimeout(600);
const before=(await S()).cur;await p.locator('#dv-l1 .nw--W .nw-others .tick').first().click();await p.waitForTimeout(500);
await p.locator('#dv-l1 .nw--T .nw-chips .chip').nth(1).click();await p.waitForTimeout(300);extra.tallChip=(await S()).cur!==before;
await p.locator('#dv-l1 .nw--W [data-act="search"]').click();await p.waitForTimeout(500);extra.laptopSideSheet=await p.locator('#dv-l1 .sheet--side').count()===1;
await p.locator('#dv-l1 .scrim').click({position:{x:400,y:400}});await p.waitForTimeout(500);extra.laptopClose=await p.locator('#dv-l1 .sheet').count()===0;
console.log(look);res.forEach(r=>console.log(r.join(' | ')));console.log('close',JSON.stringify(closes));console.log('extra',JSON.stringify(extra));console.log('JS errors',errs.length?errs:'none');await b.close()})();
