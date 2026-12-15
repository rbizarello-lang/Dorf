// Diagnóstico separado. A instrumentação interfere no tempo e não participa das médias A/B.
import { launch } from '../../browser.mjs';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
assert.equal(process.env.DORF_GPU_REAL,'1');
const browser=await launch(['--ignore-gpu-blocklist']);
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const session=await page.context().newCDPSession(page);
  await session.send('Profiler.enable');
  await page.addInitScript(()=>{
    window.events=[];
    for(const [obj,names] of [[GPUDevice.prototype,['createRenderPipeline','createRenderPipelineAsync','createShaderModule','createBuffer']],[GPUQueue.prototype,['submit','writeBuffer']]]) for(const name of names){
      const orig=obj[name];
      obj[name]=function(...args){
        const t=performance.now();
        const result=orig.apply(this,args);
        const ms=performance.now()-t;
        if(ms>1||name.startsWith('createRender')||name.startsWith('createShader'))window.events.push({name,ms,t,label:args[0]?.label});
        return result;
      };
    }
  });
  const params='?stress=300&mode=zen&theme=holanda&time=day&seed=42&segue=0&quality=high&leitura=claro&blocos=justos&mesa=clara&jardins=vivos&agua=indexada';
  await page.goto(pathToFileURL('../../Retalhos-Jardins/jogo.html').href+params);
  await page.waitForFunction(()=>window.__load&&window.__stats?.tiles===301&&!document.getElementById('boot')&&!window.__visualState().settling,null,{timeout:120000});
  assert.match(await page.evaluate(()=>window.__stats.gpu),/RTX 3060/);
  await page.evaluate(()=>window.__goto(0,0,30,0,0,0.55));
  await page.waitForTimeout(3500);
  const measurements=[];
  for(const zoom of [7,30,7]){
    await session.send('Profiler.start');
    const data=await page.evaluate(async zoom=>{
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      await raf();
      window.events=[];
      let prev=await raf();
      const start=prev,delta=[];
      window.__goto(0,0,zoom,0,0,0.55);
      do{
        const now=await raf();
        delta.push(now-prev);prev=now;
      }while(prev-start<2100);
      return {delta,events:window.events.map(e=>({...e,t:e.t-start})),trees:window.__visualState().trees};
    },zoom);
    const {profile}=await session.send('Profiler.stop');
    const nodes=new Map(profile.nodes.map(n=>[n.id,n]));
    const parent=new Map();
    for(const node of profile.nodes)for(const child of node.children??[])parent.set(child,node.id);
    const sums=new Map();
    for(let i=0;i<profile.samples.length;i++){
      let id=profile.samples[i];const names=[];
      while(id&&names.length<9){
        const frame=nodes.get(id).callFrame;
        names.push(frame.functionName||'@'+frame.columnNumber); id=parent.get(id);
      }
      const key=names.join(' ← ');
      sums.set(key,(sums.get(key)??0)+profile.timeDeltas[i]/1000);
    }
    const top=[...sums].sort((a,b)=>b[1]-a[1]).slice(0,20);
    measurements.push({zoom,...data,top});
    console.log('Zoom',zoom,'pior',Math.max(...data.delta),'eventos',data.events.length,top.slice(0,3));
  }
  await writeFile('.cache/fps3060/transicao.json',JSON.stringify({measurements,errors},null,2));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
