const srv=require('./srv2.js');(async()=>{const {b,p,errs}=await srv({root:'/home/claude/ironlog',page:'design/widgets/grocery.html',viewport:{width:390,height:900},wait:800});
await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(600);
for(const pre of [false,true]){
if(pre){await p.evaluate(()=>{A['g.plan']&&0;toast('Shopping next week',true)});}
await p.evaluate(()=>A['g.list']());await p.waitForTimeout(600);
const g=await p.$('.wsheet .sheet-grab');const bb=await g.boundingBox();const hit=await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&e.className},[bb.x+bb.width/2,bb.y+2]);
await p.mouse.move(bb.x+bb.width/2,bb.y+2);await p.mouse.down();await p.mouse.move(bb.x+bb.width/2,bb.y+80,{steps:5});await p.mouse.move(bb.x+bb.width/2,bb.y+200,{steps:5});await p.mouse.up();await p.waitForTimeout(600);
console.log('pretoast',pre,'hit',hit,'bb',Math.round(bb.y),'open after',await p.evaluate(()=>!!document.querySelector('.wsheet')));
await p.evaluate(()=>{if(document.querySelector('.wsheet'))A['sheet.close']()});await p.waitForTimeout(500)}
console.log(errs);await b.close()})();
