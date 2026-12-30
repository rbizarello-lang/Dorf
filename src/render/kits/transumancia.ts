import type { FetePart } from '../fete';
import { drawBeast, dressed, horns } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail, type Paint } from './figura';
import { person, type Folk } from './gente';

// Transumância (`Theme.fete`, `fete.ts`), a subida dos rebanhos da Crau para os Alpes em junho: o pastor de capa de burel e chapéu de feltro; os
// menons, bodes castrados do Rove de chifres em lira e chocalho grande na coleira de madeira; os floucats, carneiros de tufos de lã tingida
// deixados no lombo; as ovelhas merinas com a marca de tinta do dono; o burro cinza de cangalha, com os cordeiros que não aguentam a marcha
// nos cestos; e o ajudante com um cordeiro nos ombros. Em milésimos, de frente para +x. A lã leva a cor da instância.

const WOOD = '#9a6b3f', BRASS = '#c2923c', LEATHER = '#5b3a24', BUREL = '#8a6242', FELT = '#2e2824', LINEN = '#f1e8d6', WICKER = '#b98a4c';
const RED = '#cf3b2e', BLUE = '#3f64a8', YELLOW = '#eebc36', LAMB = '#fbf5e8', SKIN = '#e6cdb4';

/** Coleira de madeira (chambis) em volta do pescoço e o chocalho bojudo pendurado nela; vai com a cabeça, que pasta. */
function clapper(f: Figure, x: number, y: number, w: number, h: number, r: number) {
  const n = f.pick(4, 6, 8);
  f.limb([[x - 1.4, y - 0.8, 0, w, h], [x + 1.4, y + 0.8, 0, w, h]], n, WOOD, { soft: 40 });
  if (f.near) f.limb([[x - 0.5, y - 0.3, 0, w + 0.3, h + 0.3], [x + 0.5, y + 0.3, 0, w + 0.3, h + 0.3]], n, RED, { soft: 40 });
  const top = y - h * 0.9, c = x + 1.6;
  f.column([[top - r * 2.1, r * 0.72, r * 0.84, c], [top - r * 1.2, r, r * 1.12, c], [top - r * 0.4, r * 0.86, r, c], [top, r * 0.4, r * 0.5, c]], f.pick(4, 6, 9), BRASS, { soft: 55, grad: [0.72, 1.14, top - r * 2, top] }, 0, [false, true]);
}

/** A merina da Crau: lã cor de palha até a testa, cara e patas claras. */
const MERINO = { coat: ((x) => (x > 28 ? SKIN : ['#ffffff', 1])) as Paint, legPaint: '#cdb294', muzzle: '#dcb7a2', earPaint: '#e2c8ad' };

function ewe(f: Figure) {
  dressed(f, 'sheep', () => {}, MERINO);
  // A marca do dono, de tinta, na garupa.
  f.ball(-15, 45, 0, 6.6, 3.2, 6.6, RED, { soft: 80 });
}

/** Floucat: carneiro de chifres enrolados, com três tufos grandes tingidos em fila no lombo. */
function flocked(f: Figure) {
  dressed(f, 'sheep', () => {
    horns(f, [[28, 46, 4], [23, 51, 8.6], [17.6, 46, 12], [20, 38.6, 13.6], [27, 38, 14.6]], 2.7, '#c9b48c', f.pick(3, 3, 5));
    clapper(f, 19.6, 36, 8.4, 9.6, 4.4);
  }, MERINO);
  for (const [x, c] of [[-17, RED], [-3.4, YELLOW], [10, BLUE]] as const) {
    f.ball(x, 50.4, 0, 6.8, 6.2, 6.8, c, { soft: 85, grad: [0.8, 1.1, 45, 56] });
    if (f.near) for (const s of [1, -1]) f.ball(x + s, 48.6, s * 5.6, 4.4, 4.2, 4.2, c, { soft: 85 });
  }
}

/** Menon: o bode castrado do Rove, ruivo, de chifres compridos e torcidos. */
function wether(f: Figure) {
  const RUST = '#8d4526';
  dressed(f, 'goat', () => clapper(f, 15.4, 38.6, 6, 8.4, 5.6), {
    coat: (x, y) => (x > 20 && y > 46 ? '#7a3a20' : RUST), legPaint: '#5e2d1b', muzzle: '#4e2718', earPaint: '#7a3a20', tailPaint: '#6d351f', ear: [[24, 54, 4], [21, 46.4, 11.4], 2.1], extra: undefined,
    crown: (g) => {
      horns(g, [[24, 56, 2.2], [20.6, 65, 6.4], [19.6, 74, 8.4], [16, 82, 7.6], [12.6, 90, 12.6]], 2.2, '#8a7458', g.pick(3, 3, 5));
      if (!g.far) g.limb([[35, 43, 0, 1.8, 1.6], [34.4, 33, 0, 0.4, 0.4]], 3, '#4e2718');
    },
  });
}

/** Cordeiro só até o peito, saindo do cesto: a cabeça olha para `dir` e as orelhas caem. */
function lambHead(f: Figure, x: number, y: number, z: number, dir: number, out: number) {
  f.limb([[x - dir * 1.4, y - 5, z, 3.4, 3.8], [x, y + 1.4, z + out * 0.4, 3, 3.2], [x + dir * 3.4, y + 3, z + out, 2.7, 2.7], [x + dir * 7, y + 1, z + out * 1.6, 1.5, 1.6]], f.pick(3, 4, 6), LAMB, { soft: 70 });
  if (f.far) return;
  for (const s of [1, -1]) f.leaf([[x + dir, y + 5, z + out * 0.4 + s * 2], [x - dir * 0.6, y + 2.4, z + out * 0.4 + s * 6], [x + dir * 2.4, y + 3.4, z + out * 0.4 + s * 2.6]], SKIN);
}

function donkey(f: Figure) {
  // O cinza é do kit: a cor da instância é a da lã.
  f.place(0, 0, 0, 1, () => drawBeast(f, 'donkey'), '#9a9189');
  const n = f.pick(5, 7, 10);
  // Manta listrada por baixo da cangalha.
  for (const s of [1, -1]) f.leaf([[-17, 45.8, 0], [9, 45.8, 0], [9, 41, s * 9.6], [9, 30, s * 11.4], [-17, 30, s * 11.4], [-17, 41, s * 9.6]], RED);
  f.box(22, 3, 19, -4, 45.4, 0, LEATHER);
  for (const s of [1, -1]) {
    // Cesto de vime de cada lado, com dois cordeiros à boca dele.
    f.column([[21, 9.4, 5, -4], [27, 11.4, 6.6, -4], [38, 12.6, 7.4, -4]], n, WICKER, { soft: 45, grad: [0.74, 1.06, 21, 38] }, s * 18.4, [true, true]);
    if (!f.far) f.column([[36.4, 13, 7.8, -4], [39.2, 13, 7.8, -4]], n, WOOD, { soft: 50 }, s * 18.4, [false, false]);
    lambHead(f, 1.6, 42, s * 18, 1, s * 1.4);
    if (!f.far) lambHead(f, -10, 41.4, s * 18.4, -1, s * 1.8);
  }
  // O guarda-chuva grande de pastor, fechado, e o caldeirão, por cima de tudo.
  f.limb([[-24, 51.4, 0, 0.8, 0.8], [-18, 51.8, 0, 3, 3], [6, 52, 0, 2, 2], [15, 52, 0, 0.6, 0.6]], f.pick(3, 5, 6), BLUE, { soft: 60 });
  if (!f.far) f.column([[53, 4.4, 4.4, -6], [58, 5.4, 5.4, -6], [59, 4.6, 4.6, -6]], f.pick(5, 6, 9), FELT, { soft: 55 }, 0);
}

/** Chapéu de feltro preto de aba larga. */
function felt(f: Figure, x: number, y: number, s: number) {
  f.column([[y + 1.2 * s, 10.4 * s, 10 * s, x], [y + 2.6 * s, 6.8 * s, 6.6 * s, x], [y + 7 * s, 5.4 * s, 5.2 * s, x], [y + 7.8 * s, 1.4 * s, 1.4 * s, x]], f.pick(5, 7, 10), FELT, { soft: 34, grad: [0.86, 1.25, y, y + 8 * s] }, 0, [true, true]);
}

/** O pastor da frente: a capa comprida de burel, aberta sobre a camisa, a sacola e o cajado mais alto que ele. */
function shepherd(f: Figure, folk: Folk) {
  person(f, { ...folk, hat: 'none' }, { hands: [[12.4, 28, 6.4], [2, 20, -7]], walk: true, legs: '#54463a' }, 0, 0, 0, 1.04, LINEN);
  f.worn(0, 17.7, 34, false, () => f.column([[9, 8.6, 10.4, -1.2], [22, 7, 9.2, -0.8], [32, 5.8, 8.6, -0.4], [37, 3.6, 4.8, -0.2]], f.pick(5, 7, 10), BUREL, { soft: 60, grad: [0.76, 1.1, 9, 36] }, 0, [false, true]));
  f.worn(0, 17.7, 34, false, () => f.leaf([[4.6, 36.4, -1.4], [6.4, 24, -2.6], [7.8, 9.6, -4], [7.8, 9.6, 4], [6.4, 24, 2.6], [4.6, 36.4, 1.4]], LINEN));
  if (!f.far) {
    f.column([[34.4, 6, 7.8, -0.4], [37.6, 4, 5, -0.2]], f.pick(4, 6, 8), '#a1764f', { soft: 60 }, 0, [false, false]);
    f.leaf([[7, 21.6, -3], [7, 24, -3], [7, 24, 3], [7, 21.6, 3]], RED);
    f.ball(-1, 19, 11, 3.4, 4.2, 2, LEATHER);
  }
  felt(f, 1, 44, 1.04);
  const n = f.pick(3, 3, 5);
  f.rod([13.4, 0.6, 7], [12, 58, 6.4], 1.05, WOOD, 1, n);
  if (!f.far) f.limb([[12, 57, 6.4, 1, 1], [12.4, 62, 6.4, 1, 1], [15.4, 63.6, 6.4, 0.9, 0.9], [17.4, 60.4, 6.4, 0.7, 0.7]], n, WOOD);
}

/** O ajudante que fecha a fila: colete azul, faixa vermelha na cintura e um cordeiro nos ombros, seguro pelas patas. */
function helper(f: Figure, folk: Folk) {
  person(f, { ...folk, hat: 'none' }, { hands: [[7.4, 30, 5], [7.4, 30, -5]], walk: true, legs: '#6a5a48' }, 0, 0, 0, 0.98, LINEN);
  const n = f.pick(4, 6, 8);
  f.column([[17, 5.7, 7, 0.2], [23, 5.4, 6.8, 0.4], [31, 5.9, 7.8, 0.4], [34.6, 4.2, 6, 0.2]], n, BLUE, { soft: 55, grad: [0.82, 1.08, 17, 33] }, 0, [false, false]);
  if (!f.far) f.column([[16.4, 6.2, 7.4, 0.2], [19.4, 5.9, 7.2, 0.2]], n, RED, { soft: 60 }, 0, [false, false]);
  felt(f, 1, 41.2, 0.94);
  // Deitado na nuca, de um ombro ao outro, com a cabeça de um lado e as patas juntas na frente.
  f.limb([[-1.6, 34, -13, 3, 3.2], [-4.2, 36.6, -6, 4.2, 4.4], [-5, 37.4, 0, 4.4, 4.6], [-4.2, 36.8, 6, 4.2, 4.4], [-1, 36.4, 12, 3, 3.2]], f.pick(4, 5, 7), LAMB, { soft: 70 });
  f.limb([[-0.6, 37, 12, 2.8, 2.8], [2.4, 39.4, 14.4, 2.8, 2.8], [6.6, 38, 15.6, 1.5, 1.6]], f.pick(3, 4, 6), LAMB, { soft: 70 });
  for (const s of [1, -1]) {
    const from: V3 = [-1, 34.6, s * 10], to: V3 = [7.4, 29.6, s * 3.4];
    f.rod(from, to, 1.3, SKIN, 0.9);
  }
}

export function transumanciaFigure(part: FetePart, folk: Folk, d: Detail) {
  const f = new Figure(d);
  if (part === 'guia') wether(f);
  else if (part === 'enfeitado') flocked(f);
  else if (part === 'bicho') ewe(f);
  else if (part === 'carga') donkey(f);
  else if (part === 'pastor') shepherd(f, folk);
  else helper(f, folk);
  return f;
}
