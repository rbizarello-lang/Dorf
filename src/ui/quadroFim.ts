import {
  flatten,
  fromRgba,
  shift,
  blur,
  scaleFor,
  hex,
  kuwahara,
  cleanInk,
  luminance,
  majority,
  mix,
  multiply,
  newImg,
  oklab,
  fromOklab,
  palette,
  paper,
  toRgba,
  paintIndex,
  halftone,
  saturate,
  xdog,
  type Img,
  type Palette,
} from './quadroPintura';
import type { QuadroSpec, Theme } from '../themes/types';

// Quadro de fim de partida (C5 da direção de arte). No fim da partida, a foto da ilha inteira vira uma peça para
// guardar: com o tom do lugar e posta numa folha ou num cartaz do tema. O jogo em si não muda; a pintura
// forte só existe nesta imagem parada (na vista de jogo a casa tem de 10 a 15 px, e filtro forte apaga a vila).
// Fica atrás da chave `?quadro` enquanto o estilo de cada tema espera o aval do Roger. Desde 21/12 o padrão é o
// acabamento leve (a foto nítida; `?quadro=pintura` volta à pintura forte). Começa por dois temas:
// Oriente (xilogravura, folha de washi com a cartela do título e o selo) e Alpes (cartaz de turismo em litografia).
// O estilo de cada tema é dado do tema (`Theme.quadro`, invariante 8); a pintura é conta pura (src/ui/quadroPintura.ts);
// aqui ficam os dois estilos, as medidas da folha e o desenho.

/** A chave da URL que liga o botão do quadro no fim da partida. */
export const QUADRO_KEY = 'quadro';

/** O quadro só aparece com `?quadro` na URL. */
export const quadroOn = (params: URLSearchParams) => params.has(QUADRO_KEY);

/** O acabamento: 'leve' (a foto nítida; o padrão) ou 'pintura' (a pintura forte das duas primeiras rodadas). */
export type QuadroFinish = 'leve' | 'pintura';

/** `?quadro=pintura` volta à pintura forte, para comparar; qualquer outro valor dá o acabamento leve. */
export const quadroFinish = (params: URLSearchParams): QuadroFinish => (params.get(QUADRO_KEY) === 'pintura' ? 'pintura' : 'leve');

type Style = QuadroSpec['style'];

/** O estilo do tema pronto para pintar: os dados de `Theme.quadro` com a paleta já em conta. */
interface QuadroLook extends QuadroSpec {
  palette: Palette;
}

// A paleta sai uma vez por tema (o tema é um objeto fixo de THEMES).
const looks = new WeakMap<QuadroSpec, QuadroLook>();

/** O estilo do quadro do tema (`Theme.quadro`), ou null se o tema ainda não tem quadro (aí não há botão). */
export function quadroForTheme(theme: Pick<Theme, 'quadro'>): QuadroLook | null {
  const q = theme.quadro;
  if (!q) return null;
  let look = looks.get(q);
  if (!look) looks.set(q, (look = { ...q, palette: palette(q.colors) }));
  return look;
}

// ------------------------------------------------------------------ pintura

/**
 * Plano 0/1 da água na foto: azul ou turquesa com cor de verdade. A conta é na foto e não na paleta, porque os
 * telhados de ardósia do Oriente são azul-acinzentados e, pela cor mais perto, caíam na água: a vila virava mar.
 */
function waterOf(src: Img) {
  const m = new Float32Array(src.w * src.h);
  for (let i = 0; i < m.length; i++) {
    const r = src.r[i]!, g = src.g[i]!, b = src.b[i]!, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    // Água funda e turquesa (cor forte) ou rasa e clara (azulada e acima do valor dos telhados, que são escuros).
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    m[i] = b >= g - 0.06 && ((b > r + 0.12 && hi - lo > 0.2) || (l > 0.5 && b > r + 0.05 && g > r)) ? 1 : 0;
  }
  return m;
}

/**
 * A paleta por lugar: os pixels de água (`water` acima de 0,5) só podem cair nas `n` primeiras cores e os outros só
 * nas demais. Devolve o índice na paleta inteira.
 */
function flattenSplit(img: Img, pal: Palette, n: number, water: Float32Array, weightL: number) {
  if (n <= 0 || n >= pal.rgb.length) return flatten(img, pal, weightL).idx;
  const sub = (a: number, b: number): Palette => ({ rgb: pal.rgb.slice(a, b), lab: pal.lab.slice(a, b) });
  const wet = flatten(img, sub(0, n), weightL).idx, dry = flatten(img, sub(n, pal.rgb.length), weightL).idx;
  const idx = new Uint8Array(dry.length);
  for (let i = 0; i < idx.length; i++) idx[i] = water[i]! > 0.5 ? wet[i]! : dry[i]! + n;
  return idx;
}

/** Bokashi: a água (`wet`) escurece num degradê para o alto do quadro, como o mar das gravuras de paisagem. */
function bokashi(col: Img, wet: Float32Array, pal: Palette, s: number, k: number) {
  const { w, h } = col, water = blur(wet, w, h, 4 * s);
  for (let y = 0; y < h; y++) {
    const g = Math.max(0, 1 - y / (0.6 * h)) ** 1.4;
    for (let x = 0; x < w; x++) water[y * w + x]! *= g * k;
  }
  mix(col, pal.rgb[0]!, water);
}

/** Xilogravura: manchas de tinta, as cores da gravura, o mar que escurece para o alto, contorno de sumi e papel. */
function woodblock(src: Img, look: QuadroLook, grain: Float32Array): Img {
  const { w, h } = src, s = scaleFor(w), pal = look.palette, nWater = look.water ?? 0;
  // Raio pequeno: a casa tem de 10 a 15 px em 1440; com 3 px as casas vizinhas viravam uma mancha só.
  const flat = kuwahara(src, 1.5 * s);
  saturate(flat, 1.1);
  // Sem cores de água no tema (`water` ausente ou 0), não há água: nem paleta separada nem degradê do mar.
  const wet = nWater > 0 ? blur(waterOf(src), w, h, 1.5 * s) : new Float32Array(w * h);
  const idx = majority(flattenSplit(flat, pal, nWater, wet, 1.6), w, h, pal.rgb.length, Math.max(1, Math.round(0.8 * s)));
  const col = newImg(w, h);
  paintIndex(col, idx, pal);
  mix(col, flat, 0.2);
  bokashi(col, wet, pal, s, 0.8);
  // Contorno: XDoG sobre as manchas, sem os pontos soltos, com o registro da prancha 1 px fora. O traço sai das
  // manchas já chapadas, não da foto (a textura miúda do chão não vira linha), e é fino: o grosso fechava cada
  // telhado num anel preto e a vila virava borrão.
  const lum = blur(luminance(col), w, h, 0.8 * s);
  let ink = cleanInk(xdog(lum, w, h, 0.75 * s, 1.6, 20, 8), w, h, Math.round(40 * s * s));
  const off = Math.max(1, Math.round(s));
  ink = shift(blur(ink, w, h, 0.4 * s), w, h, off, off);
  const sumi = hex(look.ink);
  const wash = new Float32Array(w * h);
  for (let i = 0; i < wash.length; i++) wash[i] = (1 - ink[i]!) * 0.7;
  multiply(col, ink.map((v) => 0.3 + 0.7 * v));
  // A parte que o traço escureceu recebe o sumi (a conta do estudo: col·(0,3+0,7·wash) + sumi·0,7·(1−wash)).
  for (let i = 0; i < wash.length; i++) {
    col.r[i] = Math.min(1, col.r[i]! + sumi[0] * wash[i]!);
    col.g[i] = Math.min(1, col.g[i]! + sumi[1] * wash[i]!);
    col.b[i] = Math.min(1, col.b[i]! + sumi[2] * wash[i]!);
  }
  multiply(col, grain);
  return col;
}

/**
 * Céu de cartaz: o entorno claro e sem cor (neve, névoa, mar pálido) vira um degradê azul, mais forte no alto.
 * Devolve o plano da terra (1 = ilha), já suavizado. `k` é a força do céu (1 = a do cartaz pintado).
 */
function posterSky(col: Img, src: Img, pal: Palette, s: number, k: number) {
  const { w, h } = src;
  const land = new Float32Array(w * h);
  for (let i = 0; i < land.length; i++) {
    const r = src.r[i]!, g = src.g[i]!, b = src.b[i]!;
    // Entorno = claro e quase sem cor. A mata escura também tem pouca cor (verde-negro), mas é escura: fica terra.
    land[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 && Math.max(r, g, b) - Math.min(r, g, b) < 0.14 ? 0 : 1;
  }
  // Fecha os claros pequenos dentro da ilha (a praça calçada da vila também é clara e sem cor): o que tem terra
  // em volta, numa janela larga, fica terra. Só o entorno grande vira céu.
  const near = blur(land, w, h, 10 * s);
  for (let i = 0; i < land.length; i++) if (near[i]! > 0.55) land[i] = 1;
  const t = blur(land, w, h, 3 * s);
  const top = pal.rgb[1]!, bottom = pal.rgb[2]!;
  for (let y = 0; y < h; y++) {
    const fy = y / h, ky = Math.max(0, Math.min(1, 1.2 - fy));
    const sr = top[0] + (bottom[0] - top[0]) * fy, sg = top[1] + (bottom[1] - top[1]) * fy, sb = top[2] + (bottom[2] - top[2]) * fy;
    for (let x = 0; x < w; x++) {
      // O céu cobre quase todo o entorno, também no pé do quadro: o fio claro da grade de casas vazias some nele.
      const i = y * w + x, a = k * Math.max(0, Math.min(1, 1 - t[i]! * 1.5)) * (0.6 + 0.3 * ky);
      col.r[i] = col.r[i]! + (sr - col.r[i]!) * a;
      col.g[i] = col.g[i]! + (sg - col.g[i]!) * a;
      col.b[i] = col.b[i]! + (sb - col.b[i]!) * a;
    }
  }
  return t;
}

/** Cartaz: manchas chapadas na paleta da litografia, céu em degradê no entorno, traço marinho, retícula, papel. */
function poster(src: Img, look: QuadroLook, grain: Float32Array): Img {
  const { w, h } = src, s = scaleFor(w), pal = look.palette;
  const flat = kuwahara(src, 4 * s);
  saturate(flat, 1.35);
  const ch = flatten(flat, pal, 1.3);
  const idx = majority(ch.idx, w, h, pal.rgb.length, 2);
  const col = newImg(w, h);
  paintIndex(col, idx, pal);
  mix(col, flat, 0.2);
  const t = posterSky(col, src, pal, s, 1);
  // Traço de chave da litografia, grosso e azul-marinho.
  // Só na terra: no entorno claro o traço desenhava cada fio da grade de casas vazias, e a grade pesava mais que a ilha.
  const ink = xdog(blur(luminance(flat), w, h, 0.8 * s), w, h, 1.1 * s);
  const navy = pal.rgb[pal.rgb.length - 1]!;
  for (let i = 0; i < ink.length; i++) {
    const k = 1 - (1 - ink[i]!) * Math.min(1, t[i]! * 1.5), d = 0.85 * (1 - k);
    col.r[i] = col.r[i]! * (0.15 + 0.85 * k) + navy[0] * d;
    col.g[i] = col.g[i]! * (0.15 + 0.85 * k) + navy[1] * d;
    col.b[i] = col.b[i]! * (0.15 + 0.85 * k) + navy[2] * d;
  }
  halftone(col, 4.2 * s, 0.18);
  multiply(col, grain);
  return col;
}

/**
 * Acabamento leve (o padrão desde 21/12, pedido do Roger): a foto fica nítida, sem manchas nem traço, e o lugar
 * entra pela folha, pelo título e por um tom da paleta do tema. Na pintura forte a casa de 10 a 15 px virava
 * mancha e a vila não se lia. Aqui cada pixel só puxa a cor (não a claridade) para a cor mais perto da paleta,
 * sem filtro de vizinhança: nenhum contorno se perde. A xilogravura guarda o mar que escurece para o alto e o
 * cartaz guarda o céu no entorno (que também cobre a grade de casas vazias); o papel entra com metade do grão.
 */
function light(src: Img, look: QuadroLook, grain: Float32Array): Img {
  const { w, h } = src, s = scaleFor(w), pal = look.palette, n = w * h;
  const col = newImg(w, h);
  col.r.set(src.r);
  col.g.set(src.g);
  col.b.set(src.b);
  const tone = flatten(src, pal, 1.6).idx;
  for (let i = 0; i < n; i++) {
    const [L, a, b] = oklab(col.r[i]!, col.g[i]!, col.b[i]!), [, pa, pb] = pal.lab[tone[i]!]!;
    const [r, g, bl] = fromOklab(L, a + (pa - a) * LIGHT_TONE, b + (pb - b) * LIGHT_TONE);
    col.r[i] = r;
    col.g[i] = g;
    col.b[i] = bl;
  }
  if (look.style === 'woodblock') {
    if ((look.water ?? 0) > 0) bokashi(col, blur(waterOf(src), w, h, 1.5 * s), pal, s, 0.45);
  } else posterSky(col, src, pal, s, 0.85);
  multiply(col, grain.map((g) => 1 - (1 - g) * 0.5));
  return col;
}

/** Quanto o acabamento leve puxa a cor de cada pixel para a paleta (0 = a foto, 1 = a cor da paleta). */
const LIGHT_TONE = 0.35;

/** O papel do tema numa folha de `w` × `h` px (`s`: a escala da pintura). */
function themePaper(w: number, h: number, look: QuadroLook, s: number) {
  return look.style === 'woodblock' ? paper(w, h, 40, 0.035, 0.13, s) : paper(w, h, 8, 0.035, 0, s);
}

/**
 * Pinta a foto (RGBA de 8 bits) no estilo do tema e devolve RGBA do mesmo tamanho. `grain` é o papel sob a
 * pintura, um fator por pixel; sem ele, o papel do tema é feito aqui. `finish`: 'leve' (a foto nítida, o padrão)
 * ou 'pintura' (manchas, traço e retícula, a 1ª e a 2ª rodadas).
 */
export function paintQuadro(rgba: ArrayLike<number>, w: number, h: number, look: QuadroLook, grain = themePaper(w, h, look, scaleFor(w)), finish: QuadroFinish = 'leve'): Uint8ClampedArray {
  const src = fromRgba(rgba, w, h);
  if (finish === 'leve') return toRgba(light(src, look, grain));
  return toRgba(look.style === 'woodblock' ? woodblock(src, look, grain) : poster(src, look, grain));
}

// ------------------------------------------------------------------ a folha

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface QuadroLayout {
  /** Tamanho da folha inteira. */
  w: number;
  h: number;
  /** Onde a pintura entra. */
  art: Box;
  /** Espessura do fio em volta da janela. */
  rule: number;
  /** Xilogravura: a cartela vertical do título, a altura de cada letra, e o selo da pontuação. */
  cartouche?: Box & { step: number; letter: number };
  seal?: Box;
  /** Cartaz: as faixas de cima e de baixo e o tamanho das letras. */
  topBand?: Box & { letter: number };
  bottomBand?: Box & { letter: number; info: number };
}

/**
 * As medidas da folha para uma pintura de `w` × `h` px. Tudo proporcional à altura da pintura (em 860 px, o
 * tamanho do estudo), em pixels inteiros. A xilogravura põe a cartela no alto à direita, dentro da gravura,
 * como nas séries de paisagem; com título comprido, as letras encolhem para a cartela caber em 3/4 da altura.
 */
export function quadroLayout(w: number, h: number, style: Style, titleLetters: number): QuadroLayout {
  const u = h / 860, R = Math.round;
  if (style === 'woodblock') {
    const m = R(50 * u);
    const art = { x: m, y: m, w, h };
    const cw = R(66 * u), top = R(18 * u), pad = R(22 * u);
    const n = Math.max(1, titleLetters);
    const step = Math.min(33 * u, (0.75 * h - 2 * pad) / n);
    const chh = R(2 * pad + n * step);
    const cartouche = { x: m + w - R(92 * u), y: m + top, w: cw, h: chh, step, letter: R(step * 0.8) };
    const ss = R(56 * u);
    const seal = { x: cartouche.x + R((cw - ss) / 2), y: cartouche.y + chh + R(16 * u), w: ss, h: ss };
    return { w: w + 2 * m, h: h + 2 * m, art, rule: Math.max(1, R(2 * u)), cartouche, seal };
  }
  const side = R(22 * u), topH = R(120 * u), baseH = R(120 * u), gap = R(22 * u);
  const W = w + 2 * side, H = topH + gap + h + gap + baseH;
  return {
    w: W,
    h: H,
    art: { x: side, y: topH + gap, w, h },
    rule: Math.max(1, R(2 * u)),
    topBand: { x: 0, y: 0, w: W, h: topH, letter: R(topH * 0.62) },
    bottomBand: { x: 0, y: H - baseH, w: W, h: baseH, letter: R(baseH * 0.28), info: R(baseH * 0.19) },
  };
}

/** O que vai escrito no quadro. */
export interface QuadroInfo {
  /** A pontuação final. */
  score: number;
  /** Linha menor do cartaz ("Clássico · Era III · 46 peças"). */
  line: string;
}

const R255 = (c: number) => Math.round(c * 255);
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", "DejaVu Sans", sans-serif';

/** Ponto de milhar como no placar (1.886), sem depender da língua do navegador. */
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** O que o desenho precisa de um canvas: o contexto 2D e o próprio canvas como imagem (o navegador ou o Node). */
interface Surface {
  width: number;
  height: number;
  getContext(id: '2d'): CanvasRenderingContext2D | null;
}

/**
 * Monta o quadro: a pintura na janela, a folha em volta e a escrita. `create` dá um canvas novo (no jogo,
 * `document.createElement('canvas')`). `photo` é a imagem do fim da partida já desenhada, sem interface.
 */
export function composeQuadro<T extends Surface>(photo: CanvasImageSource & { width: number; height: number }, info: QuadroInfo, look: QuadroLook, create: (w: number, h: number) => T, finish: QuadroFinish = 'leve'): T {
  const w = Math.round(photo.width), h = Math.round(photo.height);
  const tmp = create(w, h), tctx = tmp.getContext('2d')!;
  tctx.drawImage(photo, 0, 0, w, h);
  const title = look.title.toLocaleUpperCase('pt-BR');
  const L = quadroLayout(w, h, look.style, [...title].length);
  // Um papel só para a folha inteira: a pintura leva o trecho dele que fica sob a janela, como se fosse
  // impressa na mesma folha (e o grão sai uma vez só).
  const grain = themePaper(L.w, L.h, look, scaleFor(w)), under = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = (L.art.y + y) * L.w + L.art.x;
    under.set(grain.subarray(o, o + w), y * w);
  }
  const data = tctx.getImageData(0, 0, w, h);
  data.data.set(paintQuadro(data.data, w, h, look, under, finish));
  tctx.putImageData(data, 0, 0);

  const out = create(L.w, L.h), ctx = out.getContext('2d')!;
  const u = h / 860;
  const sheet = hex(look.sheet);
  const fd = ctx.createImageData(L.w, L.h);
  for (let i = 0; i < grain.length; i++) {
    fd.data[i * 4] = sheet[0] * grain[i]! * 255;
    fd.data[i * 4 + 1] = sheet[1] * grain[i]! * 255;
    fd.data[i * 4 + 2] = sheet[2] * grain[i]! * 255;
    fd.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(fd, 0, 0);
  ctx.drawImage(tmp as unknown as CanvasImageSource, L.art.x, L.art.y);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (look.style === 'woodblock') {
    ctx.strokeStyle = look.ink;
    ctx.lineWidth = L.rule;
    ctx.strokeRect(L.art.x - L.rule / 2, L.art.y - L.rule / 2, L.art.w + L.rule, L.art.h + L.rule);
    const c = L.cartouche!, sl = L.seal!;
    ctx.fillStyle = look.second;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeRect(c.x, c.y, c.w, c.h);
    ctx.fillStyle = look.ink;
    ctx.font = `700 ${c.letter}px ${SERIF}`;
    [...title].forEach((ch, i) => ctx.fillText(ch, c.x + c.w / 2, c.y + (c.h - c.step * title.length) / 2 + (i + 0.5) * c.step));
    ctx.fillStyle = look.accent;
    ctx.fillRect(sl.x, sl.y, sl.w, sl.h);
    ctx.fillStyle = look.sheet;
    const pts = thousands(info.score);
    ctx.font = `700 ${Math.round(Math.min(15 * u, (sl.w * 0.86) / Math.max(4, pts.length) / 0.6))}px ${SERIF}`;
    ctx.fillText(pts, sl.x + sl.w / 2, sl.y + sl.h * 0.36, sl.w * 0.9);
    ctx.font = `400 ${Math.round(13 * u)}px ${SERIF}`;
    ctx.fillText('pts', sl.x + sl.w / 2, sl.y + sl.h * 0.7);
    return out;
  }

  const t = L.topBand!, b = L.bottomBand!;
  ctx.fillStyle = look.accent;
  ctx.fillRect(t.x, t.y, t.w, t.h);
  ctx.fillStyle = look.second;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  const [mr, mg, mb] = look.palette.rgb[look.palette.rgb.length - 1]!;
  ctx.strokeStyle = `rgb(${R255(mr)} ${R255(mg)} ${R255(mb)})`;
  ctx.lineWidth = L.rule;
  ctx.strokeRect(L.art.x - L.rule / 2, L.art.y - L.rule / 2, L.art.w + L.rule, L.art.h + L.rule);
  ctx.fillStyle = look.ink;
  ctx.font = `700 ${t.letter}px ${SERIF}`;
  ctx.fillText(title, t.w / 2, t.y + t.h * 0.54, t.w * 0.9);
  ctx.font = `700 ${b.letter}px ${SANS}`;
  const motto = look.motto ? `RETALHOS · ${look.motto.toLocaleUpperCase('pt-BR')}` : 'RETALHOS';
  ctx.fillText(motto, b.w / 2, b.y + b.h * 0.38, b.w * 0.92);
  ctx.font = `400 ${b.info}px ${SANS}`;
  ctx.fillText(`${thousands(info.score)} pontos · ${info.line}`, b.w / 2, b.y + b.h * 0.72, b.w * 0.92);
  return out;
}

/** No jogo: monta o quadro com canvas do documento e devolve o PNG. */
export async function quadroPng(photo: CanvasImageSource & { width: number; height: number }, info: QuadroInfo, look: QuadroLook, finish: QuadroFinish = 'leve'): Promise<Blob> {
  const out = composeQuadro(photo, info, look, (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), finish);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
  if (!blob) throw new Error('quadro vazio');
  return blob;
}
