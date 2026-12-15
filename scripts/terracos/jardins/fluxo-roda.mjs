// Uma aproximação pela roda, com a interpolação da partida. Complementa a troca direta do teste ABBA.
import {launch} from '../../browser.mjs';
import {pathToFileURL} from 'node:url';
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root='.cache/fluxo/Retalhos-Fluxo/';
assert.equal(process.env.DORF_GPU_REAL,'1');
const sha=text=>createHash('sha256').update(text).digest('hex');
const query=JSON.parse(readFileSync('.cache/fluxo/normal-holanda-300-ABBA-1-A.json')).query;
const rows=[];
for (const k of ['A','B']){
  const b=await launch(['--ignore-gpu-blocklist']);
  const file=k==='A'?'../../Retalhos-Inicio/jogo.html':root+'jogo.html';
  try{
    const page=await b.newPage({viewport:{width:1920,height:1080}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(file).href+query);
    await page.waitForFunction(()=>window.__stats?.tiles===301&&!document.getElementById('boot')&&!window.__visualState().settling,null,{timeout:120000});
    const board=sha(JSON.stringify(await page.evaluate(()=>window.__tiles())));
    await page.evaluate(()=>window.__goto(0,0,30,0,0,0.55));
    await page.mouse.move(960,540);
    await page.waitForTimeout(3200);
    await page.evaluate(()=>{
      const r=window.wheelLog={frames:[],start:0,last:0};
      const tick=t=>{
        if(r.start) r.frames.push(t-r.last);
        r.last=t;
        if(!r.start||t-r.start<2200)requestAnimationFrame(tick);
        else r.done=true;
      };
      addEventListener('wheel',()=>r.start=performance.now(),{once:true,capture:true});
      requestAnimationFrame(tick);
    });
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await page.mouse.wheel(0,-970);
    await page.waitForFunction(()=>window.wheelLog.done);
    const row=await page.evaluate(()=>({frames:window.wheelLog.frames,state:window.__visualState(),stats:window.__stats}));
    assert(Math.abs(row.state.pose.at[3]-7)<0.1);
    assert.match(row.stats.gpu,/RTX 3060/);
    assert.equal(row.state.backend,'webgpu');assert.equal(row.state.quality,'high');
    assert.deepEqual(errors,[]);
    const f=row.frames,peak=Math.max(...f),fps=f.length*1000/f.reduce((s,x)=>s+x,0);
    console.log(k,peak,fps,row.state.pose.at[3]);
    rows.push({k,hash:sha(readFileSync(file)),board,...row,peak,fps});
  }finally{await b.close()}
}
assert.equal(rows[0].board,rows[1].board);
writeFileSync(root+'roda.json',JSON.stringify(rows));
