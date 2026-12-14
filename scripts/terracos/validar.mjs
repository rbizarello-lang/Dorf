// Percorre a apresentação a partir dos arquivos que serão entregues.
import { launch } from '../browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { waitForVisualReady } from '../visual-ready.mjs';
import { landscapes } from './paisagens.mjs';
const browser = await launch(['--ignore-gpu-blocklist']);
const path = process.argv[2] ?? '.cache/terracos-regionais/Retalhos-Terracos/Atelie.html';
const file = pathToFileURL(path).href;
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1380,height:820}});
  page.setDefaultTimeout(60000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
  await page.goto(file);
  const snap=async name=>page.screenshot({path:'.cache/atelie-'+name+'.jpg',quality:91,type:'jpeg'});
  const ready=async n=>{
    await page.waitForFunction(t=>window.__stats?.tiles===t && !document.getElementById('boot'),n);
    const r=await waitForVisualReady(page,{stableFrames:10,timeoutMs:60000});
    assert.equal(r.status,'estavel');
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>/^(retalhos|taludes)\./.test(k))),[]);
    console.log(r.last.backend,n,n===1?'peça':'peças');
  };
  assert.equal(await page.locator('.regions [aria-pressed=true]').getAttribute('data-key'),'provenca');
  assert.equal(await page.locator('.styles [aria-pressed=true]').getAttribute('data-key'),'capim');
  await snap('inicio');
  const checkLink=async (selector,params)=>{
    const url=new URL(await page.locator(selector).getAttribute('href'),file);
    for(const [key,value] of Object.entries(params)) assert.equal(url.searchParams.get(key),String(value),key);
    return url;
  };
  const decoded=new Set();
  for(const [id,landscape] of Object.entries(landscapes)){
    await page.click('.regions [data-key="'+id+'"]');
    assert.equal(await page.locator('#step').isVisible(),true);
    for(const style of ['capim','base','pedra']){
      await page.click('.styles [data-key="'+style+'"]');
      const params={theme:landscape.theme ?? id,talude:style,mode:'terra',magra:'regional'};
      for (const view of ['alto','perfil','jogo','perto']){
        await page.click('.views [data-key="'+view+'"]');
        const src=await page.evaluate(async()=>{
          await Promise.all(Array.from(document.images,i=>i.decode()));
          return document.querySelector('#foto').getAttribute('src');
        });
        assert.equal(src,'cenas/'+id+'-'+view+'-'+style+'.jpg');
        decoded.add(src);
        const [zoom,,,yaw]=landscape.cams[view];
        await checkLink('#play',{...params, seed:landscape.seed,auto:landscape.auto,at:landscape.q+','+landscape.r,zoom,yaw,vista:view});
      }
      const fresh=await checkLink('#new',params);
      assert.equal(fresh.searchParams.has('auto'),false);
      assert.ok(Number(fresh.searchParams.get('seed'))>0);
      await checkLink('#step',{...params, auto:landscape.lesson.auto,seed:landscape.seed});
    }
  }
  assert.equal(decoded.size,36);
  await page.click('#split');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('input'),'45');
  await page.click('.regions [data-key="provenca"]');
  assert.equal(await page.locator('input').isVisible(),true);
  assert.equal(await page.inputValue('input'),'45');
  assert.equal(await page.locator('#origem').getAttribute('src'),'cenas/provenca-perto-capim.jpg');
  await snap('comparar');
  await page.click('#step');
  const button=page.locator('#aplicar');
  await page.waitForFunction(()=>document.querySelector('#ensaio[open] #aplicar:enabled'));
  await ready(18);
  await snap('antes');
  for(const [k,n] of [['depois',19],['desfeito',18],['reposto',19]]) {
    await button.click();
    await page.waitForFunction(t=>document.querySelector('#aplicar:enabled') && window.__sceneSig().settled===t,n);
    await ready(n);
    await snap(k);
  }
  for (const count of [1,0]) {
    await button.click();
    await page.waitForFunction(()=>document.querySelector('#aplicar:enabled') && window.__sceneSig().settled===18);
    await button.click();
    await page.waitForFunction(()=>document.querySelector('#aplicar:enabled') && window.__sceneSig().settled===19);
    assert.equal(await button.textContent(),count?'Desfazer · 1':'Recomeçar exemplo');
  }
  await Promise.all([page.waitForEvent('domcontentloaded'),button.click()]);
  await page.waitForFunction(()=>document.querySelector('#ensaio[open] #aplicar:enabled'));
  await ready(18);
  await button.click();
  await page.waitForFunction(()=>document.querySelector('#aplicar:enabled') && window.__sceneSig().settled===19);
  assert.equal(await button.textContent(),'Desfazer · 3');
  await page.click('#seguir');
  assert.equal(await page.locator('#ensaio').count(),0);
  await snap('livre');
  for (const [id,landscape] of Object.entries(landscapes)) {
    await page.goto(file);
    await page.click('.regions [data-key="'+id+'"]');
    if(id!=='provenca'){
      await page.click('.styles [data-key="pedra"]');
      await page.click('#step');
      await page.waitForFunction(()=>document.querySelector('#ensaio[open] #aplicar:enabled'));
      const n=landscape.lesson.auto+1;
      await ready(n);
      const digest=()=>page.evaluate(()=>window.__sceneSig().pieces);
      const before=await digest();
      await snap('antes-'+id);
      await button.click();
      await page.waitForFunction(t=>document.querySelector('#aplicar:enabled') && window.__sceneSig().settled===t,n+1);
      await ready(n+1);
      const after=await digest();
      const changed=Object.keys(before).filter(k=>before[k].ground!==after[k].ground);
      console.log(id,'vizinhas atualizadas',changed);
      assert.ok(changed.length>=2);
      await snap('depois-'+id);
      await button.click();
      await page.waitForFunction(t=>document.querySelector('#aplicar:enabled') && window.__sceneSig().settled===t,n);
      await ready(n);
      assert.deepEqual(await digest(),before);
      await page.goto(file);
      await page.click('.regions [data-key="'+id+'"]');
    }
    await page.click('.styles [data-key="capim"]');
    await page.click('.views [data-key="perto"]');
    await page.click('#play');
    await ready(landscape.auto+1);
    const pose=await page.evaluate(()=>window.__visualState().pose.at);
    const [zoom,dx,dz,yaw]=landscape.cams.perto;
    const target=[1.5*landscape.q+dx,0,Math.sqrt(3)*(landscape.r+landscape.q/2)+dz,zoom,yaw];
    assert.ok(target.every((x,i)=>Math.abs(x-pose[i])<.001),JSON.stringify({id,pose,target}));
    await snap('vale-'+id);
    await page.goto(file);
    await page.click('.regions [data-key="'+id+'"]');
    await page.click('#new');
    await ready(1);
    await snap('novo-'+id);
  }
  assert.deepEqual(errors,[]);
  console.log('36 fotos, comparação, três encaixes guiados e abertura de três vales e novas partidas verificados.');
} finally {console.log(errors);await browser.close()}
