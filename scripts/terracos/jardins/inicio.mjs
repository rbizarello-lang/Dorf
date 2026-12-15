// Carga a frio em páginas e processos isolados. Os relógios de diagnóstico só entram com perfil.
import { launch } from '../../browser.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const flow=process.env.DORF_FLUXO==='1';
const dir=flow?'.cache/fluxo':'.cache/inicio';
await mkdir(dir,{recursive:true});
const [order='ABBA',mode='normal',count='300',theme='holanda']=process.argv.slice(2);
const trace=mode==='perfil',gl=mode==='gl',small=mode==='jogar';
if(small) assert.equal(count,'12');
const sha=s=>createHash('sha256').update(s).digest('hex');
const dev=()=>execFileSync('nvidia-smi',['--query-gpu=name,driver_version,utilization.gpu,temperature.gpu,clocks.gr','--format=csv,noheader'],{encoding:'utf8'}).trim();
assert.equal(process.env.DORF_GPU_REAL,'1');
let board;
for(const [i,k] of [...order].entries()){
  const name=[mode,theme,count,order,i+1,k].join('-');
  const file=flow?(k==='A'?'../../Retalhos-Inicio/jogo.html':dir+'/Retalhos-Fluxo/jogo.html'):
    k==='A'?'../../Retalhos-Zoom/jogo.html':dir+'/Retalhos-Inicio/jogo.html';
  const hash=sha(await readFile(file));
  const query=small ? (await readFile(file.replace('jogo.html','Jogar.html'),'utf8')).match(/url=jogo.html(\?[^"]+)/)[1].replaceAll('&amp;','&') :
    '?stress='+count+'&mode=zen&theme='+theme+'&seed=42&quality=high&segue=0&time=day&blocos=justos&mesa=clara&leitura=claro&jardins=vivos&agua=indexada&preparo=zoom'+(gl?'&webgl':'');
  const before=dev(), errors=[];
  const browser=await launch(['--ignore-gpu-blocklist']);
  try {
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_|favicon|fonts\.g/.test(m.text()))errors.push(m.text())});
    await page.addInitScript(trace=>{
      const log=window.timings={raf:[],wall:[],tasks:[],events:[],boot:0,done:0};
      const now=()=>performance.now();
      const event=(...v)=>log.events.push([Math.round(now()),...v]);
      new PerformanceObserver(list=>{for(const e of list.getEntries())log.tasks.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true});
      const raf=requestAnimationFrame.bind(window);
      const frame=t=>{
        log.raf.push(t);log.wall.push(now());
        const boot=document.getElementById('boot');
        if(!log.done&&boot?.classList.contains('done'))log.done=now();
        if(!log.boot&&window.__stats?.tiles&&!boot)log.boot=now();
        raf(frame);
      };
      raf(frame);
      if(!trace) return;
      window.requestAnimationFrame=f=>raf(t=>{const start=now();f(t);if(now()-start>25)event('raf',Math.round(start),Math.round(now()-start),f.name)});
      const counts={};
      for(const [type,names] of [[GPUDevice,['createShaderModule','createRenderPipeline','createRenderPipelineAsync']],[GPUQueue,['submit']],[GPUCanvasContext,['getCurrentTexture']]])for(const n of names){
        const orig=type.prototype[n];
        type.prototype[n]=function(...args){
          const start=now(),r=orig.apply(this,args);
          counts[n]=(counts[n]||0)+1;
          if(now()-start>8)event(n,Math.round(now()-start));
          if(n==='submit'&&counts[n]<=100){
            const id=counts[n];
            event('submit',id,counts.createShaderModule,counts.createRenderPipeline);
            this.onSubmittedWorkDone().then(()=>event('gpu',id));
          }
          return r;
        };
      }
    },trace);
    console.log('Início',name,new Date().toISOString());
    await page.goto(pathToFileURL(file).href+query,{timeout:120000});
    await page.waitForFunction(([n,menu])=>window.timings.boot&&window.__stats.tiles===n+1&&(menu?
      window.__visualState().pose.at[3]===3.15 && performance.now()-window.timings.boot>5000:!window.__visualState().settling),[+count,small],{timeout:90000});
    const key=sha(JSON.stringify(await page.evaluate(()=>window.__tiles())));
    board??=key; assert.equal(board,key);
    const data=await page.evaluate(async menu=>{
      const shots=[],next=()=>new Promise(r=>requestAnimationFrame(r));
      for(const zoom of menu?[3.15]:[30,7,30,7]){
        await next();
        const t=await next(); let at=t;
        const frames=[];
        if(!menu) window.__goto(0,0,zoom,0,0,0.55);
        do {const prev=at;at=await next();frames.push(at-prev)}while(at-t<(shots.length?2200:3200));
        shots.push({zoom,t,frames,view:window.__visualState(),stats:window.__stats});
      }
      return {...window.timings,shots,load:window.__load};
    },small);
    const {raf,boot,shots}=data;
    const ready=raf.find((t,i)=>t>=boot&&raf.at(-1)>=t+1000&&raf.slice(i+1).every((end,j)=>raf[i+j]>=t+1000||end-raf[i+j]<50));
    const early=raf.slice(1).map((t,i)=>raf[i]<shots[0].t&&raf[i+1]>=boot?t-raf[i]:0);
    console.log(name,'abertura/fluidez/pico/zoom',...[boot,ready,Math.max(...early),Math.max(...(shots[1]??shots[0]).frames)].map(Math.round),errors.length);
    await writeFile(dir+'/'+name+'.json',JSON.stringify({name,query,hash,board,chrome:browser.version(),errors,before,after:dev(),ready,...data}));
    assert.deepEqual(errors,[]);
    for(const s of shots){
      assert.match(s.stats.gpu,/RTX 3060/);
      assert.equal(s.view.backend,gl?'webgl2':'webgpu');
      assert.equal(s.view.quality,'high');
      assert.equal(s.view.buffer.w,1920);assert.equal(s.view.buffer.h,1080);assert.equal(s.view.buffer.res,1);
      assert.equal(s.view.pose.at[3],s.zoom);
      assert.equal(s.view.trees.far,s.zoom===30);
      if(!small)assert.equal(s.stats.pace,0);
    }
  }finally{await browser.close()}
}
