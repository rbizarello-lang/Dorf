// Molde dos maciços da cordilheira do entorno (`core/ranges.ts`, `render/rangeLayer.ts`): a forma, sem three.js. Fica no núcleo porque a
// lei da vista precisa da forma de verdade (os ombros ficam acima do cone do cume) e os testes a conferem em Node. Só aparência.
import { mulberry32 } from './rng';

/** Moldes diferentes de maciço (cada um é um lote no render). */
export const MASSIF_KINDS = 3;
/**
 * Divisões da grade do molde por lado: cheia (Alta e acima) e leve (Baixa e Média). A rodada 4 da D61 passou de 11 e 7 para 17 e 10:
 * com 11 as faces eram tão grandes que a montanha lia como pirâmide de papel, e a crista recortada (`detail`) não cabia na malha.
 */
export const MASSIF_CELLS = 17;
export const MASSIF_CELLS_LIGHT = 10;

/**
 * Forma do maciço: cada paisagem tem a sua montanha.
 *  - `serra`: cume e ombros em crista, encosta côncava com cristas e grotas (Alpes, fiordes);
 *  - `domo`: morros redondos que se encostam, de topo largo e pé suave (mar de morros, Apalaches);
 *  - `mesa`: chapada de topo chato, paredão e talude, com a borda recortada por grotas (falésias do deserto, tufo);
 *  - `vulcao`: um cone só, de flancos côncavos e pé muito largo (o vulcão solitário no horizonte).
 */
export type MassifForm = 'serra' | 'domo' | 'mesa' | 'vulcao';
export const MASSIF_FORMS: readonly MassifForm[] = ['serra', 'domo', 'mesa', 'vulcao'];
/** Semente de cada forma (a `serra` fica em 0: os moldes dela são os de antes das formas). */
const FORM_SEED: Record<MassifForm, number> = { serra: 0, domo: 0x1d0e0, mesa: 0x2e5a0, vulcao: 0x3f0c0 };

interface Summit {
  x: number;
  z: number;
  r: number;
  h: number;
  lobes: number;
  phase: number;
}

export interface MassifMould {
  /**
   * Triângulos soltos (x, y, z), face para cima, e o que o material lê de cada vértice: no vermelho e no azul o tom da faceta, no
   * verde a forma do lugar (0,5 = encosta lisa, acima disso crista, abaixo grota: `MOULD_CURV`).
   */
  pos: Float32Array;
  col: Float32Array;
  /** Normal suave de cada vértice (a do campo de alturas, não a da faceta): o material mistura as duas. */
  nrm: Float32Array;
}

/** Quanto da curvatura (altura do nó menos a média em volta, em partes do passo da grade) vale 1 no canal verde. */
const MOULD_CURV = 0.8;

/** Ruído de valor 2D, determinístico (0 a 1), para o recorte das cristas. Sem `Math.random`: o molde é o mesmo em toda máquina. */
function vnoise(x: number, z: number, seed: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = x - xi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const at = (i: number, j: number) => {
    let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ seed;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const a = at(xi, zi), b = at(xi + 1, zi), c = at(xi, zi + 1), d = at(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Recorte da forma (rodada 4 da D61): soma ao campo liso dos cumes um relevo miúdo, para a silhueta deixar de ser polígono e a
 * encosta ganhar costelas. Na serra é ruído em crista (|ruído| invertido: arestas finas e vales largos), mais forte no alto, que é
 * onde a rocha fica nua; o domo só ondula; a mesa guarda o topo chato e recorta o talude; o vulcão ganha sulcos de erosão.
 */
function detail(form: MassifForm, x: number, z: number, h: number, seed: number): number {
  if (h <= 0) return h;
  const ridged = (f: number, s: number) => 1 - Math.abs(2 * vnoise(x * f, z * f, s) - 1);
  if (form === 'serra') {
    const n = 0.6 * ridged(2.6, seed) + 0.4 * ridged(5.3, seed ^ 0x9e37);
    return h + 0.13 * (n - 0.55) * Math.min(1, h / 0.3);
  }
  if (form === 'domo') return h + 0.05 * (vnoise(x * 2.2, z * 2.2, seed) - 0.5) * Math.min(1, h / 0.2);
  if (form === 'mesa') {
    // O topo (acima de 0,93) fica chato; o paredão e o talude ganham reentrâncias.
    const wall = h < 0.93 ? 1 : Math.max(0, (0.98 - h) / 0.05);
    return h + 0.06 * (ridged(3.4, seed) - 0.55) * wall * Math.min(1, h / 0.15);
  }
  return h + 0.05 * (ridged(4.2, seed) - 0.55) * Math.min(1, h / 0.25) * (1 - h);
}

/** Mesa: até onde vai o topo chato, onde acaba o paredão (em partes do raio) e a altura do pé do paredão. */
const MESA_TOP = 0.5;
const MESA_WALL = 0.63;
const MESA_FOOT = 0.4;

/**
 * Altura (0 a 1) de um cume da forma a `t` do eixo dele (0 no eixo, 1 no pé) e o quanto o raio cresce na crista (`ridge` 1) em
 * relação à grota (`ridge` 0). O pé nunca passa de 1,2 raio do cume: é o que a conta dos ombros supõe.
 */
function slope(form: MassifForm, t: number, ridge: number): number {
  if (form === 'serra') return Math.pow(1 - t, 1.28) * (0.9 + 0.1 * ridge);
  // Redondo em cima e deitado no pé; a crista quase não pesa (morro não tem aresta).
  if (form === 'domo') return Math.pow(1 - t * t, 1.7) * (0.96 + 0.04 * ridge);
  if (form === 'mesa') {
    if (t < MESA_TOP) return 1 - 0.05 * (t / MESA_TOP);
    if (t < MESA_WALL) return 0.95 + (MESA_FOOT - 0.95) * ((t - MESA_TOP) / (MESA_WALL - MESA_TOP));
    return MESA_FOOT * Math.pow(1 - (t - MESA_WALL) / (1 - MESA_WALL), 1.15);
  }
  // Vulcão: flanco bem côncavo (metade da altura já a um quinto do raio) e sulcos de erosão rasos.
  return Math.pow(1 - t, 2.3) * (0.94 + 0.06 * ridge);
}
const girth = (form: MassifForm, ridge: number): number =>
  form === 'serra' ? 0.82 + 0.36 * ridge : form === 'domo' ? 0.9 + 0.2 * ridge : form === 'mesa' ? 0.78 + 0.42 * Math.pow(ridge, 0.7) : 0.95 + 0.07 * ridge;

/** Os cumes do molde `kind` da forma: o principal (altura 1) e os ombros, cada um com o seu raio, a sua altura e os seus lobos. */
function summitsOf(form: MassifForm, kind: number, rng: () => number): Summit[] {
  const axis = rng() * Math.PI;
  const ax = Math.cos(axis), az = Math.sin(axis);
  if (form === 'vulcao') {
    const out: Summit[] = [{ x: (rng() - 0.5) * 0.06, z: (rng() - 0.5) * 0.06, r: 0.93, h: 1, lobes: 9 + kind * 2, phase: rng() * 6.28 }];
    // Um cone parasita no flanco em dois dos três moldes (a cratera lateral dos vulcões de verdade).
    if (kind > 0) {
      const t = 0.3 + rng() * 0.12;
      out.push({ x: ax * t, z: az * t, r: 0.16, h: 0.36 + rng() * 0.08, lobes: 5, phase: rng() * 6.28 });
    }
    return out;
  }
  const main = form === 'serra' ? 0.78 : form === 'domo' ? 0.76 : 0.74;
  const out: Summit[] = [{ x: (rng() - 0.5) * 0.1, z: (rng() - 0.5) * 0.1, r: main, h: 1, lobes: form === 'domo' ? 3 + (kind % 2) : 5 + (kind % 2), phase: rng() * 6.28 }];
  const extra = 2 + (kind % 2);
  for (let k = 0; k < extra; k++) {
    // Ombros alternados dos dois lados do cume, cada vez mais longe e mais baixos, um pouco fora da linha.
    const side = k % 2 ? -1 : 1;
    if (form === 'serra') {
      const t = side * (0.3 + 0.12 * k + rng() * 0.1);
      const off = (rng() - 0.5) * 0.26;
      const x = ax * t - az * off, z = az * t + ax * off;
      const r = Math.min(0.5 - 0.05 * k + rng() * 0.08, 0.95 - Math.hypot(x, z)) / 1.18;
      out.push({ x, z, r, h: 0.74 - 0.12 * k + rng() * 0.1, lobes: 4 + Math.floor(rng() * 3), phase: rng() * 6.28 });
      continue;
    }
    // Morros: vizinhos quase da altura do principal, bem encostados. Mesas: degraus e testemunhos mais baixos, mais afastados.
    const dome = form === 'domo';
    const t = side * ((dome ? 0.34 : 0.42) + 0.1 * k + rng() * 0.1);
    const off = (rng() - 0.5) * (dome ? 0.4 : 0.3);
    const x = ax * t - az * off, z = az * t + ax * off;
    const r = Math.min((dome ? 0.56 : 0.46) - 0.05 * k + rng() * 0.08, 0.96 - Math.hypot(x, z)) / 1.2;
    const h = dome ? 0.84 - 0.1 * k + rng() * 0.1 : 0.66 - 0.12 * k + rng() * 0.14;
    out.push({ x, z, r, h, lobes: dome ? 3 + Math.floor(rng() * 2) : 4 + Math.floor(rng() * 3), phase: rng() * 6.28 });
  }
  return out;
}

/**
 * Molde de um maciço na medida 1 (pegada de raio 1, cume principal de altura 1): um campo de alturas facetado, união de um cume
 * principal e de dois ou três ombros ao longo de uma linha de cumeada, cada um com cristas e grotas (o raio varia com o ângulo em
 * dente de serra). Um campo só, e não cones que se atravessam: os cumes ficam ligados por selas, como numa serra de verdade. A
 * forma (`MassifForm`) troca o perfil de cada cume e o arranjo dos ombros. A cor do vértice é só o tom da faceta (o material põe
 * mata, pasto, rocha e neve pela cota do mundo).
 */
export function massifMould(form: MassifForm, kind: number, cells: number): MassifMould {
  const rng = mulberry32(0x5e22a1 + kind * 7919 + FORM_SEED[form]);
  const summits = summitsOf(form, kind, rng);
  const noiseSeed = 0x4d3a1 + kind * 977 + FORM_SEED[form];
  const smooth = (x: number, z: number) => {
    let best = 0;
    for (const s of summits) {
      const dx = x - s.x, dz = z - s.z;
      const turn = (Math.atan2(dz, dx) * s.lobes) / (Math.PI * 2) + s.phase;
      // Dente de serra: 1 na crista, 0 na grota.
      const ridge = Math.abs(2 * (turn - Math.floor(turn)) - 1);
      const t = Math.hypot(dx, dz) / (s.r * girth(form, ridge));
      if (t < 1) best = Math.max(best, s.h * slope(form, t, ridge));
    }
    return best;
  };
  // O recorte nunca leva ao chão um ponto que estava acima dele: a pegada é a do campo liso.
  const carved = (x: number, z: number) => {
    const h = smooth(x, z);
    return h > 0 ? Math.max(0.004, detail(form, x, z, h, noiseSeed)) : h;
  };
  // O ponto mais alto volta a ter altura 1 depois do recorte (é a medida que `ranges.ts` usa), medido nos cumes e numa grade fina:
  // nenhum vértice passa de 1, e o máximo que cai entre as amostras deixa o molde no máximo ~3% mais baixo (o domo), o que só folga as leis.
  let peak = Math.max(...summits.map((s) => carved(s.x, s.z)), 1e-6);
  for (let j = 0; j <= 48; j++) for (let i = 0; i <= 48; i++) peak = Math.max(peak, carved(-1 + i / 24, -1 + j / 24));
  const height = (x: number, z: number) => carved(x, z) / peak;
  // Grade triangular (linhas alternadas deslocadas meio passo), com cada nó sorteado em até 28% do passo.
  const step = 2 / cells, rows = Math.ceil(2 / (step * 0.866)) + 1, cols = cells + 2;
  const node: [number, number, number][] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = -1 - step * 0.5 + (i + (j & 1) * 0.5 + (rng() - 0.5) * 0.56) * step;
      const z = -1 + (j + (rng() - 0.5) * 0.56) * step * 0.866;
      node.push([x, 0, z]);
    }
  }
  // O nó mais perto de cada cume vai para o cume: a ponta existe na malha.
  for (const s of summits) {
    let near = 0, nd = Infinity;
    node.forEach((n, k) => {
      const d = Math.hypot(n[0] - s.x, n[2] - s.z);
      if (d < nd) {
        nd = d;
        near = k;
      }
    });
    node[near][0] = s.x;
    node[near][2] = s.z;
  }
  const nrm: [number, number, number][] = [];
  const curv: number[] = [];
  const e = step * 0.5;
  for (const n of node) {
    const h = height(n[0], n[2]);
    // Fora do maciço o nó afunda um pouco: a encosta entra no chão do vale em vez de acabar numa quina no ar.
    n[1] = h > 0 ? h : -0.035;
    // Normal do campo (diferença central) e curvatura: o nó contra a média de seis pontos a um passo (crista > 0, grota < 0).
    const gx = (height(n[0] + e, n[2]) - height(n[0] - e, n[2])) / (2 * e);
    const gz = (height(n[0], n[2] + e) - height(n[0], n[2] - e)) / (2 * e);
    const l = Math.hypot(gx, 1, gz);
    nrm.push(h > 0 ? [-gx / l, 1 / l, -gz / l] : [0, 1, 0]);
    let ring = 0;
    for (let a = 0; a < 6; a++) ring += height(n[0] + Math.cos((a * Math.PI) / 3) * step, n[2] + Math.sin((a * Math.PI) / 3) * step);
    curv.push(h > 0 ? Math.max(-1, Math.min(1, (h - ring / 6) / (step * MOULD_CURV))) : 0);
  }
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    const A = node[a], B = node[b], C = node[c];
    if (Math.max(A[1], B[1], C[1]) <= 0) return;
    const ux = B[0] - A[0], uz = B[2] - A[2];
    const vx = C[0] - A[0], vz = C[2] - A[2];
    // Face para cima: o y da normal (u × v) positivo.
    const order = uz * vx - ux * vz >= 0 ? [a, b, c] : [a, c, b];
    const tone = 0.86 + rng() * 0.26;
    for (const k of order) {
      const p = node[k];
      pos.push(p[0], p[1], p[2]);
      col.push(tone, 0.5 + 0.5 * curv[k], tone);
      nor.push(...nrm[k]);
    }
  };
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < cols; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      if (j & 1) {
        tri(a, b, d);
        tri(a, d, c);
      } else {
        tri(a, b, c);
        tri(b, d, c);
      }
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), nrm: new Float32Array(nor) };
}

export interface MassifProfile {
  /** Até onde a parte de cima do chão chega, em raios da pegada (o pé de verdade, contando a aresta que cruza o chão). */
  reach: number;
  /**
   * Coroa: os pontos [distância ao eixo, altura] do molde que nenhum outro vence nas duas medidas ao mesmo tempo. É o que a lei da
   * vista precisa: um raio que passa por cima de todos eles passa por cima do maciço inteiro, em qualquer giro.
   */
  crown: readonly (readonly [number, number])[];
  /**
   * Teto: a maior altura da SUPERFÍCIE do molde a `k · ROOF_STEP` raios do eixo ou mais longe (não cresce com `k`). A coroa, só de
   * vértices, não serve para isso: a face entre um vértice de perto e um de longe passa acima dos vértices de longe. Sai exato de
   * cada triângulo (`faceTop`), cheio e leve.
   */
  roof: readonly number[];
}

/** Passo da tabela do teto (`MassifProfile.roof`), em raios da pegada. */
export const ROOF_STEP = 1 / 48;

/**
 * A maior altura do triângulo (vértices em `p[t .. t+8]`) entre os pontos a `rho` ou mais do eixo; 0 se não há nenhum acima do chão.
 * A altura é linear no triângulo, então o máximo fora do disco de raio `rho` fica num vértice de fora, num cruzamento de aresta com
 * o círculo ou no ponto do círculo para onde a face sobe (se ele cai dentro do triângulo).
 */
function faceTop(p: Float32Array, t: number, rho: number): number {
  let top = 0;
  for (let a = 0; a < 3; a++) {
    const i = t + a * 3, j = t + ((a + 1) % 3) * 3;
    const x = p[i], y = p[i + 1], z = p[i + 2], dx = p[j] - x, dy = p[j + 1] - y, dz = p[j + 2] - z;
    if (x * x + z * z >= rho * rho) top = Math.max(top, y);
    const qa = dx * dx + dz * dz, qb = 2 * (x * dx + z * dz), qc = x * x + z * z - rho * rho;
    const disc = qb * qb - 4 * qa * qc;
    if (qa > 0 && disc >= 0) {
      const root = Math.sqrt(disc);
      for (const u of [(-qb - root) / (2 * qa), (-qb + root) / (2 * qa)]) if (u >= 0 && u <= 1) top = Math.max(top, y + dy * u);
    }
  }
  // O ponto do círculo na direção em que a face sobe: y = y0 + gx·(x - x0) + gz·(z - z0) no plano do triângulo.
  const x0 = p[t], y0 = p[t + 1], z0 = p[t + 2];
  const ux = p[t + 3] - x0, uy = p[t + 4] - y0, uz = p[t + 5] - z0, vx = p[t + 6] - x0, vy = p[t + 7] - y0, vz = p[t + 8] - z0;
  const det = ux * vz - uz * vx;
  if (Math.abs(det) > 1e-12 && rho > 0) {
    const gx = (uy * vz - vy * uz) / det, gz = (ux * vy - vx * uy) / det, g = Math.hypot(gx, gz);
    if (g > 1e-12) {
      const px = (rho * gx) / g - x0, pz = (rho * gz) / g - z0;
      const a = (px * vz - pz * vx) / det, b = (ux * pz - uz * px) / det;
      if (a >= 0 && b >= 0 && a + b <= 1) top = Math.max(top, y0 + uy * a + vy * b);
    }
  }
  return top;
}

/** Dos pares [longe, alto], os que nenhum outro vence nas duas medidas: do mais longe para o mais perto, fica quem sobe. */
function pareto(pts: [number, number][]): [number, number][] {
  pts.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const out: [number, number][] = [];
  let top = 0;
  for (const p of pts) {
    if (p[1] > top) {
      top = p[1];
      out.push(p);
    }
  }
  return out;
}

const PROFILES = new Map<string, MassifProfile>();

/** Perfil do molde `kind` da forma, do molde cheio e do leve juntos (o render troca um pelo outro pela qualidade). Calculado uma vez. */
export function massifProfile(form: MassifForm, kind: number): MassifProfile {
  const k = ((kind % MASSIF_KINDS) + MASSIF_KINDS) % MASSIF_KINDS;
  const id = form + k;
  const done = PROFILES.get(id);
  if (done) return done;
  const pts: [number, number][] = [];
  const roof: number[] = [];
  const moulds: Float32Array[] = [];
  let reach = 0;
  for (const cells of [MASSIF_CELLS, MASSIF_CELLS_LIGHT]) {
    const { pos } = massifMould(form, k, cells);
    moulds.push(pos);
    for (let t = 0; t < pos.length; t += 9) {
      for (let a = 0; a < 3; a++) {
        const i = t + a * 3, j = t + ((a + 1) % 3) * 3;
        const y = pos[i + 1];
        if (y > 0) {
          const rho = Math.hypot(pos[i], pos[i + 2]);
          pts.push([rho, y]);
          reach = Math.max(reach, rho);
        }
        // A aresta que cruza o chão: o ponto em que ela sai da terra também é pé.
        const y2 = pos[j + 1];
        if (y > 0 !== y2 > 0) {
          const u = y / (y - y2);
          reach = Math.max(reach, Math.hypot(pos[i] + (pos[j] - pos[i]) * u, pos[i + 2] + (pos[j + 2] - pos[i + 2]) * u));
        }
      }
    }
  }
  // O teto, degrau a degrau para fora, até passar do pé (o último degrau é 0).
  for (let n = 0; ; n++) {
    let top = 0;
    for (const pos of moulds) for (let t = 0; t < pos.length; t += 9) top = Math.max(top, faceTop(pos, t, n * ROOF_STEP));
    roof.push(top);
    if (top <= 0) break;
  }
  const profile = { reach, crown: pareto(pts), roof };
  PROFILES.set(id, profile);
  return profile;
}
