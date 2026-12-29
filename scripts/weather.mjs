// Clima tocável nos temas: dispara os climas do botão de cada um por window.__weather e falha com erro no console.
// Uso: npm run build && (cd dist && python3 -m http.server 4173 &) && node scripts/weather.mjs [baseUrl]
// Variáveis: EXTRA='&webgl' acrescenta parâmetros à URL (no contêiner sem GPU, o WebGPU do SwiftShader cai); SHOTS=holanda:rain,inverno:blizzard,egito:sun grava capturas em SHOT_DIR (padrão ./weather-shots);
// WAIT (ms por clima, padrão 2500); THEMES=holanda,egito limita os temas.
import { mkdirSync } from 'node:fs';
import { launch } from './browser.mjs';

const extra = (process.env.EXTRA ?? '').replace(/^&?(?=.)/, '&');
const base = process.argv[2] ?? 'http://127.0.0.1:4173/';
const themes = ['holanda', 'egito', 'oriental', 'brasil', 'inverno', 'chamonix', 'provenca', 'novainglaterra', 'capadocia'];
const own = { egito: 'sand', capadocia: 'sand', inverno: 'blizzard', novainglaterra: 'fog' };
const kindsOf = (t) => [...(own[t] ? [own[t]] : []), 'rain', ...(own[t] === 'blizzard' ? [] : ['storm', 'snow']), 'sun'];
const wait = Number(process.env.WAIT ?? 2500);
const shots = Object.fromEntries((process.env.SHOTS ?? '').split(',').filter(Boolean).map((s) => s.split(':')));
const dir = process.env.SHOT_DIR ?? 'weather-shots';
if (Object.keys(shots).length) mkdirSync(dir, { recursive: true });
const bad = Object.entries(shots).filter(([t, k]) => !themes.includes(t) || !kindsOf(t).includes(k));
if (bad.length) {
  console.error(`SHOTS: ${bad.map((b) => b.join(':')).join(', ')} não está no botão de clima do tema`);
  process.exit(1);
}
const only = (process.env.THEMES ?? '').split(',').filter(Boolean);

const browser = await launch(['--ignore-gpu-blocklist']);
let failed = 0;
for (const theme of themes.filter((t) => !only.length || only.includes(t))) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${base}?theme=${theme}&seed=3&auto=8&quality=low&time=day&debug${extra}`);
  await page.waitForFunction(() => typeof window.__weather === 'function', null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  for (const k of kindsOf(theme)) {
    // Nas capturas o clima já entra com 32 s de idade, no meio da travessia (o sol, que dura 30 s, com 10 s) (o quadro por software é lento demais para esperar a entrada).
    await page.evaluate(([kind, age]) => window.__weather(kind, age), [k, shots[theme] !== k ? 0 : k === 'sun' ? 10 : 32]);
    // A captura espera a entrada suave terminar (2,5 s do mundo; no software o quadro é lento).
    await page.waitForTimeout(shots[theme] === k ? Number(process.env.SHOT_WAIT ?? 6000) : wait);
    if (shots[theme] === k) await page.screenshot({ path: `${dir}/${theme}-${k}.png` });
  }
  await page.evaluate(() => window.__weather(null));
  await page.waitForTimeout(wait);
  const errs = errors.filter((e) => !/fonts\.g|ERR_|net::|404|vertex count of 0|GL Driver/.test(e));
  if (errs.length) failed++;
  console.log(theme.padEnd(8), errs.length ? 'ERRO\n  ' + errs.slice(0, 5).map((e) => e.slice(0, 400)).join('\n  ') : 'ok');
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
