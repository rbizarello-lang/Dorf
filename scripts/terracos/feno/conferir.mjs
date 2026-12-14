import { launch } from '../../browser.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const lab='.cache/feno', browser=await launch();
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(pathToFileURL(lab+'/Retalhos-Feno/index.html').href);
  await page.click('a[href="luz.html"]');
  await page.locator('#after').evaluate(image=>image.decode());
  await page.screenshot({path:lab+'/luz-ui.jpg',quality:92,type:'jpeg'});
  for (const scene of ['inglesa','baixa','outono','brasil','alpes','chuva','provenca','feno']) {
    await page.click('[data-scene="'+scene+'"]');
    for (const style of ['ar','lente','plantas','claro']) {
      await page.click('[data-style="'+style+'"]');
      const src=await page.evaluate(async()=>{
        const photos=[document.getElementById('before'),document.getElementById('after')];
        await Promise.all(photos.map(img=>img.decode()));
        return photos.map(img=>img.getAttribute('src'));
      });
      assert.deepEqual(src,['fotos/'+scene+'-base.jpg','fotos/'+scene+'-'+style+'.jpg']);
      const url=new URL(await page.locator('#play').evaluate(a=>a.href));
      assert.equal(url.searchParams.get('leitura'),style);
      assert.equal(url.searchParams.get('chuva')==='1',scene==='chuva');
    }
  }
  await page.locator('#split').press('ArrowRight');
  assert.equal(await page.inputValue('#split'),'51');
  for (const value of ['0','100','50']) {
    await page.click('[data-split="'+value+'"]');
    assert.equal(await page.inputValue('#split'),value);
  }
  await page.click('a[href="index.html"]');
  await page.click('[data-view="alto"]');
  await page.click('[data-finish="pedra"]');
  const link=await page.locator('#light').evaluate(a=>a.href);
  assert.ok(link.includes('talude=pedra') && link.includes('vista=alto'));
  assert.deepEqual(errors,[]);
  console.log('40 fotos, 32 comparações, links, teclado e divisória verificados');
} finally {await browser.close()}
