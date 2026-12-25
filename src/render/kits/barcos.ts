import * as THREE from 'three/webgpu';
import type { FlagStyle } from '../../themes/types';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';

// Barcos que navegam pelos rios. O casco é aberto de verdade: costado, borda, forro e assoalho, em cavernas de proa a popa, com a
// tripulação dentro. Medidas em milésimos, proa em +x, a linha d'água em y = 0.

const WOOD = '#6a4a32', SPAR = '#4a3a30', LINEN = '#e8dcc4', LAMP = '#ffd98a', ROPE = '#c9b48a';

interface Hull {
  /** Meio comprimento e meia boca. */
  l: number;
  w: number;
  /** Altura da borda no meio, na proa e na popa. */
  h: [number, number, number];
  /** Quanto a proa e a popa são cheias (1 = agulha, 3 = redonda). */
  full: [number, number];
  /** Fundo chato (0 a 1). */
  flat?: number;
  /** Assoalho (altura); convés corrido quando perto da borda. */
  floor: number;
  /** Quanto a proa e a popa avançam sobre a água. */
  rake?: [number, number];
}

/** Casco em cavernas. Devolve a borda (meia boca e altura) num x, para quem for pôr coisas nela. */
function hull(f: Figure, k: Hull, main: string, rim: string, inside: string, stripe?: string) {
  const n = f.pick(4, 7, 12), [h, hb, hs] = k.h, flat = k.flat ?? 0.5, [rb, rs] = k.rake ?? [6, 4];
  const beam = (t: number) => k.w * (1 - Math.abs(t) ** (t > 0 ? k.full[0] : k.full[1]) * 0.96);
  const sheer = (t: number) => h + (t > 0 ? hb - h : hs - h) * Math.abs(t) ** 2.4;
  const X = (t: number, up: number) => t * k.l + (t > 0 ? rb : -rs) * Math.abs(t) ** 4 * up;
  // Meia caverna: quilha, bojo, cinta e borda.
  const rib = (t: number, s: number): V3[] => {
    const b = beam(t), y = sheer(t), kee = -2.4 + (y + 1) * 0.35 * Math.abs(t) ** 6;
    return [[X(t, 0), kee, 0], [X(t, 0.15), kee + 0.6, s * b * flat], [X(t, 0.6), y * 0.55, s * b * 0.93], [X(t, 0.86), y * 0.82, s * b * 0.99], [X(t, 1), y, s * b]];
  };
  const skins: Record<string, number[]> = { main: [], band: [], rim: [], in: [] };
  const quad = (v: number[], a: V3, b: V3, c: V3, d: V3, flip: boolean) => (flip ? v.push(...a, ...c, ...b, ...a, ...d, ...c) : v.push(...a, ...b, ...c, ...a, ...c, ...d));
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * 2 - 1, t1 = ((i + 1) / n) * 2 - 1;
    for (const s of [1, -1]) {
      const A = rib(t0, s), B = rib(t1, s), fl = s < 0;
      for (let j = 0; j < 4; j++) quad(j === 3 && stripe ? skins.band : skins.main, A[j], B[j], B[j + 1], A[j + 1], fl);
      const inn = (p: V3): V3 => [p[0] * 0.985, p[1], p[2] - s * Math.min(1.8, Math.abs(p[2]) * 0.7)];
      const low = (p: V3): V3 => [p[0] * 0.97, Math.min(k.floor, p[1] - 0.4), p[2] * 0.86];
      const [a, b] = [A[4], B[4]], [ai, bi] = [inn(a), inn(b)], [al, bl] = [low(ai), low(bi)];
      quad(skins.rim, a, b, bi, ai, fl);
      quad(skins.in, ai, bi, bl, al, fl);
      quad(skins.in, al, bl, [bl[0], bl[1], 0], [al[0], al[1], 0], fl);
    }
  }
  const put = (v: number[], c: string, soft: number, grad?: [number, number, number, number]) => {
    if (!v.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    f.add(g, c, { soft, grad });
  };
  put(skins.main, main, 50, [0.72, 1.08, -2, h]);
  put(skins.band, stripe ?? main, 50);
  put(skins.rim, rim, 30);
  put(skins.in, inside, 30, [0.62, 1.05, k.floor, h]);
  return (x: number) => { const t = THREE.MathUtils.clamp(x / k.l, -1, 1); return { w: beam(t), y: sheer(t) }; };
}

/** A lanterna de bordo, igual em todos, e a bandeira da casa na popa de quem viaja: o atracado vai sem ela. */
function trim(f: Figure, x: number, y: number, bow: number, by: number, flag: boolean) {
  if (flag) {
    f.rod([x, y - 3, 0], [x - 3, y + 34, 0], 0.9, SPAR, 0.6);
    f.flag(x - 2, y + 18, 0, 26, 14.6);
  }
  f.rod([bow, by - 2, 0], [bow + 1.4, by + 13, 0], 0.7, '#3a342c');
  f.box(5.4, 6.2, 5.4, bow + 1.4, by + 9, 0, LAMP, { glow: 1 });
  f.column([[by + 15.2, 3.7, 3.7, bow + 1.4], [by + 18, 0.5, 0.5, bow + 1.4]], 4, '#2a2622', {}, 0, [true, false]);
}

/** Banco atravessado. */
const thwart = (f: Figure, x: number, y: number, w: number) => f.box(5, 1.4, w * 2 - 2, x, y, 0, '#8a6844');
/** Remo da mão até a pá, na água. */
function oar(f: Figure, from: V3, to: V3) {
  f.rod(from, to, 0.7, ROPE);
  const dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
  f.leaf([[to[0] - ux * 2 - uz * 1.7, to[1] + 1, to[2] - uz * 2 + ux * 1.7], [to[0] + ux * 9 - uz * 2.2, to[1] - 1.6, to[2] + uz * 9 + ux * 2.2], [to[0] + ux * 9 + uz * 2.2, to[1] - 1.6, to[2] + uz * 9 - ux * 2.2], [to[0] - ux * 2 + uz * 1.7, to[1] + 1, to[2] - uz * 2 - ux * 1.7]], ROPE);
}

type Crew = Folk | null;

function rowboat(f: Figure, main: string, det: string, crew: Crew) {
  const at = hull(f, { l: 48, w: 18, h: [13, 20, 16], full: [2.1, 4], floor: 3.4 }, main, '#e6d9bd', '#a5815a', det);
  for (const x of [-26, -4, 20]) thwart(f, x, 9.4, at(x).w);
  if (!f.far) {
    // O que vai a bordo: o rolo de corda, o cesto e a rede com boias.
    f.column([[4, 5.4, 5.4, 33], [6.4, 5.4, 5.4, 33], [6.6, 2, 2, 33]], f.pick(4, 6, 8), ROPE, { soft: 40 });
    f.column([[4, 4.6, 4.6, -36], [11, 6, 6, -36]], f.pick(4, 6, 8), '#b98d50', { grad: [0.7, 1.05, 4, 11] });
    f.ball(-36, 11, 0, 5, 2.6, 5, '#9fb0b4');
  }
  for (const s of [1, -1]) {
    const e = at(-14);
    if (crew) oar(f, [-6, 22.4, s * 4], [-24, 1.4, s * (e.w + 26)]);
    else f.rod([-34, 13, s * 6], [30, 14, s * 7], 0.8, ROPE);
  }
  // O remador vai de costas para a proa.
  if (crew) f.turn(-4, 0, 0, () => person(f, crew, { sit: true, hands: [[12, 25, 4], [12, 25, -4]], lean: 2 }, 0, 10.6, 0, 0.94, '#c8b493'));
}

function canoe(f: Figure, main: string, det: string, crew: Crew) {
  const at = hull(f, { l: 55, w: 13.4, h: [11, 21, 19], full: [2.4, 2.4], floor: 3, rake: [7, 6] }, main, '#b98c5c', '#5e412c');
  if (!f.far) for (const x of [-30, 26]) thwart(f, x, 8, at(x).w);
  // Balaios de fruta e o cacho de bananas no meio.
  f.column([[3, 6, 6, 8], [11, 8, 8, 8]], f.pick(4, 6, 9), '#c39a5c', { grad: [0.72, 1.05, 3, 11] });
  for (const [x, z, c] of (f.far ? [[8, 0, '#d98b34']] : [[5, 3, '#d98b34'], [11, 2, '#c8462f'], [8, -4, '#8fa84a']]) as [number, number, string][]) f.ball(x, 12.4, z, f.far ? 7 : 4, 3.6, f.far ? 7 : 4, c);
  if (!f.far) f.limb([[24, 6, 0, 5, 3], [36, 9, 0, 4, 2.6]], f.pick(4, 5, 6), '#cbb23e', { soft: 50 });
  if (crew) {
    person(f, crew, { hands: [[7, 34, 7], [9, 20, 9]] }, -28, 3, 0, 1, det);
    f.rod([-22, 44, 5], [-14, 2, 20], 0.8, WOOD);
    f.leaf([[-15.4, 5, 18], [-12, 5, 21], [-10, -5, 24], [-14.4, -5, 22]], WOOD);
  }
}

/** Tjalk: casco chato e bojudo de proa redonda, bolinas nos bordos, cabine à popa e vela de carangueja. O velame é um lote à parte. */
function tjalk(f: Figure, main: string, sail: string, crew: Crew, part: 'all' | 'hull' | 'rig') {
  if (part !== 'rig') {
    const at = hull(f, { l: 72, w: 23, h: [19, 29, 27], full: [4.6, 5], flat: 0.8, floor: 16.4, rake: [3, 2] }, main, '#d9b45a', '#9a7448', '#e4d9bf');
    // Escotilha do porão, cabine baixa com janelas, chaminé e o leme.
    f.box(46, 5, 24, 14, 16.4, 0, '#5b6a4c', { grad: [0.85, 1.05, 16, 22] });
    if (f.near) for (const x of [-2, 9, 20, 31]) f.box(1, 0.8, 24.6, x, 21.4, 0, '#48553c');
    f.box(26, 11, 27, -38, 16.4, 0, '#efe5cd');
    f.box(30, 1.8, 31, -38, 27.2, 0, '#7e3b2c');
    if (!f.far) {
      for (const s of [1, -1]) for (const x of [-44, -32]) f.leaf([[x - 3, 20, s * 13.9], [x + 3, 20, s * 13.9], [x + 3, 25, s * 13.9], [x - 3, 25, s * 13.9]], '#ffe2a8', { glow: 1 });
      f.column([[29, 1.6, 1.6, -30], [37, 1.6, 1.6, -30], [37.4, 2.5, 2.5, -30], [39, 2.4, 2.4, -30]], f.pick(4, 5, 6), '#33302c', { soft: 40 }, -8);
      f.box(6, 7, 6, 44, 16.4, 9, '#a56b3c');
      f.column([[16.4, 4, 4, 46], [25, 4, 4, 46]], f.pick(4, 6, 8), '#96683f', { soft: 50 }, -8);
      f.rod([-70, 27, 0], [-52, 31, 0], 1.1, WOOD);
      f.box(3, 24, 2, -75, 1, 0, WOOD);
    }
    // Bolinas: as pás em folha que pendem dos bordos.
    for (const s of [1, -1]) {
      const w = at(6).w + 1.6;
      f.leaf([[14, 21, s * w], [4, 20, s * w], [-15, 9, s * (w + 1)], [-20, 2, s * (w + 1.4)], [-12, -1.4, s * (w + 1.6)], [2, 1, s * (w + 1.4)], [14, 12, s * (w + 0.6)]], '#8a5f3c');
    }
    if (crew) person(f, crew, { hands: [[7, 24, 6], [2, 17, -9]] }, -62, 16.4, 0, 0.94, '#8a3b2f');
    trim(f, -70, 28, 70, 28, !!crew);
  }
  if (part !== 'hull') {
    f.rod([12, 16, 0], [12, 158, 0], 2.4, '#8a6844', 1.3, f.pick(3, 5, 7));
    f.ball(12, 160, 0, 2.4, 2.4, 2.4, '#d9b45a');
    f.rod([12, 45, 0], [-62, 41, 4], 1.4, '#8a6844');
    f.rod([12, 122, 0], [-34, 154, 5], 1.2, '#8a6844');
    f.sail([-60, 43, 4], [10.4, 47, 0], [10.4, 121, 0], [-33, 151, 5], 9, sail, { grad: [0.84, 1.1, 42, 140] });
    if (f.near) for (const y of [62, 80, 98]) f.sail([-60 + (y - 43) * 0.25, y, 4.6], [10, y + 2, 0.6], [10, y + 3, 0.6], [-60 + (y - 43) * 0.25, y + 1, 4.6], 9, '#7a3c20');
    f.sail([15, 46, 0], [68, 30, 0], [14, 132, 0], [14, 131, 0], 6, LINEN, { grad: [0.88, 1.06, 30, 130] });
    if (!f.far) f.rod([14, 140, 0], [73, 29, 0], 0.4, SPAR), f.rod([12, 150, 0], [-4, 20, 21], 0.4, SPAR), f.rod([12, 150, 0], [-4, 20, -21], 0.4, SPAR);
  }
}

/** Barco do Nilo: pontas recurvadas em umbela de papiro, vela larga entre duas vergas, cabine de esteira e remos de governo. */
function nile(f: Figure, main: string, sail: string, crew: Crew) {
  hull(f, { l: 56, w: 18, h: [11, 17, 17], full: [2.6, 2.4], floor: 8, rake: [9, 9] }, main, '#d8a848', '#a97c4c', '#2f5f8f');
  for (const e of [1, -1]) {
    f.limb([[e * 54, 12, 0, 4, 3], [e * 66, 21, 0, 2.6, 2.6], [e * 72, 34, 0, 2.2, 2.2], [e * (e > 0 ? 71 : 66), 44, 0, 2.2, 2.2]], f.pick(3, 4, 6), main);
    f.limb([[e * (e > 0 ? 71 : 66), 43, 0, 2.2, 2.2], [e * (e > 0 ? 69 : 61), 49, 0, 4.6, 4.6]], f.pick(3, 5, 7), '#4f8f6a');
  }
  f.rod([4, 8, 0], [4, 112, 0], 2, '#8a6844', 1.4, f.pick(3, 5, 6));
  f.rod([4, 104, -52], [4, 104, 52], 1.4, '#8a6844');
  f.rod([4, 44, -54], [4, 44, 54], 1.4, '#8a6844');
  acrossSail(f, 5, 45, 103, 51, 50, 10, sail, '#b8503a');
  f.box(26, 15, 24, -30, 8, 0, '#d2b071', { grad: [0.82, 1.05, 8, 23] });
  f.box(29, 1.8, 27, -30, 23, 0, '#b5533a');
  if (!f.far) {
    for (const s of [1, -1]) {
      f.rod([-46, 34, s * 8], [-70, 2, s * 19], 0.9, WOOD);
      f.leaf([[-68, 5, s * 18], [-71, 5, s * 18.4], [-79, -5, s * 23], [-74, -5, s * 23]], WOOD);
      // O olho pintado na proa.
      f.leaf([[43, 9, s * 11], [47, 11.4, s * 9.6], [51, 9.6, s * 7.4], [47, 7.4, s * 9.2]], '#f6efdd');
      f.rod([4, 110, 0], [-20, 11, s * 16], 0.35, SPAR);
    }
    for (const [x, z] of [[24, 5], [30, -4], [20, -6]] as const) f.column([[8, 2, 2, x], [13, 4, 4, x], [17, 2, 2, x], [19, 2.6, 2.6, x]], f.pick(4, 5, 7), '#b5653c', { soft: 60 }, z);
  }
  if (crew) person(f, crew, { hands: [[-3, 24, 8], [-3, 24, -8]] }, -46, 9, 0, 0.94, '#f2ead6');
  trim(f, -58, 16, 50, 15, !!crew);
}

/** Vela atravessada (o mastro no meio), enfunada para a proa: de `y0` a `y1`, meia largura embaixo e em cima. */
function acrossSail(f: Figure, x: number, y0: number, y1: number, w0: number, w1: number, belly: number, c: string, stripe?: string) {
  const nz = f.pick(2, 4, 8), ny = f.pick(1, 3, 5), v: [number[], number[]] = [[], []];
  const P = (i: number, j: number, back: number): V3 => {
    const u = (i / nz) * 2 - 1, t = j / ny;
    return [x + belly * (1 - u * u) * (0.35 + 1.1 * t * (1.3 - t)) - back, y0 + (y1 - y0) * t, u * (w0 + (w1 - w0) * t)];
  };
  for (let i = 0; i < nz; i++) for (let j = 0; j < ny; j++) for (const back of [0, 0.5]) {
    const q = [P(i, j, back), P(i + 1, j, back), P(i + 1, j + 1, back), P(i, j + 1, back)];
    v[stripe && i % 2 ? 1 : 0].push(...(back ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]).flat());
  }
  v.forEach((a, k) => {
    if (!a.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(a), 3));
    f.add(g, k ? stripe! : c, { soft: 60, grad: [0.86, 1.06, y0, y1] });
  });
}

/** Navio nórdico: proa e popa de dragão, escudos na borda, remos na água e a vela listrada. */
function longship(f: Figure, main: string, sail: string, crew: Crew) {
  const at = hull(f, { l: 68, w: 18.4, h: [14, 25, 24], full: [2.2, 2.2], floor: 6, rake: [8, 8] }, main, '#c9a05a', '#8a6844');
  for (const e of [1, -1]) {
    const head = e > 0;
    f.limb([[e * 66, 14, 0, 4, 4], [e * 78, 30, 0, 2.6, 2.8], [e * 80, 48, 0, 2.2, 2.4], [e * 77, 58, 0, 2, 2.2]], f.pick(3, 4, 6), main);
    if (head) {
      f.limb([[75, 58, 0, 2.6, 3], [80, 62, 0, 3.4, 3.4], [88, 59, 0, 2.2, 2], [93, 58, 0, 1, 1]], f.pick(3, 5, 6), '#a9392c');
      if (!f.far) for (const s of [1, -1]) f.leaf([[78, 64, s * 2], [73, 71, s * 3.4], [76, 64, s * 2.6]], '#d9b45a');
    } else f.limb([[-77, 57, 0, 2, 2.2], [-71, 62, 0, 2, 2], [-67, 57, 0, 1.6, 1.6]], f.pick(3, 4, 5), '#a9392c');
  }
  f.rod([2, 6, 0], [2, 116, 0], 2.2, '#8a6844', 1.5, f.pick(3, 5, 6));
  f.rod([3, 108, -42], [3, 108, 42], 1.5, '#8a6844');
  acrossSail(f, 4, 46, 107, 40, 40, 13, '#f3ead8', sail);
  const colors = ['#d9b45a', '#a9392c', '#3f5f73', '#e8e0cc'];
  for (const s of [1, -1]) {
    [-40, -24, -8, 8, 24, 40].forEach((x, i) => {
      if (f.far && i % 2) return;
      const e = at(x);
      f.add(new THREE.CircleGeometry(6.4, f.pick(5, 7, 10)).rotateY(s > 0 ? 0 : Math.PI).translate(x, e.y - 1.4, s * (e.w + 1.2)), colors[(i + (s > 0 ? 0 : 1)) % 4]);
      if (f.near) f.add(new THREE.ConeGeometry(2, 1.6, 6).rotateX((s * Math.PI) / 2).translate(x, e.y - 1.4, s * (e.w + 1.8)), '#8a8f96');
      if (!f.far && i % 2 === 0) oar(f, [x - 2, e.y - 3, s * (e.w - 1)], [x - 13, 1, s * (e.w + 22)]);
    });
    if (!f.far) f.rod([2, 112, 0], [-26, 13, s * 17], 0.35, SPAR);
  }
  if (crew) {
    person(f, crew, { hands: [[4, 22, 8], [7, 25, -6]] }, -54, 8, 0, 0.94, '#4a5a66');
    if (!f.far) for (const x of f.near ? [-32, -14, 20, 36] : [-14, 20]) person(f, crew, { sit: true, hands: [[8, 21, 8], [8, 21, -8]] }, x, 12, 0, 0.82, x % 4 ? '#6d5a48' : '#7a4a3a');
  }
  trim(f, -62, 24, 58, 24, !!crew);
}

/** Junco: popa alta em castelo, cabine de esteira abaulada e velas de leque com talas de bambu. */
function junk(f: Figure, main: string, sail: string, crew: Crew) {
  hull(f, { l: 58, w: 20, h: [13, 21, 25], full: [3, 6], flat: 0.7, floor: 9, rake: [7, 6] }, main, '#c8a25c', '#9a7448', '#8f3a2c');
  f.box(20, 10, 32, -48, 18, 0, main, { grad: [0.85, 1.08, 18, 28] });
  f.box(23, 1.8, 35, -48, 28, 0, '#5b4a3c');
  // Toldo de esteira.
  const n = f.pick(4, 5, 8);
  f.add(new THREE.CylinderGeometry(13, 13, 28, n, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.95, 1).translate(-20, 9, 0), '#c9a86a', { soft: 50, grad: [0.74, 1.06, 9, 22] });
  // Leque: cada pano entre duas talas, com a ponta de trás subindo.
  const fan = (x: number, h: number, w: number, y0: number) => {
    f.rod([x, 8, 0], [x, y0 + h + 6, 0], 1.9, '#8a6844', 1.2, f.pick(3, 5, 6));
    const m = f.pick(2, 4, 5);
    const P = (j: number): [V3, V3] => { const t = j / m; return [[x - w * (0.82 - 0.12 * t), y0 + h * t * (0.98 + 0.12 * t), 5], [x + w * (0.28 + 0.1 * Math.sin(t * Math.PI)), y0 + h * t * 0.86 + 2, 3]]; };
    for (let j = 0; j < m; j++) {
      const [a, b] = P(j), [d, c] = P(j + 1);
      f.sail(a, b, c, d, 3.4, sail, { grad: [0.84, 1.1, y0, y0 + h] });
      if (!f.far) f.rod(a, b, 0.7, SPAR);
    }
    f.rod(P(m)[0], P(m)[1], 0.9, SPAR);
  };
  fan(8, 82, 52, 30);
  fan(42, 52, 32, 26);
  if (!f.far) {
    for (const s of [1, -1]) f.add(new THREE.CircleGeometry(3, f.pick(4, 6, 8)).rotateY(s > 0 ? 0.32 : Math.PI - 0.32).translate(47, 13, s * 11.6), '#f6efdd'), f.add(new THREE.CircleGeometry(1.5, 5).rotateY(s > 0 ? 0.32 : Math.PI - 0.32).translate(47.4, 13, s * 12), '#26211f');
    for (const [z, c] of [[7, '#c8462f'], [-7, '#c8462f']] as const) f.ball(-37, 24.6, z, 3, 3.6, 3, c, { soft: 80, glow: 0.7 });
    f.box(9, 7, 9, 26, 9, 5, '#a56b3c');
    f.column([[9, 4, 4, 24], [15, 5, 5, 24]], f.pick(4, 6, 8), '#c39a5c', {}, -7);
  }
  if (crew) person(f, { ...crew, hat: 'straw', hatColor: '#d8c07a' }, { hands: [[-4, 24, 6], [-4, 24, -5]] }, -48, 29.8, 0, 0.88, '#3f5f7f');
  trim(f, -58, 28, 58, 20, !!crew);
}

/** Pé e topo do mastro de sirga, onde a corda do cavalo prende: x, y em milésimos. */
export const TOW_MAST = [46, 47] as const;

/** Trekschuit: a barca de passageiros puxada a cavalo. Casco comprido e estreito, cabine corrida de janelas, toldo arqueado e mastro curto. */
export function towboatFigure([main, rim, cover]: readonly string[], crew: Folk, d: Detail, flag?: FlagStyle) {
  const f = new Figure(d, flag), at = hull(f, { l: 82, w: 18.4, h: [14, 23, 21], full: [4, 4.4], flat: 0.85, floor: 8, rake: [6, 3] }, main, rim, '#a5815a', rim);
  // Cabine: rodapé pintado, faixa de janelas com montantes e o toldo de lona, com a sanefa clara.
  f.box(72, 7, 29, -6, 11, 0, main, { grad: [0.9, 1.08, 11, 18] });
  f.box(70, 7.4, 27.4, -6, 17.6, 0, '#efe5cd');
  if (f.far) for (const s of [1, -1]) f.leaf([[-38, 18.4, s * 14], [26, 18.4, s * 14], [26, 23.8, s * 14], [-38, 23.8, s * 14]], '#8fb0b8', { glow: 0.8 });
  else for (const s of [1, -1]) for (let i = 0; i < 7; i++) {
    const x = -36.6 + i * 10.2;
    f.leaf([[x - 3.6, 18.6, s * 14], [x + 3.6, 18.6, s * 14], [x + 3.6, 24, s * 14], [x - 3.6, 24, s * 14]], '#ffe2a8', { glow: 1 });
  }
  const n = f.pick(4, 6, 10);
  f.add(new THREE.CylinderGeometry(16.4, 16.4, 77, n, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.44, 1).translate(-6, 24.6, 0), cover, { soft: 50, grad: [0.78, 1.08, 24.6, 32] });
  if (f.near) for (const x of [-32, -14.5, 3, 20.5]) f.add(new THREE.CylinderGeometry(16.8, 16.8, 1.2, n, 1, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.44, 1).translate(x, 24.6, 0), rim, { soft: 50 });
  if (!f.far) {
    // Bancos da proa, a bagagem no toldo e o leme com a cana comprida.
    for (const x of [53, 64]) f.box(5, 1.6, at(x).w * 1.5, x, 13.4, 0, '#8a6844');
    f.box(12, 5, 9, -24, 30.6, 3, '#9a6a3c');
    f.box(8, 4.4, 8, -12, 31, -3, '#6f4a34');
    f.ball(-1, 33, 2, 5, 3.4, 4.6, '#cdb58a');
    f.box(3, 24, 2, -86, 0, 0, WOOD);
    f.rod([-86, 23, 0], [-64, 28, 2], 1.1, WOOD);
  }
  f.rod([TOW_MAST[0], 9, 0], [TOW_MAST[0], TOW_MAST[1] + 3, 0], 1.7, '#8a6844', 1.1, f.pick(3, 5, 6));
  if (!f.far) f.rod([TOW_MAST[0], TOW_MAST[1], 0], [76, 23, 0], 0.4, SPAR);
  person(f, crew, { hands: [[7, 24, 5], [5, 20, -7]] }, -70, 9, 0, 0.94, '#33465c');
  if (!f.far) {
    person(f, crew, { sit: true, hands: [[8, 20, 5], [8, 20, -5]] }, 52, 15, 5, 0.86, '#8a3b2f');
    f.turn(65, 0, 0, () => person(f, { ...crew, hat: 'cap' }, { sit: true, skirt: '#4a5f78', hands: [[8, 19, 5], [8, 19, -5]] }, 0, 15, 3, 0.86, '#e2d3b4'));
  }
  trim(f, -80, 22, 79, 23, true);
  return f;
}

const BOATS: Record<string, (f: Figure, main: string, det: string, crew: Crew, part: 'all' | 'hull' | 'rig') => void> = {
  rowboat: (f, m, d, c) => { rowboat(f, m, d, c); trim(f, -46, 15, 46, 18, !!c); },
  canoe: (f, m, d, c) => { canoe(f, m, d, c); trim(f, -54, 17, 52, 18, !!c); },
  tjalk, nile, longship, junk,
};
export const BOAT_KINDS: readonly string[] = Object.keys(BOATS);
export const hasBoat = (kind: string) => Object.hasOwn(BOATS, kind);
/** O barco do tema; sem `crew`, o casco vazio (o que fica atracado). */
export function boatFigure(kind: string, [main, det]: [string, string], crew: Crew, part: 'all' | 'hull' | 'rig', d: Detail, flag?: FlagStyle) {
  const f = new Figure(d, flag);
  BOATS[kind](f, main, det, crew, part);
  return f;
}
