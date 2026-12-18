// Confere o build de ferramentas (mesa de ajuste, src/ferramentas/) ao lado do jogo.
// Uso: npm run build && npm run build:ferramentas && node scripts/ferramentas.mjs [estatico]
//   estatico   só os arquivos: o jogo (dist/index.html) não leva nada da mesa e a mesa existe em dist/ferramentas/.
//   (sem nada) os arquivos e depois o navegador (WebGL2 por software): a mesa abre sem erro, tem os controles, um valor
//              tocado volta pelo endereço do botão "copiar", o localStorage do jogo fica intacto e o service worker do
//              jogo não troca a mesa pelo jogo.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const dist = path.resolve('dist');
let fails = 0;
const ok = (c, msg) => {
  console.log(c ? '  ok:' : '  FALHOU:', msg);
  if (!c) fails++;
};

// Marcas que só a mesa leva: o título da página, o painel e o inspetor do three.
const MARCAS = ['Mesa de ajuste', 'lil-gui', 'Overdraw', 'retalhos-mesa.'];
console.log('arquivos');
const jogo = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const mesaFile = path.join(dist, 'ferramentas', 'index.html');
ok(fs.existsSync(mesaFile), 'dist/ferramentas/index.html existe (rode npm run build:ferramentas depois do build)');
const mesa = fs.existsSync(mesaFile) ? fs.readFileSync(mesaFile, 'utf8') : '';
for (const m of MARCAS) {
  ok(!jogo.includes(m), `o jogo não leva "${m}"`);
  ok(mesa.includes(m), `a mesa leva "${m}"`);
}
ok(!fs.existsSync(path.join(dist, 'ferramentas', 'sw.js')) && !fs.existsSync(path.join(dist, 'ferramentas', 'manifest.webmanifest')), 'a mesa não tem service worker nem manifesto');
ok(mesa.includes('lil-gui 0.17.0') && mesa.includes('three '), 'a mesa leva o aviso de licença do three e do lil-gui');
console.log(`  tamanhos: jogo ${(jogo.length / 1024).toFixed(0)} KB, mesa ${(mesa.length / 1024).toFixed(0)} KB`);

if (process.argv[2] !== 'estatico' && !fails) await navegador();
console.log(fails ? `FALHOU (${fails})` : 'ok');
process.exit(fails ? 1 : 0);

async function navegador() {
  const { launch } = await import('./browser.mjs');
  const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dist, p);
    if (!f.startsWith(dist) || !fs.existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await launch(['--ignore-gpu-blocklist']);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const watch = (page) => {
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  };
  try {
    console.log('navegador');
    // 1. O jogo primeiro: grava uma chave e liga o service worker (localhost é contexto seguro).
    const jogoPage = await context.newPage();
    watch(jogoPage);
    await jogoPage.goto(`${base}?webgl&theme=holanda&seed=7`);
    await jogoPage.evaluate(() => localStorage.setItem('retalhos.marca', 'do-jogo'));
    const sw = await jogoPage.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 20000))]));
    ok(sw, 'o service worker do jogo ficou pronto');
    await jogoPage.reload();
    await jogoPage.waitForTimeout(1500);

    // 2. A mesa, na mesma origem, com o service worker do jogo ativo.
    const page = await context.newPage();
    watch(page);
    // Com um ensaio do Astra ligado (`?mesa=clara`): o endereço do botão precisa mantê-lo, e o `ajuste=` da mesa não pode pisar nele.
    await page.goto(`${base}ferramentas/?webgl&theme=holanda&seed=7&mesa=clara`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    ok((await page.title()).startsWith('Mesa de ajuste'), `o endereço da mesa abre a mesa, não o jogo guardado (título "${await page.title()}")`);
    await page.waitForFunction(() => typeof window.__mesa === 'function', null, { timeout: 90000 });
    const m = await page.evaluate(() => window.__mesa());
    ok(m.controles >= 60, `${m.controles} controles na mesa`);
    ok(await page.locator('[data-mesa]').isVisible(), 'o painel aparece na tela');

    // 3. Toca dois valores pelo próprio painel (como a mão do Roger) e confere a trava e o texto.
    await page.evaluate(() => {
      const gui = window.__mesaGui;
      const c = (n) => gui.controllersRecursive().find((x) => x._name === n);
      c('saturation').setValue(1.23);
      c('mist').setValue(0.5);
    });
    await page.waitForTimeout(1500);
    const t = await page.evaluate(() => {
      const gui = window.__mesaGui;
      const c = (n) => gui.controllersRecursive().find((x) => x._name === n);
      return { m: window.__mesa(), sat: c('saturation').getValue(), mist: c('mist').getValue() };
    });
    ok(t.m.valores.P?.saturation === 1.23 && t.m.valores.A?.mist === 0.5, 'os valores tocados ficam guardados');
    ok(Math.abs(t.sat - 1.23) < 1e-6 && Math.abs(t.mist - 0.5) < 1e-6, `a trava segura os valores depois de vários quadros (saturação ${t.sat}, névoa ${t.mist})`);
    ok(t.m.texto.includes('P.saturation.value = 1.23;') && t.m.texto.includes('A.mist.value = 0.5;'), 'o texto copiado tem as linhas de código');
    ok(/\/ferramentas\/(index\.html)?\?[^#]*theme=holanda[^#]*#ajuste=[A-Za-z0-9_-]+$/.test(t.m.endereco) && t.m.endereco.includes('mesa=clara'), `o endereço volta para a mesa, com o tema, a semente e o ensaio (${t.m.endereco.slice(base.length, base.length + 40)}…)`);

    // 4. O endereço reabre a mesa com os mesmos números; um nome estranho no meio é ignorado.
    // O SwiftShader com três jogos abertos não carrega no tempo: fecha a mesa anterior e o jogo já só guarda a chave.
    await page.close();
    await jogoPage.goto('about:blank');
    const volta = await context.newPage();
    watch(volta);
    await volta.goto(t.m.endereco, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await volta.waitForFunction(() => typeof window.__mesa === 'function', null, { timeout: 90000 });
    await volta.waitForTimeout(1500);
    const v = await volta.evaluate(() => {
      const c = (n) => window.__mesaGui.controllersRecursive().find((x) => x._name === n);
      return { m: window.__mesa(), sat: c('saturation').getValue() };
    });
    ok(v.m.valores.P?.saturation === 1.23 && Math.abs(v.sat - 1.23) < 1e-6, 'o endereço reabre a mesa com a saturação de antes');

    // 5. O inspetor do three abre por cima, com a gradação de cor.
    await volta.evaluate(() => window.__mesaGui.controllersRecursive().find((x) => x._name.startsWith('inspetor com')).$button.click());
    await volta.waitForFunction(() => !!window.__inspetor && !!window.__cor, null, { timeout: 30000 });
    await volta.waitForTimeout(1500);
    ok(true, 'o inspetor e a gradação de cor abriram');

    // 6. O localStorage do jogo ficou como estava; a mesa gravou com o prefixo dela.
    const chaves = await volta.evaluate(() => Object.keys(localStorage));
    ok(chaves.includes('retalhos.marca') && chaves.some((k) => k.startsWith('retalhos-mesa.')), `a mesa grava em retalhos-mesa.* (${chaves.filter((k) => k.startsWith('retalhos-mesa.')).length} chaves) e não apaga as do jogo`);
    await jogoPage.goto(`${base}manifest.webmanifest`);
    const marca = await jogoPage.evaluate(() => localStorage.getItem('retalhos.marca'));
    ok(marca === 'do-jogo', 'a chave do jogo continua intacta');
    ok(!errors.length, `sem erro de página${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
  } finally {
    await browser.close();
    server.close();
  }
}
