import * as THREE from 'three/webgpu';
import type { Ware } from '../../themes/types';
import type { V3 } from './escultura';
import { Figure, type Paint } from './figura';

// A feira a um palmo do olho (passeio na rua): bancas com a mercadoria do lugar (`ThemeDetails.wares`), barris, cestos, sacos, lenha, horta,
// vasos, tinas, medas, e o que fica solto na mata e na serraria (toras, moita de frutas, pedra, toco). Cada forma ocupa o mesmo lugar e tem a
// mesma cor da instância que a do mapa (`kits/vila.ts`, `kits/oficios.ts`, `workedGeometries` em lib.ts), no mesmo molde em MILÉSIMOS: pé na
// origem, a frente em +z. Usa a oficina das figuras (`Figure`, nível 3), então sai em fatias e vai no material delas.

/** As cores do lugar: a madeira, a pedra, e a parede e o telhado do galpão da serraria. */
export interface FeiraColors { wood: string; stone: string; wall: string; roof: string; wares?: readonly Ware[] }
type C = FeiraColors;
const PALE = '#d8bf92', STRAW = '#c9a45c', IRON = '#403a36', CREAM = '#f3eee2', EARTH = '#4d3728', LEAF = '#5c8038', CLAY = '#b5653a', BARREL = '#8a5a34', ROPE = '#a98d5c';
/** Quantas versões há de cada forma: a mercadoria, a planta e a arrumação mudam. */
const VERSIONS: Partial<Record<string, number>> = { 'prop:banca': 3, 'prop:cestos': 2, 'prop:vasos': 2, 'prop:sacos': 2, rock: 3 };

const TAU = Math.PI * 2, GOLD = 2.39996;
const tint: Paint = () => ['#ffffff', 1];
const tones = new Map<string, string>();
/** A cor mais clara ou mais escura (`k` em centésimos inteiros). */
function shade(c: string, k: number) {
  const id = c + (k = Math.round(k * 50) / 50);
  return tones.get(id) ?? tones.set(id, `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`).get(id)!;
}
/** Sorteio fixo de 0 a 1. */
const rnd = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const flat = (v: number[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));

/** Sólido de revolução em (x, z), com o perfil `[raio, altura]`; `bump` = quanto o raio muda em volta (dobra de saco, barro torto). */
function turned(prof: [number, number][], n: number, x = 0, y = 0, z = 0, bump?: (a: number, y: number) => number) {
  const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), n), p = g.attributes.position as THREE.BufferAttribute;
  if (bump) for (let i = 0; i < p.count; i++) {
    const a = p.getX(i), b = p.getZ(i), h = p.getY(i), k = 1 + bump(Math.atan2(b, a), h);
    p.setXYZ(i, a * k, h, b * k);
  }
  return g.translate(x, y, z);
}
/** Bola de fruta: 8 por 6. */
const orb = (r: number, x: number, y: number, z: number, sy = 1, n = 8) => new THREE.SphereGeometry(r, n, Math.max(4, n - 2)).scale(1, sy, 1).translate(x, y, z);
/** Aro de corda ou de vime. */
const hoop = (r: number, t: number, x: number, y: number, z: number, n = 20) => new THREE.TorusGeometry(r, t, 5, n).rotateX(Math.PI / 2).translate(x, y, z);

/** Pano ou folha: a superfície `P(u, v)` com as duas faces, o avesso um fio atrás. */
function sheet(f: Figure, nu: number, nv: number, P: (u: number, v: number) => V3, paint: Paint, back: V3 = [0, -0.25, 0]) {
  return f.later(() => {
    const v: number[] = [];
    for (const s of [0, 1]) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [P(i / nu, j / nv), P((i + 1) / nu, j / nv), P((i + 1) / nu, (j + 1) / nv), P(i / nu, (j + 1) / nv)].map((p) => p.map((c, k) => c + s * back[k]));
      for (const k of s ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) v.push(...q[k]);
    }
    f.add(flat(v), paint, { soft: 70, of: 'pano' }, 'par');
  });
}

/** Fita que nasce em `at`, sai na direção `a`, sobe e pende: folha de tulipa, de milho, talo de palha; `blunt` = de ponta redonda, em concha (repolho). */
function blade(out: number[], at: V3, a: number, len: number, w: number, rise: number, droop: number, n = 3, blunt = false) {
  const c = Math.cos(a), s = Math.sin(a), P = (t: number, e: number): V3 => {
    const half = w * (blunt ? Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)))) : Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82))) * e;
    return [at[0] + c * len * t - s * half, at[1] + rise * t - droop * t * t + Math.abs(e) * w * 0.35, at[2] + s * len * t + c * half];
  };
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
    const q = [P(i / n, 0), P((i + 1) / n, 0), P((i + 1) / n, e), P(i / n, e)];
    for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) out.push(...q[k]);
  }
}

/**
 * Folhagem miúda em volta de um miolo escuro: folhas dobradas na nervura, em espiral, cada uma com o seu giro. `tinted` = na cor da instância.
 */
function foliage(f: Figure, at: V3, r: V3, n: number, len: number, seed: number, color: string, tinted = 0) {
  f.add(new THREE.IcosahedronGeometry(1, 1).scale(r[0] * 0.8, r[1] * 0.8, r[2] * 0.8).translate(...at), shade(color, 0.42), { tint: tinted, soft: 80, of: 'folha' });
  for (let g = 0; g < 4; g++) f.later(() => {
    const v: number[] = [], N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = g; i < n; i += 4) {
      const y = 1 - ((i + 0.5) / n) * 1.7, a = i * GOLD + seed, q = Math.sqrt(Math.max(0, 1 - y * y)), k = 0.78 + rnd(i, seed) * 0.26;
      N.set(Math.cos(a) * q, y, Math.sin(a) * q);
      T.crossVectors(up, N).normalize();
      B.crossVectors(N, T);
      const w = -Math.PI / 2 + (rnd(i, seed + 3) - 0.5) * 3, L = len * (0.7 + rnd(i, seed + 5) * 0.6), c = Math.cos(w), s = Math.sin(w), lift = 0.25 + rnd(i, seed + 7) * 0.5;
      const P = (along: number, side: number, out: number): V3 => [0, 1, 2].map((m) => {
        const e = m === 0 ? 'x' : m === 1 ? 'y' : 'z';
        return at[m] + N[e] * (r[m] * k + out) + T[e] * (c * along - s * side) + B[e] * (s * along + c * side);
      }) as V3;
      const o = P(0, 0, 0), m1 = P(L * 0.45, L * 0.27, L * lift * 0.55), m2 = P(L * 0.45, -L * 0.27, L * lift * 0.55), t = P(L, 0, L * lift);
      v.push(...o, ...m1, ...t, ...o, ...t, ...m2, ...o, ...t, ...m1, ...o, ...m2, ...t);
    }
    f.add(flat(v), shade(color, [0.74, 0.9, 1.04, 1.2][g]), { tint: tinted, grad: [0.72, 1.1, at[1] - r[1], at[1] + r[1]], of: 'folha' });
  });
}

// ---------------------------------------------------------------- madeira

/** Tábuas lado a lado, do centro da base: `along` = o eixo do comprimento. */
function planks(f: Figure, n: number, w: number, h: number, d: number, x: number, y: number, z: number, color: string, along: 'x' | 'z' = 'x') {
  const step = (along === 'x' ? d : w) / n;
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * step, cut = rnd(i, x + z + 3) * 0.8, c = shade(color, 0.86 + rnd(i, y + 9) * 0.3);
    if (along === 'x') f.box(w - cut, h, step * 0.94, x + cut * 0.3, y + rnd(i, 4) * 0.12, z + o, c, { of: 'madeira' });
    else f.box(step * 0.94, h, d - cut, x + o, y + rnd(i, 4) * 0.12, z + cut * 0.3, c, { of: 'tora' });
  }
}

/** Tora de `a` a `b`: casca com nós e sulcos, a ponta serrada com os anéis. O eixo é x ou z. */
function log(f: Figure, a: V3, b: V3, r: number, bark: string, seed: number, split = false) {
  const alongX = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]), L = Math.hypot(b[0] - a[0], b[2] - a[2]), mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const n = r > 5 ? 18 : 12, m = r > 5 ? 7 : 2, turn = (g: THREE.BufferGeometry) => (alongX ? g.rotateY(Math.PI / 2) : g).translate(...mid), of = alongX ? 'madeira' : 'tora';
  const rim = (t: number, h: number) => r * (1 + (rnd(Math.round((t / TAU) * n) % n, seed + h) - 0.5) * 0.14 + Math.sin(t * 2 + seed) * 0.04) * (split && Math.sin(t - seed) > 0.2 ? 0.2 / Math.max(0.2, Math.sin(t - seed)) : 1);
  f.later(() => {
    const g = new THREE.CylinderGeometry(1, 1, L, n, m, true).rotateX(Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const t = (Math.atan2(p.getY(i), p.getX(i)) + TAU) % TAU, k = rim(t, Math.round((p.getZ(i) / L) * m));
      p.setXY(i, Math.cos(t) * k, Math.sin(t) * k);
    }
    const s = split ? shade(PALE, 0.86) : bark;
    f.add(turn(g), s, { soft: split ? 30 : 55, of, grad: [0.72, 1.1, mid[1] - r, mid[1] + r] });
  });
  // Anéis: coroas de dois tons, do cerne à casca.
  for (const e of [-1, 1]) f.later(() => {
    const k = split ? 3 : r > 5 ? 9 : 5;
    for (let i = 0; i < k; i++) {
      const v: number[] = [], at = (j: number, q: number): V3 => { const t = ((j % n) / n) * TAU, h = rim(t, (e * m) / 2 | 0) * q; return [Math.cos(t) * h, Math.sin(t) * h, e * (L / 2 + 0.02)]; };
      for (let j = 0; j < n; j++) {
        const q = [at(j, i / k), at(j, (i + 1) / k), at(j + 1, (i + 1) / k), at(j + 1, i / k)];
        for (const o of e > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) v.push(...q[o]);
      }
      f.add(turn(flat(v)), i === k - 1 && !split ? shade(bark, 0.8) : shade(PALE, i % 2 ? 0.94 : 1.12), { of });
    }
  });
}

/** Barril de aduelas com a barriga, os arcos de ferro e o tampo rebaixado; `lying` = deitado no eixo z. */
function barrel(f: Figure, x: number, y: number, z: number, r: number, h: number, lying = false, color = BARREL) {
  const n = 22, bulge = (t: number) => r * (0.86 + 0.16 * Math.sin(Math.PI * t)), put = (g: THREE.BufferGeometry) => (lying ? g.translate(0, -h / 2, 0).rotateX(Math.PI / 2) : g).translate(x, y, z);
  const stave: Paint = (a, b, c) => shade(color, 0.84 + rnd(Math.floor(((Math.atan2(lying ? b - y : c - z, a - x) + Math.PI) / TAU) * (n / 2)), 7) * 0.32);
  const of = lying ? 'tora' : 'poste', prof = Array.from({ length: 9 }, (_, i): [number, number] => [bulge(i / 8), (h * i) / 8]);
  f.add(put(turned([...prof, [bulge(1) * 0.9, h], [bulge(1) * 0.88, h - r * 0.12]], n)), stave, { soft: 40, of }, 'par');
  f.add(put(turned([[bulge(1) * 0.89, h - r * 0.12], [0, h - r * 0.12]], n)), (a, _, c) => shade(color, lying ? 0.95 : 0.9 + (Math.floor((a - x + (c - z) * 0.2) / (r * 0.36)) & 1) * 0.16), { of: 'madeira' });
  if (lying) f.add(put(turned([[0, r * 0.12], [bulge(0) * 0.89, r * 0.12], [bulge(0), 0]], n)), shade(color, 0.95), { of: 'madeira' });
  for (const t of [0.05, 0.26, 0.74, 0.95]) f.add(put(turned([[bulge(t - 0.035) * 1.01, h * (t - 0.035)], [bulge(t) * 1.05, h * (t - 0.03)], [bulge(t) * 1.05, h * (t + 0.03)], [bulge(t + 0.035) * 1.01, h * (t + 0.035)]], n)), IRON, { soft: 40 });
  if (lying) f.add(orb(r * 0.13, x, y + bulge(0.5), z), PALE);
}

/** Caixote de ripas, com o fundo escuro. */
function crate(f: Figure, x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  f.box(w - 1, 0.6, d - 1, x, y + 0.2, z, shade(color, 0.5), { of: 'madeira' });
  const n = h > 6 ? 3 : 2, s = h / n;
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
    f.box(w, s * 0.74, 0.6, x, y + i * s + 0.3, z + (e * d) / 2, shade(color, 0.85 + rnd(i + e, x) * 0.3), { of: 'madeira' });
    f.box(0.6, s * 0.74, d, x + (e * w) / 2, y + i * s + 0.3, z, shade(color, 0.85 + rnd(i + e, z) * 0.3), { of: 'tora' });
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.box(1, h, 1, x + a * (w / 2 - 0.8), y, z + b * (d / 2 - 0.8), shade(color, 0.78), { of: 'poste' });
}

/** As fiadas do vime: a cada uma, a tira passa por fora de uma vara e por dentro da seguinte. */
const ROWS = 9;
const weave = (r: number, h: number) => Array.from({ length: ROWS + 1 }, (_, i): [number, number] => [r * (0.72 + 0.28 * Math.sin((i / ROWS) * 1.5)), (h * i) / ROWS]);
const WEAVE = (h: number) => (a: number, y: number) => ((Math.round((a / TAU) * 32) + Math.round((y / h) * ROWS)) & 1 ? 0.028 : -0.014);
/** Cesto de vime: a pança trançada, a borda de corda e, com `arch`, a alça. */
function basket(f: Figure, x: number, y: number, z: number, r: number, h: number, arch = false, color = STRAW) {
  f.add(turned([[0, 0.3], ...weave(r, h), [r * 0.88, h], [r * 0.8, h * 0.5]], 32, x, y, z, WEAVE(h)), color, { soft: 24, of: 'palha', grad: [0.74, 1.08, y, y + h] });
  f.add(hoop(r, r * 0.09, x, y + h, z, 22), shade(color, 0.76), { soft: 70, of: 'palha' });
  if (arch) f.add(new THREE.TorusGeometry(r * 0.95, r * 0.08, 5, 14, Math.PI).rotateY(0.4).translate(x, y + h, z), shade(color, 0.8), { soft: 70, of: 'palha' });
}

/** Vaso, talha ou jarro de barro torneado, com a boca aberta. `lying` = deitado. */
function pot(f: Figure, x: number, y: number, z: number, s: number, prof: [number, number][], paint: Paint, lie = 0, ears = 0) {
  const put = (g: THREE.BufferGeometry) => (lie ? g.rotateZ(-1.45).rotateY(lie).translate(0, Math.max(...prof.map(([r]) => r)) * s, 0) : g).translate(x, y, z), last = prof[prof.length - 1];
  const all = [[0, prof[0][1]], ...prof, [last[0] * 0.78, last[1]], [last[0] * 0.7, last[1] * 0.82], [0, last[1] * 0.8]].map(([r, h]) => [r * s, h * s] as [number, number]);
  f.add(put(turned(all, 22)), paint, { soft: 46, of: 'barro', grad: [0.76, 1.1, y, y + last[1] * s] });
  for (let i = 0; i < ears; i++) f.add(put(new THREE.TorusGeometry(2.5 * s, 0.55 * s, 6, 10, Math.PI).rotateZ(-Math.PI / 2 - 0.25).translate(3.4 * s, last[1] * 0.82 * s, 0).rotateY(i * Math.PI)), paint, { soft: 80, of: 'barro' });
}

/** Saco de aniagem amarrado (`open` = de boca enrolada, cheio de `open`). */
function sack(f: Figure, x: number, z: number, r: number, lean: number, seed: number, open?: Paint, lie = false, cloth: Paint = tint) {
  const h = r * 2.5, put = (g: THREE.BufferGeometry) => (lie ? g.rotateZ(-1.42).scale(1, 0.78, 1).translate(-h * 0.4, r * 0.66, 0) : g.scale(1, 1, 0.86).rotateZ(lean)).translate(x, 0, z);
  const fold = (a: number, y: number) => (Math.sin(a * 3 + seed) * 0.03 + Math.sin(a * 7 + seed * 2 + y * 0.35) * 0.022) * (1 + y / h) + (y > h * 0.6 ? Math.sin(a * 11 + seed) * 0.07 * ((y / h - 0.6) / 0.4) : 0);
  const belly: [number, number][] = [[0, 0.1], [r * 0.8, 0], [r * 1.0, h * 0.1], [r * 1.06, h * 0.26], [r * 0.99, h * 0.45]];
  if (open) {
    f.add(put(turned([...belly, [r * 0.93, h * 0.58], [r * 1.02, h * 0.62], [r * 1.05, h * 0.68], [r * 0.94, h * 0.72], [r * 0.84, h * 0.66], [r * 0.8, h * 0.56]], 26, 0, 0, 0, fold)), cloth, { soft: 75, of: 'pano' });
    f.add(put(turned([[r * 0.88, h * 0.6], [r * 0.5, h * 0.7], [0, h * 0.75]], 18, 0, 0, 0, (a, y) => Math.sin(a * 5 + y) * 0.04)), open, { soft: 80, of: 'fruta' });
    for (let i = 0; i < 26; i++) { const a = i * GOLD, q = Math.sqrt(i / 26) * 0.78; f.add(put(orb(r * 0.1, Math.cos(a) * q * r, h * (0.745 - q * q * 0.13), Math.sin(a) * q * r, 0.8, 5)), open, { soft: 80 }); }
    return;
  }
  f.add(put(turned([...belly, [r * 0.84, h * 0.6], [r * 0.56, h * 0.72], [r * 0.3, h * 0.79], [r * 0.32, h * 0.83], [r * 0.52, h * 0.92], [r * 0.6, h], [r * 0.4, h * 0.95], [0, h * 0.86]], 26, 0, 0, 0, fold)), cloth, { soft: 75, of: 'pano' });
  for (const e of [0, 0.03]) f.add(put(hoop(r * 0.33, r * 0.05, 0, h * (0.795 + e), 0, 14)), ROPE, { soft: 80, of: 'palha' });
}

// ---------------------------------------------------------------- mercadoria

/** Monte de frutas num retângulo: fiadas desencontradas que diminuem para cima. */
function heap(f: Figure, x: number, y: number, z: number, w: number, d: number, r: number, layers: number, colors: Paint | string[], sy = 0.94, stem = true) {
  for (let l = 0; l < layers; l++) {
    const bx = Math.max(1, Math.round(w / (r * 2))), bz = Math.max(1, Math.round(d / (r * 2))), nx = Math.max(1, bx - l), nz = Math.max(1, bz - l), sx = (w - r) / bx, sz = (d - r) / bz;
    for (let i = 0; i < nx * nz; i++) {
      const j = i + l * 31, px = x + ((i % nx) - (nx - 1) / 2) * sx + (rnd(j, 1) - 0.5) * r * 0.5, pz = z + (Math.floor(i / nx) - (nz - 1) / 2) * sz + (rnd(j, 2) - 0.5) * r * 0.5, py = y + r * (1 + l * 1.45) + (rnd(j, 3) - 0.5) * r * 0.3;
      const c = Array.isArray(colors) ? colors[Math.floor(rnd(j, 5) * colors.length)] : colors;
      f.add(orb(r * (0.9 + rnd(j, 6) * 0.18), px, py, pz, sy), c, { soft: 80, of: 'fruta', grad: [0.66, 1.1, py - r, py + r] });
      if (stem && l === layers - 1 - (i & 1)) f.rod([px, py + r * 0.8, pz], [px + r * 0.2, py + r * 1.25, pz + r * 0.1], r * 0.09, '#5a4a30');
    }
  }
}
const SKIN = {
  maca: ['#b8322a', '#c94a34', '#a82a2e', '#c8a03c'],
  laranja: ['#e8862a', '#e2932f', '#d97a24'],
  roma: ['#a8322e', '#b84a38', '#8f2a2c'],
  caqui: ['#e0702a', '#e8843a', '#d2602a'],
  damasco: ['#e89a3a', '#eeb04a', '#dd8634'],
  cebola: ['#c08a4a', '#a8603a', '#d3a462', '#e8dcc4'],
  tamara: ['#5e3420', '#744428', '#4a2a1c'],
  manga: ['#d9762e', '#c9a03a', '#8fa040', '#c84f36'],
  melao: ['#d9c06a', '#c8b05a', '#a9ae62'],
} satisfies Partial<Record<Ware, string[]>>;
const round = (skin: keyof typeof SKIN, r: number, layers = 2, sy = 0.94, stem = true) => (f: Figure, x: number, y: number, z: number) => {
  crate(f, x, y, z, 14, 4.6, 18, PALE);
  heap(f, x, y + 1.6, z, 12.4, 16.4, r, layers, SKIN[skin], sy, stem);
};
/** Peixes em fila numa tábua, com a cauda. */
function fish(f: Figure, x: number, y: number, z: number, colors: string[], n = 5, hang = false) {
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length], put = (g: THREE.BufferGeometry) => (hang ? g.rotateZ(Math.PI / 2) : g.rotateY(-Math.PI / 2 + (rnd(i, 3) - 0.5) * 0.2)).translate(x + (i - (n - 1) / 2) * 2.7, y, z);
    f.add(put(new THREE.SphereGeometry(1, 12, 8).scale(5.4, hang ? 1.5 : 0.85, hang ? 0.7 : 1.55)), (_, b) => (hang ? c : b > y + 0.25 ? shade(c, 0.72) : shade(c, 1.2)), { soft: 80, of: 'fruta' });
    f.add(put(flat([-4.6, 0, 0, -7.6, 0.1, 1.9, -6.8, 0.1, 0, -4.6, 0, 0, -6.8, 0.1, 0, -7.6, 0.1, -1.9, -4.6, 0, 0, -6.8, 0.1, 0, -7.6, 0.1, 1.9, -4.6, 0, 0, -7.6, 0.1, -1.9, -6.8, 0.1, 0].map((v, k) => (hang && k % 3 ? (k % 3 === 1 ? 0 : v) : v)))), shade(c, 0.8));
    if (!hang) f.add(put(orb(0.24, 4, 0.55, 0.75, 1, 5)), '#1c1a1a');
  }
}
type Stall = (f: Figure, x: number, y: number, z: number, v: number) => void;
/** Cada mercadoria num palmo de balcão (14 por 18), com o balcão em `y`. */
const WARES: Record<Ware, Stall> = {
  queijo(f, x, y, z) {
    const wheel = (px: number, py: number, pz: number, r: number, h: number, c: string) => f.add(turned([[0, 0], [r * 0.9, 0], [r, h * 0.25], [r, h * 0.75], [r * 0.9, h], [0, h]], 22, px, py, pz), c, { soft: 50, of: 'fruta' });
    wheel(x - 1.6, y, z - 4, 5, 3.4, '#e2a93a'); wheel(x - 1.4, y + 3.4, z - 4.2, 4.7, 3.2, '#d99a30'); wheel(x - 1.8, y + 6.6, z - 3.8, 4.2, 2.8, '#b8392c');
    wheel(x + 3.6, y, z + 5.2, 3.3, 3, '#b8392c');
    // A peça aberta: a casca por fora, a massa clara nos cortes.
    f.add(new THREE.CylinderGeometry(4.2, 4.2, 3, 16, 1, false, 0.6, 4.6).translate(x - 3.4, y + 1.5, z + 5), '#d99a30', { soft: 40 });
    for (const a of [0.6, 5.2]) for (const s of [0, Math.PI]) f.add(new THREE.PlaneGeometry(4.2, 3).rotateY(s).translate(2.1, 0, 0).rotateY(a - Math.PI / 2).translate(x - 3.4, y + 1.5, z + 5), '#f4dc8c');
  },
  tulipa(f, x, y, z, v) {
    const ink = ['#d92b3a', '#f2c230', '#ee7fae', '#8d55d6', '#f4f0e8'];
    for (let b = 0; b < 2; b++) {
      const bx = x + (b ? 3.2 : -3.4), bz = z + (b ? 4 : -3.6), leaves: number[] = [];
      f.add(turned([[0, 0], [2.6, 0], [3.3, 6], [3, 6], [2.9, 5.2], [0, 5.2]], 16, bx, y, bz), shade('#9aa2a6', b ? 1 : 0.86), { soft: 40 });
      for (const h of [1.4, 4.6]) f.add(hoop(3, 0.16, bx, y + h, bz, 16), '#6f767a', { soft: 80 });
      for (let i = 0; i < 15; i++) {
        const a = i * GOLD, q = Math.sqrt(i / 15) * 3.6, h = 12.5 + rnd(i, b) * 2.4 - q * 0.5, top: V3 = [bx + Math.cos(a) * q, y + h, bz + Math.sin(a) * q];
        f.rod([bx + Math.cos(a) * q * 0.5, y + 5, bz + Math.sin(a) * q * 0.5], top, 0.22, '#6f9a4a');
        f.add(turned([[0, 0], [0.9, 0.3], [1.15, 1.4], [0.72, 2.7], [0.5, 2.5], [0, 1.2]], 6, ...top), ink[(b + v + (i % 7 === 3 ? 1 : 0)) % 5], { soft: 40, grad: [0.76, 1.1, top[1], top[1] + 2.7] });
        blade(leaves, [bx + Math.cos(a) * 2, y + 5, bz + Math.sin(a) * 2], a, 2.6, 0.7, 5, 1.4);
      }
      f.later(() => f.add(flat(leaves), '#7aa353', { of: 'folha' }));
    }
  },
  peixe(f, x, y, z) {
    f.box(14, 0.8, 18, x, y, z, shade(PALE, 0.8), { of: 'madeira' });
    fish(f, x, y + 1.6, z - 1, ['#8fa3ad', '#a7b4b6', '#7f929e'], 5);
    for (let i = 0; i < 7; i++) f.add(orb(1.1 + rnd(i) * 0.5, x - 5.5 + i * 1.9, y + 1.2, z + 7.6, 0.6, 6), shade(LEAF, 0.9 + rnd(i, 2) * 0.4), { of: 'folha' });
  },
  seco(f, x, y, z) {
    // Bacalhau seco: tábuas de peixe empilhadas em leque.
    for (let i = 0; i < 9; i++) f.add(new THREE.SphereGeometry(1, 10, 6).scale(1.9, 0.42, 7.4).rotateY((rnd(i, 1) - 0.5) * 0.5).translate(x + (i % 3) * 3.6 - 3.6, y + 0.7 + Math.floor(i / 3) * 1.1, z + (rnd(i, 2) - 0.5) * 2), shade('#d9cfb4', 0.86 + rnd(i, 3) * 0.26), { soft: 60, of: 'couro' });
  },
  pao(f, x, y, z) {
    basket(f, x, y, z, 7, 3.6);
    for (let i = 0; i < 9; i++) {
      const a = i * GOLD, q = i < 6 ? 3.7 : 1.6, h = y + (i < 6 ? 4 : 6.4), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q;
      f.add(new THREE.SphereGeometry(1, 12, 8).scale(3.1, 1.75, 2.2).rotateY(a * 1.7).translate(px, h, pz), shade('#c98a45', 0.82 + rnd(i, 3) * 0.34), { soft: 80, of: 'fruta', grad: [0.72, 1.14, h - 1.7, h + 1.7] });
      for (const k of [-1, 0, 1]) f.add(new THREE.BoxGeometry(0.4, 0.3, 1.9).translate(k * 1.2, 1.68 - Math.abs(k) * 0.18, 0).rotateY(a * 1.7).translate(px, h, pz), '#eed2a0');
    }
  },
  repolho(f, x, y, z) {
    for (let i = 0; i < 5; i++) cabbage(f, x + (i % 2 ? 3.4 : -3.4) * (i < 4 ? 1 : 0), y + (i === 4 ? 5.4 : 2.4), z + (i < 2 ? -4 : i < 4 ? 3.6 : 0), 2.9, i, i % 2 ? '#8fae62' : '#a9c07e');
  },
  maca: round('maca', 1.75, 3),
  laranja: round('laranja', 1.9, 3),
  roma: round('roma', 2.1, 2),
  caqui: round('caqui', 2, 2, 0.74),
  damasco: round('damasco', 1.35, 3, 0.94, false),
  cebola: round('cebola', 1.7, 2, 1.02),
  tamara: round('tamara', 1.05, 3, 0.8, false),
  especiaria(f, x, y, z) {
    ['#c8541f', '#d9a227', '#8a3a20', '#7a7a3a'].forEach((c, i) => {
      const px = x + (i % 2 ? 3.5 : -3.5), pz = z + (i < 2 ? -4.2 : 4.4);
      f.add(turned([[0, 0], [2.6, 0], [3.2, 1.6], [2.9, 1.7], [2.6, 1]], 18, px, y, pz), CLAY, { soft: 50, of: 'barro' });
      f.add(turned([[2.9, 1.5], [1.5, 3.4], [0.5, 4.8], [0, 5.1]], 18, px, y, pz, (a) => Math.sin(a * 4 + i) * 0.03), c, { soft: 80, of: 'fruta' });
    });
  },
  banana(f, x, y, z) {
    crate(f, x, y, z, 14, 3.6, 18, PALE);
    for (let b = 0; b < 3; b++) for (let i = 0; i < 9; i++) {
      const cx = x + (b - 1) * 3.8, cz = z + (b % 2 ? 2.4 : -2.6), a = (i / 8 - 0.5) * 2.2 + b, up = i % 2;
      f.limb([[cx, y + 7.4, cz, 0.35, 0.35], [cx + Math.cos(a) * 2, y + 6.6 + up, cz + Math.sin(a) * 2.4, 0.95, 0.95], [cx + Math.cos(a) * 3.6, y + 4.6 + up, cz + Math.sin(a) * 4.2, 0.9, 0.9], [cx + Math.cos(a) * 4, y + 2.9 + up, cz + Math.sin(a) * 4.7, 0.22, 0.22]], 5, i % 4 === 3 ? '#a9b13c' : '#e6bd35', { of: 'fruta' });
    }
  },
  manga: round('manga', 2.1, 2, 1.12),
  abacaxi(f, x, y, z) {
    for (let i = 0; i < 4; i++) {
      const px = x + (i % 2 ? 3.4 : -3.4), pz = z + (i < 2 ? -4 : 4), crown: number[] = [];
      f.add(turned([[0, 0], [2, 0.2], [2.7, 2], [2.7, 4.8], [2, 6.8], [0, 7.2]], 24, px, y, pz, (a, h) => Math.sin(a * 6 + Math.round(h * 0.9) * Math.PI) * 0.06), (a, b) => (Math.sin(a * 5) * Math.sin(b * 3.4) > 0 ? '#b8792c' : '#cf9a38'), { soft: 40, of: 'fruta' });
      for (let k = 0; k < 16; k++) blade(crown, [px, y + 7, pz], k * GOLD, 0.8 + (k < 9 ? 1.5 : 0.2), 0.45, 4.2 - (k < 9 ? 1.4 : 0), k < 9 ? 1 : 0, 2);
      f.later(() => f.add(flat(crown), '#6d8f45', { of: 'folha' }));
    }
  },
  milho(f, x, y, z) {
    crate(f, x, y, z, 14, 3.2, 18, PALE);
    const husk: number[] = [];
    for (let i = 0; i < 11; i++) {
      const px = x - 4.8 + (i % 6) * 1.9 + (i > 5 ? 0.9 : 0), h = y + (i > 5 ? 4.9 : 3), a = (rnd(i, 2) - 0.5) * 0.3;
      f.add(new THREE.CylinderGeometry(0.55, 1.15, 8.6, 12, 6).rotateX(Math.PI / 2).rotateY(a).translate(px, h, z + 1), (b, _, c) => (Math.sin(b * 6) * Math.sin(c * 4.4) > -0.2 ? '#e9c04a' : '#c9962f'), { soft: 70, of: 'fruta' });
      for (const e of [-0.4, 0, 0.4]) blade(husk, [px, h - 0.4, z - 2.4], -Math.PI / 2 + e + a, 5.4, 0.9, 0.6, 0.8);
    }
    f.later(() => f.add(flat(husk), '#b5bd74', { of: 'folha' }));
  },
  abobora(f, x, y, z) {
    for (const [dx, dz, r, c] of [[-2.6, -3.6, 4.6, '#d9762a'], [3.6, 3.4, 3.6, '#e08a30'], [-3.8, 5.4, 2.7, '#c9632a'], [4, -5.4, 2.6, '#d8b04a']] as const) {
      f.add(new THREE.SphereGeometry(r, 30, 10).scale(1, 0.74, 1).translate(x + dx, y + r * 0.72, z + dz), (a, _, b) => shade(c, 0.82 + 0.34 * Math.abs(Math.sin(Math.atan2(b - z - dz, a - x - dx) * 5))), { soft: 80, of: 'fruta' }, 'ponto');
      f.limb([[x + dx, y + r * 1.4, z + dz, 0.7, 0.7], [x + dx + 0.3, y + r * 1.62, z + dz, 0.45, 0.45], [x + dx + 1.1, y + r * 1.78, z + dz, 0.4, 0.4]], 5, '#7a7442');
    }
  },
  melao: round('melao', 3, 2, 0.92),
  uva(f, x, y, z) {
    basket(f, x, y, z, 7, 3.4);
    for (let b = 0; b < 9; b++) {
      const cx = x - 0.8 + Math.cos(b * GOLD) * Math.sqrt(b / 9) * 4.6, cz = z + Math.sin(b * GOLD) * Math.sqrt(b / 9) * 4.6, c = b % 3 === 1 ? '#9fae4e' : '#4a2c54';
      for (let i = 0; i < 22; i++) { const t = i / 22, a = i * GOLD, q = 2 * (1 - t * 0.8); f.add(orb(0.72, cx + Math.cos(a) * q + t * 1.8, y + 6.6 - t * 2.4 + (rnd(i, b) - 0.5), cz + Math.sin(a) * q, 1, 5), shade(c, 0.8 + rnd(i, b + 3) * 0.5), { soft: 80 }); }
      f.rod([cx, y + 6.6, cz], [cx - 0.6, y + 8.4, cz], 0.2, '#6a5a34');
    }
  },
  nabo(f, x, y, z) {
    f.box(14, 0.8, 18, x, y, z, shade(PALE, 0.8), { of: 'madeira' });
    const leaves: number[] = [];
    for (let i = 0; i < 7; i++) {
      const px = x - 4.8 + (i % 4) * 3.2 + (i > 3 ? 1.6 : 0), h = y + (i > 3 ? 4.2 : 2);
      f.limb([[px, h, z + 7.6, 0.2, 0.2], [px, h, z + 5.4, 0.9, 0.9], [px, h, z + 0.5, 1.4, 1.4], [px, h, z - 2.8, 1.3, 1.3]], 6, (_, __, c) => (c < z - 1.4 ? '#c9d3a0' : '#f1ede0'), { soft: 70, of: 'fruta' });
      for (let k = 0; k < 7; k++) blade(leaves, [px, h, z - 2.8], -Math.PI / 2 + (k - 3) * 0.24, 5.4, 0.7, 2.6, 2.2);
    }
    f.later(() => f.add(flat(leaves), '#5f8a3e', { of: 'folha' }));
  },
  louca(f, x, y, z, v) {
    const ink = v % 2 ? ['#3f6a9a', '#e6e2d6', '#4f7f84'] : ['#e6e2d6', '#7f9a94', '#3f6a9a'];
    for (const [dx, dz, s, k] of [[-3.8, -4, 1, 0], [3.6, -4.2, 0.9, 1], [-0.2, 4.4, 0.8, 2]] as const) pot(f, x + dx, y, z + dz, s, [[1.7, 0], [3, 2.4], [3.1, 4.6], [1.5, 7], [1.2, 8], [1.8, 9]], (_, b) => (Math.abs(b - y - 4.4 * s) < 0.7 ? ink[(k + 1) % 3] : ink[k]));
    for (const e of [0, 1, 2]) f.add(turned([[0, 0], [1, 0], [2.3, 1.5], [2.1, 1.5], [0, 0.4]], 16, x + 4.6, y + e * 0.75, z + 3.6), ink[1], { soft: 50, of: 'barro' });
  },
  lavanda(f, x, y, z) {
    crate(f, x, y, z, 14, 4, 18, PALE);
    for (let b = 0; b < 12; b++) {
      const px = x + (b % 3) * 4 - 4 + (b & 1) * 0.6, pz = z + Math.floor(b / 3) * 4.4 - 6.6, v: number[] = [];
      for (let i = 0; i < 16; i++) { const a = i * GOLD, q = Math.sqrt(i / 16); blade(v, [px, y + 2, pz], a, q * 1.6, 0.14, 7, 0, 1); f.add(new THREE.ConeGeometry(0.42, 3.4, 5).translate(px + Math.cos(a) * q * 1.9, y + 10 - q * 0.9, pz + Math.sin(a) * q * 1.9), shade('#8371b4', 0.8 + rnd(i, b) * 0.46), { soft: 80, of: 'folha' }); }
      f.later(() => f.add(flat(v), '#8a9a78'));
      f.add(hoop(0.95, 0.2, px, y + 5.4, pz, 10), '#c8a06a');
    }
  },
  azeite(f, x, y, z) {
    for (let i = 0; i < 6; i++) pot(f, x + (i % 2 ? 3.2 : -3.2), y, z - 5.6 + Math.floor(i / 2) * 5.6, 0.74, [[2, 0], [2.9, 2], [2.9, 5.4], [1.3, 7.8], [1.1, 9.4], [1.6, 9.8]], i % 3 ? '#8a9a4c' : '#b8763f', 0, 1);
  },
  mel(f, x, y, z) {
    for (let i = 0; i < 9; i++) {
      const l = i > 5 ? 1 : 0, px = x + (i % 3) * 4.4 - 4.4 + l * 0.6, pz = z + (l ? -1.6 : Math.floor(i / 3) * 5 - 4), py = y + l * 6;
      f.add(turned([[0, 0], [1.7, 0], [1.9, 0.7], [1.9, 3.8], [1.5, 4.5]], 14, px, py, pz), i % 4 === 2 ? '#e2b04a' : '#c07a22', { soft: 45, of: 'fruta' });
      f.add(turned([[2.1, 3.9], [1.8, 4.7], [0, 5.3]], 12, px, py, pz, (a) => Math.sin(a * 6) * 0.06), i % 2 ? '#efe6cf' : '#b8433a', { soft: 50, of: 'pano' });
    }
  },
  la(f, x, y, z) {
    const ink = ['#efe8d8', '#8a3a34', '#3f5f7a', '#c9a24a', '#6b7a58'];
    for (let i = 0; i < 8; i++) {
      const l = i > 4 ? 1 : 0, px = x + (i % 3) * 4.4 - 4.4 + l, pz = z + (Math.floor((i % 5) / 3) * 6 - 3), py = y + 2.2 + l * 3.4;
      f.add(orb(2.3, px, py, pz, 0.92, 14), ink[i % 5], { soft: 80, of: 'la' });
      for (let k = 0; k < 5; k++) f.add(new THREE.TorusGeometry(2.26, 0.2, 4, 18).rotateX(k * 0.35 + i).rotateY(i * 1.3).translate(px, py, pz), shade(ink[i % 5], 0.9 + (k % 2) * 0.2), { soft: 80, of: 'la' });
    }
  },
};

/** Pé de repolho: o miolo fechado e as folhas de fora abertas em concha. `color` nulo = a cor da instância. */
function cabbage(f: Figure, x: number, y: number, z: number, r: number, seed: number, color?: string) {
  const v: number[] = [], w: number[] = [];
  f.add(orb(r * 0.82, x, y + r * 0.1, z, 0.94, 12), color ? shade(color, 1.12) : tint, { soft: 80, of: 'folha' });
  for (let i = 0; i < 11; i++) {
    const a = i * GOLD + seed, open = i < 5 ? 0.62 : 1.05;
    blade(i % 2 ? v : w, [x + Math.cos(a) * r * 0.3, y - r * 0.72, z + Math.sin(a) * r * 0.3], a, r * open, r * 0.62, r * 1.75, r * (i < 5 ? 0.3 : 0.75), 5, true);
  }
  f.later(() => f.add(flat(v), color ? shade(color, 0.92) : '#e6e6e6', { tint: color ? 0 : 1, soft: 70, of: 'folha' }));
  f.later(() => f.add(flat(w), color ? shade(color, 0.76) : '#c6c6c6', { tint: color ? 0 : 1, soft: 70, of: 'folha' }));
}

// ---------------------------------------------------------------- as formas

/** Altura do balcão da banca. */
const TOP = 22;
function banca(f: Figure, c: C, v: number) {
  const wares = c.wares?.length ? c.wares : (['maca', 'pao', 'repolho'] as const), ware = (i: number) => WARES[wares[(v * 2 + i) % wares.length]];
  // Balcão de tábuas sobre cavaletes, com a saia de pano na cor da banca. É mais alta que a do mapa: quem anda na rua olha por baixo do toldo.
  planks(f, 5, 53, 1.3, 27, 0, TOP - 1.3, 0, shade(c.wood, 1.25));
  for (const x of [-21, 21]) for (const s of [-1, 1]) f.rod([x + s * 2, 0, s * 11], [x, TOP - 1, s * 7], 0.9, c.wood, 0.9, 5, { of: 'poste' });
  sheet(f, 40, 5, (u, t) => [-26.4 + u * 52.8, TOP - 0.1 - t * (TOP - 3.2), 13.7 + t * 1.1 + Math.sin(u * 46) * 0.75 * t], (_, y) => (y < 5 ? CREAM : ['#ffffff', 1]), [0, 0, -0.25]);
  // Esteios, travessas e o toldo listrado, com a barriga do pano e a barra em ondas.
  for (const x of [-25.4, 25.4]) {
    f.rod([x, 0, -14], [x, 66, -14], 1, c.wood, 0.85, 6, { of: 'poste' });
    f.rod([x, 0, 16.4], [x, 54, 16.4], 1, c.wood, 0.85, 6, { of: 'poste' });
    f.rod([x, 64.6, -14], [x, 53, 16.8], 0.7, c.wood, 0.7, 6, { of: 'poste' });
    f.rod([x, 46.5, 16.4], [x * 0.76, 53.2, 16.4], 0.5, c.wood);
  }
  f.rod([-26, 65, -14], [26, 65, -14], 0.8, c.wood, 0.8, 6, { of: 'madeira' });
  f.rod([-26, 53.2, 16.6], [26, 53.2, 16.6], 0.8, c.wood, 0.8, 6, { of: 'madeira' });
  const stripe: Paint = (x) => (Math.floor((x + 28) / 7) % 2 ? CREAM : ['#ffffff', 1]);
  sheet(f, 32, 9, (u, t) => [-28 + u * 56, 67.4 - t * 12.6 - Math.sin(t * Math.PI) * 1.5 * Math.sin(u * Math.PI), -16 + t * 35], stripe);
  sheet(f, 64, 2, (u, t) => [-28 + u * 56, 54.8 - t * (2.4 + 2 * Math.abs(Math.sin(u * 8 * Math.PI))), 19 + t * 0.5 + Math.sin(u * 30) * 0.3 * t], stripe, [0, 0, -0.25]);
  // A mercadoria: três no balcão, e o caixote ao lado com mais da primeira.
  [-17, 0, 17].forEach((x, i) => ware(i)(f, x, TOP, 1.5, v));
  crate(f, 37, 0, 4, 13, 8.4, 13, shade(c.wood, 1.35));
  const fruit = wares.filter((w): w is keyof typeof SKIN => w in SKIN);
  heap(f, 37, 5.6, 4, 11, 11, 2, 2, fruit.length ? SKIN[fruit[v % fruit.length]] : ['#8fae62', '#9ab86c']);
  // Réstia pendurada na travessa e a balança de pratos.
  for (let i = 0; i < 13; i++) f.add(orb(1.05, -20.6 + Math.cos(i * 2.6) * 0.8, 51.6 - i * 0.92, 16.4 + Math.sin(i * 2.6) * 0.8, 0.95, 7), i % 3 ? '#e9e0cc' : '#d8c8b0', { soft: 80, of: 'fruta' });
  const bx = 18.6, by = 46.4;
  f.rod([bx, 53, 16.4], [bx, by, 16.4], 0.16, IRON);
  f.rod([bx - 4, by + 0.2, 16.4], [bx + 4, by - 0.2, 16.4], 0.26, '#a8863e');
  for (const e of [-1, 1]) {
    const x = bx + e * 4, y = by - e * 0.2;
    for (let i = 0; i < 3; i++) f.rod([x, y, 16.4], [x + Math.cos(i * 2.1) * 1.9, y - 4.8, 16.4 + Math.sin(i * 2.1) * 1.9], 0.07, '#a8863e');
    f.add(turned([[0, -5.6], [1.5, -5.3], [2.1, -4.7], [1.9, -4.7], [0, -5.2]], 14, x, y, 16.4), '#b8954a', { soft: 50 });
  }
}

function barris(f: Figure) {
  barrel(f, -10, 0, 0, 8.6, 21);
  barrel(f, 8, 0, -8, 7.4, 17.6, false, '#7f5230');
  barrel(f, 11.4, 7.2, 12, 6.9, 18, true, '#94633a');
  for (const z of [6, 18]) for (const s of [-1, 1]) f.box(2.2, 2, 2.4, 11.4 + s * 5.2, 0, z, '#5a4030', { of: 'madeira' });
  sack(f, -12.4, 17, 6.4, 0.08, 2);
  // Caneca de madeira no tampo do maior.
  f.add(turned([[0, 0], [1.6, 0], [1.4, 3.2], [1.2, 3.2], [1.2, 1]], 12, -12, 20, 2), shade(BARREL, 1.3), { soft: 40, of: 'poste' });
}

function sidra(f: Figure) {
  barrel(f, -14, 0, -4, 8, 20.4);
  barrel(f, 1, 0, -10, 7.8, 18.2, false, '#94633a');
  crate(f, 14, 0, 8, 23, 11.4, 17, '#b08a5a');
  heap(f, 14, 7.8, 8, 20.6, 14.6, 2.3, 2, tint, 0.92);
  for (const [x, z] of [[-4, 16], [27.4, 20], [0.6, 19.2]]) f.add(orb(2.2, x, 2, z, 0.92, 10), tint, { soft: 80, of: 'fruta' }), f.rod([x, 3.8, z], [x + 0.4, 5, z], 0.18, '#5a4a30');
}

function cestos(f: Figure, _: C, v: number) {
  for (const [x, z, r] of [[-11, 2, 8.6], [8, -5, 7.4]] as const) {
    basket(f, x, 0, z, r, 9, v === 1);
    // O monte passa da borda: as cascas de fora, depois o alto.
    const q = v ? 1.25 : 1.75, rows = v ? [[14, 0.8], [10, 0.56], [6, 0.32], [1, 0]] : [[10, 0.76], [7, 0.48], [3, 0.22]];
    rows.forEach(([n, d], l) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + l * 0.4, px = x + Math.cos(a) * r * d, pz = z + Math.sin(a) * r * d, py = 8.6 + l * q * 1.15 + (rnd(i, l) - 0.5) * 0.7;
        f.add(orb(q * (0.92 + rnd(i, l + 5) * 0.2), px, py, pz, 0.95), () => [shade('#ffffff', 0.84 + rnd(i, l + x) * 0.3), 1], { soft: 80, of: 'fruta', grad: [0.7, 1.1, py - q, py + q] });
        if ((i + l) % 3 === 0 && !v) f.rod([px, py + q * 0.8, pz], [px + 0.3, py + q * 1.3, pz], 0.14, '#5a4a30');
      }
    });
  }
  // O vazio, tombado: o fundo escuro aparece pela boca.
  f.add(turned([[0, 0.2], ...weave(6.9, 9), [6.2, 9], [5.4, 4], [0, 1]], 32, 0, 0, 0, WEAVE(9)).rotateZ(1.4).translate(23, 6.7, 11), STRAW, { soft: 24, of: 'palha', grad: [0.72, 1.08, 0, 13] });
  f.add(hoop(6.7, 0.6, 0, 0, 0, 22).rotateZ(1.4).translate(14.2, 8.2, 11), shade(STRAW, 0.76), { soft: 70, of: 'palha' });
}

function sacos(f: Figure, _: C, v: number) {
  sack(f, -8.8, 0, 8.2, 0.07, 1);
  sack(f, 8.8, 1.6, 7.4, -0.06, 4, v ? '#d9bd78' : '#c9a24a');
  sack(f, -4, 15, 6.4, 0, 7, undefined, true);
  // A concha de medir enfiada no grão.
  f.rod([10.6, 14, 2.6], [14.4, 19.6, 4.6], 0.5, PALE, 0.4, 5, { of: 'poste' });
}

function lenha(f: Figure, c: C) {
  // Seis fiadas de achas entre os mourões, sob a água de telhado de tábuas.
  let k = 0;
  for (let row = 0; row < 6; row++) {
    const n = row % 2 ? 5 : 6;
    for (let i = 0; i < n; i++, k++) { const x = (i - (n - 1) / 2) * 5.7 + (rnd(k) - 0.5) * 0.6, dz = (rnd(k, 2) - 0.5) * 2.6; log(f, [x, 2.9 + row * 4.7, -15.4 + dz], [x, 2.9 + row * 4.7, 15.4 + dz], 2.8 + rnd(k, 3) * 0.3, row % 2 ? '#7d6047' : '#6c5240', k * 1.7, rnd(k, 5) > 0.42); }
  }
  for (const x of [-19, 19]) for (const z of [-12, 12]) f.box(1.9, 31.5 - z * 0.22, 1.9, x, 0, z, c.wood, { of: 'poste' });
  for (let i = 0; i < 7; i++) f.later(() => f.add(new THREE.BoxGeometry(48.6, 1, 7).translate(0, 0.5 + (i % 2) * 0.35, (i - 3) * 6.1).rotateX(0.2).translate((rnd(i, 1) - 0.5) * 1.4, 33, 0), () => [shade('#ffffff', 0.84 + rnd(i, 3) * 0.3), 1], { of: 'madeira' }));
  // O cepo com a machadinha e as lascas no chão.
  for (let i = 0; i < 16; i++) f.later(() => f.add(new THREE.BoxGeometry(1.8, 0.3, 0.7).rotateY(i * 2.1).translate((rnd(i, 7) - 0.5) * 40, 0.2, 17 + rnd(i, 8) * 7), shade(PALE, 0.8 + rnd(i, 9) * 0.4)));
}

function canteiro(f: Figure, c: C) {
  // Terra em leiras, repolho e alface na cor da horta, tomateiro no fundo e a cerquinha de ripas.
  sheet(f, 30, 24, (u, t) => { const x = -26 + u * 52, z = -18 + t * 36, edge = Math.min(1, Math.min(u, 1 - u, t, 1 - t) * 14); return [x, edge * (2.6 + Math.cos((z / 11) * TAU) * 1.3 + (rnd(Math.round(u * 30), Math.round(t * 24)) - 0.5) * 0.9), z]; }, (x, y, z) => shade(EARTH, 0.72 + y * 0.12 + rnd(Math.round(x * 2), Math.round(z * 2)) * 0.2));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) {
    const x = -18 + i * 12 + (rnd(r * 4 + i) - 0.5) * 1.6, z = -11 + r * 11, k = (r * 4 + i) % 5;
    if (k === 2) cabbage(f, x, 6.2, z, 4, i + r, '#b9cf96');
    else if (r === 0) foliage(f, [x, 9.4, z], [3.6, 6, 3.4], 110, 2.9, i, '#ffffff', 1), f.rod([x, 0, z], [x, 18, z], 0.4, c.wood);
    else cabbage(f, x, 5.6, z, 3.7 + (i % 2) * 0.5, i * 2 + r);
    if (r === 0 && k !== 2) for (let t = 0; t < 5; t++) f.add(orb(0.95, x + Math.cos(t * 2.2) * 3.7, 6.4 + t * 1.5, z + 1 + Math.sin(t * 2.2) * 3, 1, 7), t % 2 ? '#c8392c' : '#d9862e', { soft: 80, of: 'fruta' });
  }
  for (const y of [5, 10]) f.box(56, 1.3, 0.8, 0, y, -20, c.wood, { of: 'madeira' });
  for (let i = 0; i < 13; i++) f.later(() => {
    const g = new THREE.BoxGeometry(2.1, 13, 0.8, 1, 2), p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) > 1 ? 6.5 - Math.abs(p.getX(k)) * 1 : p.getY(k) > -1 ? 5.4 : -6.5);
    f.add(g.translate(-26.4 + i * 4.4, 6.6 + (rnd(i, 2) - 0.5), -19.2), shade(c.wood, 0.9 + rnd(i, 4) * 0.4), { of: 'poste' });
  });
}

/** A folha é verde em todo tema, só puxada para a cor da instância: há vaso de cor de barro no mapa, que de longe lê como flor. */
function vasos(f: Figure, _: C, v: number) {
  const prof: [number, number][] = [[3.4, 0], [4.8, 4], [5.4, 7.2], [5.7, 7.4], [5.7, 8.8]];
  ([[-13, 4, 1.12, 1], [2, -6, 0.96, 2], [14, 6, 0.86, 0]] as const).forEach(([x, z, s, kind], i) => {
    pot(f, x, 0, z, s, prof, shade(CLAY, 0.92 + i * 0.09));
    f.add(turned([[5.2 * s, 7.6 * s], [0, 8 * s]], 14, x, 0, z), EARTH);
    const y = 8.4 * s, plant = (kind + v) % 3;
    if (plant === 2) {
      // Arvoreta podada: tronco e copa.
      f.rod([x, y - 1, z], [x + 0.4, y + 6, z], 0.7, '#6a5038', 0.5, 6, { of: 'poste' });
      foliage(f, [x + 0.4, y + 9.4, z], [4.6 * s, 5.2 * s, 4.6 * s], 190, 2.2, i, LEAF, 0.3);
    } else foliage(f, [x, y + 2.8, z], [6.4 * s, 4.6 * s, 6.4 * s], 170, 2.9, i + 5, LEAF, 0.3);
    if (plant !== 1) return;
    // Flor em cachos: cada uma com cinco pétalas.
    for (let k = 0; k < 13; k++) {
      const a = k * GOLD, q = 0.15 + 0.85 * Math.sqrt(k / 13), at: V3 = [x + Math.cos(a) * 6.4 * s * q, y + 3.4 + 5.2 * s * Math.sqrt(1 - q * q * 0.86), z + Math.sin(a) * 6.4 * s * q], petals: number[] = [];
      for (let j = 0; j < 5; j++) blade(petals, at, j * (TAU / 5) + k, 1.5, 0.75, 0.6, 0.4, 2);
      f.add(flat(petals), i % 2 ? '#f0d86a' : '#e88aa8');
      f.add(orb(0.42, at[0], at[1] + 0.2, at[2], 1, 5), '#f2c84a');
    }
  });
}

function anforas(f: Figure) {
  // Esteira de junco, em faixas.
  for (let i = 0; i < 25; i++) f.box(1.9, 0.9, 34 - rnd(i) * 1.4, -24 + i * 2, 0, 0, shade('#c9b27c', i % 4 ? 0.94 + rnd(i, 2) * 0.16 : 0.74), { of: 'palha' });
  const jar: [number, number][] = [[3.4, 0], [5.8, 5], [7.9, 12], [7.4, 16.6], [4.2, 21], [3.4, 24], [4.8, 26.4]];
  pot(f, -13, 1, -4, 1.12, jar, tint, 0, 2);
  pot(f, 6, 1, -8, 0.88, jar, tint, 0, 2);
  pot(f, 2, 1, 10, 0.94, jar, tint, 0.3, 2);
  pot(f, 20, 1, 6, 0.7, [[3, 0], [5.4, 3.4], [5.2, 6.6], [3.4, 8.6], [4.2, 9.8]], tint);
}

function damascos(f: Figure, c: C) {
  for (const [x, z] of [[-22, -10], [22, -10], [-22, 10], [22, 10]]) f.rod([x, 0, z], [x * 0.96, 11.4, z * 0.94], 1.1, c.wood, 1, 5, { of: 'poste' });
  planks(f, 5, 51, 1.6, 27, 0, 11, 0, shade(c.wood, 1.2));
  for (const [t, k] of [[-12.4, 0], [12.4, 1]]) {
    f.box(22, 0.6, 22, t, 12.8, 0, STRAW, { of: 'palha' });
    for (const s of [-1, 1]) f.rod([t - 11, 13.6, s * 11], [t + 11, 13.6, s * 11], 0.7, shade(STRAW, 0.76), 0.7, 5, { of: 'madeira' }), f.rod([t + s * 11, 13.6, -11], [t + s * 11, 13.6, 11], 0.7, shade(STRAW, 0.76), 0.7, 5, { of: 'tora' });
    for (let i = 0; i < 56; i++) { const r = 1.35 + rnd(i, k) * 0.25; f.add(orb(r, t - 9 + (i % 7) * 3 + (rnd(i, 3 + k) - 0.5) * 0.9, 14 + r * 0.4, -9.2 + Math.floor(i / 7) * 2.62 + (rnd(i, 5 + k) - 0.5) * 0.8, 0.55, 7), () => [shade('#ffffff', 0.72 + rnd(i, 9 + k) * 0.42), 1], { soft: 80, of: 'fruta' }); }
  }
}

function tina(f: Figure, c: C) {
  const tub = (x: number, z: number, r: number, h: number, wall: number) => {
    f.add(turned([[0, 0.4], [r * 0.88, 0], [r, h], [r - wall, h], [r * 0.9 - wall, h * 0.3]], 24, x, 0, z), (a, _, b) => shade(c.wood, 0.95 + rnd(Math.floor(((Math.atan2(b - z, a - x) + Math.PI) / TAU) * 12), 3) * 0.5), { soft: 40, of: 'poste' }, 'par');
    for (const t of [0.22, 0.74]) f.add(turned([[r * (0.89 + 0.12 * t), h * t], [r * (0.89 + 0.12 * t) + 0.5, h * t + 0.2], [r * (0.9 + 0.12 * t) + 0.5, h * t + 1.6], [r * (0.9 + 0.12 * t), h * t + 1.8]], 24, x, 0, z), IRON, { soft: 40 });
  };
  tub(-6, 0, 13.6, 11.8, 1.1);
  f.add(turned([[12.3, 9], [6, 9.15], [0, 9.05]], 24, -6, 0, 0, (a, y) => Math.sin(a * 3 + y) * 0.002), '#7fa9ba', { soft: 80 });
  // Espuma, o pano de molho que cai pela borda e a tábua de bater.
  for (let i = 0; i < 14; i++) f.add(orb(1 + rnd(i) * 0.8, -11 + rnd(i, 2) * 8, 9.2, -5 + rnd(i, 3) * 7, 0.5, 7), '#eef4f4', { soft: 80 });
  sheet(f, 14, 12, (u, t) => { const x = -11.6 + u * 11, s = t * 19; return s < 9 ? [x + Math.sin(u * 9) * 0.3, 9.6 + s * 0.28 + Math.sin(u * 12) * 0.35, 4.6 + s * 1.1] : [x, 12.2 - (s - 9), 14.6 + Math.sin(u * 13) * 0.55 * ((s - 9) / 10)]; }, tint, [0, -0.2, -0.2]);
  for (let i = 0; i < 9; i++) f.later(() => f.add(new THREE.BoxGeometry(7, 1.1, 1.2).translate(0, i * 1.9 - 7, i % 2 ? 0.25 : 0).rotateX(-0.5).translate(-6, 13.4, -8.4), shade(PALE, i % 2 ? 0.86 : 1), { of: 'madeira' }));
  tub(16, 6, 5.6, 8, 0.7);
  f.add(turned([[4.9, 6], [0, 6.1]], 16, 16, 0, 6), '#7fa9ba');
  f.add(new THREE.TorusGeometry(5.4, 0.35, 5, 14, Math.PI).rotateY(0.5).translate(16, 7.8, 6), IRON, { soft: 80 });
}

/** Palha solta: talos finos que saem da meda. */
function stubble(f: Figure, n: number, at: (i: number) => [V3, number, number], seed: number) {
  for (let g = 0; g < 3; g++) f.later(() => {
    const v: number[] = [];
    for (let i = g; i < n; i += 3) { const [p, a, up] = at(i); blade(v, p, a + (rnd(i, seed) - 0.5) * 1.6, 3 + rnd(i, seed + 1) * 3, 0.24, up, 2.4 + rnd(i, seed + 2) * 2, 2); }
    f.add(flat(v), () => [shade('#ffffff', [0.8, 1, 1.16][g]), 1]);
  });
}

function feno(f: Figure, c: C) {
  const prof: [number, number][] = [[14, 0], [15.4, 3.4], [14.6, 9], [13.6, 15.4], [14.2, 17], [10.8, 23], [6, 29], [1.4, 34]];
  f.add(turned(prof, 26, 0, 0, 0, (a, y) => Math.sin(a * 3 + y * 0.3) * 0.035 + Math.sin(a * 13 + y * 1.9) * 0.02), tint, { soft: 60, of: 'pelo', grad: [0.66, 1.08, 0, 32] });
  const r = (y: number) => { const i = Math.max(0, prof.findIndex(([, h]) => h >= y) - 1), [a, b] = [prof[i], prof[i + 1]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); };
  stubble(f, 330, (i) => { const y = 0.8 + 31 * (i / 330), a = i * GOLD, q = r(y) * 0.97; return [[Math.cos(a) * q, y, Math.sin(a) * q], a, 1]; }, 3);
  f.rod([0, 30, 0], [0, 41, 0], 1, c.wood, 0.8, 6, { of: 'poste' });
  for (const s of [-1, 1]) f.rod([s * 9, 25.4, 9], [s * 2, 32, 2], 0.4, ROPE), f.add(orb(1.8, s * 9.6, 24, 9.6, 1, 8), '#8f8a80', { of: 'pedra' });
}

function feixes(f: Figure) {
  // Quatro feixes encostados: os talos abrem em cima da atadura, com as espigas.
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU + 0.4, foot: V3 = [Math.cos(a) * 9.5, 0, Math.sin(a) * 9.5], lean = -0.26, tie: V3 = [foot[0] + Math.cos(a) * 14 * lean, 14, foot[2] + Math.sin(a) * 14 * lean];
    for (let g = 0; g < 3; g++) f.later(() => {
      const v: number[] = [], ears: number[] = [];
      for (let i = g; i < 48; i += 3) {
        const t = i * GOLD, q = Math.sqrt(i / 48), p: V3 = [foot[0] + Math.cos(t) * q * 5.4, 0, foot[2] + Math.sin(t) * q * 5.4], w: V3 = [tie[0] + Math.cos(t) * q * 2.9, 14, tie[2] + Math.sin(t) * q * 2.9], e: V3 = [w[0] + Math.cos(t) * q * 4.6 - Math.cos(a) * 2.4, 26 + rnd(i, b) * 3, w[2] + Math.sin(t) * q * 4.6 - Math.sin(a) * 2.4];
        for (const [m, n] of [[p, w], [w, e]] as const) for (const [dx, dz] of [[0.36, 0], [0, 0.36]]) for (const s of [1, -1]) v.push(m[0] - dx * s, m[1], m[2] - dz * s, m[0] + dx * s, m[1], m[2] + dz * s, n[0], n[1], n[2]), v.push(n[0] + dx * s, n[1], n[2] + dz * s, n[0] - dx * s, n[1], n[2] - dz * s, m[0], m[1], m[2]);
        blade(ears, e, t, 1.2, 0.8, 4.2, 1.4, 2);
      }
      f.add(flat(v), () => [shade('#ffffff', [0.78, 0.96, 1.12][g]), 1], { grad: [0.72, 1.06, 0, 26] });
      f.add(flat(ears), () => [shade('#ffffff', 1.18), 1]);
    });
    for (const e of [0, 0.9]) f.add(hoop(3.3, 0.5, tie[0], 13.4 + e, tie[2], 14), '#8a6a34', { soft: 80, of: 'palha' });
  }
}

/** Serraria (`logs`): o telheiro com a serra de quadro, a pilha de toras, as tábuas em gaiola e o cepo. No lugar de `lumberGeometry`. */
function serraria(f: Figure, c: C) {
  const X = -20, Z = -66;
  for (const x of [-44, 44]) for (const z of [-30, 30]) f.box(6, 78, 6, X + x, 0, Z + z, c.wood, { of: 'poste', grad: [0.8, 1.06, 0, 78] }), f.box(9, 3.4, 9, X + x, 0, Z + z, c.stone, { of: 'pedra' }), f.rod([X + x, 60, Z + z], [X + x * 0.68, 75, Z + z], 1.7, c.wood);
  for (const z of [-30, 30]) f.box(98, 5, 5, X, 74, Z + z, c.wood, { of: 'madeira' });
  for (let i = 0; i < 9; i++) f.box(9.4, 70 - (i % 3) * 2, 2.4, X - 38.4 + i * 9.6, 2, Z - 31, shade(c.wall, 0.8 + rnd(i, 2) * 0.34), { of: 'poste' });
  // Telhado de tabuinhas, em fiadas.
  for (const s of [-1, 1]) {
    f.later(() => f.add(new THREE.BoxGeometry(112, 1.6, 56).translate(0, 0, 26).rotateX(0.71).rotateY(s < 0 ? Math.PI : 0).translate(X, 115.6, Z), shade(c.wood, 0.8), { of: 'madeira' }));
    for (let r = 0; r < 8; r++) f.later(function* () {
      for (let i = 0; i < 14; i++) {
        const w = 8, k = shade(c.roof, 0.78 + rnd(i + r * 14, s + 3) * 0.4);
        f.add(new THREE.BoxGeometry(w - 0.5, 1.5, 9).rotateX(0.09).translate(-56 + (i + 0.5) * w + (r % 2) * 0.9 - 0.4, 1.7 + rnd(i, r) * 0.5, 4 + r * 6.9).rotateX(0.71).rotateY(s < 0 ? Math.PI : 0).translate(X, 115.6, Z), k, { of: 'tora' });
        if (i % 5 === 4) yield;
      }
    });
  }
  f.rod([X - 57, 116.8, Z], [X + 57, 116.8, Z], 2, shade(c.roof, 0.7), 2, 6, { of: 'madeira' });
  for (const s of [-1, 1]) f.later(() => {
    // Empena de tábuas nos dois topos.
    for (let i = 0; i < 9; i++) { const z = -32 + i * 8, h = 35 - Math.abs(z) * 0.92; if (h > 2) f.box(2, h, 7.5, X + s * 46, 79, Z + z, shade(c.wall, 0.84 + rnd(i, s + 5) * 0.3), { of: 'poste' }); }
  });
  planks(f, 3, 74, 3.6, 18, X, 26, Z, PALE);
  for (const x of [-30, 30]) for (const z of [-6, 6]) f.rod([X + x * 1.08, 0, Z + z * 1.3], [X + x, 26, Z + z], 1.7, c.wood, 1.7, 5, { of: 'poste' });
  for (const s of [-1, 1]) f.box(3.6, 54, 3.6, X + 4, 18, Z + s * 14.5, shade(PALE, 0.86), { of: 'poste' });
  for (const y of [18.5, 69]) f.box(4.4, 3.6, 32.6, X + 4, y, Z, shade(PALE, 0.86), { of: 'tora' });
  f.later(() => {
    // A lâmina, com os dentes para a tora.
    const v: number[] = [];
    for (let i = 0; i < 17; i++) for (const s of [-0.6, 0.6]) { const y = 22 + i * 2.75; for (const o of s > 0 ? [0, 1, 2] : [0, 2, 1]) v.push(...[[X + 4 + s, y, Z + 7.6], [X + 4 + s, y + 1.3, Z + 9.8], [X + 4 + s, y + 2.75, Z + 7.6]][o]); }
    f.add(new THREE.BoxGeometry(1.3, 47, 7.2).translate(X + 4, 45.5, Z + 4), '#b4babd').add(flat(v), '#b4babd');
  });
  log(f, [X - 34, 37.8, Z + 4], [X + 30, 37.8, Z + 4], 8.2, c.wood, 3);
  let k = 0;
  for (const [y, z, dx, r] of [[9.6, 4, 3, 9.5], [9.3, 23.5, -4, 9.2], [9.9, 43, 1, 9.8], [25.7, 13.8, -2, 9.2], [25.5, 33.4, 4, 9]]) log(f, [-48 + dx, y, z], [40 + dx, y, z], r, c.wood, 11 + k++ * 3);
  for (let i = 0; i < 5; i++) for (const s of [-1, 0, 1]) f.box(...((i % 2 ? [32, 3, 7] : [7, 3, 32]) as [number, number, number]), 62 + (i % 2 ? 0 : s * 11), i * 3.4, -50 + (i % 2 ? s * 11 : 0), shade(PALE, 0.86 + rnd(i, s) * 0.26), { of: i % 2 ? 'madeira' : 'tora' });
  stump(f, 68, 36, 15, 20, c.wood);
  // O machado cravado no cepo.
  f.rod([70, 22, 36], [85, 44.5, 30], 1.4, '#a07a4e', 1.1, 6, { of: 'poste' });
  f.later(() => f.add(new THREE.CylinderGeometry(1.6, 0.35, 10, 4, 1).scale(1, 1, 2.2).rotateZ(-0.55).translate(68.6, 21.4, 36), '#9aa2a8'));
  // Serragem ao pé da serra e lascas em volta do cepo.
  f.add(turned([[15, 0], [9, 2.4], [0, 4.6]], 18, X + 10, 0.1, Z + 8, (a) => Math.sin(a * 5) * 0.09), '#dcc28e', { soft: 80, of: 'barro' });
  for (let i = 0; i < 22; i++) f.later(() => { const a = i * GOLD, q = 17 + rnd(i) * 14; f.add(new THREE.BoxGeometry(4, 0.7, 1.6).rotateY(i).translate(68 + Math.cos(a) * q, 0.5, 36 + Math.sin(a) * q), shade(PALE, 0.8 + rnd(i, 2) * 0.4)); });
}

/** Toco: raízes no pé, a casca com sulcos e os anéis no corte. */
function stump(f: Figure, x: number, z: number, r: number, h: number, bark: string) {
  f.add(turned([[r * 1.5, -1], [r * 1.18, h * 0.16], [r * 0.99, h * 0.45], [r * 0.95, h]], 24, x, 0, z, (a, y) => Math.max(0, Math.sin(a * 5 + 1)) * 0.13 * Math.max(0, 1 - y / (h * 0.6)) + (rnd(Math.round(a * 4), 3) - 0.5) * 0.06), bark, { soft: 55, of: 'poste', grad: [0.7, 1.05, 0, h] });
  for (let i = 0; i < 9; i++) f.add(turned([[(r * 0.96 * (i + 1)) / 9, h], [(r * 0.96 * i) / 9, h + 0.05]], 24, x, 0, z), i === 8 ? shade(bark, 0.8) : shade(PALE, i % 2 ? 0.92 : 1.12), { of: 'barro' });
}

const FORMS: Record<string, (f: Figure, c: C, v: number) => void> = {
  'prop:banca': banca, 'prop:barris': barris, 'prop:sidra': sidra, 'prop:cestos': cestos, 'prop:sacos': sacos, 'prop:lenha': lenha, 'prop:canteiro': canteiro, 'prop:vasos': vasos, 'prop:anforas': anforas,
  'prop:damascos': damascos, 'prop:tina': tina, 'prop:feno': feno, 'prop:feixes': feixes,
  logs: serraria,
  woodpile(f, c) {
    for (let i = 0; i < 5; i++) { const row = i < 3 ? 0 : 1, z = row ? (i - 3.5) * 19 : (i - 1) * 19, dx = (rnd(i) - 0.5) * 7; log(f, [-1 + dx, 9.2 + row * 16.2, z], [81 + dx, 9.2 + row * 16.2, z], 9.2, c.wood, i * 5 + 2); }
    for (const x of [14, 66]) for (const s of [-1, 1]) f.box(5, 7, 4, x, 0, s * 31, shade(c.wood, 1.3), { of: 'madeira' });
  },
  stump(f, c) {
    stump(f, 0, 0, 19, 16, c.wood);
    log(f, [15, 12.6, 30], [116, 12.6, 30], 12, c.wood, 5);
  },
  berry(f, c) {
    // Três ramadas de folha miúda, com as frutas na cor da instância penduradas por fora.
    for (const [x, y, z, r, n] of [[-8, 34, -4, 34, 620], [22, 26, 12, 25, 380], [-20, 22, 20, 22, 320]]) foliage(f, [x, y, z], [r, r * 0.82, r], n, 8.4, r, '#567a3c');
    for (let i = 0; i < 54; i++) {
      const [x, y, z, r] = [[-8, 34, -4, 35], [22, 26, 12, 26], [-20, 22, 20, 23]][i % 3], t = 0.94 - (i / 54) * 1.05, a = i * GOLD, q = Math.sqrt(1 - t * t), at: V3 = [x + Math.cos(a) * q * r, y + t * r * 0.82, z + Math.sin(a) * q * r];
      for (let k = 0; k < 3; k++) f.add(orb(2.7, at[0] + Math.cos(k * 2.1) * 2.4, at[1] - k * 1.6, at[2] + Math.sin(k * 2.1) * 2.4, 1, 6), tint, { soft: 80, of: 'fruta' });
    }
    for (let i = 0; i < 6; i++) f.rod([Math.cos(i) * 5, -4, Math.sin(i) * 5], [Math.cos(i) * 20, 26, Math.sin(i) * 20], 2.2, c.wood, 1, 5, { of: 'poste' });
  },
  rock(f, _, v) {
    // Pedra de campo: lascada em planos largos e gasta nas quinas, com lascas ao pé.
    const stone = (r: number, x: number, z: number, seed: number) => f.later(() => {
      const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position as THREE.BufferAttribute, cuts = Array.from({ length: 15 }, (_, i): [THREE.Vector3, number] => [new THREE.Vector3(rnd(i, seed) - 0.5, rnd(i, seed + 1) * 0.9 - 0.25, rnd(i, seed + 2) - 0.5).normalize(), 0.6 + rnd(i, seed + 3) * 0.24]), d = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        d.fromBufferAttribute(p, i);
        let k = 1;
        for (const [n, h] of cuts) { const c = d.dot(n); if (c > 0.05) k = Math.min(k, h / c); }
        k += Math.sin(d.x * 9 + seed) * Math.sin(d.y * 11) * Math.sin(d.z * 10) * 0.03;
        p.setXYZ(i, d.x * k * r * 1.1 + x, d.y * k * r * 0.66 + r * 0.3, d.z * k * r + z);
      }
      f.add(g, tint, { soft: 20, of: 'pedra', grad: [0.68, 1.08, 0, r * 0.8] });
    });
    stone(42, 0, 0, v * 7 + 1);
    if (v !== 1) stone(14, 40, 18, v * 5 + 9);
    stone(9, -34, 30, v * 3 + 20);
  },
};
/** Ampliação do molde do mapa: os enfeites vão a 2 (`PROP_SCALE`, kits/vila.ts). */
const scaleOf = (key: string) => (key.startsWith('prop:') ? 2 : 1);

export const hasStreetForm = (key: string) => Object.hasOwn(FORMS, key);
/** A forma de perto de `key`, em fatias; `version` escolhe a arrumação (`VERSIONS`). */
export function* feiraJob(key: string, colors: FeiraColors, version = 0): Generator<void, THREE.BufferGeometry> {
  const f = new Figure(3);
  FORMS[key](f, colors, version);
  const g = yield* f.steps(scaleOf(key));
  g.userData.lods = [{ start: 0, count: g.attributes.position.count }];
  g.computeBoundingSphere();
  return g;
}
/** Qual das arrumações cabe ao objeto que está em (x, z). */
export function versionAt(key: string, x: number, z: number) {
  return Math.floor(rnd(x * 7.31, z) * (VERSIONS[key] ?? 1));
}
/** Todas as formas, com cada arrumação. */
export const STREET_THINGS = Object.keys(FORMS).map((key): [string, number] => [key, VERSIONS[key] ?? 1]);
