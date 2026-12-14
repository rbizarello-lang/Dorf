import { launch } from '../../browser.mjs';
import { waitForVisualReady } from '../../visual-ready.mjs';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const lab='.cache/feno', desk=lab+'/Retalhos-Feno';
const file=pathToFileURL(desk+'/luz.html').href;
const gl=process.env.GL==='1';
const browser=await launch(['--ignore-gpu-blocklist']);
try{
  const board=await browser.newPage({viewport:{width:1440,height:900}});
  await board.goto(file);
  for(const id of (process.env.CENAS || 'feno,inglesa,baixa,provenca,outono,alpes,brasil,chuva').split(',')){
    await board.click('[data-scene="'+id+'"]');
    const url=await board.locator('#play').evaluate(a=>a.href)+'&timescale=0'+(gl?'&webgl':'');
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
    page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,150));errors.push(m.text())}});
    await page.goto(url);
    await page.waitForFunction(scene=>window.__stats?.tiles===(scene==='feno'?40:33) && !document.getElementById('boot') &&
      (scene!=='chuva' || document.body.dataset.chuva==='sim'),id,{timeout:60000});
    await page.addStyleTag({content:'body > :not(#scene){visibility:hidden!important} #scene{visibility:visible!important}'});
    let reference;
    const entries=[];
    for(const treatment of ['claro','base','ar','lente','plantas']){
      // A primeira imagem já entra no jogo pelo link da proposta.
      if (treatment!=='claro') await page.evaluate(t=>window.__leitura(t),treatment);
      const result=await waitForVisualReady(page,{stableFrames:16,timeoutMs:60000});
      assert.equal(result.status,'estavel');
      const {trees,pose,quality,light,backend,tiles,buffer}=result.last;
      const match={trees,pose,quality,light,backend,tiles,buffer};
      if (reference) assert.deepEqual(match,reference);
      reference=match;
      assert.equal(backend,gl?'webgl2':'webgpu');
      entries.push({treatment,match});
      const path=(gl?lab+'/gl-':desk+'/fotos/')+id+'-'+treatment+'.jpg';
      await page.screenshot({path,type:'jpeg',quality:97});
    }
    assert.deepEqual(errors,[]);
    console.log(id,reference.backend,reference.tiles,reference.quality,reference.light);
    await writeFile(lab+'/'+id+'-'+reference.backend+'.json',JSON.stringify({url,entries}));
    await page.close();
  }
} finally {await browser.close()}
