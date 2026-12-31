import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { type Casca, barkCode, barkOf, stem } from './casca';
import { loft, sweep, type V3 } from './escultura';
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
//       são juntados em duas ou três massas (`lean`), porque é nesta forma que o lote inteiro fica (ver `CloseTrees.syncTrees`).
// As massas grandes têm de estar no mesmo lugar e com o mesmo tamanho nos três níveis: a troca não pode dar pulo.
//
// Contrato das partes, o de lib.ts: `color: '#fff', tint: 1` é a folhagem (a cor da instância a tinge; `softCanopy`
// e o vento olham para essas partes); o resto tem cor fixa. O pé fica na origem e a altura de referência é a da
// conífera antiga (0,47; teto de 0,7). `round: true` dá normais suaves à parte (o `kit()` as calcula por posição) e o
// atributo `shade` da geometria (um fator por vértice) entra na cor: é assim que o vão entre os tufos escurece.

/** A casca da árvore que `streetTree` está montando; nula fora do passeio na rua. */
let casca: Casca | null = null;
/** Os tufos dela, que `streetTree` desenha um por fatia: uma copa de folha miúda leva mais que um quadro. */
let copa: (() => void)[] = [];
const VAZIA = new THREE.BufferGeometry();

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
  /** Até onde a casca de folhas desce abaixo do equador, em raios (padrão 0,5). */
  low?: number;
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
  /** Tufo pequeno (um raminho colado noutro): menos faces em cada nível (20, 8, 8 em vez de 80, 20, 8). */
  small?: boolean;
  /** Tamanho das folhas da casca (padrão 1; 0 = massa lisa, sem folhas: fruto, neve, espuma). */
  leaf?: number;
  /** Quantas vezes mais folhas de perto (padrão 1): a árvore que o jogo desenha grande, como o plátano da praça, pede folha miúda. */
  leaves?: number;
  /** O mesmo na vista de jogo (padrão 1): a folha encolhe na proporção, e a massa passa de 8 a 20 faces. */
  mid?: number;
  /** Folha curta, larga e rente à massa, sem ponta saindo da silhueta: a copa que se vê grande ou de muito perto não vira lasca. */
  blunt?: boolean;
  /** Calo de madeira (a cabeça do salgueiro podado): a um palmo, sem folhas. */
  burl?: boolean;
  /** Ombros largos para preservar o volume de uma copa em taça. */
  broad?: boolean;
}

/** Centro e meias medidas de cada tufo (para o nível 2 juntar os tufos em poucas massas, `lean`). */
const BLOB = new WeakMap<Part, number[]>();
// Braços estruturais competem pelas faces que sobram depois de montar a copa distante.
const FAR_BOUGH = new WeakMap<Part, number>();

const MID_BLOB = 0.062;
/** Contraste entre o vão e a ponta do lóbulo, por nível. */
const CONTRAST = [0.5, 0.34, 0.13];

/** A esfera de partida do tufo: 80 faces (massa de perto), 20 (raminho de perto), 20 (massa na vista de jogo) ou 8. */
function blob(r: number, lod: Lod, small: boolean): THREE.BufferGeometry {
  if (lod === 0) return new THREE.IcosahedronGeometry(r, casca ? 3 : small ? 0 : 1);
  // Na vista de jogo a massa pequena (raio abaixo de `MID_BLOB`) tem 8 faces: com 40 pixels de árvore, não se vê a diferença.
  return lod === 1 && !small && r >= MID_BLOB ? new THREE.IcosahedronGeometry(r, 0) : new THREE.OctahedronGeometry(r, 0);
}

/**
 * Folhas da casca por tufo: [tufo grande, raminho], de perto e na vista de jogo. O miolo tem poucas faces (20 no tufo grande de perto e no
 * da vista de jogo que pede folha miúda, 8 no resto): quem faz o contorno é a folha, e com ela na luz da massa (`leafShell`) ninguém vê a faceta.
 */
const LEAVES = [[58, 22], [14, 4]] as const;
/** Tamanho da folha, em raios do tufo, na mesma ordem. */
const LEAF_SIZE = [[0.37, 0.56], [0.44, 0.7]] as const;

/** Quanto a massa sai (acima de 1) ou entra na direção (x, y, z): os lóbulos da copa. A folha nasce nesta mesma superfície. */
function swell(x: number, y: number, z: number, seed: number, amp: number) {
  return 1 + (noise3(x * 1.45 + 4, y * 1.65 + 7, z * 1.45, seed + 41) - 0.5) * 3.1 * amp;
}
/** O vão entre os lóbulos (perto de 0) e a ponta deles (perto de 1). */
const gapAt = (x: number, y: number, z: number, seed: number) => noise3(x * 1.9 + 3.1, y * 1.9 + 1.3, z * 1.9 + 5.7, seed) * 0.68 + noise3(x * 4.3, y * 4.3, z * 4.3, seed + 11) * 0.32;
const eT = new THREE.Vector3(), eB = new THREE.Vector3(), eP = new THREE.Vector3(), eQ = new THREE.Vector3(), eO = new THREE.Vector3();
/**
 * Normal da massa na direção `d` (escrita em `out`), por diferenças na superfície de `swell` com a escala e o fundo achatado: os
 * vértices da massa e os das folhas usam a mesma, então a luz corre pela copa inteira e a folha some na massa em que nasceu.
 */
function massNormal(d: THREE.Vector3, seed: number, amp: number, s: V3, flat: number, out: THREE.Vector3) {
  const on = (v: THREE.Vector3) => {
    v.normalize();
    const k = swell(v.x, v.y, v.z, seed, amp);
    return v.set(v.x * k * s[0], (v.y < 0 ? v.y * (1 - flat) : v.y) * k * s[1], v.z * k * s[2]);
  };
  eT.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
  eB.crossVectors(d, eT);
  on(eO.copy(d));
  on(eP.copy(d).addScaledVector(eT, 0.12)).sub(eO);
  on(eQ.copy(d).addScaledVector(eB, 0.12)).sub(eO);
  return out.crossVectors(eP, eQ).normalize();
}
/** Luz da massa naquele ponto: o vão escurece, a ponta do lóbulo clareia, e tudo clareia de baixo para cima. */
const massLight = (gap: number, y: number, contrast: number, l0: number, l1: number) => (0.84 + (gap - 0.5) * contrast) * (l0 + (l1 - l0) * (y * 0.5 + 0.5));

/**
 * Casca de folhas: folhas que nascem na superfície da massa, em espiral dourada, cada uma com o seu giro e o seu tamanho. Elas fazem a
 * silhueta da folhagem; a cor e a normal são as da massa no lugar onde a folha nasce (`massNormal`), porque folha com luz própria lê como
 * lasca de papel quando a câmera chega perto (auditoria de 22/12/2026).
 */
function leafShell(r: number, at: V3, seed: number, n: number, s: V3, flat: number, [l0, l1]: [number, number], amp: number, contrast: number, size: number, blunt = false, low = 0.5): THREE.BufferGeometry {
  // Na rua a folha tem as duas metades (losango): `F` vértices por folha.
  const F = casca ? 6 : 3;
  const v = new Float32Array(n * F * 3), nor = new Float32Array(n * F * 3), M = new THREE.Vector3(), sh = new Float32Array(n * F), tall = s[1] > s[0] * 1.4;
  const N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    // De cima até um pouco abaixo do equador: por baixo a copa é sombra e a vista não chega.
    const y = 1 - ((i + 0.5) / n) * (1 + low), a = i * 2.39996 + seed * 1.7, q = Math.sqrt(Math.max(0, 1 - y * y));
    N.set(Math.cos(a) * q, y, Math.sin(a) * q).normalize();
    T.crossVectors(Y, N);
    if (T.lengthSq() < 1e-4) T.set(1, 0, 0);
    T.normalize();
    B.crossVectors(N, T);
    // Direção da ponta no plano da superfície: para baixo e para os lados (a folha pende); na copa em chama, para cima.
    const w = (tall ? Math.PI / 2 : -Math.PI / 2) + (rnd(i, seed + 3) - 0.5) * (tall ? 1.1 : 2.8), c = Math.cos(w), d = Math.sin(w);
    const len = size * (0.78 + rnd(i + 50, seed) * 0.5), half = len * (blunt ? 0.54 : 0.36), tip = len * (blunt ? 0.42 : 0.6), k = swell(N.x, N.y, N.z, seed, amp) * 0.95;
    const lift = blunt ? 0.008 + rnd(i + 90, seed) * 0.024 : (0.05 + rnd(i + 90, seed) * 0.09) * (casca ? 1.15 : 1);
    massNormal(N, seed, amp, s, flat, M);
    const tone = massLight(gapAt(N.x, N.y, N.z, seed), N.y, contrast, l0, l1) * (0.95 + rnd(i + 130, seed) * 0.1);
    const put = (j: number, along: number, side: number, out: number, f: number) => {
      const o = (i * F + j) * 3, ax = T.x * (c * along - d * side) + B.x * (d * along + c * side) + N.x * (k + out);
      const ay = T.y * (c * along - d * side) + B.y * (d * along + c * side) + N.y * (k + out), az = T.z * (c * along - d * side) + B.z * (d * along + c * side) + N.z * (k + out);
      v[o] = at[0] + ax * r * s[0]; v[o + 1] = at[1] + (ay < 0 ? ay * (1 - flat) : ay) * r * s[1]; v[o + 2] = at[2] + az * r * s[2];
      M.toArray(nor, o);
      sh[i * F + j] = tone * f;
    };
    if (casca) {
      const e = 0.74 + rnd(i + 170, seed) * 0.4;
      [[0, 0], [2, 0], [1, 0], [0, 1], [1, 1], [2, 1]].forEach(([at, right], j) => (at === 0 ? put(j, -len * 0.55, 0, 0.005, e * 0.86) : at === 1 ? put(j, 0, right ? -half : half, lift * 0.4, e * (right ? 0.94 : 1.04)) : put(j, tip, 0, lift, e * 1.12)));
      continue;
    }
    put(0, -len * 0.4, half, 0.01, 0.94);
    put(1, -len * 0.4, -half, 0.01, 0.94);
    put(2, tip, 0, lift, 1.13);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.setAttribute('shade', new THREE.BufferAttribute(sh, 1));
  g.setAttribute('nrm', new THREE.BufferAttribute(nor, 3));
  return g;
}

/**
 * Um tufo de copa: a massa de espuma da maquete. No nível 0 é uma esfera de 80 faces empurrada por ruído em lóbulos
 * (a superfície de couve-flor), com o fundo dos vãos mais escuro e a barriga achatada; no nível 1, a mesma massa em
 * 20 faces; no 2, de 8 a 24. `seed` muda os lóbulos: dois tufos com a mesma semente são iguais.
 * `core` é o miolo da casca de folhas: 20 ou 8 faces, com a normal da massa pronta (`nrm`).
 */
function mass(r: number, at: V3, seed: number, lod: Lod, o: TuftOpts, core = 0): Part {
  const [sx, sy, sz] = o.s ?? [1, 1, 1], amp = o.lobes ?? 0.26, flat = o.flat ?? 0.35, [l0, l1] = o.light ?? [0.78, 1.1];
  const g = lod === 2 ? farBlob(r, seed, !!o.broad, !!o.small) : core === 20 ? new THREE.IcosahedronGeometry(r, casca ? 2 : 0) : core ? new THREE.OctahedronGeometry(r, 0) : blob(r, lod, !!o.small);
  const coarse = g.attributes.position.count <= 24;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(pos.count), nor = core ? new Float32Array(pos.count * 3) : null, dir = new THREE.Vector3(), M = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / r, y = pos.getY(i) / r, z = pos.getZ(i) / r;
    // Dois tamanhos de lóbulo; com 8 faces a massa só ganha um empurrão por vértice (quebra a simetria do octaedro).
    const n = coarse ? noise3(x * 1.9 + 3.1, y * 1.9 + 1.3, z * 1.9 + 5.7, seed) : gapAt(x, y, z, seed);
    // Poucos grupos largos definem o relevo da copa de perto.
    const d = lod === 0 || core ? swell(x, y, z, seed, amp) : 1 + (n - 0.5) * 1.5 * amp;
    const yy = y < 0 ? y * (1 - flat) : y;
    pos.setXYZ(i, x * d * r * sx + at[0], yy * d * r * sy + at[1], z * d * r * sz + at[2]);
    // A distância, preserve a leitura do volume e reduza a granulação entre tufos.
    shade[i] = massLight(n, y, CONTRAST[lod], l0, l1);
    if (nor) massNormal(dir.set(x, y, z).normalize(), seed, amp, [sx, sy, sz], flat, M).toArray(nor, i * 3);
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  if (nor) g.setAttribute('nrm', new THREE.BufferAttribute(nor, 3));
  const part: Part = { geo: g, color: o.color ?? '#fff', tint: o.color ? (o.tint ?? 0) : 1, round: true };
  if (lod === 2 && flat >= 0.45) {
    // A base achatada entra na caixa real, inclusive nas bandejas quase horizontais.
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    BLOB.set(part, [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2,
      (max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2]);
  } else BLOB.set(part, [at[0], at[1], at[2], r * sx, r * sy, r * sz]);
  return part;
}

/** Um tufo de copa: de longe, a massa lisa; na vista de jogo e de perto, o miolo em lóbulos com a casca de folhas (`leafShell`), numa parte só. */
export function tuft(r: number, at: V3, seed: number, lod: Lod, o: TuftOpts = {}): Part {
  if (casca && o.burl) return mass(r * 0.88, at, seed, lod, { ...o, s: [1, 0.94, 1], lobes: 0.3 }, 20);
  if (lod === 2 || o.leaf === 0) return mass(r, at, seed, lod, o);
  if (!casca) return shell(r, at, seed, lod, o);
  const part: Part = { geo: VAZIA, color: o.color ?? '#fff', tint: o.color ? (o.tint ?? 0) : 1 }, bark = casca;
  copa.push(() => {
    casca = bark;
    try {
      part.geo = shell(r, at, seed, lod, o).geo;
    } finally {
      casca = null;
    }
  });
  return part;
}
function shell(r: number, at: V3, seed: number, lod: 0 | 1, o: TuftOpts): Part {
  const small = !!o.small || (lod === 1 && r < MID_BLOB), amp = (o.lobes ?? 0.26) * 0.45;
  const inner = mass(r * (casca ? 0.85 : 0.89), at, seed, lod, { ...o, lobes: amp, light: casca ? (o.light ?? [0.78, 1.1]).map((k) => k * 0.72) as [number, number] : o.light }, !small && (lod === 0 || o.mid) ? 20 : 8);
  const more = ((lod === 0 ? o.leaves : o.mid) ?? 1) * (casca ? (small ? 3.5 : 5) : 1), n = Math.round(LEAVES[lod][small ? 1 : 0] * more);
  const size = ((o.leaf ?? 1) * LEAF_SIZE[lod][small ? 1 : 0]) / Math.sqrt(more);
  const b = leafShell(r, at, seed, n, o.s ?? [1, 1, 1], o.flat ?? 0.35, o.light ?? [0.78, 1.1], amp, CONTRAST[lod], size, o.blunt, casca ? 0.95 : o.low);
  const a = inner.geo.index ? inner.geo.toNonIndexed() : inner.geo, geo = new THREE.BufferGeometry();
  for (const k of ['position', 'shade', 'nrm'] as const) {
    const x = a.attributes[k], y = b.attributes[k], arr = new Float32Array(x.array.length + y.array.length);
    arr.set(x.array as Float32Array);
    arr.set(y.array as Float32Array, x.array.length);
    geo.setAttribute(k, new THREE.BufferAttribute(arr, x.itemSize));
  }
  const part: Part = { geo, color: inner.color, tint: inner.tint };
  BLOB.set(part, BLOB.get(inner)!);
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
    const t = 1 - ((j + 0.5) / all) * (1.35 - up), a = j * 2.39996 + seed + (rnd(j + 12, seed) - 0.5) * 1.25, h = Math.sqrt(Math.max(0, 1 - t * t));
    const sr = r * k * (0.8 + rnd(j, seed) * 0.45), out = 0.73 + rnd(j + 31, seed) * 0.22;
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
  /** O tronco abre em galhos no alto: engrossa sob a forquilha e fecha num ombro, em vez de acabar num corte reto. Só nos níveis 0 e 1. */
  fork?: boolean;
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
  if (lod > 0) {
    r0 *= lod === 2 ? 1.14 : 1.05;
    r1 = Math.max(r1, r0 * (lod === 2 ? 0.62 : 0.48));
  }
  // No nível 2 o tronco é uma reta de dois anéis: com o alargamento inteiro do pé ele viraria uma pirâmide.
  const flare = (o.flare ?? 0.7) * (lod === 2 ? 0.3 : 1), [l0, l1] = o.light ?? [0.78, 1.06], bark = o.bark ?? 0.1;
  const pts = lod === 0 ? curve(path, Math.max(4, path.length * 2 - (o.fork ? 1 : 0))) : lod === 1 ? curve(path, Math.max(2, path.length - 1)) : straight(path, r0 * (1 + flare));
  if (path[0][1] === 0) {
    // Enterra o pé inclinado o suficiente para o anel não ficar suspenso.
    const [x, , z] = pts[0];
    const [x1, y1, z1] = pts[1];
    const run = Math.hypot(x1 - x, z1 - z);
    const drop = r0 * (1 + flare) * run / (Math.hypot(run, y1) || 1);
    // Na encosta, quem anda na rua vê o pé pelo lado de baixo: lá ele desce mais fundo.
    pts[0] = [x, -drop - (casca ? 0.03 : 0.001), z];
  }
  const fork = !!o.fork && lod < 2, body = pts.length - 1;
  if (fork) {
    const e = pts[body], q = pts[body - 1], l = Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]) || 1, k = (r1 * 0.6) / l;
    pts.push([e[0] + (e[0] - q[0]) * k, e[1] + (e[1] - q[1]) * k, e[2] + (e[2] - q[2]) * k]);
  }
  const radius = (u: number): [number, number] => {
    const t = (u * (pts.length - 1)) / body;
    if (t > 1.001) return [r1 * 0.35, r1 * 0.35];
    const r = (r0 + (r1 - r0) * t) * (1 + flare * Math.exp(-t * 9)) * (fork ? 1 + 0.12 * THREE.MathUtils.smoothstep(t, 0.55, 1) : 1);
    return [r, r];
  };
  const y0 = path[0][1], y1 = path[path.length - 1][1];
  if (casca) {
    const rows = Math.min(52, Math.max(8, Math.round((y1 - y0) / (casca === 'anel' ? 0.0066 : 0.0105))));
    return { geo: stem(pts, (u) => radius(u)[0], r0 > 0.012 ? 26 : 16, rows, casca, (y) => l0 + (l1 - l0) * THREE.MathUtils.clamp((y - y0) / (y1 - y0 || 1), 0, 1), r0 * 900), color, round: true, glow: barkCode(casca) };
  }
  const g = sweep(pts, radius, lod === 0 ? 7 : lod === 1 ? 4 : 3, 2, [false, false]);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    if (y0 === 0 && pos.getY(i) < -0.009) pos.setY(i, -0.009);
    const t = THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0 || 1), 0, 1);
    shade[i] = (l0 + (l1 - l0) * t) * (1 + (noise3(pos.getX(i) * 90, pos.getY(i) * 14, pos.getZ(i) * 90, 3) - 0.5) * 2 * bark);
  }
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  return { geo: g, color, round: lod < 2 };
}

export interface LimbOpts {
  /** Quanto o meio do galho é levantado (só nos galhos de um trecho). */
  sag?: number;
  sides?: number;
  tint?: number;
  grad?: [number, number, number, number];
}

/**
 * Galho dos níveis 0 e 1, por um ou mais pontos depois da origem `a` (cotovelos entram no mesmo corpo, sem emenda). Ele
 * NASCE DENTRO do tronco: começa abaixo de `a`, sobe com o fuste e só então se afasta, mais grosso na base (o colar do
 * galho). Encostado na ponta do tronco ele lia como vareta enfiada num cano.
 */
export function limb(a: V3, to: V3 | V3[], r0: number, r1: number, color: Col, lod: Lod, o: LimbOpts = {}): Part {
  const ends = (Array.isArray(to[0]) ? to : [to]) as V3[], b = ends[0];
  const out = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, k = Math.min(0.5, (r0 * 0.7) / out);
  const base: V3 = [a[0] + (b[0] - a[0]) * k * 0.3, Math.max(0, a[1] - r0 * (lod === 0 ? 2.6 : 1.6)), a[2] + (b[2] - a[2]) * k * 0.3];
  const pts: V3[] = lod > 0 ? [base, ...ends] : [
    base, [a[0] + (b[0] - a[0]) * k, a[1] - r0 * 0.1, a[2] + (b[2] - a[2]) * k],
    ...(ends.length > 1 ? ends : [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (o.sag ?? 0.012), (a[2] + b[2]) / 2] as V3, b]),
  ];
  // Só o braço grosso paga a curva inteira: no fino, os pontos já bastam.
  const path = lod === 0 && r0 > 0.0105 ? (ends.length > 1 ? curve(pts, 6) : r0 > 0.0152 ? curve(pts, 4) : pts) : pts;
  const radius = (t: number) => (r0 + (r1 - r0) * t) * (t === 0 ? 0.85 : 1 + 0.42 * Math.exp(-t * 4.5)) * (t > 0.99 ? 0.3 : 1);
  if (casca && !o.tint) {
    const [g0, g1, ga, gb] = o.grad ?? [1, 1, 0, 1];
    return { geo: stem(path, radius, r0 > 0.01 ? 14 : 8, r0 > 0.01 ? 12 : 7, casca, (y) => g0 + (g1 - g0) * THREE.MathUtils.clamp((y - ga) / (gb - ga || 1), 0, 1), a[0] * 700 + b[2] * 900), color, round: true, glow: barkCode(casca) };
  }
  const g = sweep(path, (t) => { const r = radius(t); return [r, r]; }, lod === 0 ? (o.sides ?? 5) : 3, 2, [false, false]);
  return { geo: g, color, tint: o.tint, grad: o.grad, round: lod === 0 };
}

/** O galho das espécies que têm o seu próprio (palmeira), com a casca da rua: afina um pouco nas duas pontas, para a borda não aparecer no cotovelo. Nulo fora do passeio. */
export const rind = (path: V3[], r0: number, r1: number, color: Col, light: (y: number) => number): Part | null =>
  (casca ? { geo: stem(path, (t) => (r0 + (r1 - r0) * t) * Math.min(1, 0.8 + t * 1.6, 0.6 + (1 - t) * 8), 12, Math.min(36, Math.ceil(path.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]) : 0), 0) / 0.0066)), casca, light, path[path.length - 1][0] * 900), color, round: true, glow: barkCode(casca) } : null);

/** Galho comum: o `limb` de perto; no nível 2 só ficam os braços estruturais, em haste reta, se houver espaço no orçamento. */
export function bough(a: V3, b: V3 | V3[], r0: number, r1: number, color: Col, lod: Lod, sag = 0.012): Part | null {
  if (lod < 2) return limb(a, b, r0, r1, color, lod, { sag });
  const ends = (Array.isArray(b[0]) ? b : [b]) as V3[], e = ends[ends.length - 1];
  const length = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
  if (r0 < 0.007 || length < 0.065) return null;
  const part: Part = { geo: sweep([a, e], (t) => { const r = (r0 + (r1 - r0) * t) * (t > 0.99 ? 0.3 : 1); return [r, r]; }, 3, 2, [false, false]), color };
  FAR_BOUGH.set(part, r0 * length);
  return part;
}

/** Raízes à vista no pé (só no nível 0): `n` cordões curtos que descem do tronco e somem no chão. */
export function roots(n: number, r: number, reach: number, color: Col, lod: Lod, seed = 1): Part[] {
  if (lod !== 0) return [];
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + rnd(i, seed) * 0.9, len = reach * (0.75 + rnd(i + 9, seed) * 0.5);
    // O alto do cordão começa fino e dentro do tronco: a raiz sai da casca aos poucos, sem ponta cortada à mostra.
    const p: V3[] = [[Math.cos(a) * r * 0.42, r * 2.6, Math.sin(a) * r * 0.42], [Math.cos(a) * len * 0.5, r * (casca ? 0.42 : 0.75), Math.sin(a) * len * 0.5], [Math.cos(a) * len, casca ? -0.012 : -0.004, Math.sin(a) * len]];
    // De perto a raiz alarga aos poucos e entra na terra.
    if (casca) return { geo: stem(p, (t) => r * (0.62 - 0.45 * t) * Math.min(1, 0.4 + t * 3), 10, 12, casca === 'anel' ? 'sulco' : casca, (y) => 0.72 + Math.min(0.3, y * 9), i + seed), color, round: true, glow: barkCode(casca) };
    return { geo: sweep(p, (t) => { const w = r * (t < 0.25 ? 0.26 : t < 0.75 ? 0.52 : 0.2); return [w, w]; }, 3, 2, [false, false]), color, round: true };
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

/**
 * Um andar de ramos de conífera: cada ramo é uma lâmina própria, com nervura no alto, as duas metades caindo para os lados e a borda em
 * raminhos que apontam para fora; a ponta pende. Entre um ramo e outro sobra o vão escuro até o tronco (`core`). Nível 0: 7 ramos de
 * 12 faces; nível 1: 6 de 4; nível 2: um cone de barra em estrela, 6 faces, no mesmo lugar.
 */
export function whorl(r: number, h: number, y: number, lod: Lod, o: SkirtOpts = {}, x = 0, z = 0): Part {
  const [l0, l1] = o.light ?? [0.74, 1.08], droop = (o.droop ?? 0.2) * h, turn = o.turn ?? 0, star = o.star ?? 0.26;
  const v: number[] = [], sh: number[] = [];
  const face = (a: V3, b: V3, c: V3, fa: number, fb: number, fc: number) => {
    // Virada sempre para cima e para fora: a mata é vista do alto.
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny >= 0) (v.push(...a, ...b, ...c), sh.push(fa, fb, fc));
    else (v.push(...a, ...c, ...b), sh.push(fa, fc, fb));
  };
  if (lod === 2) {
    const n = 6, top: V3 = [x, y + h, z];
    const hem = Array.from({ length: n }, (_, i): V3 => { const a = (i / n) * Math.PI * 2 + turn, k = r * (i % 2 ? 0.66 : 0.98); return [x + Math.cos(a) * k, y - (i % 2 ? 0 : droop), z + Math.sin(a) * k]; });
    hem.forEach((p, i) => face(top, p, hem[(i + 1) % n], l1 * 0.94, i % 2 ? l0 : l0 * 1.16, i % 2 ? l0 * 1.16 : l0));
  } else {
    const n = lod === 0 ? 7 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + turn + (rnd(i, r * 90 + y * 7) - 0.5) * 0.34, c = Math.cos(a), s = Math.sin(a);
      const len = r * (1.06 - star * rnd(i + 5, r * 60 + y * 11) * 0.9), dip = droop * (0.8 + rnd(i + 11, y * 31) * 0.5), w = r * (lod === 0 ? 1 : 1.12);
      // `t` anda do tronco (0) à ponta (1); `e` é a distância da nervura, e a lâmina cai com ela.
      const P = (t: number, e = 0): V3 => {
        const d = r * 0.05 + (len - r * 0.05) * t;
        return [x + c * d - s * e * w, y + h * 0.56 * (1 - t) ** 1.15 - dip * t * t - Math.abs(e) * w * 0.62, z + s * d + c * e * w];
      };
      const f = (t: number, k = 1) => (l0 + (l1 - l0) * t ** 0.8) * (0.7 + 0.42 * t) * k;
      for (const g of [1, -1]) {
        if (lod === 1) {
          face(P(0), P(0.6, g * 0.27), P(0.55), f(0), f(0.62, 0.9), f(0.55));
          face(P(0.55), P(0.6, g * 0.27), P(1), f(0.55), f(0.62, 0.9), f(1));
          continue;
        }
        const A = P(0), B = P(0.4), C = P(0.7), T = P(1), e1 = P(0.6, g * 0.29), n1 = P(0.55, g * 0.13), e2 = P(0.88, g * 0.17), n2 = P(0.8, g * 0.06);
        face(A, e1, B, f(0), f(0.7, 0.98), f(0.4));
        face(B, e1, n1, f(0.4), f(0.7, 0.98), f(0.45, 0.8));
        face(B, n1, C, f(0.4), f(0.45, 0.8), f(0.7));
        face(C, n1, e2, f(0.7), f(0.45, 0.8), f(0.95, 0.98));
        face(C, e2, n2, f(0.7), f(0.95, 0.98), f(0.7, 0.82));
        face(C, n2, T, f(0.7), f(0.7, 0.82), f(1, 1.06));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(sh), 1));
  return { geo: g, color: o.color ?? '#fff', tint: o.color ? (o.tint ?? 0) : 1 };
}

/** Miolo escuro da conífera: o cone estreito que fecha o vão entre os ramos (no nível 2 as saias já fecham). */
export function core(r: number, y0: number, y1: number, lod: Lod): Part | null {
  if (lod === 2) return null;
  return { geo: new THREE.ConeGeometry(r, y1 - y0, lod === 0 ? 6 : 4, 1, true).translate(0, (y0 + y1) / 2, 0), color: '#fff', tint: 1, grad: [0.42, 0.7, y0, y1] };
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
  if (lod === 2 && geo === 'sugarmaple') {
    return parts(
      bole([[0, 0, 0], [0.005, 0.232, 0]], 0.024, 0.012, trunk, lod, { flare: 0.8 }),
      tuft(0.105, [0, 0.239, 0], 161, lod, { s: [1, 1.14, 1], flat: 0.22, light: [0.6, 1.08] }),
      tuft(0.082, [0.006, 0.318, 0.004], 162, lod, { s: [1.1, 0.95, 1.1], color: '#d8452c', tint: 0.3, light: [0.8, 1.24] }),
      tuft(0.05, [-0.07, 0.29, 0.03], 163, lod, { s: [1.1, 0.8, 1.1], color: '#e2702c', tint: 0.3 }),
    );
  }
  const list = folhosa(geo, trunk, lod) ?? florida(geo, trunk, lod) ?? conifera(geo, trunk, lod) ?? palmeira(geo, trunk, lod);
  if (!list || lod !== 2) return list;
  // O olmo e o pinheiro-branco já chegam simplificados. Cada vara do salgueiro guarda seu penacho.
  const volumes = list.filter((p) => !FAR_BOUGH.has(p));
  const out = geo === 'whitepine' || geo === 'pollard' || geo === 'elm' || geo === 'oldelm' ? volumes : lean(volumes);
  if (geo === 'conifer' || geo === 'spire' || geo === 'arolla') {
    // A primeira saia nunca chega ao chão nestas espécies.
    out.push(bole([[0, 0, 0], [0, 0.16, 0]], geo === 'arolla' ? 0.024 : 0.016, 0.008, trunk, lod));
  }
  const faces = (p: Part) => (p.geo.index?.count ?? p.geo.attributes.position.count) / 3;
  // Um galho só, o mais grosso: três por árvore custavam 8% dos triângulos do mapa inteiro de 300 peças, a uma distância em que não se veem.
  // O olmo é o único que se reconhece pela forquilha: fica com os dois.
  let room = Math.min(geo === 'elm' || geo === 'oldelm' ? 12 : 6, 110 - out.reduce((n, p) => n + faces(p), 0));
  const branches = list.filter((p) => FAR_BOUGH.has(p)).sort((a, b) => FAR_BOUGH.get(b)! - FAR_BOUGH.get(a)!);
  for (const branch of branches) {
    const cost = faces(branch);
    if (cost > room) break;
    out.push(branch);
    room -= cost;
  }
  return out;
}

/**
 * A árvore da mata dentro do desenho de uma construção (o cipreste do aprisco, os abetos do túnel): a mesma forma de `miniTree`, com a copa
 * em cor fixa, `h` de altura, o pé em `at` e `girth` de corpo. Kit novo que leva uma árvore usa esta: a desenhada à parte fica para trás quando a mata melhora.
 */
export function plantada(geo: TreeGeo, lod: Lod, [x, y, z]: V3, h: number, leaf: Col, trunk: Col, turn = 0, girth = 1): Part[] {
  const list = miniTree(geo, trunk, lod) ?? [];
  const top = Math.max(...list.map(({ geo: g }) => (g.computeBoundingBox(), g.boundingBox!.max.y))), k = h / top, c = Math.cos(turn), s = Math.sin(turn);
  return list.map((p) => {
    const g = p.geo.rotateY(turn).scale(k * girth, k, k * girth).translate(x, y, z), n = g.attributes.nrm as THREE.BufferAttribute | undefined;
    // A normal pronta das folhas é um atributo comum: o giro da malha não a leva.
    if (n) for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * c + n.getZ(i) * s, n.getY(i), n.getZ(i) * c - n.getX(i) * s);
    return { ...p, geo: g, color: p.tint && p.color === '#fff' ? leaf : p.color, tint: 0, grad: p.grad && [p.grad[0], p.grad[1], p.grad[2] * k + y, p.grad[3] * k + y] };
  });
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
      out.push(tuft(1, c, 5 + n * 7, 2, { s, lobes: 0, flat: 0, ...(tinted ? {} : { color: p0.color, tint: p0.tint }) }));
    });
  }
  return out;
}

/** A árvore de perto com a casca de quem anda na rua (`kits/casca.ts`). As cintas do mapa (risca da bétula, anel da palmeira) saem: a casca já as tem. */
export function* streetTree(geo: TreeGeo, trunk: Col): Generator<void, Part[] | null> {
  casca = barkOf(geo);
  let parts: Part[] | null, todo: (() => void)[];
  try {
    // O nó da oliveira também: o relevo do tronco já o conta, e a bola inteira ali lia como abóbora.
    parts = miniTree(geo, trunk, 0)?.filter((p) => p.geo.type !== 'CylinderGeometry' && !(casca === 'sulco' && p.geo.type === 'IcosahedronGeometry' && !p.tint && !p.geo.attributes.shade)) ?? null;
    const code = barkCode('lisa'), wood = new Set(parts?.filter((p) => p.glow).map((p) => p.color));
    // O calo da forquilha e o nó são massas na cor do tronco: casca de cicatriz, sem sulco (a volta da bola juntaria os sulcos nos polos).
    for (const p of parts ?? []) if (!p.tint && !p.glow && wood.has(p.color)) p.glow = code;
  } finally {
    todo = copa;
    copa = [];
    casca = null;
  }
  for (const draw of todo) {
    yield;
    draw();
  }
  return parts;
}
