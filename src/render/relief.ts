import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/rng';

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
/** Quanto a beira da serra desce para dentro do chão, no molde do kit. */
const SKIRT = 0.42;
/** Alcance da serra a partir do centro, em PEAK.r (com a folga das cristas): a pegada na peça. */
export const PEAK_REACH = 1.1 * Math.max(...PEAK_CONES.map(([, d, r]) => d + r));

const SNOW = new THREE.Color('#f4f7fb');
const tmp = new THREE.Color();

interface PeakOpts {
  /** Neve nos cumes (pela altura, com a linha irregular). */
  snow: boolean;
  /** Cor do pé da serra (o chão de prado do tema: a rocha nasce da terra sem emenda). */
  foot: THREE.ColorRepresentation;
  /** Cor da rocha do tema: onde o mato, a neve ou a mata cobrem só em parte, a mistura sai da rocha tingida, não do cinza do molde. */
  rock?: THREE.ColorRepresentation;
  /** Mata no alto da serra (essa cor, em facetas fixas) no lugar da neve: a chapada de rocha com a mata no topo. */
  crown?: THREE.ColorRepresentation;
  /** Versão leve para o zoom aberto: poucas faces, mesma silhueta. */
  far?: boolean;
  /** Névoa de pintura em tinta: do pé até ~60% da altura a rocha desbota para esta cor (e a cor da instância tinge menos). */
  mist?: THREE.ColorRepresentation;
}

let peakBase = false;
/** `?serra=base`: a serra de vertentes convexas e o morro pousado no chão, de antes do relevo no próprio chão (`mound.ts`). */
export function setPeakBase(on: boolean) {
  peakBase = on;
}
export const reliefBase = () => peakBase;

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
  // Crista: dois cumes a mais puxam o maciço para os lados, então ele lê como um trecho de serra e não como um cone só.
  if (!peakBase) {
    list[1].h *= 1.04;
    list[2].h *= 1.1;
    list.push({ x: 0.17, z: -0.16, r: 0.29, h: PEAK.h * 0.62, spurs: 4, ax: 0.15, az: -0.13 }, { x: -0.23, z: 0.1, r: 0.27, h: PEAK.h * 0.5, spurs: 4, ax: -0.21, az: 0.12 });
  }
  list.push({ x: -0.13, z: -0.07, r: 0.21, h: PEAK.h * 0.66 * SQUAT, spurs: 3, ax: -0.15, az: -0.085 });
  return list;
}

/** Ruído de valor determinístico em [-1, 1]. */
export function vnoise(x: number, z: number) {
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

/**
 * Serra de rocha, um maciço esculpido: cume principal deslocado, ombros e agulha, cristas e vales, tálus no pé e blocos caídos. A versão
 * leve tem a mesma silhueta. Rocha com `tint = 1` (recebe a cor da instância), neve e pé gramado com cor fixa.
 */
export function peakGeometry(o: PeakOpts): THREE.BufferGeometry {
  const rng = mulberry32(0x5e77a3);
  const far = !!o.far;
  const list = crags();
  // As pontas saem primeiro e de um gerador só delas: a versão leve tem a mesma pegada e as mesmas cristas.
  const arms = list.map((c) => {
    const n = c.spurs * 2, rot = rng() * 6.283;
    return Array.from({ length: n }, (_, i): Arm => {
      const spur = i % 2 === 0;
      const a = rot + ((i + (rng() - 0.5) * 0.55) / n) * Math.PI * 2;
      const len = c.r * (spur ? (peakBase ? 0.98 : 0.9) + rng() * 0.18 : (peakBase ? 0.7 : 0.86) + rng() * 0.14);
      // Perfil côncavo: a crista desce reta do pico e se deita no pé (a vertente convexa de antes acabava em parede, como uma tenda).
      return { a, x: c.x + Math.cos(a) * len, z: c.z + Math.sin(a) * len, e: peakBase ? (spur ? 0.64 + rng() * 0.2 : 1.05 + rng() * 0.28) : spur ? 0.98 + rng() * 0.2 : 1.12 + rng() * 0.2 };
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
        const step = spur ? (jit() - (peakBase ? 0.4 : 0.36)) * (peakBase ? 0.09 : 0.13) * Math.sin(t * Math.PI) : -0.025;
        add(c.ax + (a.x - c.ax) * t + nx * w, c.az + (a.z - c.az) * t + nz * w, Math.max(0.01, c.h * (Math.pow(1 - t, a.e) + step)), k);
      }
    });
  });
  if (!far && peakBase) {
    // Vertentes de antes: poucos pontos entre uma crista e um vale.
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
  } else if (!far) {
    // Vertentes: uma grade solta entre as cristas, com ruído de crista em duas escalas (contrafortes e quinas de rocha).
    const G = 0.05;
    for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) {
      const x = (i + (j & 1) * 0.5 + (jit() - 0.5) * 0.7) * G, z = (j * 0.87 + (jit() - 0.5) * 0.7) * G;
      const h = surface(x, z);
      if (h < 0.012) continue;
      const ridge = (f: number) => 1 - Math.abs(vnoise(x * f + 5, z * f - 3)) * 2;
      const own = list.reduce((m, c, k) => (cragAt(c, arms[k], x, z) > cragAt(list[m], arms[m], x, z) ? k : m), 0);
      add(x, z, Math.max(0.008, h + (ridge(7) * 0.046 + ridge(17) * 0.024) * Math.min(1, h / 0.14)), own, 0.034);
    }
  }
  // Pé: o tálus no chão e a orla enterrada.
  list.forEach((c, k) => {
    arms[k].forEach((a) => {
      const l = Math.hypot(a.x - c.x, a.z - c.z), ex = (a.x - c.x) / l, ez = (a.z - c.z) / l;
      if (surface(a.x, a.z) > 0.03) return;
      add(a.x, a.z, 0.012, k);
      add(a.x + ex * 0.05, a.z + ez * 0.05, -0.08, k);
    });
  });

  // O pé mergulha no sopé (`mound.ts`): a barra rasa ficava de fora, como um prato de borda recortada pousado no pasto.
  if (!peakBase) for (const p of pts) p.y -= 0.115 * (1 - THREE.MathUtils.smoothstep(p.y, 0, 0.17));

  // Face rente ao chão (entre duas cristas, no pé) não entra: virava um prato liso em volta da serra.
  const tris = delaunay(pts).filter((t) => t.some((i) => pts[i].y > (peakBase ? 0.02 : -0.05)));
  // Relevo local de cada ponto (acima ou abaixo da média dos vizinhos): as cristas clareiam, os vales escurecem.
  const sum = new Float32Array(pts.length), count = new Uint16Array(pts.length);
  for (const t of tris) for (let k = 0; k < 3; k++) for (const j of [t[(k + 1) % 3], t[(k + 2) % 3]]) (sum[t[k]] += pts[j].y), count[t[k]]++;
  const curve = pts.map((p, i) => (count[i] ? THREE.MathUtils.clamp((p.y - sum[i] / count[i]) * 9, -1, 1) : 0));

  // Inclinação de cada ponto (a média das faces em volta): a neve e o mato seguem o relevo, não o recorte dos triângulos.
  const slope = new Float32Array(pts.length * 3);
  for (const [i, j, k] of tris) {
    const A = pts[i], B = pts[j], D = pts[k];
    let nx = (B.y - A.y) * (D.z - A.z) - (B.z - A.z) * (D.y - A.y), ny = (B.z - A.z) * (D.x - A.x) - (B.x - A.x) * (D.z - A.z), nz = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
    if (ny < 0) (nx = -nx), (ny = -ny), (nz = -nz);
    for (const v of [i, j, k]) (slope[v * 3] += nx), (slope[v * 3 + 1] += ny), (slope[v * 3 + 2] += nz);
  }
  const upAt = (i: number) => slope[i * 3 + 1] / (Math.hypot(slope[i * 3], slope[i * 3 + 1], slope[i * 3 + 2]) || 1);
  const ramp = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
  const foot = new THREE.Color(o.foot);
  const mist = o.mist !== undefined ? new THREE.Color(o.mist) : null;
  const crown = o.crown !== undefined ? new THREE.Color(o.crown) : null;
  const stone = new THREE.Color(o.rock ?? '#ffffff');
  const mistAt = (y: number) => (mist ? Math.pow(Math.max(0, 1 - y / (PEAK.h * 0.62)), 1.3) * 0.9 : 0);
  const pos: number[] = [], col: number[] = [], tint: number[] = [];
  const vert = (p: { x: number; y: number; z: number }, c: THREE.Color, t: number) => {
    pos.push(p.x, p.y, p.z);
    col.push(c.r, c.g, c.b);
    tint.push(t);
  };
  const c = new THREE.Color();
  /** Beira da malha (as arestas de uma face só) e a cor de cada ponto dela. */
  const rim = new Map<string, [number, number]>(), edgeTone = new Map<number, [number, number, number, number]>();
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
    const wood = crown !== null && Math.min(A.y, B.y, D.y) / top > 0.56 + n1 * 0.12 && up > (peakBase ? 0.12 : 0.3);
    if (!peakBase) {
      const lift = 1 + n2 * 0.05;
      // Neve por face, com a borda recortada: misturada de vértice em vértice, ela borrava a serra inteira num cinza só.
      // A linha segue a altura na serra inteira (ombro baixo fica sem ela): assenta no alto, onde a encosta a segura, e desce em línguas pelos vales; os paredões ficam na rocha.
      const line = (high + cy / PEAK.h) / 2;
      const cap = o.snow && line > 0.46 + n1 * 0.16 + hollow * 0.14 && (up > 0.34 + n2 * 0.06 || high > 0.86);
      for (const i of [a, b, d]) {
        const p = pts[i], v = upAt(i), h = Math.min(1, Math.max(0, p.y) / PEAK.h);
        const m1 = vnoise(p.x * 9 + 3, p.z * 9 + 7), m2 = vnoise(p.x * 23, p.z * 23);
        // Rocha: paredão escuro e frio, prateleira clara e quente, vale fundo.
        const f = lift * (mist ? 1.06 - 0.3 * h : 0.94 + 0.3 * h) * (1 + curve[i] * 0.3 + m2 * 0.06) * (0.74 + 0.38 * v);
        c.setRGB(f * (0.96 + 0.08 * v), f, f * (1.06 - 0.1 * v)).multiply(stone);
        let tn = 1;
        const lay = (to: THREE.Color, k: number, gain: number) => {
          if (k <= 0) return;
          c.lerp(tmp.copy(to).multiplyScalar(gain), k);
          tn *= 1 - k;
        };
        // Mato: sobe pelo pé e pelas prateleiras até um terço da altura, em línguas; nos paredões fica a rocha.
        // Rente ao chão ele cobre qualquer face, senão o pé corta o pasto numa linha reta.
        lay(foot, 1 - ramp(0, 0.11, p.y + m1 * 0.06), 0.9 + m2 * 0.1);
        lay(foot, ramp(0.44, 0.66, v + m1 * 0.12) * (1 - ramp(0.07, 0.24, p.y + m1 * 0.07 - curve[i] * 0.03)), 0.92 + m2 * 0.1);
        if (mist && p.y >= 0.018) lay(mist, mistAt(p.y) * 0.8, 1);
        if (cap) lay(SNOW, 1, 0.97 + Math.min(0, curve[i]) * 0.1);
        if (wood) lay(crown!, 1, 0.92 + curve[i] * 0.25 + m2 * 0.16);
        // A instância multiplica pela cor da rocha na proporção de `tn`: o vértice guarda a cor já dividida por ela.
        c.r /= 1 + (stone.r - 1) * tn, c.g /= 1 + (stone.g - 1) * tn, c.b /= 1 + (stone.b - 1) * tn;
        vert(p, c, tn);
        edgeTone.set(i, [c.r, c.g, c.b, tn]);
      }
      for (const [i, j] of [[a, b], [b, d], [d, a]]) if (!rim.delete(`${j},${i}`)) rim.set(`${i},${j}`, [i, j]);
      continue;
    }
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
        if (surface(x, z) > 0.03 || Math.hypot(x, z) > PEAK.r * 1.25) continue;
        stone(x, r * 0.2, z, r, 0.75, rockCol, 1);
        if (jit() < 0.6) stone(x + r * 1.5, r * 0.08, z + r * (jit() - 0.5) * 2, r * 0.55, 0.7, rockCol, 1);
      }
    });
    if (crown && peakBase) {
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

  // Saia: a beira desce reta para dentro do chão. Onde o terreno cai (a costa das Encostas) a serra continua até ele, em vez de pairar.
  for (const [i, j] of rim.values()) {
    const low = (k: number) => ({ x: pts[k].x, y: pts[k].y - SKIRT, z: pts[k].z });
    const put = (p: { x: number; y: number; z: number }, k: number) => {
      const [r, gr, bl, tn] = edgeTone.get(k)!;
      vert(p, c.setRGB(r, gr, bl), tn);
    };
    put(pts[j], j), put(pts[i], i), put(low(i), i);
    put(pts[j], j), put(low(i), i), put(low(j), j);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(tint), 1));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(tint.length), 1));
  g.computeVertexNormals();
  creaseNormals(g, peakBase ? 52 : 64, peakBase ? 0.65 : 0.82);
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

const peakTris = new Map<string, Float32Array>();
/** Os triângulos da malha cheia da serra, no molde do kit. As posições dependem só da neve e da mata no topo: uma malha por combinação. */
function peakMesh(o: { snow: boolean; crown?: unknown }): Float32Array {
  const key = `${o.snow ? 1 : 0}${o.crown !== undefined ? 1 : 0}${peakBase ? 'b' : ''}`;
  let p = peakTris.get(key);
  if (!p) {
    const g = peakGeometry({ snow: o.snow, foot: '#000', crown: o.crown !== undefined ? '#000' : undefined });
    p = g.getAttribute('position').array as Float32Array;
    g.dispose();
    peakTris.set(key, p);
  }
  return p;
}

const outlines = new Map<Float32Array, [number, number][]>();
/** Contorno da serra vista de cima (envoltória convexa, no molde do kit), com o pé que costuma ficar enterrado: a encosta que cai o descobre. */
export function peakOutline(o: { snow: boolean; crown?: unknown }): readonly [number, number][] {
  const mesh = peakMesh(o), found = outlines.get(mesh);
  if (found) return found;
  const pts: [number, number][] = [];
  for (let k = 0; k < mesh.length; k += 3) pts.push([mesh[k], mesh[k + 2]]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const p of list) {
      while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  const hull = [...half(pts), ...half(pts.reverse())];
  outlines.set(mesh, hull);
  return hull;
}

/**
 * Altura do alto da serra (a face mais alta da malha cheia) no ponto (x, z) do molde do kit, ou -Infinity fora dela. Lê a mesma
 * geometria que o `Lib` desenha, então quem pisa na serra (a cordada, o marco de pedras) acompanha as facetas de verdade.
 */
export function peakTop(o: { snow: boolean; crown?: unknown }, x: number, z: number): number {
  const p = peakMesh(o);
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

const perches = new Map<string, [number, number, number][]>();
/** Prateleiras da serra onde uma planta se segura, no molde do kit: [x, altura, z]. Com neve, só na metade de baixo; uma lista por combinação. */
export function peakPerches(o: { snow: boolean; crown?: unknown }): readonly [number, number, number][] {
  const key = `${o.snow ? 1 : 0}${o.crown !== undefined ? 1 : 0}`;
  let list = perches.get(key);
  if (!list) {
    list = [];
    const rng = mulberry32(0x7a11), e = 0.022;
    for (let i = 0; i < 1500; i++) {
      const x = (rng() * 2 - 1) * PEAK.r * 1.2, z = (rng() * 2 - 1) * PEAK.r * 1.2, y = peakTop(o, x, z);
      if (!(y > 0.05) || (o.snow && y > 0.3)) continue;
      const slope = Math.hypot(peakTop(o, x + e, z) - peakTop(o, x - e, z), peakTop(o, x, z + e) - peakTop(o, x, z - e)) / (2 * e);
      if (slope < 1.1) list.push([x, y, z]);
    }
    perches.set(key, list);
  }
  return list;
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
