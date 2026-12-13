// node scripts/terracos/build.mjs && node scripts/terracos/capturas.mjs
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { launch } from '../browser.mjs';
import { waitForVisualReady, writeVisualMetadata } from '../visual-ready.mjs';
import assert from 'node:assert/strict';

const directory = '.cache/taludes';
const file = pathToFileURL(directory + '/dist/index.html').href;
const cams = [
  ['jogo', 6.4, -.05, -.26, .54],
  ['perto', 3.65, -.12, -.14, .62],
  ['perfil', 5.25, -.25, -.35, 1.24],
  ['alto', 8, -.28, -.38, .23],
];
const views = new Map();
const browser = await launch(['--ignore-gpu-blocklist']);
const gl = process.env.GL === '1', folder = directory + (gl ? '/gl' : '/fotos');
await mkdir(folder, {recursive:true});
try {
  for (const style of (process.env.STYLES || 'capim,pedra,base').split(',')) {
    const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{if (m.type()==='error' && !/net::|fonts\.g/.test(m.text())) errors.push(m.text().slice(0,250))});
    const url = file+'?mode=terra&viva=1&segue=0&quality=high&time=day&timescale=0&theme=provenca&seed=26&auto=39&magra=regional&talude='+style+(gl?'&webgl':'');
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__stats?.tiles===40 && !document.getElementById('boot'),null,{timeout:90000});
    await page.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
    for (const [key,...cam] of cams) {
      if (process.env.VIEWS && !process.env.VIEWS.split(',').includes(key)) continue;
      await page.evaluate(x=>window.__goto(-1,-2,...x),cam);
      const ready = await waitForVisualReady(page,{ timeoutMs:60000, stableFrames:10 });
      const path=folder+'/'+key+'-'+style+'.jpg';
      await writeVisualMetadata(path,{style,cam,ready,errors});
      assert.equal(ready.status,'estavel',JSON.stringify(ready));
      const {trees,pose,quality,light,backend,tiles,buffer}=ready.last;
      const data={trees,pose,quality,light,backend,tiles,buffer};
      if(views.has(key))assert.deepEqual(data,views.get(key));
      else views.set(key,data);
      assert.equal(backend,gl?'webgl2':'webgpu');
      await page.screenshot({path,type:'jpeg',quality:95,timeout:45000});
      console.log(style,key,backend,trees.lent,ready.stableFrames,ready.elapsedMs);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {await browser.close()}
