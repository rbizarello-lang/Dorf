// Edição de bancada isolada. O build normal e as edições já entregues permanecem intactos.
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { query,vistas } from './vistas.mjs';
import { hook } from './camera-inicial.mjs';
const out='.cache/inicio/Retalhos-Inicio';
await mkdir(out,{recursive:true});
const html=await readFile('.cache/inicio/build/luz-jogo.html','utf8');
const end=html.lastIndexOf('</body>');
if (!html.includes('luzvale.') || end<0 || !vistas.polder) throw Error('Conferir os atalhos de câmera e o prefixo.');
await writeFile(out+'/jogo.html',html.slice(0,end).replaceAll('luzvale.','inicioVale.')+hook+html.slice(end));
const menu=(title,url)=>'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · '+title+'</title><meta http-equiv="refresh" content="0;url='+url+'"><a href="'+url+'">'+title+'</a></html>';
await writeFile(out+'/Jogar.html',menu('Holanda Dourada','jogo.html?'+query('polder','nova').replaceAll('&','&amp;')+'&amp;preparo=zoom'));
await writeFile(out+'/Mapa-300.html',menu('Mapa de 300 jogadas','jogo.html?stress=300&amp;mode=zen&amp;theme=holanda&amp;seed=42&amp;quality=high&amp;segue=0&amp;time=day&amp;blocos=justos&amp;mesa=clara&amp;leitura=claro&amp;jardins=vivos&amp;agua=indexada&amp;preparo=zoom'));
