// Após node scripts/terracos/feno/luz.mjs, mantém os ajustes visuais aprovados e separa os saves.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { query } from './vistas.mjs';
import { hook } from './camera-inicial.mjs';
const late = process.env.DORF_FUNDO === '1';
const zoom = late && process.env.DORF_ZOOM === '1';
const dir = zoom ? '.cache/zoom/Retalhos-Zoom' : late ? '.cache/fps3060/Retalhos-FPS-3060' : '.cache/jardins/Retalhos-Jardins';
await mkdir(dir, {recursive:true});
const game = await readFile(zoom ? '.cache/zoom/build/luz-jogo.html' : late ? '.cache/fps3060/build/luz-jogo.html' : '.cache/feno/Retalhos-Feno/luz-jogo.html','utf8');
const end = game.lastIndexOf('</body>');
if (!game.includes('luzvale.') || end < 0) throw Error('Rever prefixo ou fechamento da página');
await writeFile(dir+'/jogo.html',(game.slice(0,end)+hook+game.slice(end)).replaceAll('luzvale.',zoom ? 'zoomvale.' : late ? 'fpsvale.' : 'jardimvale.'));
const link = 'jogo.html?'+query('polder','nova').replaceAll('&','&amp;')+(zoom?'&amp;preparo=zoom':'');
await writeFile(dir+'/Jogar.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · Jardins e vilas</title><meta http-equiv="refresh" content="0;url='+link+'"><a href="'+link+'">Jogar na Holanda</a></html>');
