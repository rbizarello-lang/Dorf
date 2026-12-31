import * as THREE from 'three/webgpu';
import type { Beast, Bird, P5 } from './bichos';
import type { V3 } from './escultura';
import { type Figure, type Paint, rounded } from './figura';
import { type Malha, Pele, ramp } from './pele';

// Bichos a um palmo do olho, no passeio na rua (nível 3 de `kits/figura.ts`). As medidas são as mesmas de `bichos.ts`; aqui tronco, pescoço e
// patas são uma pele só (`kits/pele.ts`), com ombro, garupa, joelho e jarrete, e por cima vão olho, orelha em concha, narina, casco e pena.

const COAT: [string, number] = ['#ffffff', 1], DARK = '#2c2522', HOOF = '#3b3029';
const ask = (p: Paint | undefined, x: number, y: number, z: number) => (p === undefined ? COAT : typeof p === 'string' ? p : p(x, y, z));
export const darker = (c: string | [string, number], k: number): [string, number] => {
  const [hex, tint] = typeof c === 'string' ? [c, 0] : c;
  return [`#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`, tint];
};

/** Até onde a pele chega, para o lado, na altura e no comprimento do olho: ele assenta nela, e não onde a miniatura o pintava. */
export function skinAt(geo: THREE.BufferGeometry, [x, y, z]: V3, cell: number) {
  const p = geo.attributes.position.array;
  let best = 0, sum = 0;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i + 2] < 0) continue;
    const w = Math.exp(-((p[i] - x) ** 2 + (p[i + 1] - y) ** 2) / (cell * cell * 0.7));
    best += p[i + 2] * w;
    sum += w;
  }
  return sum > 0.2 ? best / sum : z;
}

/** Olho redondo na pele: a esfera escura, o brilho e a pálpebra de cima. */
export function eye(f: Figure, [x, y, z]: V3, r: number, lid: Paint, droop = 0.4) {
  for (const s of [1, -1]) {
    f.add(new THREE.SphereGeometry(r, 9, 7).scale(1, 0.95, 0.75).translate(x, y, z * s), '#1c120c', { soft: 80, of: 'couro' });
    f.add(new THREE.SphereGeometry(r * 0.24, 5, 4).translate(x + r * 0.3, y + r * 0.42, (z + r * 0.62) * s), '#ffffff', {}, 'face');
    f.add(new THREE.SphereGeometry(r * 1.14, 9, 4, 0, Math.PI * 2, 0, Math.PI * droop).scale(1.08, 1, 0.78).rotateX(s * 0.35).translate(x, y + r * 0.02, z * s), lid, { soft: 80, tint: 1 });
  }
}

/** Orelha em concha: a de fora na cor do pelo, a de dentro rosada, com a borda que se fecha na raiz. */
function ears(f: Figure, [r, t, w]: Beast['ear'], paint: Paint | undefined) {
  for (const s of [1, -1]) {
    const R = new THREE.Vector3(r[0], r[1], r[2] * s), T = new THREE.Vector3(t[0], t[1], t[2] * s), dir = T.clone().sub(R), len = dir.length();
    dir.normalize();
    // A boca da concha olha para a frente e para o lado.
    const face = new THREE.Vector3(0.75, 0.15, s * 0.65).addScaledVector(dir, -new THREE.Vector3(0.75, 0.15, s * 0.65).dot(dir)).normalize(), side = dir.clone().cross(face);
    const out: number[] = [], inn: number[] = [], rows = 7, cols = 6;
    const P = (i: number, j: number, k: number): V3 => {
      const u = i / rows, v = (j / cols) * 2 - 1, wide = w * 1.25 * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.86)) ** 0.8, cup = wide * 0.75 * (v * v - 0.6);
      const q = R.clone().addScaledVector(dir, u * len * 1.04).addScaledVector(side, v * wide).addScaledVector(face, cup + k);
      return [q.x, q.y, q.z];
    };
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const q = (k: number) => [P(i, j, k), P(i, j + 1, k), P(i + 1, j + 1, k), P(i + 1, j, k)];
      const [a, b, c, d] = q(0), [e, g, h, l] = q(0.22);
      out.push(...a, ...c, ...b, ...a, ...d, ...c);
      inn.push(...e, ...g, ...h, ...e, ...h, ...l);
    }
    for (const [v, c] of [[out, paint ?? (() => COAT)], [inn, (x: number, y: number, z: number) => { const o = ask(paint, x, y, z); return typeof o === 'string' ? o : (['#e3b8a4', 0.45] as [string, number]); }]] as [number[], Paint][]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      f.add(g, c, { soft: 80, tint: 1, of: 'pelo' });
    }
  }
}

/** Casco ou pata, com o pé em (x, z). */
function hoof(f: Figure, b: Beast, x: number, z: number, r: number) {
  const c = b.hoof ?? HOOF, kind = b.foot ?? 'fendido';
  if (kind === 'dedos') {
    for (let i = 0; i < 4; i++) f.ball(x + r * (1.25 + (i % 3 ? 0.35 : 0)), r * 0.55, z + (i - 1.5) * r * 0.62, r * 0.85, r * 0.6, r * 0.42, b.legPaint && typeof b.legPaint === 'function' ? b.legPaint : c, { soft: 80, tint: 1, of: 'pelo' });
    return;
  }
  for (const k of kind === 'inteiro' ? [0] : [1, -1]) {
    const w = kind === 'inteiro' ? r * 1.3 : r * 0.72, o = k * r * 0.72;
    f.limb([[x - r * 0.1, 3.4, z + o * 0.8, w * 0.9, r * 1.05], [x + r * 0.25, 1.6, z + o, w * 1.05, r * 1.4], [x + r * 0.45, 0, z + o * 1.05, w * 1.15, r * 1.65]], 5, c, { soft: 60, of: 'couro' });
  }
}

export function fourLegsNear(f: Figure, b: Beast) {
  const was = f.stuff, [px, py] = b.neck[0], [fx, bx, top, dz] = b.legs, [r0, r1, r2] = b.leg, last = b.neck.length - 1, tip = b.neck[last], brow = b.neck[last - 1];
  f.stuff = 'pelo';
  const long = b.trunk[b.trunk.length - 1][0] - b.trunk[0][0], cell = Math.min(1.8, Math.max(1.15, long / 30));
  // Grupos: 0 tronco, 1 pescoço e cabeça, 2 a 5 as patas (dianteiras 2 e 3).
  const p = new Pele();
  p.path(rounded(b.trunk.map(([x, y0, y1, w]) => [x, (y0 + y1) / 2, 0, w, (y1 - y0) / 2]), 2), 0, 1);
  p.path(rounded(b.neck.map((q) => [...q]), 2), 1, 5);
  // Focinho cheio, queixada e a testa por cima do olho.
  p.path([[tip[0] + tip[3] * 0.35, tip[1] - tip[4] * 0.12, 0, tip[3] * 0.82, tip[4] * 0.8]], 1, 1.4);
  p.path([[brow[0] - brow[3] * 0.1, brow[1] - brow[4] * 0.42, 0, brow[3] * 0.92, brow[4] * 0.72], [(brow[0] + tip[0]) / 2, (brow[1] + tip[1]) / 2 - tip[4] * 0.5, 0, tip[3] * 0.7, tip[4] * 0.62]], 1, 1.6);
  for (const s of [1, -1]) p.path([[b.eye[0] + 0.4, b.eye[1] + brow[4] * 0.3, b.eye[2] * 0.8 * s, brow[3] * 0.3, brow[4] * 0.24]], 1, 1.2);
  const flank = b.trunk.find(([x]) => x >= fx - 2) ?? b.trunk[b.trunk.length - 1], rump = b.trunk.find(([x]) => x >= bx - 2) ?? b.trunk[0];
  [1, -1].forEach((s, i) => {
    const z = s * dz;
    // Espádua e coxa: a massa que se vê por baixo do pelo.
    p.path([[fx + r0 * 0.5, top * 1.05, z * 0.86, r0 * 0.95, r0 * 1.5], [fx - r0 * 0.5, (flank[1] + flank[2] * 1.6) / 2.6, z * 0.72, flank[3] * 0.36, (flank[2] - flank[1]) * 0.3]], 0, 4);
    p.path([[bx + r0 * 0.9, top * 1.02, z * 0.88, r0 * 1.05, r0 * 1.75], [bx - r0 * 0.3, (rump[1] + rump[2] * 1.5) / 2.5, z * 0.72, rump[3] * 0.42, (rump[2] - rump[1]) * 0.32]], 0, 4);
    p.path(rounded([[fx, top * 1.02, z * 0.9, r0 * 0.9, r0 * 1.25], [fx + 0.2, top * 0.74, z * 0.97, r0 * 0.68, r0 * 0.8], [fx + 0.5, top * 0.49, z, r1 * 1.02, r1 * 1.14], [fx, top * 0.32, z, r2 * 0.86, r2 * 0.94], [fx - 0.1, top * 0.15, z, r2 * 1.12, r2 * 1.2], [fx + 0.7, 2.6, z, r2 * 0.98, r2 * 1.05]], 2), 2 + i, 3.2);
    const back = -r0 * 0.75;
    p.path(rounded([[bx + 1.2, top * 1.02, z * 0.9, r0 * 0.95, r0 * 1.6], [bx + 1.4, top * 0.74, z * 0.97, r0 * 0.74, r0 * 1.02], [bx + back * 1.15, top * 0.49, z, r1 * 0.94, r1 * 1.28], [bx + back * 0.85, top * 0.3, z, r2 * 0.86, r2 * 0.98], [bx + back * 0.4, top * 0.14, z, r2 * 1.12, r2 * 1.2], [bx + 0.5, 2.6, z, r2 * 0.98, r2 * 1.05]], 2), 4 + i, 3.2);
  });
  if (b.hump) p.path(b.hump, 0, 5);
  const wool = b.wool ?? 0;
  let body!: Malha;
  f.later(function* () { body = yield* p.mesh(cell, wool ? (x, y, z, g) => (g === 0 || (g === 1 && x < brow[0] - brow[3] * 1.4) ? wool * (0.35 + 0.65 * Math.sin(x * 0.95 + Math.sin(z * 0.8) * 1.4) * Math.sin(y * 0.9 + Math.sin(x * 0.7) * 1.3) * Math.cos(z * 0.85 + y * 0.3)) : 0) : undefined); });
  // Quanto a cabeça gira para o focinho chegar ao chão (a mesma conta do nível de perto).
  const dx = tip[0] - px, dy = tip[1] - tip[4] - py;
  let a = 0;
  // Com o joelho reto o alce não chega ao chão: além disto a cabeça passaria por entre as patas.
  while (a < 1.35 && py + dy * Math.cos(a) - dx * Math.sin(a) > (b.reach ?? 1)) a += 0.02;
  const cut = (brow[0] + tip[0]) / 2 - 0.4, second = b.neck[1], nx = second[0] - px, ny = second[1] - py, nn = nx * nx + ny * ny || 1;
  const muzzle = b.muzzle ?? DARK;
  const paint = (x: number, y: number, z: number, g: number) => {
    if (g > 1) return ask(y < top * 0.92 ? b.legPaint : b.coat, x, y, z);
    if (g === 1 && x > cut && y < brow[1] + brow[4]) return typeof muzzle === 'string' ? muzzle : muzzle(x, y, z);
    return ask(b.coat, x, y, z);
  };
  f.skin(() => body, paint, (x, y, g) => {
    if (g > 1) {
      const front = g < 4, s = g % 2 ? -1 : 1;
      // O peso entra devagar abaixo do quadril: a pele do ombro acompanha a pata sem rasgar.
      return [front ? fx : bx, top, 0, (front ? s : -s) * ramp(top * 1.12, top * 0.72, y)];
    }
    if (g === 1) return [px, py, (a / 1.12) * ramp(0.15, 1.15, ((x - px) * nx + (y - py) * ny) / nn), 0];
    return [0, 0, 0, 0];
  }, (g) => (wool && g === 0 ? 'la' : 'pelo'), (y) => 0.84 + 0.2 * ramp(b.trunk[1][1] - 2, b.trunk[1][2], y));
  for (const s of [1, -1]) for (const front of [true, false]) f.at(front ? fx : bx, top, 0, front ? s : -s, () => hoof(f, b, front ? fx + 0.7 : bx + 0.5, s * dz, r2));
  f.limb(b.tail, 5, b.tailPaint ?? (() => COAT), { soft: 80, tint: 1 });
  b.extra?.(f);
  f.at(px, py, a / 1.12, 0, () => {
    ears(f, b.ear, b.earPaint ?? undefined);
    const r = Math.max(0.85, brow[4] * 0.21);
    f.later(() => eye(f, [b.eye[0], b.eye[1], skinAt(body.geo, b.eye, cell) - r * 0.3], r, (x, y, z) => darker(ask(b.coat, x, y, z), 0.8)));
    // Narinas e a linha da boca.
    for (const s of [1, -1]) f.ball(tip[0] + tip[3] * 0.92, tip[1] + tip[4] * 0.12, s * tip[3] * 0.46, tip[3] * 0.2, tip[4] * 0.17, tip[3] * 0.15, '#1d1311');
    const lip = (k: number): P5 => { const t = k * 1.25, c = Math.cos(t), z = Math.sin(t); return [tip[0] + tip[3] * (0.12 + 1.02 * c), tip[1] - tip[4] * 0.44, z * tip[3] * 0.84, 0.16, 0.13]; };
    f.limb([lip(-1.15), lip(-0.6), lip(0), lip(0.6), lip(1.15)], 3, '#2a1a17');
    b.crown?.(f);
  });
  f.stuff = was;
}

// ---------------------------------------------------------------- aves

/** Pena: lâmina de ponta redonda, da raiz `p` na direção `d`, com a largura no sentido `w`. */
function feather(f: Figure, p: THREE.Vector3, d: THREE.Vector3, w: THREE.Vector3, len: number, half: number, paint: Paint) {
  const at = (u: number, v: number): V3 => { const q = p.clone().addScaledVector(d, len * u).addScaledVector(w, half * v); return [q.x, q.y, q.z]; };
  f.leaf([at(0, -0.4), at(0.45, -1), at(0.85, -0.72), at(1, 0), at(0.85, 0.72), at(0.45, 1), at(0, 0.4)], paint, { tint: 1, of: 'pena' });
}

export function birdNear(f: Figure, b: Bird) {
  const was = f.stuff, [px, py] = b.neck[0], last = b.neck[b.neck.length - 1], tip = b.bill[1], mid = b.body[Math.floor(b.body.length / 2)], front = b.body[b.body.length - 1], back = b.body[0];
  f.stuff = 'pena';
  const long = front[0] - back[0], cell = Math.min(1.4, Math.max(0.75, long / 26)), thigh = b.legs;
  const p = new Pele();
  p.path(rounded(b.body.map(([x, y, w, h]) => [x, y, 0, w, h]), 2), 0, 1);
  p.path(rounded(b.neck.map((q) => [...q]), 2), 1, 3);
  if (thigh) for (const s of [1, -1]) p.path([[mid[0] + 1, mid[1] - mid[3] * 0.45, s * thigh[1], mid[2] * 0.4, mid[3] * 0.42], [mid[0] + 0.6, thigh[0] * 0.86, s * thigh[1], thigh[2] * 1.7, thigh[2] * 1.9]], 0, 1.6);
  let body!: Malha;
  f.later(function* () { body = yield* p.mesh(cell); });
  let a = 0;
  while (a < 2.2 && py + (tip[1] - py) * Math.cos(a) - (tip[0] - px) * Math.sin(a) > (b.reach ?? 5)) a += 0.02;
  const second = b.neck[1], nx = second[0] - px, ny = second[1] - py, nn = nx * nx + ny * ny || 1;
  f.skin(() => body, (x, y, z, g) => ask(g === 1 ? b.head ?? b.coat : b.coat, x, y, z), (x, y, g) => (g === 1 ? [px, py, (a / 1.12) * ramp(0, 1.1, ((x - px) * nx + (y - py) * ny) / nn), 0] : [0, 0, 0, 0]), () => 'pena', (y) => 0.82 + 0.22 * ramp(mid[1] - mid[3], mid[1] + mid[3], y));
  // Asa fechada: coberteiras por cima, rêmiges compridas embaixo, cada fila cobrindo a raiz da de trás.
  const wing = b.wing ?? (() => COAT);
  for (const s of [1, -1]) {
    const surf = (x: number, h: number) => { const t = (x - mid[0]) / (long * 0.56); return new THREE.Vector3(x, mid[1] + mid[3] * h, s * (mid[2] + 0.35) * Math.sqrt(Math.max(0.05, 1 - h * h * 0.8)) * Math.sqrt(Math.max(0.12, 1 - t * t * 0.8))); };
    for (const [n, x0, x1, h, len, half, out] of [[7, -0.12, 0.16, 0.12, 0.5, 0.12, 0.1], [7, -0.1, 0.24, 0.34, 0.34, 0.12, 0.35], [6, 0.02, 0.3, 0.5, 0.22, 0.11, 0.6]] as const) for (let i = 0; i < n; i++) {
      const t = i / (n - 1), root = surf(mid[0] + long * (x1 + (x0 - x1) * t), h + (0.5 - t) * -0.35);
      root.z += s * out * cell * 0.8;
      const to = new THREE.Vector3(-1, -0.1 - (1 - t) * 0.28, -s * 0.12).normalize();
      const shadeOf: Paint = (x, y, z) => darker(ask(wing, x, y, z), 0.84 + ((i * 7) % 5) * 0.05);
      feather(f, root, to, new THREE.Vector3(0.1, 1, -s * 0.5).normalize(), long * len, long * half * 0.62, shadeOf);
    }
  }
  if (b.tail) {
    // O leque: a forma do mapa vira penas, da raiz ao contorno dela.
    const root = new THREE.Vector3(back[0] + long * 0.12, back[1] + back[3] * 0.3, 0), far = b.tail.map((q) => new THREE.Vector3(...q)).filter((q) => q.x < back[0]);
    const lone = far.every((q) => Math.abs(q.z) < 0.1);
    const ends = lone ? far.flatMap((q) => [1, -1].map((s) => q.clone().add(new THREE.Vector3(0, 0, s * long * 0.07)))) : far;
    const pick = [...ends, ...ends.slice(1).map((q, i) => q.clone().add(ends[i]).multiplyScalar(0.5))];
    pick.forEach((end, i) => {
      const d = end.clone().sub(root), len = d.length();
      d.normalize();
      const w = lone ? new THREE.Vector3(-d.y, d.x, 0.25).normalize() : new THREE.Vector3(0, 0.12, 1);
      feather(f, root.clone().add(new THREE.Vector3(0, i * 0.12, 0)), d, w, len * 1.04, long * 0.11, (x, y, z) => darker(ask(b.tailPaint, x, y, z), 0.82 + (i % 3) * 0.09));
    });
  }
  if (b.legs) {
    const [top, dz, r, foot] = b.legs, c = b.legPaint ?? '#4a4238', x = mid[0] + 1;
    for (const s of [1, -1]) f.at(x, top, 0, s, () => {
      f.limb([[x - 0.3, top * 0.9, s * dz, r * 1.35, r * 1.4], [x - 1, top * 0.5, s * dz, r * 1.1, r * 1.2], [x + 0.2, 1.1, s * dz, r * 0.85, r * 0.9]], 4, c, { of: 'couro' });
      for (const k of [-1, 0, 1, 2]) {
        const ahead = k < 2, l = (ahead ? (k ? 3.7 : 4.6) : -2) * foot, side = ahead ? k * 1.9 * foot : 0;
        f.limb([[x + 0.2, 0.9, s * dz, r * 0.7, r * 0.6], [x + 0.2 + l * 0.55, 0.65, s * dz + side * 0.6, r * 0.6, r * 0.5], [x + 0.2 + l, 0.3, s * dz + side, r * 0.25, r * 0.25]], 3, c, { of: 'couro' });
      }
    });
  }
  f.at(px, py, a / 1.12, 0, () => {
    const [q, t, w] = b.bill, m: V3 = [(q[0] + t[0]) / 2 + 0.6, (q[1] + t[1]) / 2 + (t[1] < q[1] - 5 ? 1.8 : 0), 0];
    f.limb([[q[0] - last[3] * 0.3, q[1], 0, w * 1.05, w], [m[0], m[1] + w * 0.15, 0, w * 0.75, w * 0.6], [t[0], t[1], 0, w * 0.22, w * 0.22]], 5, b.billPaint, { of: 'couro' });
    f.limb([[q[0] - last[3] * 0.3, q[1] - w * 0.55, 0, w * 0.85, w * 0.5], [m[0] - w * 0.3, m[1] - w * 0.45, 0, w * 0.6, w * 0.34], [t[0] - w * 0.5, t[1] - w * 0.12, 0, w * 0.18, w * 0.15]], 4, darker(b.billPaint, 0.78)[0], { of: 'couro' });
    const r = Math.max(0.4, last[4] * 0.24);
    f.later(() => eye(f, [b.eye[0], b.eye[1], skinAt(body.geo, b.eye, cell) - r * 0.3], r, (x, y, z) => darker(ask(b.head ?? b.coat, x, y, z), 0.8)));
    b.extra?.(f);
  });
  f.stuff = was;
}
