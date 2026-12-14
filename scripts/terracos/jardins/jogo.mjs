// Após node scripts/terracos/feno/luz.mjs, mantém os ajustes visuais aprovados e separa os saves.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { vistas, query } from './vistas.mjs';
const dir = '.cache/jardins/Retalhos-Jardins';
await mkdir(dir, {recursive:true});
const game = await readFile('.cache/feno/Retalhos-Feno/luz-jogo.html','utf8');
const cams = Object.fromEntries(Object.entries(vistas).filter(([,v])=>v[3]).map(([k,v])=>[k,v[3]]));
const hook = `<script>
(() => {
  const cams = ${JSON.stringify(cams)};
  const view = new URLSearchParams(location.search).get('vista');
  if (!Object.hasOwn(cams, view)) return;
  let frames = 0;
  function show(){
    if (window.__goto && !document.getElementById('boot') && window.__stats?.tiles === 13)
      window.__goto(0,0,...cams[view]);
    else if (++frames < 600) requestAnimationFrame(show);
  }
  requestAnimationFrame(show);
})();
</script>`;
const end = game.lastIndexOf('</body>');
if (!game.includes('luzvale.') || end < 0) throw Error('Rever prefixo ou fechamento da página');
await writeFile(dir+'/jogo.html',(game.slice(0,end)+hook+game.slice(end)).replaceAll('luzvale.','jardimvale.'));
const link = 'jogo.html?'+query('polder','nova').replaceAll('&','&amp;');
await writeFile(dir+'/Jogar.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Retalhos · Jardins e vilas</title><meta http-equiv="refresh" content="0;url='+link+'"><a href="'+link+'">Jogar na Holanda</a></html>');
