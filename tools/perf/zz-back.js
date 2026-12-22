const srv=require('../test/srv.js'),fs=require('fs');
(async()=>{const out=process.env.CI_SHOTS;fs.mkdirSync(out,{recursive:true});
const {b,p,errs}=await srv({page:'app/index.html',viewport:{width:390,height:844},touch:true,wait:6000});
const c=async(s)=>{await p.locator(s).first().click();await p.waitForTimeout(1500);};
await c('[data-act="hn.me"]:visible');await c('button:has-text("Turn on Switch person"):visible');await p.waitForTimeout(2000);
await c('[data-act="hn.me"]:visible');await c('button:has-text("Switch person"):visible');await c('[data-act="p.them"]');await p.waitForTimeout(4000);
await c('[data-act="view.back"]');await p.waitForTimeout(4000);
console.log(p.url(),await p.evaluate(()=>[location.hash,!!document.querySelector('.view-bar'),(document.querySelector('.p-greet')||{}).textContent,document.querySelectorAll('.tpage').length].join(' | ')),errs.join('|'));
await p.screenshot({path:out+'/back.png'});await b.close();})().catch(e=>{console.log(e.message);process.exit(1)});
