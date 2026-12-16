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

// Quadro de fim de partida (C5 da direção de arte). No fim da partida, a foto da ilha inteira vira uma peça para
// guardar: pintada no jeito do lugar e posta numa folha ou num cartaz do tema. O jogo em si não muda; a pintura
// forte só existe nesta imagem parada (na vista de jogo a casa tem de 10 a 15 px, e filtro forte apaga a vila).
// Fica atrás da chave `?quadro` enquanto o estilo de cada tema espera o aval do Roger. Começa por dois temas:
// Oriente (xilogravura, folha de washi com a cartela do título e o selo) e Alpes (cartaz de turismo em litografia).
// A pintura é conta pura (src/ui/quadroPintura.ts); aqui ficam o estilo de cada tema, as medidas da folha e o desenho.

/** A chave da URL que liga o botão do quadro no fim da partida. */
export const QUADRO_KEY = 'quadro';

/** O quadro só aparece com `?quadro` na URL. */
export const quadroOn = (params: URLSearchParams) => params.has(QUADRO_KEY);

type Style = 'woodblock' | 'poster';

interface QuadroLook {
  style: Style;
  palette: Palette;
  /** Título curto da cartela ou da faixa de cima. */
  title: string;
  /** Linha da faixa de baixo do cartaz, depois de "RETALHOS · ". */
  motto?: string;
  /** Cores da folha. */
  sheet: string;
  ink: string;
  /** Selo (xilogravura) ou faixa de cima (cartaz). */
  accent: string;
  /** Faixa de baixo do cartaz e fundo da cartela da xilogravura. */
  second: string;
}

// Oriente: as 16 cores de gravura do estudo (o azul da Prússia do mar de Hiroshige, o sumi, o vermelho do selo).
const UKIYO = palette(['#1f3557', '#3d6488', '#86a7b5', '#d5dbd2', '#efe5cf', '#2a2522', '#b8432f', '#e2b39b', '#d8b46a', '#9aa25a', '#5d7a45', '#33492f', '#7a4a2e', '#b09878', '#6d747a', '#454c55']);
/** As três primeiras cores da gravura são a água: é nelas que entra o degradê (bokashi). */
const UKIYO_WATER = 3;
// Alpes: a paleta de cartaz de litografia (cobalto, verde-pinho, ocre, vermelho de telhado, marinho do traço).
const POSTER = palette(['#1d3f8f', '#4f86c6', '#a9cbe6', '#f4f1e6', '#23452f', '#3f7a3a', '#9cbf3b', '#e0c35a', '#b4472f', '#6e3b26', '#d9cfc0', '#8f8a86', '#1b2233']);

/** O estilo de cada tema que já tem quadro. Os outros temas não mostram o botão. */
const LOOKS: Readonly<Record<string, QuadroLook>> = {
  oriental: { style: 'woodblock', palette: UKIYO, title: 'Terraços', sheet: '#efe7d4', ink: '#2a2522', accent: '#b23a2e', second: '#e2c478' },
  chamonix: { style: 'poster', palette: POSTER, title: 'Alpes', motto: 'Vale, alpe e viaduto', sheet: '#f4f1e6', ink: '#f6f1e4', accent: '#1d3f8f', second: '#b4472f' },
};

/** O estilo do quadro do tema, ou null se o tema ainda não tem quadro. */
export const quadroForTheme = (themeId: string): QuadroLook | null => (Object.hasOwn(LOOKS, themeId) ? LOOKS[themeId]! : null);

// ------------------------------------------------------------------ pintura

/** Plano 0/1 dos pixels cujo índice de paleta está abaixo de `n`. */
function maskBelow(idx: Uint8Array, n: number) {
  const m = new Float32Array(idx.length);
  for (let i = 0; i < idx.length; i++) m[i] = idx[i]! < n ? 1 : 0;
  return m;
}

/** Xilogravura: manchas de tinta, as cores da gravura, o mar que escurece para o alto, contorno de sumi e papel. */
function woodblock(src: Img, look: QuadroLook, grain: Float32Array): Img {
  const { w, h } = src, s = scaleFor(w), pal = look.palette;
  const flat = kuwahara(src, 3 * s);
  saturate(flat, 1.1);
  const ch = flatten(flat, pal, 1.6);
  const idx = majority(ch.idx, w, h, pal.rgb.length, Math.min(3, Math.max(1, Math.round(1.2 * s))));
  const col = newImg(w, h);
  paintIndex(col, idx, pal);
  mix(col, flat, 0.15);
  // Bokashi: a água escurece num degradê para o alto do quadro, como o mar das gravuras de paisagem.
  const water = blur(maskBelow(idx, UKIYO_WATER), w, h, 4 * s);
  for (let y = 0; y < h; y++) {
    const g = Math.max(0, 1 - y / (0.6 * h)) ** 1.4;
    for (let x = 0; x < w; x++) water[y * w + x]! *= g * 0.8;
  }
  mix(col, pal.rgb[0]!, water);
  // Contorno: XDoG sobre as manchas, sem os pontos soltos, com o registro da prancha 1 px fora.
  // O traço sai das manchas já chapadas (pal + mistura), não da foto: a textura miúda do chão não vira linha.
  const lum = blur(luminance(col), w, h, 1.1 * s);
  let ink = cleanInk(xdog(lum, w, h, 1 * s), w, h, Math.round(24 * s * s));
  const off = Math.max(1, Math.round(s));
  ink = shift(blur(ink, w, h, 0.6 * s), w, h, off, off);
  const sumi = hex(look.ink);
  const wash = new Float32Array(w * h);
  for (let i = 0; i < wash.length; i++) wash[i] = (1 - ink[i]!) * 0.8;
  multiply(col, ink.map((v) => 0.2 + 0.8 * v));
  // A parte que o traço escureceu recebe o sumi (a conta do estudo: col·(0,2+0,8·wash) + sumi·0,8·(1−wash)).
  for (let i = 0; i < wash.length; i++) {
    col.r[i] = Math.min(1, col.r[i]! + sumi[0] * wash[i]!);
    col.g[i] = Math.min(1, col.g[i]! + sumi[1] * wash[i]!);
    col.b[i] = Math.min(1, col.b[i]! + sumi[2] * wash[i]!);
  }
  multiply(col, grain);
  return col;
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
  // Céu de cartaz: o entorno claro e sem cor (neve, névoa, mar pálido) vira um degradê azul, mais forte no alto.
  const land = new Float32Array(w * h);
  for (let i = 0; i < land.length; i++) {
    const r = src.r[i]!, g = src.g[i]!, b = src.b[i]!;
    land[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.78 && Math.abs(r - b) > 0.05 ? 1 : 0;
  }
  const t = blur(land, w, h, 3 * s);
  const top = pal.rgb[1]!, bottom = pal.rgb[2]!;
  for (let y = 0; y < h; y++) {
    const fy = y / h, ky = Math.max(0, Math.min(1, 1.2 - fy));
    const sr = top[0] + (bottom[0] - top[0]) * fy, sg = top[1] + (bottom[1] - top[1]) * fy, sb = top[2] + (bottom[2] - top[2]) * fy;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, k = Math.max(0, Math.min(1, 1 - t[i]! * 1.5)) * ky * 0.5;
      col.r[i] = col.r[i]! + (sr - col.r[i]!) * k;
      col.g[i] = col.g[i]! + (sg - col.g[i]!) * k;
      col.b[i] = col.b[i]! + (sb - col.b[i]!) * k;
    }
  }
  // Traço de chave da litografia, grosso e azul-marinho.
  const ink = xdog(blur(luminance(flat), w, h, 0.8 * s), w, h, 1.1 * s);
  const navy = pal.rgb[pal.rgb.length - 1]!;
  for (let i = 0; i < ink.length; i++) {
    const k = ink[i]!, d = 0.85 * (1 - k);
    col.r[i] = col.r[i]! * (0.15 + 0.85 * k) + navy[0] * d;
    col.g[i] = col.g[i]! * (0.15 + 0.85 * k) + navy[1] * d;
    col.b[i] = col.b[i]! * (0.15 + 0.85 * k) + navy[2] * d;
  }
  halftone(col, 4.2 * s, 0.18);
  multiply(col, grain);
  return col;
}

/** O papel do tema numa folha de `w` × `h` px (`s`: a escala da pintura). */
function themePaper(w: number, h: number, look: QuadroLook, s: number) {
  return look.style === 'woodblock' ? paper(w, h, 40, 0.035, 0.13, s) : paper(w, h, 8, 0.035, 0, s);
}

/**
 * Pinta a foto (RGBA de 8 bits) no estilo do tema e devolve RGBA do mesmo tamanho. `grain` é o papel sob a
 * pintura, um fator por pixel; sem ele, o papel do tema é feito aqui.
 */
export function paintQuadro(rgba: ArrayLike<number>, w: number, h: number, look: QuadroLook, grain = themePaper(w, h, look, scaleFor(w))): Uint8ClampedArray {
  const src = fromRgba(rgba, w, h);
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
export function composeQuadro<T extends Surface>(photo: CanvasImageSource & { width: number; height: number }, info: QuadroInfo, look: QuadroLook, create: (w: number, h: number) => T): T {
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
  data.data.set(paintQuadro(data.data, w, h, look, under));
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
export async function quadroPng(photo: CanvasImageSource & { width: number; height: number }, info: QuadroInfo, look: QuadroLook): Promise<Blob> {
  const out = composeQuadro(photo, info, look, (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }));
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
  if (!blob) throw new Error('quadro vazio');
  return blob;
}
