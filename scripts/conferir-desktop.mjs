// Roteiros de interface em perfil descartável. Com --medir, executa somente a série de desfazeres na GPU real.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { launch } from './browser.mjs';

const measure = process.argv.includes('--medir');
if (measure && process.env.DORF_GPU_REAL !== '1') throw new Error('Para medir, use DORF_GPU_REAL=1.');
const html = readFileSync('dist/index.html');
const server = createServer((req, res) => {
  if (req.url?.startsWith('/?')) res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  else res.writeHead(404).end();
});
const browser = await launch(['--ignore-gpu-blocklist']);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const errors = [];
const open = async (url) => {
  const page = await browser.newPage({ viewport: measure ? { width: 1920, height: 1080 } : { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(origin + '/?' + url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__stats?.tiles && !document.getElementById('boot'), null, { timeout: 90000 });
  return page;
};

async function play() {
  const p = await open('mode=zen&theme=holanda&seed=7&quality=medium&webgl');
  // Na interface costurada (o padrão) Nova partida, Acessibilidade e Como jogar moram no menu ⋯.
  const click = async (selector) => {
    const id = /^#btn-([a-z0-9]+)$/.exec(selector)?.[1];
    if (id && !(await p.locator(selector).isVisible())) {
      await p.locator('#btn-more').click();
      return p.locator(`.menu-opt[data-id="${id}"]`).click();
    }
    return p.locator(selector).first().click();
  };
  const place = async (n) => {
    for (let i = 0; i < n; i++) {
      assert.ok(await p.evaluate(() => window.__playMove(...window.__bestMove())));
      await p.evaluate(() => window.__land());
      await p.waitForFunction(() => !window.__pending().drops);
    }
  };
  const end = async (n) => {
    await click('#btn-new');
    await click('[data-act=end]');
    await p.waitForFunction((n) => JSON.parse(localStorage.getItem('retalhos.progress') || '{}').totals?.tiles === n, n);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage['retalhos.progress']).totals.games), 1);
    await click('[data-act=close]');
  };
  await place(3);
  assert.match(await p.locator('#guide').innerText(), /Encerrar e ver o resumo/);
  await end(3);
  await p.keyboard.press('u');
  await place(3);
  await end(5);
  await p.keyboard.press('u');
  await place(2);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__tiles?.().length === 7 && !document.getElementById('boot'));
  await end(6);
  console.log('Zen · 3, 5, 6 jogadas em uma sessão após a recarga');
  await click('#btn-new');
  await click('[data-mode=classico]');
  await click('#btn-a11y');
  await click('input[name=text][value=l]');
  assert.equal(await p.evaluate(() => localStorage.getItem('retalhos.viva')), null);
  await click('input[name=viva]');
  assert.equal(await p.evaluate(() => localStorage.getItem('retalhos.viva')), '1');
  await click('[data-viva-default]');
  assert.equal(await p.evaluate(() => localStorage.getItem('retalhos.viva')), null);
  await click('form button.secondary:not([data-viva-default])');
  await click('#btn-new');
  await click('[data-mode=zen]');
  assert.ok(await p.evaluate(() => window.__living().on));
  console.log('Preferências · texto, opção explícita e padrão do modo');
  await place(4);
  const snapshot = () => p.evaluate(() => [localStorage['retalhos.save'], localStorage['retalhos.progress']]);
  const before = await snapshot();
  await click('#btn-new');
  await click('[data-act=bloom]');
  await p.waitForFunction(() => window.__tiles?.().length === 3 && !document.getElementById('boot'));
  const cell = await p.evaluate(() => window.__cells().find((c) => c.q === 1 && c.r === 1));
  await p.mouse.move(cell.x, cell.y);
  await p.mouse.click(cell.x, cell.y);
  await p.waitForFunction(() => window.__tiles().length === 4);
  await place(7);
  assert.match(await p.locator('#guide').innerText(), /oito jogadas/);
  assert.deepEqual(await snapshot(), before);
  await click('#guide button');
  await p.waitForFunction(() => window.__tiles?.().length === 5 && !document.getElementById('boot'));
  assert.deepEqual(await snapshot(), before);
  console.log('Floração · oito jogadas e volta à partida guardada');
}

async function timings() {
  const results = [];
  for (const count of [300, 60]) {
    const page = await open('mode=zen&theme=holanda&seed=42&viva=1&quality=high&auto=' + count);
    const adapter = await page.evaluate(async () => {
      const a = await navigator.gpu.requestAdapter();
      return [window.__stats.backend, a?.info.vendor, a?.info.architecture, a?.info.isFallbackAdapter];
    });
    assert.equal(adapter[0], 'webgpu');
    assert.equal(adapter[3], false);
    await page.waitForTimeout(3100);
    const samples = [];
    for (let i = 0; i < 30; i++) {
      const sample = await page.evaluate(async () => {
        const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(performance.now())));
        for (let j = 0; j < 8; j++) await frame();
        const n = window.__tiles().length, start = performance.now();
        for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: 'u', code: 'KeyU', bubbles: true }));
        const sync = performance.now() - start, first = (await frame()) - start;
        const next = (await frame()) - start;
        return { n, after: window.__tiles().length, sync, first, next };
      });
      assert.equal(sample.after, sample.n - 1);
      samples.push(sample);
      await page.waitForTimeout(700);
    }
    results.push({ count, adapter, samples });
    const pct = (k, f) => samples.map((s) => s[k]).sort((a, b) => a - b)[Math.ceil(samples.length * f) - 1].toFixed(1);
    for (const k of ['sync', 'first', 'next']) console.log(count, k, 'p50', pct(k, 0.50), 'p95', pct(k, 0.95), 'máximo', pct(k, 1), 'ms');
    await page.close();
  }
  mkdirSync('.cache', { recursive: true });
  writeFileSync('.cache/desfazer.json', JSON.stringify({ browser: browser.version(), results }, null, 2));
}

try {
  await (measure ? timings() : play());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
