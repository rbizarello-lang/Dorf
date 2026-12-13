// Depois do build experimental e das capturas, reúne a apresentação para uso local.
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const lab = '.cache/taludes';
const out = join(lab, 'Retalhos-Taludes');
await mkdir(join(out,'cenas'),{recursive:true});
for (const view of ['jogo','perto','perfil','alto']) {
  let reference;
  for (const style of ['base','capim','pedra']) {
    const name = view + '-' + style + '.jpg';
    const src = join(lab,'fotos',name);
    const {ready,errors} = JSON.parse(await readFile(src+'.json','utf8'));
    assert.equal(ready.status,'estavel');
    assert.deepEqual(errors,[]);
    const {trees,pose,quality,light,backend,tiles,buffer}=ready.last;
    const data={trees,pose,quality,light,backend,tiles,buffer};
    if (reference) assert.deepEqual(data,reference);
    reference=data;
    await copyFile(src,join(out,'cenas',name));
  }
}
// A pasta é portátil. Dispensa os arquivos da versão instalável e qualquer conexão para fontes.
const html = (await readFile(join(lab,'dist/index.html'),'utf8'))
  .replace(/<link rel="(?:preconnect|manifest|apple-touch-icon)"[^>]*>/g,'');
const lesson = await readFile(join(root,'encaixe.html'),'utf8');
const end = html.lastIndexOf('</body>');
assert.ok(end>0);
await copyFile(join(root,'atelie.html'),join(out,'Atelie.html'));
await writeFile(join(out,'Retalhos.html'),html);
await writeFile(join(out,'Encaixe.html'),html.slice(0,end)+lesson+html.slice(end));
console.log(out);
