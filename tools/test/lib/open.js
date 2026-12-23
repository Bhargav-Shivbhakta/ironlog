// Opens a page at a width in a look (+ device switch, + Larger text). Looks are applied through whatever the page offers:
// the Look control (#c-look [data-v]), the data-look attribute on <html>, or ?look= / #look= in the address.
const srv=require('../srv');
const cur=p=>p.evaluate(()=>document.documentElement.getAttribute('data-look'));
async function apply(p,o){
 if(o.look&&o.look!=='-'){if(await p.$('#c-look [data-v='+o.look+']'))await p.click('#c-look [data-v='+o.look+']');else await p.evaluate(l=>document.documentElement.setAttribute('data-look',l),o.look);await p.waitForTimeout(300)}
 const dev=o.W<=700?'phone':o.W<=1100?'tablet':'laptop';if(await p.$('#c-dev [data-v='+dev+']')){await p.click('#c-dev [data-v='+dev+']');await p.waitForTimeout(300)}
 if(process.env.THEME){await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),process.env.THEME);await p.waitForTimeout(150)}          // THEME=dark: the whole page in the dark scope
 if(o.larger)await p.evaluate(()=>document.documentElement.setAttribute('data-text-size','large'));
 await p.mouse.move(0,0);await p.waitForFunction(()=>document.getAnimations().filter(a=>a.effect&&a.effect.getComputedTiming().iterations!==Infinity).length===0,null,{timeout:3000}).catch(()=>{});await p.waitForTimeout(150)}
async function inject(p){await p.evaluate(require('./inpage'))}
async function open(o){const r=await srv({page:o.page,viewport:{width:o.W,height:900},touch:o.W<=700,wait:1200});const p=r.p;
 // a console error is not a JS error here (stubbed network); only uncaught exceptions count
 r.apply=async()=>{await apply(p,o);await inject(p);if(o.look&&o.look!=='-'&&await cur(p)!==o.look)r.errs.push('look "'+o.look+'" not applied (data-look="'+await cur(p)+'")')};
 r.reload=async()=>{await p.reload();await p.waitForTimeout(1200);await r.apply()};
 if(o.look&&o.look!=='-'&&!(await p.$('#c-look'))&&!(await p.evaluate(()=>document.documentElement.hasAttribute('data-look')))){ // address-driven look
  await p.goto('http://hub.test/'+o.page+(o.page.includes('?')?'&':'?')+'look='+o.look);await p.waitForTimeout(1200)}
 await r.apply();return r}
// does the page offer looks at all?
async function supportsLooks(page){const {b,p}=await srv({page,viewport:{width:1440,height:900},wait:600});const v=await p.evaluate(()=>!!document.querySelector('#c-look')||document.documentElement.hasAttribute('data-look'));await b.close();return v}
module.exports={open,supportsLooks};
