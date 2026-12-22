const {open}=require('../../tools/test/lib/open'),contrast=require('../../tools/test/lib/contrast');
(async()=>{const r=await open({page:'app/budget/index.html',look:'daylight',W:390,larger:true});await r.apply();const p=r.p;
console.log(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.lt h1,.sky,.shell,.c-topbar,.appbar-small,.c-topbar h2')].map(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return [e.tagName,e.className,Math.round(b.y),Math.round(b.height),s.color,s.opacity,s.fontSize,(e.textContent||'').slice(0,12)]}))));
await p.screenshot({path:'/tmp/probe/ui.png'});console.log((await contrast(p)).fails);await r.b.close()})();
