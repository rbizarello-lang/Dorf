// Segunda coleção dos marcos da A7 (dez marcos do Egito, Brasil, Alpes, Oriente, Provença e Nova Inglaterra), portada de
// `scripts/blender/paisagens.py` função por função, na mesma ordem de chamadas (a ordem decide os índices dos vértices, e a
// conferência em `scripts/marcos.mjs` compara a lista inteira). Mexeu no script do Blender? Porte a mudança aqui e rode a conferência.
import type { Spec } from './marcos';
import { C, cos, sin, pi, type Oficina, type V3 } from './marcos-oficina';
import { nave, onion, papyrus, stair, wing } from './marcos-ferramentas';

const { gold, ink, wood, stone, cream, trim, teal, glow, sand, lapis, ochre, alabaster, cal, tile, basalt, cobalt, copper, slate } = C;

function pilone(o: Oficina) {
  const { near, skin, rect, lathe, post, rod, taper, disk, ball } = o;
  // Portal vazado para o lintel projetar sombra sobre a soleira.
  for (const s of [-1, 1]) {
    const x = s * 2.42;
    taper(
      x,
      -0.51,
      [
        [0, 3.44, 2.81],
        [0.42, 3.37, 2.72],
        [6.12, 2.68, 1.94],
        [6.28, 2.74, 2.02],
        [6.64, 3.12, 2.4],
        [6.8, 3.12, 2.4],
      ],
      [ochre, sand, lapis, trim, ochre],
    );
    if (near) {
      for (const k of [-1, 1]) rod([x + k * 1.69, -1.9, 0.34], [x + k * 1.34, -1.49, 6.13], 0.098, trim, null, 6);
      for (let j = 0; j < 7; j++) rect(x + (j - 3) * 0.379, -1.55, 5.57, 0.265, 0.075, 0.37, j % 2 ? lapis : teal);
      for (let j = 0; j < 2; j++) {
        const z = 1.47 + j * 1.87;
        for (let k = 0; k < 2; k++) {
          const X = x + (k - 0.5) * 0.88;
          for (const a of [-1, 1]) rod([X, -1.884 + z * 0.069, z], [X + 0.28 * a, -1.88 + z * 0.069, z + 0.79], 0.076, ochre);
          disk(X, -1.83 + z * 0.069, z + 0.95, 0.175, ochre);
        }
      }
    }
    // Cada obelisco tem base larga e piramídio dourado.
    let X = 1.49 * s;
    rect(X, -2.81, 0, 0.94, 0.99, 0.48, ochre, 0.08);
    taper(
      X,
      -2.81,
      [
        [0.48, 0.664, 0.664],
        [7.17, 0.39, 0.39],
        [7.88, 0, 0],
      ],
      [stone, gold],
    );
    if (near)
      for (let j = 0; j < 8; j++) {
        const z = 1.02 + 0.73 * j;
        rect(X, -3.16 + 0.02 * z, z, 0.138, 0.038, 0.27, ochre);
      }
    X = 3.26 * s;
    post(X, -2.02, 0, 8.49, 0.073, wood, near ? 5 : 4);
    if (near) ball(X, -2.02, 8.52, 0.125, gold);
    skin(
      [7.4, 8.28].map((t) =>
        (
          [
            [0, 0],
            [0.43, 0.14],
            [0.91, -0.03],
            [1.27, 0.12],
          ] as const
        ).map(([u, v]): V3 => [X + s * u, v - 2.02, t]),
      ),
      lapis,
      false,
    );
    if (near)
      for (const t of [7.45, 8.22]) {
        rod([X, -2.04, t], [X + s * 0.43, -1.91, t], 0.045, gold);
        rod([X + s * 0.43, -1.91, t], [X + s * 0.91, -2.07, t], 0.045, gold);
      }
    rect(3.57 * s, 1.94, 0, 0.43, 3.95, near ? 3.36 : 2.28, stone);
    for (let j = 0; j < 3; j++) if (near) papyrus(o, 2.75 * s, 1.04 + j * 1.14, 0, 3.46);
    rect(2.91 * s, 2.04, near ? 3.32 : 2.24, 1.66, 3.73, 0.3, sand);
  }
  rect(0, 3.75, 0, 7.1, 0.41, 2.34, sand);
  if (near) {
    rect(0, 3.75, 2.29, 7.17, 0.53, 0.22, trim);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) rect(s * (2.1 + i * 0.49), 3.96, 0.14, 0.21, 0.14, 1.98, ochre);
    rect(0, 2.85, 3.81, 3.53, 1.96, 0.21, lapis);
    rect(0, 2.85, 4.02, 3.71, 2.09, 0.19, sand);
    disk(0, 3.71, 3.19, 0.35, gold, -0.13);
    // Os lados do pátio, com pilastras e faixa, e as frestas das escadas nas torres.
    for (const s of [-1, 1]) {
      rect(s * 3.81, 1.94, 2.94, 0.1, 3.6, 0.2, lapis);
      for (let i = 0; i < 4; i++) rect(s * 3.81, 0.59 + i * 0.9, 0.14, 0.13, 0.26, 2.6, ochre);
      for (const z of [2.6, 4.3]) rect(s * (4.08 - 0.06 * z), -0.51, z, 0.16, 0.24, 0.62, ink);
      rect(s * 2.42, 0.5, 4.7, 0.24, 0.16, 0.62, ink);
    }
  }
  rect(0, 2.85, 0, 3.41, 1.78, 3.91, stone, 0.1);
  rect(0, 1.93, 0, 1.41, 0.18, 2.69, ink);
  rect(0, 1.81, 0.04, 0.84, 0.1, 2.2, glow);
  for (const s of [-1, 1]) {
    rect(0.92 * s, -0.8, 0, 0.42, 2.41, 4.24, trim);
    // Ombreira de pedra escura para a passagem não sumir no tom de areia.
    rect(0.717 * s, -0.8, 0.04, 0.063, 2.38, 4.03, '805339');
    rect(0.92 * s, -2.17, 1.96, 0.38, 0.41, 0.14, lapis);
    lathe(
      0.92 * s,
      -2.31,
      [
        [2.1, 0.15],
        [2.36, 0.18],
        [2.61, 0.035],
      ],
      glow,
      near ? 6 : 4,
    );
    if (near) {
      rect(0.92 * s, -2.04, 0.38, 0.21, 0.08, 3.66, lapis);
      for (const z of [1.03, 2.94, 3.67]) rect(0.92 * s, -2.09, z, 0.21, 0.05, 0.12, gold);
    }
  }
  taper(
    0,
    -0.8,
    [
      [4.05, 2.37, 2.47],
      [4.81, 2.37, 2.47],
      [5.02, 2.7, 2.82],
    ],
    [ochre, trim],
  );
  wing(o, -2.05, 4.47, 2.19);
  if (near) for (let k = 0; k < 3; k++) rect(0, -2.48, 0.077 * k, 1.66, 1.71 - 0.45 * k, 0.089, stone);
}

// Capela caiada com pátio aberto e pequena pirâmide sobre o santuário.
function capela(o: Oficina) {
  const { near, rect, post, taper, disk, arch } = o;
  // Pátio aberto, caixa caiada e pequena pirâmide sobre o santuário.
  rect(0, 0, 0, 5.76, 7.05, 0.22, sand, 0.08);
  for (const s of [-1, 1]) {
    let x = 2.67 * s;
    rect(x, 0, 0.21, 0.38, 6.9, 1.79, stone, 0.09);
    rect(x, 0, 1.96, 0.44, 6.97, 0.16, cream);
    rect(1.86 * s, -3.2, 0.21, 1.62, 0.47, 1.83, sand);
    rect(s * 1.01, -3.68, 1.46, 0.23, 0.13, 0.45, glow);
    taper(
      s * 1.01,
      -3.22,
      [
        [0.2, 0.62, 0.9],
        [2.82, 0.48, 0.72],
        [3.09, 0.63, 0.92],
      ],
      [alabaster, ochre],
    );
    if (near) {
      for (let j = 0; j < 4; j++) {
        x = s * 2.43;
        rect(x, -2.44 + 1.43 * j, 0.2, 0.55, 0.41, 1.83, sand, 0.08);
      }
      papyrus(o, s * 1.68, -0.78, 0.22, 3.09);
    } else post(s * 1.68, -0.78, 0.22, 3.09, 0.24, sand, 4);
  }
  rect(0, -3.22, 2.53, 2.67, 0.87, 0.57, trim);
  if (near) wing(o, -3.67, 2.79, 2.08);
  rect(0, 1.48, 0.2, 4.62, 3.81, 3.44, alabaster, 0.17);
  if (near) {
    for (const s of [-1, 1]) rect(s * 1.93, 3.37, 0.2, 0.22, 0.18, 3.31, stone);
    rect(0, 3.36, 2.72, 4.16, 0.14, 0.18, ochre);
    rect(0, 3.38, 2.93, 4.16, 0.16, 0.1, lapis);
    // A estela da parede do fundo e os contrafortes do muro.
    arch(0, 3.38, 0.42, 0.72, 2.04, ochre, pi, 0.1);
    arch(0, 3.46, 0.56, 0.56, 1.74, cream, pi, 0.06);
    disk(0, 3.5, 1.82, 0.23, gold, -0.08);
    for (const z of [0.78, 1.12]) rect(0, 3.53, z, 0.74, 0.05, 0.14, lapis);
    for (const s of [-1, 1]) {
      rect(s * 2.87, 0, 0.34, 0.06, 6.4, 0.3, ochre);
      for (let i = 0; i < 4; i++) rect(s * 2.9, -2.44 + 1.43 * i, 0.2, 0.18, 0.46, 1.72, sand);
    }
  }
  rect(0, -0.47, 0.23, 1.91, 0.18, 2.79, ochre);
  rect(0, -0.59, 0.23, 1.43, 0.14, 2.58, ink);
  rect(0, -0.69, 0.27, 0.85, 0.12, 2.05, glow);
  rect(0, -0.59, 3.22, 4.39, 1.11, 0.36, sand);
  taper(
    0,
    1.48,
    [
      [3.5, 4.66, 3.99],
      [3.86, 4.96, 4.33],
      [4.04, 4.91, 4.28],
    ],
    [stone, cream],
  );
  taper(
    0,
    1.48,
    [
      [4, 4.49, 3.91],
      [8.35, 0.57, 0.49],
      [9, 0, 0],
    ],
    [cal, gold],
  );
  if (near) {
    for (let j = 1; j < 9; j++) {
      const t = j / 10;
      taper(
        0,
        1.48,
        [
          [4 + t * 4.35, 4.51 - 3.92 * t, 3.94 - 3.42 * t],
          [4.05 + t * 4.35, 4.46 - 3.92 * t, 3.9 - 3.42 * t],
        ],
        'efdab8',
      );
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) rect(2.31 * s, 0.35 + j * 1.1, 2.39, 0.101, 0.26, 0.65, lapis);
      rect(0.58 * s, 0.43, 5.21, 0.15, 0.32, 1.22, stone);
    }
    rect(0, 0.37, 5.14, 1.16, 0.36, 1.39, ochre);
    rect(0, 0.13, 5.33, 0.65, 0.18, 0.84, lapis);
    disk(0, 0.03, 5.79, 0.19, gold);
    for (let j = 0; j < 4; j++) rect(0, -1.9, 0.215, 1.3, 2.09 - j * 0.42, 0.03 + j * 0.025, trim);
  }
}

// Igreja matriz de empena com volutas, óculo e duas torres de cúpula bulbosa.
function matriz(o: Oficina) {
  const { near, skin, rect, lathe, post, rod, window, door, cross, disk, turn } = o;
  nave(o, 4.55, 6.51, 4.61, 0.61, cal, tile, stone);
  // A empena se eleva em duas volutas, com o óculo emoldurado no centro.
  const p: [number, number][] = [
    [-2.28, 4.18],
    [2.28, 4.18],
    [2.28, 5.43],
    [1.73, 5.47],
    [1.38, 5.72],
    [1.22, 6.33],
    [0.86, 6.86],
    [0.36, 7.02],
    [0, 7.4],
    [-0.36, 7.02],
    [-0.86, 6.86],
    [-1.22, 6.33],
    [-1.38, 5.72],
    [-1.73, 5.47],
    [-2.28, 5.43],
  ];
  skin([-2.99, -2.35].map((y) => p.map(([x, z]): V3 => [x, y, z])), cal);
  rect(0, -2.74, 0, 4.59, 0.55, 4.37, cal);
  if (near) {
    for (let k = 2; k + 1 < p.length; k++) {
      const [x, z] = p[k], [X, Z] = p[k + 1];
      rod([x, -3.03, z], [X, -3.03, Z], 0.136, basalt);
    }
    for (const s of [-1, 1]) {
      window(s * 1.24, -3.005, 3.42, 0.61, 1.36, cobalt);
      rect(s * 1.87, -3.06, 0, 0.22, 0.19, 5.31, stone);
      disk(s * 0.93, -3.12, 5.53, 0.22, gold);
    }
    rect(0, -3.03, 5, 4.61, 0.26, 0.18, basalt);
  }
  disk(0, -2.98, 5.95, 0.74, basalt, 0.135);
  disk(0, -3.08, 5.95, 0.51, glow);
  if (near) {
    for (let i = 0; i < 4; i++) {
      const x = 0.5 * cos((i * pi) / 4);
      const z = 0.5 * sin((i * pi) / 4);
      rod([-x, -3.17, 5.95 - z], [x, -3.17, 5.95 + z], 0.056, cobalt);
    }
  }
  cross(0, -2.82, 7.24, 0.89, basalt);
  door(0, -3.02, 0.29, 1.38, 2.51, basalt);
  stair(o, -3.62, 2.99, 3);
  for (const s of [-1, 1]) {
    const x = s * 2.69;
    const y = -1.59;
    lathe(
      x,
      y,
      [
        [0, 1.24],
        [6.48, 1.16],
        [6.64, 1.31],
        [6.85, 1.2],
        [7.25, 0.92],
      ],
      [cal, basalt, stone, tile],
      near ? 12 : 6,
    );
    if (near) {
      for (const z of [0.18, 4.58, 6.35])
        lathe(
          x,
          y,
          [
            [z, 1.25],
            [z + 0.21, 1.23],
          ],
          basalt,
          12,
        );
      for (let i = 0; i < 4; i++) {
        const a = (i * pi) / 2;
        let [X, Y] = turn([0, -1.13, 0], a, x, y);
        window(X, Y, 4.89, 0.55, 1.21, stone, a, ink);
        [X, Y] = turn([0, -1.18, 0], a, x, y);
        window(X, Y, 2.85, 0.33, 1.08, basalt, a);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * pi) / 2 + pi / 4;
        post(x + 1.12 * cos(a), y + 1.12 * sin(a), 6.74, 0.7, 0.103, stone);
      }
    } else rect(x, y - 1.04, 4.93, 0.58, 0.14, 1.13, ink);
    onion(o, x, y, 7.17, 1.01, 2.25, basalt);
    cross(x, y, 9.39, 0.68);
  }
  if (near) {
    for (const s of [-1, 1]) {
      rect(s * 2.52, -3.44, 0, 1.98, 0.31, 0.62, cal, 0.04);
      rect(s * 2.52, -3.44, 0.62, 2.04, 0.37, 0.12, basalt);
    }
    cross(-3.28, -3.45, 0.72, 1.8, wood);
  }
}

// Ermida caiada com torre de sino de capelinha e telhado de quatro águas.
function ermida(o: Oficina) {
  const { near, rect, post, hip, window, door, cross, ball, disk, turn } = o;
  nave(o, 4.88, 6.56, 4.32, 0.1, cal, tile, cobalt);
  for (const s of [-1, 1]) {
    window(s * 1.16, -3.18, 2.74, 0.58, 1.18, cobalt);
    if (near) {
      rect(s * 2.33, -3.21, 0.02, 0.24, 0.22, 4.15, cobalt);
      rect(s * 1.15, -3.39, 2.62, 0.94, 0.31, 0.15, cobalt);
    }
  }
  door(0, -3.18, 0.31, 1.32, 2.02, cobalt);
  stair(o, -3.69, 2.53, 3);
  disk(0, -3.2, 4.75, 0.35, cobalt);
  disk(0, -3.28, 4.75, 0.24, glow);
  cross(0, -3.24, 6, 0.83, wood);
  const x = 2.4;
  const y = -1.72;
  rect(x, y, 0, 2.26, 2.26, 6.59, cal, 0.11);
  for (let i = 0; i < 4; i++) {
    const a = (pi * i) / 2;
    const [X, Y] = turn([0, -1.13, 0], a, x, y);
    window(X, Y, 4.7, 0.78, 1.52, cobalt, a, ink);
  }
  for (const z of [4.32, 6.39]) rect(x, y, z, 2.54, 2.54, 0.22, cobalt, 0.07);
  hip(x, y, 6.6, 2.89, 2.89, 2.25, 0, tile, true);
  cross(x, y, 8.73, 0.79, wood);
  if (near) {
    for (let i = 0; i < 4; i++) {
      const a = pi / 4 + (i * pi) / 2;
      const X = x + 1.48 * cos(a);
      const Y = y + 1.48 * sin(a);
      post(X, Y, 6.55, 0.59, 0.093, stone);
      ball(X, Y, 7.19, 0.14, cream);
    }
    window(x + 1.13, y, 1.9, 0.34, 1.1, cobalt, pi / 2);
    window(x + 0.55, y + 1.13, 1.9, 0.34, 1.1, cobalt, pi);
  }
  rect(-2.75, -3.49, 0, 0.75, 0.74, 0.47, stone, 0.12);
  cross(-2.75, -3.49, 0.46, 2.63, wood);
}

// Casa alpina de marfim com torre de bulbo de cobre e relógio nas quatro faces.
function bulbo(o: Oficina) {
  const { near, rect, lathe, rod, hip, gable, endwall, window, door, cross, turn } = o;
  const ivory = 'f7e5bd';
  const ocher = 'd09851';
  rect(0, 0.86, 0, 4.76, 6.37, 3.82, ivory, 0.18);
  // A água da nave chega à lateral da torre abaixo da cornija do sino (4,81).
  endwall(0, 0.86, 3.77, 4.76, 6.35, 1.7, ivory);
  gable(0, 0.86, 3.66, 5.23, 6.78, 1.85, slate, wood);
  if (near) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        window(s * 2.38, -1.18 + i * 1.95, 1.03, 0.83, 2.21, ocher, (s * pi) / 2);
        rect(s * 2.38, -2.12 + i * 1.95, 0, 0.19, 0.26, 3.72, cream);
      }
      rect(1.97 * s, -2.35, 0.86, 0.44, 0.19, 2.1, ocher);
    }
  }
  const x = 0;
  const y = -2.69;
  rect(x, y, 0, 2.67, 2.63, 7.84, ivory, 0.13);
  for (const z of [0, 4.81, 6.5, 7.79]) rect(x, y, z, 2.98, 2.95, 0.18, stone, 0.05);
  for (let i = 0; i < 4; i++) {
    const a = (pi * i) / 2;
    const [X, Y] = turn([0, -1.3, 0], a, x, y);
    if (near || i === 0) window(X, Y, 5.03, 0.7, 1.26, ocher, a, ink);
    if (near) {
      for (const s of [-1, 1]) {
        const [X1, Y1] = turn([1.18 * s, -1.28, 0], a, x, y);
        rect(X1, Y1, 0.18, 0.18, 0.18, 7.57, ocher, 0.04);
      }
    }
    if (near || i === 0) {
      for (const [r, v, c] of [
        [0.59, 1.45, copper],
        [0.487, 1.555, cream],
      ] as const)
        rod([X, Y, 7.24], turn([0, -v, 7.24], a, x, y), r, c, null, near ? 12 : 6);
      if (near) {
        for (let j = 0; j < 12; j++) {
          const u = 0.39 * cos((j * pi) / 6);
          const v = 0.39 * sin((j * pi) / 6);
          rod(turn([u, -1.54, 7.24 + v], a, x, y), turn([1.19 * u, -1.54, 7.24 + 1.19 * v], a, x, y), 0.038, ink);
        }
        for (const [u, v] of [
          [-0.24, 0.1],
          [0.1, 0.34],
        ])
          rod(turn([0, -1.57, 7.24], a, x, y), turn([u, -1.57, 7.24 + v], a, x, y), 0.068, ink);
      }
    }
  }
  if (near) for (const s of [-1, 1]) window(s * 0.94, 4.03, 0.84, 0.66, 1.77, ocher, pi);
  door(0, -4, 0.16, 1.09, 2.03, stone);
  window(0, -4, 2.91, 0.59, 1.39, ocher);
  hip(x, y, 7.92, 3.31, 3.31, 0.87, 1.59, copper, true);
  onion(o, x, y, 8.63, 1.49, 2.64, copper);
  lathe(
    x,
    y,
    [
      [11.26, 0.14],
      [11.54, 0.21],
      [11.88, 0.13],
      [12.13, 0.034],
    ],
    gold,
    near ? 8 : 4,
  );
  cross(x, y, 12.01, 0.71);
}

/** A casa mais alta de cada tema com que o ateliê mediu a segunda coleção (`HOUSE` do script, A6 em e8b6d6d). */
export const HOUSE_B = { egito: 0.5023200091123581, brasil: 0.55473601770401, chamonix: 0.6220671665668488, oriental: 0.5534255955219269, provenca: 0.6115200026035309, novainglaterra: 0.6289919729232789 };

/** Os marcos deste arquivo, na ordem do `plan` do script, com a razão de altura sobre a casa mais alta do tema. */
export const COLECAO_B: Record<string, Spec> = {
  pilone: { fn: pilone, theme: 'egito', house: HOUSE_B.egito, s: 2.125, ratio: 1.78 },
  capela: { fn: capela, theme: 'egito', house: HOUSE_B.egito, s: 2.125, ratio: 1.62 },
  matriz: { fn: matriz, theme: 'brasil', house: HOUSE_B.brasil, s: 1.875, ratio: 1.78 },
  ermida: { fn: ermida, theme: 'brasil', house: HOUSE_B.brasil, s: 1.875, ratio: 1.62 },
  bulbo: { fn: bulbo, theme: 'chamonix', house: HOUSE_B.chamonix, s: 1.875, ratio: 1.79 },
};
