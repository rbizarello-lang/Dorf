import { launch } from '../../browser.mjs';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const green=process.argv.includes('--verdes');
const fields=green||process.argv.includes('--campos');
const flow=fields||process.argv.includes('--fluxo');
const opening=flow||process.argv.includes('--inicio');
const zoom=opening || process.argv.includes('--zoom');
const root=green?'.cache/verdes':fields?'.cache/campos':flow?'.cache/fluxo':opening?'.cache/inicio':zoom?'.cache/zoom':'.cache/fps3060';
const dir=root+(green?'/Retalhos-Verdes':fields?'/Retalhos-Campos':flow?'/Retalhos-Fluxo':opening?'/Retalhos-Inicio':zoom?'/Retalhos-Zoom':'/Retalhos-FPS-3060');
const game=await readFile(dir+'/jogo.html','utf8');
assert(game.includes(green?'verdesVale.':fields?'camposVale.':flow?'fluxoVale.':opening?'inicioVale.':zoom?'zoomvale.':'fpsvale.'));
if(!zoom)assert(game.replaceAll('fpsvale.','jardimvale.')===await readFile(root+'/ensaio.html','utf8'));
const browser=await launch(['--ignore-gpu-blocklist']);
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'&&!/net::ERR_|favicon|fonts\.g/.test(m.text()))errors.push(m.text())});
  await page.goto(pathToFileURL(dir+'/Jogar.html').href,{waitUntil:'commit'});
  await page.waitForURL('**/jogo.html?**');
  if(zoom)assert.equal(new URL(page.url()).searchParams.get('preparo'),'zoom');
  if(fields)assert.equal(new URL(page.url()).searchParams.get('lotes'),green?'verdes':'talhoes');
  await page.waitForFunction(()=>window.__stats?.tiles===13&&!document.getElementById('boot')&&window.__visualState().pose.at[3]===3.15,null,{timeout:90000});
  await page.waitForTimeout(3500);
  await page.screenshot({path:root+'/entrada.jpg',quality:94});
  await page.evaluate(()=>window.__ghostBest(10));
  assert(await page.evaluate(()=>window.__placeGhost()));
  await page.waitForFunction(()=>window.__visualState().tiles===14&&!window.__pending().drops);
  await page.evaluate(()=>window.__undoMove());
  await page.waitForFunction(()=>window.__visualState().tiles===13);
  if(zoom) {
    for(const z of [30,7,30,7]){
      await page.evaluate(z=>window.__goto(0,0,z),z);
      await page.waitForTimeout(1500);
    }
    assert.equal(await page.evaluate(()=>window.__visualState().trees.far),false);
  }
  console.log('Abertura, encaixe e desfazer',await page.evaluate(()=>[window.__stats.gpu,window.__stats.backend]));
  if (green) for (const name of ['Brasil','Chamonix']) {
    await page.goto(pathToFileURL(dir+'/'+name+'.html').href,{waitUntil:'commit'});
    await page.waitForURL('**/jogo.html?**');
    assert.equal(new URL(page.url()).searchParams.get('theme'),name.toLowerCase());
    await page.waitForFunction(()=>window.__stats?.tiles===1001 && !document.getElementById('boot') &&
      !window.__visualState().settling,null,{timeout:150000});
    const [x,y,z,dist,yaw]=await page.evaluate(()=>window.__visualState().pose.at);
    assert(Math.abs(x-40.5)<0.001 && Math.abs(z-4.330127)<0.001 && Math.abs(y-0.3)<0.001 && dist===7 && yaw===3.75);
    console.log(name,'em repouso na encosta',x,y,z);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
