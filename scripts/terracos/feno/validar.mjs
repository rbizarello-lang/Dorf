import { launch } from '../../browser.mjs';
import { waitForVisualReady } from '../../visual-ready.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { landscapes } from '../paisagens.mjs';

const lab='.cache/feno', file=pathToFileURL(lab+'/Retalhos-Feno/index.html').href;
const browser=await launch(['--ignore-gpu-blocklist']);
try {
  for (const gl of [false,true]) {
    const backend=gl?'webgl2':'webgpu';
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
    const snap=name=>page.screenshot({path:lab+'/'+name+'-'+backend+'.jpg',type:'jpeg',quality:92});
    const open=async selector=>{
      if (gl) await page.locator(selector).evaluate(a=>a.href+='&webgl');
      await page.click(selector);
    };
    const ready=async count=>{
      await page.waitForFunction(n=>window.__stats?.tiles===n && !document.getElementById('boot'),count);
      const result=await waitForVisualReady(page,{stableFrames:10,timeoutMs:90000});
      assert.equal(result.status,'estavel');
      assert.equal(result.last.backend,backend);
      assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>/^(retalhos|socalcos)\./.test(k))),[]);
      return result.last;
    };
    await page.goto(file);
    await page.locator('#scene').evaluate(img=>img.decode());
    await snap('atelie');
    if (!gl) {
      for(const style of ['original','leiras','prado']) for(const finish of ['pedra','capim'])
      for(const view of ['jogo','alto','perfil','perto']) {
        for (const [key,value] of Object.entries({style,finish,view})) await page.click('[data-'+key+'="'+value+'"]');
        assert.equal(await page.locator('#scene').evaluate(async img=>{await img.decode();return img.getAttribute('src');}),
          'fotos/'+view+'-'+style+'-'+finish+'.jpg');
      }
    } else {
      await page.keyboard.press('c');
      await page.click('[data-finish="pedra"]');
    }
    await open('#lesson');
    assert.equal(new URL(page.url()).searchParams.get('feno'),gl?'leiras':'prado');
    const wait=async n=>{
      await page.waitForFunction(t=>document.querySelector('#ensaio[open] #aplicar:enabled') && window.__sceneSig().settled===t,n);
      await ready(n);
      return page.evaluate(()=>window.__sceneSig().pieces);
    };
    const before=await wait(18);
    await snap('antes');
    await page.click('#aplicar');
    const after=await wait(19);
    await snap('depois');
    const touched=Object.keys(before).filter(k=>before[k].ground!==after[k].ground);
    assert.ok(touched.length>=2);
    await page.click('#aplicar');
    assert.deepEqual(await wait(18),before);
    await page.click('#seguir');
    assert.equal(await page.locator('#ensaio').count(),0);
    console.log(backend,'encaixe e desfazer',touched);
    await page.goto(file);
    await open('#scenario');
    const {pose}=await ready(40);
    const {q,r,cams}=landscapes.chamonix;
    const [zoom,dx,dz,yaw]=cams.perto;
    assert.ok([1.5*q+dx,0,Math.sqrt(3)*(r+q/2)+dz,zoom,yaw].every((x,i)=>Math.abs(x-pose.at[i])<.001),JSON.stringify(pose));
    await snap('cenario');
    await page.goto(file);
    await open('#new-game');
    await ready(1);
    assert.deepEqual(errors,[]);
    console.log(backend,'cenário, câmera e nova partida verificados');
    await page.close();
  }
} finally { await browser.close(); }
