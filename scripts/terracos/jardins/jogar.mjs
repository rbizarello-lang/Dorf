import { launch } from '../../browser.mjs';
import { waitForVisualReady } from '../../visual-ready.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser=await launch(['--ignore-gpu-blocklist']);
const folder=pathToFileURL('.cache/jardins/Retalhos-Jardins/').href;
try{
 const p=await browser.newPage({viewport:{width:1366,height:860}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(folder+'Comparar.html');
 for(const key of await p.locator('option').evaluateAll(list=>list.map(v=>v.value))){
   await p.selectOption('#tema',key);
   await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
   assert.match(await p.getAttribute('#jogar','href'), /jardins=vivos&agua=indexada/);
 }
 await p.selectOption('#tema','polder');
 await p.click('[data-v="100"]');await p.click('[data-v="50"]');
 await p.screenshot({path:'.cache/jardins/atlas.jpg',quality:96,type:'jpeg',fullPage:true});
 await p.goto(folder+'Jogar.html',{waitUntil:'commit'});
 await p.waitForURL('**/jogo.html?**');
 await p.waitForFunction(()=>window.__stats?.tiles===13&&!document.getElementById('boot'),null,{timeout:90000});
 const ready=await waitForVisualReady(p);
 assert.equal(ready.status,'estavel');
 await p.screenshot({path:'.cache/jardins/abertura.jpg',type:'jpeg',quality:93});
 const dist=ready.last.pose.at[3]; assert.equal(dist,3.15);
 await p.mouse.move(763,373);await p.mouse.wheel(0,520);
 await p.waitForFunction(d=>window.__visualState().pose.at[3]>d+0.4,dist);
 await p.evaluate(()=>{window.__ghostBest(10)});
 assert(await p.evaluate(()=>window.__placeGhost()));
 await p.waitForFunction(()=>window.__visualState().tiles===14&&!window.__pending().drops);
 await p.evaluate(()=>window.__undoMove());
 await p.waitForFunction(()=>window.__visualState().tiles===13);
 await p.evaluate(()=>window.__rebuildScene());
 assert.equal((await waitForVisualReady(p)).status,'estavel');
 console.log('Atlas, abertura, zoom, encaixe, desfazer, reconstrução',dist);
 assert.deepEqual(errors,[]);
} finally { await browser.close() }
