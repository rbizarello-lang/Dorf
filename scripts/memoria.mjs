// Memória JS de uma cena, depois da coleta de lixo: total, vetores (ArrayBuffer), objetos, números soltos e código,
// e de onde vêm os vetores vivos. O `stress.mjs` mostra o heap sem coletar o lixo; este é o número que fica.
// A origem dos vetores (pilha de quem criou) só é legível num build sem minificar:
//   npx vite build --minify false --outDir .cache/dist-dev && (cd .cache/dist-dev && python3 -m http.server 4174) &
//   BASE=http://127.0.0.1:4174/ node scripts/memoria.mjs
// Uso: node scripts/memoria.mjs ["stress=300&quality=high&seed=42"]   (BASE como nos outros scripts)
import { launch } from './browser.mjs';

const base = process.env.BASE ?? 'http://127.0.0.1:4173/';
const q = process.argv[2] ?? 'stress=300&quality=high&seed=42';
const browser = await launch(['--js-flags=--expose-gc']);
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// Anota quem cria cada ArrayBuffer (por referência fraca: não segura nada vivo).
await page.addInitScript(() => {
  const seen = new WeakSet();
  const refs = [];
  const note = (buf) => {
    if (!(buf instanceof ArrayBuffer) || seen.has(buf)) return;
    seen.add(buf);
    const where = new Error().stack.split('\n').slice(3, 6).map((l) => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^)]*\)?/, '').trim()).filter(Boolean).join(' < ');
    refs.push([new WeakRef(buf), where]);
  };
  for (const name of ['Float32Array', 'Float64Array', 'Uint8Array', 'Uint16Array', 'Uint32Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Uint8ClampedArray', 'ArrayBuffer']) {
    window[name] = new Proxy(window[name], {
      construct(target, args, newTarget) {
        const o = Reflect.construct(target, args, newTarget);
        note(o.buffer ?? o);
        return o;
      },
    });
  }
  window.__buffers = () => {
    const by = new Map();
    let total = 0;
    for (const [ref, where] of refs) {
      const b = ref.deref();
      if (!b) continue;
      total += b.byteLength;
      const a = by.get(where) ?? [0, 0];
      a[0] += b.byteLength;
      a[1]++;
      by.set(where, a);
    }
    return { total, top: [...by].sort((x, y) => y[1][0] - x[1][0]).slice(0, 12) };
  };
});
await page.goto(`${base}?${q}&webgl`, { timeout: 120000 });
await page.waitForFunction(() => window.__load && window.__stats, null, { timeout: 240000 });
await page.waitForTimeout(8000);
const cdp = await page.context().newCDPSession(page);
await cdp.send('HeapProfiler.enable');
await cdp.send('HeapProfiler.collectGarbage');
await cdp.send('HeapProfiler.collectGarbage');
const { used, tiles } = await page.evaluate(() => ({ used: performance.memory.usedJSHeapSize, tiles: window.__load.tiles }));
let chunks = [];
cdp.on('HeapProfiler.addHeapSnapshotChunk', (e) => chunks.push(e.chunk));
await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
const snap = JSON.parse(chunks.join(''));
chunks = null;
const fields = snap.snapshot.meta.node_fields, N = fields.length;
const iType = fields.indexOf('type'), iName = fields.indexOf('name'), iSize = fields.indexOf('self_size');
const types = snap.snapshot.meta.node_types[0];
const sum = { vetores: 0, objetos: 0, numeros: 0, textos: 0, codigo: 0, outros: 0 };
for (let i = 0; i < snap.nodes.length; i += N) {
  const type = types[snap.nodes[i + iType]], name = snap.strings[snap.nodes[i + iName]], size = snap.nodes[i + iSize];
  if (name === 'system / JSArrayBufferData') sum.vetores += size;
  else if (type === 'object' || type === 'array') sum.objetos += size;
  else if (type === 'number') sum.numeros += size;
  else if (type.includes('string') || name === 'system / ExternalStringData') sum.textos += size;
  else if (type === 'code' || type === 'closure') sum.codigo += size;
  else sum.outros += size;
}
const mb = (x) => (x / 1e6).toFixed(1);
console.log(`${q}: ${tiles} peças, ${mb(used)} MB depois da coleta (${(used / 1e6 / tiles).toFixed(2)} MB por peça)`);
console.log(`  vetores ${mb(sum.vetores)} | objetos e listas ${mb(sum.objetos)} | números soltos ${mb(sum.numeros)} | textos ${mb(sum.textos)} | código ${mb(sum.codigo)} | outros ${mb(sum.outros)} (MB)`);
const bufs = await page.evaluate(() => window.__buffers());
console.log(`  vetores vivos por origem (${mb(bufs.total)} MB):`);
for (const [where, [bytes, n]] of bufs.top) console.log(`  ${mb(bytes).padStart(7)} MB ${String(n).padStart(5)}  ${where || '(sem nome)'}`);
await browser.close();
