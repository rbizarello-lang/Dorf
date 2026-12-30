// Ferramentas da segunda coleção da A7 (`scripts/blender/paisagens.py`) que mais de um marco usa: as asas do disco alado, a coluna
// papiriforme, o bulbo, a escadaria, a nave caiada e o beiral de cantos arrebitados. Portadas linha a linha, como em `marcos-oficina.ts`.
import { C, type Oficina, type V3, cos, sin, pi } from './marcos-oficina';

const { gold, stone, cream, teal, glow, sand, lapis, tile, brick, basalt, copper, bark, slate } = C;

export function wing(o: Oficina, y: number, z: number, w: number) {
  const { near, skin, rod, disk } = o;
  for (const s of [-1, 1]) {
    skin(
      [y, y - 0.065].map((Y) =>
        (
          [
            [0.1, 0],
            [0.5, 0.064],
            [0.48, 0.013],
            [0.28, -0.032],
            [0.07, -0.053],
          ] as const
        ).map(([x, h]): V3 => [x * s * w, Y, z + h * w]),
      ),
      lapis,
    );
    if (near)
      for (let i = 0; i < 7; i++) {
        const x = 0.106 + i * 0.052;
        rod([x * s * w, y - 0.08, z + w * (0.074 * x - 0.047)], [(x + 0.017) * s * w, y - 0.08, z + w * (0.151 * x - 0.03)], 0.035, gold);
      }
  }
  disk(0, y - 0.05, z, w * 0.099, gold);
  if (near) disk(0, y - 0.12, z, w * 0.071, tile);
}

export function papyrus(o: Oficina, x: number, y: number, z: number, h: number) {
  o.lathe(
    x,
    y,
    [
      [z, 0.34],
      [z + 0.18, 0.33],
      [z + 0.27, 0.25],
      [z + h - 0.66, 0.19],
      [z + h - 0.42, 0.25],
      [z + h - 0.19, 0.38],
      [z + h, 0.38],
    ],
    [stone, cream, sand, lapis, teal, gold],
    8,
  );
}

export function onion(o: Oficina, x: number, y: number, z: number, r: number, h: number, c: string) {
  const { near, lathe, rod, ball } = o;
  let profile: (readonly [number, number])[] = [
    [0, 0.55],
    [0.07, 0.72],
    [0.28, 1],
    [0.45, 0.96],
    [0.58, 0.77],
    [0.72, 0.41],
    [0.83, 0.19],
    [1, 0.077],
  ];
  if (!near) profile = [0, 2, 4, 6, 7].map((i) => profile[i]);
  lathe(
    x,
    y,
    profile.map(([t, w]) => [z + t * h, r * w] as const),
    c,
    near ? 12 : 6,
  );
  if (near) {
    for (let j = 0; j < 6; j++) {
      const a = (j * pi) / 3;
      const ribs = profile.map(([t, w]): V3 => [x + cos(a) * w * r, y + sin(a) * w * r, z + h * t]);
      for (let k = 0; k + 1 < ribs.length; k++) rod(ribs[k], ribs[k + 1], 0.038, c !== copper ? gold : '609986');
    }
    ball(x, y, z + h + 0.06, 0.165, gold);
  }
}

export function stair(o: Oficina, y: number, w: number, n: number, c: string = stone) {
  const { near, rect } = o;
  for (let i = 0; i < (near ? n : 1); i++) rect(0, y + 0.11 * i, near ? 0.101 * i : 0, w - i * 0.12, 1.12 - 0.22 * i, near ? 0.11 : 0.1 * n, c, 0.04);
}

export function nave(o: Oficina, w: number, d: number, h: number, y: number, c: string, paint: string, trim: string) {
  const { near, rect, endwall, gable, window, rod, disk } = o;
  rect(0, y, 0, w, d, h, c, 0.15);
  endwall(0, y, h - 0.05, w, d, 1.48, c);
  gable(0, y, h - 0.16, w + 0.5, d + 0.44, 1.76, paint, brick);
  if (near) {
    window(0, y + d / 2 - 0.02, h - 2.62, 0.72, 1.84, stone, pi);
    // A empena do fundo: cunhais e cimalha na cor da portada e um óculo.
    for (const s of [-1, 1]) rect(s * (w / 2 - 0.08), y + d / 2 - 0.08, 0.37, 0.34, 0.34, h - 0.49, trim);
    rect(0, y + d / 2, h - 0.2, w + 0.1, 0.2, 0.18, trim);
    disk(0, y + d / 2, h + 0.52, 0.36, trim, -0.1);
    disk(0, y + d / 2, h + 0.52, 0.23, glow, -0.16);
    rect(0, y, 0, w + 0.18, d + 0.12, 0.37, basalt, 0.09);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) window((s * w) / 2, y + d * 0.27 * (j - 1), h - 2.37, 0.61, 1.68, stone, (s * pi) / 2);
      for (let i = 0; i < 11; i++) {
        const Y = y + ((i - 5) * d) / 11;
        rod([0, Y, h + 1.8], [s * (w / 2 + 0.25), Y, h + 0.04], 0.063, 'db7244');
      }
    }
  }
}

export function eaves(o: Oficina, x: number, y: number, z: number, w: number, d: number, h: number, tip: number, c: string) {
  const { near, turn, skin, rod, post } = o;
  // Cantos arrebitados no contorno. A linha central do beiral desce suavemente.
  const perimeter: [number, number][] = [];
  const cuts = near ? 4 : 2;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < cuts; j++) {
      const [u, v] = turn([(j * 2) / cuts - 1, -1, 0], (i * pi) / 2, 0, 0);
      perimeter.push([u, v]);
    }
  const rings: V3[][] = [];
  for (const t of near ? [0, 0.07, 0.24, 0.59, 1] : [0, 0.13, 1]) {
    const W = (w * (1 - t) + tip * t) / 2;
    const D = (d * (1 - t) + (tip + d - w) * t) / 2;
    rings.push(perimeter.map(([u, v]): V3 => [x + u * W, y + v * D, z + h * t ** 1.55 + 0.11 * Math.min(1, t * 10) + w * 0.069 * (1 - t) ** 2 * (u * v) ** 2]));
  }
  skin(rings, [bark, c, c, c]);
  if (near) {
    rings[1].forEach((p, i) => rod(p, rings[1].at(i - 1)!, 0.052, slate));
    for (let i = 0; i < perimeter.length; i += cuts) {
      for (let k = 1; k + 1 < rings.length; k++) rod(rings[k][i], rings[k + 1][i], 0.079, slate);
      post(rings[1][i][0], rings[1][i][1], rings[1][i][2], 0.106, 0.075, gold, 5);
    }
  }
}
