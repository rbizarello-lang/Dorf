// Benchmark serial em GPU física: conserva o protocolo do #bench e as amostras para auditoria.
import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const out = path.resolve(process.argv[2] ?? 'docs/propostas/otimizacao/gpu-2026-12-05');
await fs.mkdir(out, { recursive: true });
const html = await fs.readFile('dist/index.html');
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const args = ['--use-angle=d3d11', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist'];
const executablePath = process.env.CHROMIUM_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const themes = (process.env.THEMES ?? 'holanda,egito,oriental,brasil,inverno,chamonix,provenca,novainglaterra,capadocia').split(',');
const times = (process.env.TIMES ?? 'day,night').split(',');
const stages = process.env.NATIVE === '1' ? [{ mode: 'tudo', level: '' }] :
  (process.env.MODES ?? 'classico,relevo').split(',').flatMap(mode =>
    (process.env.LEVELS ?? 'high,ultra').split(',').map(level => ({ mode, level })));
let browser = await chromium.launch({ executablePath, args });
const gpuState = () => {
  const text = execFileSync('nvidia-smi', ['--query-gpu=memory.used,memory.total,utilization.gpu,temperature.gpu,clocks.gr', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim();
  const [usedMiB, totalMiB, utilization, temperature, clockMHz] = text.split(',').map(Number);
  return { usedMiB, totalMiB, utilization, temperature, clockMHz };
};
const metadata = {
  base: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  buildSha256: createHash('sha256').update(html).digest('hex'),
  driver: execFileSync('nvidia-smi', ['--query-gpu=driver_version', '--format=csv,noheader'], { encoding: 'utf8' }).trim(),
  started: new Date().toISOString(), browser: browser.version(), executablePath, args,
  cpu: os.cpus()[0].model, cores: os.cpus().length, memoryGB: os.totalmem() / 2 ** 30,
  os: `${os.type()} ${os.release()} ${os.arch()}`, viewport: [1920, 1080], deviceScaleFactor: 1,
  protocol: 'Semente 7, 60 jogadas, 15 s por nível; etapas do #bench em páginas isoladas. Telemetria ampliada sem alterar o desenho.',
};
try {
  if (process.env.RESUME === '1') {
    let previous;
    try { previous = JSON.parse(await fs.readFile(path.join(out, 'ambiente.json'), 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (previous) {
      for (const key of ['base', 'buildSha256', 'browser', 'driver']) if (previous[key] !== metadata[key]) throw new Error(`A retomada mudou ${key}; use outra pasta para não misturar ambientes.`);
      metadata.started = previous.started;
      metadata.resumed = [...(previous.resumed ?? []), new Date().toISOString()];
    }
  }
  await fs.writeFile(path.join(out, 'ambiente.json'), JSON.stringify(metadata, null, 2));
  for (const theme of themes) for (const time of times) for (const { mode, level } of stages) {
    const filename = path.join(out, `${theme}-${time}-${mode}-${level || 'todos'}.json`);
    if (process.env.RESUME === '1') {
      try {
        const previous = JSON.parse(await fs.readFile(filename, 'utf8'));
        if (previous.bench?.done && previous.errors?.length === 0 && previous.stats?.backend === 'webgpu') {
          console.log(`Já medido: ${theme}/${time}/${mode}/${level}`); continue;
        }
      } catch {}
    }
    // O contador do driver ainda pode refletir o último segundo da página encerrada.
    await new Promise(r => setTimeout(r, 1800));
    let gpuBefore = gpuState();
    for (let retry = 0; (gpuBefore.utilization > 30 || gpuBefore.totalMiB - gpuBefore.usedMiB < 2048) && retry < 150; retry++) {
      if (retry === 3) console.log('Aguardando a GPU ficar livre antes de abrir o próximo caso…');
      await new Promise(r => setTimeout(r, 1800));
      gpuBefore = gpuState();
    }
    if (gpuBefore.totalMiB - gpuBefore.usedMiB < 2048 && process.env.ALLOW_BUSY_GPU !== '1') throw new Error('Menos de 2 GiB de VRAM livres; descarregue outras cargas antes de medir.');
    if (gpuBefore.utilization > 30 && process.env.ALLOW_BUSY_GPU !== '1') throw new Error('A GPU está ocupada antes da medição; aguarde a outra carga terminar.');
    browser ??= await chromium.launch({ executablePath, args });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    if (process.env.TRACE === '1') await page.addInitScript(() => {
      const trace = window.__benchTrace = { pipelines: [], submissions: [], longTasks: [], longFrames: [], gaps: [] };
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) trace.longTasks.push({ start: e.startTime, ms: e.duration });
      }).observe({ type: 'longtask', buffered: true });
      if (PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')) new PerformanceObserver(list => {
        for (const e of list.getEntries()) trace.longFrames.push(e.toJSON());
      }).observe({ type: 'long-animation-frame', buffered: true });
      let previous;
      const frame = now => { if (previous !== undefined && now - previous > 40) trace.gaps.push({ start: previous, ms: now - previous }); previous = now; requestAnimationFrame(frame); };
      requestAnimationFrame(frame);
      if (typeof GPUDevice !== 'undefined') for (const key of ['createRenderPipeline', 'createRenderPipelineAsync', 'createShaderModule']) {
        const original = GPUDevice.prototype[key];
        GPUDevice.prototype[key] = function (...args) {
          const start = performance.now();
          const value = original.apply(this, args);
          const record = () => trace.pipelines.push({ kind: key, start, ms: performance.now() - start, label: args[0]?.label });
          if (key.endsWith('Async')) return value.then(result => { record(); return result; });
          record(); return value;
        };
      }
      if (typeof GPUQueue !== 'undefined') {
        const original = GPUQueue.prototype.submit;
        GPUQueue.prototype.submit = function (...args) { const start = performance.now(); const result = original.apply(this, args); const ms = performance.now() - start; if (ms > 1) trace.submissions.push({ start, ms }); return result; };
      }
    });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|net::ERR_|favicon/.test(m.text())) errors.push(m.text()); });
    const url = `http://127.0.0.1:${server.address().port}/?theme=${theme}&time=${time}&mode=${mode === 'tudo' ? 'classico' : mode}${level ? `&quality=${level}&benchlevel=${level}` : ''}#bench=${mode}`;
    console.log(`Medindo: ${theme}/${time}/${mode}/${level}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__stats?.steps > 5 && window.__bench, null, { timeout: 120000 });
    const gpu = await page.evaluate(() => window.__stats.gpu);
    if (!gpu || /swiftshader|llvmpipe|lavapipe|software/i.test(gpu)) throw new Error(`GPU física obrigatória: ${gpu}`);
    let count = 0;
    const deadline = Date.now() + 600000;
    while (Date.now() < deadline) {
      await page.waitForTimeout(1500);
      const data = await page.evaluate(() => ({ bench: window.__bench, stats: window.__stats, trace: window.__benchTrace, themeLabel: document.getElementById('btn-theme')?.textContent, timeLabel: document.getElementById('btn-time')?.textContent, quality: document.getElementById('btn-quality')?.textContent }));
      if (data.stats.backend !== 'webgpu') throw new Error(`Backend inesperado: ${data.stats.backend}`);
      await fs.writeFile(filename, JSON.stringify({ theme, time, url, gpuBefore, captured: new Date().toISOString(), ...data, errors }, null, 2));
      if (data.bench.rows.length > count) {
        for (const row of data.bench.rows.slice(count)) console.log(JSON.stringify({ theme, time, mode: row.mode, quality: row.quality, fps: row.meanFps, low1: row.low1Fps, cpu: row.cpuMs, gpu: row.gpuMeanMs, samples: row.gpuSamples.length }));
        count = data.bench.rows.length;
      }
      if (errors.length) throw new Error(errors.join('\n'));
      if (data.bench.done) break;
    }
    const done = await page.evaluate(() => window.__bench.done);
    if (!done) throw new Error('O benchmark não terminou no prazo');
    await context.close();
    // Um processo por caso também libera caches e recursos do driver entre temas.
    await browser.close(); browser = null;
  }
} finally { await browser?.close(); await new Promise(r => server.close(r)); }
