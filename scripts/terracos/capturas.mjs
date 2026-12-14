// node scripts/terracos/build.mjs && node scripts/terracos/capturas.mjs
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { launch } from '../browser.mjs';
import { waitForVisualReady, writeVisualMetadata } from '../visual-ready.mjs';
import assert from 'node:assert/strict';
import { landscapes } from './paisagens.mjs';

const meadow = process.env.FENO === '1';
const directory = meadow ? '.cache/feno' : '.cache/terracos-regionais';
const file = pathToFileURL(directory + '/dist/index.html').href;
const browser = await launch(['--ignore-gpu-blocklist']);
const gl = process.env.GL === '1', folder = directory + (gl ? '/gl' : '/fotos');
await mkdir(folder, {recursive:true});
try {
  for (const [theme,{seed,auto,q,r,cams}] of Object.entries(landscapes)) {
    if (meadow && theme !== 'chamonix') continue;
    if (process.env.THEMES && !process.env.THEMES.split(',').includes(theme)) continue;
    const views = new Map();
    for (const mode of (meadow ? ['original','prado','leiras'] : ['']))
    for (const style of (process.env.STYLES || (meadow ? 'capim,pedra' : 'capim,pedra,base')).split(',')) {
      const page = await browser.newPage({ viewport: meadow ? {width:1440,height:900} : { width: 1680, height: 1050 } });
      const errors=[];
      page.on('pageerror', e=>errors.push(e.message));
      page.on('console', m=>{if (m.type()==='error' && !/net::|fonts\.g/.test(m.text())) errors.push(m.text().slice(0,250))});
      const url = file+'?mode=terra&viva=1&segue=0&quality=high&time=day&timescale=0&theme='+theme+'&seed='+seed+'&auto='+auto+'&magra=regional&talude='+style+(gl?'&webgl':'');
      await page.goto(url+(meadow ? '&feno='+mode : ''),{waitUntil:'domcontentloaded'});
      await page.waitForFunction(n=>window.__stats?.tiles===n && !document.getElementById('boot'),auto+1,{timeout:90000});
      await page.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
      for (const [key,cam] of Object.entries(cams)) {
        if (process.env.VIEWS && !process.env.VIEWS.split(',').includes(key)) continue;
        await page.evaluate(x=>window.__goto(...x),[q,r,...cam]);
        const ready = await waitForVisualReady(page,{ timeoutMs:60000, stableFrames:10 });
        const path=folder+'/'+(meadow ? key+'-'+mode : theme+'-'+key)+'-'+style+'.jpg';
        await writeVisualMetadata(path,{theme,seed,auto,q,r,style,mode,cam,ready,errors});
        assert.equal(ready.status,'estavel',JSON.stringify(ready));
        const {trees,pose,quality,light,backend,tiles,buffer}=ready.last;
        const data={trees,pose,quality,light,backend,tiles,buffer};
        if(views.has(key))assert.deepEqual(data,views.get(key));
        else views.set(key,data);
        assert.equal(backend,gl?'webgl2':'webgpu');
        await page.screenshot({path,type:'jpeg',quality:95,timeout:45000});
        console.log(theme,style,key,backend,trees.lent,ready.stableFrames,ready.elapsedMs);
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }
} finally {await browser.close()}
