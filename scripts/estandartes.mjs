// O primeiro estandarte de missão não pode compilar nada: a sombra, o recorte e o desenho dele (CSS) usam programas do próprio navegador,
// que os monta no processo da placa quando a primeira bandeirinha aparece e segura a imagem do jogo enquanto isso. Os estandartes quase
// transparentes da tela de abertura (`.marker.warm`) pagam essa conta antes.
//   npm run build && node scripts/estandartes.mjs
// Abre o dist duas vezes, com o navegador compondo a página pela placa (o Vulkan do SwiftShader), e aproxima a câmera até os estandartes
// surgirem. Sem os da abertura tem de haver programas novos (é a prova de que a medida enxerga); com eles, nenhum.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const html = fs.readFileSync('dist/index.html', 'utf8');
const WARM = /<div class="marker (?:pic )?warm"[\s\S]*?<\/div>/g;
if (html.match(WARM)?.length !== 2) {
  console.log('FALHOU: a tela de abertura não tem os dois estandartes .marker.warm');
  process.exit(1);
}
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(req.url.includes('frio=1') ? html.replace(WARM, '') : html);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const CONTAINER = '/opt/pw-browsers/chromium';
const executablePath = process.env.CHROMIUM_PATH ?? (fs.existsSync(CONTAINER) ? CONTAINER : chromium.executablePath());
const icd = path.join(path.dirname(fs.realpathSync(executablePath)), 'vk_swiftshader_icd.json');
const found = fs.existsSync(icd) ? icd : process.env.VK_ICD_FILENAMES;

/** Programas que o Skia (o desenho da página, não o WebGL do jogo) monta desde que o estandarte aparece. */
async function programs(cold) {
  const browser = await chromium.launch({
    executablePath,
    args: ['--use-gl=angle', '--use-angle=vulkan', '--use-vulkan=native', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
    env: { ...process.env, ...(found ? { VK_ICD_FILENAMES: found, VK_DRIVER_FILES: found } : {}) },
  });
  const file = path.join(os.tmpdir(), `estandartes-${process.pid}-${cold ? 'frio' : 'pronto'}.json`);
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1.5 });
    await page.goto(`http://127.0.0.1:${server.address().port}/?theme=holanda&seed=42&auto=12&quality=low&webgl&zoom=22&segue=0&ciclo=0${cold ? '&frio=1' : ''}`);
    await page.waitForFunction(() => window.__stats?.calls > 0 && !document.getElementById('boot') && document.querySelector('.marker.far'), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await browser.startTracing(page, { path: file, categories: ['skia.shaders', 'disabled-by-default-skia.shaders', 'skia.gpu', 'blink.user_timing'] });
    // Pelo caminho do jogo: a câmera passa de `QUEST_FLAG_DIST` e o HUD mostra os estandartes. O mapa é WebGL e não usa o Skia.
    await page.evaluate(() => {
      performance.mark('estandarte');
      window.__goto(0, 0, 13);
    });
    await page.waitForFunction(() => [...document.querySelectorAll('.marker:not(.far, .site)')].some((el) => el.style.display !== 'none'), null, { timeout: 30000 });
    await page.waitForTimeout(3000);
    await browser.stopTracing();
    const events = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents;
    const mark = events.find((e) => e.name === 'estandarte');
    return events.filter((e) => e.ts >= mark.ts && /PipelineStateBuilder::finalize/.test(e.name)).length;
  } finally {
    await browser.close();
    fs.rmSync(file, { force: true });
  }
}

const [cold, warm] = await Promise.all([programs(true), programs(false)]);
server.close();
console.log(`primeiro estandarte: ${cold} programas sem o preparo, ${warm} com ele`);
if (!cold) console.log('FALHOU: sem o preparo nenhum programa apareceu; o navegador não está compondo a página pela placa e a medida não vale');
if (warm) console.log('FALHOU: o estandarte da abertura não cobre o desenho do estandarte de missão (.marker em style.css)');
process.exit(cold && !warm ? 0 : 1);
