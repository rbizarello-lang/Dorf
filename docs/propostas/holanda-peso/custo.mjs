// Custo da Holanda de perto (300 peças, Alta, WebGL2). Com o build servido:
//   node docs/propostas/holanda-peso/custo.mjs http://127.0.0.1:4173/ <rótulo> [zoom=9|14|pan]
// Grava a captura e o JSON (estatísticas, lotes, camadas) em .cache/holanda-peso/.
import { launch } from '../../../scripts/browser.mjs';
import fs from 'node:fs';
const OUT = '.cache/holanda-peso';
fs.mkdirSync(OUT, { recursive: true });
const [,, base, label, zoom = '9', extra = ''] = process.argv;
const q = `theme=holanda&stress=300&quality=high&seed=42&viva=1&timescale=0&webgl${zoom !== 'pan' ? '&zoom=' + zoom : ''}${extra ? '&' + extra : ''}`;
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|net::|favicon/.test(m.text())) errors.push(m.text()); });
await page.goto(base + '?' + q, { timeout: 300000 });
await page.waitForFunction(() => window.__stats?.steps > 90 && !window.__pending?.().queue, null, { timeout: 600000, polling: 1000 });
await page.waitForTimeout(3000);
const data = await page.evaluate(() => new Promise(resolve => {
  let left = 40, best;
  const sample = () => {
    const s = structuredClone(window.__stats);
    if (!best || s.shadowDraws < best.shadowDraws || (s.shadowDraws === best.shadowDraws && s.triangles < best.triangles)) best = s;
    if (--left) requestAnimationFrame(sample); else resolve({ stats: best, pools: window.__pools(), tiers: window.__tiers?.() });
  };
  requestAnimationFrame(sample);
}));
await page.screenshot({ path: `${OUT}/${label}-${zoom}.png` });
fs.writeFileSync(`${OUT}/${label}-${zoom}.json`, JSON.stringify({ q, ...data, errors }, null, 1));
const s = data.stats;
console.log(label, zoom, 'tris', s.triangles, 'calls', s.calls ?? s.drawCalls, 'inst', s.instances, 'shadowDraws', s.shadowDraws, 'errors', errors.length);
await browser.close();
