const srv=require('/home/claude/ironlog/tools/test/srv.js');
(async()=>{const {b,p}=await srv({page:'design/widgets/diet.html?dev=laptop',viewport:{width:1440,height:1000},wait:1500});
async function click(sel){const el=await p.$(sel);await el.evaluate(e=>e.scrollIntoView({block:e.closest('#layer')?'nearest':'center',behavior:'instant'}));await p.waitForTimeout(200);const bb=await el.boundingBox();const hit=await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);const a=e&&e.closest('[data-act]');return a?a.getAttribute('data-act'):(e&&e.className)},[bb.x+bb.width/2,bb.y+bb.height/2]);console.log(sel,'->',hit,Math.round(bb.y));await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);await p.waitForTimeout(450)}
await click('#grid .widget--L .dw-mrow .t');await click('#layer [data-act="m.qty|0|1"]');await click('#layer [data-act="m.port|1"]');
console.log(await p.$eval('#layer .stepper output',e=>e.textContent));await b.close()})();
