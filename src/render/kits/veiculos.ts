import * as THREE from 'three/webgpu';
import { drawBeast } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';

// O que anda pela estrada e pelo trilho: trem, carroça, carro de boi, tropa, trenó e caravana. Medidas em milésimos, frente em +x, o
// chão em y = 0. As rodas giram com o caminho andado (`Figure.wheel`) e as bielas da locomotiva acompanham (`Figure.crank`); por isso
// o peso de cada roda é inteiro (1 ou 2): o ângulo que o `Life` manda dá a volta em 2π.

const COAL = '#26241f', STEEL = '#8d9196', BRASS = '#d0a548', TIRE = '#4a4d50', WOOD = '#7a5a3c', DARK = '#33291f', LAMP = '#ffd98a', PANE = '#ffe2a8', PALE_ROOF = '#cfc9ba', CANVAS = '#f1e8d3';

/** Escala do kit no jogo, sobre os milésimos do desenho. Raio que dita o passo, já nela: quem anda `d` gira `d / ROLL` (as rodas de peso 1 têm este raio). */
const VEHICLE_SCALE = 1.3, TRAIN_SCALE = 2;
/** Meia bitola do trilho desenhado na peça (`tileBuilder`): o meio da bandagem das rodas do trem na escala dele. */
export const RAIL_GAUGE = 0.0165 * TRAIN_SCALE;
export const ROLL = { steam: 0.0105 * TRAIN_SCALE, coach: 0.0075 * TRAIN_SCALE, cart: 0.017 * VEHICLE_SCALE, oxcart: 0.017 * VEHICLE_SCALE };
export const vehicleScale = (kind: string) => (kind === 'steam' ? TRAIN_SCALE : VEHICLE_SCALE);

const drum = (r0: number, r1: number, len: number, x: number, y: number, n: number, z = 0) => new THREE.CylinderGeometry(r1, r0, len, n, 1, false).rotateZ(-Math.PI / 2).translate(x, y, z);
/** Vidro nas duas laterais. */
const panes = (f: Figure, x: number, y: number, w: number, h: number, z: number, frame?: string) => {
  for (const s of [1, -1]) {
    const q = (dx: number, dy: number, zz: number): V3[] => [[x - w / 2 - dx, y - dy, zz * s], [x + w / 2 + dx, y - dy, zz * s], [x + w / 2 + dx, y + h + dy, zz * s], [x - w / 2 - dx, y + h + dy, zz * s]];
    if (frame && f.near) f.leaf(q(1, 1, z + 0.35), frame);
    f.leaf(q(0, 0, z + 0.8), PANE, { glow: 1 });
  }
};
/** Teto abaulado, com beiral, ao longo de x. */
function roof(f: Figure, x0: number, x1: number, y: number, h: number, w: number, c: string) {
  const n = f.pick(3, 4, 6), v: number[] = [];
  const P = (i: number, x: number, dy = 0): V3 => { const t = (i / n) * 2 - 1; return [x, y + h * (1 - t * t) + dy, t * w]; };
  const quad = (a: V3, b: V3, d: V3, e: V3) => v.push(...a, ...b, ...d, ...a, ...d, ...e);
  for (let i = 0; i < n; i++) {
    quad(P(i, x0), P(i + 1, x0), P(i + 1, x1), P(i, x1));
    for (const [x, s] of [[x0, 0], [x1, 1]] as const) {
      const a = P(i, x), b = P(i + 1, x), lo: V3 = [x, y - 1.4, a[2]], hi: V3 = [x, y - 1.4, b[2]];
      if (s) quad(a, b, hi, lo); else quad(b, a, lo, hi);
    }
  }
  for (const s of [1, -1]) {
    const a: V3 = [x0, y, s * w], b: V3 = [x1, y, s * w], c2: V3 = [x1, y - 1.4, s * w], d: V3 = [x0, y - 1.4, s * w];
    if (s > 0) quad(d, c2, b, a); else quad(a, b, c2, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  f.add(g, c, { soft: 40 });
}

/** Locomotiva a vapor de montanha: tanques laterais, caldeira preta, três eixos ligados por biela. `main` é a cor da casa. */
function locomotive(f: Figure, main: string, det: string, folk: Folk) {
  const n = f.pick(6, 8, 12);
  f.box(78, 3.4, 27, -2, 13.6, 0, COAL);
  // Caldeira, caixa de fumaça e a porta redonda da frente.
  f.add(drum(11, 11, 40, 6, 31, n), det, { soft: 40, grad: [0.8, 1.1, 20, 42] });
  f.add(drum(11.8, 11.8, 11, 31, 31, n), COAL, { soft: 40 });
  if (!f.far) {
    f.add(drum(9, 8, 1.4, 37.2, 31, n), '#3b3a37', { soft: 30 });
    f.add(drum(2, 1.4, 1.6, 38.6, 31, 5), BRASS);
    f.column([[14, 9.6, 7.4, 30], [22, 9.6, 6.4, 30]], 4, COAL, {}, 0, [false, false]);
  }
  if (f.near) for (const x of [-4, 6, 17, 25.4]) f.add(new THREE.CylinderGeometry(11.35, 11.35, 1.1, n, 1, true).rotateZ(-Math.PI / 2).translate(x, 31, 0), BRASS, { soft: 40 });
  // Chaminé de copa larga, domo do vapor e areeiro.
  f.column([[41, 4.4, 4.4, 31], [44, 3.4, 3.4, 31], [57, 3.8, 3.8, 31], [60, 5.8, 5.8, 31], [62, 5.8, 5.8, 31], [62.4, 3.6, 3.6, 31]], f.pick(5, 6, 9), COAL, { soft: 35 });
  if (f.near) f.column([[59.4, 5.95, 5.95, 31], [60.8, 6.1, 6.1, 31]], 9, BRASS, { soft: 35 }, 0, [false, false]);
  f.column([[40, 5.4, 5.4, 12], [47, 5.2, 5.2, 12], [50, 3.4, 3.4, 12], [51, 1, 1, 12]], f.pick(4, 6, 9), BRASS, { soft: 60 });
  if (!f.far) f.column([[41, 3.8, 3.8, 22], [45, 3.6, 3.6, 22], [46.6, 1, 1, 22]], f.pick(4, 5, 7), det, { soft: 60 });
  // Tanques laterais com o filete.
  for (const s of [1, -1]) {
    f.box(30, 17, 6, 4, 17, s * 13.6, main, { grad: [0.84, 1.06, 17, 34] });
    if (f.near) {
      for (const y of [19.4, 31.4]) f.box(26, 0.8, 0.5, 4, y, s * 16.8, BRASS);
      for (const x of [-9, 17]) f.box(0.8, 12.4, 0.5, x, 19.6, s * 16.8, BRASS);
    }
    if (!f.far) f.rod([-12, 41, s * 10.4], [25, 38, s * 11], 0.6, BRASS);
  }
  // Cabine aberta nas laterais, com o maquinista na janela, e a caixa de carvão atrás.
  f.box(22, 19, 33, -24, 17, 0, main, { grad: [0.84, 1.05, 17, 36] });
  for (const s of [1, -1]) for (const x of [-34, -14]) f.box(2, 18, 2.4, x, 36, s * 15.2, main);
  f.box(1.6, 18, 31, -13.8, 36, 0, main);
  if (!f.far) for (const s of [1, -1]) f.leaf([[-12.8, 42, s * 5], [-12.8, 42, s * 12.6], [-12.8, 50, s * 12.6], [-12.8, 50, s * 5]], PANE, { glow: 1 });
  roof(f, -38.4, -10, 54, 4.4, 19, det);
  f.box(9, 20, 28, -39, 15, 0, main, { grad: [0.84, 1.05, 15, 35] });
  for (const [x, z, r] of f.far ? [[-39, 0, 6]] : [[-39, 7, 4.6], [-40, -1, 5.2], [-38.4, -8, 4.4]]) f.ball(x, 35.4, z, 4, r * 0.7, r, COAL, {});
  if (!f.far) person(f, { ...folk, hat: 'cap', hatColor: '#2f3a48' }, { hands: [[7, 30, 9], [7, 30, -4]] }, -25, 12.6, 9.4, 0.8, '#3f5672');
  // Para-choque vermelho, tampões, limpa-trilhos e faróis.
  f.box(2.6, 6, 33, 38, 12.4, 0, '#a8382c');
  f.box(2.4, 6, 33, -44.4, 12.4, 0, '#a8382c');
  for (const s of [1, -1]) {
    if (!f.far) f.add(drum(2.5, 2.9, 4, 41.2, 15.4, 6, s * 10), STEEL), f.add(drum(2.5, 2.9, 3, -46.4, 15.4, 6, s * 10), STEEL);
    f.add(drum(2.7, 3.2, 3.6, 37.6, 23, f.pick(4, 5, 7), s * 11), LAMP, { glow: 1 });
    f.leaf([[39, 12, 0], [39, 12, s * 15], [42, 2.4, s * 13], [46, 1.6, 0]], '#5d6063');
  }
  f.add(drum(2.9, 3.4, 4, 38.4, 44.4, f.pick(4, 5, 7)), LAMP, { glow: 1 });
  // Rodas: três eixos motrizes de 10,5 e o guia de 5,2 (gira duas vezes mais depressa).
  const xs = [15, -5.6, -26.4];
  for (const s of [1, -1]) {
    for (const x of xs) f.wheel(x, 10.5, s * 16.4, 10.5, 3, TIRE, '#a8382c', 8);
    f.at(31, 5.2, 0, 2, () => f.add(new THREE.CylinderGeometry(5.2, 5.2, 2.6, f.pick(5, 7, 9)).rotateX(Math.PI / 2).translate(31, 5.2, s * 15), TIRE, { soft: 30 }));
    if (f.far) continue;
    // Cilindro e biela: os dois lados defasados em um quarto de volta, como nas de verdade.
    f.add(drum(4.2, 4.2, 11, 29.6, 13, f.pick(5, 6, 8), s * 17), det, { soft: 40 });
    const a = s > 0 ? 0.6 : 0.6 + Math.PI / 2, rx = Math.cos(a) * 5.4, ry = Math.sin(a) * 5.4;
    f.crank(rx, ry, () => {
      f.box(xs[0] - xs[2] + 4, 2.2, 1.2, (xs[0] + xs[2]) / 2 + rx, 9.4 + ry, s * 18.7, STEEL);
      if (f.near) for (const x of xs) f.add(new THREE.CylinderGeometry(1.7, 1.7, 2, 6).rotateX(Math.PI / 2).translate(x + rx, 10.5 + ry, s * 19), BRASS);
    });
  }
}

/** Carro de passageiros com varandas nas pontas: faixa de janelas, filetes e teto com lanternim. */
function coach(f: Figure, main: string) {
  f.box(66, 3, 27, 0, 11, 0, COAL);
  f.box(54, 15, 32, 0, 14, 0, main, { grad: [0.84, 1.05, 14, 29] });
  f.box(54, 11, 31, 0, 29, 0, '#e8dcc2');
  for (const x of f.far ? [0] : [-20, -10, 0, 10, 20]) panes(f, x, 30.6, f.far ? 46 : 6.6, 7.6, 15.5, main);
  if (!f.far) for (const s of [1, -1]) {
    f.box(54.4, 1, 0.6, 0, 27.6, s * 16.2, BRASS);
    if (f.near) f.box(54.4, 0.8, 0.6, 0, 16.4, s * 16.2, BRASS);
  }
  // Teto claro: no trilho escuro entre pinheiros, é o que se vê do trem de cima.
  roof(f, -33, 33, 41, 5, 18.6, PALE_ROOF);
  f.box(44, 3, 11, 0, 45.4, 0, '#e8dcc2');
  roof(f, -23.4, 23.4, 48.6, 1.8, 7.4, PALE_ROOF);
  for (const e of [1, -1]) {
    // Varanda: guarda de ferro, colunas e a porta.
    if (f.far) continue;
    for (const s of [1, -1]) {
      f.rod([e * 32, 14, s * 14.6], [e * 32, 41, s * 14.6], 0.75, COAL);
      f.box(5, 0.9, 0.8, e * 29.6, 23, s * 14.8, COAL);
      if (f.near) for (const x of [28.4, 30.4]) f.box(0.5, 9, 0.5, e * x, 14, s * 14.8, COAL);
    }
    f.leaf([[e * 27.3, 14, -4], [e * 27.3, 14, 4], [e * 27.3, 37, 4], [e * 27.3, 37, -4]], WOOD);
    f.box(3.6, 2.4, 3, e * 35, 12, 0, STEEL);
  }
  bogies(f);
}

const bogies = (f: Figure) => {
  for (const s of [1, -1]) for (const x of [-22, 22]) {
    if (f.far) f.at(x, 7.5, 0, 1, () => f.add(new THREE.CylinderGeometry(7.5, 7.5, 2.4, 6).rotateX(Math.PI / 2).translate(x, 7.5, s * 16.2), TIRE));
    else {
      f.wheel(x, 7.5, s * 16.2, 7.5, 2.4, TIRE, '#6b6e71', 6);
      f.box(13, 1.8, 1.4, x, 9.8, s * 18.2, COAL);
    }
  }
};

/** Vagão de carga aberto: toras, barris de leite e caixotes. É a carga da rota, no lugar dos caixotes soltos no teto. */
function wagon(f: Figure, main: string) {
  f.box(66, 3, 27, 0, 11, 0, COAL);
  f.box(60, 2, 31, 0, 14, 0, WOOD);
  for (const s of [1, -1]) {
    f.box(60, 9, 1.6, 0, 16, s * 15, main, { grad: [0.84, 1.06, 16, 25] });
    f.box(1.6, 9, 30, s * 29.6, 16, 0, main, { grad: [0.84, 1.06, 16, 25] });
    if (!f.far) for (const x of [-28, -10, 9, 28]) f.box(1.8, 12, 1.2, x, 14, s * 16.2, DARK);
    if (!f.far) f.box(3.6, 2.4, 3, s * 34.6, 12, 0, STEEL);
  }
  // Toras em pilha, com o topo claro do corte.
  const logs: [number, number][] = f.far ? [[19.6, 0]] : [[20, 9], [20, 0], [20, -9], [27.4, 4.6], [27.4, -4.6]];
  for (const [y, z] of logs) {
    const r = f.far ? 10 : 4.4;
    f.add(new THREE.CylinderGeometry(r, r, 34, f.pick(5, 6, 8), 1, true).rotateZ(Math.PI / 2).translate(-10, y, z), '#7d5b3e', { soft: 50 });
    for (const e of [1, -1]) f.add(new THREE.CircleGeometry(r, f.pick(5, 6, 8)).rotateY((e * Math.PI) / 2).translate(-10 + e * 17, y, z), '#d9b98a');
  }
  if (!f.far) {
    for (const z of [8.6, 0, -8.6]) churn(f, 14, 16, z);
    f.box(12, 10, 13, 23.4, 16, 6, '#a56b3c', { grad: [0.86, 1.05, 16, 26] });
    f.box(10, 8, 11, 23, 16, -8, '#c89a5c');
    if (f.near) f.box(8, 6.6, 9, 23, 26, 5, '#8a5a34');
  } else f.box(16, 12, 26, 20, 16, 0, '#a56b3c');
  bogies(f);
}

/** Latão de leite. */
function churn(f: Figure, x: number, y: number, z: number) {
  f.column([[y, 3.6, 3.6, x], [y + 8, 3.6, 3.6, x], [y + 10.4, 2, 2, x], [y + 12, 2, 2, x], [y + 12.6, 2.8, 2.8, x], [y + 13.6, 2.6, 2.6, x]], f.pick(4, 5, 8), '#b9bec2', { soft: 40 }, z);
}
const barrel = (f: Figure, x: number, y: number, z: number, r: number, h: number) => {
  f.column([[y, r * 0.82, r * 0.82, x], [y + h * 0.5, r, r, x], [y + h, r * 0.82, r * 0.82, x]], f.pick(4, 6, 9), '#96683f', { soft: 55 }, z);
  if (f.near) for (const k of [0.22, 0.74]) f.column([[y + h * k, r * 0.97, r * 0.97, x], [y + h * (k + 0.08), r * 0.99, r * 0.99, x]], 9, '#4b4740', { soft: 55 }, z, [false, false]);
};
const sack = (f: Figure, x: number, y: number, z: number, r: number, c = '#d2bd94') => f.column([[y, r, r * 0.9, x], [y + r * 1.1, r * 1.08, r, x], [y + r * 1.8, r * 0.5, r * 0.5, x], [y + r * 2.1, r * 0.62, r * 0.62, x]], f.pick(4, 5, 7), c, { soft: 60, grad: [0.8, 1.05, y, y + r * 2] }, z);

/** Cavalo de carroça com coalheira, arreio e rédeas. */
function draftHorse(f: Figure) {
  drawBeast(f, 'horse');
  // Arreio: coalheira, cilha e os tirantes que vão até os varais.
  f.limb([[15, 28, 0, 9.4, 2], [18.6, 41, 0, 10, 2], [20, 56, 0, 6.4, 1.8]], f.pick(4, 5, 7), '#4a2f22', { soft: 60 });
  if (f.far) return;
  f.column([[27, 1.6, 11, 2], [40, 1.6, 11.6, 2], [52, 1.6, 8, 2]], 6, '#4a2f22', { soft: 50 }, 0, [false, false]);
  for (const s of [1, -1]) f.rod([18, 40, s * 9.6], [-32, 32, s * 10.4], 0.7, '#4a2f22');
}

/** Onde a corda prende na garupa do cavalo da barca: x e y em milésimos. */
export const TOW_HITCH = [-26, 38] as const;
/** O cavalo que puxa a barca, com o condutor montado de lado (o "jager"), e a trave dos tirantes atrás. */
export function towHorseFigure(blanket: string, folk: Folk, d: Detail) {
  const f = new Figure(d);
  draftHorse(f);
  for (const s of [1, -1]) f.leaf([[-14, 51, 0], [8, 51, 0], [8, 44, s * 10.8], [8, 34, s * 11.6], [-14, 34, s * 11.6], [-14, 44, s * 10.8]], blanket);
  if (!f.far) f.rod([-32, 32, -10.4], [-32, 32, 10.4], 1, DARK);
  person(f, folk, { sit: true, hands: [[10, 23, 4], [10, 23, -4]] }, -3, 53, 0, 1, '#7a2f28');
  return f;
}

/** Carroça de duas rodas altas: caçamba de tábuas, sacos, barris, o carroceiro no banco e a lanterna. */
function cart(f: Figure, main: string, det: string, folk: Folk, lantern: boolean) {
  const y0 = 20;
  f.box(52, 2.4, 30, 0, y0, 0, WOOD);
  for (const s of [1, -1]) {
    // Fueiros e duas tábuas com vão no meio: a carga aparece.
    f.box(52, 4.4, 1.4, 0, y0 + 2.4, s * 15, main, { grad: [0.85, 1, y0, y0 + 12] });
    f.box(52, 4, 1.4, 0, y0 + 8.4, s * 15.6, main);
    if (!f.far) for (const x of [-24.6, -8, 8, 24.6]) f.box(1.8, 12.4, 1.2, x, y0 + 1, s * 16.4, DARK);
    f.rod([24, y0 + 2, s * 10], [56, 30, s * 10.4], 1.1, DARK);
    f.wheel(-2, 17, s * 19.4, 17, 2.8, '#4a4038', det, 8);
  }
  f.box(1.4, 9, 29, -25.4, y0 + 2.4, 0, main);
  if (!f.far) f.rod([-2, 17, -19], [-2, 17, 19], 1.4, DARK);
  // Toldo de linho sobre arcos, como a huifkar holandesa e a carroça coberta da Provença: é a mancha clara que mostra a carroça de longe.
  f.add(new THREE.CylinderGeometry(16.6, 16.6, 30, f.pick(6, 8, 12), 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 1.3, 1).translate(-11, y0 + 12, 0), CANVAS, { soft: 40, grad: [0.86, 1.06, y0 + 12, y0 + 34] });
  for (const e of [1, -1]) f.add(new THREE.CircleGeometry(16, f.pick(6, 8, 12), 0, Math.PI).rotateY((e * Math.PI) / 2).scale(1, 1.3, 1).translate(-11 + e * (e > 0 ? 9 : 14.6), y0 + 12, 0), '#8d7c60');
  if (f.near) for (const x of [-25.4, -11, 3.4]) f.add(new THREE.CylinderGeometry(17, 17, 1.2, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 1.3, 1).translate(x, y0 + 12, 0), '#cdbf9f', { soft: 40 });
  if (!f.far) {
    sack(f, -17, y0 + 2.4, 7, 6.6);
    sack(f, -17, y0 + 2.4, -7, 6.4, '#c4ab7e');
    sack(f, -6, y0 + 2.4, 7.6, 6, '#dcc9a2');
    barrel(f, -5, y0 + 2.4, -6.6, 6.4, 14);
    if (f.near) sack(f, -14, y0 + 14, 0, 5.6, '#cdb58a');
  }
  // Banco e carroceiro.
  f.box(7, 1.8, 26, 11, 33, 0, WOOD);
  if (!f.far) for (const s of [1, -1]) f.box(2, 10, 1.6, 11, y0 + 3, s * 11, WOOD);
  person(f, folk, { sit: true, hands: [[10, 23, 4], [10, 23, -4]] }, 10, 34.8, 0, 0.92, det);
  if (!f.far) for (const s of [1, -1]) f.rod([20, 44, s * 4], [66, 50, s * 5], 0.35, '#4a2f22');
  if (lantern) {
    f.rod([24, y0 + 10, 14.6], [24, 41, 14.6], 0.8, DARK);
    f.box(5.4, 6, 5.4, 24, 36.4, 14.6, LAMP, { glow: 1 });
    f.column([[42.4, 3.8, 3.8, 24], [45, 0.5, 0.5, 24]], 4, '#2a2622', {}, 14.6, [true, false]);
  }
}

/** Carro de boi: a junta sob a canga, o cabeçalho e o carro de rodas maciças com fueiros e a carga. O carro vai no mesmo kit. */
function oxcart(f: Figure, main: string, det: string, folk: Folk, kind: 'zebu' | 'ox') {
  // Os bois ficam à frente da origem, o carro atrás, como o comboio de sempre.
  for (const s of [1, -1]) f.onWheels(() => f.place(56, 0, s * 13.6, 0.86, () => drawBeast(f, kind)));
  f.limb([[73, 42, -20, 1.9, 1.9], [73, 44, 0, 2.2, 2.2], [73, 42, 20, 1.9, 1.9]], f.pick(3, 4, 5), WOOD);
  f.rod([73, 42, 0], [-2, 27, 0], 1.7, WOOD, 2.2, f.pick(3, 4, 5));
  f.box(60, 3, 32, -31, 25.6, 0, WOOD, { grad: [0.9, 1, 25, 29] });
  for (const s of [1, -1]) {
    // Roda maciça de três tábuas com os dois olhos.
    f.at(-30, 17, 0, 1, () => {
      f.add(new THREE.CylinderGeometry(17, 17, 3.6, f.pick(7, 10, 14)).rotateX(Math.PI / 2).translate(-30, 17, s * 21), '#6f4d33', { soft: 30 });
      if (f.far) return;
      f.box(3, 31, 1, -30, 1.5, s * 23.2, '#4d3626');
      for (const k of [1, -1]) f.add(new THREE.CircleGeometry(3.6, f.pick(4, 5, 7)).rotateY(s > 0 ? 0 : Math.PI).translate(-30 + k * 8.4, 17, s * 23), '#2e211a');
      f.add(new THREE.CylinderGeometry(2.6, 3.2, 5, 6).rotateX((s * Math.PI) / 2).translate(-30, 17, s * 24), DARK);
    });
    for (const x of f.far ? [-58, -4] : [-58, -44, -30, -17, -4]) f.rod([x, 27, s * 15], [x, 47, s * 17], 1, WOOD);
    // Esteira trançada entre os fueiros.
    f.leaf([[-58, 28.6, s * 15.4], [-4, 28.6, s * 15.4], [-4, 41, s * 16.6], [-58, 41, s * 16.6]], main);
    if (f.near) for (const y of [32, 36.4]) f.box(54, 0.8, 0.8, -31, y, s * 16.4, DARK);
  }
  // Feixes na carga, com as pontas para trás, e a coberta amarrada por cima.
  f.limb([[-60, 33, 0, 12, 5], [-46, 37, 0, 14.6, 9], [-24, 38, 0, 14.8, 9.6], [-3, 34, 0, 12, 6]], f.pick(4, 6, 9), '#b3b552', { soft: 60, grad: [0.75, 1.1, 27, 48] });
  if (!f.far) {
    for (let i = 0; i < f.pick(0, 3, 6); i++) f.limb([[-58, 33 + (i % 3) * 3, -10 + i * 4, 1.8, 1.8], [-70, 31 + (i % 2) * 5, -11 + i * 4.4, 0.6, 0.6]], 3, i % 2 ? '#9aa646' : '#c8bd62');
    for (const x of [-44, -20]) f.column([[28, 1, 15.6, x], [40, 1, 15.2, x], [48, 1, 7, x]], 6, det, { soft: 50 }, 0, [false, true]);
    // O carreiro a pé, com a vara de ferrão, ao lado da junta.
    f.onWheels(() => person(f, folk, { walk: true, hands: [[8, 30, 4], [1.5, 16.5, -9.6]] }, 26, 0, 25, 1.25, det));
    f.rod([24, 34, 32], [70, 60, 22], 0.6, WOOD);
  }
}

/** Mula de tropa: cangalha, duas bruacas de couro e o fardo coberto. */
function packMule(f: Figure, det: string) {
  f.place(0, 0, 0, 1, () => drawBeast(f, 'mule'), '#7a5a42');
  f.box(26, 3, 20, -3, 45.4, 0, DARK);
  for (const s of [1, -1]) {
    f.limb([[-14, 37, s * 14, 5, 7.6], [8, 37, s * 14, 5, 7.6]], f.pick(4, 4, 6), det, { soft: 40, grad: [0.8, 1.05, 30, 45] }, 3.4);
    if (f.near) for (const x of [-9, 3]) f.box(1.6, 15.4, 1, x, 29.6, s * 19, DARK);
  }
  f.limb([[-13, 52, 0, 8, 5], [-3, 53.4, 0, 9.6, 6.4], [7, 52, 0, 8, 5]], f.pick(4, 5, 7), '#d9c08a', { soft: 60 });
  if (!f.far) f.column([[47, 1, 10.4, -3], [56, 1, 9.6, -3], [60.4, 1, 3, -3]], 6, '#6a4a32', { soft: 50 }, 0, [false, true]);
}

/** Rena de tiro com o arreio de lã e o guizo. */
function sledDeer(f: Figure, det: string) {
  drawBeast(f, 'reindeer');
  f.limb([[14, 23, 0, 10.4, 2], [17, 36, 0, 10.8, 2.2], [18.6, 48, 0, 7, 2]], f.pick(4, 5, 7), det, { soft: 60 });
  if (f.far) return;
  f.column([[22, 1.8, 11, 0], [36, 1.8, 11.4, 0], [47.6, 1.8, 7, 0]], 6, det, { soft: 50 }, 0, [false, true]);
  for (const s of [1, -1]) f.rod([16, 33, s * 10.6], [-36, 18, s * 11], 0.7, '#4a2f22');
  f.ball(19, 29, 9, 2, 2, 2, BRASS), f.ball(19, 29, -9, 2, 2, 2, BRASS);
}

/** Trenó de patins recurvados: encosto alto, pele no banco, quem conduz e os presentes de lenha e sacos. */
function sled(f: Figure, main: string, det: string, folk: Folk) {
  for (const s of [1, -1]) {
    f.limb([[-34, 1.2, s * 12.6, 1.3, 1.2], [22, 1.2, s * 12.6, 1.3, 1.2], [33, 5, s * 12.6, 1.2, 1.2], [37, 13, s * 12.6, 1.1, 1.1], [32, 17, s * 12.6, 0.9, 0.9]], f.pick(3, 3, 5), DARK);
    if (!f.far) for (const x of [-22, 0, 18]) f.rod([x, 1.6, s * 12.6], [x, 14, s * 11], 0.9, DARK);
    // Lateral recortada, mais alta no encosto.
    f.leaf([[-31, 14, s * 15.4], [27, 14, s * 14], [31, 21, s * 14], [16, 22, s * 15], [-8, 22, s * 15.8], [-20, 27, s * 16], [-32, 38, s * 15.4]], main);
    if (f.near) f.limb([[31, 21, s * 14.2, 0.8, 0.8], [16, 22, s * 15.2, 0.8, 0.8], [-8, 22, s * 16, 0.8, 0.8], [-20, 27, s * 16.2, 0.8, 0.8], [-32, 38, s * 15.6, 0.8, 0.8]], 3, det);
  }
  f.box(58, 2, 28, -2, 13, 0, WOOD);
  f.leaf([[-31, 14, -15.4], [-31, 14, 15.4], [-33, 38, 14], [-33, 38, -14]], main);
  f.limb([[-24, 22, 0, 13, 4], [-12, 21, 0, 13.4, 4.6]], f.pick(4, 5, 7), '#c9b9a0');
  person(f, folk, { sit: true, hands: [[11, 24, 4], [11, 24, -4]] }, -17, 25, 0, 0.94, det);
  if (f.far) { f.ball(12, 21, 0, 12, 8, 11, '#c8b088', {}); return; }
  sack(f, 4, 15, 6.6, 6, '#c8b088');
  sack(f, 5, 15, -6.6, 5.6, '#a88c62');
  for (const [y, z] of [[17.4, 6], [17.4, 0], [17.4, -6], [21.8, 3], [21.8, -3]] as const) f.add(new THREE.CylinderGeometry(2.6, 2.6, 13, f.pick(3, 5, 7)).rotateZ(Math.PI / 2).translate(19.4, y, z), (x) => (Math.abs(x - 19.4) > 6 ? '#e0c39a' : '#7d5b3e'), { soft: 40 });
  for (const s of [1, -1]) f.rod([-8, 37, s * 4], [32, 34, s * 8], 0.35, '#4a2f22');
}

/** Bicho de caravana: manta de franjas, cestos e, no de trás, a pilha de fardos; o da frente leva o condutor. */
function packBeast(f: Figure, kind: string, main: string, det: string, folk: Folk | null) {
  drawBeast(f, kind);
  const y = kind === 'camel' ? 62 : kind === 'llama' ? 48 : kind === 'donkey' ? 45 : 50, x = kind === 'camel' ? -4 : -3, w = kind === 'camel' ? 13 : 11;
  // Manta caída dos dois lados, com a barra.
  for (const s of [1, -1]) {
    f.leaf([[x - 12, y + 0.8, 0], [x + 10, y + 0.8, 0], [x + 10, y - 7, s * w * 0.98], [x + 10, y - 19, s * w], [x - 12, y - 19, s * w], [x - 12, y - 7, s * w * 0.98]], det);
    if (!f.far) f.leaf([[x - 12.4, y - 16, s * (w + 0.3)], [x + 10.4, y - 16, s * (w + 0.3)], [x + 10.4, y - 20, s * (w + 0.3)], [x - 12.4, y - 20, s * (w + 0.3)]], main);
    f.column([[y - 17, 6, 4.4, x - 1], [y - 5, 7.4, 5.6, x - 1]], f.pick(4, 5, 7), '#c39a5c', { soft: 50, grad: [0.76, 1.06, y - 17, y - 5] }, s * (w + 4.6), [true, true]);
  }
  if (folk) person(f, folk, { sit: true, hands: [[9, 24, 5], [9, 24, -5]] }, x, y + 3, 0, 1, main);
  else {
    f.limb([[x - 11, y + 5, 0, 8, 4.6], [x, y + 6, 0, 9, 5.6], [x + 9, y + 5, 0, 8, 4.6]], f.pick(4, 5, 7), main, { soft: 60 });
    if (!f.far) f.limb([[x - 7, y + 14, 0, 6, 3.6], [x + 5, y + 14, 0, 6, 3.6]], f.pick(4, 5, 6), '#d8c49a', { soft: 60 });
  }
}

export type VehiclePart = 'head' | 'car' | 'load';
export interface VehicleLook { colors: [string, string]; folk: Folk; animal: string; lantern: boolean }

/** O veículo do tema, por parte: o que puxa (`head`), o que segue (`car`) e, no trem, o vagão de carga (`load`). */
export function vehicleFigure(kind: string, part: VehiclePart, { colors: [main, det], folk, animal, lantern }: VehicleLook, d: Detail): Figure | null {
  const f = new Figure(d);
  const pack = animal === 'camel' || animal === 'llama' || animal === 'horse' || animal === 'donkey' ? animal : 'horse';
  switch (kind) {
    case 'steam': part === 'head' ? locomotive(f, main, det, folk) : part === 'car' ? coach(f, main) : wagon(f, det); return f;
    case 'cart': if (part === 'load') return null; part === 'head' ? draftHorse(f) : cart(f, main, det, folk, lantern); return f;
    case 'oxcart': if (part === 'load') return null; part === 'head' ? oxcart(f, main, det, folk, animal === 'zebu' ? 'zebu' : 'ox') : packMule(f, det); return f;
    case 'sled': if (part === 'load') return null; part === 'head' ? sledDeer(f, det) : sled(f, main, det, folk); return f;
    case 'caravan': if (part === 'load') return null; packBeast(f, pack, main, det, part === 'head' ? folk : null); return f;
    default: return null;
  }
}

/** Quanto cada carro vai atrás de quem puxa, em unidades do jogo. */
export const TRAIN: Record<string, readonly number[]> = Object.fromEntries(Object.entries({ steam: [88, 164], cart: [56], oxcart: [146], sled: [80], caravan: [86, 172] }).map(([k, v]) => [k, v.map((x) => (x * vehicleScale(k)) / 1000)]));

/** Trem inteiro numa figura só (a maria-fumaça que passa num segredo): locomotiva, carro de passageiros e vagão. */
export function trainFigure(colors: [string, string], folk: Folk, d: Detail) {
  const f = new Figure(d);
  locomotive(f, colors[0], colors[1], folk);
  f.place(-88, 0, 0, 1, () => coach(f, colors[0]));
  f.place(-164, 0, 0, 1, () => wagon(f, colors[1]));
  return f;
}
