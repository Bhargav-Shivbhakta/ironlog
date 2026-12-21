#!/usr/bin/env node
// One check for every page: node tools/test/ui-check.js <page.html> [--looks precision,almanac,daylight] [--widths 390,1440] [--larger] [--jobs jobs.json] [--no-toast] [--max 10]
// Needs NODE_PATH=$(npm root -g) (playwright, pngjs). Exit code 1 when anything FAILs. See tools/test/README.md.
const fs=require('fs');const {open,supportsLooks}=require('./lib/open');const R=require('./lib/rules');const contrast=require('./lib/contrast');const toast=require('./lib/toast');const runJobs=require('./lib/jobs');
const argv=process.argv.slice(2);const flag=n=>argv.includes('--'+n);const val=n=>{const i=argv.indexOf('--'+n);return i>=0?argv[i+1]:null};
const valued=new Set(['looks','widths','jobs','max']);const page=argv.find((a,i)=>!a.startsWith('--')&&!valued.has((argv[i-1]||'').slice(2)));
if(!page){console.log('usage: node tools/test/ui-check.js <page.html> [--looks a,b] [--widths 390,1440] [--larger] [--jobs file.json] [--no-toast]');process.exit(2)}
const MAX=+val('max')||10;const widths=(val('widths')||'390,1440').split(',').map(Number);
(async()=>{let looks=val('looks')?val('looks').split(','):(await supportsLooks(page))?['precision','almanac','daylight']:['-'];
 const jobs=val('jobs')?JSON.parse(fs.readFileSync(val('jobs'),'utf8')):null;let nFail=0,nWarn=0,first=true;
 for(const look of looks)for(const W of widths)for(const larger of flag('larger')?[false,true]:[false]){
  const label=(look==='-'?'page':look)+' '+W+(larger?' +Larger':'');const r=await open({page,look,W,larger});const p=r.p;const line=[],detail=[];
  const add=(name,res)=>{if(res.na){line.push(name+':n/a');return}const f=res.fails||[],w=res.warns||[];const tot=res.total!=null?'/'+res.total:'';
   line.push(name+':'+(f.length?'FAIL('+f.length+tot+')':w.length?'WARN('+w.length+')':'PASS'+(tot?'('+res.total+')':'')));nFail+=f.length?1:0;nWarn+=w.length?1:0;
   f.slice(0,MAX).forEach(x=>detail.push('  FAIL '+name+': '+x));if(f.length>MAX)detail.push('  ... '+(f.length-MAX)+' more '+name);w.slice(0,MAX).forEach(x=>detail.push('  warn '+name+': '+x))};
  try{
   add('overlap',await R.overlap(p));add('text13',await R.text13(p));add('targets',await R.targets(p));add('scroll',await R.scroll(p));add('tabbar',await R.tabbar(p,W));
   add('contrast',await contrast(p));
   if(!flag('no-toast')){add('toast',await toast(p,{timing:first}));first=false}
   if(jobs){const res=await runJobs(p,jobs,r.reload,toast.cover);const bad=res.filter(x=>!x.ok);add('jobs',{fails:bad.map(x=>x.name+': '+x.err),warns:[],total:res.length});const mx=d=>Math.max(0,...res.filter(x=>x.daily===d).map(x=>x.taps));detail.push('  taps: real max daily '+mx(true)+' (limit 2), weekly '+mx(false)+' (limit 3), '+res.length+' jobs'+(process.env.V?'; '+res.map(x=>x.taps+'/'+x.declared).join(' '):''))}
  }catch(e){add('harness',{fails:[e.message.split('\n')[0]],warns:[]})}
  add('js',{fails:r.errs.map(String),warns:[]});await r.b.close();
  console.log([label+' | '+line.join(' '),...detail].join('\n'));
 }
 console.log(nFail?'RESULT: FAIL ('+nFail+' failing checks, '+nWarn+' warnings)':'RESULT: PASS ('+nWarn+' warnings)');process.exit(nFail?1:0)})();
