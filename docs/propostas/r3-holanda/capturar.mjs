import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
const [htmlPath, outPath, stage, group = 'agua'] = process.argv.slice(2);
const out = path.resolve(outPath);
await fs.mkdir(out, { recursive: true });
const html = await fs.readFile(htmlPath);
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const common = 'mode=zen&seed=11&auto=45&viva=1&time=day&quality=high&timescale=0.01';
const groups = {
  agua: [
    ['inverno-panorama', 'theme=inverno'],
    ['inverno-perto', 'theme=inverno&zoom=9&focus=4'],
    ['inverno-rasante', 'theme=inverno&zoom=20&pitch=0.4&yaw=1.2'],
    ['holanda-dourada', 'theme=holanda&time=golden'],
    ['oriente-rio', 'theme=oriental&focus=4&zoom=6'],
    ['inverno-webgl', 'theme=inverno&webgl'],
  ],
  noite: [
    ['chamonix-vila', 'theme=chamonix&time=night&focus=3&zoom=7'],
    ['egito-panorama', 'theme=egito&time=night'],
    ['egito-vila', 'theme=egito&time=night&focus=3&zoom=7'],
    ['holanda-noite', 'theme=holanda&time=night'],
    ['inverno-noite', 'theme=inverno&time=night'],
    ['chamonix-webgl', 'theme=chamonix&time=night&focus=3&zoom=7&webgl'],
  ],
  chao: [
    ['brasil-panorama', 'theme=brasil'],
    ['brasil-perto', 'theme=brasil&focus=0&zoom=6'],
    ['brasil-vila', 'theme=brasil&focus=3&zoom=6'],
    ['egito-perto', 'theme=egito&focus=0&zoom=6'],
    ['oriente', 'theme=oriental'],
    ['brasil-webgl', 'theme=brasil&webgl'],
  ],
  holanda: [
    ['holanda-panorama', 'theme=holanda'],
    ['holanda-vila', 'theme=holanda&focus=3&zoom=6'],
    ['holanda-canal', 'theme=holanda&focus=4&zoom=6'],
    ['holanda-noite', 'theme=holanda&time=night&focus=3&zoom=7'],
    ['holanda-valor', 'theme=holanda&valor'],
    ['holanda-webgl', 'theme=holanda&focus=3&zoom=6&webgl'],
  ],
};
const quality = process.env.QUALITY ?? 'high';
const themes = (process.env.THEMES ?? 'holanda,egito,oriental,brasil,inverno,guanabara,chamonix').split(',');
const specs = group === 'custo' ? themes.flatMap(theme => [['custo-' + theme, 'theme=' + theme + '&stress=300&quality=' + quality + '&seed=42&viva=1&timescale=0'], ['custo-perto-' + theme, 'theme=' + theme + '&stress=300&quality=' + quality + '&seed=42&viva=1&timescale=0&zoom=9']]) : groups[group];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] });
const records = [];
try {
  for (const [name, extra] of specs) {
    const q = group === 'custo' ? new URLSearchParams(extra) : new URLSearchParams(common);
    if (group !== 'custo') for (const [k, v] of new URLSearchParams(extra)) q.set(k, v);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|net::|favicon/.test(m.text())) errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/?${q}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__stats?.steps > 90 && !window.__pending?.().queue, null, { timeout: 150000 });
    await page.waitForTimeout(1500);
    if (group !== 'custo') await page.screenshot({ path: path.join(out, stage + '-' + name + '.jpg'), type: 'jpeg', quality: 91, timeout: 120000 });
    const data = await page.evaluate(() => new Promise(resolve => {
      let left = 60, best;
      const sample = () => {
        const s = structuredClone(window.__stats);
        if (!best || s.shadowDraws < best.shadowDraws || (s.shadowDraws === best.shadowDraws && s.triangles < best.triangles)) best = s;
        if (--left) requestAnimationFrame(sample);
        else resolve({ stats: best, load: window.__load, pending: window.__pending?.(), sampleFrames: 60 });
      };
      requestAnimationFrame(sample);
    }));
    if (!data.stats.gpu || /swiftshader|llvmpipe|lavapipe|software/i.test(data.stats.gpu)) throw new Error('É necessária uma GPU física: ' + data.stats.gpu);
    if (data.stats.backend !== (q.has('webgl') ? 'webgl2' : 'webgpu')) throw new Error('Backend inesperado');
    const record = { name, query: String(q), ...data, errors };
    records.push(record);
    await fs.writeFile(path.join(out, stage + '-' + group + '.json'), JSON.stringify({ browser: browser.version(), viewport: [1280, 800], records }, null, 2));
    console.log(JSON.stringify({ name, ...data.stats, errors }));
    if (errors.length) throw new Error(errors.join('\n'));
    await context.close();
  }
} finally { await browser.close(); await new Promise(r => server.close(r)); }
