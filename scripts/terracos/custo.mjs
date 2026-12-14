// Mede os três vales no enquadramento inicial, com o mesmo nível de detalhe por tema.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launch } from '../browser.mjs';
import { waitForVisualReady } from '../visual-ready.mjs';
import { landscapes } from './paisagens.mjs';
const url = pathToFileURL(process.argv[2] || '.cache/terracos-regionais/Retalhos-Terracos/Retalhos.html');
const browser = await launch(['--ignore-gpu-blocklist']);
try {
  for(const [theme,{seed,auto,q,r,cams}] of Object.entries(landscapes)) {
    if (process.env.THEMES && !process.env.THEMES.split(',').includes(theme)) continue;
    const rows=[];
    let ref;
    for(const style of ['base','capim','pedra']) {
      const page = await browser.newPage({viewport:{width:1680,height:1050}});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
      url.search='mode=terra&viva=1&segue=0&quality=high&time=day&timescale=0&theme='+theme+'&seed='+seed+'&auto='+auto+'&magra=regional&talude='+style;
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(n=>window.__stats?.tiles===n && !document.getElementById('boot'),auto+1,{timeout:90000});
      await page.evaluate(args=>window.__goto(...args),[q,r,...cams.jogo]);
      const ready=await waitForVisualReady(page,{timeoutMs:60000,stableFrames:10,minWaitMs:1800});
      assert.equal(ready.status,'estavel');
      const {trees,pose,quality,light,backend,tiles,buffer}=ready.last;
      const state={trees,pose,quality,light,backend,tiles,buffer};
      if(ref) assert.deepEqual(state,ref);
      ref=state;
      const data=await page.evaluate(async()=>{
        // A sombra em cache às vezes é refeita. Uma leitura isolada pode pegar
        // exatamente esse quadro. Relatamos a mediana e o pico de 11 atualizações.
        const samples=[];
        let last;
        const start=Date.now();
        while (samples.length<11) {
          if(Date.now()-start>30000) throw Error('Estatísticas do render pararam');
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if (last===window.__stats) continue;
          last=window.__stats;
          samples.push(last);
        }
        samples.sort((a,b)=>a.triangles-b.triangles);
        const {calls,triangles,instances,backend}=samples[5];
        const ground=Object.fromEntries(Object.entries(window.__sceneSig().pieces).map(([k,v])=>[k,v.ground]));
        return {backend,calls,triangles,peakTriangles:samples[10].triangles,instances,ground};
      });
      assert.deepEqual(errors,[]);
      await page.close();
      rows.push(data);
      const {ground,...metrics}=data;
      const baked=Object.values(ground).reduce((sum,g)=>sum+Number(g.split(':')[0]),0);
      const changed=Object.keys(ground).filter(k=>ground[k]!==rows[0].ground[k]);
      console.log(JSON.stringify({theme,style,...metrics,baked,changed}));
      if (style!=='base') {
        const before=Object.values(rows[0].ground).reduce((sum,g)=>sum+Number(g.split(':')[0]),0);
        assert.ok(baked < before*1.10,theme+' ultrapassou o orçamento do chão');
      }
    }
    // Só a pedra recebe juntas. A coincidência de alturas é conferida em emendas.ts.
    assert.notDeepEqual(rows[1].ground,rows[2].ground);
    assert.notDeepEqual(rows[0].ground,rows[1].ground);
    assert.deepEqual(Object.keys(rows[0].ground),Object.keys(rows[2].ground));
  }
} finally {await browser.close()}
