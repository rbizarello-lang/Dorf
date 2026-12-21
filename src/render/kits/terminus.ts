import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { lathe, tube } from './escultura';
import type { TerminusStyle } from '../../themes/types';

// Construção do fim de linha de cada tema (`Theme.terminus`): a estalagem do dique, o caravançarai, a casa de chá do
// Tokaido, a venda de beira de estrada, a estrebaria de trenó, a estação de chalé, o relais, o armazém e o han seljúcida.
// Convenções (as mesmas da `station` de antes, que o `tileBuilder` ainda põe nos temas sem o campo): o comprimento fica
// em x, que o `tileBuilder` gira para correr ao longo da linha; a frente (o lado da linha) é -z; o pé em y = 0. A área
// útil é x em ±0,125 e z de -0,085 a +0,085 (vezes `TERMINUS_SCALE`): o leito da estrada fica a `TERMINUS_SIDE` do centro do kit.
// As primitivas vêm do lib.ts por injeção (`Prims`).

type Col = THREE.ColorRepresentation;

/** Cores que o lib.ts tira do tema: parede e telhado da casa principal e da segunda, o aro das janelas, a madeira, a pedra e a janela. */
export interface TerminusColors {
  wall: string;
  roof: string;
  wall2: string;
  roof2: string;
  trim: string;
  wood: string;
  rock: string;
  window: string;
  door: string;
}

/** Quanto o kit recua do eixo da linha, para a borda do leito (0,1) ficar livre. */
export const TERMINUS_SIDE = 0.235;
/** Raio que a construção reserva na peça (nada de árvore ou casa dentro). */
export const TERMINUS_RESERVE = 0.2;
/** Escala da instância: a casa tem ~0,3 de largura e o kit (0,25) tem de ler como construção do porte dela. */
export const TERMINUS_SCALE = 1.25;

/** Telhado de duas águas com a cumeeira ao longo de x: comprimento `len`, vão `span` (z), altura `h`, base em `y`. */
const ridgeX = (len: number, span: number, h: number, y: number, x = 0, z = 0) =>
  new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateX(-Math.PI / 2).scale(span / 1.732, h / 1.5, len).rotateY(Math.PI / 2).translate(x, y + h / 3, z);
/** O mesmo, com a cumeeira ao longo de z (empena para a frente). */
const ridgeZ = (len: number, span: number, h: number, y: number, x = 0, z = 0) =>
  new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateX(-Math.PI / 2).scale(span / 1.732, h / 1.5, len).translate(x, y + h / 3, z);

/** Arco enchido por fatias: blocos verticais de `y(x)` até `top`, entre x0 e x1 (a abertura fica por baixo da curva). */
function archFill(P: Prims, y: (x: number) => number, x0: number, x1: number, top: number, d: number, n: number, color: Col, z = 0): KPart[] {
  const w = (x1 - x0) / n, out: KPart[] = [];
  for (let i = 0; i < n; i++) {
    const m = x0 + w * (i + 0.5), yb = y(m);
    if (top > yb + 0.001) out.push({ geo: P.box(w + 0.0006, top - yb, d, m, yb, z), color });
  }
  return out;
}

/** Janela que acende à noite, colada na face voltada para -z (ou a +z com `back`). */
const win = (P: Prims, c: TerminusColors, x: number, y: number, z: number, w = 0.014, h = 0.016): KPart[] => [
  { geo: P.box(w, h, 0.004, x, y, z), color: c.window, glow: 1 },
];

/** Lanterna pendurada: caixa de vidro com a chama (acende) e tampa. */
const lantern = (P: Prims, c: TerminusColors, x: number, y: number, z: number, s = 1, color: Col = '#d8b45a'): KPart[] => [
  { geo: P.box(0.009 * s, 0.014 * s, 0.009 * s, x, y, z), color: c.window, glow: 1 },
  { geo: P.box(0.012 * s, 0.003 * s, 0.012 * s, x, y + 0.014 * s, z), color },
  { geo: P.box(0.012 * s, 0.002 * s, 0.012 * s, x, y - 0.002 * s, z), color },
];

/** Barril de aduelas: cilindro de 8 lados com o cinto mais escuro. */
const barrel = (P: Prims, c: TerminusColors, x: number, z: number, y = 0): KPart[] => [
  { geo: P.cyl(0.0095, 0.0085, 0.02, 8, x, y, z), color: c.wood },
  { geo: P.cyl(0.0102, 0.0102, 0.003, 8, x, y + 0.007, z), color: '#3a2c22' },
];

function dikeInn(P: Prims, c: TerminusColors): KPart[] {
  const brick = c.wall2, tile = c.roof;
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.008, 0.16, 0, 0), color: c.rock },
    { geo: P.box(0.15, 0.06, 0.07, 0.02, 0.008, 0.015), color: brick, grad: [0.88, 1.04, 0.008, 0.07] },
    { geo: ridgeX(0.17, 0.09, 0.048, 0.068, 0.02, 0.015), color: tile, grad: [0.9, 1.06, 0.068, 0.116] },
    // Empena escalonada (trapgevel) sobre a entrada.
    { geo: P.box(0.056, 0.052, 0.022, -0.04, 0.008, -0.035), color: brick, grad: [0.88, 1.04, 0.008, 0.06] },
    ...[[0.05, 0.06], [0.038, 0.072], [0.026, 0.084], [0.014, 0.096]].map(([w, y]) => ({ geo: P.box(w, 0.012, 0.022, -0.04, y, -0.035), color: brick })),
    { geo: P.box(0.016, 0.03, 0.004, -0.04, 0.008, -0.047), color: c.door },
    { geo: P.box(0.02, 0.003, 0.008, -0.04, 0.038, -0.049), color: c.trim },
    ...win(P, c, -0.04, 0.05, -0.047, 0.011, 0.014),
    ...win(P, c, 0.03, 0.03, -0.0205), ...win(P, c, 0.065, 0.03, -0.0205),
    ...win(P, c, 0.03, 0.03, 0.0505), ...win(P, c, 0.065, 0.03, 0.0505),
    { geo: P.box(0.014, 0.04, 0.014, 0.075, 0.07, 0.03), color: '#7a3a2a' },
    // Hijsbalk: o gancho de içar mercadoria no alto da empena.
    { geo: P.strut([-0.04, 0.1, -0.046], [-0.04, 0.1, -0.075], 0.0045), color: c.wood },
    { geo: P.strut([-0.04, 0.09, -0.048], [-0.04, 0.1, -0.07], 0.0035), color: c.wood },
    // Placa pendurada com a lanterna.
    { geo: P.strut([-0.075, 0.056, -0.047], [-0.075, 0.056, -0.075], 0.003), color: c.wood },
    { geo: P.box(0.022, 0.014, 0.003, -0.075, 0.036, -0.073), color: '#c9a24a' },
    ...lantern(P, c, -0.075, 0.016, -0.0735, 0.8),
    // Postes de amarração com a corda: o fim da linha é onde se prende o cavalo.
    ...[0.085, 0.125].flatMap((x): KPart[] => [
      { geo: P.cyl(0.0065, 0.0075, 0.05, 6, x, 0, -0.07), color: c.wood },
      { geo: P.cyl(0.009, 0.009, 0.006, 6, x, 0.05, -0.07), color: '#e8dcc4' },
    ]),
    { geo: tube([[0.085, 0.036, -0.07], [0.095, 0.03, -0.07], [0.115, 0.03, -0.07], [0.125, 0.036, -0.07]], 0.0022, 0.0022, 4, [false, false]), color: '#c9b27a' },
    ...barrel(P, c, 0.12, -0.04), ...barrel(P, c, 0.105, -0.05),
    { geo: P.box(0.018, 0.012, 0.014, -0.11, 0.008, -0.05), color: c.wood },
  ];
  return parts;
}

function khan(P: Prims, c: TerminusColors): KPart[] {
  const adobe = c.wall, dome = c.roof, hole = '#3a2a22';
  const gate = (x: number) => 0.03 + Math.sqrt(Math.max(0, 0.03 * 0.03 - x * x));
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.006, 0.17, 0, 0), color: c.rock },
    // Muro da frente com a abertura do portal; por trás, o pátio escuro.
    { geo: P.box(0.07, 0.042, 0.012, -0.0825, 0.006, -0.075), color: adobe, grad: [0.88, 1.04, 0.006, 0.05] },
    { geo: P.box(0.07, 0.042, 0.012, 0.0825, 0.006, -0.075), color: adobe, grad: [0.88, 1.04, 0.006, 0.05] },
    { geo: P.box(0.06, 0.05, 0.004, 0, 0.006, -0.066), color: hole },
    { geo: P.box(0.016, 0.07, 0.02, -0.038, 0.006, -0.075), color: adobe },
    { geo: P.box(0.016, 0.07, 0.02, 0.038, 0.006, -0.075), color: adobe },
    ...archFill(P, gate, -0.03, 0.03, 0.076, 0.02, 5, adobe, -0.075),
    { geo: P.box(0.1, 0.006, 0.024, 0, 0.076, -0.075), color: c.trim },
    // Torres de canto com cúpula.
    ...[-0.1, 0.1].flatMap((x): KPart[] => [
      { geo: P.cyl(0.016, 0.019, 0.07, 6, x, 0.006, -0.073), color: adobe, grad: [0.86, 1.05, 0.006, 0.076] },
      { geo: lathe([[0.019, 0.076], [0.02, 0.082], [0.014, 0.093], [0.006, 0.1], [0, 0.103]], 6, x, -0.073), color: dome },
      { geo: P.box(0.004, 0.012, 0.004, x, 0.045, -0.092), color: c.window, glow: 1 },
    ]),
    // Alas laterais baixas, o corpo dos quartos ao fundo e a cúpula do salão.
    { geo: P.box(0.012, 0.034, 0.12, -0.115, 0.006, 0.0), color: adobe },
    { geo: P.box(0.012, 0.034, 0.12, 0.115, 0.006, 0.0), color: adobe },
    { geo: P.box(0.22, 0.04, 0.036, 0, 0.006, 0.06), color: adobe, grad: [0.88, 1.04, 0.006, 0.046] },
    { geo: P.box(0.22, 0.004, 0.04, 0, 0.046, 0.06), color: c.trim },
    { geo: lathe([[0.03, 0.05], [0.031, 0.056], [0.024, 0.07], [0.011, 0.08], [0, 0.083]], 8, 0.0, 0.06), color: dome },
    ...[-0.06, 0.06].flatMap((x) => win(P, c, x, 0.022, 0.0415, 0.01, 0.016)),
    // Bebedouro de pedra na frente do muro, com a água.
    { geo: P.box(0.05, 0.013, 0.018, 0.09, 0.006, -0.1), color: c.rock },
    { geo: P.box(0.044, 0.002, 0.012, 0.09, 0.019, -0.1), color: '#6f9fb0' },
    { geo: P.cyl(0.0075, 0.0085, 0.018, 6, 0.122, 0.006, -0.096), color: '#b5643c' },
    ...lantern(P, c, 0, 0.056, -0.0905, 0.8),
  ];
  return parts;
}

function chaya(P: Prims, c: TerminusColors): KPart[] {
  const tileC = c.roof, paper = '#f1ead8', indigo = '#2b3f66', wood = c.wood;
  const parts: KPart[] = [
    { geo: P.box(0.24, 0.006, 0.16, 0, 0), color: c.rock },
    // Piso elevado de tábuas (engawa) e os quatro esteios.
    { geo: P.box(0.17, 0.014, 0.1, 0, 0.006, 0.005), color: wood },
    ...[-0.078, 0.078].flatMap((x): KPart[] => [-0.04, 0.046].map((z) => ({ geo: P.box(0.007, 0.07, 0.007, x, 0.02, z), color: wood }))),
    { geo: P.box(0.158, 0.006, 0.006, 0, 0.082, -0.04), color: wood },
    // Fundo e lado de shoji, com o varão de cima.
    { geo: P.box(0.15, 0.056, 0.004, 0, 0.02, 0.046), color: paper },
    { geo: P.box(0.004, 0.056, 0.082, -0.078, 0.02, 0.003), color: paper },
    ...[-0.045, 0, 0.045].map((x) => ({ geo: P.box(0.003, 0.056, 0.006, x, 0.02, 0.046), color: wood })),
    { geo: P.box(0.012, 0.03, 0.004, 0.05, 0.02, 0.0435), color: c.window, glow: 0.8 },
    // Telhado de quatro águas, beiral largo, com a cumeeira em destaque.
    { geo: P.pyramid(0.215, 0.05, 0.145, 0.085), color: tileC, grad: [0.9, 1.06, 0.085, 0.135] },
    { geo: P.box(0.07, 0.006, 0.01, 0, 0.133), color: tileC },
    { geo: P.box(0.222, 0.006, 0.152, 0, 0.082), color: '#26262c' },
    // Noren: cortina de índigo com o corte no meio.
    ...[-0.057, -0.028, 0.028, 0.057].map((x) => ({ geo: P.box(0.026, 0.028, 0.002, x, 0.052, -0.042), color: indigo })),
    { geo: P.box(0.004, 0.012, 0.0025, -0.057, 0.06, -0.0435), color: '#f1ead8' },
    { geo: P.box(0.004, 0.012, 0.0025, 0.057, 0.06, -0.0435), color: '#f1ead8' },
    // Chōchin: lanterna de papel vermelha, pendurada do beiral.
    { geo: P.strut([0.1, 0.11, -0.05], [0.1, 0.082, -0.062], 0.002), color: wood },
    { geo: P.cyl(0.011, 0.011, 0.024, 8, 0.1, 0.07, -0.062), color: '#d6483a', glow: 1 },
    { geo: P.cyl(0.0075, 0.0075, 0.003, 8, 0.1, 0.094, -0.062), color: '#26262c' },
    { geo: P.cyl(0.0075, 0.0075, 0.003, 8, 0.1, 0.069, -0.062), color: '#26262c' },
    // Banco vermelho (shōgi) e o guarda-sol de feltro (nogasa).
    { geo: P.box(0.06, 0.006, 0.02, -0.07, 0.022, -0.06), color: '#a8452a' },
    ...[-0.095, -0.045].map((x) => ({ geo: P.box(0.006, 0.022, 0.016, x, 0.0, -0.06), color: wood })),
    { geo: P.cyl(0.0022, 0.0022, 0.06, 5, 0.1, 0.0, -0.025), color: wood },
    { geo: P.cone(0.034, 0.014, 10, 0.1, 0.05, -0.025), color: '#c4523a' },
    { geo: P.cone(0.012, 0.006, 8, 0.1, 0.062, -0.025), color: '#d06a4a' },
  ];
  return parts;
}

function venda(P: Prims, c: TerminusColors): KPart[] {
  const caiado = c.wall, telha = c.roof, azul = c.trim;
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.008, 0.16, 0, 0), color: c.rock },
    { geo: P.box(0.15, 0.052, 0.06, 0.01, 0.008, 0.03), color: caiado, grad: [0.9, 1.04, 0.008, 0.06] },
    { geo: P.box(0.152, 0.006, 0.062, 0.01, 0.008, 0.03), color: azul },
    { geo: ridgeX(0.172, 0.088, 0.04, 0.06, 0.01, 0.03), color: telha, grad: [0.9, 1.06, 0.06, 0.1] },
    // Porta e janelas com o aro da cor da casa.
    { geo: P.box(0.024, 0.036, 0.004, 0.01, 0.008, -0.0005), color: azul },
    { geo: P.box(0.018, 0.032, 0.0045, 0.01, 0.008, -0.0008), color: c.door },
    ...[-0.045, 0.065].flatMap((x): KPart[] => [{ geo: P.box(0.022, 0.024, 0.004, x, 0.024, -0.0005), color: azul }, ...win(P, c, x, 0.027, -0.001, 0.014, 0.018)]),
    // Alpendre: água-furtada de um lado só, nos esteios de madeira.
    { geo: P.box(0.17, 0.004, 0.058, 0.01, 0.0, 0).rotateX(-0.28).translate(0, 0.071, -0.0385), color: telha },
    ...[-0.062, 0.082].flatMap((x): KPart[] => [-0.066].map((z) => ({ geo: P.box(0.006, 0.058, 0.006, x, 0.008, z), color: c.wood }))),
    { geo: P.box(0.17, 0.005, 0.005, 0.01, 0.052, -0.066), color: c.wood },
    // Banco no alpendre, o saco de farinha e as cestas.
    { geo: P.box(0.05, 0.006, 0.014, -0.025, 0.02, -0.04), color: c.wood },
    ...[-0.045, -0.005].map((x) => ({ geo: P.box(0.005, 0.014, 0.012, x, 0.008, -0.04), color: c.wood })),
    { geo: P.cyl(0.01, 0.012, 0.022, 7, 0.07, 0.008, -0.045), color: '#d8c8a0' },
    { geo: P.cone(0.009, 0.01, 7, 0.07, 0.03, -0.045), color: '#d8c8a0' },
    // Varal de fumeiro: carnes e cebolas penduradas na barra.
    ...[0.03, 0.045, 0.06].map((x) => ({ geo: P.cyl(0.0035, 0.004, 0.018, 5, x, 0.036, -0.066), color: '#8a3a2a' })),
    ...[0.005, 0.0, -0.005].map((x) => ({ geo: P.box(0.003, 0.012, 0.003, x, 0.04, -0.066), color: '#e0c060' })),
    // Pau de amarrar na frente (o fim da linha é o pouso do viajante) e os jarros.
    { geo: P.box(0.12, 0.005, 0.006, 0.0, 0.03, -0.1), color: c.wood },
    ...[-0.055, 0.055].map((x) => ({ geo: P.cyl(0.005, 0.006, 0.04, 6, x, 0, -0.1), color: c.wood })),
    { geo: P.cyl(0.01, 0.009, 0.026, 7, 0.115, 0.008, -0.03), color: '#a05a38' },
    { geo: P.cyl(0.008, 0.008, 0.02, 7, 0.105, 0.008, -0.05), color: '#8a4a2c' },
    ...lantern(P, c, 0.08, 0.04, -0.058, 0.8),
  ];
  return parts;
}

function sleighShed(P: Prims, c: TerminusColors): KPart[] {
  const log = c.wall, turf = c.roof, snow = '#f4f7fb', wood = c.wood;
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.006, 0.17, 0, 0), color: '#cfd8e0' },
    // Paredes de toras: caixa por trás das toras salientes da frente e dos cantos.
    { geo: P.box(0.15, 0.05, 0.075, 0.015, 0.006, 0.03), color: '#5e4630' },
    ...[0, 1, 2, 3, 4].map((i) => ({ geo: P.cyl(0.0058, 0.0058, 0.15, 5, 0, 0, 0).rotateZ(Math.PI / 2).translate(0.015, 0.014 + i * 0.0105, -0.0125), color: i % 2 ? log : '#947048' })),
    ...[0, 2, 4].flatMap((i) => [-0.06, 0.09].map((x) => ({ geo: P.box(0.011, 0.0105, 0.014, x, 0.0085 + i * 0.0105, -0.019), color: '#b0885a' }))),
    // Boca larga do abrigo do trenó, escura, à esquerda; a porta de tábuas à direita.
    { geo: P.box(0.07, 0.034, 0.004, -0.03, 0.008, -0.0175), color: '#2c2420' },
    { geo: P.box(0.016, 0.03, 0.004, 0.065, 0.008, -0.0175), color: '#3e2e22' },
    ...win(P, c, 0.09, 0.03, -0.0175, 0.012, 0.012),
    // Telhado de turfa: a camada verde-parda e a neve por cima, com beiral comprido.
    { geo: ridgeX(0.18, 0.1, 0.045, 0.056, 0.015, 0.03), color: turf, grad: [0.9, 1.06, 0.056, 0.1] },
    { geo: ridgeX(0.176, 0.094, 0.03, 0.073, 0.015, 0.03), color: snow },
    // Trenó parado na frente: dois patins curvos, assento e a lanterna.
    ...[-0.012, 0.012].map((z) => ({ geo: tube([[-0.05, 0.006, z - 0.07], [-0.02, 0.004, z - 0.07], [0.02, 0.004, z - 0.07], [0.04, 0.012, z - 0.07]], 0.0022, 0.0022, 3, [false, false]), color: '#26221e' })),
    { geo: P.box(0.07, 0.006, 0.034, -0.005, 0.012, -0.082), color: wood },
    { geo: P.box(0.06, 0.012, 0.004, -0.005, 0.018, -0.1), color: '#8a3a2a' },
    { geo: P.box(0.02, 0.014, 0.014, 0.0, 0.018, -0.08), color: '#c9a77c' },
    // Pilha de lenha na lateral e fardos de feno junto da porta.
    ...[0, 1, 2].map((i) => ({ geo: P.cyl(0.006, 0.006, 0.05, 5, 0, 0, 0).rotateX(Math.PI / 2).translate(-0.108, 0.008 + (i % 2 ? 0.01 : 0.004) + Math.floor(i / 2) * 0.01, 0.0 + i * 0.012), color: '#947048' })),
    { geo: P.box(0.02, 0.014, 0.014, 0.085, 0.006, -0.04), color: '#c9b070' },
    { geo: P.box(0.02, 0.014, 0.014, 0.1, 0.006, -0.045), color: '#d4bd78' },
    ...lantern(P, c, 0.045, 0.036, -0.02, 0.9, '#3a3028'),
    // Chaminé de pedra do alojamento do cocheiro.
    { geo: P.box(0.014, 0.04, 0.014, 0.075, 0.07, 0.05), color: c.rock },
    { geo: P.box(0.018, 0.006, 0.018, 0.075, 0.108, 0.05), color: snow },
  ];
  return parts;
}

function chalet(P: Prims, c: TerminusColors): KPart[] {
  const parts: KPart[] = [
    // Plataforma de pedra ao longo da linha, com a borda mais clara.
    { geo: P.box(0.25, 0.012, 0.05, 0, 0, -0.06), color: '#9a9082' },
    { geo: P.box(0.25, 0.003, 0.006, 0, 0.012, -0.083), color: '#e8e2d0' },
    { geo: P.box(0.25, 0.006, 0.1, 0, 0, 0.035), color: c.rock },
    // O chalé: base de pedra, andar de madeira escura, empena para a frente e beiral largo.
    { geo: P.box(0.14, 0.016, 0.07, -0.02, 0.006, 0.03), color: c.rock },
    { geo: P.box(0.13, 0.05, 0.062, -0.02, 0.022, 0.03), color: c.wall, grad: [0.86, 1.05, 0.022, 0.072] },
    { geo: ridgeX(0.17, 0.095, 0.05, 0.072, -0.02, 0.03), color: c.roof, grad: [0.9, 1.06, 0.072, 0.122] },
    { geo: ridgeZ(0.066, 0.1, 0.04, 0.072, -0.02, -0.0), color: c.roof2 === c.roof ? c.roof : c.roof2 },
    { geo: P.box(0.07, 0.056, 0.004, -0.02, 0.022, -0.0015), color: c.wall, grad: [0.86, 1.05, 0.022, 0.078] },
    // Janelas com venezianas, porta do guichê e o relógio da empena.
    ...[-0.06, -0.035, 0.0, 0.025].flatMap((x): KPart[] => [...win(P, c, x, 0.04, -0.0045, 0.013, 0.018), { geo: P.box(0.004, 0.02, 0.003, x - 0.0105, 0.039, -0.004), color: '#4a6a48' }, { geo: P.box(0.004, 0.02, 0.003, x + 0.0105, 0.039, -0.004), color: '#4a6a48' }]),
    { geo: P.box(0.016, 0.032, 0.004, -0.02, 0.022, -0.0045), color: c.door },
    { geo: P.cyl(0.0085, 0.0085, 0.004, 8, 0, 0, 0).rotateX(Math.PI / 2).translate(-0.02, 0.098, -0.0035), color: '#f5ecd2', glow: 0.6 },
    // Cobertura da plataforma sobre os esteios.
    ...[-0.1, -0.03, 0.04].map((x) => ({ geo: P.box(0.005, 0.054, 0.005, x, 0.012, -0.075), color: c.wood })),
    { geo: P.box(0.17, 0.005, 0.05, -0.03, 0.0, 0).rotateX(0.12).translate(0, 0.066, -0.05), color: c.roof },
    // Caixa-d'água da locomotiva: tanque cilíndrico em pernas, com tampa cônica e a bica.
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): KPart => ({ geo: P.strut([0.1 + sx * 0.012, 0.006, 0.03 + sz * 0.012], [0.1 + sx * 0.008, 0.07, 0.03 + sz * 0.008], 0.005), color: c.wood }))),
    { geo: P.cyl(0.02, 0.02, 0.034, 8, 0.1, 0.066, 0.03), color: '#6a5a46', grad: [0.9, 1.05, 0.066, 0.1] },
    { geo: P.cone(0.024, 0.016, 8, 0.1, 0.1, 0.03), color: '#3c4855' },
    { geo: P.strut([0.1, 0.08, 0.0], [0.1, 0.07, -0.05], 0.004), color: '#2e2a26' },
    // Para-choque de fim de linha na ponta da plataforma: viga vermelha e dois cepos.
    { geo: P.box(0.006, 0.012, 0.05, -0.125, 0.012, -0.06), color: '#a8322a' },
    ...[-0.075, -0.045].map((z) => ({ geo: P.box(0.012, 0.012, 0.006, -0.12, 0.0, z), color: '#4a4640' })),
    // Banco, lampião de gás e o baú de bagagem.
    { geo: P.box(0.036, 0.004, 0.012, 0.015, 0.02, -0.055), color: c.wood },
    { geo: P.cyl(0.0025, 0.0025, 0.05, 5, 0.06, 0.012, -0.08), color: '#2e2a26' },
    ...lantern(P, c, 0.06, 0.062, -0.08, 0.9, '#2e2a26'),
  ];
  return parts;
}

function relais(P: Prims, c: TerminusColors): KPart[] {
  const stone = c.rock, shut = c.trim;
  const arch = (x: number) => 0.02 + Math.sqrt(Math.max(0, 0.016 * 0.016 - x * x));
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.006, 0.17, 0, 0), color: '#cdbd98' },
    { geo: P.box(0.15, 0.056, 0.06, 0.0, 0.006, 0.03), color: stone, grad: [0.88, 1.04, 0.006, 0.062] },
    { geo: ridgeX(0.17, 0.088, 0.032, 0.062, 0.0, 0.03), color: c.roof, grad: [0.9, 1.06, 0.062, 0.094] },
    { geo: P.box(0.17, 0.004, 0.006, 0.0, 0.062, 0.0), color: c.roof },
    // Portal em arco pleno (a carruagem entra), de pedra mais clara, e a janela com persianas.
    { geo: P.box(0.044, 0.04, 0.003, 0.0, 0.006, -0.0015), color: '#3a2a22' },
    ...archFill(P, arch, -0.016, 0.016, 0.052, 0.008, 6, '#e4dac0', -0.0015),
    ...[-0.0215, 0.0215].map((x) => ({ geo: P.box(0.011, 0.052, 0.008, x, 0.006, -0.0015), color: '#e4dac0' })),
    ...[-0.055, 0.055].flatMap((x): KPart[] => [...win(P, c, x, 0.032, -0.0005, 0.016, 0.02), { geo: P.box(0.007, 0.024, 0.003, x - 0.0115, 0.03, -0.0005), color: shut }, { geo: P.box(0.007, 0.024, 0.003, x + 0.0115, 0.03, -0.0005), color: shut }]),
    // Muro baixo do pátio com os pilares de pedra, fechando a lateral.
    { geo: P.box(0.012, 0.03, 0.1, -0.11, 0.006, -0.03), color: stone },
    { geo: P.box(0.012, 0.03, 0.1, 0.11, 0.006, -0.03), color: stone },
    ...[-0.08, -0.03].map((z) => ({ geo: P.box(0.016, 0.04, 0.016, -0.11, 0.006, z), color: '#e4dac0' })),
    // Bebedouro comprido de pedra, com a água, e a bica do poço.
    { geo: P.box(0.075, 0.018, 0.022, -0.05, 0.006, -0.075), color: stone },
    { geo: P.box(0.067, 0.002, 0.014, -0.05, 0.022, -0.075), color: '#6f9fb0' },
    { geo: P.cyl(0.008, 0.01, 0.045, 8, 0.02, 0.006, -0.085), color: stone },
    { geo: P.box(0.02, 0.006, 0.01, 0.02, 0.05, -0.085), color: stone },
    { geo: P.strut([0.02, 0.046, -0.085], [-0.0, 0.034, -0.08], 0.004), color: '#4a4640' },
    // Pilares de amarração em pedra, com argola de ferro.
    ...[0.07, 0.1].map((x) => ({ geo: P.cyl(0.007, 0.009, 0.03, 7, x, 0.006, -0.085), color: stone })),
    { geo: P.box(0.03, 0.004, 0.003, 0.085, 0.026, -0.085), color: '#3a3430' },
    // O cipreste do relais, preso ao muro, e a lanterna do portal.
    { geo: P.cone(0.014, 0.075, 8, 0.1, 0.006, 0.075), color: '#3f5a38' },
    ...lantern(P, c, 0.03, 0.04, -0.01, 0.8, '#2e2a26'),
  ];
  return parts;
}

function store(P: Prims, c: TerminusColors): KPart[] {
  const red = c.wall2, board = c.roof2, white = '#ede8dc';
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.008, 0.17, 0, 0), color: '#8a7a5a' },
    // Corpo de tábuas sobrepostas, empena para a linha e o cinto de tábuas claras.
    { geo: P.box(0.1, 0.055, 0.11, 0, 0.008, 0.02), color: red, grad: [0.88, 1.04, 0.008, 0.063] },
    ...[0.022, 0.034, 0.046, 0.058].map((y) => ({ geo: P.box(0.1, 0.0022, 0.112, 0, y, 0.02), color: '#6e2218' })),
    { geo: ridgeZ(0.116, 0.108, 0.04, 0.063, 0, 0.02), color: board, grad: [0.9, 1.06, 0.063, 0.103] },
    { geo: P.box(0.104, 0.004, 0.004, 0, 0.0, 0).translate(0, 0.06, -0.0365), color: white },
    // Fachada falsa mais alta (a "false front" dos armazéns), com a tabuleta.
    { geo: P.box(0.1, 0.014, 0.004, 0, 0.063, -0.037), color: red },
    { geo: P.box(0.064, 0.016, 0.004, 0, 0.068, -0.0395), color: white },
    { geo: P.box(0.052, 0.006, 0.0045, 0, 0.073, -0.0398), color: '#2f4a3a' },
    // Vitrines, porta de painéis e janela de cima.
    ...[-0.03, 0.03].flatMap((x): KPart[] => [{ geo: P.box(0.026, 0.026, 0.0035, x, 0.018, -0.0375), color: white }, ...win(P, c, x, 0.02, -0.0385, 0.02, 0.022)]),
    { geo: P.box(0.02, 0.034, 0.004, 0, 0.008, -0.038), color: '#2f4a3a' },
    ...win(P, c, 0, 0.048, -0.0375, 0.016, 0.014),
    // Varanda corrida: piso, quatro esteios brancos, cobertura e degraus.
    { geo: P.box(0.14, 0.008, 0.05, 0, 0.0, -0.065), color: '#b09a74' },
    ...[-0.062, -0.022, 0.022, 0.062].map((x) => ({ geo: P.box(0.005, 0.046, 0.005, x, 0.008, -0.088), color: white })),
    { geo: P.box(0.15, 0.005, 0.062, 0, 0.054, -0.0655).rotateX(0.1).translate(0, 0, 0), color: board },
    { geo: P.box(0.1, 0.004, 0.003, 0, 0.018, -0.088), color: white },
    // Barris, caixotes e o cartaz a prumo; um carrinho de mão no canto.
    ...barrel(P, c, 0.058, -0.075, 0.008), ...barrel(P, c, 0.045, -0.082, 0.008),
    { geo: P.box(0.016, 0.014, 0.014, -0.055, 0.008, -0.078), color: '#b8905a' },
    { geo: P.box(0.014, 0.012, 0.014, -0.045, 0.008, -0.085), color: '#a07a4a' },
    // Mastro de bandeira com o pano (tinge com a cor da instância: vem branca, fica do tema).
    { geo: P.cyl(0.003, 0.0035, 0.1, 5, 0.1, 0.0, -0.07), color: white },
    { geo: P.box(0.026, 0.016, 0.002, 0.113, 0.082, -0.07), color: '#a8322a' },
    ...lantern(P, c, -0.03, 0.036, -0.095, 0.8, '#2f4a3a'),
  ];
  return parts;
}

function seljukHan(P: Prims, c: TerminusColors): KPart[] {
  const tufa = c.wall, cut = c.rock, dark = '#3a2a24';
  const pointed = (x: number) => 0.024 + Math.sqrt(Math.max(0, 0.04 * 0.04 - (Math.abs(x) + 0.01) ** 2));
  const parts: KPart[] = [
    { geo: P.box(0.25, 0.006, 0.17, 0, 0), color: '#c8aa88' },
    // Portal alto de pedra lavrada com o arco ogival e o recesso escuro.
    { geo: P.box(0.08, 0.06, 0.005, 0, 0.006, -0.056), color: dark },
    { geo: P.box(0.026, 0.092, 0.022, -0.0525, 0.006, -0.07), color: cut, grad: [0.88, 1.05, 0.006, 0.098] },
    { geo: P.box(0.026, 0.092, 0.022, 0.0525, 0.006, -0.07), color: cut, grad: [0.88, 1.05, 0.006, 0.098] },
    ...archFill(P, (x) => pointed(x) + 0.006, -0.04, 0.04, 0.098, 0.022, 9, cut, -0.07),
    { geo: P.box(0.13, 0.006, 0.026, 0, 0.098, -0.07), color: '#c4a47e' },
    { geo: P.box(0.1, 0.016, 0.02, 0, 0.104, -0.068), color: cut },
    { geo: P.box(0.06, 0.004, 0.002, 0, 0.118, -0.0585), color: '#8a5a44' },
    // Alas de tufo com seteiras, e a cúpula pequena sobre o salão de trás.
    { geo: P.box(0.07, 0.05, 0.05, -0.1, 0.006, -0.05), color: tufa, grad: [0.88, 1.04, 0.006, 0.056] },
    { geo: P.box(0.07, 0.05, 0.05, 0.1, 0.006, -0.05), color: tufa, grad: [0.88, 1.04, 0.006, 0.056] },
    ...[-0.1, 0.1].flatMap((x) => win(P, c, x, 0.03, -0.0755, 0.01, 0.016)),
    { geo: P.box(0.22, 0.04, 0.05, 0, 0.006, 0.05), color: tufa, grad: [0.88, 1.04, 0.006, 0.046] },
    { geo: P.box(0.222, 0.004, 0.052, 0, 0.046, 0.05), color: '#c4a47e' },
    { geo: lathe([[0.03, 0.05], [0.031, 0.056], [0.025, 0.07], [0.012, 0.08], [0, 0.084]], 8, 0, 0.05), color: cut },
    { geo: P.box(0.02, 0.012, 0.004, 0.08, 0.026, 0.0245), color: dark },
    ...[-0.08, -0.04, 0.04].flatMap((x) => win(P, c, x, 0.024, 0.0245, 0.01, 0.014)),
    // Chaminé de fada ao fundo: o han é aberto na pedra.
    { geo: P.cone(0.028, 0.12, 8, 0.095, 0.006, 0.062), color: tufa, grad: [0.9, 1.04, 0.006, 0.12] },
    { geo: P.cyl(0.025, 0.002, 0.014, 8, 0.095, 0.112, 0.062), color: '#5e4c42' },
    // Bebedouro de pedra e o lampião do portal.
    { geo: P.box(0.05, 0.014, 0.018, 0, 0.006, -0.1).translate(-0.015, 0, 0.0), color: cut },
    { geo: P.box(0.044, 0.002, 0.012, -0.015, 0.018, -0.1), color: '#6f9fb0' },
    ...lantern(P, c, 0.0, 0.07, -0.0585, 0.9, '#2e2a26'),
  ];
  return parts;
}

/** Monta a construção do fim de linha de um estilo, com as cores do tema. */
export function terminusGeometry(P: Prims, style: TerminusStyle, c: TerminusColors): THREE.BufferGeometry {
  switch (style) {
    case 'dikeinn': return P.kit(dikeInn(P, c));
    case 'khan': return P.kit(khan(P, c));
    case 'chaya': return P.kit(chaya(P, c));
    case 'venda': return P.kit(venda(P, c));
    case 'sleighshed': return P.kit(sleighShed(P, c));
    case 'chalet': return P.kit(chalet(P, c));
    case 'relais': return P.kit(relais(P, c));
    case 'store': return P.kit(store(P, c));
    case 'seljukhan': return P.kit(seljukHan(P, c));
  }
}
