import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/rng';
import { hyp } from './hyp';

// Relevo decorativo (R1): os kits `peak` (serra de rocha com neve opcional) e `hill` (morro gramado).
// Os dois seguem o contrato dos kits de lib.ts (position, normal, color, tint, glow) e saem de uma
// semente fixa: a geometria depende só do tema. O que varia de peça para peça é a escala (x, y, z),
// o giro e a cor da instância. Medidas no espaço do kit (a peça tem raio 1).

/** Serra: raio da base e altura do cume principal, com a escala 1 (a escala de altura fica entre 0,75 e 1,05: no máximo ~0,9 acima do chão). */
export const PEAK = { r: 0.5, h: 0.85 };
/** Morro: raio da base e altura do topo, com a escala 1. */
export const HILL = { r: 0.45, h: 0.24 };

/** Cachoeira (R3): quanto a lâmina avança além da borda da peça alta até tocar a água da baixa (o anel de espuma gira em volta desse ponto). */
export const FALL_D = 0.076;

/** Cumes da serra, sempre os mesmos: [ângulo do centro, distância (em PEAK.r), raio e altura (fração do principal)]. */
export const PEAK_CONES: readonly [number, number, number, number][] = [
  [0, 0, 1, 1],
  [0.9, 0.66, 0.6, 0.62],
  [3.7, 0.72, 0.46, 0.42],
  [5.3, 0.7, 0.34, 0.28],
];
/** Alcance da serra a partir do centro, em PEAK.r (com a folga das cristas): a pegada na peça. */
export const PEAK_REACH = 1.1 * Math.max(...PEAK_CONES.map(([, d, r]) => d + r));

const SNOW = new THREE.Color('#f4f7fb');
const tmp = new THREE.Color();

type V3 = [number, number, number];

class Mesh {
  pos: number[] = [];
  col: number[] = [];
  tint: number[] = [];

  vert(p: V3, c: THREE.Color, t: number) {
    this.pos.push(...p);
    this.col.push(c.r, c.g, c.b);
    this.tint.push(t);
  }

  /** Triângulo com a face para fora do eixo (ox, oz) e para cima; cada vértice leva a cor e o tint dele. */
  face(a: V3, b: V3, c: V3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, ta: number, tb: number, tc: number, ox: number, oz: number) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - ox, mz = (a[2] + b[2] + c[2]) / 3 - oz;
    if (nx * mx + nz * mz + ny * 0.3 < 0) {
      [b, c] = [c, b];
      [cb, cc] = [cc, cb];
      [tb, tc] = [tc, tb];
    }
    this.vert(a, ca, ta);
    this.vert(b, cb, tb);
    this.vert(c, cc, tc);
  }

  /** Malha sem índice: a normal sai da face (serra facetada). */
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(this.tint), 1));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(this.tint.length), 1));
    g.computeVertexNormals();
    return g;
  }
}

interface PeakOpts {
  /** Neve nos cumes (pela altura, com a linha irregular). */
  snow: boolean;
  /** Cor do pé da serra (o chão de prado do tema: a rocha nasce da terra sem emenda). */
  foot: THREE.ColorRepresentation;
  /** Mata no alto da serra (essa cor, em facetas fixas) no lugar da neve: a chapada de rocha com a mata no topo. */
  crown?: THREE.ColorRepresentation;
  /** Versão leve para o zoom aberto: poucas faces, mesma silhueta. */
  far?: boolean;
  /** Névoa de pintura em tinta: do pé até ~60% da altura a rocha desbota para esta cor (e a cor da instância tinge menos). */
  mist?: THREE.ColorRepresentation;
}

let peakBase = false;
/** `?serra=base`: a serra de cones facetados de antes do maciço esculpido (para capturas antes e depois com o mesmo build). */
export function setPeakBase(on: boolean) {
  peakBase = on;
}
/** A serra é o maciço esculpido (normais do vértice, material `crag`)? */
export const peakSculpted = () => !peakBase;

/**
 * Serra de rocha: o maciço esculpido (`massifPeak`), com ~480 triângulos, ~900 com a mata no topo (a versão leve, ~130, com a mesma silhueta).
 * Rocha com `tint = 1` (recebe a cor da instância), neve e pé gramado com cor fixa.
 */
export function peakGeometry(o: PeakOpts): THREE.BufferGeometry {
  return peakBase ? conePeak(o) : massifPeak(o);
}

// --- Maciço esculpido. A malha é uma triangulação (vista de cima) de pontos postos sobre as cristas e os vales de cada cume:
// as arestas seguem as cristas, então elas saem vivas com poucos triângulos. A altura de quem pisa vem da própria malha (`peakTop`).

/** Cume esculpido: eixo, raio e altura, número de cristas e o pico (que pode cair fora do eixo: o cume principal é deslocado). */
interface Crag { x: number; z: number; r: number; h: number; spurs: number; ax: number; az: number }
/** Ponta da pegada de um cume: ângulo, ponto no pé e expoente do perfil (1 = crista reta; maior = vale cavado). */
interface Arm { a: number; x: number; z: number; e: number }

/** Altura do maciço sobre a dos cones: com a de antes, de perto do dobro da largura, a serra lia como uma tenda espetada. */
const SQUAT = 0.76;

/** Os cumes: os de `PEAK_CONES` (a cordada e a mata contam com eles) e uma agulha numa crista do principal. */
function crags(): Crag[] {
  const list = PEAK_CONES.map(([ang, dist, rs, hs], k) => {
    const x = Math.cos(ang) * dist * PEAK.r, z = Math.sin(ang) * dist * PEAK.r;
    return { x, z, r: PEAK.r * rs * (k === 0 ? 1.14 : 1.3), h: PEAK.h * hs * SQUAT, spurs: k === 0 ? 5 : 4, ax: k === 0 ? -0.055 : x, az: k === 0 ? 0.03 : z };
  });
  list.push({ x: -0.13, z: -0.07, r: 0.21, h: PEAK.h * 0.66 * SQUAT, spurs: 3, ax: -0.15, az: -0.085 });
  return list;
}

/** Ruído de valor determinístico em [-1, 1]. */
function vnoise(x: number, z: number) {
  const h = (i: number, j: number) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
}

/** Altura do cume `c` em (x, z): pirâmide de vértice no pico e base nas pontas, com o perfil de cada ponta. */
function cragAt(c: Crag, arms: Arm[], x: number, z: number) {
  const dx = x - c.ax, dz = z - c.az;
  if (Math.abs(dx) > c.r * 1.6 || Math.abs(dz) > c.r * 1.6) return 0;
  for (let i = 0; i < arms.length; i++) {
    const a = arms[i], b = arms[(i + 1) % arms.length];
    const ux = a.x - c.ax, uz = a.z - c.az, vx = b.x - c.ax, vz = b.z - c.az;
    const det = ux * vz - uz * vx;
    if (Math.abs(det) < 1e-9) continue;
    const u = (dx * vz - dz * vx) / det, v = (ux * dz - uz * dx) / det;
    if (u < -1e-4 || v < -1e-4) continue;
    const t = u + v;
    if (t >= 1) return 0;
    const e = t > 1e-6 ? (a.e * u + b.e * v) / t : 1;
    return c.h * Math.pow(1 - t, e);
  }
  return 0;
}

/** Triangulação de Delaunay no plano (Bowyer-Watson): poucas centenas de pontos, uma vez por tema. */
function delaunay(p: { x: number; z: number }[]): [number, number, number][] {
  const n = p.length;
  const pts = [...p, { x: -40, z: -30 }, { x: 40, z: -30 }, { x: 0, z: 50 }];
  type Tri = { i: [number, number, number]; x: number; z: number; r: number };
  const make = (a: number, b: number, c: number): Tri => {
    const A = pts[a], B = pts[b], C = pts[c];
    const d = 2 * (A.x * (B.z - C.z) + B.x * (C.z - A.z) + C.x * (A.z - B.z));
    const a2 = A.x * A.x + A.z * A.z, b2 = B.x * B.x + B.z * B.z, c2 = C.x * C.x + C.z * C.z;
    const x = (a2 * (B.z - C.z) + b2 * (C.z - A.z) + c2 * (A.z - B.z)) / d;
    const z = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
    return { i: [a, b, c], x, z, r: (A.x - x) ** 2 + (A.z - z) ** 2 };
  };
  let tris = [make(n, n + 1, n + 2)];
  for (let k = 0; k < n; k++) {
    const q = pts[k], keep: Tri[] = [], edges = new Map<string, [number, number]>();
    for (const t of tris) {
      if ((q.x - t.x) ** 2 + (q.z - t.z) ** 2 >= t.r) {
        keep.push(t);
        continue;
      }
      for (let e = 0; e < 3; e++) {
        const a = t.i[e], b = t.i[(e + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`;
        if (edges.has(key)) edges.delete(key);
        else edges.set(key, [a, b]);
      }
    }
    for (const [a, b] of edges.values()) keep.push(make(a, b, k));
    tris = keep;
  }
  return tris.filter((t) => t.i.every((i) => i < n)).map((t) => t.i);
}

/** Maciço: cume principal deslocado, ombros e agulha, cristas e vales, tálus no pé e blocos caídos. */
function massifPeak(o: PeakOpts): THREE.BufferGeometry {
  const rng = mulberry32(0x5e77a3);
  const far = !!o.far;
  const list = crags();
  // As pontas saem primeiro e de um gerador só delas: a versão leve tem a mesma pegada e as mesmas cristas.
  const arms = list.map((c) => {
    const n = c.spurs * 2, rot = rng() * 6.283;
    return Array.from({ length: n }, (_, i): Arm => {
      const spur = i % 2 === 0;
      const a = rot + ((i + (rng() - 0.5) * 0.55) / n) * Math.PI * 2;
      const len = c.r * (spur ? 0.98 + rng() * 0.18 : 0.7 + rng() * 0.14);
      return { a, x: c.x + Math.cos(a) * len, z: c.z + Math.sin(a) * len, e: spur ? 0.64 + rng() * 0.2 : 1.05 + rng() * 0.28 };
    });
  });
  const surface = (x: number, z: number) => list.reduce((h, c, k) => Math.max(h, cragAt(c, arms[k], x, z)), 0);

  interface P { x: number; y: number; z: number; own: number }
  const pts: P[] = [];
  const min = far ? 0.05 : 0.027;
  /** Ponto da malha: a altura é a maior entre a que ele pede e a dos outros cumes. Pontos colados são descartados. */
  const add = (x: number, z: number, y: number, own: number, gap = min) => {
    if (pts.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < gap * gap)) return;
    let h = y, who = own;
    list.forEach((c, k) => {
      const other = k === own ? 0 : cragAt(c, arms[k], x, z);
      if (other > h) (h = other), (who = k);
    });
    pts.push({ x, z, y: h, own: who });
  };
  list.forEach((c, k) => add(c.ax, c.az, c.h, k, 0.01));
  // O cume não é uma ponta só: uma crista curta liga o pico a um segundo ressalto.
  add(0.05, -0.02, PEAK.h * 0.91 * SQUAT, 0, 0.01);
  const jit = mulberry32(0x21c9);
  // Cristas e vales: a linha serpenteia e a crista tem degraus (ombros e colos).
  list.forEach((c, k) => {
    arms[k].forEach((a, i) => {
      const spur = i % 2 === 0;
      const ts = far ? (spur ? [0.36, 0.7] : [0.5]) : k >= 3 ? [0.36, 0.68] : spur ? [0.17, 0.36, 0.55, 0.74, 0.9] : [0.3, 0.55, 0.8];
      const nx = -Math.sin(a.a), nz = Math.cos(a.a);
      for (const t of ts) {
        const w = Math.sin(t * Math.PI) * c.r * (spur ? 0.11 : 0.05) * (jit() * 2 - 1);
        const step = spur ? (jit() - 0.4) * 0.09 * Math.sin(t * Math.PI) : -0.025;
        add(c.ax + (a.x - c.ax) * t + nx * w, c.az + (a.z - c.az) * t + nz * w, Math.max(0.01, c.h * (Math.pow(1 - t, a.e) + step)), k);
      }
    });
  });
  // Vertentes: entre uma crista e um vale, com a rugosidade de ruído de crista (quinas de rocha).
  if (!far) {
    list.slice(0, 3).forEach((c, k) => {
      arms[k].forEach((a, i) => {
        const b = arms[k][(i + 1) % arms[k].length];
        for (const t of k === 0 ? [0.3, 0.5, 0.68, 0.86] : [0.45, 0.76]) {
          const x = c.ax + ((a.x + b.x) / 2 - c.ax) * t + (jit() - 0.5) * c.r * 0.09, z = c.az + ((a.z + b.z) / 2 - c.az) * t + (jit() - 0.5) * c.r * 0.09;
          const rough = (1 - Math.abs(vnoise(x * 13, z * 13)) * 2) * 0.028;
          add(x, z, Math.max(0.008, surface(x, z) + rough * Math.min(1, (1 - t) * 2.5)), k);
        }
      });
    });
  }
  // Pé: o tálus no chão e a orla enterrada.
  list.forEach((c, k) => {
    arms[k].forEach((a) => {
      const l = hyp(a.x - c.x, a.z - c.z), ex = (a.x - c.x) / l, ez = (a.z - c.z) / l;
      if (surface(a.x, a.z) > 0.03) return;
      add(a.x, a.z, 0.012, k);
      add(a.x + ex * 0.05, a.z + ez * 0.05, -0.08, k);
    });
  });

  // Face rente ao chão (entre duas cristas, no pé) não entra: virava um prato liso em volta da serra.
  const tris = delaunay(pts).filter((t) => t.some((i) => pts[i].y > 0.02));
  // Relevo local de cada ponto (acima ou abaixo da média dos vizinhos): as cristas clareiam, os vales escurecem.
  const sum = new Float32Array(pts.length), count = new Uint16Array(pts.length);
  for (const t of tris) for (let k = 0; k < 3; k++) for (const j of [t[(k + 1) % 3], t[(k + 2) % 3]]) (sum[t[k]] += pts[j].y), count[t[k]]++;
  const curve = pts.map((p, i) => (count[i] ? THREE.MathUtils.clamp((p.y - sum[i] / count[i]) * 9, -1, 1) : 0));

  const foot = new THREE.Color(o.foot);
  const mist = o.mist !== undefined ? new THREE.Color(o.mist) : null;
  const crown = o.crown !== undefined ? new THREE.Color(o.crown) : null;
  const mistAt = (y: number) => (mist ? Math.pow(Math.max(0, 1 - y / (PEAK.h * 0.62)), 1.3) * 0.9 : 0);
  const pos: number[] = [], col: number[] = [], tint: number[] = [];
  const vert = (p: { x: number; y: number; z: number }, c: THREE.Color, t: number) => {
    pos.push(p.x, p.y, p.z);
    col.push(c.r, c.g, c.b);
    tint.push(t);
  };
  const c = new THREE.Color();
  for (const t of tris) {
    let [a, b, d] = t;
    const A = pts[a];
    let B = pts[b], D = pts[d];
    let nx = (B.y - A.y) * (D.z - A.z) - (B.z - A.z) * (D.y - A.y);
    let ny = (B.z - A.z) * (D.x - A.x) - (B.x - A.x) * (D.z - A.z);
    let nz = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
    if (ny < 0) {
      [b, d] = [d, b];
      [B, D] = [D, B];
      (nx = -nx), (ny = -ny), (nz = -nz);
    }
    const up = ny / (Math.hypot(nx, ny, nz) || 1);
    const cx = (A.x + B.x + D.x) / 3, cy = (A.y + B.y + D.y) / 3, cz = (A.z + B.z + D.z) / 3;
    const top = list[pts[[a, b, d].reduce((m, i) => (pts[i].y > pts[m].y ? i : m), a)].own].h;
    const hollow = (curve[a] + curve[b] + curve[d]) / 3;
    const n1 = vnoise(cx * 9 + 3, cz * 9 + 7), n2 = vnoise(cx * 31, cz * 31);
    // Neve: só no alto e onde a face a segura; a linha é irregular e desce pelos vales (línguas de neve).
    const high = cy / top;
    const snow = o.snow && cy > 0.13 && high > 0.55 + n1 * 0.13 + n2 * 0.025 + hollow * 0.14 && (up > 0.26 || high > 0.74);
    // Mata no topo (chapada): os ombros e o alto dos cumes, menos nos paredões.
    // Vale o canto mais baixo da face: sem isso as facetas compridas viravam listras verdes descendo o paredão.
    const wood = crown !== null && Math.min(A.y, B.y, D.y) / top > 0.56 + n1 * 0.12 && up > 0.12;
    const face = 1 + n2 * 0.07 + Math.sin((cy + n1 * 0.035) * 46) * 0.055;
    for (const i of [a, b, d]) {
      const p = pts[i];
      if (snow) {
        // Vales da neve um tom frios.
        const s = 0.94 + Math.min(0, curve[i]) * 0.1 + n2 * 0.025;
        vert(p, c.copy(SNOW).multiply(tmp.setRGB(s, s * 1.005, s * 1.02)), 0);
        continue;
      }
      if (wood) {
        vert(p, c.copy(crown!).multiplyScalar(0.9 + curve[i] * 0.25 + n2 * 0.16), 0);
        continue;
      }
      // Com névoa (tinta), a rocha escurece para o cume (nanquim) em vez de clarear.
      const h = Math.min(1, Math.max(0, p.y) / PEAK.h);
      const f = (mist ? 1.08 - 0.3 * h : 1.08 + 0.24 * h) * face * (1 + curve[i] * (curve[i] > 0 ? 0.2 : 0.22)) * (0.86 + 0.2 * up);
      // Paredões um fio frios; faces viradas para o céu, claras e quentes.
      c.setRGB(f * (0.97 + 0.07 * up), f, f * (1.05 - 0.09 * up));
      let tn = 1;
      // O pé nasce do chão: cascalho misturado ao prado.
      const soil = p.y < 0.018 ? 0.75 : Math.max(0, 1 - (p.y + n2 * 0.02) / 0.09) * 0.45;
      if (soil > 0) c.lerp(foot, soil), (tn = 1 - soil);
      if (mist && p.y >= 0.018) c.lerp(mist, mistAt(p.y)), (tn *= 1 - mistAt(p.y) * 0.85);
      vert(p, c, tn);
    }
  }
  if (!far) {
    // Blocos caídos no tálus (e os tufos da mata no topo): pedras soltas em octaedro.
    const stone = (x: number, y: number, z: number, r: number, sy: number, color: THREE.Color, t: number) => {
      const turn = jit() * 6.28;
      const ring = Array.from({ length: 4 }, (_, i) => {
        const a = turn + (i * Math.PI) / 2, q = r * (0.75 + jit() * 0.5);
        return { x: x + Math.cos(a) * q, y: y + r * sy * (jit() - 0.5) * 0.4, z: z + Math.sin(a) * q };
      });
      const hi = { x: x + (jit() - 0.5) * r * 0.5, y: y + r * sy, z: z + (jit() - 0.5) * r * 0.5 };
      const lo = { x, y: y - r * sy * 0.8, z };
      for (let i = 0; i < 4; i++) {
        const a = ring[i], b = ring[(i + 1) % 4];
        for (const [p, q, s, k] of [[hi, b, a, 1.08 - i * 0.04], [lo, a, b, 0.72]] as const) {
          c.copy(color).multiplyScalar(k);
          vert(p, c, t);
          vert(q, c, t);
          vert(s, c, t);
        }
      }
    };
    const rockCol = new THREE.Color(0.9, 0.9, 0.9);
    list.slice(0, 4).forEach((cg, k) => {
      for (let i = 1; i < arms[k].length; i += 2) {
        const a = arms[k][i], s = 1.04 + jit() * 0.3;
        const x = cg.x + (a.x - cg.x) * s, z = cg.z + (a.z - cg.z) * s, r = 0.017 + jit() * jit() * 0.03;
        if (surface(x, z) > 0.03 || hyp(x, z) > PEAK.r * 1.25) continue;
        stone(x, r * 0.2, z, r, 0.75, rockCol, 1);
        if (jit() < 0.6) stone(x + r * 1.5, r * 0.08, z + r * (jit() - 0.5) * 2, r * 0.55, 0.7, rockCol, 1);
      }
    });
    if (crown) {
      // A mata no topo: copas redondas (icosaedros achatados; o alisamento das normais as arredonda).
      const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position;
      for (const p of pts) {
        if (p.y / list[p.own].h < 0.6 || jit() > 0.25) continue;
        const r = 0.036 + jit() * 0.022, k = 0.82 + jit() * 0.34, turn = jit() * 6.28, cs = Math.cos(turn), sn = Math.sin(turn);
        for (let i = 0; i < ico.count; i++) {
          const x = ico.getX(i), y = ico.getY(i), z = ico.getZ(i);
          vert({ x: p.x + (x * cs + z * sn) * r, y: p.y + (y * 0.75 + 0.15) * r, z: p.z + (z * cs - x * sn) * r }, c.copy(crown).multiplyScalar(k * (0.92 + y * 0.18)), 0);
        }
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(tint), 1));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(tint.length), 1));
  g.computeVertexNormals();
  creaseNormals(g, 52, 0.65);
  return g;
}

/** Normais de miniatura: a face alisada com as vizinhas até `deg` graus (acima disso a quina fica viva), misturada em `k`. */
function creaseNormals(g: THREE.BufferGeometry, deg: number, k: number) {
  const pos = g.attributes.position.array as Float32Array, nor = g.attributes.normal.array as Float32Array;
  const face = nor.slice();
  const at = new Map<string, number[]>();
  for (let i = 0; i < pos.length; i += 3) {
    const key = `${pos[i]},${pos[i + 1]},${pos[i + 2]}`, l = at.get(key);
    if (l) l.push(i);
    else at.set(key, [i]);
  }
  const cos = Math.cos((deg * Math.PI) / 180);
  for (const list of at.values()) {
    for (const i of list) {
      let x = 0, y = 0, z = 0;
      for (const j of list) {
        if (face[i] * face[j] + face[i + 1] * face[j + 1] + face[i + 2] * face[j + 2] < cos) continue;
        (x += face[j]), (y += face[j + 1]), (z += face[j + 2]);
      }
      const l = Math.hypot(x, y, z) || 1;
      const mx = face[i] * (1 - k) + (x / l) * k, my = face[i + 1] * (1 - k) + (y / l) * k, mz = face[i + 2] * (1 - k) + (z / l) * k;
      const m = Math.hypot(mx, my, mz) || 1;
      (nor[i] = mx / m), (nor[i + 1] = my / m), (nor[i + 2] = mz / m);
    }
  }
}

/** A serra de antes (`?serra=base`): um cume, um ombro e um contraforte em cones facetados. */
function conePeak(o: PeakOpts): THREE.BufferGeometry {
  const rng = mulberry32(0x9e4a11);
  const m = new Mesh();
  const foot = new THREE.Color(o.foot);
  const snowLine = 0.36;
  const mist = o.mist !== undefined ? new THREE.Color(o.mist) : null;
  // Quanto de névoa há na altura y (1 no pé, 0 a 60% do cume principal).
  const mistAt = (y: number) => (mist ? Math.pow(Math.max(0, 1 - y / (PEAK.h * 0.6)), 1.3) * 0.9 : 0);
  const crown = o.crown !== undefined ? new THREE.Color(o.crown) : null;
  const crownLine = 0.6;
  PEAK_CONES.forEach(([ang, dist, rs, hs], k) => {
    const ox = Math.cos(ang) * dist * PEAK.r, oz = Math.sin(ang) * dist * PEAK.r;
    const R = PEAK.r * rs, H = PEAK.h * hs;
    // Anéis: [raio, altura] em fração de R e H. O de baixo afunda no chão.
    const N = o.far ? 5 : k === 0 ? 9 : 7;
    const rings: [number, number][] = o.far ? [[1, -0.08], [0.55, 0.45]] : k === 0 ? [[1, -0.08], [0.78, 0.22], [0.5, 0.5], [0.24, 0.78]] : [[1, -0.08], [0.72, 0.34], [0.36, 0.7]];
    const rot = rng() * 6.28;
    const verts: V3[][] = rings.map(([rr, hh], ri) =>
      Array.from({ length: N }, (_, i) => {
        // Cristas e vales: raios alternados; o anel do alto é mais regular.
        const ridge = (i % 2 ? 0.78 : 1.15) * (ri < 2 ? 1 : 0.9);
        const a = rot + ((i + (rng() - 0.5) * 0.4) / N) * Math.PI * 2;
        const r = R * rr * ridge * (0.92 + rng() * 0.16);
        return [ox + Math.cos(a) * r, H * hh + (ri > 0 ? (rng() - 0.5) * 0.14 * H : 0), oz + Math.sin(a) * r] as V3;
      }),
    );
    const apex: V3 = [ox + (rng() - 0.5) * 0.18 * R, H, oz + (rng() - 0.5) * 0.18 * R];
    const rock = (yc: number) => {
      // Com névoa (tinta), a rocha escurece para o cume (nanquim) em vez de clarear: o pé se perde na bruma.
      const f = (mist ? 0.98 - 0.3 * Math.min(1, yc / PEAK.h) : 0.74 + 0.34 * Math.min(1, yc / PEAK.h)) * (0.8 + rng() * 0.34);
      return tmp.setRGB(f, f * (0.97 + rng() * 0.06), f);
    };
    const faceTint = (yc: number) => (o.snow && yc / H > snowLine + (rng() - 0.5) * 0.18 ? 0 : 1);
    const put = (a: V3, b: V3, c: V3) => {
      const yc = (a[1] + b[1] + c[1]) / 3;
      const base = rock(yc).clone();
      const snow = faceTint(yc) === 0;
      // Mata no topo: as facetas altas ficam verdes (cor fixa, valor sorteado por faceta, linha irregular).
      const wood = crown !== null && yc / H > crownLine + (rng() - 0.5) * 0.16;
      const col = wood ? crown!.clone().multiplyScalar(0.8 + rng() * 0.4) : snow ? SNOW.clone().multiplyScalar(0.94 + rng() * 0.08) : base;
      const vc = (p: V3) => (p[1] < 0.015 ? foot : mist && !snow && !wood ? col.clone().lerp(mist, mistAt(p[1])) : col);
      const vt = (p: V3) => (p[1] < 0.015 ? 0 : snow || wood ? 0 : 1 - mistAt(p[1]) * 0.85);
      m.face(a, b, c, vc(a), vc(b), vc(c), vt(a), vt(b), vt(c), ox, oz);
    };
    for (let ri = 0; ri + 1 < rings.length; ri++) {
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const a = verts[ri][i], b = verts[ri][j], c = verts[ri + 1][j], d = verts[ri + 1][i];
        // Diagonal alternada: as facetas não formam grade.
        if ((i + ri + k) % 2) {
          put(a, b, c);
          put(a, c, d);
        } else {
          put(a, b, d);
          put(b, c, d);
        }
      }
    }
    const top = verts[verts.length - 1];
    for (let i = 0; i < N; i++) put(top[i], top[(i + 1) % N], apex);
  });
  return m.build();
}

const peakTris = new Map<string, Float32Array>();
/**
 * Altura do alto da serra (a face mais alta da malha cheia) no ponto (x, z) do molde do kit, ou -Infinity fora dela. Lê a mesma
 * geometria que o `Lib` desenha: as posições dependem só da neve e da mata no topo (os sorteios de cor delas gastam o gerador),
 * então quem pisa na serra (a cordada, o marco de pedras) acompanha as facetas de verdade. Malha guardada por combinação.
 */
export function peakTop(o: { snow: boolean; crown?: unknown }, x: number, z: number): number {
  const key = `${o.snow ? 1 : 0}${o.crown !== undefined ? 1 : 0}${peakBase ? 'b' : ''}`;
  let p = peakTris.get(key);
  if (!p) {
    const g = peakGeometry({ snow: o.snow, foot: '#000', crown: o.crown !== undefined ? '#000' : undefined });
    p = g.getAttribute('position').array as Float32Array;
    g.dispose();
    peakTris.set(key, p);
  }
  let best = -Infinity;
  for (let k = 0; k < p.length; k += 9) {
    const ax = p[k], az = p[k + 2], bx = p[k + 3], bz = p[k + 5], cx = p[k + 6], cz = p[k + 8];
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 1e-12) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const y = u * p[k + 1] + v * p[k + 4] + (1 - u - v) * p[k + 7];
    if (y > best) best = y;
  }
  return best;
}

/** Perfil do morro: altura (fração de HILL.h) a `d` do centro (0 a 1), arredondada, com o fundo afundado no chão. */
export function hillProfile(d: number) {
  return Math.max(-0.1, Math.pow(Math.cos(Math.min(1, d) * Math.PI * 0.5), 1.25) * 1.1 - 0.1);
}

interface HillOpts {
  /** Versão leve para o zoom aberto. */
  far?: boolean;
}

/** Morro gramado, arredondado (normais suaves): ~70 faces; a versão leve, ~18. A cor vem da instância (`tint = 1`). */
export function hillGeometry(o: HillOpts = {}): THREE.BufferGeometry {
  const segs = o.far ? 6 : 10;
  const ds = o.far ? [0.5, 1] : [0.3, 0.58, 0.8, 0.95, 1];
  const pos: number[] = [0, HILL.h * hillProfile(0), 0];
  const col: number[] = [1.04, 1.04, 1.04];
  ds.forEach((d, ri) => {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      // Contorno levemente irregular (o mesmo em todos os anéis, para a encosta não torcer).
      const wob = 1 + 0.07 * Math.sin(a * 2 + 0.6) + 0.04 * Math.sin(a * 3 + 2);
      const r = HILL.r * d * wob;
      pos.push(Math.cos(a) * r, HILL.h * hillProfile(d), Math.sin(a) * r);
      const f = 1.02 - 0.12 * (ri / (ds.length - 1));
      col.push(f, f, f);
    }
  });
  const idx: number[] = [];
  // Cada triângulo sai com a face para fora de um ponto abaixo do centro (o morro é convexo).
  const tri = (a: number, b: number, c: number) => {
    const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const [pa, pb, pc] = [P(a), P(b), P(c)];
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2], vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (pa[0] + pb[0] + pc[0]) / 3, cy = (pa[1] + pb[1] + pc[1]) / 3 + 0.2, cz = (pa[2] + pb[2] + pc[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) idx.push(a, c, b);
    else idx.push(a, b, c);
  };
  for (let i = 0; i < segs; i++) tri(0, 1 + i, 1 + ((i + 1) % segs));
  for (let ri = 0; ri + 1 < ds.length; ri++) {
    const a0 = 1 + ri * segs, b0 = 1 + (ri + 1) * segs;
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      tri(a0 + i, a0 + j, b0 + j);
      tri(a0 + i, b0 + j, b0 + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  const n = pos.length / 3;
  g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
