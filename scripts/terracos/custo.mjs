// Compara um vale com concentração alta de lavanda. O recorte só muda o chão.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launch } from '../browser.mjs';
import { waitForVisualReady } from '../visual-ready.mjs';
const url = pathToFileURL(process.argv[2] || '.cache/taludes/Retalhos-Taludes/Retalhos.html');
const browser = await launch(['--ignore-gpu-blocklist']);
const rows=[];
let ref;
try {
  for(const style of ['base','capim','pedra']) {
    const page = await browser.newPage({viewport:{width:1680,height:1050}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
    url.search='mode=terra&viva=1&segue=0&quality=high&time=day&timescale=0&theme=provenca&seed=26&auto=39&magra=regional&talude='+style;
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__stats?.tiles===40 && !document.getElementById('boot'),null,{timeout:90000});
    await page.evaluate(()=>window.__goto(-1,-2,6.4,-.05,-.26,.54));
    const ready=await waitForVisualReady(page,{timeoutMs:60000,stableFrames:10,minWaitMs:1800});
    assert.equal(ready.status,'estavel');
    const {trees,pose,quality,light,backend,tiles,buffer}=ready.last;
    const state={trees,pose,quality,light,backend,tiles,buffer};
    if(ref) assert.deepEqual(state,ref);
    ref=state;
    const data=await page.evaluate(()=>{
      const {calls,triangles,instances,backend}=window.__stats;
      const ground=Object.fromEntries(Object.entries(window.__sceneSig().pieces).map(([k,v])=>[k,v.ground]));
      return {backend,calls,triangles,instances,ground};
    });
    assert.deepEqual(errors,[]);
    await page.close();
    rows.push(data);
    const {ground,...metrics}=data;
    const baked=Object.values(ground).reduce((sum,g)=>sum+Number(g.split(':')[0]),0);
    const changed=Object.keys(ground).filter(k=>ground[k]!==rows[0].ground[k]);
    console.log(JSON.stringify({style,...metrics,baked,changed}));
  }
  // Chunk.groundDigest guarda a contagem e as somas de posição antes do RGB.
  // A pedra tem de mudar as cores sem alterar o desenho do capim.
  const mesh=row=>Object.fromEntries(Object.entries(row.ground).map(([k,d])=>[k,d.split(',').slice(0,3)]));
  assert.deepEqual(mesh(rows[1]),mesh(rows[2]));
  assert.notDeepEqual(rows[1].ground,rows[2].ground);
  assert.notDeepEqual(mesh(rows[0]),mesh(rows[1]));
} finally {await browser.close()}
