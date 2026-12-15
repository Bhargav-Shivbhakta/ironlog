const srv=require('/home/claude/ironlog/tools/test/srv.js');
(async()=>{const {b,p,errs}=await srv({page:'design/directions.html',viewport:{width:1440,height:900}});
await p.screenshot({path:__dirname+'/ref-dir.png',fullPage:true});
const r=await srv({page:'design/today-mockup.html',viewport:{width:1440,height:900}});
const el=await r.p.$('.cat-row:nth-child(14)');await el.scrollIntoViewIfNeeded();await el.screenshot({path:__dirname+'/ref-notes.png'});
await b.close();await r.b.close()})();
