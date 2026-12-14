// Depois de montar scripts/terracos/feno/luz.mjs, copiar luz-jogo.html para
// .cache/mesa/jogo.html e rodar cenas.mjs. A saída funciona sem servidor.
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { query, vistas } from './vistas.mjs';
const dir = '.cache/mesa/Retalhos-Mesa';
await mkdir(dir + '/vistas', {recursive:true});
await copyFile(new URL('RELATORIO.md',import.meta.url), dir+'/RELATORIO.md');
const items = [];
for (const [key,[title]] of Object.entries(vistas)) {
  const play = 'jogo.html?' + query(key, 'nova');
  const reference = 'jogo.html?' + query(key, 'base');
  items.push({key,title,play,reference});
  for (const variant of ['base','nova']) {
    await copyFile('.cache/mesa/gpu/'+variant+'/'+key+'.jpg',dir+'/vistas/'+key+'-'+variant+'.jpg');
  }
}
const html = await readFile(new URL('atlas.html',import.meta.url),'utf8');
const game = await readFile('.cache/mesa/jogo.html','utf8');
if (!game.includes('luzvale.') || !html.includes('/*VISTAS*/[]')) throw Error('Rever prefixo de salvamento ou lista de vistas');
await writeFile(dir+'/jogo.html',game.replaceAll('luzvale.','mesavale.'));
await writeFile(dir+'/Comparar.html',html.replace('/*VISTAS*/[]',JSON.stringify(items)));
const link=items.find(x=>x.key==='maquete').play.replaceAll('&','&amp;');
await writeFile(dir+'/Jogar.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · A mesa de jogo</title><meta http-equiv="refresh" content="0;url='+link+'"><a href="'+link+'">Abrir Maquete</a></html>');
