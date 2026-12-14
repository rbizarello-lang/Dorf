import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { landscapes } from '../paisagens.mjs';

const lab = '.cache/feno', out = join(lab, 'Retalhos-Feno');
const source = name => readFile(new URL(name, import.meta.url), 'utf8');
const scenes = { chamonix: landscapes.chamonix };
const { cams, auto, seed } = scenes.chamonix;
await mkdir(join(out,'fotos'), {recursive:true});
for (const [view,cam] of Object.entries(cams)) {
  let reference;
  for (const mode of ['original','prado','leiras']) for (const style of ['capim','pedra']) {
    const name = [view,mode,style].join('-')+'.jpg';
    const src = join(lab,'fotos',name);
    const m = JSON.parse(await readFile(src+'.json','utf8'));
    for (const [key,value] of Object.entries({mode,style,cam,seed,auto,theme:'chamonix',errors:[]})) {
      assert.deepEqual(m[key],value,name);
    }
    assert.equal(m.ready.status,'estavel');
    const {trees,pose,quality,light,backend,tiles,buffer} = m.ready.last;
    assert.equal(backend,'webgpu');
    assert.equal(tiles,auto+1);
    const data = {trees,pose,quality,light,backend,tiles,buffer};
    if (reference) assert.deepEqual(data,reference,name);
    reference = data;
    await copyFile(src,join(out,'fotos',name));
  }
}
const html = (await readFile(join(lab,'dist/index.html'),'utf8'))
  .replace(/<link rel="(?:preconnect|manifest|apple-touch-icon)"[^>]*>/g,'');
const hook = (await source('../encaixe.html'))
  .replaceAll('Atelie.html','index.html')
  .replace('/* PAISAGENS */ {}', () => JSON.stringify(scenes))
  .replace('  const scene=Object.hasOwn', `
  if (params.get('guia')!=='1') {
    dialog.remove();
    document.querySelector('#tutorial-estilo').remove();
    const view=params.get('vista');
    if (!Object.hasOwn(landscapes,id)) return;
    const {seed,auto,q,r,cams}=landscapes[id];
    if (!Object.hasOwn(cams,view) || String(seed)!==params.get('seed') || String(auto)!==params.get('auto')) return;
    let frames=0;
    function focus() {
      if (window.__goto && !document.getElementById('boot') && window.__stats?.tiles===auto+1)
        window.__goto(q,r,...cams[view]);
      else if (++frames<1800) requestAnimationFrame(focus);
    }
    requestAnimationFrame(focus);
    return;
  }
  const scene=Object.hasOwn`);
assert.ok(hook.includes('function focus()'));
const end = html.lastIndexOf('</body>');
assert.ok(end>0);
await writeFile(join(out,'index.html'),await source('atelie.html'));
await writeFile(join(out,'jogo.html'),html.slice(0,end)+hook+html.slice(end));
console.log(out);
