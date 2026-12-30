// Primeira coleção dos marcos da A7 (Inverno, Holanda e Provença), portada de `scripts/blender/marcos.py` função por função, na mesma
// ordem de chamadas (a ordem decide os índices dos vértices, e a conferência em `scripts/marcos.mjs` compara a lista inteira).
import type { Spec } from './marcos';
import { C, type Oficina } from './marcos-oficina';

/** Altura do eixo e raio reservado às pás originais; a galeria pede mais avanço do eixo (como no script). */
export const HUB = 0.392, SPAN = 0.165, FRONT = 0.091;

/** A casa mais alta de cada tema com que o ateliê mediu a primeira coleção (`HOUSE` do script, A6 em aefa179). */
export const HOUSE_A = { inverno: 0.814631991147995, holanda: 0.8473920249938965, provenca: 0.6115200026035309, novainglaterra: 0.6289919729232789, capadocia: 0.35817600989341736 };

const { gold, pale, ink, dark, wood, oak, snow, cream, stone, trim, red, brick, slate, green, blue, glow } = C;
void pale;

// Igreja de madeira em pé (stavkirke) norueguesa: telhados escalonados em escamas, nave baixa, torre central e cruz.
function stave(o: Oficina) {
  const { near, rect, lathe, post, hip, gable, endwall, window, door, cross, rod } = o;
  const tar = '402a26';
  const bark = '743929';
  const shade = '272737';
  rect(0, 0, 0, 5.6, 6.9, 0.5, '807b77', 0.27);
  const niveis: [number, number, number, number][] = [
    [0.44, 5.38, 6.55, 2.03],
    [3.58, 4.12, 5.15, 1.49],
    [6.18, 2.72, 3.65, 1.18],
    [8.56, 1.44, 2.11, 1.25],
  ];
  for (let i = 0; i < niveis.length; i++) {
    const [z, w, d, h] = niveis[i];
    rect(0, 0, z, w, d, h, bark, 0.12);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        if (near) post(side * (w / 2 - 0.05), end * (d / 2 - 0.05), z - 0.04, h + 0.15, 0.13, tar);
      }
      if (near) {
        for (let j = 1; j < 6 - i; j++) rect((side * w) / 2, d * (j / (6 - i) - 0.5), z, 0.095, 0.086, h, tar);
        rect(0, (side * d) / 2, z + h - 0.25, w + 0.15, 0.17, 0.2, oak);
      }
    }
    if (i < 3) {
      const W = w + 1.28;
      const D = d + 1.22;
      const H = [1.72, 1.72, 1.67][i];
      hip(0, 0, z + h, W, D, H, w - 0.98, [shade, tar, tar], true);
      hip(0, 0, z + h + 0.18, W + 0.03, D + 0.03, H - 0.01, w - 0.98, [snow, 'c0d6e2', 'ebf6f8'], true);
      if (i > 0) {
        for (const sx of [-1, 1]) {
          window(sx * w * 0.22, -d / 2, z + 0.12, 0.31, h - 0.4, tar);
          if (near) window(w / 2, sx * 0.66, z + 0.1, 0.33, h - 0.32, oak, Math.PI / 2);
        }
      }
    } else {
      window(0, -d / 2, z + 0.1, 0.47, 0.98, tar);
      hip(0, 0, z + h, 2.64, 2.64, 2.65, 0, shade, true);
      hip(0, 0, z + h + 0.16, 2.5, 2.5, 2.65, 0, snow, true);
    }
  }
  cross(0, 0, 12.33, 0.92);
  rect(0, -4.35, 0, 2.11, 1.01, 0.19, stone, 0.06);
  if (near) rect(0, -4.36, 0.19, 1.91, 0.86, 0.19, stone, 0.06);
  rect(0, -3.6, 0.15, 2.22, 1.48, 2.28, tar, 0.09);
  endwall(0, -3.58, 2.4, 2.25, 1.51, 1.52, bark);
  gable(0, -3.63, 2.34, 2.94, 1.92, 1.98, snow, tar);
  door(0, -4.32, 0.42, 1.27, 1.72, oak);
  for (const side of [-1, 1]) {
    for (const j of [-1, 1]) {
      if (near) {
        window(1.91 * j, -3.275, 0.88, 0.48, 1.18, tar);
        window(side * 2.69, j * 1.35, 0.81, 0.5, 1.28, tar, (side * Math.PI) / 2);
      }
    }
    for (const [z, y] of [[4.28, 2.92], [7.02, 2.26], [9.53, 1.63]]) {
      if (near) {
        rod([0, side * (y - 0.89), z - 0.29], [0, side * (y + 0.09), z + 0.61], 0.19, tar, 0.11);
        rod([0, side * (y + 0.09), z + 0.61], [0, side * (y + 0.4), z + 0.61], 0.14, oak, 0.07);
      }
    }
  }
  if (near) {
    // Os fundos: a abside do coro, com telhado próprio sob o beiral, entre duas janelas.
    lathe(0, 3.2, [[0, 1.3], [0.5, 1.3], [0.52, 1.18], [2.08, 1.18], [2.12, 1.46], [2.78, 0]], ['807b77', '807b77', bark, tar, snow]);
    window(0, 4.27, 0.82, 0.36, 1.02, oak, Math.PI);
    for (const j of [-1, 1]) window(1.92 * j, 3.275, 0.86, 0.42, 1.18, oak, Math.PI);
  }
}

// Igreja holandesa (kerk) de tijolo: nave com empena, torre de três corpos com relógio, lanternas e agulha azul.
function kerk(o: Oficina) {
  const { near, rect, post, lathe, rod, gable, endwall, window, door, cross, ball, turn } = o;
  const { cos, sin, PI: pi } = Math;
  const sandstone = 'efd5a7';
  const copper = '44746f';
  rect(0, 1.16, 0, 4.68, 6.6, 3.19, brick, 0.18);
  endwall(0, 1.16, 3.16, 4.6, 6.6, 2.08, red);
  gable(0, 1.16, 3.11, 5.09, 6.95, 2.28, slate, copper);
  for (const a of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      if (!near && (j === 1 || j === 2)) window(a * 2.34, -1.32 + j * 1.55, 0.81, 0.64, 1.98, sandstone, (a * pi) / 2);
      if (near) {
        window(a * 2.34, -1.32 + j * 1.55, 0.81, 0.64, 1.98, sandstone, (a * pi) / 2);
        rect(a * 2.35, -1.96 + j * 1.55, 0, 0.27, 0.26, 3, sandstone);
      }
    }
    // A empena do fundo também é vista da rua: uma janela alta entre dois contrafortes, no lugar da parede cega.
    if (near) {
      rect(a * 2.2, 4.47, 0, 0.27, 0.26, 3, sandstone);
    }
  }
  if (near) window(0, 4.46, 0.81, 0.92, 2.9, sandstone, pi);
  const y = -2.31;
  rect(0, y, 0, 3.03, 3.04, 7, brick, 0.1);
  for (const z of [0, 3.1, 5.65, 6.74]) rect(0, y, z, 3.32, 3.32, 0.23, sandstone, 0.09);
  door(0, y - 1.52, 0.13, 1.15, 2.28, sandstone);
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2;
    const [x, v] = turn([0, -1.53, 0], a, 0, y);
    if (near) {
      for (const s of [-1, 1]) {
        const [X, Y] = turn([s * 0.49, -1.53, 0], a, 0, y);
        window(X, Y, 3.59, 0.37, 1.48, sandstone, a, ink);
      }
      for (const [rr, dep, c] of [[0.49, 0.04, gold], [0.407, 0.13, slate]] as const) {
        rod([x, v, 6.27], [x + sin(a) * dep, v - cos(a) * dep, 6.27], rr, c, null, 12);
      }
      for (const [xx, hh] of [[0.24, 0.11], [0, 0.31]]) {
        rod(turn([0, -1.68, 6.27], a, 0, y), turn([xx, -1.68, 6.27 + hh], a, 0, y), 0.042, cream);
      }
    }
  }
  for (const [z, r, h] of [[6.94, 1.53, 2.11], [9.64, 1.14, 1.62]]) {
    lathe(0, y, near ? [[z, r * 1.21], [z + 0.36, r], [z + 0.41, r * 0.94]] : [[z, r * 1.21], [z + 0.41, r * 0.94]], sandstone, near ? 8 : 5);
    for (let k = 0; k < (near ? 8 : 4); k++) {
      const a = (2 * pi * k) / (near ? 8 : 4) + pi / 8;
      post(cos(a) * r * 0.8, y + sin(a) * r * 0.8, z + 0.3, h - 0.22, near ? 0.135 : 0.18, cream, near ? 5 : 4);
    }
    lathe(0, y, [[z + h, r], [z + h + 0.16, r * 1.1], [z + h + 0.48, r * 0.72], [z + h + 0.67, r * 0.69]], [trim, copper, slate], near ? 8 : 5);
    if (near) post(0, y, z + 1.21, h - 1.18, 0.061, dark);
    if (near) lathe(0, y, [[z + 0.39, 0.51], [z + 0.55, 0.42], [z + 1.1, 0.26], [z + 1.24, 0.05]], gold);
  }
  lathe(0, y, [[11.91, 0.71], [12.3, 1.08], [12.79, 0.81], [13.2, 0.33], [13.42, 0.16]], blue, near ? 10 : 6);
  if (near) {
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      const de: [number, number][] = [[11.94, 0.73], [12.3, 1.13], [12.79, 0.86]];
      const para: [number, number][] = [[12.3, 1.13], [12.79, 0.86], [13.38, 0.13]];
      for (let k = 0; k < 3; k++) {
        const [z, r] = de[k];
        const [Z, R] = para[k];
        rod([r * cos(a), y + r * sin(a), z], [R * cos(a), y + R * sin(a), Z], 0.058, gold);
      }
    }
  }
  if (near) ball(0, y, 13.52, 0.28, gold);
  else post(0, y, 13.32, 0.45, 0.13, gold, 4);
  cross(0, y, 13.71, 0.73);
}

// Moinho holandês de pedestal (stellingmolen): base de tijolo, galeria de madeira, corpo afunilado, capuz e eixo das pás.
function stellingmolen(o: Oficina) {
  const { near, rect, lathe, rod, window, door, turn } = o;
  const pi = Math.PI;
  lathe(0, 0, [[0, 2.59], [0.37, 2.5], [4.5, 1.97], [4.79, 2.1]], ['824232', brick, stone]);
  lathe(0, 0, [[4.59, 3.47], [4.91, 3.47], [4.99, 3.34]], [dark, oak]);
  lathe(0, 0, [[4.91, 2.15], [5.24, 2.09], [8.65, 1.45], [9.25, 1.33]], [green, 'bb8b52', '8e603b']);
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    const p = (u: number, v: number, z: number) => turn([u, -v, z], a, 0, 0);
    if (near) {
      rod(p(0, 2, 2.89), p(0, 3.19, 4.73), 0.124, wood);
      for (const v of [-1, 1]) rod(p(v * 1.29, 3.12, 4.84), p(v * 1.29, 3.12, 5.68), 0.063, cream);
      for (const t of [5.21, 5.68]) rod(p(-1.32, 3.12, t), p(1.32, 3.12, t), 0.058, cream);
      if (i) {
        const [X, Y] = p(0, 2.09, 1.27);
        window(X, Y, 1.27, 0.67, 1.28, cream, a);
      }
      if (i % 2 === 0) {
        let [X, Y] = p(0, 1.68, 6.28);
        rect(X, Y, 6.23, 0.77, 0.37, 1.15, green, 0, a);
        [X, Y] = p(0, 1.9, 6.28);
        rect(X, Y, 6.39, 0.54, 0.09, 0.82, glow, 0, a);
      }
      rod(p(0.84, 1.99, 5.02), p(0.56, 1.25, 9.16), 0.05, wood);
    } else {
      if (i % 2 === 0) {
        const [X, Y] = p(0, 1.74, 6.28);
        rect(X, Y, 6.36, 0.58, 0.14, 0.95, glow, 0, a);
      }
      rod(p(0, 2, 3), p(0, 3.2, 4.63), 0.13, wood);
    }
  }
  door(0, -2.27, 0.08, 1.32, 2.24, stone);
  lathe(0, 0, [[9, 1.67], [9.41, 1.67], [10.12, 1.49], [10.89, 0.8], [11.06, 0.28]], [cream, green, slate, ink], near ? 12 : 8);
  rod([0, 0, 10], [0, -2.46, 10], 0.24, wood, null, 8);
  if (near) {
    for (const s of [-1, 1]) {
      rod([s * 1.31, 0.37, 9.38], [0, 3.37, 5.48], 0.085, cream);
      rod([s * 1.31, 0.37, 9.38], [s * 1.82, 1.76, 9.38], 0.095, green);
      rod([s * 1.82, 1.76, 9.38], [0, 3.37, 5.48], 0.081, green);
    }
    rod([0, 1.03, 10], [0, 3.37, 5.48], 0.14, green);
  }
}

// Igreja românica provençal: nave de pedra clara com telhado de telha, absidíolos, fachada com campanário de arcada e rosácea.
function romanica(o: Oficina) {
  const { near, rect, lathe, post, rod, gable, endwall, window, door, cross, ball, frontArc, turn } = o;
  const { cos, sin, PI: pi } = Math;
  const sand = 'eac18a';
  const terracotta = 'ca6037';
  rect(0, 0.14, 0, 5.1, 6.53, 3.73, sand, 0.13);
  endwall(0, 0.14, 3.69, 5.09, 6.52, 1.62, sand);
  gable(0, 0.28, 3.61, 5.59, 6.95, 1.85, terracotta, 'ea8951');
  lathe(0, 3.22, [[0, 1.76], [3, 1.7], [3.15, 1.89], [4.31, 0]], [stone, cream, red], near ? 12 : 8);
  for (const s of [-1, 1]) {
    const h = s < 0 ? 4.76 : 3.92;
    if (near) {
      post(s * 3.06, -2.71, 0, 0.91, 0.1, wood);
      lathe(s * 3.06, -2.71, [[0.49, 0.21], [0.98, 0.387], [0.63 * h, 0.31], [h, 0.015]], ['273f31', '315739', '406042'], 7);
    } else lathe(s * 3.06, -2.71, [[0, 0.17], [0.98, 0.385], [h, 0.01]], '315739', 5);
    for (let i = 0; i < 3; i++) {
      const y = -2.82 + i * 2.03;
      if (near) {
        rect(s * 2.63, y, 0, 0.6, 0.53, 2.88, stone, 0.07);
        rect(s * 2.63, y, 2.86, 0.65, 0.59, 0.18, trim);
        window(s * 2.55, y + 0.96, 1.24, 0.58, 1.78, trim, (s * pi) / 2);
      }
    }
    if (near) {
      for (let j = 0; j < 16; j++) {
        const y = -3 + j * 0.425;
        rod([0, y, 5.61], [s * 2.78, y, 3.82], 0.078, 'e57e48');
      }
    }
  }
  rect(0, -2.94, 3.31, 4.52, 0.69, 2.9, sand, 0.06);
  rect(0, -2.94, 6.03, 4.85, 0.91, 0.26, trim, 0.06);
  for (const x of [-2, 0, 2]) {
    rect(x, -2.94, 6.24, 0.47, 0.72, 1.24, sand);
    if (near) rect(x, -2.94, 7.31, 0.67, 0.92, 0.18, cream);
  }
  for (const x of [-1, 1]) {
    frontArc(x, -3.31, 7.44, 0.77, 0.24, 0.74, trim, near ? 10 : 3);
    lathe(x, -2.93, [[6.59, 0.54], [6.74, 0.38], [7.29, 0.26], [7.42, 0.09]], '836030', near ? 8 : 5);
    if (near) {
      ball(x, -2.93, 6.5, 0.11, gold);
      post(x, -2.93, 7.39, 0.9, 0.053, dark);
    }
  }
  endwall(0, -2.94, 8.32, 4.52, 0.72, 0.93, sand);
  gable(0, -2.94, 8.23, 5.03, 1.06, 1.04, terracotta, red);
  cross(0, -2.93, 9.32, 0.98, dark);
  door(0, -3.13, 0.08, 1.62, 2.68, trim);
  for (const [r, c, k] of [[0.87, trim, 0.04], [0.67, wood, 0.11], [0.55, glow, 0.17]] as const) rod([0, -3.26, 4.51], [0, -3.31 - k, 4.51], r, c, null, near ? 12 : 6);
  if (near) {
    for (let i = 0; i < 4; i++) {
      const a = (i * pi) / 4;
      rod([0.55 * cos(a), -3.5, 4.51 + 0.55 * sin(a)], [-0.55 * cos(a), -3.5, 4.51 - 0.55 * sin(a)], 0.058, wood);
    }
    for (const s of [-1, 1]) window(s * 1.83, -3.13, 1.22, 0.39, 1.59, cream);
    // Os fundos: três frestas na abside e um óculo na empena, acima do telhado dela.
    for (const i of [-1, 0, 1]) {
      const a = pi + (i * pi) / 3;
      const [x, y] = turn([0, -1.64, 0], a, 0, 3.22);
      window(x, y, 1.12, 0.36, 1.32, trim, a);
    }
    rod([0, 3.38, 4.78], [0, 3.5, 4.78], 0.35, trim, null, 8);
    rod([0, 3.38, 4.78], [0, 3.56, 4.78], 0.22, glow, null, 8);
  }
}

/** Os marcos deste arquivo, na ordem do `plan` do script; a primeira coleção mede 1,72 vez a casa (o moinho, pela pá vertical). */
export const COLECAO_A: Record<string, Spec> = {
  stave: { fn: stave, theme: 'inverno', house: HOUSE_A.inverno, s: 1.25, ratio: 1.72 },
  kerk: { fn: kerk, theme: 'holanda', house: HOUSE_A.holanda, s: 1.875, ratio: 1.72 },
  stellingmolen: { fn: stellingmolen, theme: 'holanda', house: HOUSE_A.holanda, s: 1.875, ratio: 1.72, rotor: true },
  romanica: { fn: romanica, theme: 'provenca', house: HOUSE_A.provenca, s: 1.875, ratio: 1.72 },
};
