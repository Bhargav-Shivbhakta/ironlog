// node shot.js <app> <dev> <look> <width> <out> [actions json]
const srv=require('./srv2.js');(async()=>{
const [app,dev,look,w,out,acts]=process.argv.slice(2);
const {b,p,errs}=await srv({page:'design/widgets/'+app+'.html?dev='+dev+'&look='+look,viewport:{width:+w,height:+(process.env.H||900)},dsf:2,root:'/home/claude/ironlog',touch:+w<=700,wait:800});
await p.evaluate(()=>{try{localStorage.clear()}catch(e){}});await p.reload();await p.waitForTimeout(700);
await p.addStyleTag({content:'.ctl{position:static!important}'});
for(const a of JSON.parse(acts||'[]')){ if(a.click){await p.click(a.click,{timeout:3000})} if(a.fill){await p.fill(a.fill[0],a.fill[1])} if(a.wait)await p.waitForTimeout(a.wait); if(a.scroll){await p.evaluate(s=>{const e=document.querySelector(s[0]);e.scrollTop=s[1]},a.scroll)} }
await p.waitForTimeout(600);
const tgt=process.env.VP?null:(dev==='phone'?await p.$('#device'):await p.$('.board'));
if(out.endsWith('-full.png'))await p.screenshot({path:out,fullPage:true});else if(tgt)await tgt.screenshot({path:out});else await p.screenshot({path:out});
const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
console.log(out.split('/').pop(),'errors:',errs.length?errs:'none','scrollWidth',sw);await b.close()})();
