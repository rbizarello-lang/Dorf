// Capturas avulsas para conferência (não grava em docs/screens por padrão).
// Uso: node scripts/shot.mjs <pasta> "<nome>=<query>" ["<nome>=<query>" ...]
// BASE muda o servidor (padrão http://127.0.0.1:4173/). W, H e DSF mudam a janela (padrão 1440×860, densidade 1).
// WAIT é a espera mínima (ms, padrão 9000). VISUAL_TIMEOUT é o prazo da checagem (ms, padrão 90000).
// VISUAL_MODE=animada permite quedas e fantasma em movimento. VISUAL_MODE=cronometrada usa só WAIT (padrão 9000).
import { launch } from './browser.mjs';
import { canCapture, waitForVisualReady, writeVisualMetadata } from './visual-ready.mjs';

const [dir, ...specs] = process.argv.slice(2);
const mode = process.env.VISUAL_MODE ?? 'estavel';
const minWaitMs = Number(process.env.WAIT ?? 9000);
const viewport = { width: Number(process.env.W ?? 1440), height: Number(process.env.H ?? 860) };
const deviceScaleFactor = Number(process.env.DSF ?? 1);
const base = (process.env.BASE ?? 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const browser = await launch(['--ignore-gpu-blocklist']);
try {
  for (const spec of specs) {
    const split = spec.indexOf('=');
    const [name, q] = [spec.slice(0, split), spec.slice(split + 1)];
    const page = await browser.newPage({ viewport, deviceScaleFactor });
    try {
      const errors = [];
      page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`));
      page.on('pageerror', (e) => errors.push(String(e)));
      const url = `${base}?${q}`;
      const path = `${dir}/${name}.png`;
      const cinema = new URLSearchParams(q).get('quality') === 'cinema';
      const timeoutMs = Number(process.env.VISUAL_TIMEOUT ?? Math.max(cinema ? 600_000 : 90_000, minWaitMs + 30_000));
      // Em 4K por software a página pode passar dos 30 s padrão antes do `load`: o prazo é o mesmo da checagem visual.
      await page.goto(url, { timeout: timeoutMs });
      const ready = await waitForVisualReady(page, { mode, minWaitMs, timeoutMs });
      const captured = canCapture(ready);
      if (captured) await page.screenshot({ path, timeout: cinema ? 600_000 : 120_000 });
      const stats = captured ? await page.evaluate(() => window.__stats) : null;
      const errs = errors.filter((e) => !/fonts\.g|ERR_|net::|404|vertex count of 0|GL Driver/.test(e));
      const metadata = await writeVisualMetadata(path, { url, viewport, deviceScaleFactor, captured, ready, stats, errors: errs });
      if (ready.status === 'limitado') console.warn(name, 'aviso:', ready.reasons.join(', '), metadata);
      if (!captured) {
        process.exitCode = 1;
        console.error(name, ready.status, ready.reasons.join(', '), metadata);
      } else console.log(name, ready.status, JSON.stringify(stats), errs.length ? '\n  ' + errs.slice(0, 5).map((e) => e.slice(0, 500)).join('\n  ') : '');
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
