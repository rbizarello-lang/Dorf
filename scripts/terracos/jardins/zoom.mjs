// Zoom na RTX. A marcação interna de compilação só é ligada nas rodadas de diagnóstico.
import {launch} from '../../browser.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const dir='.cache/zoom';
await mkdir(dir,{recursive:true});
const [order='ABBA',test='holanda',mode='normal',amount='300',q='high']=process.argv.slice(2);
const trace=mode==='perfil', gl=mode==='gl', free=mode==='livre', early=mode==='cedo';
const device=()=>execFileSync('nvidia-smi',['--query-gpu=name,driver_version,utilization.gpu,temperature.gpu,clocks.gr','--format=csv,noheader'],{encoding:'utf8'}).trim();
assert.equal(process.env.DORF_GPU_REAL,'1');
const hash=b=>createHash('sha256').update(b).digest('hex');
let expected;
for (const [i,k] of [...order].entries()) {
  const name=[mode,test,q,amount,order,i+1,k].join('-');
  let file=k==='A'?'../../Retalhos-FPS-3060/jogo.html':dir+'/Retalhos-Zoom/jogo.html';
  const text=await readFile(file,'utf8');
  if(trace){
    const s=text.replace(/let (\w+)=this\._createNodeBuilder\((\w+),\2\.material\);try\{\1\.build\(\)\}catch/,(_,b,r)=>
      'let '+b+'=this._createNodeBuilder('+r+','+r+'.material);try{const ro='+r+',now=performance.now();'+b+'.build();(window.comp??=[]).push({at:now,ms:performance.now()-now,id:ro.object.id,kit:ro.object.name,m:ro.material.id,kind:ro.material.type,count:ro.object.count,attrs:Object.keys(ro.geometry.attributes).join()})}catch')
      .replace('this.post?this.post.pipeline.render()', '(()=>{for(const map of [this.pools,this.midPools,this.closePools])for(let [key,p]of map)p.mesh.name=(typeof key==="string"?key:(map===this.midPools?"mid/":"close/")+p.tag)})(),this.post?this.post.pipeline.render()');
    assert(s.includes('window.comp??=')&&s.includes('mid/'));
    file=dir+'/perfil.html';
    await writeFile(file,s);
  }
  const params='?stress='+amount+'&mode=zen&theme='+test+'&time=day&seed=42&segue=0&quality='+q+'&leitura=claro&blocos=justos&mesa=clara&jardins=vivos&agua=indexada'+(gl?'&webgl':'')+(k==='B'?'&preparo=zoom':'');
  const before=device();
  const b=await launch(['--ignore-gpu-blocklist',...(free?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]);
  const errors=[];
  try{
    const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'&&!/net::ERR_|favicon|fonts\.g/.test(m.text()))errors.push(m.text())});
    await p.addInitScript(()=>{
      window.ticks=[];
      const f=t=>{window.ticks.push(t);if(!window.booted&&window.__stats?.tiles&&!document.getElementById('boot'))window.booted=performance.now();requestAnimationFrame(f)};
      requestAnimationFrame(f);
    });
    console.log('Início',name,new Date().toISOString());
    await p.goto(pathToFileURL(file).href+params,{timeout:100000});
    await p.waitForFunction(([n,early])=>window.booted&&window.__stats.tiles===n+1&&(early||!window.__visualState().settling),[+amount,early],{timeout:120000});
    const board=hash(JSON.stringify(await p.evaluate(()=>window.__tiles())));
    expected??=board;assert.equal(board,expected);
    const data=await p.evaluate(async trace=>{
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const shots=[];
      for(const zoom of [30,7,30,7]){
        await next();
        const t=await next();let now=t;
        const frames=[];
        window.__goto(0,0,zoom,0,0,0.55);
        do{const last=now;now=await next();frames.push(now-last)}while(now-t<(shots.length?2200:3200));
        shots.push({zoom,t,frames,peak:Math.max(...frames),view:window.__visualState(),stats:window.__stats});
      }
      return {boot:window.booted,load:window.__load,shots,ticks:window.ticks,comp:trace?window.comp:undefined};
    },trace);
    console.log(name,'abertura',Math.round(data.boot),'picos',data.shots.map(r=>Math.round(r.peak)),errors.slice(0,2));
    await writeFile(dir+'/'+name+'.json',JSON.stringify({name,params,sha:hash(text),chrome:b.version(),board,errors,before,after:device(),...data}));
    assert.deepEqual(errors,[]);
    for(const s of data.shots){
      assert.match(s.stats.gpu,/RTX 3060/);
      assert.equal(s.view.backend,gl?'webgl2':'webgpu');
      assert.equal(s.view.quality,q);
      assert.equal(s.view.pose.at[3],s.zoom);
      assert.equal(s.view.trees.far,s.zoom===30);
      assert.equal(s.stats.pace,0);
      assert.equal(s.view.buffer.w,1920);assert.equal(s.view.buffer.h,1080);assert.equal(s.view.buffer.res,1);
    }
  }finally{await b.close()}
}
