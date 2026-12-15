// Confere a procedência das duas séries antes de comparar.
import {readFileSync as read,writeFileSync as write, mkdirSync,copyFileSync as copy} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir='.cache/fluxo/',out=dir+'Retalhos-Fluxo/';
mkdirSync(out+'amostras',{recursive:true});
const hash=f=>createHash('sha256').update(read(f)).digest('hex');
const builds={A:hash('../../Retalhos-Inicio/jogo.html'),B:hash(out+'jogo.html')};
const rows=[],boards={},visual=[],means={};
let chrome,driver;
const avg=xs=>xs.reduce((s,v)=>s+v,0)/xs.length;
for(const tiles of [301]){
  for(const [i,k] of [...'ABBA'].entries()){
    const file=[tiles===13?'jogar':'normal','holanda',tiles-1,'ABBA',i+1,k].join('-')+'.json';
    const a=JSON.parse(read(dir+file));
    chrome??=a.chrome;
    driver??=a.before.split(',')[1].trim();
    boards[tiles]??=a.board;
    assert.equal(a.hash,builds[k]);
    assert.equal(a.board,boards[tiles]);
    assert.equal(chrome,a.chrome);
    assert(a.before.includes(driver)&&a.before.includes('RTX 3060'));
    assert.deepEqual(a.errors,[]);
    assert(a.ready>=a.boot && a.raf.at(-1)>a.boot+5000);
    const peak=Math.max(...a.raf.slice(1).map((t,j)=>t>=a.boot&&a.raf[j]<a.boot+5000?t-a.raf[j]:0));
    const row={tiles,run:i+1,k,boot:a.boot,ready:a.ready,peak};
    assert.equal(a.shots.length,tiles===13?1:4);
    for(const [j,s] of a.shots.entries()){
      assert.equal(s.view.backend,'webgpu');
      assert.equal(s.stats.tiles,tiles);
      assert.match(s.stats.gpu,/RTX 3060/);
      assert.equal(s.view.quality,'high');
      assert.deepEqual([s.view.buffer.w,s.view.buffer.h,s.view.buffer.res],[1920,1080,1]);
      if(tiles===301 && j%2){
        const tag=j===1?'zoom':'repeat';
        row[tag+'Fps']=1000/avg(s.frames);
        row[tag+'Peak']=Math.max(...s.frames);
      }
    }
    copy(dir+file,out+'amostras/'+file);
    rows.push(row);
  }
  means[tiles]={};
  for(const k of ['A','B']){
    const list=rows.filter(r=>r.tiles===tiles&&r.k===k);
    means[tiles][k]=Object.fromEntries(Object.keys(list[0]).slice(3).map(key=>[key,avg(list.map(r=>r[key]))]));
  }
}
for(const api of ['webgpu','webgl2']){
  const d=dir+'holanda-'+api+'/';
  const a=JSON.parse(read(d+'dados.json'));
  copy(d+'dados.json',out+'amostras/'+api+'.json');
  for(const key of ['mapa','centro','rio','borda','volta']){
    const old=a.base[key],now=a.indexada[key];
    assert.deepEqual(old.match,now.match);
    for(const prop of ['calls','triangles','instances'])assert.equal(old[prop],now[prop]);
    assert(now.diff.pct<=0.5&&now.diff.media<=0.5);
    visual.push({api,key,...now.diff});
  }
  if(api==='webgpu'){
    copy(d+'base-centro.png',out+'antes.png');
    copy(d+'indexada-centro.png',out+'depois.png');
  }
}
const memory=[];
for(const n of [600,1000]){
  for(const k of ['A','B']){
    const name='mem-'+k+n+'.json',m=JSON.parse(read(dir+name));
    boards[n+1]??=m.board;
    assert.equal(m.board,boards[n+1]);assert.equal(m.hash,builds[k]);
    assert.equal(m.chrome,chrome);assert.deepEqual(m.errors,[]);
    assert(m.samples.length>8);
    assert.deepEqual(m.stages.map(s=>s.zoom),[30,7,30,7]);
    for(const {view} of m.stages) {
      assert.equal(view.tiles,n+1);assert.equal(view.buffer.w,1920);assert.equal(view.buffer.h,1080);
      assert.equal(view.buffer.res,1);assert.equal(view.quality,'high');assert.equal(view.backend,'webgpu');
    }
    copy(dir+name,out+'amostras/'+name);
    const graph=m.samples.filter(s=>s.t>=m.start).map(s=>[s.t-m.start,s.dedicated/1048576]);
    memory.push({n,k,peak:m.peak/1048576,stages:m.stages.map(s=>s.bytes/1048576),graph});
  }
}
const wheel=JSON.parse(read(out+'roda.json'));
for(const r of wheel){
  assert.equal(r.hash,builds[r.k]);
  assert.equal(r.board,boards[301]);
}
const data={chrome,driver,builds,boards,rows,means,visual,memory,wheel};
const fields=Object.keys(rows.at(-1));
write(out+'resultados.csv','\ufeffpeças;rodada;versão;abertura_ms;fluidez_ms;pico_inicial_ms;zoom_fps;zoom_pico_ms;repetição_fps;repetição_pico_ms\r\n'+rows.map(r=>fields.map(key=>typeof r[key]==='number'?String(+r[key].toFixed(3)).replace('.',','):r[key]).join(';')).join('\r\n')+'\r\n');
write(out+'medias.json',JSON.stringify(data,null,2));
write(out+'Relatorio.html',read(new URL('fluxo-relatorio.html',import.meta.url),'utf8').replace('/*DADOS*/',JSON.stringify(data)));
console.log(means, Math.max(...visual.map(s=>s.pct)));
