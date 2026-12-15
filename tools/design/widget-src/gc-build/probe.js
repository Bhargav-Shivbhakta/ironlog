const srv=require('./srv2.js');(async()=>{const {b,p,errs}=await srv({root:'/home/claude/ironlog',page:'design/widgets/'+process.argv[2],viewport:{width:1440,height:900},wait:800});
await p.evaluate(()=>{try{localStorage.clear()}catch(e){}});await p.reload();await p.waitForTimeout(600);
const r=await p.evaluate(process.argv[3]);console.log(JSON.stringify(r,null,1));console.log('errs',errs);await b.close()})();
