import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/rng';
import { delaunay, vnoise } from './triangulate';

// Serras das peças por família (`Theme.relief.form`). A forma é um campo de altura contínuo (cristas, paredões, lombadas), e a malha sai
// dele por inserção gulosa: a cada volta entra o ponto onde a malha mais erra, então os triângulos vão para as cristas e os paredões, e não
// para a barra que o sopé (`mound.ts`) enterra. A versão de longe é a mesma sequência parada antes: a silhueta não muda na troca.
// As normais vêm do campo, mais fino que a malha. Neve e mata não são da malha: o vértice guarda em `glow` quanto o lugar as segura
// (0 a 1, meio = a divisa) e o material `crag` corta a borda no pixel.

export type SerraForm = 'alpina' | 'mesa' | 'cuesta' | 'velha' | 'pilares';

interface SerraOpts {
  form: SerraForm;
  snow: boolean;
  foot: THREE.ColorRepresentation;
  rock?: THREE.ColorRepresentation;
  /** Mata nos topos (`Theme.relief.canopy`): só a parte que a segura; a cor é do material. */
  canopy?: boolean;
  mist?: THREE.ColorRepresentation;
  far?: boolean;
}

/** Trecho de crista: ponta, altura, ponta, altura. */
type Ridge = readonly [number, number, number, number, number, number];
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

/** Distância ao trecho e a altura da crista no pé da perpendicular; `side` = de que lado do trecho o ponto fica. */
function toRidge(s: Ridge, x: number, z: number) {
  const dx = s[3] - s[0], dz = s[4] - s[1], l2 = dx * dx + dz * dz || 1e-9;
  const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / l2, 0, 1), px = x - s[0] - dx * t, pz = z - s[1] - dz * t;
  return { d: Math.hypot(px, pz), h: s[2] + (s[5] - s[2]) * t, side: Math.sign(dx * pz - dz * px) };
}
const chain = (...p: [number, number, number][]): Ridge[] => p.slice(1).map((b, i) => [p[i][0], p[i][1], p[i][2], ...b] as const);

// Os cumes ficam nos cones de `PEAK_CONES` (as reservas, o sopé e a cordada contam com eles): o principal no meio, os ombros em
// (0,21; 0,26), (-0,31; -0,19) e (0,19; -0,29).
const ALP_CREST = chain([0.27, 0.33, 0.1], [0.2, 0.25, 0.46], [0.11, 0.13, 0.43], [-0.02, 0.01, 0.74], [-0.12, -0.07, 0.52], [-0.21, -0.14, 0.61], [-0.37, -0.23, 0.12]);
const ALP_SPURS: Ridge[] = [
  // Dois braços com cume próprio, atravessados na crista: de ponta a serra também lê como maciço, não como um cone.
  ...chain([-0.02, 0.01, 0.72], [0.06, -0.09, 0.47], [0.14, -0.2, 0.58], [0.23, -0.35, 0.04]), ...chain([-0.02, 0.01, 0.7], [-0.1, 0.11, 0.42], [-0.17, 0.21, 0.52], [-0.27, 0.36, 0.02]),
  [0.19, 0.24, 0.45, 0.39, 0.13, 0.02], [0.11, 0.13, 0.42, 0.02, 0.37, 0.02], [-0.21, -0.14, 0.59, -0.1, -0.38, 0.04], [-0.21, -0.14, 0.58, -0.44, 0.02, 0.02], [0.05, 0.07, 0.56, 0.31, -0.06, 0.03],
];
const CUESTA_CREST = chain([0.31, 0.38, 0.08], [0.21, 0.27, 0.46], [0.07, 0.09, 0.6], [-0.06, -0.03, 0.66], [-0.2, -0.12, 0.55], [-0.35, -0.2, 0.4], [-0.43, -0.26, 0.06]);

/** Ruído de crista, 0 a 1. */
const ridged = (x: number, z: number) => 1 - Math.abs(vnoise(x, z));

/** Queda côncava a partir da crista: em pé perto dela, mansa no tálus. */
const fall = (d: number, steep: number) => (d < 0.1 ? steep * d : steep * 0.1 + (d - 0.1) * 1.3);

const FIELDS: Record<SerraForm, (x: number, z: number) => number> = {
  alpina(x0, z0) {
    const x = x0 + vnoise(x0 * 7 + 3, z0 * 7) * 0.028, z = z0 + vnoise(x0 * 7, z0 * 7 + 9) * 0.028;
    let h = 0;
    for (const s of ALP_CREST) {
      const r = toRidge(s, x, z);
      h = Math.max(h, r.h - fall(r.d, 2.1));
    }
    // Contrafortes mais finos que a crista: entre dois deles fica a calha, onde a neve desce.
    for (const s of ALP_SPURS) {
      const r = toRidge(s, x, z);
      h = Math.max(h, r.h - fall(r.d, 2.5));
    }
    return h + (ridged(x0 * 15 + 2, z0 * 15) - 0.5) * 0.045 * smooth(h, 0.05, 0.3);
  },
  mesa(x0, z0) {
    const a = vnoise(x0 * 6 + 1, z0 * 6 + 4), x = x0 + a * 0.03, z = z0 + vnoise(x0 * 6, z0 * 6 - 5) * 0.03;
    // Chapada: topo quase plano, paredão caneluado e tálus. Três mesas em degrau, a maior no meio.
    const table = (s: Ridge, r: number, wall: number) => {
      const q = toRidge(s, x, z), out = q.d - r + ridged(x0 * 13, z0 * 13 + 7) * 0.022;
      if (out < 0) return q.h - smooth(out, -0.07, 0) * 0.035;
      const cliff = q.h - 0.035 - wall * smooth(out, 0, 0.055);
      return cliff - 0.95 * Math.max(0, out - 0.035);
    };
    return Math.max(
      table([-0.16, -0.1, 0.56, 0.06, 0.04, 0.6], 0.15, 0.24),
      table([0.13, 0.18, 0.42, 0.24, 0.28, 0.4], 0.12, 0.16),
      table([-0.3, -0.2, 0.4, -0.34, -0.12, 0.38], 0.1, 0.15),
      table([0.17, -0.24, 0.26, 0.2, -0.29, 0.25], 0.08, 0.08),
    ) + a * 0.012;
  },
  cuesta(x0, z0) {
    const x = x0 + vnoise(x0 * 6 + 8, z0 * 6) * 0.025, z = z0 + vnoise(x0 * 6, z0 * 6 + 2) * 0.025;
    let best = 0;
    for (const s of CUESTA_CREST) {
      const r = toRidge(s, x, z), flute = ridged(x0 * 16 + 3, z0 * 16) * 0.02;
      // De um lado a laje de calcário desce mansa; do outro, paredão até meia altura e tálus.
      const drop = r.side > 0 ? 0.88 * r.d : 0.52 * r.h * smooth(r.d + flute, 0.015, 0.075) + 1.0 * Math.max(0, r.d - 0.03);
      best = Math.max(best, r.h - drop);
    }
    return best + (ridged(x0 * 11, z0 * 11) - 0.5) * 0.03 * smooth(best, 0.05, 0.3);
  },
  velha(x0, z0) {
    const x = x0 + vnoise(x0 * 5 + 2, z0 * 5) * 0.03, z = z0 + vnoise(x0 * 5, z0 * 5 + 6) * 0.03;
    // Lombadas redondas que se somam sem quina.
    let sum = 0;
    for (const [cx, cz, h, r] of [[-0.05, -0.02, 0.6, 0.33], [0.19, 0.22, 0.46, 0.27], [-0.29, -0.18, 0.44, 0.25], [0.18, -0.26, 0.28, 0.21]]) {
      const t = Math.hypot(x - cx, z - cz) / r;
      sum += (h * Math.max(0, 1 - t ** 2.1 * 0.62)) ** 5;
    }
    return sum ** 0.2 + (ridged(x0 * 9, z0 * 9) - 0.5) * 0.045;
  },
  pilares(x0, z0) {
    const x = x0 + vnoise(x0 * 9 + 2, z0 * 9) * 0.018, z = z0 + vnoise(x0 * 9, z0 * 9 + 6) * 0.018;
    let h = 0;
    // Torres de topo redondo e flanco em pé, num pedestal comum.
    for (const [cx, cz, top, r] of [[-0.03, 0.0, 0.76, 0.12], [-0.17, -0.1, 0.62, 0.1], [0.1, 0.12, 0.6, 0.105], [0.21, 0.25, 0.46, 0.1], [-0.31, -0.19, 0.46, 0.095], [0.1, -0.13, 0.5, 0.085], [0.2, -0.29, 0.32, 0.085], [-0.13, 0.17, 0.42, 0.085]]) {
      const d = Math.hypot(x - cx, z - cz) + (ridged(x0 * 14 + cx * 9, z0 * 14) - 0.5) * 0.02;
      h = Math.max(h, d < r ? top - 0.13 * (d / r) ** 2.4 : top - 0.13 - 4.2 * (d - r));
      h = Math.max(h, 0.3 * (top / 0.6) - 0.9 * Math.max(0, d - r * 0.5));
    }
    return h;
  },
};

/** Quanto a malha fica abaixo do campo: a barra mergulha no sopé. */
const SINK = 0.1;
/** Passo e meia largura da grade em que a malha é medida contra o campo. */
const STEP = 0.02, HALF = 36;

interface Point { x: number; y: number; z: number }

/** A malha: a barra, e daí os pontos de maior erro, até `count` pontos. */
function triangulate(field: (x: number, z: number) => number, count: number): { pts: Point[]; tris: [number, number, number][] } {
  // A grade é torta de propósito: numa grade regular quatro pontos caem no mesmo círculo e a triangulação fica com furos.
  const W = HALF * 2 + 1, grid = new Float32Array(W * W), gx = new Float32Array(W * W), gz = new Float32Array(W * W), jit = mulberry32(0x5e22a);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    gx[k] = (i - HALF + (jit() - 0.5) * 0.7) * STEP;
    gz[k] = (j - HALF + (jit() - 0.5) * 0.7) * STEP;
    grid[k] = Math.max(-0.02, field(gx[k], gz[k])) - SINK;
  }
  const at = (k: number): Point => ({ x: gx[k], y: grid[k], z: gz[k] });
  const pts: Point[] = [];
  const used = new Uint8Array(W * W);
  // Barra: em cada rumo, o último ponto em que o campo ainda sobe.
  // De perto ela é miúda e torta: onde o chão desce o pé fica à vista, e com lados compridos lia como um polígono recortado.
  const RIM = count > FAR_POINTS ? 34 : 16, rough = count > FAR_POINTS ? 1 : 0;
  for (let k = 0; k < RIM; k++) {
    const a = ((k + (jit() - 0.5) * 0.5 * rough) / RIM) * Math.PI * 2 + 0.1, c = Math.cos(a), n = Math.sin(a);
    let r = 0.68;
    while (r > 0.2 && field(c * r, n * r) <= 0) r -= 0.01;
    r *= 1 - rough * (0.03 + 0.03 * vnoise(c * 4 + 5, n * 4) + 0.045 * jit());
    pts.push({ x: c * r, y: -SINK, z: n * r });
  }
  let top = 0;
  for (let k = 0; k < grid.length; k++) if (grid[k] > grid[top]) top = k;
  pts.push(at(top));
  used[top] = 1;
  let tris = delaunay(pts);
  while (pts.length < count) {
    // De cada triângulo sai no máximo um ponto por volta; entram os piores.
    const worst: { e: number; k: number }[] = [];
    for (const [a, b, c] of tris) {
      const A = pts[a], B = pts[b], C = pts[c], det = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z);
      if (Math.abs(det) < 1e-9) continue;
      const lo = (p: number, q: number, r: number) => Math.max(0, Math.ceil(Math.min(p, q, r) / STEP) + HALF), hi = (p: number, q: number, r: number) => Math.min(W - 1, Math.floor(Math.max(p, q, r) / STEP) + HALF);
      let e = 0, at0 = -1;
      for (let j = lo(A.z, B.z, C.z); j <= hi(A.z, B.z, C.z); j++) for (let i = lo(A.x, B.x, C.x); i <= hi(A.x, B.x, C.x); i++) {
        const k = j * W + i;
        if (used[k]) continue;
        const x = gx[k] - C.x, z = gz[k] - C.z;
        const u = ((B.z - C.z) * x + (C.x - B.x) * z) / det, v = ((C.z - A.z) * x + (A.x - C.x) * z) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        // O que o sopé enterra pesa pouco: ali a malha pode ser grossa.
        const err = Math.abs(grid[k] - u * A.y - v * B.y - (1 - u - v) * C.y) * (0.4 + 0.6 * smooth(grid[k], 0, 0.2));
        if (err > e) (e = err), (at0 = k);
      }
      if (at0 >= 0) worst.push({ e, k: at0 });
    }
    if (!worst.length) break;
    worst.sort((p, q) => q.e - p.e || p.k - q.k);
    for (const { k } of worst.slice(0, Math.max(6, Math.min(count - pts.length, Math.ceil(pts.length * 0.28))))) {
      if (pts.length >= count) break;
      used[k] = 1;
      pts.push(at(k));
    }
    tris = delaunay(pts);
  }
  return { pts, tris: tris.filter((t) => t.some((i) => pts[i].y > -SINK + 0.012)) };
}

/** As formas são desenhadas nos cones de `PEAK_CONES` e abertas aqui: o que passa do sopé tem de ser o grosso da serra. */
const SPREAD = 1.18, RISE = 1.14;
/** Altura do campo em que a rocha sai do sopé, mais ou menos: dali para baixo ela mergulha depressa, senão a barra pousa no capim como um pano. Os contrafortes da alpina chegam ao chão mais mansos. */
const FOOT_LINE = 0.26, DIVE = 2.4, ALP_DIVE = 1.5;
const shape = (form: SerraForm) => (x: number, z: number) => {
  const h = FIELDS[form](x / SPREAD, z / SPREAD) * RISE;
  return h < FOOT_LINE ? FOOT_LINE - (FOOT_LINE - h) * (form === 'alpina' ? ALP_DIVE : DIVE) : h;
};
const edges = new Map<SerraForm, number[]>();
const NEAR_POINTS = 380, FAR_POINTS = 112;
const cache = new Map<string, ReturnType<typeof triangulate>>();

/** Quanto do vértice é a normal do campo (o resto é a da face: um pouco dos planos da escultura continua à vista). */
const FIELD_NORMAL = 0.82;

/** Distância (no molde do kit) do ponto à rocha à vista, que é a que passa do sopé; 0 dentro dela. */
export function serraReach(form: SerraForm, x: number, z: number): number {
  let o = edges.get(form);
  if (!o) {
    o = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      let r = 0.75;
      while (r > 0 && shape(form)(Math.cos(a) * r, Math.sin(a) * r) < FOOT_LINE) r -= 0.015;
      o.push(r);
    }
    edges.set(form, o);
  }
  const a = ((Math.atan2(z, x) / (Math.PI * 2) + 1) % 1) * 24, i = Math.floor(a) % 24, f = a - Math.floor(a);
  return Math.max(0, Math.hypot(x, z) - (o[i] * (1 - f) + o[(i + 1) % 24] * f));
}

export function serraGeometry(o: SerraOpts): THREE.BufferGeometry {
  const field = shape(o.form), key = `${o.form}${o.far ? 'f' : ''}`;
  let mesh = cache.get(key);
  if (!mesh) cache.set(key, (mesh = triangulate(field, o.far ? FAR_POINTS : NEAR_POINTS)));
  const { pts, tris } = mesh;
  const H = pts.reduce((m, p) => Math.max(m, p.y), 0);
  const foot = new THREE.Color(o.foot), stone = new THREE.Color(o.rock ?? '#ffffff'), mist = o.mist !== undefined ? new THREE.Color(o.mist) : null;
  const ramp = (a: number, b: number, v: number) => smooth(v, a, b);
  const c = new THREE.Color();
  // Por ponto: normal, cor da rocha já sombreada, peso da tinta e quanto a neve ou a mata se seguram ali.
  const nor: THREE.Vector3[] = [], col: number[] = [], tint: number[] = [], hold: number[] = [];
  for (const p of pts) {
    const { x, y, z } = p, f = (dx: number, dz: number) => field(x + dx, z + dz), e = 0.014, h0 = f(0, 0);
    const n = new THREE.Vector3(f(-e, 0) - f(e, 0), 2 * e, f(0, -e) - f(0, e)).normalize();
    nor.push(n);
    // Crista (+) ou calha (-) em duas escalas, e o céu que o ponto vê em volta.
    let near = 0, wide = 0, shut = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a), h1 = f(cx * 0.035, cz * 0.035), h2 = f(cx * 0.1, cz * 0.1);
      near += h1 / 8;
      wide += h2 / 8;
      shut += Math.max(0, Math.atan(Math.max((h1 - h0) / 0.035, (h2 - h0) / 0.1))) / (8 * 1.57);
    }
    const curve = clamp((h0 - near) * 22 + (h0 - wide) * 5, -1, 1), sky = 1 - shut;
    const up = n.y, h = clamp(y / 0.7, 0, 1), m1 = vnoise(x * 9 + 3, z * 9 + 7), m2 = vnoise(x * 23, z * 23);
    // Rocha: a calha escura e fria, a crista clara e quente.
    const v = (mist ? 1.08 - 0.3 * h : 0.92 + 0.26 * h) * (0.5 + 0.55 * sky) * (1 + curve * 0.26 + m2 * 0.05) * (0.86 + 0.22 * up);
    c.setRGB(v * (1 + 0.05 * curve), v, v * (1.03 - 0.07 * curve)).multiply(stone);
    let tn = 1;
    const lay = (to: THREE.Color, k: number, gain: number) => {
      if (k <= 0) return;
      c.r += (to.r * gain - c.r) * k, c.g += (to.g * gain - c.g) * k, c.b += (to.b * gain - c.b) * k;
      tn *= 1 - k;
    };
    // O capim pega nos patamares baixos. O pé fica de rocha: onde o terreno cai, uma barra cor de capim lia como um pano estendido.
    lay(foot, ramp(0.5, 0.72, up + m1 * 0.12) * ramp(0.06, 0.12, y) * (1 - ramp(0.16, 0.3, y + m1 * 0.08 + curve * 0.04)), 0.9 + m2 * 0.1);
    if (mist) lay(mist, (1 - ramp(0.02, 0.4, y)) * 0.7, 1);
    c.r /= 1 + (stone.r - 1) * tn, c.g /= 1 + (stone.g - 1) * tn, c.b /= 1 + (stone.b - 1) * tn;
    col.push(c.r, c.g, c.b);
    tint.push(tn);
    // Neve: assenta no alto e desce pelas calhas; a crista e o paredão a perdem. Mata: nos topos deitados, longe da beira do paredão.
    hold.push(o.snow ? clamp(0.5 + (y / H - 0.54) * 1.05 + (up - 0.46) * 1.6 - curve * 0.4, 0, 1)
      : o.canopy ? clamp(0.5 + (up - 0.66) * 1.7 + (y / H - 0.5) * 0.7 - Math.max(0, curve) * 0.2, 0, 1) : 0);
  }

  const n = tris.length * 3, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), color = new Float32Array(n * 3), tin = new Float32Array(n), glow = new Float32Array(n);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), F = new THREE.Vector3(), N = new THREE.Vector3();
  let w = 0;
  for (const t of tris) {
    const [p, q, r] = t.map((i) => pts[i]);
    F.crossVectors(A.set(q.x - p.x, q.y - p.y, q.z - p.z), B.set(r.x - p.x, r.y - p.y, r.z - p.z)).normalize();
    const order = F.y < 0 ? [t[0], t[2], t[1]] : t;
    if (F.y < 0) F.negate();
    for (const i of order) {
      N.copy(F).multiplyScalar(1 - FIELD_NORMAL).addScaledVector(nor[i], FIELD_NORMAL).normalize();
      pos.set([pts[i].x, pts[i].y, pts[i].z], w * 3);
      nrm.set([N.x, N.y, N.z], w * 3);
      color.set(col.slice(i * 3, i * 3 + 3), w * 3);
      tin[w] = tint[i];
      glow[w++] = hold[i];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(tin, 1));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return g;
}

/**
 * A serra com a cobertura já na malha, para quem não vai no material `crag` (a montanha do túnel do viaduto): a rocha recebe `rock` e
 * cada triângulo atravessado pela divisa (`glow` = meio) é cortado nela, com vértices próprios de cada lado. Pintar o vértice inteiro
 * deixaria a cor correr pelo triângulo, e a borda da neve sairia borrada. Dois triângulos vizinhos cortam a aresta comum no mesmo ponto.
 */
export function paintCover(src: THREE.BufferGeometry, rock: THREE.Color, cover: THREE.Color): THREE.BufferGeometry {
  const from = src.index ? src.toNonIndexed() : src, names = Object.keys(from.attributes);
  const read = names.map((k) => from.attributes[k] as THREE.BufferAttribute), out: number[][] = names.map(() => []);
  const C = names.indexOf('color'), TI = names.indexOf('tint'), G = names.indexOf('glow');
  type Vert = number[][];
  const vert = (i: number): Vert => read.map((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)));
  // Sempre do lado de baixo para o de cima, para a conta da aresta comum dar o mesmo número nos dois triângulos.
  const cut = (a: Vert, b: Vert): Vert => {
    const [lo, hi] = a[G][0] < b[G][0] ? [a, b] : [b, a], t = (0.5 - lo[G][0]) / (hi[G][0] - lo[G][0]);
    return lo.map((v, k) => v.map((x, j) => x + (hi[k][j] - x) * t));
  };
  const emit = (held: boolean, ...poly: Vert[]) => {
    for (let k = 1; k + 1 < poly.length; k++)
      for (const v of [poly[0], poly[k], poly[k + 1]]) {
        const t = v[TI][0], c = v[C], rgb = held ? cover.toArray() : [c[0] * (1 - t + t * rock.r), c[1] * (1 - t + t * rock.g), c[2] * (1 - t + t * rock.b)];
        v.forEach((x, n) => out[n].push(...(n === C ? rgb : n === TI || n === G ? [0] : x)));
      }
  };
  for (let i = 0; i < read[G].count; i += 3) {
    let v = [vert(i), vert(i + 1), vert(i + 2)];
    const up = v.map((x) => x[G][0] > 0.5), n = up.filter(Boolean).length;
    if (n % 3 === 0) {
      emit(n === 3, ...v);
      continue;
    }
    // O vértice sozinho do lado dele vem primeiro, sem inverter a face.
    const one = up.indexOf(n === 1);
    v = [v[one], v[(one + 1) % 3], v[(one + 2) % 3]];
    const p = cut(v[0], v[1]), q = cut(v[0], v[2]);
    emit(n === 1, v[0], p, q);
    emit(n !== 1, p, v[1], v[2], q);
  }
  const g = new THREE.BufferGeometry();
  names.forEach((k, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[n]), read[n].itemSize)));
  return g;
}
