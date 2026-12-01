// Quantos programas de shader o jogo compila até poder jogar, e quanto tempo isso leva (caminho WebGL2).
// Cada programa é compilado na thread principal antes do primeiro quadro que o usa: são eles que seguram a tela
// em branco na abertura e dão o soluço na primeira vez que um kit aparece. Por software o tempo não vale como
// absoluto; compare antes e depois na mesma máquina. O número de programas e o tamanho do GLSL valem em qualquer uma.
// Uso: npm run build, sirva o dist e rode
//   node scripts/shaders.mjs                      (abertura na Baixa, Média e Alta, e 60 peças na Alta)
//   node scripts/shaders.mjs "seed=42&theme=egito&quality=high&auto=60"
import { launch } from './browser.mjs';

const base = process.env.BASE ?? 'http://127.0.0.1:4173/';
const given = process.argv.slice(2);
const runs = given.length ? given : ['seed=42&quality=low', 'seed=42&quality=medium', 'seed=42&quality=high', 'seed=42&quality=high&auto=60'];
const browser = await launch();
console.log('caso | até o 4º quadro (ms) | programas | shaders | GLSL (KB) | espera pela compilação (ms) | draw calls');
for (const q of runs) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype;
    const g = (window.__gl = { programs: 0, shaders: 0, src: 0, waitMs: 0 });
    const createProgram = P.createProgram, shaderSource = P.shaderSource, getProgramParameter = P.getProgramParameter;
    P.createProgram = function () {
      g.programs++;
      return createProgram.call(this);
    };
    P.shaderSource = function (shader, src) {
      g.shaders++;
      g.src += src.length;
      return shaderSource.call(this, shader, src);
    };
    // O estado do link é a primeira chamada que espera o driver terminar de compilar.
    P.getProgramParameter = function (program, name) {
      const t = performance.now();
      const r = getProgramParameter.call(this, program, name);
      g.waitMs += performance.now() - t;
      return r;
    };
  });
  const t0 = Date.now();
  await page.goto(`${base}?${q}&webgl`, { timeout: 120000 });
  await page.waitForFunction(() => window.__stats && window.__stats.steps > 3, null, { timeout: 180000 });
  const first = Date.now() - t0;
  await page.waitForTimeout(5000);
  const g = await page.evaluate(() => ({ ...window.__gl, calls: window.__stats.calls }));
  console.log([q, first, g.programs, g.shaders, Math.round(g.src / 1024), Math.round(g.waitMs), g.calls].join(' | '));
  await page.close();
}
await browser.close();
