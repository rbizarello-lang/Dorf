import * as THREE from 'three/webgpu';
import type { FetePart } from '../fete';
import { drawBeast, dressed } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';

// Désalpe (`Theme.fete`, `fete.ts`), a descida do alpe na Suíça e na Saboia: a vaca-guia leva um leque de flores de papel, ramos e fitas entre os
// chifres e o sino grande numa coleira larga; as outras, grinalda e sino menor; a mula, o tacho de cobre emborcado sobre os queijos; o pastor vai
// de bredzon (o casaco azul de mangas curtas e fofas) e a moça, de saia vermelha. Em milésimos, de frente para +x. O pelo leva a cor da instância.

const FIR = '#2f5a35', FIR_LIGHT = '#4a7a42', BRONZE = '#c9973f', LEATHER = '#5b3a24', LINEN = '#f4eee0';
const RED = '#d8322c', PINK = '#ee86a4', WHITE = '#fbf6ea', YELLOW = '#f6c630', BLUE = '#2c3f78', COPPER = '#c8693a', CHEESE = '#e2b04e', WOOD = '#8a6440';
const PETALS = [RED, WHITE, YELLOW, PINK];

/** Flor de papel: uma bola achatada na cor dela, com o miolo de perto. */
function flower(f: Figure, x: number, y: number, z: number, r: number, k: number) {
  const c = PETALS[k % PETALS.length];
  f.ball(x, y, z, r, r * 0.86, r, c, { soft: 40, grad: [0.86, 1.08, y - r, y + r] });
  if (f.near) f.ball(x, y + r * 0.2, z + Math.sign(z || 1) * r * 0.72, r * 0.4, r * 0.4, r * 0.4, c === YELLOW ? RED : YELLOW);
}

/** Coleira larga bordada e o sino pendurado sob o pescoço, de boca para baixo. Vai com a cabeça, que pasta. */
function bell(f: Figure, r: number) {
  const n = f.pick(4, 6, 9);
  f.limb([[20, 41, 0, 8.2, 10.4], [20 + r * 0.7, 42.6, 0, 7.8, 10]], n, f.far ? RED : LEATHER, { soft: 60 });
  if (!f.far) f.limb([[21.2, 41.2, 0, 8.5, 10.7], [18.8 + r * 0.7, 42.4, 0, 8.1, 10.3]], n, (_x, y) => (Math.round(y / 3.2) % 2 ? RED : WHITE), { soft: 60 });
  const x = 21 + r * 0.4, top = 32.5;
  f.column([[top - r * 2, r * 0.86, r * 0.96, x], [top - r * 1.7, r * 0.8, r * 0.9, x], [top - r * 0.6, r * 0.72, r * 0.8, x], [top, r * 0.3, r * 0.34, x]], f.pick(5, 7, 11), BRONZE, { soft: 50, grad: [0.7, 1.14, top - r * 2, top] }, 0, [false, true]);
  if (f.near) f.ball(x, top - r * 2, 0, 1.5, 1.8, 1.5, LEATHER);
}

/**
 * A coroa da guia: um leque de flores graúdas de chifre a chifre, com ramos de pinheiro por trás e na base e as fitas caindo dos lados. Em leque,
 * e não em cone: um pinheirinho em pé com bolas de cor lia como árvore de Natal.
 */
function crown(f: Figure) {
  const x = 33, n = f.pick(3, 5, 7), K = 1.42, P = (a: number, r: number, dx = 0): V3 => [x + dx, 56 + Math.sin(a) * r * 1.2 * K, Math.cos(a) * r * K];
  const arc: V3[] = [[x, 52, -20], [x - 1, 67, -20], [x - 1, 81, -10], [x - 1, 86, 0], [x - 1, 81, 10], [x - 1, 67, 20], [x, 52, 20]];
  f.limb(arc.map(([ax, ay, az], i) => [ax, ay, az, i % 6 ? 5.4 : 3.6, i % 6 ? 9 : 3.6]), n, FIR, { soft: 40, grad: [0.8, 1.1, 52, 92] });
  // Pontas de ramo que saem do leque.
  const m = f.pick(5, 7, 9);
  for (let i = 0; i < m; i++) {
    const a = 0.1 + (i / (m - 1)) * (Math.PI - 0.2), w = 0.17;
    f.leaf([P(a - w, 17, -2), P(a, f.pick(29, 30, 30) - (i % 2) * 3, -3), P(a + w, 17, -2)], i % 2 ? FIR_LIGHT : FIR);
  }
  // Duas voltas de flores e a grande no meio.
  for (const [r, c, s, dx] of f.far ? ([[17, 5, 10.5, 2]] as const) : ([[21, 8, 7.8, 1.6], [11, 5, 7.2, 5]] as const)) for (let i = 0; i < c; i++) {
    const a = 0.06 + (i / (c - 1)) * (Math.PI - 0.12), [fx, fy, fz] = P(a, r, dx);
    flower(f, fx, fy, fz, s, i + (r > 15 ? 0 : 2));
  }
  flower(f, x + 6.5, 65, 0, 9, 0);
  for (const s of [1, -1]) for (const [dx, c] of f.far ? ([[0, RED]] as const) : ([[0, RED], [-5, WHITE], [-10, RED]] as const)) {
    const X = x - 4 + dx;
    f.leaf([[X, 58, s * 19], [X + 4.4, 58, s * 19.4], [X + 0.4, 43, s * 20.6], [X - 1.6, 27 - dx * 0.8, s * 20.8], [X - 5.6, 28.4 - dx * 0.8, s * 20.2], [X - 4, 44, s * 20]], c);
  }
}

/** A grinalda das outras: um arco de flores por cima da testa, de chifre a chifre. */
function garland(f: Figure) {
  const m = f.pick(3, 5, 7);
  f.limb([[33, 53, -13, 4, 4], [33, 64, -9, 4.8, 4.8], [33, 69, 0, 5, 5], [33, 64, 9, 4.8, 4.8], [33, 53, 13, 4, 4]], f.pick(3, 4, 5), FIR, { soft: 60 });
  for (let i = 0; i < m; i++) {
    const a = 0.12 + (i / (m - 1)) * (Math.PI - 0.24);
    flower(f, 35, 54.6 + Math.sin(a) * 17, Math.cos(a) * 14.5, f.pick(8.4, 7.2, 6.2), i);
  }
}

function mule(f: Figure) {
  drawBeast(f, 'mule');
  const n = f.pick(6, 9, 14);
  // Cangalha com as tábuas dos lados, e nelas os queijos deitados, um sobre o outro.
  f.box(27, 3, 24, -4, 45.6, 0, LEATHER);
  for (const s of [1, -1]) {
    f.box(26, 1.8, 15, -4, 26, s * 18, WOOD);
    if (!f.far) for (const x of [-15.4, 7.4]) f.rod([x, 48, s * 9], [x, 26.4, s * 25], 0.9, WOOD);
    for (let i = 0; i < f.pick(1, 3, 3); i++) f.add(new THREE.CylinderGeometry(11, 11, f.far ? 17 : 5, n).translate(-4 + (i % 2) * 0.8, f.far ? 36.4 : 30.6 + i * 5.7, s * 18.4), (_x, y) => (y > 0 ? CHEESE : WOOD), { soft: 40, grad: [0.84, 1.1, 27, 46] });
  }
  // O tacho emborcado, com a borda e a alça, e a banqueta de um pé só amarrada em cima.
  f.column([[48, 17, 17, -4], [49.6, 17.4, 17.4, -4], [56, 16.2, 16.2, -4], [63, 12, 12, -4], [67, 5, 5, -4]], n, COPPER, { soft: 60, grad: [0.72, 1.18, 48, 67] }, 0);
  if (!f.far) {
    f.column([[47.6, 17.9, 17.9, -4], [50.2, 17.9, 17.9, -4]], n, '#7c3f24', { soft: 60 }, 0, [false, false]);
    f.column([[67, 6.4, 6.4, -4], [69, 6.4, 6.4, -4]], f.pick(5, 6, 9), WOOD, { soft: 40 }, 0);
    f.rod([-4, 69, 0], [-4, 76, 0], 1.2, WOOD);
    flower(f, -4, 77.4, 0, 3, 0);
    flower(f, -1.4, 71, 4, 2.6, 2);
    flower(f, -1.4, 71, -4, 2.6, 3);
  }
}

/** O pastor da frente: camisa de linho, bredzon azul com o debrum claro, solidéu de palha, bolsa de sal e o cajado. */
function herdsman(f: Figure, folk: Folk) {
  person(f, { ...folk, hat: 'none' }, { hands: [[11, 28, 6.4], [2, 17, -9.6]], walk: true, legs: '#4a382b' }, 0, 0, 0, 1.04, LINEN);
  const n = f.pick(4, 6, 8);
  f.column([[15, 7.5, 8.5, 0.6], [23, 5.8, 7.1, 1], [31, 6.4, 7.7, 0.6], [36, 4.4, 6, 0.2]], n, BLUE, { soft: 55, grad: [0.84, 1.08, 15, 34] }, 0, [false, false]);
  for (const s of [1, -1]) f.ball(0.4, 33, s * 7.4, 3.6, 3.4, 3.3, BLUE);
  if (!f.far) {
    f.leaf([[7, 33, -1.8], [7.4, 24, -1.5], [8.4, 15.4, -2], [8.4, 15.4, 2], [7.4, 24, 1.5], [7, 33, 1.8]], WHITE);
    f.column([[14.6, 7.7, 8.7, 0.6], [16.2, 7.4, 8.4, 0.6]], n, RED, { soft: 60 }, 0, [false, false]);
    f.ball(-1.6, 17.6, 9.6, 3, 3.8, 1.8, LEATHER);
    f.rod([-1, 33, -6], [-1, 20, 9.6], 0.6, LEATHER);
  }
  f.ball(0.2, 48.6, 0, 6.7, 4, 6.7, '#e3c274', { soft: 60 });
  f.rod([12, 0.6, 6.8], [10.6, 55, 6.2], 1, WOOD, 1, f.pick(3, 3, 5));
}

/** A moça do fim da fila: saia vermelha, avental, chapéu de palha, a cesta de flores no braço e a vara. */
function maid(f: Figure, folk: Folk) {
  person(f, { ...folk, hat: 'straw', hatColor: '#e6c67c' }, { hands: [[10, 24, 7.4], [9.6, 30, -7]], skirt: RED, apron: WHITE, walk: true }, 0, 0, 0, 0.97, LINEN);
  f.column([[19.4, 5.2, 6.4, 0.2], [25, 5, 6.5, 0.4], [30.4, 5.9, 7.6, 0.5]], f.pick(4, 6, 8), BLUE, { soft: 55 }, 0, [false, false]);
  f.rod([12, 6, -7.4], [6, 52, -6.6], 0.8, WOOD);
  const at: V3 = [9.6, 19.5, 8.4];
  f.column([[at[1] - 3, 3.8, 3.8, at[0]], [at[1] + 1.6, 5, 5, at[0]]], f.pick(4, 6, 8), WOOD, { soft: 50 }, at[2]);
  for (let i = 0; i < f.pick(1, 3, 4); i++) flower(f, at[0] + Math.cos(i * 1.9) * f.pick(0, 2.6, 2.6), at[1] + 2.6, at[2] + Math.sin(i * 1.9) * f.pick(0, 2.6, 2.6), f.pick(4.6, 2.6, 2.4), i);
}

export function desalpeFigure(part: FetePart, folk: Folk, d: Detail) {
  const f = new Figure(d);
  if (part === 'guia') dressed(f, 'cow', () => (crown(f), bell(f, 11)));
  else if (part === 'bicho') dressed(f, 'cow', () => (garland(f), bell(f, 8)));
  else if (part === 'carga') mule(f);
  else if (part === 'pastor') herdsman(f, folk);
  else maid(f, folk);
  return f;
}
