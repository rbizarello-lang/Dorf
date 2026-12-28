import * as THREE from 'three/webgpu';
import { mulberry32 } from '../../core/rng';
import type { EggKit } from '../../core/eggs';
import type { Prims } from './inverno';
import { tuft } from './arvore';
import { curve, lathe, sculpt, sweep, tube, wedge, type SPart, type V3 } from './escultura';

// As árvores anciãs: o segredo de mata de cada paisagem (onda 4 do estudo de vegetação, `docs/propostas/vegetacao/`).
// Quando a mata de quem joga cresce, nasce no coração dela uma árvore monumental, esculpida, uma por partida. É um só
// gerador (`anciaParts`) com uma especificação por espécie: tronco sobre raízes, galhos grossos à vista, copa em massas
// com a casca de folhas da mata (`tuft`; a cor da instância a tinge) ou galhos nus. Nada de esfera lisa sobre um cilindro. As
// que têm copa usam o material das copas (`ANCIA_LEAF`); o freixo nu fica no das normais suaves (`SCULPTED`, kits/segredos.ts). Convenções do lib: chão em
// y = 0, a frente do kit é +x (a boca do oco, o banco aberto). As primitivas vêm do lib.ts por injeção (`Prims`).

type Col = THREE.ColorRepresentation;

/** As oito árvores anciãs (a cerejeira milenar do Oriente é de `kits/achados.ts`). */
export const ANCIA_KITS = ['tilia-ancia', 'sicomoro-ancia', 'jequitiba-ancia', 'freixo-ancia', 'larico-ancia', 'oliveira-ancia', 'carvalho-ancia', 'cinar-ancia'] as const satisfies readonly EggKit[];
type AnciaKit = (typeof ANCIA_KITS)[number];

/** O material da copa de cada anciã (`Lib.material`): a que perde ou muda a folha segue a estação; a perene, só a neve. */
export const ANCIA_LEAF: Partial<Record<AnciaKit, 'foliage' | 'evergreen'>> = {
  'tilia-ancia': 'foliage', 'jequitiba-ancia': 'foliage', 'larico-ancia': 'foliage', 'carvalho-ancia': 'foliage', 'cinar-ancia': 'foliage',
  'sicomoro-ancia': 'evergreen', 'oliveira-ancia': 'evergreen',
};

const TAU = Math.PI * 2;

interface AnciaSpec {
  seed: number;
  bark: Col;
  /** O oco e a sombra da fenda. */
  dark: Col;
  trunk: {
    h: number; r0: number; r1: number;
    /** Quanto o pé alarga (0 = reto). */
    flare: number;
    /** Oval: a seção é mais larga que alta por esse tanto. */
    oval?: number;
    /** Tronco que anda de lado e ondula. */
    lean?: [number, number];
    wob?: number;
    /** Tronco de várias pernas que se torcem e se juntam no alto (oliveira). */
    legs?: number;
    twist?: number;
    /** Aspereza da casca (deslocamento dos vértices). */
    rough: number;
  };
  /** Oco aberto na frente (+x). */
  hollow?: boolean;
  /** Manchas claras de casca que cai (plátano). */
  patches?: { n: number; color: Col };
  roots?: { n: number; reach: number; r: number };
  /** Sapopemas: raízes tabulares, finas e altas. */
  fins?: { n: number; reach: number; h: number };
  limbs: {
    n: number; len: number; rise: number; droop: number; r: number;
    /** Níveis de galhos filhos (0 = só os grossos). */
    sub: number;
    /** Altura da saída dos galhos no tronco, em fração (de, até). */
    at: [number, number];
    /** O galho encurta com a altura (0 a 1). */
    taper?: number;
  };
  /** Copa em massas: `R` é o raio da massa, `sy` o achatamento, `lift` quanto sobe do galho (em R), `along` as frações do galho com massa. */
  crown?: { R: number; sy: number; lift: number; sat: number; inner: number; along: number[]; k: [number, number]; /** Quantas folhas a mais na casca (padrão 1,02). */ leaves?: number };
  /** Gravetos por ponta de galho (árvore nua). */
  twigs?: number;
  snow?: boolean;
  ravens?: number;
  extras?: (P: Prims) => SPart[];
}

// ---------------------------------------------------------------- peças soltas das espécies

const rockAt = (P: Prims, x: number, z: number, r: number, c: Col, seed: number): SPart => ({
  geo: P.jitter(P.ico(1, 1).scale(r * 1.25, r * 0.7, r).rotateY(seed).translate(x, r * 0.3, z), r * 0.13, seed + 5), color: c, soft: 62, grad: [0.78, 1.08, 0, r],
});

/** Muro de pedra seca em arco, atrás da árvore (restanque da Provença, muro de divisa da Nova Inglaterra, terraço dos Alpes). */
const dryWall = (P: Prims, r0: number, a0: number, a1: number, h: number, c: Col): SPart[] => {
  const parts: SPart[] = [{ geo: wedge([[r0, -0.006], [r0, h], [r0 + 0.022, h], [r0 + 0.022, -0.006]], 14, a0, a1), color: c, soft: 58, grad: [0.76, 1.1, 0, h] }];
  // Pedras maiores na crista do muro, para ele não ler como parede lisa.
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / n, d = r0 + 0.011;
    parts.push({ geo: P.jitter(P.ico(1, 0).scale(0.014, 0.0085, 0.011).rotateY(-a).translate(Math.cos(a) * d, h + 0.002, Math.sin(a) * d), 0.0012, i + 11), color: ['#8d8b82', '#a29f94', '#7c7a73'][i % 3], soft: 62 });
  }
  return parts;
};

/**
 * Banco em volta do tronco: cinco lances de duas tábuas, com o vão entre elas, sobre pés, e o sexto lado aberto para a frente. `r` é a
 * distância do tronco ao meio do lance. Fino e na altura do joelho do aldeão, que se senta nele: largo e maciço, ele lia como um disco
 * de madeira atravessado pelas raízes (o Roger não reconheceu o que era, 28/12/2026).
 */
const treeBench = (P: Prims, r: number): SPart[] => {
  const parts: SPart[] = [], seat = 0.0095, side = Math.tan(Math.PI / 6);
  for (let k = 1; k < 6; k++) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY((-k * TAU) / 6);
    for (const [d, c] of [[-0.0027, '#8f6a42'], [0.0027, '#9c764c']] as const) {
      parts.push({ geo: turn(P.box(0.0042, 0.0018, 2 * (r + d) * side - 0.002, r + d, seat)), color: c, grad: [0.9, 1.08, seat, seat + 0.0018] });
    }
    for (const z of [-0.72, 0.72]) parts.push({ geo: turn(P.box(0.0072, seat + 0.004, 0.0022, r, -0.004, z * r * side)), color: '#5f452c', grad: [0.7, 1, 0, seat] });
  }
  return parts;
};

/** Mesa de oferendas de pedra com uma jarra, à frente do tronco (o sicômoro de Hátor). */
const offering = (P: Prims, x: number): SPart[] => [
  { geo: P.box(0.05, 0.016, 0.036, x, 0), color: '#d2bc8c', grad: [0.82, 1.06, 0, 0.016] },
  { geo: P.box(0.04, 0.008, 0.028, x, 0.016), color: '#c2a878' },
  { geo: lathe([[0.004, 0.024], [0.0085, 0.03], [0.0095, 0.04], [0.006, 0.05], [0.0042, 0.054], [0.0055, 0.058]], 8, x - 0.004, 0.004), color: '#a8663a', soft: 70 },
  { geo: lathe([[0.003, 0.024], [0.006, 0.027], [0.0065, 0.034], [0.003, 0.037]], 7, x + 0.012, -0.007), color: '#c28a52', soft: 70 },
];

/** Cocho de pedra com a água e o bico de bica (a fonte ao pé do plátano). */
const trough = (P: Prims, x: number): SPart[] => [
  { geo: lathe([[0.03, -0.004], [0.03, 0.02], [0.022, 0.02], [0.022, 0.006], [0, 0.006]], 12, x, 0).scale(1.35, 1, 0.8), color: '#a29d90', soft: 55, grad: [0.78, 1.08, 0, 0.02] },
  { geo: lathe([[0.021, 0.0135], [0, 0.0135]], 12, x, 0).scale(1.3, 1, 0.76), color: '#6fb2c0', glow: 0.1 },
  { geo: P.box(0.012, 0.03, 0.014, x - 0.042, 0), color: '#a29d90', grad: [0.8, 1.06, 0, 0.03] },
  { geo: P.box(0.016, 0.004, 0.006, x - 0.034, 0.024), color: '#7c776c' },
];

/** Tigela de leite ao pé do freixo: a oferenda à árvore guardiã da fazenda. */
const milkBowl = (P: Prims, x: number): SPart[] => [
  { geo: P.jitter(P.ico(1, 1).scale(0.026, 0.011, 0.022).translate(x, 0.005, 0.01), 0.002, 77), color: '#8a8f94', soft: 60, grad: [0.78, 1.08, 0, 0.016] },
  { geo: lathe([[0.004, 0.012], [0.008, 0.0165], [0.0105, 0.026], [0.0075, 0.028], [0.0055, 0.0185], [0, 0.0175]], 8, x + 0.002, 0.01), color: '#7a5636', soft: 60 },
  { geo: lathe([[0.0066, 0.0222], [0, 0.0222]], 8, x + 0.002, 0.01), color: '#f4f2ea', glow: 0.05 },
];

// ---------------------------------------------------------------- as especificações

const SPECS: Record<AnciaKit, AnciaSpec> = {
  // Holanda: a tília da vila (dorpslinde): tronco grosso e oco, copa podada, larga e cheia, e o banco em volta.
  'tilia-ancia': {
    seed: 11, bark: '#5d4a3b', dark: '#1f1712',
    trunk: { h: 0.15, r0: 0.04, r1: 0.031, flare: 0.5, wob: 0.003, rough: 0.0032 },
    hollow: true,
    roots: { n: 6, reach: 0.026, r: 0.014 },
    limbs: { n: 8, len: 0.125, rise: 0.62, droop: 0.12, r: 0.0165, sub: 1, at: [0.9, 1], taper: 0 },
    crown: { R: 0.062, sy: 0.74, lift: 0.3, sat: 0.7, inner: 5, along: [0.7, 1], k: [0.84, 1.1] },
    extras: (P) => [...treeBench(P, 0.092), rockAt(P, 0.112, -0.075, 0.009, '#8d8b82', 2)],
  },
  // Egito: o sicômoro de Hátor (Ficus sycomorus): tronco curto e largo, raízes à vista, copa enorme e baixa. O tronco
  // fica alto o bastante para aparecer sob a copa: mais baixo, de longe a árvore virava um monte verde no chão.
  'sicomoro-ancia': {
    seed: 23, bark: '#8a6a4a', dark: '#2a1c12',
    trunk: { h: 0.135, r0: 0.056, r1: 0.046, flare: 0.75, oval: 0.12, wob: 0.004, rough: 0.0042 },
    roots: { n: 7, reach: 0.085, r: 0.017 },
    limbs: { n: 8, len: 0.17, rise: 0.3, droop: 0.04, r: 0.0185, sub: 1, at: [0.9, 1] },
    crown: { R: 0.08, sy: 0.44, lift: 0.28, sat: 0.8, inner: 4, along: [0.65, 1], k: [0.82, 1.1] },
    extras: (P) => offering(P, 0.14),
  },
  // Brasil: o jequitibá-rosa: fuste altíssimo e reto sobre sapopemas, copa em guarda-chuva acima da mata.
  'jequitiba-ancia': {
    seed: 37, bark: '#7b6a58', dark: '#2a2018',
    trunk: { h: 0.46, r0: 0.036, r1: 0.025, flare: 0.35, wob: 0.0025, lean: [0.012, -0.008], rough: 0.0028 },
    fins: { n: 6, reach: 0.085, h: 0.11 },
    roots: { n: 4, reach: 0.05, r: 0.01 },
    limbs: { n: 7, len: 0.13, rise: 0.55, droop: 0.06, r: 0.0105, sub: 1, at: [0.9, 1], taper: 0 },
    crown: { R: 0.086, sy: 0.42, lift: 0.3, sat: 0.7, inner: 5, along: [0.7, 1], k: [0.8, 1.08] },
    extras: (P) => [rockAt(P, 0.09, 0.09, 0.011, '#7c7a73', 3), rockAt(P, -0.1, 0.06, 0.008, '#8d8b82', 5)],
  },
  // Inverno: o freixo da fazenda (o tuntre, a árvore guardiã): tronco nodoso e torcido, galhos nus, neve e corvos.
  'freixo-ancia': {
    seed: 41, bark: '#6b6760', dark: '#25221f',
    trunk: { h: 0.2, r0: 0.04, r1: 0.027, flare: 0.5, wob: 0.008, lean: [0.012, 0.006], rough: 0.0055 },
    roots: { n: 5, reach: 0.05, r: 0.0135 },
    limbs: { n: 6, len: 0.21, rise: 0.78, droop: 0.12, r: 0.0145, sub: 2, at: [0.78, 1], taper: 0 },
    twigs: 2, snow: true, ravens: 3,
    extras: (P) => milkBowl(P, 0.085),
  },
  // Alpes: o lariço milenar: tronco enorme de casca fendida, galhos baixos e caídos e a copa rala e alta.
  'larico-ancia': {
    seed: 53, bark: '#6e5238', dark: '#241a12',
    trunk: { h: 0.52, r0: 0.046, r1: 0.019, flare: 0.45, wob: 0.003, rough: 0.0062 },
    roots: { n: 6, reach: 0.06, r: 0.013 },
    limbs: { n: 13, len: 0.13, rise: 0.08, droop: 0.16, r: 0.0085, sub: 0, at: [0.4, 0.97], taper: 0.55 },
    crown: { R: 0.03, sy: 0.5, lift: 0.1, sat: 0.55, inner: 1, along: [0.55, 1], k: [0.82, 1.12] },
    extras: (P) => [...dryWall(P, 0.17, 2.4, 4.3, 0.026, '#908d84'), rockAt(P, 0.08, 0.07, 0.012, '#8d8b82', 7)],
  },
  // Provença: a oliveira milenar: tronco largo, oco e retorcido em várias pernas, copa prateada e baixa.
  'oliveira-ancia': {
    seed: 67, bark: '#7a6a58', dark: '#1e1712',
    trunk: { h: 0.11, r0: 0.05, r1: 0.04, flare: 0.3, legs: 4, twist: 2.6, rough: 0.004 },
    roots: { n: 6, reach: 0.04, r: 0.012 },
    limbs: { n: 7, len: 0.13, rise: 0.55, droop: 0.1, r: 0.0125, sub: 1, at: [0.92, 1] },
    crown: { R: 0.058, sy: 0.55, lift: 0.28, sat: 0.7, inner: 4, along: [0.7, 1], k: [0.84, 1.1] },
    extras: (P) => dryWall(P, 0.15, 3.3, 5.5, 0.028, '#a8a496'),
  },
  // Nova Inglaterra: o Charter Oak de Hartford: carvalho-branco enorme, de galhos horizontais e copa larga, com o oco.
  'carvalho-ancia': {
    seed: 79, bark: '#5a4a3c', dark: '#1d1611',
    trunk: { h: 0.14, r0: 0.058, r1: 0.046, flare: 0.45, wob: 0.003, rough: 0.0042 },
    hollow: true,
    roots: { n: 7, reach: 0.06, r: 0.017 },
    limbs: { n: 8, len: 0.19, rise: 0.2, droop: 0.04, r: 0.0205, sub: 1, at: [0.9, 1] },
    crown: { R: 0.078, sy: 0.6, lift: 0.3, sat: 0.8, inner: 4, along: [0.55, 1], k: [0.82, 1.1] },
    extras: (P) => [...dryWall(P, 0.2, 3.6, 5.5, 0.026, '#8f8d86'), { geo: P.box(0.012, 0.03, 0.04, 0.115, 0), color: '#8d8b82', grad: [0.8, 1.06, 0, 0.03] }, { geo: P.box(0.003, 0.018, 0.028, 0.1225, 0.008), color: '#c9a64a' }],
  },
  // Capadócia: o plátano milenar (çınar): tronco colossal e oco de casca em manchas, copa larga, com o cocho de água ao pé.
  'cinar-ancia': {
    seed: 97, bark: '#8a8070', dark: '#211a14',
    trunk: { h: 0.12, r0: 0.072, r1: 0.056, flare: 0.3, oval: 0.08, wob: 0.003, rough: 0.0038 },
    hollow: true,
    patches: { n: 7, color: '#cdc4aa' },
    roots: { n: 7, reach: 0.06, r: 0.02 },
    limbs: { n: 7, len: 0.18, rise: 0.38, droop: 0.05, r: 0.0235, sub: 1, at: [0.9, 1] },
    crown: { R: 0.08, sy: 0.58, lift: 0.28, sat: 0.7, inner: 4, along: [0.6, 1], k: [0.84, 1.1] },
    extras: (P) => trough(P, 0.16),
  },
};

// ---------------------------------------------------------------- o gerador

function anciaParts(P: Prims, S: AnciaSpec): SPart[] {
  const r = mulberry32(S.seed);
  const T = S.trunk, parts: SPart[] = [];
  const wood = (geo: THREE.BufferGeometry, soft = 62, y1 = T.h * 1.7): SPart => ({ geo, color: S.bark, soft, grad: [0.72, 1.1, -0.01, y1] });
  // Raio do tronco na fração `t` da altura: afina com a altura e alarga no pé.
  const rad = (t: number) => (T.r1 + (T.r0 - T.r1) * (1 - t) ** 1.4) * (1 + T.flare * Math.max(0, 1 - t / 0.16) ** 2);
  const lean = T.lean ?? [0, 0], wob = T.wob ?? 0;
  const center = (t: number): V3 => [lean[0] * t * t + wob * Math.sin(t * 5.1 + S.seed) * t, -0.012 + (T.h + 0.012) * t, lean[1] * t * t + wob * Math.cos(t * 4.3 + S.seed) * t];
  const top = center(1);

  // O tronco: um só, ou várias pernas que se torcem e se juntam no alto.
  if (T.legs) {
    for (let i = 0; i < T.legs; i++) {
      const a = (i / T.legs) * TAU + 0.4;
      const path: V3[] = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6, ang = a + (T.twist ?? 1.2) * t, rr = T.r0 * 0.58 * (1 - 0.82 * t);
        const c = center(t);
        path.push([c[0] + Math.cos(ang) * rr, c[1], c[2] + Math.sin(ang) * rr]);
      }
      parts.push(wood(P.jitter(sweep(curve(path, 12), (t) => [rad(t) * 0.6 + 0.003, rad(t) * 0.52 + 0.003], 9, 2.2), T.rough, S.seed + i), 62));
    }
    parts.push({ geo: P.cyl(T.r0 * 0.42, T.r0 * 0.5, T.h * 0.62, 8, 0, 0.0), color: S.dark });
    parts.push(wood(P.jitter(P.ico(1, 1).scale(T.r1 * 1.15, T.r1 * 0.55, T.r1 * 1.15).translate(top[0], top[1] - 0.004, top[2]), T.rough, S.seed + 9), 70));
  } else {
    const ctrl: V3[] = [];
    for (let k = 0; k <= 6; k++) ctrl.push(center(k / 6));
    const ov = T.oval ?? 0;
    parts.push(wood(P.jitter(sweep(curve(ctrl, 12), (t) => { const w = rad(t); return [w * (1 + ov), w]; }, 11, 2.2), T.rough, S.seed), 66));
  }

  // O oco, aberto na frente: a mancha escura com os lábios de casca em volta.
  if (S.hollow) {
    const w = rad(0.22), y0 = T.h * 0.3, hy = T.h * 0.25, hz = Math.max(0.011, w * 0.3);
    parts.push({ geo: P.jitter(P.ico(1, 1).scale(0.0075, hy, hz).translate(w * 0.93, y0, 0), 0.0012, S.seed + 3), color: S.dark, soft: 70 });
    for (const sg of [-1, 1]) parts.push(wood(tube(curve([[w * 0.96, y0 - hy * 0.95, sg * hz * 0.8], [w * 1.02, y0 - hy * 0.3, sg * hz * 1.12], [w * 1.02, y0 + hy * 0.5, sg * hz * 1.05], [w * 0.95, y0 + hy * 1.0, sg * hz * 0.6]], 6), 0.0058, 0.0036, 5), 62));
  }

  // Manchas claras de casca que cai.
  if (S.patches) {
    for (let i = 0; i < S.patches.n; i++) {
      const a = r() * TAU, t = 0.25 + r() * 0.65, w = rad(t), c = center(t);
      parts.push({ geo: P.ico(1, 1).scale(0.0032, T.h * (0.06 + r() * 0.08), T.h * (0.07 + r() * 0.09)).translate(w * 0.98, 0, 0).rotateY(-a).translate(c[0], c[1], c[2]), color: S.patches.color, soft: 70 });
    }
  }

  // Raízes à mostra: arcos que saem do pé e afundam no chão.
  if (S.roots) {
    const R = S.roots;
    for (let i = 0; i < R.n; i++) {
      const a = (i / R.n) * TAU + (r() - 0.5) * 0.5, c = Math.cos(a), sn = Math.sin(a), reach = R.reach * (0.8 + 0.4 * r());
      const p: V3[] = [[c * T.r0 * 0.45, T.h * 0.14, sn * T.r0 * 0.45], [c * (T.r0 + reach * 0.45), T.h * 0.05 + R.r * 0.6, sn * (T.r0 + reach * 0.45)], [c * (T.r0 + reach), -0.012, sn * (T.r0 + reach)]];
      parts.push(wood(P.jitter(tube(curve(p, 4), R.r, R.r * 0.3, 6), T.rough * 0.6, S.seed + 30 + i), 62, T.h * 0.6));
    }
  }

  // Sapopemas: lâminas de raiz que sobem pelo fuste, finas e altas.
  if (S.fins) {
    const F = S.fins;
    for (let i = 0; i < F.n; i++) {
      const a = (i / F.n) * TAU + 0.3 + (r() - 0.5) * 0.3, c = Math.cos(a), sn = Math.sin(a), reach = F.reach * (0.8 + 0.4 * r());
      const p: V3[] = [[c * T.r0 * 0.6, F.h * 0.55, sn * T.r0 * 0.6], [c * (T.r0 + reach * 0.5), F.h * 0.22, sn * (T.r0 + reach * 0.5)], [c * (T.r0 + reach), 0.002, sn * (T.r0 + reach)]];
      parts.push(wood(sweep(curve(p, 6), (t) => [0.0034, F.h * 0.5 * (1 - 0.92 * t) + 0.004], 4, 2.2), 55, F.h));
    }
  }

  // Os galhos: grossos, em curva, com filhos; cada ponta fica anotada para a copa ou os gravetos.
  const L = S.limbs;
  const anchors: { p: V3; w: number }[] = [];
  const ends: { p: V3; n: number }[] = [];
  let maxY = top[1];
  const limb = (from: V3, ang: number, len: number, rise: number, droop: number, r0: number, sub: number) => {
    const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx, ph = r() * 6;
    const pt = (f: number): V3 => {
      const w = 0.09 * len * Math.sin(f * 3.4 + ph) * f;
      return [from[0] + dx * len * f + px * w, from[1] + len * (rise * f - droop * f * f), from[2] + dz * len * f + pz * w];
    };
    const pts = [0, 0.3, 0.65, 1].map(pt);
    parts.push(wood(P.jitter(tube(curve(pts, sub === L.sub ? 5 : 4), r0, r0 * 0.26, sub === L.sub ? 5 : 4), T.rough * 0.5, S.seed + Math.round(len * 1000)), 62, T.h * 1.7));
    const tip = pt(1);
    ends.push({ p: tip, n: sub === 0 ? S.twigs ?? 0 : Math.max(0, (S.twigs ?? 0) - 1) });
    maxY = Math.max(maxY, tip[1]);
    if (S.snow) parts.push({ geo: P.ico(1, 1).scale(r0 * 2.2, r0 * 0.55, r0 * 1.5).rotateY(-ang).translate(pts[1][0], pts[1][1] + r0 * 0.95, pts[1][2]), color: '#f2f6f9', soft: 70 });
    if (S.crown) for (const f of sub === L.sub ? S.crown.along : [1]) anchors.push({ p: pt(f), w: sub === L.sub ? 1 : 0.8 });
    if (sub > 0) {
      for (const [f, side] of (sub === L.sub ? [[0.45, 1], [0.72, -1]] : [[0.5, 1]]) as readonly (readonly [number, number])[]) {
        limb(pt(f), ang + side * (0.55 + r() * 0.45), len * 0.58, rise * 1.2 + 0.1, droop * 0.7, r0 * 0.44, sub - 1);
      }
    }
  };
  for (let i = 0; i < L.n; i++) {
    const frac = L.n > 1 ? i / (L.n - 1) : 1;
    const t = L.at[0] + (L.at[1] - L.at[0]) * frac, c = center(t), ang = i * 2.39996 + r() * 0.5;
    const len = L.len * (1 - (L.taper ?? 0) * frac) * (0.85 + 0.3 * r());
    const rr = rad(t) * 0.4;
    limb([c[0] + Math.cos(ang) * rr, c[1], c[2] + Math.sin(ang) * rr], ang, len, L.rise * (0.85 + 0.3 * r()), L.droop, L.r * (1 - 0.4 * frac * (L.taper ?? 0)), L.sub);
  }

  // A copa: massas irregulares de ponta a ponta dos galhos, mais as de dentro e a de cima.
  const C = S.crown;
  if (C) {
    let n = 0;
    // Casca de folhas sobre a massa (`tuft`, a das copas da mata): esfera lisa lia como balão no meio das árvores. As massas de
    // `detail` 0 são os ramos menores, com menos folhas. Claro no topo e fundo embaixo, para as camadas se separarem.
    const puff = (x: number, y: number, z: number, R: number, detail = 1) => {
      const k = C.k[0] + (C.k[1] - C.k[0]) * r(), sy = C.sy * (0.9 + 0.2 * r()), turn = r();
      const geo = tuft(R, [x, y, z], S.seed * 7 + ++n + Math.floor(turn * 500), 0, { s: [1.15, sy, 1.08], lobes: 0.36, light: [0.62 * k, 1.16 * k], small: !detail, leaves: detail ? C.leaves ?? 1.02 : 0.85 });
      parts.push(geo);
    };
    for (const a of anchors) {
      const R = C.R * a.w * (0.8 + 0.4 * r());
      puff(a.p[0], a.p[1] + C.lift * R, a.p[2], R);
      if (r() < C.sat) { const sa = r() * TAU; puff(a.p[0] + Math.cos(sa) * R * 0.75, a.p[1] + C.lift * R + (r() - 0.35) * R * 0.5, a.p[2] + Math.sin(sa) * R * 0.75, R * 0.62, 0); }
    }
    for (let i = 0; i < C.inner; i++) {
      const a = (i / C.inner) * TAU + 0.5, d = L.len * 0.28 * (0.7 + 0.6 * r());
      puff(top[0] + Math.cos(a) * d, maxY - C.R * 0.1 + C.lift * C.R, top[2] + Math.sin(a) * d, C.R * 1.05);
    }
    if (C.inner > 1) puff(top[0], maxY + C.R * 0.45, top[2], C.R * 1.1);
  }

  // Árvore nua: leques de gravetos na ponta de cada galho.
  if (S.twigs) {
    for (const { p: e, n } of ends) {
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, tl = 0.06 + r() * 0.05, up = 0.55 + r() * 0.5, dx = Math.cos(a), dz = Math.sin(a);
        const p: V3[] = [e, [e[0] + dx * tl * 0.4, e[1] + up * tl * 0.5, e[2] + dz * tl * 0.4], [e[0] + dx * tl, e[1] + up * tl, e[2] + dz * tl]];
        parts.push(wood(tube(curve(p, 2), 0.0034, 0.0008, 4), 70, T.h * 1.7));
      }
    }
  }

  // Corvos pousados nas pontas.
  if (S.ravens) {
    for (let i = 0; i < S.ravens; i++) {
      const e = ends[(1 + i * 4) % ends.length].p, a = r() * TAU;
      const body = (geo: THREE.BufferGeometry) => ({ geo: geo.rotateY(-a).translate(e[0], e[1] + 0.006, e[2]), color: '#17171c', soft: 70 } as SPart);
      parts.push(body(P.ico(1, 1).scale(0.0105, 0.0058, 0.0058)), body(P.ico(1, 0).scale(0.0048, 0.0045, 0.0045).translate(0.0095, 0.0042, 0)), body(P.cone(0.0026, 0.0055, 4).rotateZ(-Math.PI / 2).translate(0.0142, 0.0042, 0)), body(P.box(0.011, 0.0014, 0.0065, -0.0125, 0.0008)));
    }
  }

  if (S.extras) parts.push(...S.extras(P));
  return parts;
}

/** A árvore anciã do tema: o desenho de `kit`, já com as normais suaves. */
export function anciaGeometry(P: Prims, kit: AnciaKit): THREE.BufferGeometry {
  return sculpt(P, anciaParts(P, SPECS[kit]));
}
