// Percorre a apresentação a partir dos arquivos que serão entregues.
import { launch } from '../browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { waitForVisualReady } from '../visual-ready.mjs';
const browser = await launch(['--ignore-gpu-blocklist']);
const path = process.argv[2] ?? '.cache/taludes/Retalhos-Taludes/Atelie.html';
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
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('retalhos.'))),[]);
    console.log(r.last.backend,n,n===1?'peça':'peças');
  };
  await snap('inicio');
  for(const style of ['capim','base','pedra']){
    await page.click('[data-key="'+style+'"]');
    for (const view of ['alto','perfil','jogo','perto']){
      await page.click('[data-key="'+view+'"]');
      const data=await page.evaluate(async()=>{
        await Promise.all(Array.from(document.images,i=>i.decode()));
        return [document.querySelector('#foto').getAttribute('src'),...Array.from(document.querySelectorAll('.links a'),a=>new URL(a.href).searchParams.get('talude'))];
      });
      assert.deepEqual(data,['cenas/'+view+'-'+style+'.jpg',style,style,style]);
    }
  }
  await page.click('#split');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('input'),'45');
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
  await page.goto(file);
  await page.click('[data-key="capim"]');
  await page.click('#play');
  await ready(40);
  await snap('vale');
  await page.goto(file);
  await page.click('#new');
  await ready(1);
  await snap('novo');
  assert.deepEqual(errors,[]);
  console.log('Ateliê, jogada guiada, retomada e nova partida verificados.');
} finally {console.log(errors);await browser.close()}
