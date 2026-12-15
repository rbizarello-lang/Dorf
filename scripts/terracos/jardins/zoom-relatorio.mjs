// Consolida somente os arquivos que correspondem aos dois executáveis desta comparação.
import {readFileSync as read,writeFileSync as write, mkdirSync,copyFileSync as copy} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const folder='.cache/zoom/', out=folder+'Retalhos-Zoom/';
const hash=f=>createHash('sha256').update(read(f)).digest('hex');
const builds={A:hash('../../Retalhos-FPS-3060/jogo.html'),B:hash(out+'jogo.html')};
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const rows=[];
let board,chrome;
mkdirSync(out+'amostras',{recursive:true});
for(const [mode,order] of [['normal','ABBA'],['cedo','BA'],['livre','AB'],['livre','BA']]) {
  for(const [i,k] of [...order].entries()) {
    const id=[mode,'holanda','high',300,order,i+1,k].join('-');
    const a=JSON.parse(read(folder+id+'.json'));
    board??=a.board; chrome??=a.chrome;
    assert.equal(a.board,board);
    assert.equal(a.chrome,chrome);
    assert.equal(a.sha,builds[k]);
    assert.deepEqual(a.errors,[]);
    copy(folder+id+'.json',out+'amostras/'+id+'.json');
    const [map,first,back,again]=a.shots;
    for(const s of a.shots){
      assert.match(s.stats.gpu,/RTX 3060/);
      assert.equal(s.stats.pace,0);
      assert.equal(s.view.backend,'webgpu');
      assert.equal(s.view.buffer.res,1);
      assert.equal(s.view.pose.at[3],s.zoom);
      assert.equal(s.view.trees.far,s.zoom===30);
    }
    const fps=s=>1000/avg(s.frames);
    const times=a.ticks.filter(t=>t>=a.boot+3000 && t<first.t);
    const preparation=times.slice(1).map((t,j)=>t-times[j]);
    // A abertura é detectada dentro do callback. Incluir o intervalo que
    // começa nesse quadro e o que atravessa o fim da janela inicial.
    const start=a.ticks.slice(a.ticks.findLastIndex(t=>t<=a.boot),a.ticks.findIndex(t=>t>=a.boot+3000)+1);
    const ready=a.ticks.find((t,j)=>t>=a.boot&&a.ticks.at(-1)>t+1000&&a.ticks.slice(j+1).every((end,n)=>a.ticks[j+n]>=t+1000||end-a.ticks[j+n]<50));
    assert(ready);
    rows.push({mode,k,id,abertura_ms:a.boot,primeiro_segundo_fluido_ms:ready,primeiro_zoom_apos_ms:first.t-a.boot,pico_inicial_ms:Math.max(...start.slice(1).map((t,j)=>t-start[j])),pico_preparo_ms:preparation.length?Math.max(...preparation):null,
      pausas_preparo_45ms:preparation.filter(d=>d>45).length,mapa_pico_ms:map.peak,mapa_fps:fps(map),zoom_ms:first.peak,zoom_fps:fps(first),volta_ms:back.peak,repeticao_ms:again.peak,repeticao_fps:fps(again),perto:first.view.trees.lent,meio:first.view.trees.mid});
  }
}
write(out+'resultados.csv',[Object.keys(rows[0]),...rows.map(r=>Object.values(r))].map(a=>a.join(',')).join('\n')+'\n');
const modes=['normal','cedo','livre'];
const stats=Object.fromEntries(modes.map(mode=>[mode,['A','B'].map(k=>{
  const r=rows.filter(a=>a.k===k&&a.mode===mode);
  return Object.fromEntries(Object.keys(r[0]).slice(3).map(key=>[key,avg(r.map(t=>t[key]))]));
})]));
const pics=['mapa','centro','rio','borda','volta'];
const heap=[], diffs=[];
for(const api of ['webgpu','webgl2']){
  const dir=folder+'holanda-'+api+'/';
  const d=JSON.parse(read(dir+'dados.json'));
  copy(dir+'dados.json',out+'amostras/'+api+'.json');
  heap.push((d.indexada.heap-d.base.heap)/1048576);
  for(const pic of pics){
    const a=d.base[pic], b=d.indexada[pic];
    for(const prop of ['triangles','calls','instances','match']) assert.deepEqual(a[prop],b[prop]);
    assert.equal(b.diff.pixels,0);
    diffs.push(b.diff.media);
  }
}
for(const kind of ['base','indexada']) copy(folder+'holanda-webgpu/'+kind+'-centro.png',out+(kind==='base'?'antes':'depois')+'.png');
console.log(JSON.stringify(stats,null,2));
write(out+'medias.json',JSON.stringify({builds,board,chrome,stats,heap,diffs},null,2));
const template=read(new URL('zoom-relatorio.html',import.meta.url),'utf8');
write(out+'Relatorio.html',template.replace('/*DADOS*/',JSON.stringify({stats,rows,chrome,heap,diffs})));
const url=template.match(/href="(jogo\.html\?stress=[^"]+)"/)[1];
write(out+'Mapa-300.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · Mapa de 300 jogadas</title><meta http-equiv="refresh" content="0;url='+url+'"><a href="'+url+'">Explorar a Holanda</a></html>');
