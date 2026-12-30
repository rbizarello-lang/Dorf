// Primeira coleção dos marcos da A7 (Nova Inglaterra e Capadócia), portada de `scripts/blender/marcos.py`; ver `marcos-a.ts`.
import type { Spec } from './marcos';
import { HOUSE_A } from './marcos-a';
import { C, cos, pi, pyRandom, sin, type Oficina, type V3 } from './marcos-oficina';

// Casa de reuniões da Nova Inglaterra: nave branca com frontão, pórtico e torre octogonal com cúpula e cata-vento.
function meetinghouse(o: Oficina) {
  const { near, rect, hip, gable, endwall, window, post, lathe, ball, rod, turn } = o;
  const { slate, green, oak, dark, gold } = C;
  const white = 'fcf5de';
  const wall = 'e6dbc6';
  rect(0, 0.02, 0, 5.42, 8.19, 0.46, '918779', 0.18);
  rect(0, 0.02, 0.44, 5.22, 8, 4.37, wall, 0.09);
  endwall(0, 0.02, 4.68, 5.25, 8, 1.81, white);
  gable(0, 0.02, 4.63, 5.86, 8.67, 2.05, slate, white);
  rect(0, 0.02, 4.49, 5.68, 8.36, 0.26, white);
  for (const s of [-1, 1]) {
    if (!near) {
      window(s * 1.82, -3.99, 1.24, 0.68, 2.57, white);
      for (const j of [-1, 1]) window(s * 2.61, j * 1.52, 1.24, 0.66, 2.57, white, (s * pi) / 2);
    }
    if (near) {
      for (let j = 0; j < 4; j++) {
        const y = -2.78 + j * 1.84;
        for (const k of [-1, 1]) rect(s * 2.64, y + 0.58 * k, 1.27, 0.15, 0.29, 2.41, green);
        window(s * 2.61, y, 1.24, 0.66, 2.57, white, (s * pi) / 2);
      }
      window(s * 1.82, -3.99, 1.24, 0.68, 2.57, white);
      for (const end of [-1, 1]) rect(s * 2.54, end * 3.97, 0.39, 0.23, 0.22, 4.18, white);
      // Os fundos, vistos da rua.
      for (const k of [-1, 1]) rect(s * 1.3 + 0.58 * k, 4.05, 1.27, 0.29, 0.15, 2.41, green);
      window(s * 1.3, 4.02, 1.24, 0.66, 2.57, white, pi);
      rect(s * 0.98, -4.19, 0.31, 0.29, 0.37, 2.82, white);
      for (let j = 0; j < 3; j++) rect(0, -4.34, 0.14 * j, 2.8 - 0.12 * j, 1.74 - 0.33 * j, 0.16, 'bab2a6');
    }
  }
  rect(0, -3.98, 0.43, 1.65, 0.21, 2.63, green);
  if (near) {
    rect(0, -4.11, 0.43, 0.052, 0.075, 2.61, oak);
    for (const s of [-1, 1]) {
      for (const z of [0.66, 1.75]) rect(s * 0.39, -4.12, z, 0.56, 0.05, 0.88, '336156');
      ball(s * 0.13, -4.18, 1.58, 0.06, gold);
    }
    post(0, -2.6, 10.27, 0.7, 0.063, dark);
  }
  endwall(0, -4.13, 3.05, 2.62, 0.61, 0.71, white);
  gable(0, -4.13, 3.03, 2.8, 0.73, 0.76, slate, white);
  const y = -2.6;
  rect(0, y, 5.61, 2.62, 2.57, 3.21, white, 0.05);
  for (let k = 0; k < 4; k++) {
    const a = (k * pi) / 2;
    const [x, v] = turn([0, -1.31, 0], a, 0, y);
    window(x, v, 6.93, 1.04, 1.4, white, a, green);
    if (near) {
      const [X, Y] = turn([0, -1.55, 0], a, 0, y);
      for (let j = 0; j < 4; j++) rect(X, Y, 7.08 + j * 0.21, 0.94, 0.06, 0.083, '84a296', 0, a);
    }
  }
  rect(0, y, 8.62, 3.01, 3.01, 0.26, white, 0.06);
  hip(0, y, 8.88, 3.12, 3.12, 0.57, 1.72, slate);
  for (let j = 0; j < 8; j++) {
    const a = (j + 0.5) * pi / 4;
    post(cos(a) * 0.95, y + sin(a) * 0.95, 9.18, 1.79, 0.137, white, near ? 6 : 4);
  }
  if (near)
    lathe(0, y, [[9.63, 0.6], [9.84, 0.4], [10.31, 0.29], [10.93, 0.09]], gold);
  lathe(0, y, [[10.87, 1.05], [11.12, 1.26], [11.56, 0.87], [15.17, 0.05]], [white, slate, '536777']);
  post(0, y, 15.11, 0.97, 0.046, gold, 4);
  if (near) {
    ball(0, y, 15.26, 0.18, gold);
    rod([-0.76, y, 15.78], [0.72, y, 15.78], 0.067, gold);
    rod([0.32, y, 15.78], [0.94, y, 15.78], 0.24, gold, 0);
    rect(-0.58, y, 15.62, 0.37, 0.073, 0.35, gold);
  }
}

// Igreja bizantina de planta em cruz da Capadócia: cúpula sobre tambor de oito janelas, três absides e portal em arco.
function bizantina(o: Oficina) {
  const { near, rect, hip, gable, endwall, window, post, lathe, rod, turn, arch, door, cross } = o;
  const { stone, brick, red, trim, cream, gold, blue } = C;
  const tuff = 'd6a77b';
  rect(0, 0, 0, 6, 5.41, 3.28, tuff, 0.26);
  hip(0, 0, 3.18, 6.55, 6.55, 1.34, 3.22, red);
  for (let i = 0; i < 2; i++) {
    const a = (i * pi) / 2;
    rect(0, 0, 0, 3.42, 7, 4.69, stone, 0.15, a);
    endwall(0, 0, 4.68, 3.42, 7, 1.31, stone, a);
    gable(0, 0, 4.58, 3.93, 7.43, 1.49, brick, 'db7545', a);
    if (near) {
      for (const z of [0.57, 2.86, 4.24]) rect(0, 0, z, 3.61, 7.06, 0.15, red, 0, a);
      for (const side of [-1, 1]) {
        if (i) window(side * 3.52, 0, 1.36, 0.85, 2.34, trim, (side * pi) / 2);
      }
    }
  }
  for (const x of [-1.81, 0, 1.81]) {
    const h = !x ? 3.76 : 2.81;
    lathe(
      x,
      3.01,
      [[0, 1.06], [h, 1.06], [h + 0.21, 1.21], [h + 1.15, 0]],
      [tuff, trim, red],
      near ? 10 : 5,
    );
    if (near) window(x, 4, 1.13, 0.43, 1.29, cream, pi);
  }
  lathe(
    0,
    0,
    [[5.29, 2.03], [5.81, 2.03], [6.09, 1.91], [7.74, 1.91], [7.99, 2.13]],
    [red, cream, tuff, cream],
  );
  for (let j = 0; j < 8; j++) {
    const a = (pi * j) / 4;
    if (!near && j % 2 === 0) {
      const [x, y] = turn([0, -1.77, 0], a, 0, 0);
      window(x, y, 6.16, 0.59, 1.34, red, a);
    }
    if (near) {
      const [x, y] = turn([0, -1.77, 0], a, 0, 0);
      window(x, y, 6.16, 0.59, 1.34, red, a);
      const [X, Y] = turn([0.73, -1.77, 0], a, 0, 0);
      post(X, Y, 6.09, 1.69, 0.1, trim);
    }
  }
  lathe(0, 0, [[7.97, 2.24], [8.42, 2.14], [9.04, 1.62], [9.52, 0.86], [9.63, 0.15]], red, near ? 16 : 8);
  if (near) {
    for (let j = 0; j < 8; j++) {
      const a = j * pi / 4;
      const p = (
        [[8, 2.26], [8.5, 2.16], [9.09, 1.63], [9.55, 0.86], [9.66, 0.06]] as const
      ).map(([t, r]): V3 => [r * cos(a), r * sin(a), t]);
      for (let k = 0; k + 1 < p.length; k++) rod(p[k], p[k + 1], 0.062, 'ed945a');
    }
  }
  post(0, 0, 9.55, 0.32, 0.26, gold);
  cross(0, 0, 9.79, 1.06);
  arch(0, -3.56, 1, 1.22, 3.16, blue);
  door(0, -3.64, 0.07, 1.38, 2.52, trim);
  if (near) {
    rod([0, -3.59, 3.64], [0, -3.79, 3.64], 0.37, gold, null, 12);
    cross(0, -3.82, 3.31, 0.56, cream);
    for (const s of [-1, 1]) window(s * 2.37, -2.71, 1.01, 0.51, 1.68, cream);
  }
}

// Igreja rupestre da Capadócia: chaminés de fada de tufo e uma fachada talhada com galeria de três arcos e nicho azul.
function kilise(o: Oficina) {
  const { near, skin, rect, lathe, rod, endwall, arch, window, cross } = o;
  const { stone, trim, cream, blue, wood, ink } = C;
  const rng = pyRandom(73);

  const chimney = (x: number, y: number, w: number, h: number, lean: number, front = false) => {
    const n = near ? 16 : 7;
    const ph = Array.from({ length: n }, (_, i) => (i * 2 * pi) / n);
    const offsets = ph.map(() => rng.uniform(0.93, 1.06));
    const rings: V3[][] = [];
    for (const [z, r] of [
      [0, 1],
      [0.18, 0.93],
      [0.46, 0.82],
      [0.56, 0.75],
      [0.69, 0.49],
      [0.82, 0.32],
      [0.855, 0.39],
      [0.91, 0.34],
      [1, 0.08],
    ] as const) {
      const ring: V3[] = [];
      ph.forEach((a, i) => {
        const f = offsets[i];
        const X = x + w * f * cos(a) * r + lean * z * z;
        let Y = y + w * f * sin(a) * r;
        if (front && z < 0.6) Y = Math.max(-1.91, Y);
        ring.push([X, Y, h * z + (z ? rng.uniform(-0.09, 0.09) : 0)]);
      });
      rings.push(ring);
    }
    if (!near) {
      skin([0, 3, 5, 6, 8].map((i) => rings[i]), ['d5a276', 'e3ba84', '714334', '92583b']);
      return;
    }
    skin(rings, ['bb805a', 'd5a276', 'e9bd8e', 'd8ad83', 'e3ba84', '714334', '92583b', 'a76b49']);
  };

  chimney(-2.32, 1.04, 1.57, 6.62, -0.41);
  chimney(1.83, 1.58, 1.73, 7.37, 0.74);
  chimney(0.12, 0, 3.42, 10.18, -0.59, true);
  // Frente talhada no tufo. Um nicho azul sobre a galeria de três arcos.
  rect(0, -1.875, 0.09, 4.31, 0.33, 3.87, 'e1ab73', 0.12);
  endwall(0, -1.899, 3.94, 4.42, 0.32, 1.18, stone);
  for (const i of [-1, 0, 1]) {
    const x = i * 1.31;
    if (near) arch(x, -2.057, 0.16, 0.607, 2.81, 'b97850', 0, 0.09);
    arch(x, -2.155, 0.18, 0.492, 2.54, wood, 0, 0.06);
    if (i) window(x, -2.21, 0.99, 0.38, 1.09, '8b5036');
    else arch(x, -2.23, 0.07, 0.41, 1.95, ink);
  }
  if (near) {
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
      const x = i * 1.31;
      lathe(
        x,
        -2.19,
        [[0.03, 0.18], [0.28, 0.13], [2.15, 0.119], [2.27, 0.19], [2.42, 0.19]],
        [stone, trim, stone, cream],
      );
    }
    for (const z of [3.01, 3.29]) rect(0, -2.13, z, 4.35, 0.24, 0.126, 'af6645');
    for (let i = 0; i < 8; i++) rect(-1.82 + 0.52 * i, -2.14, 3.11, 0.21, 0.13, 0.21, stone);
    for (const s of [-1, 1]) {
      rod([0, -2.1, 5.15], [s * 2.25, -2.1, 3.97], 0.13, 'a55737');
      arch(s * 0.94, -2.12, 3.61, 0.19, 0.62, wood);
      for (let i = 0; i < 2; i++) {
        const x = s * (3.41 - i * 0.14);
        window(x, 0.84, 1.4 + i * 1.91, 0.35, 0.84, wood, (s * pi) / 2, ink);
      }
    }
    for (let i = 0; i < 3; i++) rect(0, -2.59, 0.078 * i, 1.78 - 0.15 * i, 1.1 - 0.27 * i, 0.092, stone, 0.07);
    // Os fundos: celas escavadas e o pombal, com os furos dos ninhos num painel caiado.
    for (const [x, y, z] of [[0.1, 3.06, 1.3], [-2.38, 2.36, 1.75], [1.92, 3, 2]]) window(x, y, z, 0.38, 0.9, wood, pi, ink);
    arch(0, 2.5, 3.42, 0.66, 1.52, 'ecd0ab', pi, 0.4);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) rect((j - 1) * 0.37, 2.91, 3.62 + 0.58 * i, 0.18, 0.04, 0.3, ink);
  }
  arch(0, -2.15, 3.54, 0.49, 1.12, blue);
  cross(0, -2.3, 3.59, 0.82, cream);
}

export const COLECAO_A2: Record<string, Spec> = {
  meetinghouse: { fn: meetinghouse, theme: 'novainglaterra', house: HOUSE_A.novainglaterra, s: 1.875, ratio: 1.72 },
  bizantina: { fn: bizantina, theme: 'capadocia', house: HOUSE_A.capadocia, s: 1.875, ratio: 1.72 },
  kilise: { fn: kilise, theme: 'capadocia', house: HOUSE_A.capadocia, s: 1.875, ratio: 1.72 },
};
