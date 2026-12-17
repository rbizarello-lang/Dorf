// Captura telas e métricas do protótipo com o Chromium headless.
// Uso: npm run build && node scripts/screenshots.mjs [baseUrl]
import { launch } from './browser.mjs';
import { canCapture, waitForVisualReady, writeVisualMetadata } from './visual-ready.mjs';
import fs from 'node:fs';

const base = (process.argv[2] ?? process.env.BASE ?? 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const out = 'docs/screens';
fs.mkdirSync(out, { recursive: true });

const shots = (process.env.SHOTS ?? '').split(',').filter(Boolean);
const all = [
  { name: 'holanda', q: 'theme=holanda&seed=12&auto=32&quality=high', wait: 12000 },
  { name: 'egito', q: 'theme=egito&seed=4&auto=32&quality=high', wait: 12000 },
  { name: 'oriental', q: 'theme=oriental&seed=3&auto=32&quality=high', wait: 12000 },
  { name: 'brasil', q: 'theme=brasil&seed=11&auto=32&quality=high', wait: 12000 },
  { name: 'inverno', q: 'theme=inverno&seed=5&auto=32&quality=high', wait: 12000 },
  { name: 'chamonix', q: 'theme=chamonix&seed=7&auto=60&quality=high', wait: 12000 },
  { name: 'provenca', q: 'theme=provenca&seed=3&auto=40&quality=high', wait: 12000 },
  { name: 'novainglaterra', q: 'theme=novainglaterra&seed=7&auto=40&quality=high', wait: 12000 },
  { name: 'capadocia', q: 'theme=capadocia&seed=7&auto=40&quality=high', wait: 12000 },
  { name: 'noite', q: 'theme=holanda&seed=12&auto=32&quality=high&time=night', wait: 14000 },
  { name: 'tarde', q: 'theme=brasil&seed=10&auto=32&quality=high&time=dusk', wait: 14000 },
  { name: 'amanhecer', q: 'theme=oriental&seed=7&auto=32&quality=high&time=dawn', wait: 14000 },
  { name: 'dourada', q: 'theme=brasil&seed=10&auto=32&quality=high&time=golden', wait: 14000 },
  // Cada quadro do Cinema pode levar ~30 s no SwiftShader, e a captura também precisa de mais tempo.
  { name: 'cinema', q: 'theme=brasil&seed=10&auto=32&quality=cinema&time=golden', wait: 240000, timeout: 600000 },
  { name: 'nuvens', q: 'theme=holanda&seed=7&auto=60&quality=high&zoom=44', wait: 14000 },
  { name: 'close', q: 'theme=holanda&seed=7&auto=32&quality=high&zoom=4.5', wait: 12000 },
  { name: 'trigo', q: 'theme=holanda&seed=21&auto=40&quality=high&zoom=3.6', wait: 12000 },
  { name: 'ghost', q: 'theme=oriental&seed=21&auto=14&quality=high&zoom=7', wait: 9000, ghost: true },
  { name: 'interacoes', q: 'theme=holanda&seed=33&auto=18&quality=high&zoom=5', wait: 9000, synergy: true },
  { name: 'vida', q: 'theme=holanda&seed=5&auto=90&quality=high&zoom=9', wait: 14000 },
  { name: 'comercio', q: 'theme=holanda&seed=16&auto=8&quality=high', wait: 5000, trade: true },
  { name: 'mobile', q: 'theme=brasil&seed=11&auto=22&quality=medium', wait: 12000, mobile: true },
];
const list = shots.length ? all.filter((s) => shots.includes(s.name)) : all;

const browser = await launch(['--ignore-gpu-blocklist']);
try {
  for (const s of list) {
    const options = s.mobile
      ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 860 } };
    const ctx = await browser.newContext(options);
    try {
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(String(e)));
      const url = `${base}?${s.q}`;
      const path = `${out}/${s.name}.png`;
      const timeoutMs = s.timeout ?? 90_000;
      await page.goto(url);
      let ready = await waitForVisualReady(page, { timeoutMs, minWaitMs: s.wait });
      if (canCapture(ready) && (s.ghost || s.synergy)) {
        if (s.ghost) await page.evaluate(() => window.__ghostBest());
        else console.log('interações na prévia:', await page.evaluate(() => window.__ghostSynergy()));
        ready = await waitForVisualReady(page, { timeoutMs, minWaitMs: 8000 });
      }
      if (canCapture(ready) && s.trade) {
        const tradeActions = [
          ['linha', () => window.__spur(), 2500],
          ['parada', () => window.__holdTrade(3.2), 2000],
          ['moeda', () => window.__trade(true, 3.2), 2500],
        ];
        for (const [phase, action, minWaitMs] of tradeActions) {
          const ok = await page.evaluate(action);
          console.log(phase, ok);
          if (!ok) {
            ready = { ...ready, status: 'indisponivel', reasons: [`etapa do comércio indisponível (${phase})`] };
            break;
          }
          // A moeda passa em poucos segundos. Os intervalos marcam a fase da animação.
          ready = await waitForVisualReady(page, { timeoutMs, minWaitMs, mode: 'animada' });
          if (!canCapture(ready)) break;
        }
      }
      const captured = canCapture(ready);
      if (captured) await page.screenshot({ path, timeout: s.timeout ?? 120_000 });
      const stats = captured ? await page.evaluate(() => window.__stats) : null;
      const metadata = await writeVisualMetadata(path, { url, ...options, captured, ready, stats, errors });
      if (ready.status === 'limitado') console.warn(s.name, 'aviso:', ready.reasons.join(', '), metadata);
      if (!captured) {
        process.exitCode = 1;
        console.error(s.name, ready.status, ready.reasons.join(', '), metadata);
      } else console.log(s.name, ready.status, JSON.stringify(stats), errors.length ? `ERR ${errors.join(' | ')}` : '');
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
