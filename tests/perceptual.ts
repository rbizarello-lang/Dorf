// Comparação por percepção (scripts/perceptual.mjs): o tremor de 1 px passa, a mudança global de cor reprova,
// e o ΔE2000 bate com os pares publicados por Sharma, Wu e Dalal (2005).
import { CRITERIOS, aprova, deltaE2000, metricas, veredito, rgbParaLab, type Img } from '../scripts/perceptual.mjs';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// ΔE2000 contra os pares de referência (Sharma, Wu e Dalal, 2005, tabela 1), tolerância 1e-4.
const PARES: [number[], number[], number][] = [
  [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
  [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
  [[50, 2.8361, -74.02], [50, 0, -82.7485], 3.4412],
  [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
  [[50, 0, 0], [50, -1, 2], 2.3669],
  [[50, -1, 2], [50, 0, 0], 2.3669],
  [[50, 2.5, 0], [73, 25, -18], 27.1492],
  [[50, 2.5, 0], [61, -5, 29], 22.8977],
  [[50, 2.5, 0], [56, -27, -3], 31.903],
  [[50, 2.5, 0], [58, 24, 15], 19.4535],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[63.0109, -31.0961, -5.8663], [62.8187, -29.7946, -4.0864], 1.263],
  [[61.2901, 3.7196, -5.3901], [61.4292, 2.248, -4.962], 1.8731],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
];
for (const [a, b, esperado] of PARES) {
  const d = deltaE2000(a, b);
  ok(Math.abs(d - esperado) < 1e-4, `ΔE2000 de ${a} a ${b}: ${d.toFixed(5)}, esperado ${esperado}`);
}

// Imagem sintética com cara de cena: céu em degradê, manchas de cor, bordas nítidas e textura de ruído (gerador fixo).
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const W = 480, H = 288;
function cena(): Img {
  const rnd = mulberry32(12345), data = new Uint8ClampedArray(W * H * 4);
  // textura do chão: ruído de valor numa grade de 6 px (interpolada) mais um grão de ±2, como a relva de uma captura
  const G = 6, gw = Math.ceil(W / G) + 2, grade = Array.from({ length: gw * (Math.ceil(H / G) + 2) }, () => rnd());
  const tex = (x: number, y: number) => {
    const gx = Math.floor(x / G), gy = Math.floor(y / G), fx = (x % G) / G, fy = (y % G) / G;
    const v = (i: number, j: number) => grade[(gy + j) * gw + gx + i];
    return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
  };
  const manchas = Array.from({ length: 24 }, () => ({ x: rnd() * W, y: rnd() * H, r: 20 + rnd() * 50, c: [rnd() * 255, rnd() * 255, rnd() * 255] }));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, t = y / H;
      let c = y < H * 0.45 ? [90 + 80 * t, 150 + 70 * t, 230 - 30 * t] : [110 + 40 * tex(x, y) + 4 * rnd(), 150 + 30 * tex(x, y) + 4 * rnd(), 70 + 30 * tex(x, y) + 4 * rnd()];
      for (const m of manchas) if ((x - m.x) ** 2 + (y - m.y) ** 2 < m.r * m.r) c = m.c.map((v, k) => 0.6 * v + 0.4 * c[k]);
      if (x > 300 && x < 380 && y > 160 && y < 230) c = [200, 70, 50]; // construção de bordas nítidas
      if (x > 60 && x < 140 && y > 200 && y < 260 && (x + y) % 12 < 2) c = [240, 240, 235]; // linhas finas num canto (cerca)
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
    }
  }
  return { width: W, height: H, data };
}
function desloca(img: Img, dx: number): Img {
  const data = new Uint8ClampedArray(img.data.length);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const sx = Math.min(img.width - 1, Math.max(0, x - dx));
      for (let k = 0; k < 4; k++) data[(y * img.width + x) * 4 + k] = img.data[(y * img.width + sx) * 4 + k];
    }
  }
  return { width: img.width, height: img.height, data };
}
function satura(img: Img, s: number): Img {
  const data = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
    for (let k = 0; k < 3; k++) data[i + k] = y + (img.data[i + k] - y) * s;
    data[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data };
}
// Clareia somando dL ao L* de cada pixel (Lab → sRGB D65).
function clareia(img: Img, dL: number): Img {
  const data = new Uint8ClampedArray(img.data.length);
  const gam = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055);
  const finv = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : ((116 * t - 16) * 27) / 24389);
  for (let i = 0; i < data.length; i += 4) {
    const [L, a, b] = rgbParaLab(img.data[i], img.data[i + 1], img.data[i + 2]);
    const fy = (L + dL + 16) / 116, X = finv(fy + a / 500) * 0.95047, Y = finv(fy), Z = finv(fy - b / 200) * 1.08883;
    data[i] = gam(3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z);
    data[i + 1] = gam(-0.969266 * X + 1.8760108 * Y + 0.041556 * Z);
    data[i + 2] = gam(0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z);
    data[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data };
}
// Diferença por pixel antiga (limiar por canal 12): a métrica que reprova o tremor.
function pctPixel(a: Img, b: Img, ch = 12) {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > ch) n++;
  }
  return (n / (a.data.length / 4)) * 100;
}

const A = cena();

// (a) idêntica
{
  const m = metricas(A, A), v = veredito(m);
  ok(v.ok, `idêntica deve passar: ${v.motivos}`);
  ok(m.ssimReduzido > 0.9999 && m.deltaEMedio === 0 && m.variacaoCroma === 0, 'idêntica: SSIM 1 e ΔE 0');
}
// (b) deslocada 1 px: ruído, passa; a diferença por pixel antiga reprovaria
{
  const B = desloca(A, 1), m = metricas(A, B), v = veredito(m), p = pctPixel(A, B);
  ok(p > 0.5, `deslocar 1 px deve dar muitos pixels acima do limiar 12 (deu ${p.toFixed(2)}%, tolerância antiga 0,5%)`);
  ok(v.ok, `deslocar 1 px deve passar na percepção: ${v.motivos} (SSIM/4 ${m.ssimReduzido.toFixed(4)}, ΔE ${m.deltaEMedio.toFixed(2)}, p99 ${m.deltaEP99.toFixed(2)})`);
  ok(Math.abs(m.variacaoCroma) < 0.002, 'deslocar não muda a croma');
}
// (c) saturação +6%: cor global mudou, reprova pela croma; +3% também
for (const s of [1.06, 1.03, 0.94]) {
  const B = satura(A, s), m = metricas(A, B), v = veredito(m), p = pctPixel(A, B);
  ok(!v.ok && v.motivos.some((x) => x.includes('croma')), `saturação x${s} deve reprovar pela croma (variação ${(m.variacaoCroma * 100).toFixed(2)}%)`);
  if (s === 1.06) ok(p < 0.5, `saturação +6% passa na diferença por pixel antiga (${p.toFixed(3)}%): o defeito que a métrica nova resolve`);
}
// (d) os pares de referência estão acima. (e) mais claro em 2 L*: reprova pelo claro
{
  const B = clareia(A, 2), m = metricas(A, B), v = veredito(m);
  ok(Math.abs(m.variacaoClaro - 2) < 0.3, `claro deve subir ~2 L* (subiu ${m.variacaoClaro.toFixed(2)})`);
  ok(!v.ok && v.motivos.some((x) => x.includes('claro')), `+2 L* deve reprovar pelo claro: ${v.motivos}`);
}
// tamanhos diferentes não passam em silêncio
{
  let erro = false;
  try {
    metricas(A, { width: 100, height: 100, data: new Uint8ClampedArray(100 * 100 * 4) });
  } catch {
    erro = true;
  }
  ok(erro, 'tamanhos diferentes devem lançar erro');
}

// Quem reprova no `npm run compare`: o padrão é a percepção, e o tremor de 1 px (pixel reprova, percepção passa) passa.
ok(CRITERIOS[0] === 'percepcao', 'o critério padrão é a percepção');
ok(aprova('percepcao', false, true) && !aprova('percepcao', true, false), 'percepcao: só a percepção decide');
ok(aprova('pixel', true, false) && !aprova('pixel', false, true), 'pixel: só a conta de pixels decide');
ok(aprova('ambos', true, true) && !aprova('ambos', false, true) && !aprova('ambos', true, false), 'ambos: os dois precisam passar');

if (fails) {
  console.error(`perceptual: ${fails} falha(s)`);
  process.exit(1);
}
console.log(`perceptual: ok (${PARES.length} pares ΔE2000, idêntica, deslocamento 1 px, saturação, claro, critérios)`);
