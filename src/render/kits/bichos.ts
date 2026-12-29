import type { V3 } from './escultura';
import { birdNear, fourLegsNear } from './bichosDeRua';
import { Figure, type Detail, type Paint } from './figura';

// Bichos do mapa. Os de quatro patas saem de um molde só: tronco em anéis, pescoço e cabeça num corpo contínuo, patas com joelho e
// jarrete, e o que faz a espécie (chifre, corcova, lã, manchas) por cima. Cabeça e patas um pouco maiores que o natural, como
// miniatura de maquete. Medidas em milésimos; `lib.ts` aplica a escala de cada bicho (`BEAST_SCALE`, `BEAST_CAPS`).

export type P5 = [number, number, number, number, number];

export interface Beast {
  /** Tronco, do quadril ao peito: [x, barriga, dorso, meia largura]. */
  trunk: [number, number, number, number][];
  /** Do peito à nuca e ao focinho: [x, y, z, meia largura, meia altura]. O primeiro ponto (dentro do peito) é o eixo do pasto. */
  neck: P5[];
  /** [x da frente, x de trás, altura do ombro, afastamento em z]. */
  legs: [number, number, number, number];
  /** Meia espessura no alto da pata, no joelho e no pé. */
  leg: [number, number, number];
  coat?: Paint;
  legPaint?: Paint;
  hoof?: string;
  muzzle?: Paint;
  /** Orelha: raiz [x, y, z] e ponta [x, y, z] do lado +z, e a largura dela. */
  ear: [V3, V3, number];
  earPaint?: Paint;
  /** Olho: [x, y, z]. */
  eye: V3;
  tail: P5[];
  tailPaint?: Paint;
  /** Altura do focinho no pasto (0 = no chão). */
  reach?: number;
  /** Só no passeio na rua: casco fendido (o comum), inteiro ou pata de dedos; pelo curto ou lã, com o tamanho dos caracóis. */
  foot?: 'fendido' | 'inteiro' | 'dedos';
  wool?: number;
  /** Corcova ou cupim, que ali nasce do dorso (no mapa é uma bola em `extra`). */
  hump?: P5[];
  extra?: (f: Figure) => void;
  /** O que acompanha a cabeça (chifres, crina, barba). */
  crown?: (f: Figure) => void;
}

const COAT: [string, number] = ['#ffffff', 1];
const DARK = '#2c2522', HORN = '#d8c7a4', HOOF = '#3b3029';
const coat: Paint = () => COAT;
/** Pelo com a barriga clara: abaixo de `y`, a cor `c`. */
const belly = (y: number, c: string): Paint => (_x, h) => (h < y ? c : COAT);

/** Chifre, dos dois lados: caminho do lado +z, afinando. De longe, só o pé, o ponto mais alto (a foice do íbex) e a ponta. */
export const horns = (f: Figure, path: V3[], r: number, c = HORN, n = 3) => {
  const top = path.reduce((a, b) => (b[1] > a[1] ? b : a));
  for (const s of [1, -1]) f.limb((f.far ? path.filter((v, i) => !i || i === path.length - 1 || v === top) : path).map(([x, y, z], i, a) => [x, y, z * s, r * (1 - (0.8 * i) / (a.length - 1)), r * (1 - (0.8 * i) / (a.length - 1))]), n, c, { soft: 70 });
};
/** Crina ou barbela: uma lâmina de dois lados no plano do corpo. */
const mane = (f: Figure, top: [number, number][], base: [number, number][], c: Paint, tint = 0) => {
  // De perto a crina tem corpo: uma crista de pelo, e não uma lâmina.
  if (f.street) return void f.limb(top.map(([x, y], i) => [(x + base[i][0]) / 2, (y + base[i][1]) / 2 - 0.6, 0, i % (top.length - 1) ? 1.3 : 0.7, Math.hypot(x - base[i][0], y - base[i][1]) / 2]), 6, c, { tint, soft: 80, of: 'cabelo' });
  for (let i = 0; i + 1 < top.length; i++) f.leaf([[top[i][0], top[i][1], 0], [top[i + 1][0], top[i + 1][1], 0], [base[i + 1][0], base[i + 1][1], 0], [base[i][0], base[i][1], 0]], c, { tint });
};

function fourLegs(f: Figure, b: Beast) {
  if (f.street) return fourLegsNear(f, b);
  const [px, py] = b.neck[0];
  f.trunk(b.trunk, b.coat ?? coat, { soft: 62, tint: 1, grad: [0.84, 1.04, b.trunk[1][1], b.trunk[1][2]] });
  // Patas em diagonal: a da frente de um lado anda com a de trás do outro.
  const [fx, bx, top, dz] = b.legs, [r0, r1, r2] = b.leg, paint = b.legPaint ?? coat, n = f.pick(3, 4, 5);
  for (const s of [1, -1]) for (const front of [true, false]) {
    const x = front ? fx : bx, dir = front ? s : -s, z = s * dz, hock = front ? 0 : -r0 * 0.75;
    f.at(x, top, 0, dir, () => {
      const path: P5[] = [[x, 1.2, z, r2 * 1.15, r2 * 1.15], [x + hock * 0.4 - 0.2, top * 0.24, z, r2 * 0.85, r2 * 0.85], [x + hock, top * 0.48, z, r1, r1 * 1.1], [x + (front ? 0 : 1), top * 1.05, z * 0.86, r0 * 0.85, r0 * 1.25]];
      f.limb(f.far ? [path[0], path[3]] : f.near ? path : [path[0], path[2], path[3]], n, paint, { soft: 62, tint: 1 });
      if (!f.far) f.limb([[x + 0.2, 2.6, z, r2 * 1.25, r2 * 1.25], [x + 0.7, 0, z, r2 * 1.5, r2 * 1.7]], f.near ? n : 3, b.hoof ?? HOOF, { soft: 40 });
    });
  }
  f.limb(f.far ? [b.tail[0], b.tail[b.tail.length - 1]] : b.tail, 3, b.tailPaint ?? coat, { soft: 70, tint: 1 });
  b.extra?.(f);
  // Quanto a cabeça gira para o focinho chegar ao chão (o pasto do `Life` vai até ~1,12 rad).
  const tip = b.neck[b.neck.length - 1], dx = tip[0] - px, dy = tip[1] - tip[4] - py;
  let a = 0;
  while (a < 1.9 && py + dy * Math.cos(a) - dx * Math.sin(a) > (b.reach ?? 1)) a += 0.02;
  f.at(px, py, a / 1.12, 0, () => {
    const last = b.neck.length - 1, cut = (b.neck[last - 1][0] + tip[0]) / 2 - 0.4;
    const muz = b.muzzle ?? DARK, coatFn = b.coat ?? coat;
    const paintHead: Paint = (x, y, z) => (x > cut && y < b.neck[last - 1][1] + b.neck[last - 1][4] ? (typeof muz === 'string' ? muz : muz(x, y, z)) : typeof coatFn === 'string' ? coatFn : coatFn(x, y, z));
    // O focinho fecha em curva, não num corte reto.
    const nose: P5 = [tip[0] + tip[3] * 0.6, tip[1] - tip[4] * 0.3, 0, tip[3] * 0.55, tip[4] * 0.55];
    f.limb(f.far ? [b.neck[0], b.neck[Math.max(1, last - 2)], tip] : [...b.neck, nose], f.pick(4, 6, 8), paintHead, { soft: 58, tint: 1 });
    const [r, t, w] = b.ear;
    for (const s of [1, -1]) {
      const m: V3 = [(r[0] + t[0]) / 2, (r[1] + t[1]) / 2, (r[2] + t[2]) / 2];
      const pts: V3[] = f.near ? [[r[0], r[1], r[2] * s], [m[0] - w, m[1], m[2] * s], [t[0], t[1], t[2] * s], [m[0] + w, m[1], m[2] * s]] : [[r[0] - w * 0.7, r[1], r[2] * s], [t[0], t[1], t[2] * s], [r[0] + w * 0.7, r[1], r[2] * s]];
      f.leaf(pts, b.earPaint ?? coat, { tint: 1 });
      if (f.near) {
        const [ex, ey, ez] = b.eye;
        f.leaf([[ex - 1.5, ey, ez * s], [ex, ey - 1.1, ez * s], [ex + 1.4, ey + 0.2, ez * s], [ex, ey + 1.3, ez * s]], '#17120f');
      }
    }
    b.crown?.(f);
  });
}

/** Mancha de pelo repetível (sem sorteio): verdadeira em ilhas do flanco. */
const spot = (x: number, y: number, z: number, k = 1) => Math.sin(x * 0.17 * k + 1.3 + Math.sign(z) * 0.9) + Math.sin(y * 0.24 * k + x * 0.05 + 0.6) + Math.sin((x - y) * 0.11 * k + Math.sign(z) * 2.1) > 0.75;

const COW: Beast = {
  trunk: [[-31, 27, 43, 7], [-28, 22, 48, 11.5], [-18, 18.5, 48.5, 13.4], [-4, 17, 47, 14], [10, 19, 48, 12.8], [20, 22, 49, 10.5], [25, 27, 46, 7]],
  neck: [[17, 40, 0, 7, 9], [28, 45, 0, 6, 8], [35, 48, 0, 6.6, 7], [43, 44, 0, 5.4, 5.8], [51, 39, 0, 4.7, 4.6]],
  legs: [17, -23, 25, 7.4], leg: [4.4, 2.7, 2],
  ear: [[33, 51, 5], [30, 50, 15], 2.6], eye: [40, 48, 5.9], muzzle: '#dba08f',
  tail: [[-30.5, 46, 0, 1.5, 1.5], [-34, 38, 0, 1, 1], [-34, 20, 0, 0.9, 0.9], [-34, 12, 0, 1.9, 1.9]],
  tailPaint: (_x, y) => (y < 17 ? DARK : COAT),
  crown: (f) => horns(f, [[35, 53, 3], [36, 57, 8], [39, 60, 8.6]], 1.7),
  extra: (f) => { if (!f.far) f.ball(-16, 18, 0, 6, 4, 5.4, '#dba08f'); },
};
const OX_NECK: P5[] = [[17, 39, 0, 8, 10], [28, 43, 0, 6.8, 8.6], [36, 44, 0, 6.8, 7], [44, 38, 0, 5.4, 5.8], [51, 33, 0, 5, 4.6]];
const HORSE: Beast = {
  trunk: [[-29, 34, 47, 5.5], [-26, 28, 51, 9.4], [-15, 28, 51, 10.2], [-3, 27, 48.5, 10.6], [10, 27, 50, 10], [19, 30, 52, 8.4], [24, 35, 49, 5]],
  neck: [[15, 44, 0, 6, 10], [24, 55, 0, 4.6, 7.6], [31, 67, 0, 3.9, 5.4], [35, 70, 0, 4.2, 5], [44, 63, 0, 3.5, 3.9], [51, 57.5, 0, 3, 3]],
  legs: [16, -22, 34, 5.8], leg: [4.2, 2.3, 1.7], foot: 'inteiro',
  legPaint: (_x, y) => (y < 9 ? ['#8a8078', 0.4] : COAT),
  ear: [[33, 73, 2.6], [32.6, 81, 3.8], 1.6], eye: [38, 69, 4], muzzle: '#4a4040',
  tail: [[-28, 48, 0, 2, 2], [-34, 43, 0, 2.8, 2.8], [-36, 28, 0, 3, 3], [-35, 14, 0, 1, 1]], tailPaint: '#2a2220',
  crown: (f) => mane(f, [[37, 76], [29, 74], [20, 63], [12, 53]], [[36, 71], [31, 67], [24, 57], [16, 49]], '#2a2220'),
};
const ANTLER = '#cdb892';

const FOUR: Record<string, Beast> = {
  cow: COW,
  sheep: {
    trunk: [[-26, 24, 38, 7], [-23, 18, 43, 12.5], [-13, 15, 46, 14.6], [-1, 14, 45.6, 15], [11, 16, 45, 13.6], [19, 20, 42, 10], [22, 26, 37, 5.5]],
    neck: [[13, 34, 0, 7, 8.5], [22, 40, 0, 6.4, 7.6], [27, 42, 0, 5.6, 6.4], [33, 38, 0, 4.2, 4.6], [39, 33.5, 0, 3.2, 3.2]],
    legs: [13, -15, 19, 7], leg: [3.4, 2, 1.8], legPaint: '#3a302b', muzzle: '#3a302b',
    coat: (x) => (x > 27.5 ? '#3a302b' : COAT), ear: [[27, 43, 4], [24.5, 39.5, 13], 2.2], earPaint: '#3a302b', eye: [33.4, 41, 4.5],
    tail: [[-25, 37, 0, 2.6, 2.6], [-28.5, 30, 0, 2.9, 2.9], [-28, 23, 0, 1.4, 1.4]],
    // Lã em tufos: gomos por cima do tronco e o topete.
    wool: 1.5,
    extra: (f) => {
      if (f.far || f.street) return;
      const c: [number, number, number, number][] = f.near ? [[-18, 38, 8, 9], [-6, 40, -9, 9.6], [6, 39, 8, 9.2], [-17, 38, -8, 8.6], [-6, 41, 8, 8.4], [7, 38, -8.4, 9], [-20, 27, 0, 11.6]] : [[-14, 38, 6, 10], [2, 39, -6, 10]];
      for (const [x, y, z, r] of c) f.ball(x, y, z, r, r * 0.82, r * 0.8, coat, { soft: 80, tint: 1, grad: [0.82, 1.06, 26, 48] });
    },
    crown: (f) => { if (!f.far) f.ball(26.4, 46, 0, 5.4, 4, 5.4, coat, { soft: 80, tint: 1 }); },
  },
  goat: {
    trunk: [[-23, 26, 38, 5], [-20, 21, 42, 8.6], [-9, 19, 42, 9.8], [3, 19, 41, 9.8], [13, 21, 43, 8.6], [19, 26, 42, 5.5]],
    neck: [[12, 36, 0, 5, 7], [19, 45, 0, 4.2, 5.8], [24, 52, 0, 4.3, 5], [31, 48.5, 0, 3.6, 4], [38, 43, 0, 2.7, 2.9]],
    legs: [12, -16, 24, 5.6], leg: [3.2, 1.9, 1.5], legPaint: (_x, y) => (y < 11 ? ['#6a5446', 0.35] : COAT),
    ear: [[24, 54, 4], [21, 49, 11], 1.9], eye: [29.4, 51.6, 3.9], muzzle: '#7a685c',
    tail: [[-22, 40, 0, 2, 2], [-25.5, 45, 0, 1.8, 1.8], [-24.5, 48, 0, 0.6, 0.6]],
    crown: (f) => {
      horns(f, [[24, 56, 2], [21, 63, 4], [15, 65, 6], [11, 61, 7.4]], 1.7, '#6f5d4c');
      if (!f.far) f.limb([[35, 43, 0, 1.6, 1.4], [34.6, 34, 0, 0.3, 0.3]], 3, coat, { tint: 1 });
    },
    extra: (f) => { if (f.near && !f.street) mane(f, [[-20, 44], [-6, 44.4], [10, 45]], [[-20, 40], [-6, 40], [10, 40]], () => ['#d9d0c4', 1]); },
  },
  horse: HORSE,
  donkey: {
    ...HORSE,
    trunk: [[-25, 30, 41, 5], [-22, 24, 45, 9], [-12, 22, 45, 10], [0, 22, 43.5, 10], [11, 23, 45, 9], [18, 29, 43, 5]],
    neck: [[12, 38, 0, 5, 8], [20, 48, 0, 4, 6], [26, 56, 0, 4.2, 5.4], [35, 51, 0, 3.7, 4.2], [42.5, 45, 0, 3.2, 3.2]],
    legs: [13, -18, 28, 5.6], leg: [3.6, 2.1, 1.6], legPaint: coat, coat: belly(26, '#e6ddd0'),
    ear: [[25, 60, 2.6], [22.6, 75, 5], 2.3], eye: [30.4, 55, 4], muzzle: '#ebe3d6',
    tail: [[-24, 43, 0, 1.3, 1.3], [-28, 34, 0, 0.9, 0.9], [-28, 20, 0, 1.9, 1.9]], tailPaint: (_x, y) => (y < 28 ? '#3a302a' : COAT),
    crown: (f) => mane(f, [[28, 63], [22, 60], [14, 51], [9, 46]], [[27, 58], [23, 55], [17, 46], [12, 42]], '#3a302a'),
    // A cruz escura na cernelha, a marca do jumento.
    extra: (f) => { if (!f.far && !f.street) f.limb([[-20, 45.2, 0, 1.2, 0.6], [12, 45, 0, 1.2, 0.8]], 3, '#3a302a'); },
  },
  buffalo: {
    ...COW, neck: OX_NECK, coat, muzzle: '#4a4646', legPaint: (_x, y) => (y < 9 ? ['#b8b0a4', 0.5] : COAT),
    trunk: [[-31, 26, 43, 7.4], [-28, 20, 48, 12.4], [-17, 15, 49, 15], [-2, 14, 47.6, 15.6], [12, 16, 50, 14.4], [21, 20, 50, 11.6], [26, 26, 46, 7]],
    ear: [[33, 45, 6], [30, 42, 14.6], 2.2], eye: [41, 43, 6], extra: undefined,
    crown: (f) => horns(f, [[35, 49, 4], [32, 51, 14], [25, 54, 19], [18, 59, 16]], 2.5, '#5d564e'),
  },
  ox: { ...COW, neck: OX_NECK, muzzle: '#cf9a88', extra: undefined, coat: (x, y, z) => (spot(x, y, z, 0.9) && x < 24 ? ['#c9b7a4', 1] : COAT), crown: (f) => horns(f, [[35, 49, 3.6], [34, 55, 11], [37, 66, 13], [40, 72, 9]], 2.1) },
  zebu: {
    ...COW, neck: OX_NECK, muzzle: '#55504c', hump: [[9, 50, 0, 4.6, 6], [14, 52.5, 0, 4.6, 7]], extra: (f) => {
      // O cupim e a barbela: é por eles que o nelore se reconhece.
      if (!f.street) f.ball(13, 51.5, 0, 7.4, 8, 5.4, coat, { soft: 80, tint: 1 });
      mane(f, [[22, 34], [33, 38], [40, 36]], [[17, 14], [30, 21], [38, 33]], () => ['#e6ddd2', 1]);
    },
    ear: [[33, 46, 5], [31, 38, 13], 2.8], crown: (f) => horns(f, [[34, 50, 3.4], [31, 57, 6], [28, 63, 7]], 1.8, '#7a6e60'),
  },
  camel: {
    trunk: [[-25, 44, 54, 5], [-22, 38, 58, 9.4], [-12, 35, 60, 11.4], [0, 34, 60, 11.6], [11, 37, 57, 10], [19, 44, 54, 5]],
    neck: [[14, 48, 0, 5, 7], [25, 45, 0, 4, 5.4], [33, 55, 0, 3.4, 4.2], [35, 72, 0, 3.2, 3.8], [39, 77, 0, 4, 4], [50, 73, 0, 3.4, 3.2]],
    legs: [14, -18, 42, 6.4], leg: [4, 2.5, 2.2], foot: 'dedos', hoof: '#8a6d50', reach: 4, legPaint: coat,
    ear: [[36, 80, 2.8], [33, 84, 5], 1.3], eye: [42, 78.4, 3.8], muzzle: '#d8c2a4',
    tail: [[-24, 54, 0, 1.2, 1.2], [-28, 44, 0, 0.9, 0.9], [-28, 33, 0, 1.8, 1.8]], tailPaint: (_x, y) => (y < 38 ? '#6a4e36' : COAT),
    hump: [[-11, 60, 0, 6.4, 8], [-5, 66, 0, 5.6, 9], [2, 59, 0, 6, 8]],
    extra: (f) => { if (!f.street) f.ball(-5, 62, 0, 12.4, 13.4, 7.6, () => ['#e9d9c4', 1], { soft: 80, tint: 1 }); },
    crown: (f) => { if (!f.far) f.limb([[26, 38, 0, 1.8, 2], [33, 45, 0, 2, 2.4], [36, 60, 0, 1.4, 1.8]], 3, '#7a5a3e', { soft: 70 }); },
  },
  llama: {
    trunk: [[-19, 31, 43, 5.4], [-16, 25, 47, 9.6], [-6, 23, 48, 11], [5, 24, 47, 10.4], [13, 29, 45, 6]],
    neck: [[8, 40, 0, 5.4, 7], [14, 52, 0, 4.6, 5.4], [17, 66, 0, 4.2, 4.8], [18.5, 76, 0, 4.4, 5], [27, 74, 0, 2.9, 3]],
    legs: [9, -12, 29, 5.6], leg: [4, 2.4, 1.8], foot: 'dedos', wool: 0.7, ear: [[17, 80, 2.4], [16, 88, 3.4], 1.5], eye: [22, 77, 3.6], muzzle: '#7a6250',
    tail: [[-18, 44, 0, 2.4, 2.4], [-22, 40, 0, 2.8, 2.8], [-22, 33, 0, 1, 1]],
  },
  deer: {
    trunk: [[-22, 33, 43, 4.4], [-19, 28, 47, 7.8], [-9, 27, 46.6, 8.6], [3, 27, 45.6, 8.8], [13, 29, 47, 7.6], [18, 34, 45, 4.4]],
    neck: [[11, 41, 0, 4.6, 6.8], [18, 51, 0, 3.5, 5], [23, 61, 0, 3.6, 4.4], [30, 58, 0, 3, 3.5], [37, 53.6, 0, 2.2, 2.4]],
    legs: [12, -16, 32, 4.8], leg: [3.4, 1.7, 1.3], coat: belly(31, '#e4d3bb'), muzzle: '#3a2c25',
    ear: [[21, 63, 2.6], [17.4, 68, 9.6], 2.1], eye: [27, 61, 3.4],
    tail: [[-21, 45, 0, 2, 1.8], [-25, 42, 0, 1.8, 1.8], [-25.6, 38, 0, 0.6, 0.6]], tailPaint: '#f4ecdf',
    crown: (f) => antlers(f, 22.5, 65, 1),
    // O sarapintado do dorso (gamo e sika), só de perto.
    extra: (f) => { if (f.near) for (const s of [1, -1]) for (const [x, y] of [[-14, 42], [-8, 38.6], [-2, 42], [4, 38], [9, 41.6]]) if (f.street) f.ball(x, y, s * 8.9, 1.05, 0.95, 0.5, '#f0e4d0', { soft: 80, of: 'pelo' }); else f.leaf([[x - 1, y, s * 9.1], [x, y - 0.9, s * 9.3], [x + 1, y, s * 9.1], [x, y + 0.9, s * 8.9]], '#f0e4d0'); },
  },
  reindeer: {
    trunk: [[-24, 29, 40, 5], [-21, 23, 44, 9.4], [-10, 21, 45, 10.4], [3, 21, 45, 10.6], [14, 23, 46, 9.4], [20, 29, 44, 5.4]],
    neck: [[13, 37, 0, 6.4, 9], [22, 43, 0, 5.4, 8], [28, 48, 0, 4.4, 5.4], [36, 45, 0, 3.8, 4.2], [43.5, 40, 0, 3.2, 3.2]],
    legs: [14, -18, 27, 5.8], leg: [3.8, 2.2, 2], hoof: '#2f2824',
    coat: (x, y) => (x > 13 && x < 31 && y < 46 ? ['#ffffff', 0.25] : COAT), legPaint: (_x, y) => (y < 6 ? ['#f2ece0', 0.2] : COAT),
    ear: [[26, 52, 3.4], [22, 54, 10], 1.8], eye: [32, 48.6, 4.2], muzzle: '#d9cec0',
    tail: [[-23, 41, 0, 2, 2], [-27, 37, 0, 1.8, 1.8], [-27, 33, 0, 0.6, 0.6]], tailPaint: '#f4efe6',
    crown: (f) => antlers(f, 27, 53, 1.25, '#b7a282'),
  },
  moose: {
    trunk: [[-27, 40, 51, 5.4], [-24, 34, 55, 9.6], [-12, 31, 57, 11], [2, 30, 60, 11.6], [14, 32, 64, 10.6], [22, 40, 58, 6]],
    neck: [[14, 49, 0, 6.6, 9.4], [25, 54, 0, 5.4, 7.6], [32, 57, 0, 5, 6], [42, 52, 0, 4.4, 5], [52, 45, 0, 4.6, 4.4]],
    legs: [15, -20, 39, 6.2], leg: [4.6, 2.5, 2], legPaint: (_x, y) => (y < 20 ? ['#cbbfae', 0.75] : COAT), reach: 4,
    ear: [[30, 62, 3.6], [25, 66, 10.6], 2.1], eye: [37, 57, 4.6], muzzle: '#8d8078',
    tail: [[-26, 52, 0, 1.6, 1.6], [-29, 47, 0, 1, 1]],
    crown: (f) => {
      // Pás largas de alce: placa aberta com pontas, dos dois lados.
      for (const s of [1, -1]) {
        f.rod([32, 62, 3 * s], [31, 65, 11 * s], 1.6, ANTLER);
        f.leaf([[31, 65, 10 * s], [38, 68, 14 * s], [40, 75, 19 * s], [36, 74, 21 * s], [36, 80, 25 * s], [31, 76, 24.6 * s], [28, 81, 26 * s], [25, 74, 21 * s], [20, 74, 18 * s], [25, 67, 13 * s]], ANTLER);
      }
      if (!f.far) f.limb([[33, 50, 0, 1.8, 2.6], [32, 40, 0, 0.5, 0.6]], 3, coat, { tint: 1 });
    },
  },
  fox: {
    trunk: [[-17, 15, 24, 4], [-14, 11, 26, 6.6], [-4, 10.4, 26, 7.2], [6, 10.6, 27, 7], [13, 14, 27, 4.6]],
    neck: [[7, 21, 0, 5, 6], [14, 27, 0, 5.4, 5.8], [19, 31, 0, 6.8, 5.8], [24, 29.4, 0, 4.4, 4], [29, 27, 0, 2.2, 2]],
    foot: 'dedos', legs: [9, -11, 14.4, 4.2], leg: [2.8, 1.7, 1.5], hoof: '#2a211d', legPaint: (_x, y) => (y < 8 ? '#2f2521' : COAT), reach: 3,
    coat: (x, y) => (x > 9.4 && y < 13 + (x - 9.4) * 1.5 && y < 30.4 ? '#f6efe4' : COAT), muzzle: (x, y) => (x > 28.6 ? '#1d1714' : y > 30 ? COAT : '#f6efe4'),
    ear: [[18.6, 34.6, 4.2], [17.4, 43.4, 6], 2.9], earPaint: (_x, y) => (y > 40.4 ? '#2f2521' : COAT), eye: [23.2, 31.8, 4.9],
    // A cauda é meia raposa.
    tail: [[-15, 22, 0, 2, 2], [-22, 20, 0, 4.8, 4.6], [-30, 17, 0, 5.4, 5.2], [-37, 16, 0, 3.6, 3.6], [-41.4, 17, 0, 0.6, 0.6]], tailPaint: (x) => (x < -33 ? '#f6efe4' : COAT),
  },
  maned: {
    trunk: [[-18, 36, 45, 4], [-15, 32, 48, 6.4], [-5, 31, 48, 7], [6, 31, 50, 7], [13, 36, 49, 4.4]],
    neck: [[8, 43, 0, 4.4, 6.6], [15, 51, 0, 4.2, 5.8], [20, 56, 0, 5.8, 5.2], [26, 53.6, 0, 3.6, 3.4], [33, 51, 0, 1.9, 1.8]],
    // As pernas compridas de meia preta são o lobo-guará.
    foot: 'dedos', legs: [9, -12, 36, 4], leg: [2.8, 1.6, 1.4], hoof: '#1f1815', legPaint: (_x, y) => (y < 23 ? '#241c18' : COAT), reach: 6,
    ear: [[19, 59, 3.4], [17, 71, 6], 3], eye: [23.8, 56.6, 4.5], muzzle: (x) => (x > 31.6 ? '#1d1714' : '#efe3d2'),
    tail: [[-16, 45, 0, 2, 2], [-22, 40, 0, 3.4, 3.4], [-26, 32, 0, 3, 3], [-28, 26, 0, 0.6, 0.6]], tailPaint: (_x, y) => (y < 31 ? '#f2eadc' : COAT),
    crown: (f) => mane(f, [[17, 63], [11, 58], [4, 53]], [[19, 58], [13, 51], [6, 47]], '#241c18'),
  },
  ibex: {
    trunk: [[-22, 26, 38, 5], [-19, 21, 43, 9], [-8, 19, 43, 10.4], [4, 19, 43, 10.6], [14, 21, 45, 9.4], [20, 27, 43, 5.6]],
    neck: [[13, 37, 0, 6, 8], [20, 45, 0, 5, 6.4], [25, 51, 0, 4.6, 5], [32, 47, 0, 3.6, 4], [38.6, 42, 0, 2.8, 2.9]],
    legs: [13, -16, 24, 5.8], leg: [3.8, 2.2, 1.7], legPaint: (_x, y) => (y < 14 ? '#3d2f27' : COAT), coat: belly(23, '#e2d6c4'),
    ear: [[23, 53, 4], [20, 52, 10], 1.6], eye: [30, 50.6, 4], muzzle: '#cbb9a4',
    tail: [[-21, 40, 0, 1.8, 1.8], [-25, 38, 0, 0.8, 0.8]], tailPaint: '#3d2f27',
    crown: (f) => {
      // Os cornos em foice, com os nós que contam os anos.
      horns(f, [[25, 55, 2.4], [22, 68, 5], [12, 76, 7.6], [0, 74, 9.4], [-6, 67, 10]], 2.7, '#7b6a57', f.near ? 4 : 3);
      if (!f.far) f.limb([[34, 42.4, 0, 1.7, 1.6], [33, 35, 0, 0.3, 0.3]], 3, '#4a392f');
    },
  },
};
FOUR.mule = { ...FOUR.donkey, coat, trunk: HORSE.trunk.map(([x, a, b, w]) => [x * 0.94, a - 4, b - 4, w]), legs: [15, -20, 31, 5.8], neck: FOUR.donkey.neck.map(([x, y, z, a, b]) => [x + 3, y + 3, z, a, b]), ear: [[28, 63, 2.6], [26, 75, 4.6], 2], eye: [33.4, 58, 4], crown: (f) => mane(f, [[31, 66], [25, 63], [17, 54], [12, 49]], [[30, 61], [26, 58], [20, 49], [15, 45]], '#2f2622'), extra: undefined };

/** Vaca frísia e as outras malhadas de duas cores: as manchas seguem os triângulos do flanco. */
const friesian: Beast = { ...COW, coat: (x, y, z) => (x > 40 && y > 45 && Math.abs(z) < 3 ? '#fbf4e4' : x > 23 || spot(x, y, z) ? '#2f2a2b' : '#fbf4e4'), legPaint: '#f4ecdc', earPaint: '#2f2a2b', tailPaint: (_x, y) => (y < 17 ? '#fbf4e4' : '#2f2a2b') };

function antlers(f: Figure, x: number, y: number, k: number, c = ANTLER) {
  const r = 1.25 * k;
  for (const s of [1, -1]) {
    const p = (dx: number, dy: number, dz: number): V3 => [x + dx * k, y + dy * k, s * (2 + dz * k)];
    if (f.far) f.leaf([p(0, 0, 0), p(-6, 13, 8), p(2, 17, 10)], c);
    else {
      f.limb([[...p(0, 0, 0), r, r], [...p(-5, 9, 5), r * 0.85, r * 0.85], [...p(-3, 17, 8.5), r * 0.7, r * 0.7], [...p(3, 22, 8), 0.3, 0.3]] as P5[], 3, c, { soft: 70 });
      f.rod(p(-1, 2, 1), p(6.4, 7, 3.6), r * 0.7, c, 0.2);
      f.rod(p(-5, 9.6, 5.2), p(2, 14, 7), r * 0.65, c, 0.2);
      if (f.near) f.rod(p(-3.4, 16, 8), p(-8, 20, 10), r * 0.6, c, 0.2);
    }
  }
}

// ---------------------------------------------------------------- aves

export interface Bird {
  /** Corpo: do rabo ao peito, [x, y, meia largura, meia altura]. */
  body: [number, number, number, number][];
  neck: P5[];
  bill: [V3, V3, number];
  billPaint: string;
  /** [altura do quadril, afastamento, espessura] das pernas; ausente = nadando. */
  legs?: [number, number, number, number];
  legPaint?: string;
  coat?: Paint;
  head?: Paint;
  wing?: Paint;
  tail?: V3[];
  tailPaint?: Paint;
  eye: V3;
  extra?: (f: Figure) => void;
  reach?: number;
}
const BIRDS: Record<string, Bird> = {
  duck: {
    body: [[-15, 9, 2, 2], [-10, 7, 6.4, 5.4], [-1, 6, 8.2, 6.6], [7, 7, 6.4, 5.8], [11, 9, 2.6, 3]],
    neck: [[7, 9, 0, 3.4, 4], [9.6, 15, 0, 2.6, 3], [11, 20, 0, 3.7, 3.7], [14, 20, 0, 2.6, 2.6]], bill: [[14.6, 19, 0], [21, 18, 0], 2], billPaint: '#e0a030',
    coat, head: (_x, y) => (y > 16 ? '#2f6b4a' : y > 13.6 ? '#f4efe2' : COAT), wing: () => ['#d8cfc0', 1], tail: [[-13, 9, -3], [-20, 13, 0], [-13, 9, 3]], eye: [12.6, 21, 3.4],
  },
  hen: {
    body: [[-11, 15, 2, 3], [-7, 12, 5.4, 5.6], [0, 11, 6.6, 6.4], [6, 13, 4.6, 5]], neck: [[4, 14, 0, 3.8, 4.4], [7, 20, 0, 2.6, 3], [8.4, 24, 0, 2.8, 2.8]],
    bill: [[10.6, 24, 0], [14.4, 22.8, 0], 1.2], billPaint: '#e0a030', legs: [7, 2.6, 0.7, 1], legPaint: '#d99a3a', eye: [9.6, 24.8, 2.4], reach: 1,
    tail: [[-8, 15, 0], [-17, 25, 0], [-11, 26, 0], [-5, 18, 0]], wing: () => ['#dccbb4', 1],
    extra: (f) => {
      if (f.street) {
        for (const [x, y, r] of [[5.6, 26.6, 1.2], [7.2, 27.7, 1.5], [9, 27.5, 1.3], [10.3, 26.4, 0.9]]) f.ball(x, y, 0, r * 0.8, r * 1.25, 0.45, '#c8382c', { soft: 80, of: 'couro' });
        for (const s of [1, -1]) f.ball(10.3, 21.2, s * 0.6, 0.7, 1.5, 0.4, '#c8382c', { soft: 80, of: 'couro' });
        return;
      }
      f.leaf([[5.4, 26, 0], [6, 30, 0], [8, 28, 0], [9.4, 30, 0], [10.6, 26, 0]], '#c8382c'); if (f.near) f.leaf([[10.4, 23, 0], [11.4, 19.6, 0], [9.6, 21, 0]], '#c8382c'); },
  },
  // Peru: a carúncula vermelha, a cabeça azulada e a cauda baixa de ponta clara (o leque aberto é do peru velho, `kits/perus.ts`).
  turkey: {
    body: [[-19, 23, 3, 4], [-12, 21, 8.6, 9], [-1, 21, 10.6, 11], [8, 24, 8.4, 9.6], [13.6, 28, 4, 5]],
    neck: [[9, 28, 0, 4.8, 6], [14.6, 35, 0, 2.5, 2.9], [15, 42, 0, 2.3, 2.5], [17.6, 46, 0, 3.2, 3]], bill: [[20, 45.8, 0], [25, 43.4, 0], 1.5], billPaint: '#d9b27a',
    legs: [13, 4.2, 1.3, 1.6], legPaint: '#a5604c', head: (_x, y) => (y > 43 ? '#8fabc4' : y > 33 ? '#c93a30' : COAT), eye: [18.6, 47.2, 2.9], reach: 2,
    wing: () => ['#d9c2a2', 1], tail: [[-14, 27, -4.6], [-28, 22.6, -7.6], [-30.4, 22, 0], [-28, 22.6, 7.6], [-14, 27, 4.6]], tailPaint: (x) => (x < -23 ? '#e2cda6' : COAT),
    extra: (f) => { f.leaf([[19, 44, 0], [20.4, 37, 0], [17, 34, 0], [15.6, 40, 0]], '#d8392c'); if (!f.far) f.leaf([[19.6, 48, 0], [23.4, 45.4, 1], [23, 40, 1.4], [21.6, 45, 0.6]], '#d8392c'); },
  },
  ibis: {
    body: [[-15, 27, 2, 2.4], [-9, 27, 6, 5.6], [0, 28, 7, 6.6], [7, 31, 5, 5.4]], neck: [[5, 32, 0, 3.2, 4], [9, 39, 0, 1.9, 2.2], [10, 46, 0, 1.8, 2], [13, 50, 0, 2.7, 2.7]],
    bill: [[15, 49.6, 0], [26, 40, 0], 1.3], billPaint: '#26211f', legs: [24, 2.4, 0.8, 1], legPaint: '#2f2a28', head: (_x, y) => (y > 36 ? '#2b2624' : COAT), eye: [14, 51, 2.5], reach: 14,
    tail: [[-9, 30, -4], [-20, 24, -3], [-20, 24, 3], [-9, 30, 4]], tailPaint: '#2b2624', wing: coat,
  },
  heron: {
    body: [[-17, 32, 1.8, 2], [-10, 33, 5.4, 5], [0, 36, 6.2, 6], [7, 40, 4, 4.6]], neck: [[5, 40, 0, 2.8, 3.6], [11, 47, 0, 1.7, 1.9], [8, 56, 0, 1.6, 1.8], [10, 64, 0, 1.6, 1.8], [14, 67, 0, 2.5, 2.4]],
    bill: [[16, 66.6, 0], [30, 64, 0], 1.4], billPaint: '#e0a238', legs: [32, 2.4, 0.8, 1], legPaint: '#4a4238', eye: [15.4, 67.6, 2.3], reach: 26,
    wing: () => ['#d3dbe2', 1], tail: [[-10, 35, -3.6], [-23, 27, 0], [-10, 35, 3.6]],
    extra: (f) => { if (!f.far) f.leaf([[13, 69, 0], [2, 65.4, 0], [12, 67, 0]], '#39424c'); },
  },
  rhea: {
    body: [[-20, 34, 3, 4], [-13, 34, 9, 8], [-2, 35, 11.4, 10], [8, 37, 8, 8]], neck: [[6, 40, 0, 3.6, 4.6], [13, 49, 0, 2.1, 2.4], [14, 62, 0, 1.9, 2.2], [17, 70, 0, 2.8, 2.7]],
    bill: [[19.4, 69.4, 0], [25, 67.6, 0], 1.7], billPaint: '#8a7460', legs: [30, 4, 1.3, 1.5], legPaint: '#a58e76', eye: [18.6, 71, 2.6], reach: 4,
    head: (_x, y) => (y < 50 ? ['#4d443c', 0.5] : COAT), wing: () => ['#cfc4b6', 1], tail: [[-14, 40, -7], [-26, 27, -4], [-26, 27, 4], [-14, 40, 7]],
  },
};

function bird(f: Figure, b: Bird) {
  if (f.street) return birdNear(f, b);
  const n = f.pick(5, 6, 8);
  const body = (f.far ? [b.body[0], b.body[Math.floor(b.body.length / 2)], b.body[b.body.length - 1]] : b.body).map(([x, y, w, h]): P5 => [x, y, 0, w, h]);
  f.limb(body, n, b.coat ?? coat, { soft: 70, tint: 1, grad: [0.82, 1.05, b.body[1][1] - b.body[1][3], b.body[1][1] + b.body[1][3]] });
  // Asa fechada: uma lâmina que acompanha o flanco, com a ponta passando do corpo.
  const mid = b.body[Math.floor(b.body.length / 2)], front = b.body[b.body.length - 1], back = b.body[0];
  if (!f.far) for (const s of [1, -1]) f.leaf([[front[0] - 3, front[1] + 1.5, s * (front[2] + 1.6)], [mid[0], mid[1] + mid[3] * 0.75, s * mid[2] * 0.86], [back[0] - 1, back[1] + 2.4, s * 2.6], [mid[0] - 4, mid[1] - mid[3] * 0.2, s * (mid[2] + 0.9)], [mid[0] + 3, mid[1] - 1, s * (mid[2] + 0.8)]], b.wing ?? coat, { tint: 1 });
  if (b.tail) f.leaf(b.tail, b.tailPaint ?? coat, { tint: 1 });
  if (b.legs) {
    const [top, dz, r, foot] = b.legs, c = b.legPaint ?? '#4a4238', x = mid[0] + 1;
    for (const s of [1, -1]) f.at(x, top, 0, s, () => {
      f.rod([x, top + 3, s * dz], [x - 1, top * 0.5, s * dz], r * 1.5, c, r, 3);
      f.rod([x - 1, top * 0.5, s * dz], [x + 0.6, 0.6, s * dz], r, c, r * 0.8, 3);
      if (!f.far) f.leaf([[x - 1.6 * foot, 0.5, s * dz], [x + 4 * foot, 0.4, s * dz + 2 * foot], [x + 4.6 * foot, 0.4, s * dz], [x + 4 * foot, 0.4, s * dz - 2 * foot]], c);
    });
  }
  const [px, py] = b.neck[0], tip = b.bill[1];
  let a = 0;
  while (a < 2.2 && py + (tip[1] - py) * Math.cos(a) - (tip[0] - px) * Math.sin(a) > (b.reach ?? 5)) a += 0.02;
  f.at(px, py, a / 1.12, 0, () => {
    f.limb(f.far ? [b.neck[0], b.neck[b.neck.length - 1]] : b.neck, f.pick(3, 5, 6), b.head ?? coat, { soft: 70, tint: 1 });
    const [p, q, w] = b.bill, m: V3 = [(p[0] + q[0]) / 2 + 0.6, (p[1] + q[1]) / 2 + (q[1] < p[1] - 5 ? 1.8 : 0), 0];
    f.limb([[...p, w, w], [...m, w * 0.75, w * 0.7], [...q, w * 0.25, w * 0.25]] as P5[], 3, b.billPaint, { soft: 60 });
    if (f.near) for (const s of [1, -1]) f.leaf([[b.eye[0] - 0.8, b.eye[1], b.eye[2] * s], [b.eye[0], b.eye[1] - 0.7, b.eye[2] * s], [b.eye[0] + 0.8, b.eye[1], b.eye[2] * s], [b.eye[0], b.eye[1] + 0.8, b.eye[2] * s]], '#14100e');
    b.extra?.(f);
  });
}

// ---------------------------------------------------------------- os que não cabem no molde

function crocodile(f: Figure) {
  const back: Paint = (_x, y) => (y < 4.4 ? '#d3cfa0' : COAT);
  f.limb([[-56, 3, 0, 0.6, 1], [-40, 4.4, 0, 2.4, 2.8], [-22, 6.4, 0, 6, 4.8], [-4, 7.4, 0, 9.4, 6], [12, 7.2, 0, 8, 5.4], [20, 7, 0, 5.6, 4.4]], f.pick(4, 6, 8), back, { soft: 55, tint: 1 });
  // Focinho comprido, com a boca marcada e os olhos no alto.
  f.limb([[18, 7.4, 0, 5.4, 4], [27, 7.4, 0, 5, 3.4], [36, 6, 0, 3, 2.2], [47, 5.6, 0, 2.7, 1.9]], f.pick(4, 6, 8), back, { soft: 55, tint: 1 });
  if (!f.far) for (const s of [1, -1]) f.ball(26, 11, s * 3.2, 1.8, 1.8, 1.5, (_x, y) => (y > 11 ? COAT : '#e8c23a'), { tint: 1 }), f.ball(46, 7.6, s * 1.3, 1, 0.9, 0.8, coat, { tint: 1 });
  for (const s of [1, -1]) for (const [x, k] of [[10, s], [-14, -s]]) f.at(x, 6, 0, k * 0.5, () => {
    f.limb([[x, 6, 6 * s, 2.6, 2.6], [x - 3, 4.4, 12.4 * s, 2, 2], [x + 1, 0.8, 14.4 * s, 1.7, 1]], f.pick(3, 3, 4), coat, { soft: 70, tint: 1 });
  });
  // As duas fileiras de escudos do dorso, que viram uma só na cauda.
  const n = f.pick(0, 5, 11);
  for (let i = 0; i < n; i++) {
    const x = 12 - (i / (n - 1)) * 60, on = x < -26, y = on ? 5.4 + (x + 56) * 0.1 : 12;
    for (const z of on ? [0] : [2.6, -2.6]) f.leaf([[x + 2.6, y - 0.4, z], [x - 0.6, y + (on ? 4 : 3), z], [x - 2.6, y - 0.4, z]], () => ['#b9b9a0', 1]);
  }
}

function anteater(f: Figure) {
  const c: Paint = (x, y) => (x > 2 && x < 15 && y > 16 + (x - 2) * 0.55 && y < 24 + (x - 2) * 0.7 ? '#2a2320' : COAT);
  f.trunk([[-20, 18, 29, 4.6], [-16, 13, 33, 8.4], [-6, 11.6, 34, 9.4], [6, 12, 33, 9], [15, 16, 32, 5.6]], c, { soft: 62, tint: 1 });
  for (const s of [1, -1]) for (const front of [true, false]) f.at(front ? 11 : -12, 17, 0, front ? s : -s, () => {
    const x = front ? 11 : -12;
    f.limb([[x + (front ? 3 : 1), 0.8, s * 5.6, 2.4, 1.4], [x, 7, s * 5.8, 2.8, 2.8], [x, 18, s * 4.6, 3.8, 4.4]], f.pick(3, 4, 5), (_x, y) => (front && y < 12 ? '#efe6d6' : COAT), { soft: 62, tint: 1 });
  });
  // O leque da cauda, quase do tamanho do corpo.
  f.limb([[-17, 27, 0, 3, 4], [-29, 25, 0, 3.4, 9], [-43, 17, 0, 3, 11], [-55, 8, 0, 1, 5]], f.pick(4, 5, 7), () => ['#c9bdb0', 1], { soft: 60, tint: 1, grad: [0.7, 1.05, 4, 34] });
  f.at(10, 26, 0.55, 0, () => {
    f.limb([[10, 26, 0, 5, 6.4], [21, 28, 0, 3.6, 4.4], [30, 25.4, 0, 2.4, 2.6], [47, 18, 0, 1.1, 1.1]], f.pick(3, 5, 6), coat, { soft: 70, tint: 1 });
    if (!f.far) for (const s of [1, -1]) f.leaf([[19, 31, s * 2.6], [16.6, 34, s * 4.6], [21, 33.6, s * 3.6]], coat, { tint: 1 });
    if (f.near) for (const s of [1, -1]) f.leaf([[25, 28, s * 3], [26, 27, s * 3], [27, 28, s * 2.8], [26, 29, s * 2.7]], '#14100e');
  });
}

function marmot(f: Figure) {
  // De sentinela: em pé nas patas de trás, as mãos juntas no peito.
  f.column([[0, 8, 8, -2], [6, 9.6, 9.4, -2], [16, 8.4, 8.2, -1], [26, 6, 6, 1], [31, 4, 4.4, 2]], f.pick(5, 6, 9), (x, y) => (x > 3 && y < 24 ? ['#f0dcc0', 0.6] : COAT), { soft: 65, tint: 1 });
  f.limb([[1, 31, 0, 5, 5], [5, 35, 0, 5.6, 5.4], [10, 34, 0, 4, 3.8], [14, 32.6, 0, 2.2, 2]], f.pick(4, 6, 8), (x) => (x > 11 ? '#2a211d' : COAT), { soft: 65, tint: 1 });
  f.limb([[-8, 2.6, 0, 3.4, 2.6], [-20, 2.4, 0, 3, 2.4], [-26, 3, 0, 0.8, 0.8]], f.pick(3, 4, 5), () => ['#8a7a70', 1], { soft: 65, tint: 1 });
  for (const s of [1, -1]) {
    if (!f.far) {
      f.limb([[3, 23, 5.4 * s, 2.2, 2.2], [7.6, 18, 5 * s, 1.8, 1.8], [10, 19, 2 * s, 1.4, 1.4]], 3, coat, { soft: 70, tint: 1 });
      f.ball(4, 39.4, 4 * s, 1.8, 1.9, 1, coat, { tint: 1 });
    }
    f.limb([[0, 3, 7 * s, 3.4, 3.4], [9, 1.2, 6.4 * s, 2, 1.2]], f.pick(3, 4, 5), coat, { soft: 65, tint: 1 });
    if (f.near) f.leaf([[8.4, 36, 4.2 * s], [9.4, 35, 4 * s], [10.4, 36, 3.6 * s], [9.4, 37.2, 3.7 * s]], '#14100e');
  }
  if (f.near) for (const s of [0.7, -0.7]) f.box(0.5, 2.2, 1.1, 14, 28.6, s, '#f4ead6');
}

function dog(f: Figure) {
  // Cão de pastor: malha branca no peito, no focinho e nas patas, orelha dobrada e cauda em pluma.
  const W = '#f4ecdf';
  fourLegs(f, {
    trunk: [[-16, 15, 25, 4.2], [-13, 11, 27, 6.8], [-4, 10, 27, 7.6], [6, 10, 28, 7.4], [13, 14, 27, 4.8]],
    neck: [[7, 22, 0, 5.4, 6.4], [13, 28, 0, 5.4, 6], [18, 32.6, 0, 6.4, 6], [23.6, 30.4, 0, 4, 3.8], [28.6, 28.6, 0, 3, 2.7]],
    foot: 'dedos', legs: [9, -11, 15.4, 4.4], leg: [3.1, 1.9, 1.8], hoof: W, legPaint: (_x, y) => (y < 7 ? W : COAT), reach: 4,
    coat: (x, y, z) => ((x > 9 && x < 16 && y < 31) || (x > 19 && Math.abs(z) < 1.9) ? W : COAT), muzzle: (x) => (x > 29.4 ? '#1d1714' : W),
    ear: [[17.4, 37, 3.8], [15.4, 31.6, 9], 2.6], eye: [22, 33, 4.9], tail: [[-15, 24, 0, 2, 2], [-21, 27, 0, 2.8, 2.8], [-25, 33, 0, 2.4, 2.4], [-25, 38, 0, 0.6, 0.6]], tailPaint: (_x, y) => (y > 33 ? W : COAT),
  });
}

const OTHERS: Record<string, (f: Figure) => void> = { crocodile, anteater, marmot, dog };

/** O bicho existe nesta oficina? (rover, escriba e caranguejo têm kit próprio.) */
export const hasFigure = (kind: string) => Object.hasOwn(FOUR, kind) || Object.hasOwn(BIRDS, kind) || Object.hasOwn(OTHERS, kind);

/** Desenha o bicho numa figura; `pied` = a frísia, de manchas fixas. */
export function drawBeast(f: Figure, kind: string, pied = false) {
  if (pied && kind === 'cow') fourLegs(f, friesian);
  else if (Object.hasOwn(FOUR, kind)) fourLegs(f, FOUR[kind]);
  else if (Object.hasOwn(BIRDS, kind)) bird(f, BIRDS[kind]);
  else {
    f.stuff = 'pelo';
    OTHERS[kind](f);
    f.stuff = null;
  }
  return f;
}
/** Bicho enfeitado: `dress` é o que acompanha a cabeça dele, além dos chifres (coroa, coleira e sino); `look` troca pelo, chifres ou orelha. */
export const dressed = (f: Figure, kind: string, dress: () => void, look: Partial<Beast> = {}) => {
  const b = { ...FOUR[kind], ...look };
  fourLegs(f, { ...b, crown: (g) => (b.crown?.(g), dress()) });
};
export const beastFigure = (kind: string, d: Detail, pied = false) => drawBeast(new Figure(d), kind, pied);
/** Todas as espécies da oficina (o teste monta cada uma nos três níveis). */
export const BEASTS: readonly string[] = [...Object.keys(FOUR), ...Object.keys(BIRDS), ...Object.keys(OTHERS)];
