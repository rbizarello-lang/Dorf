// A medição de mapa carregado é separada da rodada de abertura em fps.mjs.
import { launch } from '../../browser.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const dir='.cache/fps3060';
await mkdir(dir,{recursive:true});
const A='../../Retalhos-Mesa/jogo.html', B='../../Retalhos-Jardins/jogo.html', C=dir+'/ensaio.html';
// Isola a ordem de uma única malha opaca, sem recompilar nem alterar os dois artefatos.
const html=await readFile(B,'utf8');
const target=/(this\.voidMesh=(\w+),\2\.position\.y=[^,]+,\2\.renderOrder=)-1(?=,\2\.receiveShadow=!0)/g;
assert.equal([...html.matchAll(target)].length,1);
await writeFile(C,html.replace(target,(_,prefix)=>prefix+'1'));
if(process.argv.includes('--montar')) process.exit(0);

const hash=value=>createHash('sha256').update(value).digest('hex');
const mean=arr=>arr.reduce((s,v)=>s+v,0)/arr.length;
const order=process.argv[2]||'ABCCBA';
const free=process.argv.includes('--livre');
const label=free?'livre':'normal';
const size=process.argv.includes('--curto')?60:300;
const state=()=>execFileSync('nvidia-smi',['--query-gpu=name,driver_version,utilization.gpu,temperature.gpu,clocks.gr,power.draw','--format=csv,noheader'],{encoding:'utf8'}).trim();
assert.equal(process.env.DORF_GPU_REAL,'1');
let expected;
for(const [i,edition] of [...order].entries()){
  const name=[label,size,order,i+1,edition].join('-');
  const file={A,B,C}[edition];
  const sha=hash(await readFile(file));
  const params='?stress='+size+'&mode=zen&theme=holanda&time=day&seed=42&segue=0&quality=high&leitura=claro&blocos=justos&mesa=clara&gpu'+(edition==='A'?'':'&jardins=vivos&agua=indexada');
  const before=state();
  const started=new Date().toISOString();
  const browser=await launch(['--ignore-gpu-blocklist',...(free?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]);
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_|favicon|fonts\.g/.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{
      window.gaps=[];window.slow=[];
      new PerformanceObserver(list=>{for(const e of list.getEntries())window.slow.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true});
      let prev=0;
      const frame=t=>{if(prev&&t-prev>50)window.gaps.push([prev,t-prev]);prev=t;requestAnimationFrame(frame)};
      requestAnimationFrame(frame);
    });
    console.log('Início',name,started);
    await page.goto(pathToFileURL(file).href+params,{timeout:120000});
    await page.waitForFunction(n=>window.__load&&window.__stats?.tiles===n+1&&!document.getElementById('boot')&&!window.__visualState().settling,size,{timeout:150000});
    const board=hash(JSON.stringify(await page.evaluate(()=>window.__tiles())));
    expected??=board;
    assert.equal(board,expected);
    const results=[];
    for(const [view,zoom] of [['mapa',30],['vila',7]]){
      const sample=await page.evaluate(async zoom=>{
        const start=performance.now();
        const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const orbit=async(seconds,measure)=>{
          const samples=[];
          const t0=await next();
          let prev=t0;
          const steps=window.__stats.steps;
          if(measure)window.__gpu();
          do{
            const now=await next();
            samples.push(now-prev);
            prev=now;
            const angle=0.55+0.45*Math.sin((now-t0)*2*Math.PI/(seconds*1000));
            window.__goto(0,0,zoom,0,0,angle);
          }while(prev-t0<seconds*1000);
          return {t0,prev,steps:window.__stats.steps-steps,samples};
        };
        window.__goto(0,0,zoom,0,0,0.55);
        const warm=await orbit(6,false);
        const capture=await orbit(12,true);
        return {start,warm,capture,gpu:window.__gpu(),visual:window.__visualState(),stats:window.__stats};
      },zoom);
      const {capture,gpu,visual,stats}=sample;
      const frames=[...capture.samples].sort((a,b)=>a-b);
      const fps=1000/mean(frames);
      const low=1000/mean(frames.slice(-Math.ceil(frames.length*0.01)));
      const scene=gpu.passes.find(p=>p.label.startsWith('cena '));
      const row={view,zoom,fps,low,p95:frames[Math.floor(.95*frames.length)],worst:frames.at(-1),gpuMs:mean(gpu.frames),sceneMs:scene?mean(scene.ms):null};
      console.log(name,view,'FPS',fps.toFixed(2),'1% low',low.toFixed(2),'GPU',row.gpuMs.toFixed(3),'cena',row.sceneMs?.toFixed(3),'pior',row.worst.toFixed(1),'quadros',capture.steps,frames.length);
      assert.equal(visual.backend,'webgpu');
      assert.equal(stats.quality,'high');
      assert.equal(stats.tiles,size+1);
      assert.match(stats.gpu,/RTX 3060/);
      assert(visual.buffer.w===1920&&visual.buffer.h===1080&&visual.buffer.res===1);
      // __stats só publica o contador em intervalos de meio segundo.
      assert.equal(stats.pace,0);
      assert(Math.abs(frames.length-capture.steps)<frames.length*0.10);
      assert(gpu.frames.length>10);
      results.push({...row,...sample});
    }
    const trace=await page.evaluate(()=>({gaps:window.gaps,slow:window.slow,load:window.__load}));
    const after=state();
    await writeFile(dir+'/'+name+'.json',JSON.stringify({name,sha,board,params,edition,started,chrome:browser.version(),before,after,trace,results,errors}));
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
