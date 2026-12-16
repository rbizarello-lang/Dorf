// Teste A/B da malha de água. Mesmo HTML, mesma luz, mesmo recorte e mesmo mapa. Os tempos
// são diagnósticos de cada execução, não medem FPS nem substituem a bancada.
import { launch } from '../../browser.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const gl = process.env.GL === '1';
const backend = gl ? 'webgl2' : 'webgpu';
// --conjunto compara também a direção de arte. Nesse caso, espera-se que a imagem mude.
const combined = process.argv.includes('--conjunto');
import { observeFields, fieldSample } from './campos-amostra.mjs';
const green = process.argv.includes('--verdes');
const fields = green || process.argv.includes('--campos');
const large = fields || process.argv.includes('--extenso');
const stress = large && process.argv.includes('--mil') ? 1000 : 300;
const flow = large || process.argv.includes('--fluxo');
const opening = flow || process.argv.includes('--inicio');
const zoom = opening || process.argv.includes('--zoom');
const backdrop = process.argv.includes('--fundo') || zoom;
assert(!(combined && backdrop));
const theme = process.env.TEMA || 'holanda';
if (!['holanda','capadocia','novainglaterra','brasil','chamonix'].includes(theme)) throw Error('Tema fora da bancada');
const out = large ? (green?'.cache/verdes/':fields?'.cache/campos/':'.cache/extenso/')+stress+'-'+theme+'-'+backend : opening ? (flow?'.cache/fluxo/':'.cache/inicio/')+theme+'-'+backend : zoom ? '.cache/zoom/'+theme+'-'+backend : backdrop ? '.cache/fps3060/fundo-'+theme+'-'+backend : '.cache/jardins/' + (combined ? 'conjunto-' + theme : 'custo-' + theme) + '-' + backend;
await mkdir(out, { recursive: true });
const file = pathToFileURL('.cache/jardins/Retalhos-Jardins/jogo.html').href;
const browser = await launch(['--ignore-gpu-blocklist', '--enable-precise-memory-info']);
const views = { mapa: null, centro:[0,0,7], rio:[2,-1,9,0,0,1.6], borda:[-4,3,7,0,0,3.75], volta:[0,0,7] };
const results = {};
if (fields) views.transicao=[0,0,13,0,0,0.55];
const compare = async (page, a, b) => page.evaluate(async images => {
  const [u,v] = await Promise.all(images.map(async data => {
    const img = new Image(); img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d'); ctx.drawImage(img,0,0);
    return ctx.getImageData(0,0,img.width,img.height).data;
  }));
  let error=0,big=0;
  for(let i=0;i<u.length;i+=4){
    let max=0;
    for(let j=i;j<i+3;j++){const d=Math.abs(u[j]-v[j]);error+=d;max=Math.max(max,d)}
    if(max>12)big++;
  }
  return {pixels:big,pct:big*400/u.length,media:error*4/(3*u.length)};
}, [a,b].map(img=>img.toString('base64')));
const refs = new Map(), errors=[];
try {
  for (const kind of ['base','indexada']) {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    // timescale=0 volta a 1 no jogo. Congela pelo gancho da foto. O ruído do
    // GTAO e o deslocamento do TRAA dependem do número do quadro. Apresenta
    // a mesma sequência nos dois lados e segura o quadro para a captura.
    await page.addInitScript(([syncNoise,opening]) => {
      const raf = requestAnimationFrame.bind(window);
      // Apenas nesta página isolada. Iguala ruído dos efeitos e partículas
      // transitórias que não pertencem à semente da partida.
      let seed = 7811;
      let uuidSeed = 1327;
      if (opening) window.__uuid = () => (uuidSeed = (Math.imul(uuidSeed,1664525)+1013904223) >>> 0) / 4294967296;
      Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
      let clock=0, last=-1, frame=0;
      window.limit=224;
      window.requestAnimationFrame = cb => raf(function next(t) {
        if (!window.__load) return cb(t);
        // Enquanto a compilação está em curso o navegador continua a chamar
        // outros callbacks. Só o laço do jogo avança o relógio da captura.
        if (opening && clock && !String(cb).includes('.isSettling()')) return cb(t);
        if (window.__stats?.steps >= window.limit) return raf(next);
        if (!clock) { window.__drop(0); clock = t; }
        if (last!==t) {
          clock+=64; last=t;
          // O three também usa Math.random para UUIDs. Antecipar uma malha
          // muda o grão dos quadros seguintes sem mudar nenhuma superfície.
          if (syncNoise) seed = (7811 + Math.imul(++frame, 2654435761)) >>> 0;
        }
        cb(clock);
      });
    }, [zoom,opening]);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    const start=performance.now();
    const garden = combined && kind === 'base' ? 'base' : 'vivos';
    let source = opening ? pathToFileURL(kind==='base'?'../../Retalhos-Zoom/jogo.html':'.cache/inicio/Retalhos-Inicio/jogo.html').href : zoom ? pathToFileURL(kind==='base'?'../../Retalhos-FPS-3060/jogo.html':'.cache/zoom/Retalhos-Zoom/jogo.html').href : backdrop ? pathToFileURL(kind==='base'?'../../Retalhos-Jardins/jogo.html':'.cache/fps3060/ensaio.html').href : file;
    if (flow) source=pathToFileURL(kind==='base'?'../../Retalhos-Inicio/jogo.html':'.cache/fluxo/Retalhos-Fluxo/jogo.html').href;
    if (green) source=pathToFileURL('.cache/verdes/Retalhos-Verdes/jogo.html').href;
    else if (fields) source=pathToFileURL('.cache/campos/Retalhos-Campos/jogo.html').href;
    else if (large) source=pathToFileURL('.cache/extenso/Retalhos-Extenso/jogo.html').href;
    if (opening) {
      // Só nas duas cópias de captura. O número de buffers criados não pode
      // alterar a sequência aleatória dos pássaros e dos aldeões.
      let original=await readFile(fileURLToPath(source),'utf8');
      if (fields) {
        const before='this.post?this.post.pipeline.render()';
        assert.equal(original.split(before).length,2);
        original=original.replace(before,'window.observeFields(this),'+before);
        await page.addInitScript({content:'window.green='+green+';window.observeFields='+observeFields.toString()});
      }
      const token='Math.random()*0xffffffff';
      assert.equal(original.split(token).length,5);
      await writeFile(out+'/'+kind+'.html',original.replaceAll(token,'window.__uuid()*0xffffffff'));
      source=pathToFileURL(out+'/'+kind+'.html').href;
    }
    await page.goto(source+'?stress='+stress+'&mode=zen&theme='+theme+'&seed=42&quality=high&segue=0&time=day&blocos='+(green?'faixas&lotes='+(kind==='base'?'talhoes':'verdes'):fields?'faixas'+(kind==='base'?'':'&lotes=talhoes'):large && kind!=='base'?'faixas':'justos')+'&mesa=clara&leitura=claro&jardins='+garden+'&agua='+(backdrop?'indexada':kind)+(gl?'&webgl':'')+(opening||zoom&&kind!=='base'?'&preparo=zoom':''));
    await page.waitForFunction(n=>window.__load && window.__stats?.tiles===n+1 && !document.getElementById('boot'),stress,{timeout:150000});
    await page.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
    if (stress===1000) {
      const {q,r}=await page.evaluate(()=>window.__tiles().sort((a,b)=>b.q-a.q)[4]);
      views.borda=[q,r,7,0,0,3.75];
    }
    const result = results[kind] = {abertura:performance.now()-start,...await page.evaluate(()=>window.__load)};
    for (const [key,pose] of Object.entries(views)) {
      if (pose) await page.evaluate(args=>{window.__goto(...args);window.limit+=48},pose);
      await page.waitForFunction(()=>window.__stats.steps>=window.limit,null,{polling:80,timeout:90000});
      const state=await page.evaluate(()=>window.__visualState());
      assert.equal(state.settling,'');
      const {trees,pose:camera,quality,light,backend:api,tiles,buffer}=state;
      assert.equal(api,backend);
      const steps=await page.evaluate(()=>window.__stats.steps);
      const match={trees,camera,quality,light,api,tiles,buffer,steps,render:state.render};
      assert.equal(await page.evaluate(()=>window.__stats.shadowDraws),0);
      const stats=await page.evaluate(()=>{const {calls,triangles,instances,gpu}=window.__stats;return {calls,triangles,instances,gpu}});
      if (fields) stats.fields=await page.evaluate(fieldSample);
      const img=await page.screenshot({path:out+'/'+kind+'-'+key+'.png'});
      const ref=refs.get(key);
      if(ref)assert.deepEqual(combined ? camera : match, combined ? ref.match.camera : ref.match);
      else refs.set(key,{match,img});
      const diff=ref?await compare(page,ref.img,img):null;
      console.log(kind,key,stats.calls,stats.triangles,stats.gpu,JSON.stringify(diff));
      result[key]={...stats,diff,match};
    }
    await page.requestGC();
    result.heap=await page.evaluate(()=>performance.memory?.usedJSHeapSize);
    await page.close();
  }
  await writeFile(out+'/dados.json', JSON.stringify(results,null,2));
  assert.deepEqual(errors,[]);
  for(const key of Object.keys(views)) {
    if (combined) {
      for (const stat of ['calls','triangles']) assert(results.indexada[key][stat] <= 1.10 * results.base[key][stat], key+' excedeu o limite de '+stat);
      continue;
    }
    const {pct,media}=results.indexada[key].diff;
    assert(pct<=0.5 && media<=0.5, key+' fora da tolerância de imagem');
    if(fields){
      const a=results.base[key],b=results.indexada[key];
      assert.equal(a.fields.total,b.fields.total,key+' perdeu plantas');
      assert.equal(a.fields.hash,b.fields.hash,key+' mudou a lavoura');
      assert(a.fields.calls>0 && b.fields.calls>0,key+' sem registro de desenho');
      assert(b.calls<=1.10*a.calls && b.triangles<=1.01*a.triangles,key+' acima do orçamento');
      continue;
    }
    for (const stat of ['calls', 'triangles', 'instances']) {
      if (large) assert(results.indexada[key][stat] <= results.base[key][stat], key+' aumentou '+stat);
      else assert.equal(results.indexada[key][stat], results.base[key][stat], key+' mudou a contagem de '+stat);
    }
  }
} finally { if (errors.length) console.log(errors); await browser.close(); }
