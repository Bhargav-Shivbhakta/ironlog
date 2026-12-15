const srv=require('./srv2.js');(async()=>{const {b,p,errs}=await srv({root:'/home/claude/ironlog',page:'design/widgets/grocery.html',viewport:{width:390,height:900},touch:true,wait:800});
await p.click('.widget--L .fieldbtn');await p.waitForTimeout(400);await p.click('.wsheet [data-act^="g.addc"]');await p.waitForTimeout(400);
console.log(await p.evaluate(()=>[document.querySelector('#ga-q')&&document.querySelector('#ga-q').value,UIg.q]));
await p.fill('#ga-q','paper towels');await p.waitForTimeout(400);
console.log(await p.evaluate(()=>[UIg.q,document.querySelector('#ga-res').innerHTML.slice(0,300)]),errs);await b.close()})();
