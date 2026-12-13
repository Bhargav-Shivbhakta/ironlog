// Regression check (SEC-001): #app= and openAppFrame only accept this site's own app pages.
const srv=require('./srv');(async()=>{let fails=0;
const cases=[['apps%2Fdiet.html',true],['gym%2Findex.html',true],['javascript%3Awindow.__pwned%3D1',false],['https%3A%2F%2Fevil.example%2Fx.html',false],['data%3Atext%2Fhtml%2C%3Cscript%3Eparent.__pwned%3D1%3C%2Fscript%3E',false],['..%2F..%2Fother%2Fapps%2Fx.html',false]];
for(const [h,ok] of cases){const {b,p,errs}=await srv({page:'index.html#app='+h,viewport:{width:1440,height:900},wait:2500});
 await p.evaluate(()=>{const x=[...document.querySelectorAll('button,div,[role=button]')].find(e=>/^\s*B?\s*Bhargav\s*$/.test(e.textContent)&&e.children.length<4);x&&x.click()});await p.waitForTimeout(2000);
 const r=await p.evaluate(()=>({src:(document.getElementById('app-frame-iframe')||{}).src||'',pwned:!!window.__pwned}));
 const opened=/\/(apps\/diet\.html|gym\/index\.html)/.test(r.src);
 const pass=ok?opened&&!r.pwned:!opened&&!r.pwned&&!/evil|javascript|data:/.test(r.src);if(!pass)fails++;
 console.log(pass?'PASS':'FAIL',decodeURIComponent(h).slice(0,40),'| frame:',r.src.slice(0,60)||'(none)','| ran code:',r.pwned);await b.close()}
console.log(fails?fails+' failed':'all passed');process.exit(fails?1:0)})();
