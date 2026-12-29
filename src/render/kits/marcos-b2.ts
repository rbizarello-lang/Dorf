// Segunda coleção dos marcos da A7 (Alpes, Oriente, Provença e Nova Inglaterra), portada de `scripts/blender/paisagens.py`; ver `marcos-b.ts`.
import type { Spec } from './marcos';
import { HOUSE_B } from './marcos-b';
import { C, type Oficina } from './marcos-oficina';
import { eaves, stair } from './marcos-ferramentas';

const { gold, ink, wood, oak, stone, teal, green, red, slate, dark, glow, cream, cal, tile, basalt, lacquer, bark, roof } = C;
const pi = Math.PI;

// Campanário alpino de pedra, com torre de quatro faces, relógio vazado e telhado de cruz.
function campanile(o: Oficina) {
  const { near, rect, lathe, post, hip, gable, endwall, window, door, cross, taper, disk, turn } = o;
  const rock = 'c8af92';
  const darkstone = '988574';
  rect(-0.96, 0.32, 0, 3.69, 5.34, 3.33, rock, 0.17);
  endwall(-0.96, 0.32, 3.19, 3.7, 5.34, 1.59, stone);
  gable(-0.96, 0.32, 3.18, 4.22, 5.81, 1.86, basalt, slate);
  lathe(
    -0.96,
    2.77,
    [
      [0, 1.54],
      [2.63, 1.54],
      [2.71, 1.72],
      [3.81, 0],
    ],
    [rock, stone, basalt],
    near ? 10 : 6,
  );
  door(-0.96, -2.36, 0.09, 1.12, 2.14, darkstone);
  disk(-0.96, -2.37, 3.51, 0.42, darkstone);
  disk(-0.96, -2.47, 3.51, 0.29, glow);
  if (near) {
    window(-0.96, 4.19, 0.71, 0.49, 1.29, cream, pi);
    for (let i = 0; i < 3; i++) {
      window(-2.79, -1.4 + i * 1.72, 0.88, 0.47, 1.64, stone, -pi / 2);
      rect(-2.82, -2.25 + i * 1.72, 0, 0.24, 0.31, 3.24, darkstone);
    }
  }
  const y = -1.67;
  const x = 1.73;
  rect(x, y, 0, 2.35, 2.35, 9.09, rock, 0.09);
  for (const z of [0, 3.6, 5.16, 7.02, 8.91]) rect(x, y, z, 2.61, 2.61, 0.22, darkstone, 0.07);
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2;
    if (near) {
      for (let j = 0; j < 2; j++) {
        const [X, Y] = turn([0, -1.16, 0], a, x, y);
        window(X, Y, 1.1 + 2.83 * j, 0.29, 1.04, stone, a);
      }
      for (const k of [-1, 1]) {
        for (let j = 0; j < 7; j++) {
          const [X, Y] = turn([k * 1.025, -1.17, 0], a, x, y);
          rect(X, Y, 0.47 * j + 0.36, 0.27, 0.126, 0.24, darkstone, 0, a);
        }
      }
    }
    for (let j = 0; j < 2; j++) {
      for (const k of [-1, 1]) {
        const [X, Y] = turn([k * 0.39, -1.17, 0], a, x, y);
        if (near) window(X, Y, 5.62 + j * 1.77, 0.46, 1.14, cream, a, ink);
        else if (j) rect(X, Y, 7.39, 0.43, 0.14, 1.14, ink, 0, a);
      }
    }
  }
  hip(x, y, 9.12, 2.88, 2.88, 3.38, 0, basalt);
  cross(x, y, 12.41, 0.73, wood);
  if (near) {
    for (let i = 0; i < 4; i++) {
      const [X, Y] = turn([1.16, -1.16, 0], (pi * i) / 2, x, y);
      post(X, Y, 9.09, 0.44, 0.15, darkstone);
      lathe(
        X,
        Y,
        [
          [9.51, 0.29],
          [10.34, 0],
        ],
        slate,
        4,
      );
    }
    for (let j = 0; j < 8; j++) {
      const w = 2.91 * (1 - (j + 0.2) / 8);
      const z = 9.12 + (3.38 * (j + 0.2)) / 8;
      taper(
        x,
        y,
        [
          [z, w, w],
          [z + 0.057, w - 0.05, w - 0.05],
        ],
        slate,
      );
    }
  }
}

// Pagode de cinco andares (gojunoto), com beirais arrebitados e espigão dourado.
function gojunoto(o: Oficina) {
  const { near, rect, lathe, post, rod, ball, turn } = o;
  rect(0, 0, 0, 5.66, 5.66, 0.51, basalt, 0.15);
  stair(o, -2.97, 2.41, 4);
  for (let level = 0; level < 5; level++) {
    const z = 0.49 + level * 1.91;
    const w = 4.48 - level * 0.493;
    const r = w / 2;
    rect(0, 0, z, w, w, level < 4 ? 1.93 : 1.41, lacquer);
    eaves(o, 0, 0, z + 1.18, w + 2.11, w + 2.11, level === 4 ? 1.19 : 0.94, level === 4 ? 0.22 : w - 0.62, roof);
    if (near) {
      rect(0, 0, z + 0.97, w + 0.32, w + 0.32, 0.18, cream);
      for (let i = 0; i < 4; i++) {
        const a = (i * pi) / 2;
        let [X, Y] = turn([0, -r, 0], a, 0, 0);
        rect(X, Y, z + 0.16, w * 0.86, 0.08, 0.73, bark, 0, a);
        [X, Y] = turn([0, -r - 0.053, 0], a, 0, 0);
        rect(X, Y, z + 0.28, w * 0.73, 0.052, 0.54, glow, 0, a);
        for (const k of [-1, 0, 1]) {
          [X, Y] = turn([w * k * 0.22, -r - 0.11, 0], a, 0, 0);
          rect(X, Y, z + 0.03, 0.11, 0.14, 1, lacquer, 0, a);
        }
        [X, Y] = turn([r, -r, 0], a, 0, 0);
        post(X, Y, z, 1.23, 0.127, lacquer, 5);
        rod([X, Y, z + 0.77], [X * 1.26, Y * 1.26, z + 1.37], 0.118, lacquer);
      }
    } else rect(0, -r, z + 0.24, w * 0.68, 0.05, 0.6, glow);
  }
  if (near) {
    rect(0, -2.34, 0.48, 1.46, 0.15, 1.14, bark);
    for (const s of [-1, 1]) rect(s * 0.29, -2.43, 0.51, 0.51, 0.081, 1.01, red);
  }
  const top = 10.46;
  post(0, 0, top, 3.35, 0.094, gold, near ? 6 : 4);
  if (near) {
    lathe(
      0,
      0,
      [
        [10.47, 0.66],
        [10.87, 0.55],
        [11.05, 0.36],
      ],
      gold,
    );
    for (let i = 0; i < 9; i++) {
      const r = 0.523 - i * 0.036;
      const z = 11.22 + 0.244 * i;
      lathe(
        0,
        0,
        [
          [z, r],
          [z + 0.07, r],
          [z + 0.12, 0.105],
        ],
        gold,
      );
    }
    ball(0, 0, 13.82, 0.21, gold);
  } else {
    lathe(
      0,
      0,
      [
        [11, 0.52],
        [13.3, 0.16],
      ],
      gold,
      4,
    );
    post(0, 0, 13.7, 0.33, 0.17, gold, 4);
  }
}

// Santuário xintoísta (jinja): salão de telhado côncavo, torii e lanternas de pedra.
function jinja(o: Oficina) {
  const { near, rect, lathe, post, rod, hip, ball, disk, skin } = o;
  // Eixo livre entre o torii e a escadaria do salão.
  rect(0, 1.04, 0, 5.8, 4.18, 0.66, basalt, 0.1);
  stair(o, -1.48, 2.91, 5);
  rect(0, 1.04, 0.61, 5.77, 4.14, 0.32, bark);
  rect(0, 1.21, 0.92, 4.68, 3.02, 2.93, cal, 0.12);
  for (const s of [-1, 1]) {
    rect(s * 1.47, -0.34, 1.56, 0.98, 0.12, 1.45, glow);
    rect(s * 2.32, 1.17, 1.47, 0.16, 1.94, 1.64, glow);
    for (const k of [-1, 1]) post(s * 2.42, 1.07 + k * 1.57, 0.88, 3.32, 0.164, lacquer, near ? 6 : 4);
    if (near) {
      for (let j = 0; j < 4; j++) {
        rect(s * (1.12 + 0.23 * j), -0.418, 1.51, 0.066, 0.08, 1.61, bark);
        rect(2.44 * s, 0.54 + 0.42 * j, 1.41, 0.12, 0.089, 1.79, bark);
      }
      for (const z of [1.24, 3.17]) rect(0, -0.465, z, 4.91, 0.18, 0.21, lacquer);
      for (let j = 0; j < 5; j++) post(2.74 * s, -0.78 + 0.89 * j, 0.92, 0.83, 0.067, lacquer);
      rect(s * 2.74, 1, 1.67, 0.161, 3.87, 0.14, lacquer);
    }
  }
  rect(0, -0.37, 0.87, 1.84, 0.23, 2.51, lacquer);
  if (near) {
    rect(0, -0.51, 0.96, 1.52, 0.11, 2.23, bark);
    rect(0, -0.62, 1, 0.078, 0.12, 2.18, gold);
    for (const s of [-1, 1]) disk(s * 0.24, -0.555, 2.03, 0.12, gold, 0.095);
  }
  rect(0, 1.11, 3.53, 5.27, 3.55, 0.36, lacquer);
  // Duas águas côncavas terminam junto às tesouras da cumeeira.
  const profile: [number, number][] = [
    [-2.76, 3.86],
    [-1.69, 4.15],
    [-0.79, 4.93],
    [0, 5.98],
    [0.79, 4.93],
    [1.69, 4.15],
    [2.76, 3.86],
  ];
  skin(
    [-2.56, 2.56].map((x) => profile.map(([u, z]): [number, number, number] => [x, 1.11 + u, z])),
    bark,
  );
  for (const s of [-1, 1]) {
    if (near) {
      for (let i = 0; i < 3; i++) {
        const [u, z] = profile[i];
        const [U, Z] = profile[i + 1];
        for (const edge of [-3.47, 3.47]) rod([edge, 1.11 + s * u, z + 0.11], [edge, 1.11 + s * U, Z + 0.11], 0.11, oak);
      }
    }
    skin(
      profile.slice(0, 4).map(([u, z]) =>
        (
          [
            [-3.47, 0],
            [-3.47, 0.15],
            [3.47, 0.15],
            [3.47, 0],
          ] as [number, number][]
        ).map(([x, v]): [number, number, number] => [x, 1.11 + s * u, z + v + 0.11 * (Math.abs(x) / 3.47) ** 4]),
      ),
      bark,
    );
    if (near) {
      for (let k = -6; k < 7; k++) {
        const X = 0.51 * k;
        rod([X, 1.11 + s * 2.66, 3.92], [X, 1.11 + s * 2.11, 4.11], 0.083, oak);
      }
      const X = 2.55 * s;
      rod([X, 1.11, 3.86], [X, 1.11, 5.97], 0.138, lacquer);
      rod([X, -0.43, 4.21], [X, 2.65, 4.21], 0.14, lacquer);
      disk(s * 0.96, 2.7, 2.72, 0.35, gold, -0.12);
    }
  }
  if (near) rect(0, 2.74, 2.06, 4.81, 0.11, 0.16, lacquer);
  rect(0, 1.12, 5.92, 7.14, 0.42, 0.32, bark);
  let x = 0;
  let y = 0;
  for (const s of [-1, 1]) {
    for (const u of [-1, 1]) rod([s * 1.84, 1.12 - u * 0.78, 5.37], [s * 1.84, 1.12 + u * 0.93, 6.84], 0.135, gold);
    if (near) {
      for (let j = 0; j < 2; j++) rod([s * (0.42 + 0.8 * j), 0.37, 6.18], [s * (0.42 + 0.8 * j), 1.86, 6.18], 0.155, wood, null, 6);
    }
    x = 2.58 * s;
    y = -1.98;
    if (near) {
      lathe(
        x,
        y,
        [
          [0, 0.45],
          [0.21, 0.33],
          [0.39, 0.17],
          [1.32, 0.17],
          [1.53, 0.46],
        ],
        basalt,
        6,
      );
      rect(x, y, 1.5, 0.52, 0.52, 0.51, glow);
      hip(x, y, 2, 0.99, 0.99, 0.42, 0.09, slate, true);
      ball(x, y, 2.49, 0.108, gold);
    }
    x = 1.47 * s;
    y = -3.17;
    post(x, y, 0, 3.48, 0.196, lacquer, near ? 8 : 4);
    if (near) post(x, y, 0, 0.48, 0.23, ink);
  }
  rect(0, y, 2.76, 4.22, 0.26, 0.22, lacquer);
  rect(0, y, 3.34, 4.47, 0.38, 0.27, lacquer);
  rect(0, y - 0.04, 2.97, 0.37, 0.24, 0.46, ink);
  for (const s of [-1, 1]) {
    rod([0, y, 3.64], [s * 1.73, y, 3.64], 0.213, ink);
    rod([s * 1.73, y, 3.64], [s * 2.58, y, 3.87], 0.213, ink);
  }
}

// Pombal de torre do campo provençal (pigeonnier com telhado de uma água, séculos XVII a XIX): torre quadrada de pedra,
// mais alta que larga, com base em talude; a faixa de azulejo vidrado (a "randière") sob uma pedra saliente impede os ratos
// de subir; acima dela, a grade de voo com o poleiro. A água do telhado cai para a frente (o sol) entre paredes mais altas,
// escalonadas, que a abrigam do mistral, com génoise no beiral e pinhas vidradas no alto (inventários regionais de Provença).
function pigeonnier(o: Oficina) {
  const { near, rect, lathe, post, rod, arch, window, door, skin, taper } = o;
  const x = -0.5;
  const a = 1.75; // meia largura
  const b = 1.7; // meia profundidade
  taper(x, 0, [[0, 2 * a + 0.5, 2 * b + 0.5], [1.0, 2 * a, 2 * b]], 'a8946e');
  rect(x, 0, 1.0, 2 * a, 2 * b, 5.6, stone);
  // Randière: azulejo vidrado em volta, a pedra de pouso por cima.
  rect(x, 0, 4.3, 2 * a + 0.2, 2 * b + 0.2, 0.46, teal);
  if (near) rect(x, 0, 4.76, 2 * a + 0.46, 2 * b + 0.46, 0.16, cream);
  // Água do telhado, a parede do fundo e as duas de lado, escalonadas.
  skin(
    [-1, 1].map((u) =>
      (
        [
          [-b, 6.59],
          [b - 0.3, 6.59],
          [b - 0.3, 7.85],
        ] as [number, number][]
      ).map(([y, z]): [number, number, number] => [x + u * (a - 0.3), y, z]),
    ),
    stone,
  );
  skin(
    [-1, 1].map((u) =>
      (
        [
          [-b - 0.45, 6.45],
          [b - 0.3, 7.83],
          [b - 0.3, 8.04],
          [-b - 0.45, 6.66],
        ] as [number, number][]
      ).map(([y, z]): [number, number, number] => [x + u * (a - 0.28), y, z]),
    ),
    tile,
  );
  rect(x, b - 0.16, 6.6, 2 * a, 0.32, 2.0, stone);
  if (near) rect(x, b - 0.16, 8.6, 2 * a + 0.2, 0.52, 0.18, tile);
  for (const s of [-1, 1]) {
    const X = x + s * (a - 0.16);
    if (near) {
      [7.5, 8.05, 8.6].forEach((top, j) => {
        const y = -b + ((j + 0.5) * 2 * b) / 3;
        rect(X, y, 6.6, 0.32, (2 * b) / 3, top - 6.6, stone);
        rect(X, y - 0.04, top, 0.52, (2 * b) / 3 + 0.08, 0.18, tile);
      });
    } else {
      skin(
        [-1, 1].map((u) =>
          (
            [
              [-b, 6.6],
              [b, 6.6],
              [b, 8.7],
              [-b, 7.45],
            ] as [number, number][]
          ).map(([y, z]): [number, number, number] => [X + u * 0.2, y, z]),
        ),
        stone,
      );
    }
    // Pinhas vidradas nos cantos do fundo.
    if (near) lathe(X, b - 0.16, [[8.78, 0.09], [8.92, 0.2], [9.08, 0.15], [9.4, 0]], teal, 6);
    else rect(X, b - 0.16, 8.78, 0.22, 0.22, 0.62, teal);
  }
  // O fundo é o que a vista de abertura mostra: tem a sua grade de voo menor, para a torre não ler como caixa.
  rect(x, b + 0.06, 5.02, 1.7, 0.16, 1.1, cream);
  if (near) {
    for (const u of [-0.5, 0, 0.5]) arch(x + u, b + 0.12, 5.3, 0.15, 0.55, ink, pi);
    rect(x, b + 0.14, 5.02, 1.9, 0.32, 0.1, tile);
    rect(x, b + 0.02, 7.55, 2 * a, 0.14, 0.14, cream);
    rect(x, b + 0.05, 7.69, 2 * a, 0.2, 0.09, tile);
    window(x, b + 0.01, 2.3, 0.36, 1.05, cream, pi);
  } else rect(x, b + 0.16, 5.22, 1.25, 0.08, 0.66, ink);
  // Grade de voo: a placa de pedra clara com os buracos em arco.
  rect(x, -b - 0.06, 5.02, 2.3, 0.16, 1.26, cream);
  if (near) {
    [[-0.75, -0.25, 0.25, 0.75], [-0.5, 0, 0.5]].forEach((xs, j) => {
      for (const u of xs) arch(x + u, -b - 0.12, 5.12 + j * 0.66, 0.12, 0.32, ink);
    });
    rect(x, -b - 0.2, 5.6, 2.46, 0.4, 0.09, cream);
    rect(x, -b - 0.12, 6.28, 2.5, 0.34, 0.11, tile);
    // Génoise: duas fiadas de telha em balanço sob o beiral.
    [6.42, 6.54].forEach((z, k) => {
      rect(x, -b - 0.06 - 0.07 * k, z, 2 * a - 0.6, 0.14 + 0.12 * k, 0.05, cream);
      for (let i = 0; i < 8; i++) rect(x - 1.19 + 0.34 * i + 0.08 * k, -b - 0.08 - 0.1 * k, z + 0.05, 0.19, 0.2 + 0.14 * k, 0.07, 'ce6336');
    });
    // Canais da telha.
    for (let t = 0; t < 8; t++) {
      const X = x - 1.26 + 0.36 * t;
      rod([X, -b - 0.47, 6.71], [X, b - 0.32, 8.08], 0.09, 'ce6336', null, 4);
    }
    // Cunhais alternados e pedras à vista no reboco gasto.
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
          if (4.2 < 1.08 + 0.69 * j && 1.08 + 0.69 * j < 4.9) continue;
          const w = j % 2 === 0 ? 0.62 : 0.36;
          const d = j % 2 === 0 ? 0.36 : 0.62;
          rect(x + sx * (a + 0.02 - w / 2), sy * (b + 0.02 - d / 2), 1.08 + 0.69 * j, w, d, 0.42, cream);
        }
      }
    }
    for (const [u, z, w] of [[-0.9, 1.6, 0.5], [0.75, 2.35, 0.38], [-0.72, 3.5, 0.36], [0.95, 3.85, 0.46], [0.62, 1.2, 0.42]]) {
      rect(x + u, -b - 0.01, z, w, 0.07, 0.24, 'bd9f74');
      rect(x + u * 0.8, b + 0.01, z + 0.3, w, 0.07, 0.24, 'bd9f74');
      for (const s of [-1, 1]) rect(x + s * (a + 0.01), u, z + 0.15 * s, 0.07, w, 0.24, 'bd9f74');
    }
    // Frestas: sobre a porta e dos lados.
    window(x, -b - 0.01, 2.85, 0.3, 0.9, cream);
    door(x, -b - 0.01, 0.12, 0.82, 1.7, cream);
  } else {
    rect(x, -b - 0.16, 5.25, 1.6, 0.08, 0.7, ink);
    door(x, -b - 0.2, 0.12, 0.82, 1.7, cream);
  }
  for (const s of [-1, 1]) {
    if (near) window(x + s * (a + 0.01), 0, 2.2, 0.28, 1.0, cream, (s * pi) / 2);
    window(x + s * (a + 0.01), 0, 5.2, 0.4, 0.75, cream, (s * pi) / 2);
  }
  rect(x, -b - 0.18, near ? 2.95 : 2.6, 0.18, 0.08, 0.5, glow);
  post(2.66, -1.32, 0, 1.6, 0.162, wood);
  lathe(
    2.66,
    -1.32,
    [
      [0.73, 0.34],
      [1.56, 0.79],
      [4.35, 0.58],
      [6.82, 0],
    ],
    ['2c4934', '345e37', '547338'],
    near ? 9 : 5,
  );
  if (near) {
    for (let j = 0; j < 5; j++) {
      const X = 2.66 + 0.39 * Math.cos((2 * pi * j) / 5);
      const Y = -1.32 + 0.39 * Math.sin((2 * pi * j) / 5);
      lathe(
        X,
        Y,
        [
          [1.44, 0.23],
          [2.36, 0.44],
          [4.87 + j * 0.26, 0],
        ],
        green,
        5,
      );
    }
  }
}

// Escola de madeira da Nova Inglaterra (schoolhouse): fachada vermelha, frontão branco e campanário com cúpula.
function schoolhouse(o: Oficina) {
  const { near, rect, lathe, post, hip, gable, endwall, window, ball, disk } = o;
  const white = 'fff1d4';
  rect(0, 0, 0, 5.37, 6.51, 0.31, basalt, 0.14);
  rect(0, 0, 0.3, 5.24, 6.34, 3.82, red);
  endwall(0, 0, 4.08, 5.23, 6.34, 1.97, red);
  gable(0, 0, 4.01, 5.85, 7.07, 2.27, slate, white);
  rect(0, 0, 3.88, 5.59, 6.73, 0.23, white);
  for (const s of [-1, 1]) {
    const X = s * 1.2;
    rect(X, -3.22, 0.28, 1.52, 0.2, 2.46, white);
    rect(X, -3.35, 0.29, 1.18, 0.15, 2.31, green);
    rect(X, -3.44, 1.64, 0.83, 0.09, 0.68, glow);
    for (let i = 0; i < 3; i++) {
      const y = -1.94 + 1.94 * i;
      if (near) {
        rect(2.64 * s, y, 1.24, 0.21, 1.33, 1.98, white);
        rect(2.76 * s, y, 1.39, 0.11, 1.06, 1.68, glow);
        rect(2.83 * s, y, 1.39, 0.07, 0.069, 1.68, white);
        for (let j = 0; j < 2; j++) rect(2.83 * s, y, 1.94 + j * 0.51, 0.07, 1.11, 0.08, white);
      } else rect(2.62 * s, y, 1.39, 0.16, 1, 1.68, glow);
    }
    if (near) {
      for (const k of [-1, 1]) rect(2.54 * s, 3.14 * k, 0.3, 0.238, 0.25, 3.66, white);
      for (let j = 0; j < 2; j++) rect(X, -3.43, 0.48 + j * 0.51, 0.91, 0.08, 0.41, teal);
      ball(X - 0.42 * s, -3.48, 1.48, 0.066, gold);
      rect(X, -3.38, 2.72, 1.72, 0.49, 0.124, white);
      for (let j = 0; j < 8; j++) rect(2.61 * s, 0, 0.49 + 0.413 * j, 0.071, 6.21, 0.057, '93301f');
    }
  }
  stair(o, -3.69, 4.41, 3);
  if (near) {
    for (const s of [-1, 1]) window(1.22 * s, 3.15, 1.18, 0.87, 1.92, white, pi);
  }
  disk(0, -3.21, 4.96, 0.59, white);
  disk(0, -3.32, 4.96, 0.423, green);
  if (near) {
    for (let i = 0; i < 4; i++) rect(0, -3.42, 4.7 + i * 0.155, 0.65, 0.11, 0.06, white);
  }
  const y = -1.88;
  rect(0, y, 5.28, 1.86, 1.86, 1.14, white, 0.08);
  rect(0, y, 6.39, 2.21, 2.21, 0.18, slate);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) post(s * 0.81, y + k * 0.81, 6.56, 1.6, 0.145, white, 4);
  }
  lathe(
    0,
    y,
    [
      [6.81, 0.63],
      [7.07, 0.39],
      [7.68, 0.24],
      [7.74, 0.12],
    ],
    gold,
    near ? 10 : 5,
  );
  post(0, y, 7.65, 0.49, 0.108, dark, 4);
  if (near) ball(0, y, 6.71, 0.118, wood);
  rect(0, y, 8.08, 2.07, 2.07, 0.21, white);
  hip(0, y, 8.26, 2.58, 2.58, 1.48, 0, slate, true);
  ball(0, y, 9.76, 0.152, gold);
}

export const COLECAO_B2: Record<string, Spec> = {
  campanile: { fn: campanile, theme: 'chamonix', house: HOUSE_B.chamonix, s: 1.875, ratio: 1.66 },
  gojunoto: { fn: gojunoto, theme: 'oriental', house: HOUSE_B.oriental, s: 1.875, ratio: 1.91 },
  jinja: { fn: jinja, theme: 'oriental', house: HOUSE_B.oriental, s: 1.875, ratio: 1.62 },
  pigeonnier: { fn: pigeonnier, theme: 'provenca', house: HOUSE_B.provenca, s: 1.875, ratio: 1.61 },
  schoolhouse: { fn: schoolhouse, theme: 'novainglaterra', house: HOUSE_B.novainglaterra, s: 1.875, ratio: 1.61 },
};
