// Screenshot any page of the repo, offline.
// node tools/test/shot.js <page> <width> <out.png> [profileButtonText]
// e.g. node tools/test/shot.js apps/diet.html 390 diet-phone.png
const srv=require('./srv');(async()=>{const [page,w,out,who]=process.argv.slice(2);const W=+w||1440;
const {b,p,errs}=await srv({page,viewport:{width:W,height:900},touch:W<=700});
if(who)await p.evaluate(n=>{const x=[...document.querySelectorAll('button,div,[role=button]')].find(e=>e.textContent.trim().endsWith(n)&&e.children.length<4);x&&x.click()},who);
await p.waitForTimeout(1500);await p.screenshot({path:out||'shot.png',fullPage:true});
console.log('saved',out||'shot.png','errors:',errs.length?errs:'none');await b.close()})();
