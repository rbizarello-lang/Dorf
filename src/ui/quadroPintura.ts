// Pintura do quadro de fim de partida (C5 da direção de arte): os filtros que transformam a foto final da ilha
// numa gravura ou num cartaz. Roda uma vez, no clique, sobre a imagem parada; nada daqui toca o jogo.
// Tudo é conta pura sobre números (sem DOM), para rodar no Node nos testes (tests/quadro-fim.ts).
// A base é o estudo de pintura da rodada 1 da direção de arte (paint-over em Python, `estilo-pictorico`):
// Kuwahara, paleta em OKLab, contorno XDoG, papel. Os tamanhos são dados para uma imagem de 1440 px de largura
// (a casa tem de 10 a 15 px na vista de jogo) e crescem com a largura da foto (`scaleFor`).

/** Imagem em três planos, sRGB de 0 a 1. */
export interface Img {
  w: number;
  h: number;
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
}

type Rgb = readonly [number, number, number];

/** A largura de referência das medidas dos filtros. */
const REF_W = 1440;

/** Fator de tamanho para uma imagem de `w` px de largura (1 em 1440 px). */
export const scaleFor = (w: number) => Math.max(0.5, w / REF_W);

export function newImg(w: number, h: number): Img {
  const n = w * h;
  return { w, h, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n) };
}

/** RGBA de 8 bits (o `data` de um ImageData) para os três planos. */
export function fromRgba(data: ArrayLike<number>, w: number, h: number): Img {
  const img = newImg(w, h);
  for (let i = 0, n = w * h; i < n; i++) {
    img.r[i] = data[i * 4]! / 255;
    img.g[i] = data[i * 4 + 1]! / 255;
    img.b[i] = data[i * 4 + 2]! / 255;
  }
  return img;
}

/** Os três planos de volta para RGBA de 8 bits, opaco. */
export function toRgba(img: Img, out: Uint8ClampedArray = new Uint8ClampedArray(img.w * img.h * 4)) {
  for (let i = 0, n = img.w * img.h; i < n; i++) {
    out[i * 4] = img.r[i]! * 255 + 0.5;
    out[i * 4 + 1] = img.g[i]! * 255 + 0.5;
    out[i * 4 + 2] = img.b[i]! * 255 + 0.5;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Cor "#rrggbb" para [r, g, b] de 0 a 1. */
export function hex(c: string): Rgb {
  const v = parseInt(c.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ------------------------------------------------------------------ OKLab (Björn Ottosson)

const toLinExato = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** A curva do sRGB em tabela (4097 pontos, erro abaixo de 1/10000): a conversão de cada pixel fica barata. */
const LIN = Float32Array.from({ length: 4097 }, (_, i) => toLinExato(i / 4096));
const toLin = (c: number) => {
  const x = (c < 0 ? 0 : c > 1 ? 1 : c) * 4096, i = x | 0;
  return i >= 4096 ? LIN[4096]! : LIN[i]! + (LIN[i + 1]! - LIN[i]!) * (x - i);
};
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055);

export function oklab(r: number, g: number, b: number): Rgb {
  const R = toLin(r), G = toLin(g), B = toLin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export function fromOklab(L: number, a: number, bb: number): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * bb) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * bb) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * bb) ** 3;
  return [
    clamp01(toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    clamp01(toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    clamp01(toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
  ];
}

// ------------------------------------------------------------------ filtros

/** Saturação: afasta (s > 1) ou aproxima (s < 1) cada pixel do seu cinza. */
export function saturate(img: Img, s: number) {
  for (let i = 0, n = img.w * img.h; i < n; i++) {
    const l = luma(img.r[i]!, img.g[i]!, img.b[i]!);
    img.r[i] = clamp01(l + (img.r[i]! - l) * s);
    img.g[i] = clamp01(l + (img.g[i]! - l) * s);
    img.b[i] = clamp01(l + (img.b[i]! - l) * s);
  }
}

/**
 * Média de cada janela de n × n px cujo canto de cima à esquerda é o pixel (a borda se repete). Somas corridas
 * na horizontal e depois na vertical: custo fixo por pixel, qualquer que seja n.
 */
function windowMean(src: Float32Array, w: number, h: number, n: number): Float32Array {
  const hor = new Float32Array(w * h), out = new Float32Array(w * h), col = new Float64Array(w), inv = 1 / (n * n);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let acc = 0;
    for (let i = 0; i < n; i++) acc += src[o + Math.min(w - 1, i)]!;
    for (let x = 0; x < w; x++) {
      hor[o + x] = acc;
      acc += src[o + Math.min(w - 1, x + n)]! - src[o + x]!;
    }
  }
  for (let i = 0; i < n; i++) {
    const o = Math.min(h - 1, i) * w;
    for (let x = 0; x < w; x++) col[x]! += hor[o + x]!;
  }
  for (let y = 0; y < h; y++) {
    const o = y * w, add = Math.min(h - 1, y + n) * w;
    for (let x = 0; x < w; x++) {
      out[o + x] = col[x]! * inv;
      col[x]! += hor[add + x]! - hor[o + x]!;
    }
  }
  return out;
}

/**
 * Kuwahara generalizado em quatro quadrantes: cada pixel vira a média dos quadrantes vizinhos, pesada pelo
 * inverso da variação de cada um (os que cruzam uma borda pesam quase nada). Alisa o miolo das superfícies em
 * manchas de tinta e guarda as bordas. Raio acima de 4 px (em 1440) funde casas vizinhas.
 */
export function kuwahara(img: Img, radius: number): Img {
  const { w, h } = img, R = Math.max(1, Math.round(radius)), n = R + 1;
  const lum = luminance(img), lum2 = lum.map((v) => v * v);
  // Os quatro quadrantes que contêm o pixel são a mesma janela de (R+1)² px com o canto em quatro lugares.
  const mr = windowMean(img.r, w, h, n), mg = windowMean(img.g, w, h, n), mb = windowMean(img.b, w, h, n);
  const ml = windowMean(lum, w, h, n), ml2 = windowMean(lum2, w, h, n);
  const out = newImg(w, h);
  for (let y = 0; y < h; y++) {
    const yc = Math.max(0, y - R) * w, yb = y * w;
    for (let x = 0; x < w; x++) {
      const xe = Math.max(0, x - R);
      let wr = 0, wg = 0, wb = 0, wsum = 0;
      for (let k = 0; k < 4; k++) {
        const j = (k & 2 ? yb : yc) + (k & 1 ? x : xe);
        const m = ml[j]!, v = Math.max(0, ml2[j]! - m * m);
        // Peso (1 + variação em 8 bits)^-4: a média dos quadrantes lisos manda.
        const a = 1 + v * 65025, a2 = a * a, p = 1 / (a2 * a2);
        wr += mr[j]! * p;
        wg += mg[j]! * p;
        wb += mb[j]! * p;
        wsum += p;
      }
      const i = yb + x;
      out.r[i] = wr / wsum;
      out.g[i] = wg / wsum;
      out.b[i] = wb / wsum;
    }
  }
  return out;
}

/** Três passadas de média corrida de raio `r` (horizontal e vertical), repetindo a borda. Grava em `a`. */
function boxPasses(a: Float32Array, w: number, h: number, r: number) {
  const inv = 1 / (2 * r + 1), row = new Float32Array(w + 2 * r + 1), col = new Float32Array(w);
  const b = new Float32Array(w * h);
  for (let pass = 0; pass < 3; pass++) {
    // Horizontal: a linha com a borda repetida, e a soma corrida sobre ela.
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let i = 0; i < row.length; i++) row[i] = a[o + Math.min(w - 1, Math.max(0, i - r))]!;
      let acc = 0;
      for (let i = 0; i < 2 * r + 1; i++) acc += row[i]!;
      for (let x = 0; x < w; x++) {
        b[o + x] = acc * inv;
        acc += row[x + 2 * r + 1]! - row[x]!;
      }
    }
    // Vertical: uma soma por coluna, andando linha a linha (lê a memória em ordem).
    col.fill(0);
    for (let i = -r; i <= r; i++) {
      const o = Math.min(h - 1, Math.max(0, i)) * w;
      for (let x = 0; x < w; x++) col[x]! += b[o + x]!;
    }
    for (let y = 0; y < h; y++) {
      const o = y * w, add = Math.min(h - 1, y + r + 1) * w, sub = Math.max(0, y - r) * w;
      for (let x = 0; x < w; x++) {
        a[o + x] = col[x]! * inv;
        col[x]! += b[add + x]! - b[sub + x]!;
      }
    }
  }
}

/**
 * Desfoque gaussiano de um plano. Até sigma 2 o núcleo é a gaussiana de verdade; acima, três passadas de
 * média corrida (o mesmo desfoque com custo fixo por pixel, pelo teorema central do limite).
 */
export function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma <= 0.01) return src.slice();
  const out = new Float32Array(w * h);
  if (sigma > 2) {
    // Raio da caixa que dá a mesma variância em três passadas: sigma² = 3·((2r+1)² − 1)/12.
    const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
    const a = src.slice();
    boxPasses(a, w, h, r);
    return a;
  }
  const R = Math.ceil(sigma * 3), k = new Float32Array(2 * R + 1);
  let sum = 0;
  for (let i = -R; i <= R; i++) sum += k[i + R] = Math.exp((-i * i) / (2 * sigma * sigma));
  for (let i = 0; i < k.length; i++) k[i]! /= sum;
  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let i = -R; i <= R; i++) a += src[row + Math.min(w - 1, Math.max(0, x + i))]! * k[i + R]!;
      tmp[row + x] = a;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let i = -R; i <= R; i++) a += tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x]! * k[i + R]!;
      out[y * w + x] = a;
    }
  }
  return out;
}

/** Luminância de cada pixel. */
export function luminance(img: Img) {
  const out = new Float32Array(img.w * img.h);
  for (let i = 0; i < out.length; i++) out[i] = luma(img.r[i]!, img.g[i]!, img.b[i]!);
  return out;
}

/**
 * Contorno a tinta por diferença de gaussianas estendida (XDoG, Winnemöller 2012): 1 onde não há traço, perto
 * de 0 no traço. `sigma` em px da imagem; `p` afia a diferença, `phi` endurece a transição.
 */
export function xdog(lum: Float32Array, w: number, h: number, sigma: number, k = 1.6, p = 24, phi = 10, eps = 0): Float32Array {
  const g1 = blur(lum, w, h, sigma), g2 = blur(lum, w, h, sigma * k);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) {
    // Diferença normalizada pela luz local, para o traço ter o mesmo peso no claro e no escuro.
    const d = ((1 + p) * g1[i]! - p * g2[i]!) / Math.max(0.05, g1[i]!);
    out[i] = d >= 1 - eps ? 1 : clamp01(1 + Math.tanh(phi * (d - 1 + eps)));
  }
  return out;
}

/** Tira do traço os pedaços com menos de `min` px ligados (o pontilhado que a textura do chão deixa). */
export function cleanInk(ink: Float32Array, w: number, h: number, min: number): Float32Array {
  const lab = new Int32Array(w * h).fill(-1), out = ink.slice(), stack: number[] = [], comp: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (ink[s]! > 0.5 || lab[s] !== -1) continue;
    comp.length = 0;
    stack.push(s);
    lab[s] = s;
    while (stack.length) {
      const i = stack.pop()!;
      comp.push(i);
      const x = i % w, y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (ink[j]! <= 0.5 && lab[j] === -1) {
            lab[j] = s;
            stack.push(j);
          }
        }
      }
    }
    if (comp.length < min) for (const i of comp) out[i] = 1;
  }
  return out;
}

/** Uma paleta pronta para a busca: as cores em sRGB e em OKLab. */
export interface Palette {
  rgb: readonly Rgb[];
  lab: readonly Rgb[];
}

export const palette = (colors: readonly string[]): Palette => {
  const rgb = colors.map(hex);
  return { rgb, lab: rgb.map((c) => oklab(...c)) };
};

/**
 * Leva cada pixel à cor mais perto da paleta, em OKLab, com a claridade pesando `weightL` vezes mais que a cor
 * (a leitura do mapa é de valor). Devolve a imagem chapada e o índice da cor de cada pixel.
 */
export function flatten(img: Img, pal: Palette, weightL = 1.4): { img: Img; idx: Uint8Array } {
  const out = newImg(img.w, img.h), idx = new Uint8Array(img.w * img.h);
  // A resposta guardada por cor em 6 bits por canal: a foto tem muito menos cores distintas que pixels.
  const memo = new Int16Array(1 << 18).fill(-1);
  for (let i = 0; i < idx.length; i++) {
    const key = ((img.r[i]! * 63 + 0.5) << 12) | ((img.g[i]! * 63 + 0.5) << 6) | (img.b[i]! * 63 + 0.5);
    let best = memo[key]!;
    if (best < 0) {
      best = nearest(pal, weightL, (key >> 12) / 63, ((key >> 6) & 63) / 63, (key & 63) / 63);
      memo[key] = best;
    }
    idx[i] = best;
    const rgb = pal.rgb[best]!;
    out.r[i] = rgb[0];
    out.g[i] = rgb[1];
    out.b[i] = rgb[2];
  }
  return { img: out, idx };
}

/** O índice da cor da paleta mais perto de (r, g, b), em OKLab com a claridade pesando `weightL`. */
function nearest(pal: Palette, weightL: number, r: number, g: number, bl: number) {
  const [L, a, b] = oklab(r, g, bl);
  let best = 0, bd = Infinity;
  for (let c = 0; c < pal.lab.length; c++) {
    const p = pal.lab[c]!, dL = (L - p[0]) * weightL, da = a - p[1], db = b - p[2];
    const d = dL * dL + da * da + db * db;
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/**
 * Filtro de maioria no índice da paleta (janela de 2·raio+1): cada pixel fica com a cor que mais aparece em
 * volta. Tira o salpicado de cores soltas sem borrar as bordas, como a mediana do estudo em Python.
 */
export function majority(idx: Uint8Array, w: number, h: number, nColors: number, radius = 1): Uint8Array {
  const out = new Uint8Array(idx.length), count = new Int32Array(nColors);
  const cx = (x: number) => (x < 0 ? 0 : x >= w ? w - 1 : x);
  for (let y = 0; y < h; y++) {
    // A contagem da janela anda com o x: sai a coluna da esquerda, entra a da direita.
    const rows: number[] = [];
    for (let dy = -radius; dy <= radius; dy++) rows.push(Math.min(h - 1, Math.max(0, y + dy)) * w);
    count.fill(0);
    for (const o of rows) for (let dx = -radius; dx <= radius; dx++) count[idx[o + cx(dx)]!]!++;
    for (let x = 0; x < w; x++) {
      if (x > 0) {
        const leave = cx(x - radius - 1), enter = cx(x + radius);
        for (const o of rows) {
          count[idx[o + leave]!]!--;
          count[idx[o + enter]!]!++;
        }
      }
      // Empate fica com a cor do próprio pixel.
      let best = idx[y * w + x]!;
      for (let c = 0; c < nColors; c++) if (count[c]! > count[best]!) best = c;
      out[y * w + x] = best;
    }
  }
  return out;
}

/** Pinta `img` com as cores da paleta pelo índice. */
export function paintIndex(img: Img, idx: Uint8Array, pal: Palette) {
  for (let i = 0; i < idx.length; i++) {
    const c = pal.rgb[idx[i]!]!;
    img.r[i] = c[0];
    img.g[i] = c[1];
    img.b[i] = c[2];
  }
}

/** Mistura `b` sobre `a` com o peso `t` (0 a 1) por pixel, ou um peso só. Grava em `a`. */
export function mix(a: Img, b: Img | Rgb, t: number | Float32Array) {
  const color = !('w' in b);
  for (let i = 0, n = a.w * a.h; i < n; i++) {
    const k = typeof t === 'number' ? t : t[i]!;
    if (k === 0) continue;
    const br = color ? (b as Rgb)[0] : (b as Img).r[i]!, bg = color ? (b as Rgb)[1] : (b as Img).g[i]!, bb = color ? (b as Rgb)[2] : (b as Img).b[i]!;
    a.r[i] = a.r[i]! + (br - a.r[i]!) * k;
    a.g[i] = a.g[i]! + (bg - a.g[i]!) * k;
    a.b[i] = a.b[i]! + (bb - a.b[i]!) * k;
  }
}

/** Multiplica cada pixel por `f` (um plano, ou um número). */
export function multiply(img: Img, f: Float32Array | number) {
  for (let i = 0, n = img.w * img.h; i < n; i++) {
    const k = typeof f === 'number' ? f : f[i]!;
    img.r[i] = clamp01(img.r[i]! * k);
    img.g[i] = clamp01(img.g[i]! * k);
    img.b[i] = clamp01(img.b[i]! * k);
  }
}

// ------------------------------------------------------------------ papel e ruído (sem textura, sem rede)

/** Ruído de valor em [-1, 1], com hash inteiro: o mesmo resultado em qualquer máquina para a mesma semente. */
function hash(x: number, y: number, s: number) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

/**
 * Papel: grão fino, manchas largas e, com `fibers` > 0, fibras longas na horizontal (o washi). Devolve um
 * fator de multiplicação perto de 1. `u` é o tamanho de 1 px da imagem de referência.
 */
export function paper(w: number, h: number, seed: number, roughness: number, fibers = 0, u = 1): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x / u, Y = y / u;
      const grain = hash(Math.floor(X), Math.floor(Y), seed) * 2 - 1;
      const blot = valueNoise(X / 90, Y / 90, seed + 1) * 0.6 + valueNoise(X / 23, Y / 23, seed + 2) * 0.4;
      let f = 1 + roughness * (0.5 * grain + 0.8 * blot);
      if (fibers > 0) {
        const fib = valueNoise(X / 40, Y / 1.6, seed + 3);
        f -= fibers * 0.08 * Math.max(0, fib - 0.55) * 2.2;
      }
      out[y * w + x] = f;
    }
  }
  return out;
}

/**
 * Retícula de litografia: pontos numa grade a 45°, que escurecem `strength` onde a imagem está mais escura que o
 * ponto. `step` é o período da grade em px.
 */
export function halftone(img: Img, step: number, strength: number) {
  const k = Math.PI / step;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      const i = y * img.w + x;
      const dot = (Math.sin((x + y) * k) * Math.sin((x - y) * k) + 1) / 2;
      if (dot * 0.5 > luma(img.r[i]!, img.g[i]!, img.b[i]!)) {
        img.r[i]! *= 1 - strength;
        img.g[i]! *= 1 - strength;
        img.b[i]! *= 1 - strength;
      }
    }
  }
}

/** Desloca um plano (dx, dy) px, repetindo a borda: o registro de prancha um pouco fora. */
export function shift(src: Float32Array, w: number, h: number, dx: number, dy: number) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(h - 1, Math.max(0, y - dy));
    for (let x = 0; x < w; x++) out[y * w + x] = src[sy * w + Math.min(w - 1, Math.max(0, x - dx))]!;
  }
  return out;
}
