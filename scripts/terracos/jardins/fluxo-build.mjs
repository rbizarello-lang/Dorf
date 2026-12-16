// Edição de bancada isolada. O build normal e as edições já entregues permanecem intactos.
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { query,vistas } from './vistas.mjs';
import { hook } from './camera-inicial.mjs';
const green=process.argv.includes('--verdes');
const fields=green||process.argv.includes('--campos');
const large=fields||process.argv.includes('--extenso');
const out=green?'.cache/verdes/Retalhos-Verdes':fields?'.cache/campos/Retalhos-Campos':large?'.cache/extenso/Retalhos-Extenso':'.cache/fluxo/Retalhos-Fluxo';
await mkdir(out,{recursive:true});
// O primeiro recorte poligonal do estandarte aparecia durante o zoom. Na abertura
// do computador a bandeira decora o hexágono com o mesmo recorte e escala do HUD.
const original=await readFile('.cache/fluxo/build/luz-jogo.html','utf8');
const flag = `<div aria-hidden="true" class="marker" style="pointer-events:none;--c:#267463;left:calc(50% + 9px);top:-26px;opacity:.95;transform:scale(.62)"><span><i></i>✦</span></div>`;
const badge = `<script>
if (matchMedia('(pointer:fine)').matches) {
  const icon=document.querySelector('#boot .boot-hex');
  const box=document.createElement('div');
  box.style.cssText='position:relative;display:grid';
  icon.before(box);
  box.append(icon);
  box.insertAdjacentHTML('beforeend','${flag}');
}
</script>`;
const anchor='<canvas id="scene"';
if(original.split(anchor).length!==2) throw Error('Rever tela inicial');
const html=original.replace(anchor,badge+anchor);
const end=html.lastIndexOf('</body>');
if (!html.includes('luzvale.') || end<0 || !vistas.polder) throw Error('Conferir os atalhos de câmera e o prefixo.');
const prefix=green?'verdesVale.':fields?'camposVale.':large?'extensoVale.':'fluxoVale.';
await writeFile(out+'/jogo.html',html.slice(0,end).replaceAll('luzvale.',prefix)+hook+html.slice(end));
const menu=(title,query)=>{
  const url=(large?query.replace('blocos=justos','blocos=faixas'):query)+(green?'&amp;lotes=verdes':fields?'&amp;lotes=talhoes':'');
  return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · '+title+'</title><meta http-equiv="refresh" content="0;url='+url+'"><a href="'+url+'">'+title+'</a></html>';
};
await writeFile(out+'/Jogar.html',menu('Holanda Dourada','jogo.html?'+query('polder','nova').replaceAll('&','&amp;')+'&amp;preparo=zoom'));
const map = (count,theme='holanda') => 'jogo.html?stress='+count+'&amp;mode=zen&amp;theme='+theme+'&amp;seed=42&amp;quality=high&amp;segue=0&amp;time=day&amp;blocos=justos&amp;mesa=clara&amp;leitura=claro&amp;jardins=vivos&amp;agua=indexada&amp;preparo=zoom';
for (const count of [300,600,1000]) await writeFile(out+'/Mapa-'+count+'.html',menu('Mapa de '+count+' jogadas',map(count)));
if (green) for (const name of ['Brasil','Chamonix']) {
  const url=map(1000,name.toLowerCase())+'&amp;at=27,-11&amp;zoom=7&amp;yaw=3.75';
  await writeFile(out+'/'+name+'.html',menu(name+' · Cultivos na encosta',url));
}
