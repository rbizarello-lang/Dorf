import { launch } from '../../browser.mjs';
import { waitForVisualReady } from '../../visual-ready.mjs';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { vistas, query } from './vistas.mjs';

const gl = process.env.GL === '1';
const dir = '.cache/mesa/' + (gl ? 'gl' : 'gpu');
const browser = await launch(['--ignore-gpu-blocklist']);
try {
  for (const key of (process.env.CENAS || Object.keys(vistas).join(',')).split(',')) {
    const errors = [];
    for (const variant of (process.env.VERSOES || 'base,nova').split(',')) {
      const path = dir + '/' + variant;
      await mkdir(path, { recursive: true });
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on('pageerror', e => { errors.push(e.message); console.log(e.message.slice(0,300)); });
      page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.log(m.text().slice(0,300)); } });
      const file = pathToFileURL(process.env.ARQUIVO || '.cache/mesa/jogo.html');
      await page.addInitScript(() => {
        const freeze = () => {
          if (window.__drop) window.__drop(0);
          else requestAnimationFrame(freeze);
        };
        requestAnimationFrame(freeze);
      });
      await page.goto(file.href + '?' + query(key, variant) + (gl ? '&webgl' : ''));
      await page.waitForFunction(() => window.__stats?.tiles && !document.getElementById('boot'), null, {timeout:90000});
      await page.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
      await page.waitForFunction(() => !window.__visualState().settling, null, { timeout: 65000 });
      if (key === 'mira') {
        const ready = await waitForVisualReady(page);
        assert.equal(ready.status, 'estavel');
        await page.evaluate(() => window.__ghostBest(10));
      }
      const state = await waitForVisualReady(page,{stableFrames:12,timeoutMs:60000, mode:key === 'mira' ? 'animada' : 'estavel'});
      assert.equal(state.status,'estavel', state.reasons.join(', '));
      const {tiles,trees,quality,light,backend,buffer,pose} = state.last;
      const record = {tiles,trees,quality,light,backend,buffer,pose};
      assert.equal(backend,gl?'webgl2':'webgpu');
      await writeFile(path+'/'+key+'.json',JSON.stringify(record));
      if (variant === 'nova' && key !== 'maquete') assert.deepEqual(record, JSON.parse(await readFile(dir+'/base/'+key+'.json','utf8')));
      await page.screenshot({path:path+'/'+key+'.jpg',type:'jpeg',quality:96});
      await page.close();
      console.log(key,variant,tiles,backend,pose.at[3]);
      assert.deepEqual(errors,[]);
    }
  }
} finally { await browser.close(); }
