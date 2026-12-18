// Oficina dos marcos da A7: as ferramentas de `scripts/blender/marcos.py` e `scripts/blender/paisagens.py` (o ateliê do Astra no
// Blender), portadas linha a linha para o jogo gerar as malhas aprovadas em código, sem arquivo de arte nem malha embutida. O que sai
// daqui são polígonos no espaço do ateliê (Z para cima, frente em -Y), iguais aos do script; `kits/marcos.ts` os escala, triangula e
// vira para o espaço do kit. `scripts/marcos.mjs` confere, vértice a vértice, contra o que o Blender 5.2.2 gera a partir dos scripts.
// Armadilhas do porte: `face` arredonda a 6 casas como o `round(x, 6)` do Python (só um empate exato difere, e a conferência pegaria), o índice
// negativo de lista do Python vira `at(-1)`, e o `rod` faz a conta em precisão simples, como o `mathutils.Vector` do Blender.

export type V3 = readonly [number, number, number];

/** As cores do ateliê, em sRGB sem cerquilha, como no script. */
export const C = {
  gold: 'dca846',
  pale: 'ffe4a0',
  ink: '282734',
  dark: '3d3031',
  wood: '734332',
  oak: 'a56137',
  snow: 'e4f0ef',
  cream: 'ffedcc',
  stone: 'd6ba8e',
  trim: 'f5dba4',
  red: 'ae492b',
  brick: 'ae563b',
  slate: '3c4857',
  teal: '347274',
  green: '285048',
  blue: '346389',
  glow: 'ffcc70',
  // Só da segunda coleção.
  sand: 'e6bd80',
  alabaster: 'fff3d7',
  lapis: '244b79',
  ochre: 'b67944',
  cal: 'f9efda',
  tile: 'b8472c',
  basalt: '64606a',
  cobalt: '2f6687',
  copper: '41827c',
  lacquer: 'b33521',
  bark: '513637',
  roof: '39445a',
} as const;

const { cos, sin, PI: pi } = Math;
const f = Math.fround;

/** Polígonos de um marco: vértices (sem repetição, já arredondados), faces por índice e a cor de cada face. */
export interface Maquete {
  verts: V3[];
  faces: number[][];
  colors: string[];
}

/** Precisão simples nas contas do `rod`, como o `mathutils.Vector`. */
const fv = (p: V3): V3 => [f(p[0]), f(p[1]), f(p[2])];
const fsub = (a: V3, b: V3): V3 => [f(a[0] - b[0]), f(a[1] - b[1]), f(a[2] - b[2])];
const fadd = (a: V3, b: V3): V3 => [f(a[0] + b[0]), f(a[1] + b[1]), f(a[2] + b[2])];
const fmul = (a: V3, s: number): V3 => {
  const k = f(s);
  return [f(a[0] * k), f(a[1] * k), f(a[2] * k)];
};
const fcross = (a: V3, b: V3): V3 => [f(f(a[1] * b[2]) - f(a[2] * b[1])), f(f(a[2] * b[0]) - f(a[0] * b[2])), f(f(a[0] * b[1]) - f(a[1] * b[0]))];
const fnorm = (a: V3): V3 => {
  const d = f(f(f(a[0] * a[0]) + f(a[1] * a[1])) + f(a[2] * a[2]));
  if (d <= 1e-35) return [0, 0, 0];
  const l = f(Math.sqrt(d));
  return fmul(a, f(1 / l));
};

/** As ferramentas do ateliê sobre uma maquete nova. `near` = a versão de perto (a de longe pula os miúdos). */
export function oficina(near: boolean) {
  const m: Maquete = { verts: [], faces: [], colors: [] };
  const cache = new Map<string, number>();
  const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

  function face(v: readonly V3[], c: string) {
    const ids: number[] = [];
    for (const p of v) {
      const k: V3 = [r6(p[0]), r6(p[1]), r6(p[2])];
      const key = `${k[0]},${k[1]},${k[2]}`;
      let i = cache.get(key);
      if (i === undefined) {
        i = m.verts.length;
        cache.set(key, i);
        m.verts.push(k);
      }
      if (!ids.includes(i)) ids.push(i);
    }
    if (ids.length >= 3) {
      m.faces.push(ids);
      m.colors.push(c);
    }
  }

  function skin(rings: readonly (readonly V3[])[], cs: string | readonly string[], caps = true) {
    const list = typeof cs === 'string' ? [cs] : cs;
    if (caps) {
      face([...rings[0]].reverse(), list[0]);
      face(rings[rings.length - 1], list[list.length - 1]);
    }
    for (let i = 0; i + 1 < rings.length; i++) {
      const a = rings[i], b = rings[i + 1];
      for (let j = 0; j < a.length; j++) face([a.at(j - 1)!, a[j], b[j], b.at(j - 1)!], list[Math.min(i, list.length - 1)]);
    }
  }

  const turn = ([u, v, z]: V3, a: number, x: number, y: number): V3 => [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), z];

  function rect(x: number, y: number, z: number, w: number, d: number, h: number, c: string | readonly string[], b = 0, a = 0) {
    let p: [number, number][];
    if (b && near) {
      b = Math.min(w * 0.24, d * 0.24, b);
      p = [
        [-w / 2 + b, -d / 2],
        [w / 2 - b, -d / 2],
        [w / 2, -d / 2 + b],
        [w / 2, d / 2 - b],
        [w / 2 - b, d / 2],
        [-w / 2 + b, d / 2],
        [-w / 2, d / 2 - b],
        [-w / 2, -d / 2 + b],
      ];
    } else
      p = [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [w / 2, d / 2],
        [-w / 2, d / 2],
      ];
    skin([z, z + h].map((t) => p.map(([u, v]) => turn([u, v, t], a, x, y))), c);
  }

  function lathe(x: number, y: number, profile: readonly (readonly [number, number])[], c: string | readonly string[], n = 8, aspect = 1, rot = 0) {
    const as = Array.from({ length: n }, (_, i) => rot + (2 * pi * (i + 0.5)) / n);
    skin(
      profile.map(([z, r]) => as.map((a): V3 => [x + r * cos(a), y + aspect * r * sin(a), z])),
      c,
    );
  }

  const post = (x: number, y: number, z: number, h: number, r: number, c: string, n = 6) => lathe(x, y, [[z, r], [z + h, r]], c, n);

  function rod(p: V3, q: V3, w: number, c: string | readonly string[], w2: number | null = null, n = 4) {
    const P = fv(p), Q = fv(q);
    const d = fnorm(fsub(Q, P));
    const u = fnorm(fcross(d, Math.abs(d[2]) < 0.94 ? [0, 0, 1] : [0, 1, 0]));
    const v = fcross(d, u);
    const as = Array.from({ length: n }, (_, i) => (2 * pi * (i + 0.5)) / n);
    skin(
      ([[P, w], [Q, w2 ?? w]] as [V3, number][]).map(([t, r]) => as.map((a) => fadd(t, fmul(fadd(fmul(u, cos(a)), fmul(v, sin(a))), r)))),
      c,
    );
  }

  function hip(x: number, y: number, z: number, w: number, d: number, h: number, t: number, cs: string | readonly string[], curve = false, flare = 0) {
    const rings: V3[][] = [];
    for (const s of curve && near ? [0, 0.12, 0.53, 1] : [0, 1]) {
      const W = ((1 - s) * w) / 2 + (s * t) / 2;
      let D = ((1 - s) * d) / 2 + s * Math.max(0.001, (d - w + t) / 2);
      if (t === 0 && d < w) D = ((1 - s) * d) / 2;
      const a = z + h * (curve ? s ** 1.32 : s);
      rings.push(
        (
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ] as const
        ).map(([xx, yy]): V3 => [x + xx * W, y + yy * D, a + (1 - s) ** 6 * flare * Math.abs(yy)]),
      );
    }
    skin(rings, cs);
  }

  function gable(x: number, y: number, z: number, w: number, d: number, h: number, c: string, edge: string, axis = 0) {
    // Cumeeira, testeiras e as duas águas do telhado.
    const p = (u: number, v: number, k: number) => turn([u, v, k], axis, x, y);
    for (const j of [-1, 1]) {
      skin(
        (
          [
            [0, z + h],
            [(j * w) / 2, z],
          ] as const
        ).map(([u, k]) => [p(u, -d / 2, k), p(u, d / 2, k), p(u, d / 2, k + 0.19), p(u, -d / 2, k + 0.19)]),
        c,
      );
      if (near) rod(p((j * w) / 2, -d / 2 - 0.04, z), p(0, -d / 2 - 0.04, z + h), 0.125, edge);
    }
    if (near) rod(p(0, -d / 2 - 0.13, z + h + 0.16), p(0, d / 2 + 0.13, z + h + 0.16), 0.144, edge);
  }

  function endwall(x: number, y: number, z: number, w: number, d: number, h: number, c: string, a = 0) {
    skin(
      [-d / 2, d / 2].map((v) =>
        (
          [
            [-w / 2, z],
            [w / 2, z],
            [0, z + h],
          ] as const
        ).map(([u, t]) => turn([u, v, t], a, x, y)),
      ),
      c,
    );
  }

  function arch(x: number, y: number, z: number, r: number, h: number, c: string, a = 0, depth = 0.1) {
    // O vão é de arco pleno, com a face da frente avançando para fora da fachada.
    const n = near ? 8 : 4;
    const path: [number, number][] = [
      [-r, 0],
      [r, 0],
      ...Array.from({ length: n + 1 }, (_, i): [number, number] => [r * cos((i * pi) / n), h - r + r * sin((i * pi) / n)]),
    ];
    skin(
      [0, -depth].map((v) => path.map(([u, t]) => turn([u, v, z + t], a, x, y))),
      c,
    );
  }

  function window(x: number, y: number, z: number, w: number, h: number, frame: string = C.cream, a = 0, lit: string = C.glow) {
    if (near) {
      arch(x, y, z, w / 2 + 0.1, h + 0.16, frame, a, 0.11);
      arch(x, y, z + 0.1, w / 2, h - 0.04, lit, a, 0.17);
      if (w > 0.47) {
        const [X, Y] = turn([0, -0.19, 0], a, x, y);
        rect(X, Y, z + 0.1, 0.064, 0.06, h - 0.08, frame, 0, a);
        rect(X, Y, z + h * 0.63, w, 0.062, 0.07, frame, 0, a);
      }
    } else rect(x, y, z, w, 0.16, h, lit, 0, a);
  }

  function door(x: number, y: number, z: number, w: number, h: number, frame: string) {
    if (!near) {
      rect(x, y - 0.03, z, w, 0.24, h, C.dark);
      return;
    }
    arch(x, y, z, w / 2 + 0.22, h + 0.28, frame, 0, 0.16);
    arch(x, y, z, w / 2, h, C.dark, 0, 0.21);
    arch(x, y - 0.2, z, w * 0.39, h - 0.15, C.wood, 0, 0.06);
    rect(x, y - 0.27, z, 0.055, 0.04, h - 0.17, C.dark);
    for (const t of [0.3, 1.12]) rect(x, y - 0.29, z + t, w * 0.65, 0.03, 0.055, C.gold);
    rect(x, y - 0.33, z - 0.03, w + 0.64, 0.68, 0.14, C.stone, 0.06);
  }

  function cross(x: number, y: number, z: number, k: number, c: string = C.gold) {
    rect(x, y, z, 0.13 * k, 0.13 * k, 1.12 * k, c);
    rect(x, y, z + 0.69 * k, 0.75 * k, 0.13 * k, 0.12 * k, c);
  }

  function ball(x: number, y: number, z: number, r: number, c: string) {
    lathe(
      x,
      y,
      [
        [z - r, 0],
        [z - 0.51 * r, 0.86 * r],
        [z, r],
        [z + 0.51 * r, 0.86 * r],
        [z + r, 0],
      ],
      c,
      near ? 8 : 5,
    );
  }

  /** Só da primeira coleção: a arquivolta vazada (cada aduela deixa o céu visível atrás do sino). */
  function frontArc(x: number, y: number, z: number, r: number, t: number, d: number, c: string, n = 8) {
    for (let i = 0; i < n; i++)
      skin(
        [(i * pi) / n, ((i + 1) * pi) / n].map((a) =>
          (
            [
              [r, y],
              [r + t, y],
              [r + t, y + d],
              [r, y + d],
            ] as const
          ).map(([R, Y]): V3 => [x + R * cos(a), Y, z + R * sin(a)]),
        ),
        c,
      );
  }

  /** Só da segunda coleção: tronco de pirâmide em níveis `[z, largura, fundo]`. */
  function taper(x: number, y: number, levels: readonly (readonly [number, number, number])[], colors: string | readonly string[]) {
    skin(
      levels.map(([z, w, d]) =>
        (
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ] as const
        ).map(([u, v]): V3 => [x + (u * w) / 2, y + (v * d) / 2, z]),
      ),
      colors,
    );
  }

  /** Só da segunda coleção: disco de frente (eixo -Y). */
  const disk = (x: number, y: number, z: number, r: number, c: string, d = 0.07, n = 12) => rod([x, y, z], [x, y - d, z], r, c, null, near ? n : 6);

  return { m, near, face, skin, turn, rect, lathe, post, rod, hip, gable, endwall, arch, window, door, cross, ball, frontArc, taper, disk };
}

export type Oficina = ReturnType<typeof oficina>;

/** `random.Random(seed)` do Python (Mersenne Twister, semente inteira): a chaminé de fada da `kilise` sorteia o contorno com ele. */
export function pyRandom(seed: number) {
  const mt = new Uint32Array(624);
  let idx = 624;
  const init = (s: number) => {
    mt[0] = s >>> 0;
    for (let i = 1; i < 624; i++) mt[i] = (Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i) >>> 0;
  };
  // init_by_array com a chave [seed] (o Python parte o inteiro em palavras de 32 bits).
  init(19650218);
  const key = [seed >>> 0];
  let i = 1,
    j = 0;
  for (let k = Math.max(624, key.length); k; k--) {
    mt[i] = ((mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + key[j] + j) >>> 0;
    i++;
    j++;
    if (i >= 624) {
      mt[0] = mt[623];
      i = 1;
    }
    if (j >= key.length) j = 0;
  }
  for (let k = 623; k; k--) {
    mt[i] = ((mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i) >>> 0;
    i++;
    if (i >= 624) {
      mt[0] = mt[623];
      i = 1;
    }
  }
  mt[0] = 0x80000000;
  const next = () => {
    if (idx >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      idx = 0;
    }
    let y = mt[idx++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  };
  const random = () => ((next() >>> 5) * 67108864 + (next() >>> 6)) / 9007199254740992;
  return { uniform: (a: number, b: number) => a + (b - a) * random() };
}

export { cos, sin, pi };
