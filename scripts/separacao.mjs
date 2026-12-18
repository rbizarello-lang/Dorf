// Separação ilha × entorno (direção de arte, tarefa A1): claridade média L* da ilha menos a do entorno, numa captura do jogo.
// Uso: node scripts/separacao.mjs <pasta> "<nome>=<query>" ["<nome>=<query>" ...]  (o servidor do build em BASE, como no shot.mjs).
// A máscara da ilha sai do gancho `__isle` (os seis cantos de cada peça projetados na tela); a interface é escondida antes da captura.
// O entorno é o resto da tela, menos uma faixa de `ANEL` px em volta da ilha (lateral das peças, sombra de contato, casas que passam da
// borda). Negativo = entorno mais claro que a ilha. Grava <nome>.png e <nome>.json e imprime uma linha por captura.
// W, H, DSF, WAIT e VISUAL_TIMEOUT como no shot.mjs. A conta de L* fica em scripts/separacao.py (Pillow e numpy).
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { canCapture, waitForVisualReady } from './visual-ready.mjs';

const [dir, ...specs] = process.argv.slice(2);
if (!dir || !specs.length) {
  console.error('uso: node scripts/separacao.mjs <pasta> "<nome>=<query>" ...');
  process.exit(2);
}
const minWaitMs = Number(process.env.WAIT ?? 9000);
const viewport = { width: Number(process.env.W ?? 1440), height: Number(process.env.H ?? 860) };
const deviceScaleFactor = Number(process.env.DSF ?? 1);
const base = (process.env.BASE ?? 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const py = fileURLToPath(new URL('./separacao.py', import.meta.url));
await mkdir(dir, { recursive: true });
const browser = await launch(['--ignore-gpu-blocklist']);
const rows = [];
try {
  for (const spec of specs) {
    const split = spec.indexOf('=');
    const [name, q] = [spec.slice(0, split), spec.slice(split + 1)];
    const page = await browser.newPage({ viewport, deviceScaleFactor });
    try {
      await page.goto(`${base}?${q}`);
      const ready = await waitForVisualReady(page, { mode: process.env.VISUAL_MODE ?? 'estavel', minWaitMs, timeoutMs: Number(process.env.VISUAL_TIMEOUT ?? minWaitMs + 90_000) });
      if (!canCapture(ready)) {
        console.error(name, ready.status, ready.reasons.join(', '));
        process.exitCode = 1;
        continue;
      }
      // Só o desenho do jogo: tudo o que não é o canvas some (placar, pilha, botões, cartões).
      await page.evaluate(() => {
        const main = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
        main?.classList.add('separacao-jogo');
        const css = document.createElement('style');
        css.textContent = '* { visibility: hidden !important; } canvas.separacao-jogo { visibility: visible !important; }';
        document.head.appendChild(css);
      });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const isle = await page.evaluate(() => window.__isle?.() ?? null);
      if (!isle) throw new Error('o build não tem o gancho __isle');
      const png = `${dir}/${name}.png`;
      await page.screenshot({ path: png, timeout: 120_000 });
      const json = `${dir}/${name}.json`;
      await writeFile(json, JSON.stringify({ query: q, viewport, deviceScaleFactor, isle }));
      const out = JSON.parse(execFileSync('python3', ['-I', py, png, json, String(deviceScaleFactor)], { encoding: 'utf8' }));
      rows.push({ name, ...out });
      console.log(`${name}\tilha ${out.isle.toFixed(1)}\tentorno ${out.around.toFixed(1)}\tseparação ${out.sep >= 0 ? '+' : ''}${out.sep.toFixed(1)}\t(ilha ${(out.isleShare * 100).toFixed(0)}% da tela)`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
await writeFile(`${dir}/separacao.json`, JSON.stringify(rows, null, 1));
