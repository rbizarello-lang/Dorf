import { mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='.cache/fps3060', out=root+'/Retalhos-FPS-3060';
await mkdir(out+'/amostras',{recursive:true});
const files=(await readdir(root)).filter(n=>/^(alta|ultra|relevo|noite)-(ABBA|BCCB)-\d-[ABC]\.json$|^(livre|normal)-\d+-[ABC]+-\d-[ABC]\.json$/.test(n)).sort();
const raw=[];
const names={A:'Mesa',B:'Jardins',C:'Fundo por último'};
const labels={alta:'Holanda · Alta',ultra:'Holanda · Ultra',relevo:'Nova Inglaterra · Relevo',noite:'Capadócia · Noite',mapa:'Mapa aberto',vila:'Vila de perto'};
const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const n=(x,k=2)=>Number(x.toFixed(k));
for (const file of files){
  const d=JSON.parse(await readFile(root+'/'+file,'utf8'));
  assert.deepEqual(d.errors,[]);
  await copyFile(root+'/'+file,out+'/amostras/'+file);
  const {name,edition,sha}=d;
  const [test,size]=name.split('-');
  const bench=d.bench;
  for(const r of bench?bench.rows:d.results){
    const f=bench?r.frameSamples:r.capture.samples;
    const sorted=[...f].sort((a,b)=>a-b);
    const gpu=bench?r.gpuSamples:r.gpu.frames;
    const scene=(bench?r.gpuPasses:r.gpu.passes).find(p=>p.label.startsWith('cena '));
    const visual=bench?d.visual:r.visual;
    assert.equal(visual.backend,'webgpu');
    assert.equal(visual.buffer.w,1920); assert.equal(visual.buffer.h,1080); assert.equal(visual.buffer.res,1);
    assert(!sorted.some(t=>t<0));
    const rec={id:name,teste:bench?(size==='ABBA'?'inicial':'fundo'):test,jogadas:bench?60:Number(size),cena:labels[bench?test:r.view],edicao:names[edition],
      fps:n(1000/avg(sorted)),low:n(1000/avg(sorted.slice(-Math.ceil(sorted.length/100)))),
      p95_ms:n(sorted[Math.floor(.95*sorted.length)]),pior_ms:n(sorted.at(-1)),mais_50ms:sorted.filter(v=>v>50).length,
      gpu_ms:n(avg(gpu),3),cena_ms:n(avg(scene.ms),3),quadros:f.length,amostra_s:n(f.reduce((a,b)=>a+b,0)/1000,3),
      pouso_ms:r.landMs??'',sha256:sha};
    raw.push(rec);
  }
}
const csv=[Object.keys(raw[0]),...raw.map(r=>Object.values(r))].map(row=>row.map(v=>typeof v==='number'?String(v).replace('.',','):v).join(';')).join('\r\n');
await writeFile(out+'/resultados.csv','\uFEFF'+csv+'\r\n');
const data=[];
for (const a of raw) {
  const {teste,jogadas,cena,edicao}=a;
  if (data.some(r=>r.teste===teste&&r.jogadas===jogadas&&r.cena===cena&&r.edicao===edicao))continue;
  const group=raw.filter(r=>r.teste===teste&&r.jogadas===jogadas&&r.cena===cena&&r.edicao===edicao);
  const calc=key=>n(avg(group.map(x=>x[key])),3);
  data.push({teste,jogadas,cena,edicao,rodadas:group.length,fps:calc('fps'),low:calc('low'),p95:calc('p95_ms'),gpu:calc('gpu_ms'),custoCena:calc('cena_ms'),
    pior:Math.max(...group.map(x=>x.pior_ms)),medidas:group.map(x=>x.fps)});
}
await writeFile(out+'/medias.json',JSON.stringify(data,null,2));
for(const r of data)console.log(r.teste,r.cena,r.edicao,r.fps,r.low,r.p95,r.gpu,r.custoCena,r.pior,r.medidas);
