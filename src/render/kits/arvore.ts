import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { loft, sweep, type V3 } from './escultura';
import { foliageStudy } from '../boardClarity';
import { folhosa } from './arvores-folhosas';
import { florida } from './arvores-floridas';
import { conifera } from './arvores-coniferas';
import { palmeira } from './arvores-palmeiras';

// Árvores de miniatura (pedido do Roger em 04/12/2026: "menos geométricas, mais detalhadas, ao estilo de uma miniatura").
// A árvore de maquete é feita de um tronco de arame torcido, com raiz e galhos à vista, e de TUFOS de espuma colados nos
// galhos: a copa nunca é um sólido só, é um cacho de massas de tamanhos diferentes, com vãos escuros entre elas. Este
// arquivo tem as ferramentas (copa em tufos, tronco com raiz, galho, saia de conífera, fronde de palmeira) e a porta
// de entrada `miniTree`; as espécies ficam nos arquivos de família (`arvores-folhosas.ts`, `arvores-floridas.ts`,
// `arvores-coniferas.ts`, `arvores-palmeiras.ts`), cada uma com um `case`. Espécie sem `case` devolve null e fica com o desenho de antes.
//
// Três níveis de detalhe da MESMA árvore (`Lod`), para o detalhe não pesar na vista de jogo:
//   0 = de perto (a câmera chegou; é aqui que a miniatura aparece inteira), teto de 900 triângulos;
//   1 = vista de jogo (as mesmas massas com menos faces), teto de 260;
//   2 = de longe (volumes com poucos vértices, sem tronco onde a copa o esconde), teto de 110; os tufos da espécie
//       são juntados em duas ou três massas (`lean`), porque é nesta forma que o lote inteiro fica (ver `World.syncTrees`).
// As massas grandes têm de estar no mesmo lugar e com o mesmo tamanho nos três níveis: a troca não pode dar pulo.
//
// Contrato das partes, o de lib.ts: `color: '#fff', tint: 1` é a folhagem (a cor da instância a tinge; `softCanopy`
// e o vento olham para essas partes); o resto tem cor fixa. O pé fica na origem e a altura de referência é a da
// conífera antiga (0,47; teto de 0,7). `round: true` dá normais suaves à parte (o `kit()` as calcula por posição) e o
// atributo `shade` da geometria (um fator por vértice) entra na cor: é assim que o vão entre os tufos escurece.

export type Lod = 0 | 1 | 2;
export type Col = THREE.ColorRepresentation;
export type { V3 };

// ---------------------------------------------------------------- ruído

const hash3 = (x: number, y: number, z: number, s: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453;
  return v - Math.floor(v);
};

/** Ruído de valor suave (0 a 1) em 3D: a mesma posição dá sempre o mesmo valor, então a malha não abre fresta. */
function noise3(x: number, y: number, z: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const h = (i: number, j: number, k: number) => hash3(xi + i, yi + j, zi + k, seed);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), sx), L(h(0, 1, 0), h(1, 1, 0), sx), sy), L(L(h(0, 0, 1), h(1, 0, 1), sx), L(h(0, 1, 1), h(1, 1, 1), sx), sy), sz);
}

/** Sorteio fixo por índice (0 a 1): as espécies não usam `Math.random` (a forma é sempre a mesma). */
export const rnd = (i: number, seed: number) => hash3(i * 1.37, seed * 0.71, i * 0.23 + seed, 7);

// ---------------------------------------------------------------- copa

/** Anel irregular: distribui as pontas da silhueta, inclusive nas copas mais baixas. */
function farBlob(r: number, seed: number, broad: boolean, small: boolean): THREE.BufferGeometry {
  const sides = broad ? 6 : small ? 4 : 5;
  const ring = (height: number, span: number, shift: number): V3[] => Array.from({ length: sides }, (_, i) => {
    const angle = i * 2 * Math.PI / sides + seed * 0.71 + shift;
    const radius = r * span * (1.01 + rnd(i, seed) * 0.15);
    return [Math.cos(angle) * radius, (height + (rnd(i + 8, seed) - 0.5) * 0.24) * r, Math.sin(angle) * radius];
  });
  const pole = (side: number): V3[] => Array.from({ length: sides }, () => [side * r * 0.09, side * r, -side * r * 0.06]);
  const middle = broad ? [ring(-0.32, 0.86, 0), ring(0.38, 0.94, 0.25)] : [ring(0.04, 1, 0)];
  return loft([pole(-1), ...middle, pole(1)], [false, false]);
}

export interface TuftOpts {
  /** Achatamento ou esticão da massa [x, y, z] (padrão 1, 1, 1). */
  s?: V3;
  /** Quanto os lóbulos saem e entram (0 a 0,4; padrão 0,26). Só no nível 0 a massa tem faces para mostrá-los todos. */
  lobes?: number;
  /** Quanto a parte de baixo da massa é achatada (0 = bola; padrão 0,35: a espuma assenta no galho). */
  flat?: number;
  /** Clareia para cima: fator de cor na base e no topo da massa (padrão 0,78 e 1,1). */
  light?: [number, number];
  /** Cor fixa em vez da folhagem tingida (flor, fruto, neve), e quanto a cor da instância ainda a tinge. */
  color?: Col;
  tint?: number;
  /** Tufo pequeno (um raminho colado noutro): menos faces em cada nível (32, 8, 8 em vez de 80, 20, 8). */
  small?: boolean;
  /** Ombros largos para preservar o volume de uma copa em taça. */
  broad?: boolean;
}

/** Centro e meias medidas de cada tufo (para o nível 2 juntar os tufos em poucas massas, `lean`). */
const BLOB = new WeakMap<Part, number[]>();
// Braços estruturais competem pelas faces que sobram depois de montar a copa distante.
const FAR_BOUGH = new WeakMap<Part, number>();

const MID_BLOB = 0.062;

/** A esfera de partida do tufo: 80 faces (massa de perto), 32 (raminho de perto), 20 (massa na vista de jogo) ou 8. */
function blob(r: number, lod: Lod, small: boolean): THREE.BufferGeometry {
  if (lod === 0) return small ? new THREE.OctahedronGeometry(r, 1) : new THREE.IcosahedronGeometry(r, 1);
  // Na vista de jogo a massa pequena (raio abaixo de `MID_BLOB`) tem 8 faces: com 40 pixels de árvore, não se vê a diferença.
  return lod === 1 && !small && r >= MID_BLOB ? new THREE.IcosahedronGeometry(r, 0) : new THREE.OctahedronGeometry(r, 0);
}

/**
 * Um tufo de copa: a massa de espuma da maquete. No nível 0 é uma esfera de 80 faces empurrada por ruído em lóbulos
 * (a superfície de couve-flor), com o fundo dos vãos mais escuro e a barriga achatada; no nível 1, a mesma massa em
 * 20 faces; no 2, de 8 a 24. `seed` muda os lóbulos: dois tufos com a mesma semente são iguais.
 */
export function tuft(r: number, at: V3, seed: number, lod: Lod, o: TuftOpts = {}): Part {
  const [sx, sy, sz] = o.s ?? [1, 1, 1], amp = o.lobes ?? 0.26, flat = o.flat ?? 0.35, [l0, l1] = o.light ?? [0.78, 1.1];
  const g = foliageStudy && lod === 2 ? farBlob(r, seed, !!o.broad, !!o.small) : blob(r, lod, !!o.small);
  const coarse = g.attributes.position.count <= 24;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / r, y = pos.getY(i) / r, z = pos.getZ(i) / r;
    // Dois tamanhos de lóbulo; com 8 faces a massa só ganha um empurrão por vértice (quebra a simetria do octaedro).
    const n = noise3(x * 1.9 + 3.1, y * 1.9 + 1.3, z * 1.9 + 5.7, seed) * (coarse ? 1 : 0.68) + (coarse ? 0 : noise3(x * 4.3, y * 4.3, z * 4.3, seed + 11) * 0.32);
    // Poucos grupos largos definem o relevo da copa de perto.
    const groups = foliageStudy && lod === 0 ? noise3(x * 1.45 + 4, y * 1.65 + 7, z * 1.45, seed + 41) : n;
    const d = 1 + (groups - 0.5) * 2 * amp * (foliageStudy ? (lod === 0 ? 1.55 : 0.75) : coarse ? 0.7 : 1);
    const yy = y < 0 ? y * (1 - flat) : y;
    pos.setXYZ(i, x * d * r * sx + at[0], yy * d * r * sy + at[1], z * d * r * sz + at[2]);
    // O vão (n baixo) escurece, a ponta do lóbulo clareia; e a massa clareia de baixo para cima.
    // A distância, preserve a leitura do volume e reduza a granulação entre tufos.
    const contrast = foliageStudy ? [0.34, 0.24, 0.13][lod] : 0.62;
    shade[i] = (0.84 + (n - 0.5) * contrast) * (l0 + (l1 - l0) * (y * 0.5 + 0.5));
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  const part: Part = { geo: g, color: o.color ?? '#fff', tint: o.color ? (o.tint ?? 0) : 1, round: true };
  if (foliageStudy && lod === 2 && flat >= 0.45) {
    // A base achatada entra na caixa real, inclusive nas bandejas quase horizontais.
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    BLOB.set(part, [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2,
      (max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2]);
  } else BLOB.set(part, [at[0], at[1], at[2], r * sx, r * sy, r * sz]);
  return part;
}

export interface CrownOpts extends TuftOpts {
  /** Tufos pequenos colados na superfície da massa (nível 0; no nível 1 entra um terço deles, no 2 nenhum). Padrão 6. */
  sprigs?: number;
  /** Tamanho dos tufos pequenos em relação à massa (padrão 0,42). */
  sprig?: number;
  /** Só a parte de cima recebe tufos (0 = a esfera toda, 1 = só o topo; padrão 0,25: quase nada por baixo). */
  up?: number;
}

/**
 * Massa de copa com tufos menores colados nela: quebra a silhueta, que deixa de ser uma bola. Os tufos seguem a
 * espiral dourada (bem repartidos) e saem um pouco da superfície.
 */
export function crown(r: number, at: V3, seed: number, lod: Lod, o: CrownOpts = {}): Part[] {
  const parts = [tuft(r, at, seed, lod, o)];
  const all = o.sprigs ?? 6, n = lod === 0 ? all : lod === 1 ? Math.ceil(all / 3) : 0;
  const [sx, sy, sz] = o.s ?? [1, 1, 1], k = o.sprig ?? 0.42, up = o.up ?? 0.25;
  for (let i = 0; i < n; i++) {
    // Do topo para o equador (e um pouco abaixo dele): `t` desce de 1 até -0,35 quando `up` é 0. O lugar de cada raminho
    // sai do índice entre TODOS (`all`), não entre os do nível: os que ficam no nível 1 estão onde estavam no 0.
    const j = lod === 1 ? i * 3 : i;
    const t = 1 - ((j + 0.5) / all) * (1.35 - up), a = j * 2.39996 + seed + (foliageStudy ? (rnd(j + 12, seed) - 0.5) * 1.25 : 0), h = Math.sqrt(Math.max(0, 1 - t * t));
    const sr = r * k * (0.8 + rnd(j, seed) * 0.45), out = foliageStudy ? 0.73 + rnd(j + 31, seed) * 0.22 : 0.86 + rnd(j + 31, seed) * 0.14;
    parts.push(tuft(sr, [at[0] + Math.cos(a) * h * r * sx * out, at[1] + t * r * sy * out, at[2] + Math.sin(a) * h * r * sz * out], seed + 17 * (j + 1), lod, { ...o, s: [1, 0.85, 1], lobes: 0.2, small: true }));
  }
  return parts;
}

// ---------------------------------------------------------------- tronco e galhos

/** Caminho suave (Catmull-Rom) por alguns pontos, em `n` trechos. */
export function curve(pts: V3[], n: number): V3[] {
  if (pts.length < 3) return pts;
  return new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(n).map((p) => [p.x, p.y, p.z] as V3);
}

export interface BoleOpts {
  /** Quanto o pé alarga em raiz (0 = cilindro; padrão 0,7: o pé tem 1,7 vez o raio). */
  flare?: number;
  /** Fator de cor no pé e no alto (padrão 0,78 e 1,06: o pé é mais escuro). */
  light?: [number, number];
  /** Riscas de casca: quanto a cor varia em faixas ao longo do tronco (0 a 0,3; padrão 0,1). */
  bark?: number;
}

/** Nível 2: a reta do pé à ponta do caminho; o pé sobe o que o anel inclinado desceria abaixo do chão. */
function straight(path: V3[], r: number): V3[] {
  const a = path[0], b = path[path.length - 1], run = Math.hypot(b[0] - a[0], b[2] - a[2]), len = Math.hypot(run, b[1] - a[1]) || 1;
  return [[a[0], a[1] + (r * run) / len, a[2]], b];
}

/**
 * Tronco ao longo de um caminho, mais fino em cima e alargando em raiz no pé. Nível 0: 7 lados e o caminho suavizado;
 * nível 1: 4 lados e um trecho a menos; nível 2: 3 lados e uma reta do pé à ponta.
 */
export function bole(path: V3[], r0: number, r1: number, color: Col, lod: Lod, o: BoleOpts = {}): Part {
  // O triângulo do tronco distante precisa sustentar a copa nas três orientações.
  if (foliageStudy && lod > 0) {
    r0 *= lod === 2 ? 1.14 : 1.05;
    r1 = Math.max(r1, r0 * (lod === 2 ? 0.62 : 0.48));
  }
  // No nível 2 o tronco é uma reta de dois anéis: com o alargamento inteiro do pé ele viraria uma pirâmide.
  const flare = (o.flare ?? 0.7) * (lod === 2 ? 0.3 : 1), [l0, l1] = o.light ?? [0.78, 1.06], bark = o.bark ?? 0.1;
  const pts = lod === 0 ? curve(path, Math.max(4, path.length * 2)) : lod === 1 ? curve(path, Math.max(2, path.length - 1)) : straight(path, r0 * (1 + flare));
  if (foliageStudy && path[0][1] === 0) {
    // Enterra o pé inclinado o suficiente para o anel não ficar suspenso.
    const [x, , z] = pts[0];
    const [x1, y1, z1] = pts[1];
    const run = Math.hypot(x1 - x, z1 - z);
    const drop = r0 * (1 + flare) * run / (Math.hypot(run, y1) || 1);
    pts[0] = [x, -drop - 0.001, z];
  }
  const g = sweep(pts, (t) => { const r = (r0 + (r1 - r0) * t) * (1 + flare * Math.exp(-t * 9)); return [r, r]; }, lod === 0 ? 7 : lod === 1 ? 4 : 3, 2, [false, false]);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const y0 = path[0][1], y1 = path[path.length - 1][1];
  const shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    if (foliageStudy && y0 === 0 && pos.getY(i) < -0.009) pos.setY(i, -0.009);
    const t = THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0 || 1), 0, 1);
    shade[i] = (l0 + (l1 - l0) * t) * (1 + (noise3(pos.getX(i) * 90, pos.getY(i) * 14, pos.getZ(i) * 90, 3) - 0.5) * 2 * bark);
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  return { geo: g, color, round: lod < 2 };
}

/** Galho entre dois pontos (com um ponto de arco no meio, levantado `sag`), afinando. No nível 2 só ficam os braços estruturais, se houver espaço no orçamento. */
export function bough(a: V3, b: V3, r0: number, r1: number, color: Col, lod: Lod, sag = 0.012): Part | null {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  if (lod === 2 && (!foliageStudy || r0 < 0.007 || length < 0.065)) return null;
  const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, (a[2] + b[2]) / 2];
  const pts = lod === 0 ? curve([a, mid, b], 3) : [a, b];
  const part: Part = { geo: sweep(pts, (t) => { const r = r0 + (r1 - r0) * t; return [r, r]; }, lod === 0 ? 5 : 3, 2, [false, false]), color, round: lod === 0 };
  if (lod === 2) FAR_BOUGH.set(part, r0 * length);
  return part;
}

/** Raízes à vista no pé (só no nível 0): `n` cordões curtos que descem do tronco e somem no chão. */
export function roots(n: number, r: number, reach: number, color: Col, lod: Lod, seed = 1): Part[] {
  if (lod !== 0) return [];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd(i, seed) * 0.9, len = reach * (0.75 + rnd(i + 9, seed) * 0.5);
    const p: V3[] = [[Math.cos(a) * r * 0.5, r * 2.2, Math.sin(a) * r * 0.5], [Math.cos(a) * len * 0.55, r * 0.8, Math.sin(a) * len * 0.55], [Math.cos(a) * len, -0.004, Math.sin(a) * len]];
    return { geo: sweep(p, (t) => [r * (0.62 - 0.4 * t), r * (0.62 - 0.4 * t)], 4, 2, [false, false]), color, round: true };
  });
}

// ---------------------------------------------------------------- conífera

export interface SkirtOpts {
  /** Quanto as pontas dos ramos pendem abaixo da base da saia (padrão 0,18 da altura). */
  droop?: number;
  /** Quanto os ramos se destacam da saia (0 = cone liso, 0,35 = estrela; padrão 0,24). */
  star?: number;
  light?: [number, number];
  /** Giro da saia em torno do tronco, para os ramos de um andar não ficarem em cima dos do outro. */
  turn?: number;
  color?: Col;
  tint?: number;
}

/**
 * Um andar de conífera: saia aberta embaixo, com a barra em estrela (um ramo sim, um não, mais comprido e caído) e o
 * perfil abaulado. Nível 0: 10 ramos e um anel no meio; nível 1: 6 ramos; nível 2: cone de 3 lados.
 */
export function skirt(r: number, h: number, y: number, lod: Lod, o: SkirtOpts = {}, x = 0, z = 0): Part {
  const [l0, l1] = o.light ?? [0.74, 1.08], col = o.color ?? '#fff', tint = o.color ? (o.tint ?? 0) : 1;
  if (lod === 2) return { geo: new THREE.ConeGeometry(r * 0.92, h, 3, 1, true).rotateY(o.turn ?? 0).translate(x, y + h / 2, z), color: col, tint, grad: [l0, l1, y, y + h] };
  const n = lod === 0 ? 10 : 6, star = o.star ?? 0.24, droop = (o.droop ?? 0.18) * h, turn = o.turn ?? 0;
  const ringAt = (rad: (i: number) => number, yy: (i: number) => number): V3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [x + Math.cos(a) * rad(i), yy(i), z + Math.sin(a) * rad(i)] as V3; });
  const long = (i: number) => (i % 2 ? 1 - star : 1) * (0.94 + rnd(i, r * 100 + y * 10) * 0.12);
  const rings = [ringAt(() => r * 0.06, () => y + h)];
  if (lod === 0) rings.push(ringAt((i) => r * 0.6 * (0.9 + 0.1 * long(i)), () => y + h * 0.46));
  rings.push(ringAt((i) => r * long(i), (i) => y - (i % 2 ? 0 : droop)));
  const g = loft(rings, [false, false]);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - (y - droop)) / (h + droop), 0, 1);
    // Mais escuro junto do tronco embaixo (a sombra do andar de cima), mais claro na ponta do ramo.
    const out = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z) / r;
    shade[i] = (l0 + (l1 - l0) * t) * (0.86 + 0.2 * Math.min(1, out));
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  return { geo: g, color: col, tint, round: true };
}

// ---------------------------------------------------------------- palmeira

export interface FrondOpts {
  /** Quanto a ponta cai abaixo da reta (em frações do comprimento; padrão 0,45). */
  droop?: number;
  /** Quanto a fronde sobe antes de cair (padrão 0,25). */
  rise?: number;
  light?: [number, number];
}

/**
 * Fronde de palmeira: fita arqueada que sai de `from` na direção `ang`, larga no meio e em ponta, dobrada em telhado
 * ao longo da nervura (duas águas) e fechada por baixo. Nível 0: 4 trechos; nível 1: 2; nível 2: um triângulo dobrado.
 */
export function frond(from: V3, ang: number, len: number, w: number, lod: Lod, o: FrondOpts = {}): Part {
  const droop = o.droop ?? 0.45, rise = o.rise ?? 0.25, [l0, l1] = o.light ?? [0.8, 1.1];
  const seg = lod === 0 ? 4 : lod === 1 ? 2 : 1, c = Math.cos(ang), s = Math.sin(ang);
  const v: number[] = [], sh: number[] = [];
  const rib = (t: number): V3 => [from[0] + c * len * t, from[1] + len * (rise * Math.sin(t * Math.PI * 0.6) * 1.2 - droop * t * t), from[2] + s * len * t];
  const edge = (t: number, side: number): V3 => { const p = rib(t), ww = w * Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI) ** 0.7; return [p[0] - s * ww * side, p[1] - ww * 0.42, p[2] + c * ww * side]; };
  const tri = (a: V3, b: V3, d: V3, f: number) => { v.push(...a, ...b, ...d); sh.push(f, f, f); };
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg, f = l0 + (l1 - l0) * (1 - t0);
    const r0 = rib(t0), r1 = rib(t1);
    for (const side of [1, -1]) {
      const e0 = edge(t0, side), e1 = edge(t1, side);
      // Água de cima (a ordem dos pontos vira com o lado, para a face olhar para fora).
      if (side > 0) (tri(r0, e0, e1, f), tri(r0, e1, r1, f));
      else (tri(r0, e1, e0, f), tri(r0, r1, e1, f));
    }
    // Fundo, mais escuro: fecha a fronde vista de baixo (nível 0 só).
    if (lod === 0) { const a0 = edge(t0, 1), a1 = edge(t1, 1), b0 = edge(t0, -1), b1 = edge(t1, -1); tri(a0, b0, b1, f * 0.62); tri(a0, b1, a1, f * 0.62); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(sh), 1));
  return { geo: g, color: '#fff', tint: 1 };
}

// ---------------------------------------------------------------- porta de entrada

type Bits = Part | null | false | undefined | Bits[];
/** Junta partes (em listas dentro de listas), tirando os galhos dispensados no nível de detalhe. */
export const parts = (...p: Bits[]): Part[] => (p.flat(4) as (Part | null | false | undefined)[]).filter((x): x is Part => !!x);

/** A árvore de miniatura da espécie no nível pedido, ou null se a espécie ainda não tem uma (fica a de antes). */
export function miniTree(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  if (foliageStudy && lod === 2 && geo === 'sugarmaple') {
    return parts(
      bole([[0, 0, 0], [0.005, 0.232, 0]], 0.024, 0.012, trunk, lod, { flare: 0.8 }),
      tuft(0.105, [0, 0.239, 0], 161, lod, { s: [1, 1.14, 1], flat: 0.22 }),
      tuft(0.082, [0.006, 0.318, 0.004], 162, lod, { s: [1.1, 0.95, 1.1], color: '#d8452c', tint: 0.3, light: [0.84, 1.14] }),
      tuft(0.05, [-0.07, 0.29, 0.03], 163, lod, { s: [1.1, 0.8, 1.1], color: '#e2702c', tint: 0.3 }),
    );
  }
  const list = folhosa(geo, trunk, lod) ?? florida(geo, trunk, lod) ?? conifera(geo, trunk, lod) ?? palmeira(geo, trunk, lod);
  if (!list || lod !== 2) return list;
  if (!foliageStudy) return lean(list);
  // O olmo e o pinheiro-branco já chegam simplificados. Cada vara do salgueiro guarda seu penacho.
  const volumes = list.filter((p) => !FAR_BOUGH.has(p));
  const out = geo === 'whitepine' || geo === 'pollard' || geo === 'elm' ? volumes : lean(volumes);
  if (geo === 'conifer' || geo === 'spire' || geo === 'arolla') {
    // A primeira saia nunca chega ao chão nestas espécies.
    out.push(bole([[0, 0, 0], [0, 0.16, 0]], geo === 'arolla' ? 0.024 : 0.016, 0.008, trunk, lod));
  }
  const faces = (p: Part) => (p.geo.index?.count ?? p.geo.attributes.position.count) / 3;
  let room = Math.min(18, 110 - out.reduce((n, p) => n + faces(p), 0));
  const branches = list.filter((p) => FAR_BOUGH.has(p)).sort((a, b) => FAR_BOUGH.get(b)! - FAR_BOUGH.get(a)!);
  for (const branch of branches) {
    const cost = faces(branch);
    if (cost > room) break;
    out.push(branch);
    room -= cost;
  }
  return out;
}

/** Quantas massas sobram no nível 2 para `n` tufos da mesma cor. */
const leanCount = (n: number) => (n <= 2 ? n : n <= 5 ? 2 : 3);

/**
 * Nível 2: junta os tufos de cada cor em duas ou três massas dimensionadas pela caixa de cada grupo. A extensão da
 * copa fica a mesma, então a troca de nível não pula; o que se perde é o recorte entre os tufos, que de longe não se vê.
 * Os grupos saem dos tufos maiores, cada um o mais longe possível dos já escolhidos (sem sorteio: a forma é sempre a mesma).
 */
function lean(list: Part[]): Part[] {
  const out: Part[] = [], byColor = new Map<string, { p: Part; b: number[] }[]>();
  for (const p of list) {
    const b = BLOB.get(p);
    if (!b) { out.push(p); continue; }
    const k = `${String(p.color)}|${p.tint ?? 0}`;
    byColor.set(k, [...(byColor.get(k) ?? []), { p, b }]);
  }
  for (const g of byColor.values()) {
    const K = leanCount(g.length);
    if (K === g.length) { out.push(...g.map((x) => x.p)); continue; }
    const vol = (b: number[]) => b[3] * b[4] * b[5], far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const top = Math.max(...g.map((x) => vol(x.b)));
    const seeds = [g.reduce((a, x) => (vol(x.b) > vol(a.b) ? x : a))];
    while (seeds.length < K) {
      let best = g[0], score = -1;
      for (const x of g) {
        if (seeds.includes(x)) continue;
        const sc = Math.min(...seeds.map((s) => far(s.b, x.b))) * (0.5 + vol(x.b) / top);
        if (sc > score) { score = sc; best = x; }
      }
      seeds.push(best);
    }
    const lo = seeds.map(() => [Infinity, Infinity, Infinity]), hi = seeds.map(() => [-Infinity, -Infinity, -Infinity]);
    for (const x of g) {
      let n = 0;
      for (let k = 1; k < K; k++) if (far(seeds[k].b, x.b) < far(seeds[n].b, x.b)) n = k;
      for (let a = 0; a < 3; a++) { lo[n][a] = Math.min(lo[n][a], x.b[a] - x.b[a + 3]); hi[n][a] = Math.max(hi[n][a], x.b[a] + x.b[a + 3]); }
    }
    const p0 = g[0].p, tinted = (p0.tint ?? 0) >= 1 && p0.color === '#fff';
    seeds.forEach((_, n) => {
      // Dois tufos no mesmo ponto deixam uma semente sem ninguém: massa nenhuma, em vez de uma de tamanho infinito.
      if (lo[n][0] > hi[n][0]) return;
      const c: V3 = [(lo[n][0] + hi[n][0]) / 2, (lo[n][1] + hi[n][1]) / 2, (lo[n][2] + hi[n][2]) / 2];
      const s: V3 = [(hi[n][0] - lo[n][0]) / 2, (hi[n][1] - lo[n][1]) / 2, (hi[n][2] - lo[n][2]) / 2];
      out.push(tuft(1, c, 5 + n * 7, 2, { s, lobes: foliageStudy ? 0 : 0.1, flat: 0, ...(tinted ? {} : { color: p0.color, tint: p0.tint }) }));
    });
  }
  return out;
}
