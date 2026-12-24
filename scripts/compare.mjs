// Comparação de capturas: 7 vistas fixas, diferença por pixel e por percepção (scripts/perceptual.mjs) entre duas pastas.
// Uso:
//   node scripts/compare.mjs grava <pasta>              grava as capturas de referência
//   node scripts/compare.mjs compara <pastaA> <pastaB>  compara duas pastas já gravadas
//   node scripts/compare.mjs confere <pastaRef>         grava em .cache/compare/agora e compara com a referência
// Variáveis: BASE (URL do servidor, padrão http://127.0.0.1:4173/), VISTAS (nomes separados por vírgula; sem ela, todas),
//   QUALITY (padrão high; medium, low, ultra), W e H (janela, padrão 960×600), SHOT_TIMEOUT (ms, padrão 300000: por software um
//   quadro da Alta leva de 1 a 5 s),
//   TOL_PCT (máx. % de pixels diferentes por captura, padrão 0.5), TOL_MEAN (máx. diferença média 0 a 255, padrão 0.5),
//   CH (limiar por canal, 0 a 255, padrão 12), RESUMO (arquivo que recebe a tabela em Markdown),
//   CRITERIO (quem reprova: percepcao, o padrão, só a percepção, e a diferença por pixel sai só como informação; pixel, só a
//   diferença por pixel; ambos, reprova se qualquer um reprovar, que é o que a CI usa).
// A percepção compara estrutura (SSIM em versão reduzida 4×), cor (ΔE2000 médio e p99) e a croma e o claro globais; o tremor de 1 px do TRAA
// passa e uma mudança global de saturação ou de claro reprova. Tolerâncias e calibração em scripts/perceptual.mjs.
// Sai com 3 quando a imagem mudou e com 1 ou 2 quando a comparação não pôde ser feita (captura que falta ou em branco, opção inválida).
// Grava na pasta B, por captura, a diferença ampliada (diff-<nome>.png, ×4) e a prancha (lado-<nome>.png: antes, depois, diferença).
// As capturas usam relógio e sorteio fixos (scripts/relogio-fixo.mjs) e sempre WebGL2: na mesma máquina o mesmo build dá a mesma
// imagem, pixel por pixel. Compare só pastas gravadas na mesma máquina, de builds sem minificar (`npx vite build --minify false`). A CI roda isto em todo PR que mexe na imagem
// (.github/workflows/imagem.yml), com o build da base e o do PR lado a lado.
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { assenta, instala } from './relogio-fixo.mjs';
import { CRITERIOS, aprova, metricas, veredito } from './perceptual.mjs';

// Vistas fixas. O mundo anda (fumaça, água, bichos), sempre igual: ver scripts/relogio-fixo.mjs.
const VISTAS = {
  holanda: 'theme=holanda&seed=7&auto=40&time=day',
  'egito-entardecer': 'theme=egito&seed=4&auto=40&time=dusk',
  noite: 'theme=holanda&seed=7&auto=40&time=night',
  'zoom-aberto': 'theme=holanda&seed=11&auto=60&time=day&zoom=18',
  'rio-perto': 'theme=egito&seed=4&auto=32&zoom=4&focus=4&time=day',
  'vila-perto': 'theme=oriental&seed=5&auto=40&zoom=4&time=day',
  // Fumaça de chaminé de perto: o PR 301 publicou um defeito nela que nenhum teste acusou.
  'fumaca-perto': 'theme=holanda&seed=7&auto=40&zoom=3.5&focus=3&time=day',
};
const pedidas = process.env.VISTAS?.split(',').map((v) => v.trim()).filter(Boolean) ?? Object.keys(VISTAS);
const estranha = pedidas.find((v) => !Object.hasOwn(VISTAS, v));
if (estranha || !pedidas.length) { console.error(`VISTAS inválida: ${estranha ?? 'vazia'} (use ${Object.keys(VISTAS).join(', ')})`); process.exit(2); }

const base = (process.env.BASE ?? 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const CH = Number(process.env.CH ?? 12);
const TOL_PCT = Number(process.env.TOL_PCT ?? 0.5);
const TOL_MEAN = Number(process.env.TOL_MEAN ?? 0.5);
// O padrão é a percepção: com `ambos` o tremor de 1 px do TRAA continuava reprovando pela conta de pixels, o defeito que ela veio tirar.
const CRITERIO = process.env.CRITERIO ?? CRITERIOS[0];
if (!CRITERIOS.includes(CRITERIO)) { console.error(`CRITERIO inválido: ${CRITERIO} (use ${CRITERIOS.join(', ')})`); process.exit(2); }

async function grava(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await launch(['--ignore-gpu-blocklist']);
  const prazo = Number(process.env.SHOT_TIMEOUT ?? 300_000);
  let falhou = false;
  for (const name of pedidas) {
    const page = await browser.newPage({ viewport: { width: Number(process.env.W ?? 960), height: Number(process.env.H ?? 600) } });
    const errors = [], t0 = Date.now();
    page.on('pageerror', (e) => errors.push(String(e)));
    await instala(page);
    await page.goto(`${base}?${VISTAS[name]}&webgl&quality=${process.env.QUALITY ?? 'high'}`, { timeout: prazo });
    // Só o desenho do jogo: cartões e avisos andam pelo relógio de verdade e não são assunto desta comparação.
    await page.addStyleTag({ content: 'body *{visibility:hidden!important} canvas{visibility:visible!important}' });
    let fim = '';
    try {
      fim = `quadro ${await assenta(page, { prazo })}`;
      await page.screenshot({ path: path.join(dir, `${name}.png`), timeout: prazo });
    } catch (e) { errors.push(String(e)); }
    if (errors.length) falhou = true;
    console.log(errors.length ? 'FALHOU' : 'gravou', name, fim, `${Math.round((Date.now() - t0) / 1000)} s`, errors.slice(0, 3).join(' | '));
    await page.close();
  }
  if (falhou) process.exitCode = 1;
  await browser.close();
}

// Decodifica e compara no próprio Chromium (canvas), sem biblioteca de PNG.
async function compara(a, b) {
  const browser = await launch(['--ignore-gpu-blocklist']);
  const page = await browser.newPage();
  await page.goto('about:blank');
  let falhou = false, quebrou = false;
  const linhas = [];
  console.log(`critério ${CRITERIO}; limiar por canal ${CH}; tolerância: ${TOL_PCT}% dos pixels e média ${TOL_MEAN}; percepção: scripts/perceptual.mjs`);
  for (const name of pedidas) {
    const fa = path.join(a, `${name}.png`), fb = path.join(b, `${name}.png`);
    if (!fs.existsSync(fa) || !fs.existsSync(fb)) { console.log(name.padEnd(18), 'FALTA captura'); linhas.push(`| ${name} | falta captura | | |`); quebrou = true; continue; }
    const r = await page.evaluate(async ({ da, db, ch }) => {
      const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/png;base64,' + s; });
      const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); };
      const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
      const A = px(await load(da)), B = px(await load(db));
      if (A.width !== B.width || A.height !== B.height) return { erro: 'tamanhos diferentes' };
      // Tela de uma cor só é captura que falhou: duas iguais dariam 0% de diferença.
      const lisa = ({ data }) => { for (let i = 4; i < data.length; i += 4) for (let k = 0; k < 3; k++) if (Math.abs(data[i + k] - data[k]) > ch) return false; return true; };
      if (lisa(A) || lisa(B)) return { erro: 'captura em branco' };
      const n = A.width * A.height, out = new ImageData(A.width, A.height);
      let diff = 0, soma = 0;
      for (let i = 0; i < n; i++) {
        let m = 0;
        for (let k = 0; k < 3; k++) { const d = Math.abs(A.data[i * 4 + k] - B.data[i * 4 + k]); soma += d; if (d > m) m = d; }
        if (m > ch) diff++;
        // diferença ampliada ×4 em vermelho, sobre a captura B esmaecida
        out.data[i * 4] = Math.min(255, B.data[i * 4] * 0.25 + m * 4);
        out.data[i * 4 + 1] = B.data[i * 4 + 1] * 0.25;
        out.data[i * 4 + 2] = B.data[i * 4 + 2] * 0.25;
        out.data[i * 4 + 3] = 255;
      }
      const c = document.createElement('canvas'); c.width = A.width; c.height = A.height; c.getContext('2d').putImageData(out, 0, 0);
      const l = document.createElement('canvas'); l.width = A.width * 3; l.height = A.height;
      const lx = l.getContext('2d'); lx.putImageData(A, 0, 0); lx.putImageData(B, A.width, 0); lx.drawImage(c, A.width * 2, 0);
      return { lado: l.toDataURL('image/png').split(',')[1], pct: (diff / n) * 100, mean: soma / (n * 3), w: A.width, h: A.height, rgbaA: b64(A.data), rgbaB: b64(B.data), png: c.toDataURL('image/png').split(',')[1] };
    }, { da: fs.readFileSync(fa).toString('base64'), db: fs.readFileSync(fb).toString('base64'), ch: CH });
    if (r.erro) { console.log(name.padEnd(18), r.erro); linhas.push(`| ${name} | ${r.erro} | | |`); quebrou = true; continue; }
    fs.writeFileSync(path.join(b, `diff-${name}.png`), Buffer.from(r.png, 'base64'));
    fs.writeFileSync(path.join(b, `lado-${name}.png`), Buffer.from(r.lado, 'base64'));
    const okPixel = r.pct <= TOL_PCT && r.mean <= TOL_MEAN;
    const dec = (s) => ({ width: r.w, height: r.h, data: new Uint8ClampedArray(Buffer.from(s, 'base64')) });
    const m = metricas(dec(r.rgbaA), dec(r.rgbaB)), v = veredito(m);
    const ok = aprova(CRITERIO, okPixel, v.ok);
    if (!ok) falhou = true;
    linhas.push(`| ${name} | ${r.pct.toFixed(3)}% | ${v.ok ? 'passa' : v.motivos.join('; ')} | ${ok ? 'igual' : '**mudou**'} |`);
    console.log(name.padEnd(18), `${r.pct.toFixed(3)}% diferentes`.padEnd(22), `média ${r.mean.toFixed(3)}`.padEnd(15), okPixel ? 'pixel ok' : 'pixel ACIMA', ok ? 'ok' : 'FALHA');
    console.log(' '.repeat(18), `SSIM/4 ${m.ssimReduzido.toFixed(4)}  ΔE médio ${m.deltaEMedio.toFixed(2)}  p99 ${m.deltaEP99.toFixed(2)}  croma ${m.cromaA.toFixed(2)}→${m.cromaB.toFixed(2)} (${(m.variacaoCroma * 100).toFixed(1)}%)  claro ${m.claroA.toFixed(2)}→${m.claroB.toFixed(2)}`, v.ok ? 'percepção ok' : `percepção REPROVA: ${v.motivos.join('; ')}`);
  }
  await browser.close();
  if (process.env.RESUMO) fs.appendFileSync(process.env.RESUMO, ['| Vista | Pixels diferentes | Percepção | |', '|---|---|---|---|', ...linhas, ''].join('\n') + '\n');
  console.log(quebrou ? 'FALHOU: comparação incompleta' : falhou ? 'FALHOU' : 'ok: tudo dentro da tolerância');
  process.exitCode = quebrou ? 1 : falhou ? 3 : 0;
}

const [cmd, p1, p2] = process.argv.slice(2);
if (cmd === 'grava' && p1) await grava(p1);
else if (cmd === 'compara' && p1 && p2) await compara(p1, p2);
else if (cmd === 'confere' && p1) { const agora = '.cache/compare/agora'; await grava(agora); if (!process.exitCode) await compara(p1, agora); }
else { console.error('Uso: compare.mjs grava <pasta> | compara <A> <B> | confere <pastaRef>'); process.exit(2); }
