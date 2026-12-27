import * as THREE from 'three/webgpu';
import type { BridgeStyle, EpochPiece, Theme } from '../../themes/types';
import { curve } from './arvore';
import { sweep, type V3 } from './escultura';
import { barrel, flat, foliage, hoop, log, orb, pot, rnd, shade, turned } from './feiraDaRua';
import { Figure, type Paint, type Stuff } from './figura';

// As obras de água a um palmo (passeio na rua): os poços e fontes dos nove temas e as pontes. Cada uma no lugar, no tamanho e nas cores da que o
// mapa mostra (`wellGeometry`, `kits/epoca/pocos.ts`, `bridgeGeometry`), agora pedra por pedra, tábua por tábua, em MILÉSIMOS, com o pé na origem.
// Usa a oficina das figuras no nível 3, como a feira (`kits/feiraDaRua.ts`), que empresta as ferramentas miúdas.

export interface ObraColors { wood: string; stone: string; roof: string; bridge?: Theme['bridge']; epoch?: Theme['epoch'] }
type C = ObraColors;
const IRON = '#3a3532', ROPE = '#b89a62', PALE = '#d8bf92', FOAM = '#d5eef2', DARK = '#231d19';
const TAU = Math.PI * 2, Q = Math.PI / 2, dark = new THREE.Color(), sky = new THREE.Color();

// ---------------------------------------------------------------- ferramentas

/** Ponto da superfície: `u` para a direita de quem olha, `v` para cima, `out` para fora dela. */
type Surface = (u: number, v: number, out: number) => V3;
interface Wall {
  u: [number, number]; v: [number, number];
  /** Altura da fiada, comprimento da pedra, quanto ela sai e a largura da junta. */
  row: number; len: number; out?: number; joint?: number;
  color: string; seed: number; of?: Stuff;
  /** Limites que mudam com `u` (arco, frontão): a pedra é cortada neles. */
  lo?: (u: number) => number; hi?: (u: number) => number;
  /** Quanto o tom muda de pedra para pedra (padrão 0,3) e quanto a pedra é torta (padrão 0,12 da fiada). */
  tone?: number; rough?: number;
  /** Fiadas sem desencontro: aduela de arco, laje. */
  stack?: boolean;
  /** Fundo da junta, em trechos ao longo de `u` (0 = sem fundo). */
  back?: number;
  grad?: [number, number, number, number];
}
/** Alvenaria: pedras ou tijolos em fiadas, cada um com a face, os quatro chanfros e o seu tom, sobre a argamassa funda. */
function wall(f: Figure, P: Surface, w: Wall) {
  const { u: [u0, u1], v: [v0, v1], out = 0.7, joint = 0.35, tone = 0.3, rough = 0.12, seed } = w, rows = Math.max(1, Math.round((v1 - v0) / w.row)), h = (v1 - v0) / rows;
  const lo = w.lo ?? (() => v0), hi = w.hi ?? (() => v1), n = Math.max(1, Math.round((u1 - u0) / w.len)), len = (u1 - u0) / n, of = w.of ?? 'pedra';
  if (w.back !== 0) f.later(() => {
    const b = w.back ?? 12, m = w.lo || w.hi ? 1 : Math.max(1, Math.min(rows, 6)), v: number[] = [];
    for (let i = 0; i < b; i++) for (let j = 0; j < m; j++) {
      const a = u0 + ((u1 - u0) * i) / b, c = u0 + ((u1 - u0) * (i + 1)) / b, y = (u: number, k: number) => { const p = Math.max(v0, lo(u)), q = Math.max(p, Math.min(v1, hi(u))); return p + ((q - p) * k) / m; };
      const q = [P(a, y(a, j), 0), P(c, y(c, j), 0), P(c, y(c, j + 1), 0), P(a, y(a, j + 1), 0)];
      for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]);
    }
    f.add(flat(v), shade(w.color, 0.5), { of });
  });
  for (let r = 0; r < rows; r++) f.later(() => {
    const shift = w.stack ? 0 : (r % 2) * 0.5 + (rnd(r, seed) - 0.5) * 0.24;
    for (let i = shift ? -1 : 0; i < n; i++) {
      const cut = (k: number) => (k + shift <= 0 ? 0 : k + shift >= n ? n : k + shift + (w.stack ? 0 : (rnd(k, seed + r) - 0.5) * 0.3)), a = u0 + Math.max(0, cut(i)) * len, b = u0 + Math.min(n, cut(i + 1)) * len;
      if (b - a < joint * 3) continue;
      const id = i + r * 57, q: [number, number][] = [[a, v0 + r * h], [b, v0 + r * h], [b, v0 + (r + 1) * h], [a, v0 + (r + 1) * h]], mid = (a + b) / 2;
      for (const p of q) p[1] = Math.min(Math.max(p[1], lo(p[0])), Math.max(lo(p[0]), hi(p[0])));
      const c: [number, number] = [mid, q.reduce((s, p) => s + p[1], 0) / 4];
      if (Math.max(q[2][1] - q[1][1], q[3][1] - q[0][1]) < joint * 2) continue;
      const lift = out * (0.7 + rnd(id, seed + 2) * 0.6), inset = (k: number, more: number): V3 => {
        const [x, y] = q[k], sx = Math.sign(c[0] - x), sy = Math.sign(c[1] - y), jx = (rnd(id * 4 + k, seed + 5) - 0.3) * rough * h, jy = (rnd(id * 4 + k, seed + 7) - 0.3) * rough * h, d = joint / 2 + more;
        return P(x + sx * Math.min(Math.abs(c[0] - x) * 0.8, d + jx), y + sy * Math.min(Math.abs(c[1] - y) * 0.8, d + jy), more ? lift : 0);
      };
      const bev = Math.min(out * 0.8, h * 0.16), lowq = [0, 1, 2, 3].map((k) => inset(k, 0)), top = [0, 1, 2, 3].map((k) => inset(k, bev)), v: number[] = [];
      const quad = (s: V3, t: V3, x: V3, y: V3) => v.push(...s, ...t, ...x, ...s, ...x, ...y);
      quad(top[0], top[1], top[2], top[3]);
      for (let k = 0; k < 4; k++) quad(lowq[k], lowq[(k + 1) % 4], top[(k + 1) % 4], top[k]);
      f.add(flat(v), shade(w.color, 1 - tone / 2 + rnd(id, seed + 11) * tone), { of, grad: w.grad });
    }
  });
}
/** Parede em pé de `a` a `b` no chão (x, z), vista do lado direito de quem vai de `a` a `b`... com a face para fora. */
const upright = (ax: number, az: number, bx: number, bz: number): [Surface, number] => {
  const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
  return [(u, v, o) => [ax + dx * u - dz * o, v, az + dz * u + dx * o], L];
};
/** Parede redonda vista de fora (`u` em comprimento de arco no raio `r`). */
const round = (r: number, x = 0, z = 0): Surface => (u, v, o) => [x + Math.cos(-u / r) * (r + o), v, z + Math.sin(-u / r) * (r + o)];
/** Anel deitado, visto de cima: `v` vai da beira de fora para dentro. */
const rim = (r: number, y: number, x = 0, z = 0): Surface => (u, v, o) => [x + Math.cos(-u / r) * (r - v), y + o, z + Math.sin(-u / r) * (r - v)];
/** Chão retangular visto de cima. */
const floor = (x: number, y: number, z: number): Surface => (u, v, o) => [x + u, y + o, z - v];

/** Bloco lavrado: as quatro paredes e o tampo de uma caixa, em pedras. */
function block(f: Figure, x: number, y: number, z: number, w: number, h: number, d: number, o: Pick<Wall, 'row' | 'len' | 'color' | 'seed'> & Partial<Wall>, top = true) {
  const X = w / 2, Z = d / 2;
  for (const [ax, az, bx, bz] of [[-X, Z, X, Z], [X, Z, X, -Z], [X, -Z, -X, -Z], [-X, -Z, -X, Z]]) {
    const [P, L] = upright(x + ax, z + az, x + bx, z + bz);
    wall(f, P, { back: 1, ...o, u: [0, L], v: [y, y + h], seed: o.seed + ax + bz });
  }
  if (top) wall(f, floor(x, y + h, z), { back: 1, ...o, u: [-X, X], v: [-Z, Z], row: Math.min(d, o.len), stack: false });
}

/** Viga esquadrada de `a` a `b`, com as quinas gastas; o veio corre no comprimento. */
function beam(f: Figure, a: V3, b: V3, w: number, h: number, color: Paint, of?: Stuff) {
  return f.later(() => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z), c = Math.min(w, h) * 0.14;
    const s = new THREE.Shape([[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
    d.normalize();
    const up = ay > 0.95 * L ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), X = up.clone().cross(d).normalize(), Y = d.clone().cross(X);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, d).setPosition(...a));
    f.add(g, color, { of: of ?? (ay >= ax && ay >= az ? 'poste' : ax >= az ? 'madeira' : 'tora') });
  });
}
/** Tubo por pontos: bica, corda, fio d'água. */
function pipe(f: Figure, pts: V3[], r0: number, r1: number, color: string, of?: Stuff, n = 8) {
  return f.later(() => f.add(sweep(pts.length > 2 ? curve(pts, pts.length * 3) : pts, (t) => [r0 + (r1 - r0) * t, r0 + (r1 - r0) * t], n, 2), color, { soft: 70, of }));
}
/** Rolo de corda no chão. */
const coil = (f: Figure, x: number, y: number, z: number, r: number, t: number, turns: number) => { for (let i = 0; i < turns; i++) f.add(hoop(r * (1 - (i % 2) * 0.12), t, x + rnd(i) * t * 0.6, y + t + i * t * 1.5, z + rnd(i, 2) * t * 0.6, 22), shade(ROPE, 0.86 + rnd(i, 4) * 0.3), { soft: 80, of: 'palha' }); };
/** Espelho d'água: escuro no fundo, com o céu clareando aos poucos e os anéis de onde cai o fio. */
function water(f: Figure, y: number, r: number, x: number, z: number, deep: string, light: string, drops: [number, number][] = [], box?: [number, number]) {
  f.later(() => f.add(box ? new THREE.PlaneGeometry(box[0], box[1], 24, 16).rotateX(-Q).translate(x, y, z) : new THREE.RingGeometry(0, r, 36, 10).rotateX(-Q).translate(x, y, z), (a, _, c) =>
    `#${dark.set(deep).lerp(sky.set(light), 0.3 + 0.25 * Math.sin(a * 0.11 + c * 0.07 + 1) * Math.sin(c * 0.13 - a * 0.04)).getHexString()}`));
  for (const [a, c] of drops) for (const k of [1.6, 3.2]) f.add(hoop(k, 0.14, a, y + 0.1, c, 16), FOAM);
}
/** Balde de aduelas com a alça e a água. */
function bucket(f: Figure, x: number, y: number, z: number, r: number, h: number, wood: string, arch: 'corda' | 'pau') {
  barrel(f, x, y, z, r, h, false, wood);
  f.add(new THREE.CircleGeometry(r * 0.84, 16).rotateX(-Q).translate(x, y + h * 0.9, z), '#35606a');
  if (arch === 'corda') f.add(new THREE.TorusGeometry(r * 0.9, r * 0.07, 6, 16, Math.PI).translate(x, y + h, z), IRON, { soft: 70 });
  else {
    for (const s of [-1, 1]) f.box(r * 0.26, h * 0.6, r * 0.3, x + s * r * 0.92, y + h * 0.85, z, shade(wood, 0.8), { of: 'poste' });
    beam(f, [x - r * 1.15, y + h * 1.5, z], [x + r * 1.15, y + h * 1.5, z], r * 0.3, r * 0.28, shade(wood, 0.86));
  }
}
/**
 * Uma água de telhado: tábuas curtas ou telhas em fiadas, a de cima por cima da de baixo. `eave` e `ridge` são os cantos da esquerda, de quem
 * olha para ela, e `L` corre ao longo de `along`.
 */
function slope(f: Figure, eave: V3, ridge: V3, along: V3, L: number, color: string, seed: number, row: number, w: number) {
  const up = new THREE.Vector3(...ridge).sub(new THREE.Vector3(...eave)), H = up.length(), U = new THREE.Vector3(...along), V = up.normalize(), N = U.clone().cross(V), clay = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).s > 0.38;
  const rows = Math.max(2, Math.round(H / row)), h = H / rows, P: Surface = (u, v, o) => [0, 1, 2].map((k) => eave[k] + U.getComponent(k) * u + V.getComponent(k) * v + N.getComponent(k) * o) as V3;
  f.later(() => { const q = [P(0, 0, -0.9), P(L, 0, -0.9), P(L, H, -0.9), P(0, H, -0.9)], v: number[] = []; for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) v.push(...q[k]); f.add(flat(v), shade(color, 0.42), { of: 'madeira' }); });
  for (let r = 0; r < rows; r++) f.later(() => {
    const n = Math.round(L / w), s = L / n, seg = clay ? 5 : 1;
    for (let i = r % 2 ? -1 : 0; i < n; i++) {
      const a = Math.max(0, (i + (r % 2) / 2) * s), b = Math.min(L, (i + 1 + (r % 2) / 2) * s);
      if (b - a < s * 0.3) continue;
      const id = i + r * 41, low = -(rnd(id, seed) * 0.14) * h, v: number[] = [], arch = (t: number) => (clay ? Math.sin(Math.PI * t) * s * 0.24 : 0), g = s * 0.03;
      const at = (t: number, y: number, o: number) => P(a + g + (b - a - 2 * g) * t, y, o + arch(t));
      for (let k = 0; k < seg; k++) {
        const t0 = k / seg, t1 = (k + 1) / seg, y0 = r * h + low, y1 = Math.min(H, (r + 1.12) * h);
        for (const q of [[at(t0, y0, 1.3), at(t1, y0, 1.3), at(t1, y1, 0.1), at(t0, y1, 0.1)], [at(t0, y0, 0.1), at(t1, y0, 0.1), at(t1, y0, 1.3), at(t0, y0, 1.3)]]) for (const c of [0, 1, 2, 0, 2, 3]) v.push(...q[c]);
      }
      f.add(flat(v), shade(color, 0.78 + rnd(id, seed + 3) * 0.42), { soft: clay ? 50 : 0, of: clay ? 'barro' : 'poste' });
    }
  });
}
/** Telhado de duas águas com a cumeeira em x: beiral em `y`, meia largura `w`, altura `h`, comprimento `L`; tábuas de testeira e caibros. */
function gableRoof(f: Figure, y: number, w: number, h: number, L: number, color: string, trim: string, row: number, tile: number) {
  slope(f, [-L / 2, y, w], [-L / 2, y + h, 0], [1, 0, 0], L, color, 3, row, tile);
  slope(f, [L / 2, y, -w], [L / 2, y + h, 0], [-1, 0, 0], L, color, 9, row, tile);
  for (const e of [-1, 1]) for (const s of [-1, 1]) beam(f, [e * (L / 2 - 1), y - 1.6, s * (w + 0.4)], [e * (L / 2 - 1), y + h - 1, 0], 2.2, 3.4, shade(trim, 1.06), 'tora');
  const n = Math.max(2, Math.round(L / 16));
  for (let i = 1; i < n; i++) for (const s of [-1, 1]) beam(f, [-L / 2 + (L * i) / n, y - 1.4, s * w], [-L / 2 + (L * i) / n, y + h - 2.6, 0], 2, 2, shade(trim, 0.8), 'tora');
  beam(f, [-L / 2 - 1.4, y + h + 1.4, 0], [L / 2 + 1.4, y + h + 1.4, 0], 4.6, 3.2, shade(color, 0.72));
}
/** Boca de barro ou de pedra torneada, com a altura em `prof`. */
const lathed = (f: Figure, prof: [number, number][], x: number, z: number, color: Paint, o: { n?: number; turn?: number; of?: Stuff; soft?: number; grad?: [number, number, number, number] } = {}) =>
  f.later(() => f.add(turned(prof, o.n ?? 28).rotateY(o.turn ?? 0).translate(x, 0, z), color, { soft: o.soft ?? 42, of: o.of ?? 'pedra', grad: o.grad }));
const JAR: [number, number][] = [[3.6, 0], [6.2, 3], [8.6, 9], [9.2, 14], [7.6, 20], [4, 25], [3.3, 27], [4.6, 29.5], [5, 31]];
const jar = (f: Figure, x: number, z: number, h: number, color: string, y = 0, ears = 2) => pot(f, x, y, z, h / 31, JAR, color, 0, ears);
/** Musgo ou capim ao pé da pedra. */
const moss = (f: Figure, spots: [number, number, number, number][], color = '#6f8a48') => spots.forEach(([x, y, z, r], i) => foliage(f, [x, y, z], [r, r * 0.4, r], 26, r * 0.55, i + 3, color));

// ---------------------------------------------------------------- poços

const WELLS: Record<string, (f: Figure, c: C) => void> = {
  /** Poço da praça: anel de pedra, sarilho com a corda, balde e o telhadinho. */
  poco(f, c) {
    const R = 27.2;
    wall(f, round(R + 1), { u: [0, (R + 1) * TAU], v: [-3, 5.5], row: 8.5, len: 13, color: shade(c.stone, 0.86), seed: 3, out: 1, back: 28 });
    wall(f, round(R - 0.6), { u: [0, (R - 0.6) * TAU], v: [5.5, 18.2], row: 4.3, len: 9.5, color: c.stone, seed: 7, out: 1, back: 28, grad: [0.84, 1.05, 4, 18] });
    wall(f, round(R + 1.2), { u: [0, (R + 1.2) * TAU], v: [18.2, 21.6], row: 3.4, len: 14.5, color: shade(c.stone, 1.1), seed: 11, out: 0.7, joint: 0.5, back: 28 });
    wall(f, rim(R + 1.6, 21.6), { u: [0, (R + 1.6) * TAU], v: [0, 9], row: 9, len: 14.5, color: shade(c.stone, 1.12), seed: 11, out: 0.7, joint: 0.5, back: 28 });
    // Por dentro o anel desce no escuro até a água.
    f.add(turned([[19.6, 21.8], [19.4, 12], [19.2, 4]], 28), shade(c.stone, 0.4), { of: 'pedra', soft: 40, grad: [0.35, 1.1, 5, 21] });
    water(f, 8, 19.4, 0, 0, '#1b3440', '#3d6673');
    for (const s of [-1, 1]) {
      beam(f, [s * 23.5, 14, 0], [s * 23.5, 74, 0], 4.6, 4.6, c.wood);
      for (const e of [-1, 1]) beam(f, [s * 23.5, 58, e * 1.5], [s * 23.5, 70.5, e * 15], 2.6, 2.6, shade(c.wood, 0.9), 'tora');
      beam(f, [s * 23.5, 70, -24], [s * 23.5, 70, 24], 3.4, 3.4, shade(c.wood, 0.94));
      f.add(hoop(3.9, 0.5, 0, 0, 0, 14).rotateZ(Q).translate(s * 20.6, 52, 0), IRON, { soft: 70 });
    }
    log(f, [-26, 52, 0], [26, 52, 0], 3.5, shade(c.wood, 1.2), 5);
    for (let i = 0; i < 9; i++) f.add(new THREE.TorusGeometry(4, 0.62, 5, 16).rotateY(Q).rotateZ(0.05).translate(-2 + i * 1.25, 52, 0), shade(ROPE, 0.85 + rnd(i) * 0.3), { soft: 80, of: 'palha' });
    pipe(f, [[5, 52, 3.9], [5, 44, 3], [5, 37.5, 0.4]], 0.55, 0.55, ROPE, 'palha', 6);
    bucket(f, 5, 24, 0, 6.2, 9.5, '#8a6242', 'corda');
    // A manivela de ferro, com o punho de madeira.
    pipe(f, [[26, 52, 0], [30.5, 52, 0]], 0.9, 0.9, IRON);
    pipe(f, [[30.5, 52, 0], [30.5, 42, 4]], 0.9, 0.8, IRON);
    pipe(f, [[30, 42, 4], [36, 42, 4]], 1.1, 1.1, shade(PALE, 0.8), 'madeira');
    gableRoof(f, 69, 27, 21, 62, c.roof, c.wood, 5.2, 6.4);
    coil(f, 34, 0, 17, 6, 0.8, 4);
  },
  /** Cisterna de adobe do Egito: a borda de tijolo cru, a capa de lajes, os degraus que descem e os jarros. */
  'cisterna-adobe'(f) {
    const ADOBE = '#b88558', SLAB = '#d9c193', HW = 28, HD = 24, X = 6, Z = -4;
    f.later(() => f.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-41, -34], [-10, -38], [24, -39], [40, -24], [44, -12], [43, 12], [40, 30], [18, 39], [4, 40], [-20, 36], [-36, 30], [-44, 14], [-45, 2]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 1.6, bevelEnabled: false }).rotateX(Q).translate(0, 1.6, 0), '#c9a473', { of: 'pedra' }));
    block(f, X, 0, Z, HW * 2 + 17, 12.4, HD * 2 + 17, { row: 3.1, len: 8.6, color: ADOBE, seed: 5, out: 0.55, joint: 0.5, tone: 0.36, rough: 0.2, back: 4 }, false);
    // Por dentro, a parede reta até a água; a capa de lajes fecha o alto.
    for (const [a, b, c2, d] of [[HW, HD, -HW, HD], [HW, -HD, HW, HD], [-HW, -HD, HW, -HD], [-HW, HD, -HW, -HD]]) {
      const [P, L] = upright(X + a, Z + b, X + c2, Z + d);
      wall(f, P, { u: [0, L], v: [3, 12.4], row: 3.1, len: 8.6, color: shade(ADOBE, 0.7), seed: 30 + a, out: 0.3, joint: 0.5, back: 2 });
    }
    for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
      const n = ax ? 4 : 6, len = (ax ? HD * 2 - 1 : HW * 2 + 20) / n;
      for (let i = 0; i < n; i++) {
        const m = (i - (n - 1) / 2) * len, k = shade(SLAB, 0.86 + rnd(i + ax * 9, s + 3) * 0.24), cut = 0.5 + rnd(i, s + ax) * 0.5;
        beam(f, ax ? [X + s * (HW + 4.4), 14.3 + rnd(i, s) * 0.3, Z + m - len / 2 + cut / 2] : [X + m - len / 2 + cut / 2, 14.3 + rnd(i, s) * 0.3, Z + s * (HD + 4.4)], ax ? [X + s * (HW + 4.4), 14.3, Z + m + len / 2 - cut / 2] : [X + m + len / 2 - cut / 2, 14.3, Z + s * (HD + 4.4)], 10.6, 3.8, k, 'pedra');
      }
    }
    water(f, 6.9, 0, X, Z, '#1f5560', '#3f8490', [], [HW * 2, HD * 2]);
    for (let i = 0; i < 4; i++) block(f, X - HW + 3.7 + i * 7.4, 0, Z - 6, 7.4, 15.5 - i * 2.4, 30, { row: 15, len: 10, color: shade(SLAB, 1.08 - i * 0.12), seed: 60 + i, out: 0.4, back: 1 });
    jar(f, 34, 27, 28, '#b4643c');
    jar(f, -33, -28, 32, '#a8583a');
    jar(f, -39, -13, 17, '#c07a4c', 0, 1);
    coil(f, -22, 1.6, 34, 8, 1.2, 4);
    pipe(f, [[-15, 5, 33], [-1, 13, 31], [6, 17.4, 25], [10, 15.6, 18.5], [11, 7, 14]], 0.9, 0.9, ROPE, 'palha', 6);
  },
  /** Poço de Edo: lajes, o igeta de tábuas cruzadas, esteios, roldana e os dois baldes. */
  'poco-ido'(f) {
    const WOOD = '#8a6342', DEEP = '#5a3f2c', STONE = '#9aa09a', R = 23, T = 6;
    wall(f, floor(-1, 4.4, 0), { u: [-41, 42], v: [-37, 37], row: 18.5, len: 21, color: STONE, seed: 8, out: 0.7, joint: 0.8, back: 1 });
    block(f, -0.5, 0, 0, 83, 4.4, 74, { row: 4.4, len: 21, color: shade(STONE, 0.86), seed: 9, out: 0.4 }, false);
    f.box(R * 2 - T, 1, R * 2 - T, 0, 4.6, 0, '#17282e');
    for (let i = 0; i < 5; i++) {
      const y = 7.9 + i * 5.8;
      for (const s of [-1, 1]) {
        const k = shade(WOOD, 0.86 + rnd(i, s + 4) * 0.3), x = i % 2 === 0, E = R + 9;
        beam(f, x ? [-E, y, s * R] : [s * R, y, -E], x ? [E, y, s * R] : [s * R, y, E], T, 5.5, k);
        // O topo serrado, com os anéis, e a cunha que prende a ponta.
        for (const e of [-1, 1]) for (const [q, tone] of [[2.4, 1.1], [1.7, 0.92], [0.9, 1.14]]) f.add(new THREE.CircleGeometry(q, 12).rotateY(x ? e * Q : e > 0 ? 0 : Math.PI).translate(x ? e * (E + 0.08 + (2.4 - q) * 0.05) : s * R, y, x ? s * R : e * (E + 0.08 + (2.4 - q) * 0.05)), shade(PALE, tone));
        beam(f, x ? [s * R, y, -R + 3] : [-R + 3, y, s * R], x ? [s * R, y, R - 3] : [R - 3, y, s * R], 3.4, 5.7, shade(k, 0.74));
      }
    }
    water(f, 12, 0, 0, 0, '#1d343c', '#35606a', [], [R * 2 - 5, R * 2 - 5]);
    for (const s of [-1, 1]) {
      lathed(f, [[0, 4.4], [8.4, 4.4], [8, 8], [6, 11], [0, 11]], s * 35, 0, shade(STONE, 0.84), { n: 14 });
      beam(f, [s * 35, 10, 0], [s * 35, 101, 0], 5.8, 5.8, DEEP);
      beam(f, [s * 35, 86, 0], [s * 24, 96, 0], 3, 3, shade(DEEP, 0.9), 'madeira');
      f.box(2.4, 2, 9.4, s * 35, 90, 0, shade(WOOD, 1.1), { of: 'tora' });
    }
    beam(f, [-45, 99.2, 0], [45, 99.2, 0], 7.5, 6.5, shade(DEEP, 1.12));
    for (const s of [-1, 1]) f.box(0.8, 7, 8, s * 45.2, 95.8, 0, IRON);
    // Roldana de madeira na ferragem.
    for (const s of [-1, 1]) f.box(1.4, 17, 0.8, 0, 79, s * 2.6, IRON);
    f.add(turned([[0, -1.9], [8, -1.9], [8.2, -1.3], [6.8, 0], [8.2, 1.3], [8, 1.9], [0, 1.9]], 26).rotateX(Q).translate(0, 82.5, 0), (x, y) => shade('#b08a5a', 0.86 + (Math.floor(Math.hypot(x, y - 82.5) / 2) % 2) * 0.2), { soft: 40, of: 'madeira' });
    f.add(new THREE.CylinderGeometry(1.4, 1.4, 7, 10).rotateX(Q).translate(0, 82.5, 0), IRON, { soft: 50 });
    bucket(f, -8, 42, 0, 8.4, 13, '#c29560', 'pau');
    bucket(f, 23, 35, 20, 8.4, 13, '#b98a56', 'pau');
    f.box(18, 1.6, 18, 21, 33.2, 18, shade(WOOD, 0.95), { of: 'madeira' });
    pipe(f, [[-8, 62, 0], [-7.6, 82, 0]], 0.75, 0.75, ROPE, 'palha', 6);
    pipe(f, [[-7.6, 82, 0], [-5.4, 88, 0], [0, 90.4, 0], [5.4, 88, 0], [7.8, 82, 1], [17, 67, 11], [23, 55, 20]], 0.75, 0.75, ROPE, 'palha', 6);
  },
  /** Chafariz mineiro: parede caiada na moldura de pedra-sabão, volutas, cruz, carrancas e o tanque de cantaria. */
  chafariz(f, c) {
    const SOAP = '#7f9188', CUT = '#b9ab90', LIME = '#f4eee0', Z = -22;
    f.place(0, 0, 0, 0.94, () => {
      block(f, 0, -1, 2, 90, 9, 70, { row: 9, len: 17, color: shade(CUT, 0.84), seed: 3, out: 0.6, joint: 0.6, back: 1 });
      f.box(64, 58, 14, 0, 8, Z, LIME, { grad: [0.86, 1.03, 8, 66], of: 'pano' });
      for (const s of [1, -1]) { const [P, L] = upright(-34 * s, Z + 8.5 * s, 34 * s, Z + 8.5 * s); wall(f, P, { u: [0, L], v: [8, 20], row: 6, len: 13, color: CUT, seed: 6 + s, out: 0.5, back: 1 }); }
      for (const s of [-1, 1]) {
        block(f, s * 35, 8, Z, 12, 10, 21.5, { row: 5, len: 12, color: shade(SOAP, 0.88), seed: 20 + s, out: 0.5, back: 1 });
        block(f, s * 35, 18, Z, 9, 43.5, 18.5, { row: 8.7, len: 19, color: SOAP, seed: 24 + s, out: 0.35, tone: 0.2, back: 1 }, false);
        for (const [y, w, h] of [[60.6, 11, 1.8], [62.4, 12.6, 2], [64.4, 13.6, 1.7]]) beam(f, [s * 35, y + h / 2, Z - 9.5 - (w - 11)], [s * 35, y + h / 2, Z + 9.5 + (w - 11)], w, h, shade(SOAP, 1.12), 'pedra');
        lathed(f, [[0, 72.4], [5, 72.4], [5, 73.6], [2, 75.4], [2.2, 76.4], [4.6, 79], [4, 81.4], [1.8, 84.4], [1, 86.6], [0, 89.5]], s * 35, Z, shade(SOAP, 1.05));
      }
      for (const [y, h, w, d] of [[66, 1.6, 82, 20], [67.6, 2, 85, 22], [69.6, 1.4, 88, 24.4], [71, 1.6, 91, 26.4]]) beam(f, [-w / 2, y + h / 2, Z], [w / 2, y + h / 2, Z], d, h, shade(SOAP, 1 + (y - 66) * 0.03), 'pedra');
      // Frontão: a silhueta curva em pedra e o miolo caiado.
      const S = [[-30, 72.5], [30, 72.5], [29, 77], [25, 81], [19, 81.6], [14.6, 84], [12.4, 89], [10.6, 93.4], [6, 97], [0, 98], [-6, 97], [-10.6, 93.4], [-12.4, 89], [-14.6, 84], [-19, 81.6], [-25, 81], [-29, 77]];
      const plate = (k: number, z: number, d: number, color: string, of: Stuff) => f.later(() => f.add(new THREE.ExtrudeGeometry(new THREE.Shape(S.map(([x, y]) => new THREE.Vector2(x * k, 72.5 + (y - 72.5) * (k + (1 - k) * 0.2)))), { depth: d, bevelEnabled: false }).translate(0, 0, z), color, { of }));
      plate(1, Z - 5, 11, SOAP, 'pedra');
      plate(0.8, Z + 4, 2.8, LIME, 'pano');
      for (const s of [-1, 1]) {
        const spiral = Array.from({ length: 22 }, (_, i): V3 => { const a = i * 0.52, r = 6.4 * (1 - i / 25); return [s * (25 - Math.cos(a) * r), 78 + Math.sin(a) * r, Z + 6.6]; });
        pipe(f, spiral, 1.3, 0.7, shade(SOAP, 1.14), 'pedra', 7);
      }
      f.add(new THREE.CylinderGeometry(6.2, 6.6, 1.4, 26).rotateX(Q).translate(0, 85, Z + 7.2), shade(SOAP, 1.1), { soft: 40, of: 'pedra' });
      f.add(new THREE.CylinderGeometry(5, 5, 1, 26).rotateX(Q).translate(0, 85, Z + 7.8), '#2f6fa8', { soft: 40, of: 'barro' });
      f.box(11, 4, 11, 0, 97, Z, shade(SOAP, 1.12), { of: 'pedra' });
      beam(f, [0, 100.6, Z], [0, 118.5, Z], 2.8, 2.8, shade(SOAP, 0.94), 'pedra');
      beam(f, [-6, 111.6, Z], [6, 111.6, Z], 2.8, 2.8, shade(SOAP, 0.94), 'pedra');
      // Carrancas: rosto inchado, testa franzida, juba de folhas, e a bica na boca.
      for (const s of [-1, 1]) {
        const x = s * 15.5, F = Z + 7, face = shade(SOAP, 1.02);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; f.ball(x + Math.cos(a) * 9.6, 45 + Math.sin(a) * 9.6, F + 1, 2.7, 2.7, 2, shade(SOAP, 0.84 + (i % 2) * 0.12), { soft: 80, of: 'pedra' }); }
        f.ball(x, 45, F + 1, 8.8, 9.6, 4.8, face, { soft: 80, of: 'pedra' });
        for (const e of [-1, 1]) {
          f.limb([[x + e * 0.8, 47.6, F + 5.6, 0.9, 0.9], [x + e * 3.6, 49.6, F + 5.2, 1.2, 1.1], [x + e * 7, 48.4, F + 3, 0.6, 0.6]], 6, shade(SOAP, 1.16), { of: 'pedra' });
          f.ball(x + e * 3.4, 46.4, F + 4.8, 1.7, 1.2, 1, shade(SOAP, 0.5), { soft: 80, of: 'pedra' });
          f.ball(x + e * 4.6, 42.4, F + 3.8, 2.8, 2.4, 2, shade(SOAP, 1.1), { soft: 80, of: 'pedra' });
        }
        f.limb([[x, 48.4, F + 5, 0.8, 0.8], [x, 45, F + 6.6, 1.2, 1.2], [x, 43, F + 7, 1.9, 1.4]], 7, shade(SOAP, 1.12), { of: 'pedra' });
        f.ball(x, 39.4, F + 4.2, 3.8, 2.4, 1.6, DARK);
        pipe(f, [[x, 39, F + 3], [x, 38.8, F + 13]], 1.6, 1.4, '#7a6a48');
        pipe(f, [[x, 38.4, F + 13], [x, 36, F + 17.4], [x, 29, F + 20.4], [x, 19, F + 21.6]], 1, 1.4, FOAM);
      }
      const tz = 12;
      for (const s of [-1, 1]) block(f, s * 33.5, 8, tz, 7, 16, 30, { row: 8, len: 15, color: CUT, seed: 40 + s, out: 0.5, back: 1 }, false);
      block(f, 0, 8, tz + 18.5, 74, 16, 7.4, { row: 8, len: 17, color: CUT, seed: 46, out: 0.5, back: 1 }, false);
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) beam(f, [s * 33.5, 25.7, tz - 16.6 + i * 15.6], [s * 33.5, 25.7, tz - 1.4 + i * 15.6], 9.4, 3.6, shade(SOAP, 1.02 + i * 0.1), 'pedra');
      for (let i = 0; i < 4; i++) beam(f, [-38 + i * 19 + 0.3, 25.7, tz + 18.5], [-19 + i * 19 - 0.3, 25.7, tz + 18.5], 10, 3.6, shade(SOAP, 0.98 + rnd(i, 6) * 0.2), 'pedra');
      water(f, 19, 0, 0, tz, '#33707e', '#6fa9b4', [[-15.5, 6.6], [15.5, 6.6]], [60, 30]);
    });
    jar(f, 35, 40, 21, c.roof);
    moss(f, [[-32, 0.5, 35, 4], [20, 26.5, 28, 2.4], [-40, 8, -6, 3]]);
  },
  /** Cocho dos Alpes: o tronco escavado, a coluna com a bica de ferro e o vaso de gerânios. */
  cocho(f) {
    const LOG = '#8a5f3c', STONE = '#a3a49e', CX = -35;
    f.place(0, 0, 0, 0.91, () => {
      for (const [x, z, r, s] of [[-31, 2, 20, 3], [20, 2, 27, 5]]) wall(f, rim(r, 2.2, x, z), { u: [0, r * TAU], v: [0, r - 2], row: 7, len: 9, color: STONE, seed: s, out: 1, joint: 0.8, back: 24 });
      for (const x of [-14, 32]) block(f, x, 0, 0, 12, 11.4, 35, { row: 11.4, len: 12, color: shade(STONE, 0.86), seed: 11 + x, out: 0.9, back: 1 });
      // O tronco: casca por fora, a cava lisa por dentro, os topos serrados.
      const N = 26, M = 16, x0 = -24, x1 = 45, y = 29, R = 18.6, bark: number[] = [], bowl: number[] = [];
      const out = (i: number, j: number): V3 => { const a = Math.PI + (i / N) * Math.PI, k = R * (1 + Math.sin(a * 9 + j * 0.8) * 0.02 + (rnd(i, j) - 0.5) * 0.025); return [x0 + ((x1 - x0) * j) / M, y + 4 + Math.sin(a) * k, Math.cos(a) * k]; };
      const inn = (i: number, j: number): V3 => { const a = Math.PI + (i / N) * Math.PI, t = j / M; return [x0 + 6 + (x1 - x0 - 12) * t, y + 4 + Math.sin(a) * R * 0.74 * Math.min(1, 0.35 + Math.min(t, 1 - t) * 9), Math.cos(a) * R * 0.76]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        for (const [v, g, turn] of [[bark, out, false], [bowl, inn, true]] as const) { const q = [g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)]; for (const k of turn ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) v.push(...q[k]); }
      }
      f.later(() => f.add(flat(bark), LOG, { soft: 60, of: 'madeira', grad: [0.7, 1.12, 14, 33] }));
      f.later(() => f.add(flat(bowl), shade(PALE, 0.7), { soft: 60, of: 'madeira' }));
      for (const s of [-1, 1]) f.box(x1 - x0, 1.2, 4.8, (x0 + x1) / 2, y + 3.4, s * 16.2, shade(PALE, 0.86), { of: 'madeira' });
      for (const e of [0, 1]) {
        const x = e ? x1 : x0;
        f.box(6.4, 1.2, 30, e ? x1 - 3.2 : x0 + 3.2, y + 3.4, 0, shade(PALE, 0.88), { of: 'tora' });
        for (let i = 7; i > 0; i--) f.later(() => { const s = new THREE.Shape(); s.absarc(0, 0, (R * 0.97 * i) / 7, Math.PI, TAU); f.add(new THREE.ShapeGeometry(s, 12).rotateY(e ? Q : -Q).translate(x + (e ? 1 : -1) * (0.5 + (7 - i) * 0.05), y + 4, 0), shade(PALE, i % 2 ? 0.82 : 1.04), { of: 'poste' }); });
      }
      for (const x of [-8, 29]) f.later(() => f.add(sweep(Array.from({ length: 15 }, (_, i): V3 => { const a = Math.PI + (i / 14) * Math.PI; return [x, y + 4 + Math.sin(a) * (R + 0.7), Math.cos(a) * (R + 0.7)]; }), () => [1.7, 0.5], 6, 6), IRON, { soft: 40 }));
      water(f, 30.4, 0, 10.5, 0, '#3d8295', '#9fd0da', [[-8, 0]], [57, 26]);
      // Coluna oitavada, com o capitel, a bica e o jato.
      block(f, CX, 0, 0, 22, 13, 22, { row: 6.5, len: 11, color: STONE, seed: 31, out: 0.8, back: 1 });
      lathed(f, [[10, 13], [10, 16], [8.4, 18.5], [7.8, 40], [7.6, 66]], CX, 0, LOG, { n: 8, soft: 0, of: 'poste', turn: Math.PI / 8, grad: [0.8, 1.1, 13, 66] });
      for (const h of [23, 60]) lathed(f, [[8.4, h], [9.6, h + 1], [9.6, h + 3], [8.4, h + 4]], CX, 0, shade(LOG, 0.74), { n: 8, soft: 0, of: 'madeira', turn: Math.PI / 8 });
      lathed(f, [[7.8, 66], [9, 68], [12.4, 71], [12.8, 74.6], [9.4, 76.4], [0, 76.6]], CX, 0, shade(LOG, 1.14), { n: 16, of: 'madeira' });
      f.add(new THREE.CylinderGeometry(4.8, 5.2, 1.4, 18).rotateZ(-Q).translate(CX + 8, 51, 0), IRON, { soft: 40 });
      pipe(f, [[CX + 7, 51, 0], [CX + 13, 55, 0], [CX + 20, 55.4, 0], [CX + 24.4, 52, 0], [CX + 25, 47, 0]], 2, 1.6, IRON);
      pipe(f, [[CX + 25, 47, 0], [CX + 26.4, 39, 0], [CX + 27, 30, 0]], 1, 1.4, FOAM);
      pot(f, CX, 76.6, 0, 1, [[6.6, 0], [10.8, 11.6], [12.4, 11.8], [12.4, 15], [11, 15.2]], '#b5603a');
      foliage(f, [CX, 96, 0], [13, 8.5, 13], 90, 6.4, 5, '#4f8a3e');
      for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 1 + Math.sqrt(rnd(i)) * 13, h = 97 + Math.sqrt(Math.max(0, 1 - (q / 15) ** 2)) * 8; for (let k = 0; k < 4; k++) f.add(orb(1.3, CX + Math.cos(a) * q + Math.cos(k * 1.6) * 1.3, h + rnd(i, k) * 1.2, Math.sin(a) * q + Math.sin(k * 1.6) * 1.3, 0.8, 6), shade('#d8342c', 0.8 + rnd(i, k + 3) * 0.4), { soft: 80, of: 'pano' }); }
    });
  },
  /** Fonte provençal: o tanque oitavado, o pilar com a urna, as quatro bicas e o musgo. */
  'fonte-praca'(f) {
    const CAL = '#e2d5b6', ph = Math.PI / 8, side = (r: number) => 2 * r * Math.sin(ph);
    const eight = (r: number, y0: number, y1: number, row: number, len: number, tone: number, seed: number, inside = false) => {
      for (let i = 0; i < 8; i++) {
        const a = i * (TAU / 8) + ph, b = a + TAU / 8, [p, q] = inside ? [a, b] : [b, a], [P] = upright(Math.cos(p) * r, Math.sin(p) * r, Math.cos(q) * r, Math.sin(q) * r);
        wall(f, P, { u: [0, side(r)], v: [y0, y1], row, len, color: shade(CAL, tone), seed: seed + i, out: 0.45, joint: 0.45, tone: 0.18, back: 1 });
      }
    };
    lathed(f, [[0, 3.4], [43, 3.4]], 0, 0, shade(CAL, 0.8), { n: 8, turn: ph, soft: 0 });
    eight(43, -3, 3.8, 7, 16, 0.82, 3);
    lathed(f, [[40.4, 3.8], [40.4, 7.4], [39.4, 8.6], [37.2, 9.6]], 0, 0, shade(CAL, 0.94), { n: 8, turn: ph, soft: 0 });
    eight(36.8, 9.6, 21.4, 5.9, 14.5, 0.96, 20);
    // O beiral boleado, onde o povo apoia o balde: liso de gasto.
    lathed(f, [[36.8, 21.4], [38.6, 22.4], [40, 24], [41, 25.4], [41, 28], [40.2, 29.2], [38, 29.6], [34, 29.4], [33, 28.4], [32.8, 26]], 0, 0, shade(CAL, 1.05), { n: 8, turn: ph, soft: 0 });
    eight(32.8, 14, 26, 6, 13, 0.7, 40, true);
    water(f, 22.6, 32, 0, 0, '#42808a', '#86b9bb', [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => { const c = Math.cos(ph * 2), s = Math.sin(ph * 2); return [(a * c + b * s) * 29, (b * c - a * s) * 29] as [number, number]; }));
    block(f, 0, 14, 0, 20, 16, 20, { row: 8, len: 10, color: shade(CAL, 0.94), seed: 60, out: 0.5, back: 1 });
    lathed(f, [[12.5, 30], [12.8, 31.6], [12.2, 33], [10, 34.4], [9.2, 36], [8.6, 37], [7.9, 50], [7.5, 63], [8, 64.6], [9.8, 66], [10.4, 67.2], [13.4, 69], [13.8, 71], [13.4, 73], [9, 74.4], [7, 75.6]], 0, 0, CAL, { grad: [0.88, 1.06, 30, 75] });
    lathed(f, [[5, 75.5], [4.2, 77], [4.2, 79], [6.4, 81], [10.4, 84.4], [11.4, 87.6], [11.2, 90], [8, 91.6], [6.6, 92.6], [7.8, 94.4], [5, 95.6], [2.6, 96.4], [0, 96.6]], 0, 0, (x, y, z) => shade(CAL, y > 80 && y < 90 ? 0.94 + (Math.round((Math.atan2(z, x) / TAU) * 16) & 1) * 0.12 : 1.04));
    f.add(orb(6.6, 0, 101, 0, 1, 20), shade(CAL, 0.98), { soft: 80, of: 'pedra' });
    for (let i = 0; i < 4; i++) {
      const a = i * Q + ph * 2, t = (z: number, y: number): V3 => [Math.sin(a) * z, y, Math.cos(a) * z];
      f.add(new THREE.CylinderGeometry(3.8, 4.4, 1.6, 18).rotateX(Q).translate(0, 52, 8.6).rotateY(a), IRON, { soft: 40 });
      pipe(f, [t(8, 52), t(12.5, 53.6), t(17, 53), t(19.5, 50.4)], 1.7, 1.4, IRON);
      pipe(f, [t(19.5, 50.4), t(24.6, 44.6), t(27.8, 34.6), t(29, 22.7)], 0.8, 1.3, FOAM);
    }
    moss(f, [[36, 29.4, 9, 4.4], [33, 29.4, 17, 3], [-20, 29.4, -31, 3.8], [-40, 3, 14, 5], [8, 67.6, 8, 2.6], [37.6, 14, 6, 3]], '#748a48');
  },
  /** Cisterna talhada no tufo: a rocha rosada, o arco de aduelas, a água no fundo, as ânforas e a concha. */
  'cisterna-tufo'(f) {
    const TUFF = '#dcaa8a', PALEROCK = '#ecc7a8', R = 19, S = 22, F = 6;
    // A rocha: a mesma silhueta do mapa, com o vento marcado em camadas; o vão em arco fica aberto.
    const top = (x: number) => { const p = [[-43, 0], [-40, 20], [-36, 38], [-22, 56], [-4, 64], [17, 58], [31, 47], [40, 26], [43, 0]]; for (let i = 0; i + 1 < p.length; i++) if (x <= p[i + 1][0]) return p[i][1] + ((p[i + 1][1] - p[i][1]) * (x - p[i][0])) / (p[i + 1][0] - p[i][0]); return 0; };
    const arch = (x: number) => (Math.abs(x) < R + 1 ? S + Math.sqrt(Math.max(0, (R + 1) ** 2 - x * x)) : 0), wave = (x: number, y: number) => Math.sin(y * 0.42 + Math.sin(x * 0.09) * 2) * 0.7 + Math.sin(x * 0.21 + y * 0.13) * 0.9;
    const NX = 44, NY = 20, X = (i: number) => -43 + (86 * i) / NX;
    f.later(() => {
      const v: number[] = [], P = (i: number, j: number): V3 => { const x = X(i), lo = arch(x), y = lo + (top(x) - lo) * (j / NY), k = j / NY, edge = Math.max(0, Math.abs(x) / 43 - 0.55) / 0.45; return [x, y, F + wave(x, y) - k * k * k * 9 - edge * edge * 8]; };
      for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]); }
      f.add(flat(v), (_, y) => shade(TUFF, 0.93 + Math.sin(y * 0.55) * 0.07), { soft: 50, of: 'pedra', grad: [0.8, 1.08, 0, 64] });
    });
    f.later(() => {
      // O dorso: da beira da frente até o fundo, baixando.
      const v: number[] = [], M = 12, P = (i: number, j: number): V3 => { const x = X(i), k = j / M, e = Math.max(0, Math.abs(x) / 43 - 0.55) / 0.45, z0 = F + wave(x, top(x)) - 9 - e * e * 8, z = z0 + (-36 - z0) * k; return [x * (1 - k * 0.12), top(x) * Math.sqrt(Math.max(0, 1 - k ** 3 * 0.98)) + (k > 0 && k < 1 ? wave(x * 1.3, k * 30) * 0.9 : 0), z]; };
      for (let i = 0; i < NX; i++) for (let j = 0; j < M; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]); }
      f.add(flat(v), shade(TUFF, 0.96), { soft: 60, of: 'pedra', grad: [0.78, 1.08, 0, 64] });
    });
    // O nicho: abóbada talhada a picão e o fundo no escuro.
    f.later(() => {
      const v: number[] = [], a: [number, number][] = [[R, 0], [R, S * 0.5], ...Array.from({ length: 15 }, (_, i): [number, number] => [Math.cos((i / 14) * Math.PI) * R, S + Math.sin((i / 14) * Math.PI) * R]), [-R, S * 0.5], [-R, 0]], z = (j: number) => 8 - j * 7.2;
      for (let i = 0; i + 1 < a.length; i++) for (let j = 0; j < 4; j++) { const q: V3[] = [[a[i][0], a[i][1], z(j)], [a[i + 1][0], a[i + 1][1], z(j)], [a[i + 1][0], a[i + 1][1], z(j + 1)], [a[i][0], a[i][1], z(j + 1)]]; for (const k of [0, 1, 2, 0, 2, 3]) v.push(...q[k]); }
      f.add(flat(v), (_, y, zz) => shade(TUFF, 0.34 + Math.max(0, zz + 21) * 0.018 + (y > 40 ? -0.06 : 0)), { soft: 50, of: 'pedra' });
      f.box(R * 2 + 2, S + R, 1.4, 0, 0, -21.6, '#4c332c', { of: 'pedra' });
    });
    for (let i = 0; i < 9; i++) f.later(() => {
      const a = ((i + 0.5) / 9) * Math.PI, w = ((R + 3) * Math.PI) / 9 - 0.7;
      f.add(new THREE.BoxGeometry(w, 7.4, 7.6, 2, 2, 2).rotateZ(a - Q).translate(Math.cos(a) * (R + 3.4), S + Math.sin(a) * (R + 3.4), 6.8), shade(PALEROCK, 0.88 + rnd(i, 3) * 0.2 + (i === 4 ? 0.08 : 0)), { of: 'pedra' });
    });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) f.box(7.8 + (i % 2) * 1.6, 6.8, 7.6, s * (R + 3.4), i * 7.3, 6.8, shade(PALEROCK, 0.88 + rnd(i, s + 6) * 0.2), { of: 'pedra' });
    for (const [x, y] of [[-29, 32], [29, 30], [-24, 41], [2, 51.5], [11, 49]]) f.later(() => {
      const s = new THREE.Shape([[-2.8, 0], [2.8, 0], [2.8, 3.8], [1.6, 5.8], [0, 6.6], [-1.6, 5.8], [-2.8, 3.8]].map(([a, b]) => new THREE.Vector2(a, b)));
      const z = F + wave(x, y) - (y / top(x)) ** 3 * 9 - Math.max(0, (Math.abs(x) / 43 - 0.55) / 0.45) ** 2 * 8;
      f.add(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }).translate(x, y, z - 0.5), '#4d312b', { of: 'pedra' });
    });
    water(f, 7.2, 0, 0, -1, '#2f646b', '#7fb4b8', [], [R * 2, 40]);
    block(f, 0, 0, 23.2, R * 2 + 12, 11, 6.5, { row: 5.5, len: 12, color: PALEROCK, seed: 33, out: 0.5, back: 1 });
    for (const s of [-1, 1]) block(f, s * (R + 1), 0, 14.4, 7, 11, 13, { row: 5.5, len: 9, color: shade(PALEROCK, 0.92), seed: 36 + s, out: 0.4, back: 1 });
    block(f, -3, 0, 32.5, 30, 5.5, 12, { row: 5.5, len: 15, color: shade(TUFF, 1.06), seed: 50, out: 0.5, back: 1 });
    jar(f, 35, 19, 36, '#b96a45');
    jar(f, 29, 36, 24, '#c98458', 0, 0);
    // A concha de cobre na mureta.
    f.add(turned([[0, 11.6], [2.6, 11.6], [5, 13.4], [6.2, 17], [5.6, 17], [4.4, 14], [0, 12.6]], 22, -17, 0, 24), '#a8653a', { soft: 60 });
    pipe(f, [[-22.6, 16.4, 24.4], [-28, 18, 27], [-34, 18.4, 30]], 0.8, 0.6, '#8a5030');
    moss(f, [[-16, 57.5, -8, 5.4], [25, 49.5, -10, 5], [-39, 2, 17, 5]], '#8a9458');
  },
};

// ---------------------------------------------------------------- pontes

const L = 310;
/** Trechos de uma peça comprida que segue `y(x)`: corrimão, viga em arco. */
function along(f: Figure, y: (x: number) => number, x0: number, x1: number, z: number, w: number, h: number, color: string, n = 14) {
  for (let g = 0; g < n; g += 7) f.later(() => { for (let i = g; i < Math.min(n, g + 7); i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; beam(f, [a, y(a), z], [b + 0.6, y(b), z], w, h, shade(color, 0.92 + rnd(i, z) * 0.16), 'madeira'); } });
}

const BRIDGES: Partial<Record<BridgeStyle, (f: Figure, main: string, det: string) => void>> = {
  /** Arco de pedra: as aduelas em leque, os tímpanos em fiadas, a guarda de blocos com a capa e o calçamento gasto no meio. */
  stone(f, main, det) {
    const deck = (x: number) => 85 * (1 - (x / L) ** 2) + 12, RX = 200, RY = 85, RING = 15, W = 45;
    // O extradorso do anel: onde os tímpanos começam.
    const over = (x: number) => (Math.abs(x) >= RX + RING ? -30 : Math.min(deck(x), -30 + (RY + RING * 0.8) * Math.sqrt(1 - (x / (RX + RING)) ** 2)));
    for (const s of [1, -1]) {
      const face: Surface = (u, v, o) => [s * u, v, s * (W + o)];
      wall(f, face, { u: [-L, L], v: [-30, 98], row: 11.6, len: 25, color: main, seed: 5 + s, out: 0.9, joint: 0.9, lo: over, hi: deck, back: 40, grad: [0.72, 1.06, -30, 90] });
      // Aduelas: `u` corre pelo arco, `v` para fora dele.
      const T = 25, ang = (u: number) => Math.PI - (u / T) * Math.PI;
      for (let i = 0; i < T; i++) f.later(() => {
        const at = (u: number, v: number, o: number): V3 => { const a = ang(u); return [s * Math.cos(a) * (RX + v), -30 + Math.sin(a) * (RY + v * 0.8), s * (W + o)]; }, k = i === (T - 1) / 2 ? 1.16 : 0.92 + rnd(i, s + 9) * 0.2, j = 0.03, h = i === (T - 1) / 2 ? RING * 1.25 : RING, v: number[] = [];
        const low = [at(i + j, 0, 0), at(i + 1 - j, 0, 0), at(i + 1 - j, h, 0), at(i + j, h, 0)], tp = [at(i + j * 2.4, 0.8, 1.8), at(i + 1 - j * 2.4, 0.8, 1.8), at(i + 1 - j * 2.4, h - 0.8, 1.8), at(i + j * 2.4, h - 0.8, 1.8)];
        const quad = (a: V3, b: V3, c: V3, d: V3) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
        quad(tp[0], tp[1], tp[2], tp[3]);
        for (let e = 0; e < 4; e++) quad(low[e], low[(e + 1) % 4], tp[(e + 1) % 4], tp[e]);
        f.add(flat(v), shade(main, k), { of: 'pedra' });
      });
      // Guarda: a mureta por dentro e por fora, e a capa em lajes compridas.
      for (const side of [1, -1]) {
        const g: Surface = (u, v, o) => [side * u, deck(side * u) + v, s * 40 + side * (5.4 + o)];
        wall(f, g, { u: [-L, L], v: [-3, 13.4], row: 8.2, len: 21, color: shade(det, 0.94), seed: 21 + s + side * 3, out: 0.5, joint: 0.7, back: 34 });
      }
      for (let i = 0; i < 26; i++) { const a = -L + (2 * L * i) / 26, b = a + (2 * L) / 26 - 0.9; beam(f, [a, deck(a) + 15, s * 40], [b, deck(b) + 15, s * 40], 13.4, 3.8, shade(det, 0.96 + rnd(i, s + 2) * 0.18), 'pedra'); }
      for (const e of [-1, 1]) { block(f, e * (L - 7), -8, s * 40, 16, 42, 16, { row: 10.5, len: 16, color: shade(det, 0.98), seed: 70 + e + s, out: 0.6, back: 1 }); lathed(f, [[0, 34], [9.6, 34], [9.8, 36.4], [6.4, 39], [5.4, 40.4], [6.6, 43], [5.8, 46.6], [3, 48.8], [0, 49.4]], e * (L - 7), s * 40, shade(det, 1.06), { n: 18 }); }
    }
    // Calçamento: pedras atravessadas, mais lisas e claras na trilha das rodas.
    wall(f, (u, v, o) => [u, deck(u) + 0.4 + o, -v], { u: [-L, L], v: [-34.6, 34.6], row: 7.7, len: 10.6, color: shade(main, 0.98), seed: 90, out: 1, joint: 1, tone: 0.34, rough: 0.2, back: 40 });
    // O avesso do arco, visto do barco e da margem.
    wall(f, (u, v, o) => { const a = (u / 100) * Math.PI; return [Math.cos(a) * (RX - o), -30 + Math.sin(a) * (RY - o), v]; }, { u: [0, 100], v: [-W, W], row: 15, len: 4.6, color: shade(main, 0.68), seed: 120, out: 0.6, joint: 0.25, rough: 0.02, back: 32 });
    for (const e of [-1, 1]) { const [P, D] = e > 0 ? upright(L, W, L, -W) : upright(-L, -W, -L, W); wall(f, P, { u: [0, D], v: [-30, 12], row: 10.5, len: 22, color: shade(main, 0.86), seed: 130 + e, out: 0.8, back: 1 }); }
  },
  /** Arco alto de madeira: as vigas curvas, o tabuado atravessado e o guarda-corpo pintado com as cabeças torneadas. */
  wood(f, main, det) {
    const deck = (x: number) => 130 * (1 - (x / L) ** 2) + 10;
    const N = 60;
    for (let i = 0; i < N; i++) f.later(() => {
      const x = -L + (2 * L * (i + 0.5)) / N, h = 0.5, a = Math.atan2(deck(x + h) - deck(x - h), h * 2), w = Math.hypot(1, Math.tan(a)) * ((2 * L) / N) - 0.8;
      f.add(new THREE.BoxGeometry(w, 5, 82 - rnd(i, 3) * 1.6).rotateZ(a).translate(x, deck(x) + 2 + rnd(i) * 0.4, (rnd(i, 5) - 0.5) * 1.2), shade(main, 0.84 + rnd(i, 7) * 0.34), { of: 'tora' });
      if (i % 3 === 0) for (const s of [-1, 1]) f.add(new THREE.CylinderGeometry(0.9, 0.9, 0.5, 8).rotateZ(a).translate(x, deck(x) + 4.8, s * 30), IRON);
    });
    for (const z of [30, 0, -30]) along(f, (x) => deck(x) - 8, -290, 290, z, 10, 13, shade(main, 0.78), 20);
    for (const s of [1, -1]) along(f, (x) => deck(x) - 1.6, -L, L, s * 40.4, 3, 9, shade(main, 0.9), 22);
    // Travessas e escoras por baixo, de viga a viga.
    for (let i = 0; i < 7; i++) { const x = -240 + i * 80; beam(f, [x, deck(x) - 16.6, -36], [x, deck(x) - 16.6, 36], 7, 7, shade(main, 0.7)); }
    for (const s of [1, -1]) {
      const z = s * 38;
      for (let i = 0; i <= 12; i++) {
        const x = -290 + (580 * i) / 12, end = i === 0 || i === 12, y = deck(x), big = i % 2 === 0;
        beam(f, [x, y - 6, z], [x, y + (end ? 42 : big ? 36 : 32), z], end ? 9 : big ? 6.4 : 4.4, end ? 9 : big ? 6.4 : 4.4, shade(det, big ? 1 : 0.94));
        if (end) lathed(f, [[0, y + 42], [5.6, y + 42], [5.8, y + 44], [4, y + 45.4], [4, y + 47], [6, y + 49.4], [5.6, y + 53], [2.6, y + 56.4], [0, y + 59]], x, z, shade(IRON, 1.7), { n: 18, of: 'barro' });
        else if (big) f.box(7.6, 1.6, 7.6, x, y + 36, z, IRON);
      }
      along(f, (x) => deck(x) + 33, -290, 290, z, 6.4, 5.4, det, 24);
      along(f, (x) => deck(x) + 19, -290, 290, z, 3.4, 4, shade(det, 0.92), 24);
      along(f, (x) => deck(x) + 8, -290, 290, z, 3.4, 4, shade(det, 0.92), 24);
    }
    for (const s of [1, -1]) block(f, s * (L - 10), -26, 0, 50, 36, 100, { row: 12, len: 22, color: '#7a7066', seed: 9 + s, out: 1.2, joint: 1.2, rough: 0.24, tone: 0.36, back: 1 });
  },
  /** Levadiça de contrapeso: encontros de tijolo, o tabuado das duas folhas, os pórticos brancos, as vigas de balanço e as correntes. */
  draw(f, main, det) {
    const Y = 70, BRICK = '#a0553a', WOOD = '#8a6a46', E = L - 50;
    for (let i = 0; i < 42; i++) { const x = (i - 20.5) * 10; f.box(i === 20 ? 8.4 : 9.3, 5.4, 78 - rnd(i, 2) * 1.4, x, Y - 5.6 + rnd(i) * 0.5, 0, shade(WOOD, 0.82 + rnd(i, 6) * 0.36), { of: 'tora' }); }
    for (const z of [-26, 0, 26]) beam(f, [-E, Y - 9.6, z], [E, Y - 9.6, z], 6, 8, shade(WOOD, 0.6));
    for (const s of [1, -1]) {
      beam(f, [-E, Y - 7, s * 39], [E, Y - 7, s * 39], 5, 10, main);
      beam(f, [-E, Y + 26.5, s * 40], [E, Y + 26.5, s * 40], 5.4, 4.6, det);
      beam(f, [-E, Y + 13, s * 40], [E, Y + 13, s * 40], 3, 3.6, shade(det, 0.94));
      for (let i = 0; i <= 14; i++) { const x = -E + (2 * E * i) / 14; beam(f, [x, Y - 2, s * 40], [x, Y + 24.4, s * 40], i % 2 ? 3 : 4.6, i % 2 ? 3 : 4.6, shade(det, 0.97)); }
    }
    for (const s of [1, -1]) {
      const X = s * E;
      // Encontro: tijolo com as quinas de pedra clara e a rampa que desce ao chão.
      block(f, X, -30, 0, 100, Y + 24, 110, { row: 6.7, len: 17, color: BRICK, seed: 11 + s, out: 0.6, joint: 1, tone: 0.42, back: 1, grad: [0.72, 1.05, -30, Y] }, false);
      for (const z of [1, -1]) for (const e of [1, -1]) for (let k = 0; k < 7; k++) f.box(k % 2 ? 15 : 10, 12, k % 2 ? 10 : 15, X + e * (51.4 - (k % 2 ? 7.5 : 5)), -30 + k * 13.4, z * (56.4 - (k % 2 ? 5 : 7.5)), shade('#d8cdb6', 0.9 + rnd(k, e + z) * 0.16), { of: 'pedra' });
      wall(f, floor(X, Y - 1.4, 0), { u: [-53, 53], v: [-58, 58], row: 19, len: 26, color: '#d8cdb6', seed: 15 + s, out: 1.6, joint: 0.8, tone: 0.2, back: 1 });
      block(f, X, Y - 6, 0, 106, 5, 116, { row: 5, len: 26, color: '#d8cdb6', seed: 17 + s, out: 0.6, tone: 0.16, back: 1 }, false);
      const slopeY = (u: number) => Y + 4 - ((u - L) / 75) * (Y + 34);
      wall(f, (u, v, o) => [s * (L + u), slopeY(L + u) + o * 0.6, -v * s], { u: [0, 75], v: [-50, 50], row: 8.4, len: 17, color: shade(BRICK, 0.94), seed: 25 + s, out: 0.8, joint: 1, tone: 0.4, back: 2 });
      for (const z of [1, -1]) wall(f, (u, v, o) => [s * L + z * u, v, z * (50 + o)], { u: s * z > 0 ? [0, 75] : [-75, 0], v: [-30, Y + 4], row: 6.7, len: 17, color: BRICK, seed: 31 + z + s, out: 0.6, joint: 1, tone: 0.42, back: 8, hi: (u) => slopeY(L + Math.abs(u)), grad: [0.72, 1.05, -30, Y] });
      // Pórtico em A dos dois lados, a viga de balanço, a corrente e o contrapeso.
      const xc = s * 250, apex = Y + 140, tip: V3 = [s * 80, Y + 215, 0], tail: V3 = [s * 310, Y + 105, 0];
      for (const q of [1, -1]) {
        const z = q * 46;
        for (const d of [-1, 1]) { beam(f, [xc + d * 32, Y, z], [xc + d * 1.6, apex, z], 9.4, 9.4, shade(det, 1 - (d + 1) * 0.02)); f.box(15, 7, 15, xc + d * 32, Y, z, shade('#d8cdb6', 0.9), { of: 'pedra' }); f.box(10.6, 3, 10.6, xc + d * 27, Y + 22, z, IRON); }
        beam(f, [xc - 23, Y + 52, z], [xc + 23, Y + 52, z], 7, 7, det);
        beam(f, [tip[0], tip[1], z], [tail[0], tail[1], z], 9.4, 11, det);
        for (const t of [0.03, 0.5, 0.72, 0.97]) { const at = [0, 1].map((k) => tip[k] + (tail[k] - tip[k]) * t), a = Math.atan2(tail[1] - tip[1], tail[0] - tip[0]); f.add(new THREE.BoxGeometry(5, 12.4, 10.8).rotateZ(a).translate(at[0], at[1], z), IRON); }
        // Corrente de elos, um atravessado no outro.
        const y0 = Y + 27, y1 = tip[1] - 6, n = 24;
        for (let g = 0; g < n; g += 6) f.later(() => { for (let i = g; i < g + 6; i++) { const t = (i + 0.5) / n; f.add(new THREE.TorusGeometry(2.6, 0.75, 4, 8).scale(0.72, 1.6, 1).rotateY((i % 2) * Q).translate(tip[0], y1 + (y0 - y1) * t, z * (1 - 0.07 * t)), main, { soft: 60 }); } });
        f.box(6, 7, 6, tip[0], Y + 21, z * 0.93, IRON);
      }
      beam(f, [xc, apex + 2, -54], [xc, apex + 2, 54], 12, 11, shade(det, 1.02));
      beam(f, [xc, Y + 54, -44], [xc, Y + 54, 44], 8, 8, det);
      for (const q of [1, -1]) beam(f, [xc, apex - 26, q * 44], [xc, apex - 2, q * 22], 6, 6, shade(det, 0.96), 'tora');
      // A caixa do contrapeso: tábuas cintadas de ferro, cheia de pedra.
      for (let i = 0; i < 6; i++) f.box(22, 7, 100, tail[0], tail[1] - 46 + i * 7.3, 0, shade('#6e675c', 0.86 + rnd(i, s + 3) * 0.26), { of: 'tora' });
      for (const z of [-40, 0, 40]) f.box(24, 45, 4, tail[0], tail[1] - 46.4, z, IRON);
      for (let i = 0; i < 9; i++) f.ball(tail[0] + (rnd(i) - 0.5) * 9, tail[1] - 1, -42 + i * 10.4, 6, 3.6, 6, shade('#8d877c', 0.84 + rnd(i, 4) * 0.3), { soft: 30, of: 'pedra' });
      beam(f, [tail[0], tail[1] + 1, -52], [tail[0], tail[1] + 1, 52], 9, 9, det);
    }
  },
  /** Ponte coberta de Vermont: tábuas em pé, a treliça de ripas cruzadas por dentro, os portais claros e o telhado de tábua curta. */
  covered(f, main, det) {
    const B = 230, H = 85, W = 50, Y = 60, WHITE = '#ede8dc', IN = '#7d6650';
    for (const s of [1, -1]) block(f, s * 290, -30, 0, 70, Y + 20, 130, { row: 13, len: 24, color: '#8c8a82', seed: 3 + s, out: 1.4, joint: 1.3, rough: 0.26, tone: 0.36, back: 1, grad: [0.76, 1.05, -30, Y] });
    for (let i = 0; i < 58; i++) { const x = -B - 50 + (2 * (B + 50) * (i + 0.5)) / 58; f.box((2 * (B + 50)) / 58 - 0.9, 5, Math.abs(x) > B ? 90 : 92, x, Y - 5 + rnd(i) * 0.5, 0, shade('#6f5d4a', 0.82 + rnd(i, 5) * 0.36), { of: 'tora' }); }
    for (const z of [-44, 0, 44]) beam(f, [-B - 40, Y - 10, z], [B + 40, Y - 10, z], 9, 10, '#4f4135');
    for (const s of [1, -1]) {
      // Costado: tábuas de larguras desiguais, com a fresta comprida sob o beiral.
      const n = 46, gap0 = Y + H - 27, gap1 = Y + H - 13;
      for (let i = 0; i < n; i++) f.later(() => {
        const w = (2 * B) / n, x = -B + w * (i + 0.5), c = shade(main, 0.8 + rnd(i, s + 4) * 0.4), open = Math.abs(x) < B * 0.82;
        for (const [a, b] of open ? [[Y - 5 - rnd(i, 8) * 2, gap0], [gap1, Y + H]] : [[Y - 5 - rnd(i, 8) * 2, Y + H]]) f.box(w - 0.7, b - a, 2.6, x + (rnd(i, 2) - 0.5) * 0.3, a, s * W, c, { of: 'poste', grad: [0.8, 1.05, Y, Y + H] });
        if (i % 2 === 0) f.box(1.7, open ? gap0 - Y : H, 1.4, x + w / 2, Y, s * (W + 1.8), shade(main, 0.72), { of: 'poste' });
      });
      for (const y of [gap0 - 1, gap1 + 1]) beam(f, [-B * 0.83, y, s * (W + 1)], [B * 0.83, y, s * (W + 1)], 4.4, 3, shade(main, 0.7));
      // Treliça de Town: ripas em X, com as cavilhas, presas às longarinas.
      for (const d of [1, -1]) for (let i = 0; i < 22; i++) { const x = -B + 4 + i * 20; beam(f, [x + (d > 0 ? 0 : 38), Y + 2, s * (W - 4.6 - (d > 0 ? 0 : 2))], [x + (d > 0 ? 38 : 0), Y + H - 4, s * (W - 4.6 - (d > 0 ? 0 : 2))], 1.8, 5.4, shade(IN, 0.86 + rnd(i, d + 5) * 0.3), 'poste'); }
      for (const y of [Y + 7, Y + H - 8]) beam(f, [-B, y, s * (W - 8.6)], [B, y, s * (W - 8.6)], 3, 9, shade(IN, 0.94));
    }
    for (let i = 0; i <= 8; i++) { const x = -B + 10 + i * 55; beam(f, [x, Y + H - 2, -W], [x, Y + H - 2, W], 7, 7, shade(IN, 0.9)); for (const q of [1, -1]) beam(f, [x, Y + H - 20, q * (W - 9)], [x, Y + H - 4, q * 24], 4, 4, shade(IN, 0.84), 'tora'); }
    for (const s of [1, -1]) {
      // Portal: a boca em arco abatido na empena de tábuas brancas.
      const x = s * (B + 3);
      for (let i = 0; i < 18; i++) f.later(() => {
        const w = 108 / 18, z = -54 + w * (i + 0.5), lo = Math.abs(z) > 35 ? Y : Y + 63 + 9 * Math.sqrt(1 - (z / 36) ** 2), hi = Y + H - 2 + 36 * (1 - Math.abs(z) / 57);
        f.box(5, hi - lo, w - 0.5, x, lo, z, shade(WHITE, 0.88 + rnd(i, s + 9) * 0.16), { of: 'poste' });
      });
      for (const q of [1, -1]) { beam(f, [x + s * 3, Y, q * 36], [x + s * 3, Y + 64, q * 36], 4, 5, shade(WHITE, 1.02)); beam(f, [x + s * 3.4, Y + H - 6.4, q * 60], [x + s * 3.4, Y + H + 36.5, 0], 6, 6, shade(WHITE, 1.03), 'tora'); }
      f.later(() => f.add(sweep(Array.from({ length: 11 }, (_, i): V3 => { const z = -36 + i * 7.2; return [x + s * 3, Y + 63 + 9 * Math.sqrt(Math.max(0, 1 - (z / 36) ** 2)), z]; }), () => [2.4, 2.4], 6, 6), shade(WHITE, 1.02), { soft: 40, of: 'tora' }));
    }
    slope(f, [-B - 16, Y + H - 2, 66], [-B - 16, Y + H + 45, 0], [1, 0, 0], 2 * B + 32, det, 3, 9.4, 13);
    slope(f, [B + 16, Y + H - 2, -66], [B + 16, Y + H + 45, 0], [-1, 0, 0], 2 * B + 32, det, 9, 9.4, 13);
    beam(f, [-B - 18, Y + H + 46.6, 0], [B + 18, Y + H + 46.6, 0], 8, 4, shade(det, 0.8));
  },
};

// ---------------------------------------------------------------- porta de entrada

const WELL: EpochPiece = 'well';
/** Qual obra o tema tem nesta chave do mapa; vazio = nenhuma com forma de perto. */
function obraOf(key: string, c: C): string {
  if (key === 'bridge') return c.bridge && BRIDGES[c.bridge.style] ? `ponte:${c.bridge.style}` : '';
  const own = c.epoch?.[WELL], kit = own && (key === 'well') === !own.both ? own.kit : key === 'well' ? 'poco' : '';
  return kit in WELLS ? kit : '';
}
export const isObra = (key: string) => key === 'bridge' || key === 'well' || key === 'well:epoca';
export const hasObra = (key: string, c: C) => obraOf(key, c) !== '';
export function* obraJob(key: string, c: C): Generator<void, THREE.BufferGeometry> {
  const f = new Figure(3), id = obraOf(key, c);
  if (id.startsWith('ponte:')) BRIDGES[c.bridge!.style]!(f, ...c.bridge!.colors);
  else WELLS[id](f, c);
  const g = yield* f.steps(1);
  g.userData.lods = [{ start: 0, count: g.attributes.position.count }];
  g.computeBoundingSphere();
  return g;
}
