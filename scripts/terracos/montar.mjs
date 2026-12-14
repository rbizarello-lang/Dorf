// Depois do build experimental e das capturas, reúne a apresentação para uso local.
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { landscapes } from './paisagens.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const lab = '.cache/terracos-regionais';
const out = join(lab, 'Retalhos-Terracos');
await mkdir(join(out,'cenas'),{recursive:true});
for (const [id,{auto,cams}] of Object.entries(landscapes)) {
  for (const view of ['jogo','perto','perfil','alto']) {
    let reference;
    for (const style of ['base','capim','pedra']) {
      const name = id + '-' + view + '-' + style + '.jpg';
      const src = join(lab,'fotos',name);
      const metadata = JSON.parse(await readFile(src+'.json','utf8'));
      const {ready,errors} = metadata;
    for(const key of ['q','r','seed','auto']) assert.equal(metadata[key],landscapes[id][key],name);
    assert.equal(metadata.theme,id,name);
      assert.equal(metadata.style,style,name);
      assert.deepEqual(metadata.cam,cams[view],name);
      assert.equal(ready.status,'estavel',name);
      assert.deepEqual(errors,[],name);
      const {trees,pose,quality,light,backend,tiles,buffer}=ready.last;
      assert.equal(backend,'webgpu',name);
      assert.equal(tiles,auto+1,name);
      const data={trees,pose,quality,light,backend,tiles,buffer};
      if (reference) assert.deepEqual(data,reference,name);
      reference=data;
      await copyFile(src,join(out,'cenas',name));
    }
  }
}
// A pasta é portátil. Dispensa os arquivos da versão instalável e qualquer conexão para fontes.
const html = (await readFile(join(lab,'dist/index.html'),'utf8'))
  .replace(/<link rel="(?:preconnect|manifest|apple-touch-icon)"[^>]*>/g,'');
const insert = text => text.replace('/* PAISAGENS */ {}',()=>JSON.stringify(landscapes).replace(/</g,'\\u003c'));
const lesson = insert(await readFile(join(root,'encaixe.html'),'utf8'));
const end = html.lastIndexOf('</body>');
assert.ok(end>0);
const atelier = insert(await readFile(join(root,'atelie.html'),'utf8'));
// A URL do jogo aceita a casa e o giro. Recupera também o deslocamento dentro da casa
// ao abrir pelo ateliê, sem expor coordenadas arbitrárias nem mover a câmera depois.
const framing = insert(`<script>
(() => {
  const scenes=/* PAISAGENS */ {};
  const query=new URLSearchParams(location.search);
  const id=query.get('theme'), view=query.get('vista');
  if (!Object.hasOwn(scenes,id)) return;
  const {seed,auto,q,r,cams}=scenes[id];
  if (!Object.hasOwn(cams,view) || String(seed)!==query.get('seed') || String(auto)!==query.get('auto')) return;
  let frames=0;
  function focus() {
    if (window.__goto && !document.getElementById('boot') && window.__stats?.tiles===auto+1)
      window.__goto(q,r,...cams[view]);
    else if (++frames<1800) requestAnimationFrame(focus);
  }
  requestAnimationFrame(focus);
})();
</script>`);
await writeFile(join(out,'Atelie.html'),atelier);
await writeFile(join(out,'Retalhos.html'),html.slice(0,end)+framing+html.slice(end));
await writeFile(join(out,'Encaixe.html'),html.slice(0,end)+lesson+html.slice(end));
console.log(out);
