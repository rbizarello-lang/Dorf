// Mesma página e cena. Primeiro ensaio por bloco de chão e água. Com --campos, ambos
// usam o recorte do Extenso e só a divisão em lotes das tulipas muda.
import { launch } from '../../browser.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const [count='1000', order='ABBA'] = process.argv.slice(2);
assert(['300','600','1000'].includes(count) && /^[AB]+$/.test(order));
assert.equal(process.env.DORF_GPU_REAL,'1');
const green=process.argv.includes('--verdes');
const fields=green||process.argv.includes('--campos');
const theme=green ? process.env.TEMA || 'holanda' : 'holanda';
assert(['holanda','brasil','chamonix','capadocia','novainglaterra'].includes(theme));
const dir = green?'.cache/verdes/':fields?'.cache/campos/':'.cache/extenso/';
const html = await readFile(dir+(green?'Retalhos-Verdes':fields?'Retalhos-Campos':'Retalhos-Extenso')+'/jogo.html','utf8');
const sha = data => createHash('sha256').update(data).digest('hex');
const file = dir+'bancada.html';
// A referência fica apenas na cópia de medição. O perfil de animação começa após a última vista.
const needle = 'this.post?this.post.pipeline.render()';
assert.equal(html.split(needle).length,2);
await writeFile(file,html.replace(needle,'window.world??=this,'+needle));
// O jogo publica __stats a cada meio segundo. Descartar os dois intervalos incompletos
// evita atribuir à amostra os quadros desenhados antes de começar a cronometrar.
function fpsOf(frames) {
  const first=frames.findIndex(f=>f.steps!==frames[0].steps);
  const last=frames.findIndex(f=>f.steps===frames.at(-1).steps);
  assert(first>=0 && last>first,'Poucas atualizações das estatísticas do jogo');
  const ms=frames.slice(first+1,last+1).reduce((s,f)=>s+f.dt,0);
  return (frames[last].steps-frames[first].steps)*1000/ms;
}
const tag=green?theme+'-':'';
const raw=dir+tag+'medidas-'+count+'-'+order+'.json';
const replay=process.argv.includes('--resumir');
const rows=replay?JSON.parse(await readFile(raw,'utf8')):[];
const load=()=>execFileSync('nvidia-smi',['--query-gpu=name,utilization.gpu,memory.used,temperature.gpu','--format=csv,noheader'],{encoding:'utf8'}).trim();
for (const k of replay?'':order) {
  const before=load();
  console.log('Antes de abrir',k,before);
  const browser=await launch(['--ignore-gpu-blocklist']);
  try {
    const errors=[];
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_|favicon/.test(m.text()))errors.push(m.text())});
    const query='?stress='+count+'&mode=zen&theme='+theme+'&seed=42&quality=high&segue=0&time=day&mesa=clara&leitura=claro&jardins=vivos&agua=indexada&preparo=zoom&gpu&blocos='+(green?'faixas&lotes='+(k==='A'?'talhoes':'verdes'):fields?(k==='A'?'faixas':'faixas&lotes=talhoes'):(k==='A'?'justos':'faixas'));
    await page.goto(pathToFileURL(file).href+query,{timeout:120000});
    await page.waitForFunction(n=>window.__stats?.tiles===n+1 && !document.getElementById('boot') && !window.__visualState().settling,+count,{timeout:150000});
    const board=sha(JSON.stringify(await page.evaluate(()=>window.__tiles())));
    if(rows.length) assert.equal(board,rows[0].board);
    const data=await page.evaluate(async()=>{
      const next=()=>new Promise(r=>requestAnimationFrame(r));
      const edge=window.__tiles().sort((a,b)=>b.q-a.q)[4];
      const shots=[];
      for(const [q,r,z,yaw] of [[0,0,30,.55],[0,0,7,.55],[edge.q,edge.r,7,3.75]]) {
        window.__goto(q,r,z,0,0,yaw);
        const t=await next();
        while((await next())-t<1800 || window.__visualState().settling) {
          if(performance.now()-t>30000) throw Error('Câmera ainda em transição');
        }
        const frames=[];
        window.__gpu();
        let last=await next();
        const start=last;
        do {
          const at=await next();
          const {steps,calls,triangles,shadowDraws}=window.__stats;
          frames.push({dt:at-last,steps,calls,triangles,shadowDraws});
          last=at;
        } while(last-start<2600 || (frames.length<64 && last-start<15000));
        shots.push({q,r,z,yaw,frames,gpu:window.__gpu(),state:window.__visualState()});
      }
      const life=window.world.life, update=life.update, costs=[];
      life.update=function(dt){
        const start=performance.now();
        update.call(this,dt);
        costs.push(performance.now()-start);
      };
      for(let i=0;i<100;i++) await next();
      life.update=update;
      let animated=0, triangles=0;
      life.root.traverseVisible(o=>{
        if(!o.isInstancedMesh || !o.count || o.frustumCulled) return;
        animated++;
        triangles+=o.count*(o.geometry.index??o.geometry.attributes.position).count/3;
      });
      // Limite superior antes do recorte pelo three. Não confundir esses lotes com chamadas já desenhadas.
      const pools=[];
      for (const [key,pool] of window.world.pools) {
        const m=pool.mesh;
        if(!m.visible || !m.count) continue;
        pools.push({key,instances:m.count,triangles:m.count*(m.geometry.index??m.geometry.attributes.position).count/3});
      }
      pools.sort((a,b)=>b.triangles-a.triangles);
      return {gpu:window.__stats.gpu,shots,life:{costs,animated,triangles},pools};
    });
    assert.deepEqual(errors,[]);
    assert.match(data.gpu,/3060/);
    for (const shot of data.shots) {
      assert.equal(shot.state.backend,'webgpu');
      assert.equal(shot.gpu.draw.w,1920);
      assert.equal(shot.gpu.draw.h,1080);
      assert.equal(shot.state.quality,'high');
      assert(shot.gpu.on && shot.gpu.frames.length>=30,'Faltaram amostras dos relógios da GPU');
      console.log(k,shot.q,shot.r,shot.z,fpsOf(shot.frames).toFixed(1),shot.gpu.frames.length);
    }
    rows.push({k,query,board,html:sha(html),chrome:browser.version(),before,after:load(),...data});
    await writeFile(raw,JSON.stringify(rows));
  } finally {await browser.close()}
}

assert.equal(rows.map(r=>r.k).join(''),order);
const median=values=>{
  const sorted=[...values].sort((a,b)=>a-b), n=sorted.length;
  assert(n>0);
  return (sorted[Math.floor(n/2)]+sorted[Math.floor((n-1)/2)])/2;
};
const summary=[];
for(const k of new Set(order)){
  const group=rows.filter(r=>r.k===k);
  for(let i=0;i<3;i++){
    const shots=group.map(r=>r.shots[i]);
    const metric=fn=>+median(shots.map(fn)).toFixed(3);
    const pass=(s,name)=>median(s.gpu.passes.filter(p=>p.label.startsWith(name+' ')).flatMap(p=>p.ms));
    // Os contadores do jogo podem incluir um redesenho da sombra. Só a carga
    // geométrica separa esses quadros. Os tempos sempre incluem todos os passes.
    const settled=s=>s.frames.filter(f=>!f.shadowDraws);
    summary.push({k,vista:['aberta','centro','borda'][i],
      fps:metric(s=>fpsOf(s.frames)),
      chamadas:metric(s=>median(settled(s).map(f=>f.calls))),
      tri:metric(s=>median(settled(s).map(f=>f.triangles))),
      gpu:metric(s=>median(s.gpu.frames)),cena:metric(s=>pass(s,'cena')),sombra:metric(s=>pass(s,'sombra'))});
  }
}
console.table(summary);
await writeFile(dir+tag+'resumo-'+count+'-'+order+'.json',JSON.stringify(summary,null,2));
