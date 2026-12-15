const L=require('./lib.js');(async()=>{const {b,p}=await L('design/widgets/skin.html',{look:'precision',dev:'phone',w:390,dpr:1});
const l=p.locator('#f .widget--L [data-act="sheet|tonight"]');await l.scrollIntoViewIfNeeded();await l.click();await p.waitForTimeout(600);
const h=await p.locator('#f .wsheet .sheet-head').boundingBox();console.log('head',h, await p.evaluate(()=>[innerHeight,scrollY]));
const el=await p.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return e&&e.className},{x:h.x+h.width/2,y:h.y+10});console.log('hit',el);
await b.close()})();
