// Rodar no clone ao lado das duas entregas. Um navegador por rodada e uma só página de cada vez.
import { launch } from '../../browser.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import os from 'node:os';

const out = '.cache/fps3060';
await mkdir(out,{recursive:true});
const paths = { A:'../../Retalhos-Mesa/jogo.html', B:'../../Retalhos-Jardins/jogo.html', C:out+'/ensaio.html' };
const scenes = {
  alta:['holanda','high','classico','day'],
  ultra:['holanda','ultra','classico','day'],
  relevo:['novainglaterra','high','relevo','day'],
  noite:['capadocia','high','classico','night'],
};
const state = () => execFileSync('nvidia-smi',['--query-gpu=name,driver_version,utilization.gpu,temperature.gpu,clocks.gr,memory.used,memory.total','--format=csv,noheader'],{encoding:'utf8'}).trim();
const order = process.argv[2] || 'ABBA';
const keys = process.argv.length>3 ? process.argv.slice(3) : ['alta','ultra','relevo'];
assert.equal(process.env.DORF_GPU_REAL,'1');
for (const key of keys) {
  const [theme,level,mode,time] = scenes[key];
  for (const [i,edition] of [...order].entries()) {
    const name = [key,order,i+1,edition].join('-');
    const file = paths[edition], sha = createHash('sha256').update(await readFile(file)).digest('hex');
    const params = new URLSearchParams({theme,time,mode,quality:level,benchlevel:level,bench:mode,mesa:'clara',blocos:'justos',leitura:'claro',segue:'0'});
    if(edition!=='A'){params.set('jardins','vivos');params.set('agua','indexada')}
    const url = pathToFileURL(file).href+'?'+params;
    const start = new Date().toISOString();
    const before = state();
    const browser = await launch(['--ignore-gpu-blocklist']);
    const errors = [];
    try {
      const page = await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('console',m=>{if(m.type()==='error' && !/net::ERR_|favicon|fonts\.g/.test(m.text()))errors.push(m.text())});
      console.log(name,'início',start,before);
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
      await page.waitForFunction(()=>window.__bench?.done,null,{timeout:150000,polling:500});
      const {bench,stats,visual,coarse}=await page.evaluate(()=>({bench:window.__bench,stats:window.__stats,visual:window.__visualState(),coarse:matchMedia('(pointer:coarse)').matches}));
      const after = state();
      const data = {name,edition,sha,start,params:String(params),cpu:os.cpus()[0].model,chrome:browser.version(),before,after,stats,visual,bench,coarse,errors};
      await writeFile(out+'/'+name+'.json',JSON.stringify(data));
      const [r]=bench.rows;
      console.log(name,stats.gpu,visual.backend,r.res,r.quality,'FPS',r.meanFps,'1% low',r.low1Fps,'GPU',r.gpuMeanMs,'CPU',r.cpuMs,'pior',r.worstMs,'ms',errors);
      assert.equal(bench.rows.length,1);
      assert.match(stats.gpu,/RTX 3060/);
      assert.equal(visual.backend,'webgpu');
      assert.equal(stats.quality,level);
      assert.equal(r.res,'1920x1080');
      assert.equal(coarse,false);
      assert.deepEqual(errors,[]);
    } finally { await browser.close() }
  }
}
