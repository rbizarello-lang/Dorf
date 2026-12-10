// Capturas e conferência interativa da rodada 4; executar sem outro teste de GPU em paralelo.
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const [htmlPath = 'dist/index.html', output = 'docs/propostas/r4-conferencia', group = 'prancha', stage = 'main'] = process.argv.slice(2);
const out = path.resolve(output);
await fs.mkdir(out, { recursive: true });
const html = await fs.readFile(htmlPath);
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const headless = process.env.HEADFUL !== '1';
const launch = () => chromium.launch({ headless, executablePath: process.env.CHROMIUM_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] });
let browser = await launch();
const browserVersion = browser.version();
const themes = ['holanda', 'egito', 'oriental', 'brasil', 'inverno', 'chamonix', 'provenca', 'novainglaterra', 'capadocia'];
const records = [];
const base = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const started = new Date().toISOString();
const gpuState = () => {
  const values = execFileSync('nvidia-smi', ['--query-gpu=memory.used,memory.total,utilization.gpu', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim().split(',').map(Number);
  return { usedMiB: values[0], totalMiB: values[1], utilization: values[2] };
};
const bounded = async (work, ms = 90000) => {
  let timer;
  try { return await Promise.race([work, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('A animação não respondeu no prazo')), ms); })]); }
  finally { clearTimeout(timer); }
};
async function save() { await fs.writeFile(path.join(out, `${stage}-${group}.json`), JSON.stringify({ base, started, browser: browserVersion, headless, buildSha256: createHash('sha256').update(html).digest('hex'), viewport: [1920, 1080], records }, null, 2)); }
async function scene(name, extra, action) {
  if (process.env.FILTER && !name.includes(process.env.FILTER)) return;
  await new Promise(r => setTimeout(r, 1800));
  let gpuBefore = gpuState();
  if (group === 'maquete-custo') {
    for (let retry = 0; (gpuBefore.utilization > 30 || gpuBefore.totalMiB - gpuBefore.usedMiB < 2048) && retry < 150; retry++) {
      if (retry === 3) console.log('Aguardando a GPU ficar livre para medir a Maquete…');
      await new Promise(r => setTimeout(r, 1800)); gpuBefore = gpuState();
    }
    if (gpuBefore.utilization > 30 || gpuBefore.totalMiB - gpuBefore.usedMiB < 2048) throw new Error('GPU ocupada antes da medição da Maquete; retome sem a outra carga.');
  }
  browser ??= await launch();
  const query = new URLSearchParams('mode=zen&seed=11&auto=45&viva=1&quality=high&time=day&timescale=0.01&gpu&debug');
  for (const [k, v] of new URLSearchParams(extra)) query.set(k, v);
  for (const [k, v] of new URLSearchParams(process.env.EXTRA_QUERY ?? '')) query.set(k, v);
  if (process.env.NO_GPU_TIMER === '1') query.delete('gpu');
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|net::ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?${query}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__stats?.steps > 120 && !window.__pending?.().queue, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const stats = await page.evaluate(() => window.__stats);
  if (!stats.gpu || /swiftshader|llvmpipe|lavapipe|software/i.test(stats.gpu)) throw new Error('GPU física obrigatória');
  if (stats.backend !== (query.has('webgl') ? 'webgl2' : 'webgpu')) throw new Error('Backend inesperado');
  const record = { name, query: String(query), captured: new Date().toISOString(), gpuBefore, stats, images: [], errors };
  const shot = async suffix => {
    await page.addStyleTag({ content: '#stats { display: none !important; }' });
    const file = `${stage}-${name}${suffix ? '-' + suffix : ''}.jpg`;
    await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 93 });
    record.images.push(file);
  };
  const measure = async (seconds = 12) => page.evaluate(async seconds => {
    window.__gpu();
    const perf = await window.__perf(seconds);
    const gpu = window.__gpu();
    return { perf, gpu, stats: window.__stats };
  }, seconds);
  try {
    if (action) await bounded(action({ page, record, shot, measure }), 180000);
    else await shot('');
  } catch (error) { record.failure = String(error); }
  records.push(record);
  await save();
  console.log(JSON.stringify({ name, images: record.images.length, errors: [...new Set(errors)], failure: record.failure }));
  await context.close();
  await browser.close(); browser = null;
}
try {
  if (group === 'prancha') {
    for (const theme of themes) for (const time of ['day', 'night']) await scene(`${theme}-${time}`, `theme=${theme}&time=${time}`);
  } else if (group === 'chamonix') {
    for (const [name, q] of [
      ['noite-panorama', 'time=night&focus=3&zoom=18'],
      ['noite-vila', 'time=night&focus=3&zoom=7'],
      ['noite-rasante', 'time=night&focus=3&zoom=11&pitch=0.45&yaw=1.2'],
      ['dia-vila', 'time=day&focus=3&zoom=7'],
      ['noite-ultra', 'time=night&focus=3&zoom=7&quality=ultra'],
      ['noite-webgl', 'time=night&focus=3&zoom=7&webgl'],
    ]) await scene(name, 'theme=chamonix&' + q, async ({ shot, measure, record }) => {
      await shot(''); record.cost = process.env.VISUAL_ONLY === '1' ? null : await measure();
    });
  } else if (group === 'maquete-troca') {
    for (const backend of ['webgpu', 'webgl']) for (const quality of ['high', 'ultra']) {
      await scene(`maquete-${backend}-${quality}`, `theme=holanda&quality=${quality}${backend === 'webgl' ? '&webgl' : ''}`, async ({ page, record, shot, measure }) => {
        record.before = await page.evaluate(() => ({ mini: window.__mini(), tiles: window.__tiles(), signature: window.__sceneSig(), pref: localStorage.getItem('retalhos.maquete') }));
        await shot('desligada');
        record.costBefore = await measure();
        record.toggles = [];
        const toggleCount = [1, 2, 4].includes(Number(process.env.TOGGLE_COUNT)) ? Number(process.env.TOGGLE_COUNT) : 4;
        for (const state of ['ligada', 'desligada-novamente', 'religada', 'final-desligada'].slice(0, toggleCount)) {
          const result = await page.evaluate(async () => {
            const samples = []; let prev = performance.now(); const end = prev + 3500;
            const timing = new Promise(resolve => {
              const frame = now => { samples.push(now - prev); prev = now; if (now < end) requestAnimationFrame(frame); else resolve(samples.slice(1)); };
              requestAnimationFrame(frame);
            });
            const t0 = performance.now();
            document.getElementById('btn-a11y').click();
            document.querySelector('input[name="maquete"]').click();
            document.querySelector('form.a11y button').click();
            const handlerMs = performance.now() - t0;
            return { handlerMs, frames: await timing, mini: window.__mini(), pref: localStorage.getItem('retalhos.maquete'), tiles: window.__tiles() };
          });
          record.toggles.push({ state, ...result });
          await shot(state);
          if (state === 'ligada') record.costOn = await measure();
        }
        record.after = await page.evaluate(() => ({ mini: window.__mini(), signature: window.__sceneSig(), stats: window.__stats }));
      });
    }
  } else if (group === 'maquete-custo') {
    for (const quality of ['high', 'ultra']) for (const rep of [1, 2, 3]) {
      const parts = rep % 2 ? ['0', 'base', 'foco', 'base.foco.tinta'] : ['base.foco.tinta', 'foco', 'base', '0'];
      for (const part of parts) await scene(`custo-${quality}-${rep}-${part}`, `theme=holanda&quality=${quality}&miniatura=${part}&timescale=1`, async ({ record, measure, shot }) => {
        record.cost = await measure(15);
        if (rep === 1) await shot('');
      });
    }
  } else if (group === 'encaixe') {
    for (const backend of ['webgpu', 'webgl']) for (const time of ['day', 'night']) for (const enabled of [true, false]) {
      await scene(`encaixe-${backend}-${time}-${enabled ? 'aceso' : 'controle'}`, `theme=holanda&time=${time}&auto=24&timescale=0.25${enabled ? '' : '&realce=0'}${backend === 'webgl' ? '&webgl' : ''}`, async ({ page, shot, record }) => {
        await page.evaluate(() => window.__ghostBest(6));
        await page.waitForTimeout(1500);
        await shot('antes');
        record.placed = await page.evaluate(() => { const ok = window.__placeGhost(); window.__land(); return ok; });
        await page.waitForTimeout(450); await shot('pico');
        await page.waitForTimeout(1600); await shot('cauda');
        await page.waitForTimeout(4200); await shot('fim');
        record.after = await page.evaluate(() => window.__stats);
      });
    }
  } else if (group === 'chuva') {
    for (const backend of ['webgpu', 'webgl']) for (const quality of ['high', 'ultra']) {
      await scene(`chuva-${backend}-${quality}`, `theme=brasil&focus=3&zoom=9&quality=${quality}&timescale=1${backend === 'webgl' ? '&webgl' : ''}`, async ({ page, shot, measure, record }) => {
        await shot('seca');
        await page.evaluate(() => window.__weather('rain', 8));
        await page.waitForTimeout(1300);
        await shot('parada');
        record.cost = await measure(8);
        await page.mouse.move(900, 550); await page.mouse.down({ button: 'right' });
        for (let i = 0; i < 6; i++) {
          await page.mouse.move(940 + i * 42, 550 + i * 5, { steps: 5 });
          await page.waitForTimeout(100); await shot('giro-' + i);
        }
        await page.mouse.up({ button: 'right' });
        await page.waitForTimeout(700); await shot('apos-giro');
        await page.evaluate(() => window.__weather(null));
        // A saída do clima leva 2,5 s; a imagem final precisa esperar a transição terminar.
        await page.waitForTimeout(3500); await shot('final');
      });
    }
  } else throw new Error('Grupo desconhecido: ' + group);
} finally { await browser?.close(); await new Promise(r => server.close(r)); }
if (records.some(r => r.failure || r.errors.length)) process.exitCode = 1;
