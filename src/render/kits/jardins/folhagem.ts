import * as THREE from 'three/webgpu';
import type { Part } from '../../lib';
import { rnd, tuft, type Lod } from '../arvore';
import { curve, lathe, loft, secY, type V3 } from '../escultura';
import type { Prims } from '../inverno';

// As plantas dos jardins (`Theme.jardim`), num lote à parte do da casa: o material das copas (perenes), folha por folha, em três níveis
// como as árvores de miniatura (`CloseTrees`): 0 de perto, 1 na vista de jogo, 2 de longe. Quem poda é a tesoura: a massa (cúpula, cone,
// sebe) é lisa e a casca de folhas miúdas, curtas e rentes faz a borda. Moita solta, feto, touceira, roseta e flor têm o desenho delas.

type Col = THREE.ColorRepresentation;
type V2 = [number, number];
/** Marca no `vol.y` da planta de jardim, lida pelo material das copas (`crownSway`): quase não balança, e a face virada para o meio do kit
 * não escurece (5/3 zera essa sombra, que é feita para copa com um eixo só). */
const FIRME = 5 / 3;

/** Densidade e tamanho da folha por nível. */
const FOLHA = [0.0086, 0.0158, 0] as const, COBRE = [1.15, 0.72, 0] as const;

const GOLDEN = 0.6180339887;
const frac = (v: number) => v - Math.floor(v);

/** Junta partes sem índice numa só, com o `shade` e a normal delas. */
function junta(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'shade'] as const) {
    const size = k === 'shade' ? 1 : 3, arr = new Float32Array(gs.reduce((n, x) => n + x.attributes[k].array.length, 0));
    let o = 0;
    for (const x of gs) { arr.set(x.attributes[k].array as Float32Array, o); o += x.attributes[k].array.length; }
    g.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return g;
}

/** Malha solta de triângulos `v` (9 números cada), com a normal e a luz por vértice. */
const solta = (v: number[], n: number[], s: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
  g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(s), 1));
  return g;
};

/** Ruído suave por posição, para a luz correr em manchas pela massa podada. */
const mancha = (x: number, y: number, z: number, s: number) => 0.5 + 0.5 * Math.sin(x * 170 + s * 3.1 + 1.7 * Math.sin(z * 130 + s)) * Math.cos(z * 150 - y * 190 + s * 1.3);

export interface Folhas {
  /** Tamanho da folha e quantas, em vezes o padrão do nível. */
  folha?: number;
  cobre?: number;
  /** Quanto a ponta sai da massa, em folhas (padrão 0,2: podada; 0,5: solta). */
  solta?: number;
  /** Luz no pé e no alto. */
  luz?: [number, number];
  semente?: number;
  /** Cosseno do ângulo em que a quina da massa deixa de alisar (padrão -0,2: quase tudo redondo). */
  quina?: number;
}

export function folhagem(P: Prims, lod: Lod) {
  const verde: Part[] = [];
  /** `tint` das folhas = 1 (leva a pincelada e a luz de copa); das flores, 0 (a cor fica a que é). */
  const add = (geo: THREE.BufferGeometry, color: Col, folha = true, y0?: number, y1?: number) => {
    const p = geo.attributes.position, n = p.count, vol = new Float32Array(n * 2);
    geo.computeBoundingBox();
    const lo = y0 ?? geo.boundingBox!.min.y, h = Math.max(1e-4, (y1 ?? geo.boundingBox!.max.y) - lo);
    for (let i = 0; i < n; i++) { vol[i * 2] = Math.min(1, Math.max(0, (p.getY(i) - lo) / h)) * 0.72 + 0.16; vol[i * 2 + 1] = FIRME; }
    geo.setAttribute('vol', new THREE.BufferAttribute(vol, 2));
    if (!geo.attributes.shade) geo.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    verde.push({ geo, color, tint: folha ? 1 : 0 });
  };

  /** Normais alisadas por posição, menos onde a dobra passa de `quina`. */
  const alisa = (g: THREE.BufferGeometry, quina: number) => {
    g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal as THREE.BufferAttribute, at = new Map<string, number[]>();
    const key = (i: number) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i), l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
    const src = (n.array as Float32Array).slice();
    for (const l of at.values()) for (const i of l) {
      let x = 0, y = 0, z = 0;
      for (const j of l) if (src[i * 3] * src[j * 3] + src[i * 3 + 1] * src[j * 3 + 1] + src[i * 3 + 2] * src[j * 3 + 2] >= quina) { x += src[j * 3]; y += src[j * 3 + 1]; z += src[j * 3 + 2]; }
      const m = Math.hypot(x, y, z) || 1;
      n.setXYZ(i, x / m, y / m, z / m);
    }
  };

  /** Veste uma massa com a casca de folhas: elas nascem na superfície, repartidas pela área, com a luz e a normal da massa. */
  const folhar = (massa: THREE.BufferGeometry, color: Col, o: Folhas = {}) => {
    const g = massa.index ? massa.toNonIndexed() : massa;
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    alisa(g, o.quina ?? -0.2);
    g.computeBoundingBox();
    const p = g.attributes.position, nn = g.attributes.normal, y0 = g.boundingBox!.min.y, h = Math.max(1e-4, g.boundingBox!.max.y - y0), s = o.semente ?? 1;
    const [l0, l1] = o.luz ?? [0.72, 1.1];
    const luz = (x: number, y: number, z: number) => (l0 + (l1 - l0) * ((y - y0) / h)) * (0.84 + 0.3 * mancha(x, y, z, s));
    const sh = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) sh[i] = luz(p.getX(i), p.getY(i), p.getZ(i)) * (lod === 2 ? 1 : 0.86);
    g.setAttribute('shade', new THREE.BufferAttribute(sh, 1));
    if (lod === 2) return add(g, color);
    const size = FOLHA[lod] * (o.folha ?? 1), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), N = new THREE.Vector3(), F = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Vector3();
    const soma: number[] = [];
    let area = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
      F.crossVectors(b, c);
      // O fundo e o que fica rente ao chão não se veem.
      area += F.y < -0.55 * F.length() ? 0 : F.length() / 2;
      soma.push(area);
    }
    const n = Math.round((area / (size * size * 0.5)) * COBRE[lod] * (o.cobre ?? 1)), v: number[] = [], nor: number[] = [], tom: number[] = [];
    let t = 0;
    for (let i = 0; i < n; i++) {
      const alvo = ((i + 0.5) / n) * area;
      while (soma[t] < alvo && t < soma.length - 1) t++;
      let u = frac(i * GOLDEN + s * 0.37), w = frac(i * 0.7548777 + s * 0.71);
      if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const q = 1 - u - w, k = t * 3;
      M.set(0, 0, 0).addScaledVector(a.fromBufferAttribute(p, k), q).addScaledVector(b.fromBufferAttribute(p, k + 1), u).addScaledVector(c.fromBufferAttribute(p, k + 2), w);
      N.set(0, 0, 0).addScaledVector(a.fromBufferAttribute(nn, k), q).addScaledVector(b.fromBufferAttribute(nn, k + 1), u).addScaledVector(c.fromBufferAttribute(nn, k + 2), w).normalize();
      T.set(Math.abs(N.y) > 0.9 ? 1 : 0, Math.abs(N.y) > 0.9 ? 0 : 1, 0).cross(N).normalize();
      B.crossVectors(N, T);
      const r = rnd(i, s + 3) * Math.PI * 2, cs = Math.cos(r), sn = Math.sin(r), len = size * (0.75 + rnd(i + 40, s) * 0.55), sai = len * (o.solta ?? 0.2) * (0.6 + rnd(i + 70, s) * 0.8);
      const f = luz(M.x, M.y, M.z) * (0.93 + rnd(i + 9, s) * 0.16);
      const ponto = (al: number, la: number, out: number, k2: number) => {
        const x = cs * al - sn * la, y = sn * al + cs * la;
        v.push(M.x + T.x * x + B.x * y + N.x * out, Math.max(0.0006, M.y + T.y * x + B.y * y + N.y * out), M.z + T.z * x + B.z * y + N.z * out);
        nor.push(N.x, N.y, N.z);
        tom.push(f * k2);
      };
      ponto(-len * 0.42, -len * 0.42, 0.0004, 0.88);
      ponto(len * 0.58, 0, sai, 1.16);
      ponto(-len * 0.42, len * 0.42, 0.0004, 0.88);
    }
    // A folha é (pé, ponta, pé) no plano (T, B): anti-horário visto de fora.
    add(junta([g, solta(v, nor, tom)]), color, true, y0, y0 + h);
  };

  /** Uma flor aberta: cinco pétalas em volta do miolo, virada para `d`. */
  const flor = (at: V3, r: number, color: Col, miolo: Col | null = '#f2c83a', d: V3 = [0, 1, 0], taca = 0.35, petalas = 5) => {
    const D = new THREE.Vector3(...d).normalize(), T = new THREE.Vector3(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0).cross(D).normalize(), B = new THREE.Vector3().crossVectors(D, T);
    const v: number[] = [], n: number[] = [], s: number[] = [], g0 = frac(at[0] * 91 + at[2] * 57) * 6.28;
    const q = (a: number, ra: number, up: number, k: number) => {
      const x = Math.cos(a) * ra, y = Math.sin(a) * ra;
      v.push(at[0] + T.x * x + B.x * y + D.x * up, at[1] + T.y * x + B.y * y + D.y * up, at[2] + T.z * x + B.z * y + D.z * up);
      const nx = D.x - (T.x * x + B.x * y) * 0.4 / r, ny = D.y - (T.y * x + B.y * y) * 0.4 / r, nz = D.z - (T.z * x + B.z * y) * 0.4 / r, m = Math.hypot(nx, ny, nz) || 1;
      n.push(nx / m, ny / m, nz / m);
      s.push(k);
    };
    const m = lod === 2 ? 3 : lod === 1 ? 4 : petalas, w = (Math.PI / m) * 0.92;
    for (let i = 0; i < m; i++) {
      const a = g0 + (i / m) * Math.PI * 2;
      if (lod) { q(a - w * 1.08, r * 0.9, r * taca, 1.06); q(a + w * 1.08, r * 0.9, r * taca, 1.06); q(a, 0, 0, 0.72); continue; }
      q(a, 0, 0, 0.74); q(a - w * 1.05, r * 0.76, r * taca * 0.7, 0.96); q(a + w * 1.05, r * 0.76, r * taca * 0.7, 1.02);
      q(a - w * 1.05, r * 0.76, r * taca * 0.7, 0.96); q(a, r * 1.1, r * taca, 1.16); q(a + w * 1.05, r * 0.76, r * taca * 0.7, 1.02);
    }
    add(solta(v, n, s), color, false);
    if (miolo && lod === 0) {
      v.length = n.length = s.length = 0;
      for (let i = 0; i < 4; i++) { q((i / 4) * 6.2832, r * 0.27, r * 0.1, 0.9); q(((i + 1) / 4) * 6.2832, r * 0.27, r * 0.1, 0.9); q(0, 0, r * 0.34, 1.1); }
      add(solta(v, n, s), miolo, false);
    }
  };

  /** Lâmina curva dos dois lados: do pé `a`, sobe no rumo `ry` e pende na ponta. */
  const lamina = (a: V3, ry: number, len: number, w: number, alto: number, v: number[], n: number[], s: number[], k = lod === 0 ? 3 : lod === 1 ? 2 : 1) => {
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const em = (t: number): V3 => { const q = len * (1 - alto * 0.72) * t; return [a[0] + cs * q, a[1] + len * (alto * 1.7 * t - alto * 0.95 * t * t), a[2] + sn * q]; };
    for (let i = 0; i < k; i++) {
      const t0 = i / k, t1 = (i + 1) / k, p = em(t0), q = em(t1), l0 = w * Math.sin(Math.PI * (0.22 + t0 * 0.78)) * (t0 ? 1 : 0.9), l1 = i === k - 1 ? 0 : w * Math.sin(Math.PI * (0.22 + t1 * 0.78));
      const A: V3 = [p[0] - sn * l0, p[1], p[2] + cs * l0], C: V3 = [p[0] + sn * l0, p[1], p[2] - cs * l0], D: V3 = [q[0] - sn * l1, q[1], q[2] + cs * l1], E: V3 = [q[0] + sn * l1, q[1], q[2] - cs * l1];
      const tri = (x: V3, y: V3, z: V3, kx: number, ky: number, kz: number) => {
        v.push(...x, ...y, ...z, ...x, ...z, ...y);
        for (let j = 0; j < 6; j++) n.push(-cs * 0.35, 0.87, -sn * 0.35);
        s.push(kx, ky, kz, kx, kz, ky);
      };
      const f0 = 0.66 + t0 * 0.5, f1 = 0.66 + t1 * 0.5;
      tri(A, C, D, f0, f0, f1);
      if (l1) tri(C, E, D, f0, f1, f1);
    }
  };
  /** Touceira de folhas em fita (íris, lírio, capim, agapanto): `alto` 1 = em pé, 0,4 = caída. */
  const touceira = (x: number, z: number, h: number, n: number, color: Col, { w = 0.0032, alto = 0.86, y = 0, raio = 0.006, s = 1, dobras = undefined as number | undefined } = {}) => {
    const v: number[] = [], nn: number[] = [], sh: number[] = [], m = Math.max(3, Math.round(n * [1, 0.6, 0.4][lod])), g = lod === 2 ? 2 : lod === 1 ? 1.4 : 1;
    for (let i = 0; i < m; i++) {
      const a = i * 2.39996 + s, r = raio * Math.sqrt((i + 0.3) / m);
      lamina([x + Math.cos(a) * r, y, z + Math.sin(a) * r], a + (rnd(i, s) - 0.5) * 0.7, h * (0.78 + rnd(i + 5, s) * 0.4), w * g, Math.min(0.97, alto * (0.86 + rnd(i + 11, s) * 0.24)), v, nn, sh, dobras);
    }
    add(solta(v, nn, sh), color);
  };
  /** Feto: frondes em arco, cada uma com os folíolos dos dois lados. */
  const feto = (x: number, z: number, r: number, color: Col, { y = 0, n = 8, s = 1, alto = 0.62 } = {}) => {
    const v: number[] = [], nn: number[] = [], sh: number[] = [], m = lod === 2 ? 4 : lod === 1 ? 5 : n;
    for (let i = 0; i < m; i++) {
      const ry = i * (6.2832 / m) + (rnd(i, s) - 0.5) * 0.6 + s, len = r * (0.8 + rnd(i + 3, s) * 0.35), cs = Math.cos(ry), sn = Math.sin(ry);
      if (lod) { lamina([x, y + 0.002, z], ry, len * 1.25, r * 0.19, alto, v, nn, sh); continue; }
      const em = (t: number): V3 => [x + cs * len * t, y + 0.002 + len * (alto * 1.9 * t - alto * 1.55 * t * t), z + sn * len * t], pares = 6;
      for (let k = 0; k < pares; k++) {
        const t = 0.12 + (k / pares) * 0.82, p = em(t), q = em(Math.min(1, t + 0.17)), l = r * 0.27 * Math.sin(Math.PI * (0.3 + t * 0.66));
        for (const e of [1, -1]) {
          const tip: V3 = [q[0] - sn * l * e, q[1] - l * 0.18, q[2] + cs * l * e], T: V3[] = e > 0 ? [p, tip, q] : [p, q, tip];
          v.push(...T[0], ...T[1], ...T[2], ...T[0], ...T[2], ...T[1]);
          for (let j = 0; j < 6; j++) nn.push(-cs * 0.3, 0.9, -sn * 0.3);
          const f = 0.72 + t * 0.42;
          sh.push(...(e > 0 ? [f * 0.8, f * 1.1, f] : [f * 0.8, f, f * 1.1]), ...(e > 0 ? [f * 0.8, f, f * 1.1] : [f * 0.8, f * 1.1, f]));
        }
      }
    }
    add(solta(v, nn, sh), color);
  };
  /** Roseta de folhas largas (hosta, repolho, alface, caltha): as de fora deitadas, as de dentro em pé. */
  const roseta = (x: number, z: number, r: number, color: Col, { y = 0, n = 9, s = 1, fecha = 0.5, cor2 = color as Col } = {}) => {
    const m = lod === 2 ? 4 : lod === 1 ? 6 : n;
    for (const dentro of [false, true]) {
      const v: number[] = [], nn: number[] = [], sh: number[] = [], c = Math.max(3, dentro ? Math.floor(m * 0.45) : Math.ceil(m * 0.55));
      for (let i = 0; i < c; i++) {
        const a = (i / c) * 6.2832 + s + (dentro ? 0.5 : 0), R = r * (dentro ? 0.62 : 1), up = dentro ? 0.75 + fecha * 0.5 : 0.18 + fecha * 0.45, cs = Math.cos(a), sn = Math.sin(a), w = R * (dentro ? 0.52 : 0.46);
        const p = (t: number, l: number, h: number): V3 => [x + cs * R * t - sn * l, y + 0.0015 + R * h, z + sn * R * t + cs * l];
        const o = p(0.05, 0, 0.05), e = p(0.6, w, up * 0.62 + 0.1), d = p(0.6, -w, up * 0.62 + 0.1), t = p(1, 0, up * 0.82), mm = p(0.62, 0, up * 0.55);
        for (const [A, B2, C, ka, kb, kc] of [[o, e, mm, 0.62, 1.05, 0.86], [o, mm, d, 0.62, 0.86, 1.05], [mm, e, t, 0.86, 1.05, 1.16], [mm, t, d, 0.86, 1.16, 1.05]] as const) {
          v.push(...A, ...B2, ...C, ...A, ...C, ...B2);
          for (let j = 0; j < 6; j++) nn.push(-cs * 0.4, 0.86, -sn * 0.4);
          sh.push(ka, kb, kc, ka, kc, kb);
        }
      }
      add(solta(v, nn, sh), dentro ? cor2 : color);
    }
  };

  /** Flores pousadas na casca de uma cúpula: do alto para a borda, em espiral. */
  const salpica = (x: number, y: number, z: number, r: number, h: number, n: number, color: Col, miolo: Col | null, tam: number, s: number) => {
    const m = Math.max(3, Math.round(n * [1, 0.6, 0.34][lod])), g = [1, 1.25, 1.7][lod];
    for (let k = 0; k < m; k++) {
      const c = 0.98 - ((k + 0.5) / m) * 0.86, a = k * 2.39996 + s, q = Math.sqrt(1 - c * c), e = 0.95 + rnd(k, s) * 0.1;
      const d: V3 = [Math.cos(a) * q, c, Math.sin(a) * q];
      flor([x + d[0] * r * e, y + d[1] * h * e, z + d[2] * r * e], tam * g * (0.8 + rnd(k + 8, s) * 0.4), new THREE.Color(color).multiplyScalar(0.92 + rnd(k + 20, s) * 0.16), miolo, d);
    }
  };
  /** Moita podada em cúpula; com `flor`, coberta de flores abertas. */
  const moita = (x: number, z: number, r: number, color: Col, corFlor?: Col, h = r * 0.95, y = 0, s = 1, miolo: Col | null = null) => {
    const g = P.jitter(P.ico(1, lod === 2 || r < 0.014 ? 0 : 1), 0.1, Math.round(s * 7) + 3).scale(r * 0.95, h, r * 0.95).translate(x, y + h * 0.42, z);
    folhar(g, color, { semente: s, folha: Math.min(1.05, 0.72 + r * 9), cobre: r < 0.02 ? 0.8 : 1 });
    if (corFlor) salpica(x, y + h * 0.42, z, r, h, Math.round(10 + r * 620), corFlor, miolo, Math.min(0.0056, r * 0.22), s);
  };
  /** Moita solta, de galhos: três a cinco tufos de alturas diferentes, com as flores ou os frutos por cima. */
  const arbusto = (x: number, y: number, z: number, r: number, color: Col, { corFlor = null as Col | null, miolo = null as Col | null, s = 1, h = 0.85, n = 4, tam = 0.24, flores = 16 } = {}) => {
    for (let k = 0; k < n; k++) {
      const a = k * 2.2 + s, u = k ? 0.46 : 0, q = r * (k ? 0.62 + rnd(k, s) * 0.16 : 0.78), at: V3 = [x + Math.cos(a) * r * u, y + r * h * (k ? 0.5 + rnd(k + 4, s) * 0.3 : 0.86), z + Math.sin(a) * r * u];
      const p = tuft(q, at, Math.round(s * 5) + k * 3, lod, { s: [1, 0.86, 1], blunt: true, leaves: 1.5, mid: 1.4, flat: 0.25, lobes: 0.22, light: [0.7, 1.14], small: q < 0.018 });
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      if (g.attributes.nrm) { g.setAttribute('normal', g.attributes.nrm); g.deleteAttribute('nrm'); } else alisa(g, -0.2);
      for (const e of Object.keys(g.attributes)) if (!['position', 'normal', 'shade'].includes(e)) g.deleteAttribute(e);
      add(g, new THREE.Color(color).multiplyScalar(0.92 + rnd(k + 9, s) * 0.18), true, y, y + r * h * 1.6);
      if (corFlor) salpica(at[0], at[1], at[2], q, q * 0.84, flores / n + 1, corFlor, miolo, r * tam, s + k);
    }
  };
  /** Bola de florzinhas (hortênsia, agapanto, alho, gerânio): a massa da cor da flor com as pétalas na casca. */
  const bola = (x: number, y: number, z: number, r: number, color: Col, s = 1) => {
    const g = P.ico(1, 0).scale(r, r * 0.86, r).translate(x, y, z), de = verde.length;
    folhar(g, color, { semente: s, folha: 0.8, cobre: 0.85, solta: 0.3, luz: [0.74, 1.12] });
    for (const p of verde.slice(de)) p.tint = 0;
  };
  /** Sebe podada ao longo de um caminho: topo quase plano, lados que abrem um pouco no pé. */
  const sebe = (path: V2[], w: number, h: number, color: Col, fechado = false, y = 0) => {
    const n = path.length, perfil: V2[] = lod === 2 ? [[-w / 2, 0], [w / 2, 0], [w * 0.44, h], [-w * 0.44, h]] : [[-w / 2, 0], [w / 2, 0], [w * 0.49, h * 0.8], [w * 0.36, h], [-w * 0.36, h], [-w * 0.49, h * 0.8]];
    const rings = path.map(([x, z], k) => {
      const a = fechado || k ? path[(k + n - 1) % n] : path[k], b = fechado || k < n - 1 ? path[(k + 1) % n] : path[k];
      const u = [x - a[0], z - a[1]], v = [b[0] - x, b[1] - z], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1;
      let tx = u[0] / lu + v[0] / lv, tz = u[1] / lu + v[1] / lv;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      const m = 1 / Math.max(0.5, Math.hypot(v[0], v[1]) ? (v[0] / lv) * tx + (v[1] / lv) * tz : 1);
      return perfil.map(([s, e]) => [x - tz * s * m, y + e, z + tx * s * m] as V3);
    });
    if (fechado) rings.push(rings[0]);
    folhar(loft(rings, fechado ? [false, false] : [true, true]), color, { folha: Math.min(1.3, 0.95 + w * 14), cobre: 0.62, quina: 0.35, solta: 0.14, semente: Math.round(Math.abs(path[0][0] * 90 + path[0][1] * 50)) + 1 });
  };
  /** Teixo ou cipreste aparado: o perfil `[raio, altura]` torneado e vestido de folha. */
  const torneado = (x: number, z: number, perfil: V2[], color: Col, o: Folhas = {}) => folhar(lathe(perfil, lod === 0 ? 9 : lod === 1 ? 7 : 5, x, z), color, { solta: 0.16, ...o });
  /** Trepadeira por um caminho: tufos de folha encostados uns nos outros, com flores se houver. */
  const trepadeira = (path: V3[], r: number, passo: number, color: Col, corFlor: Col | null = null, s = 1, flores = 4) => {
    const L = path.slice(1).reduce((d, p, k) => d + Math.hypot(p[0] - path[k][0], p[1] - path[k][1], p[2] - path[k][2]), 0), n = Math.max(2, Math.round(L / (passo * (lod === 2 ? 1.7 : 1)))), c = path.length < 3 ? new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))) : new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    for (let k = 0; k <= n; k++) {
      const p = c.getPointAt(k / n), q = r * (0.75 + rnd(k, s) * 0.5) * (lod === 2 ? 1.25 : 1), y = p.y + (rnd(k + 3, s) - 0.5) * r * 0.5;
      folhar(P.jitter(P.ico(1, 0), 0.22, k + s).scale(q, q * 0.8, q).translate(p.x + (rnd(k + 6, s) - 0.5) * r * 0.6, y, p.z + (rnd(k + 7, s) - 0.5) * r * 0.6), new THREE.Color(color).multiplyScalar(0.9 + rnd(k + 2, s) * 0.2), { semente: k + s, folha: 0.85, solta: 0.42, cobre: 0.95 });
      if (corFlor) salpica(p.x, y, p.z, q, q * 0.8, flores, corFlor, null, r * 0.34, k + s);
    }
  };

  type Tipo = 'aberta' | 'tulipa' | 'iris' | 'espiga' | 'bola' | 'umbela';
  /** Flores de haste num canteiro: folhas em fita no pé, a haste e a cabeça do tipo pedido. */
  const flores = (pts: readonly V2[], h: number, r: number, cores: readonly Col[], folha: Col = '#4f7a3c', y = 0, tipo: Tipo = 'aberta', miolo: Col | null = '#f2c83a') => pts.forEach(([x, z], k) => {
    const H = h * (0.82 + rnd(k + 3, 5) * 0.36), px = x + (rnd(k, 5) - 0.5) * r, pz = z + (rnd(k + 60, 5) - 0.5) * r, cor = new THREE.Color(cores[k % cores.length]).multiplyScalar(0.93 + rnd(k + 30, 5) * 0.14), a = k * 2.4;
    const pe = !lod || k % 2 === 0;
    if (pe) touceira(px, pz, H * (tipo === 'iris' ? 0.95 : 0.66), tipo === 'iris' ? 5 : lod ? 3 : 2, folha, { dobras: lod ? 1 : 2, y, w: tipo === 'tulipa' ? r * 0.42 : r * 0.3, alto: tipo === 'iris' ? 0.95 : 0.8, raio: r * 0.35, s: k + 1 });
    const topo: V3 = [px + Math.cos(a) * r * 0.3, y + H, pz + Math.sin(a) * r * 0.3], g = lod === 2 ? 1.5 : lod === 1 ? 1.2 : 1;
    if (!lod || !pe || (lod === 1 && tipo !== 'tulipa')) { const v: number[] = [], n: number[] = [], s: number[] = []; haste([px, y, pz], topo, r * 0.11, v, n, s); add(solta(v, n, s), folha); }
    if (tipo === 'tulipa') taca(topo, r * 0.62 * g, r * 1.35 * g, cor);
    else if (tipo === 'espiga') espiga([topo[0], topo[1] - H * 0.38, topo[2]], H * 0.5, r * 0.52 * g, cor);
    else if (tipo === 'bola') bola(topo[0], topo[1], topo[2], r * 0.8, cor, k + 1);
    else if (tipo === 'umbela') { flor(topo, r * 1.1 * g, cor, null, [0, 1, 0], 0.2, 7); }
    else if (tipo === 'iris') {
      // Três pétalas em pé e três caídas.
      taca([topo[0], topo[1], topo[2]], r * 0.42 * g, r * 1.05 * g, cor);
      if (lod === 0) flor([topo[0], topo[1] + r * 0.1, topo[2]], r * 1.05, new THREE.Color(cor).multiplyScalar(0.82), '#f0c84a', [0, 1, 0], -0.4, 3);
    } else flor(topo, r * 0.95 * g, cor, miolo, [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35 + 0.25], 0.28, 5);
  });
  const haste = (a: V3, b: V3, r: number, v: number[], n: number[], s: number[]) => {
    for (let i = 0; i < 3; i++) {
      const p = (i / 3) * 6.2832, q = ((i + 1) / 3) * 6.2832, A: V3 = [a[0] + Math.cos(p) * r, a[1], a[2] + Math.sin(p) * r], B: V3 = [a[0] + Math.cos(q) * r, a[1], a[2] + Math.sin(q) * r];
      v.push(...A, ...b, ...B);
      const c = Math.cos((p + q) / 2), d = Math.sin((p + q) / 2);
      for (let j = 0; j < 3; j++) n.push(c * 0.8, 0.6, d * 0.8);
      s.push(0.7, 1, 0.7);
    }
  };
  /** Taça de tulipa: bojo fechado, com as pontas das pétalas recortadas. */
  const taca = (at: V3, r: number, h: number, color: Col) => {
    const m = lod === 2 ? 3 : lod === 1 ? 3 : 5, v: number[] = [], n: number[] = [], s: number[] = [];
    const p = (i: number, ra: number, y: number): V3 => { const a = (i / m) * 6.2832 + at[0] * 60; return [at[0] + Math.cos(a) * ra, at[1] + y, at[2] + Math.sin(a) * ra]; };
    const tri = (A: V3, B: V3, C: V3, ka: number, kb: number, kc: number) => {
      v.push(...A, ...B, ...C);
      for (const q of [A, B, C]) { const x = q[0] - at[0], z = q[2] - at[2], l = Math.hypot(x, z, r * 0.6); n.push((x / l) * 0.7, 0.72, (z / l) * 0.7); }
      s.push(ka, kb, kc);
    };
    for (let i = 0; i < m; i++) {
      const e: V3 = [at[0], at[1] - h * 0.1, at[2]], a = p(i, r, h * 0.42), b = p(i + 1, r, h * 0.42), t = p(i + 0.5, r * 0.62, h), i2 = p(i + 0.5, r * 0.25, h * 0.4);
      tri(e, a, b, 0.8, 1.04, 1.04); tri(b, a, t, 1.04, 1.04, 1.24);
      if (!lod) tri(b, a, i2, 1, 1, 0.72), tri(a, i2, t, 1, 0.72, 1.2);
    }
    // De longe, uma tampa funda no lugar do avesso das pétalas.
    if (lod) tri(p(0, r * 0.9, h * 0.5), p(2, r * 0.9, h * 0.5), p(1, r * 0.9, h * 0.5), 0.9, 0.9, 0.9);
    add(solta(v, n, s), color, false);
  };
  /** Espiga de flor (lavanda, delfínio, alecrim, malva): anéis de pétalas que afinam para o alto. */
  const espiga = (a: V3, h: number, r: number, color: Col, tomba: V2 = [0, 0]) => {
    const an = lod === 0 ? 3 : lod === 1 ? 2 : 1, v: number[] = [], n: number[] = [], s: number[] = [], m = 3;
    for (let k = 0; k < an; k++) {
      const t = k / an, y0 = a[1] + h * t, y1 = a[1] + h * (t + 1.35 / an), q = r * (1 - t * 0.55), cx = a[0] + tomba[0] * t, cz = a[2] + tomba[1] * t, ex = a[0] + tomba[0] * (t + 1 / an), ez = a[2] + tomba[1] * (t + 1 / an);
      for (let i = 0; i < m; i++) {
        const p = (i / m) * 6.2832 + k * 0.8, w = ((i + 1) / m) * 6.2832 + k * 0.8;
        v.push(cx + Math.cos(p) * q, y0, cz + Math.sin(p) * q, ex, y1, ez, cx + Math.cos(w) * q, y0, cz + Math.sin(w) * q);
        for (const u of [p, (p + w) / 2, w]) n.push(Math.cos(u) * 0.86, 0.5, Math.sin(u) * 0.86);
        s.push(0.78 + t * 0.25, 1.1 + t * 0.1, 0.78 + t * 0.25);
      }
    }
    add(solta(v, n, s), color, false);
  };
  /** Cacho pendurado (glicínia): a espiga de cabeça para baixo. */
  const cacho = (a: V3, h: number, r: number, color: Col) => {
    const de = verde.length;
    espiga([0, 0, 0], h, r, color);
    for (const p of verde.slice(de)) p.geo.rotateX(Math.PI).translate(...a);
  };
  /** Almofada de lavanda ou alecrim: folhagem cinza de onde as espigas saem abertas em leque. */
  const almofada = (x: number, z: number, r: number, folha: Col, cor: Col | null, { h = 0.026, n = 11, s = 1, y = 0 } = {}) => {
    touceira(x, z, h * 0.8, 8, folha, { w: r * 0.14, alto: 0.7, raio: r * 0.55, y, s, dobras: lod ? 1 : 2 });
    if (!cor) return void folhar(P.jitter(P.ico(1, 0), 0.2, s).scale(r, h * 0.55, r).translate(x, y + h * 0.3, z), folha, { semente: s, folha: 0.7, solta: 0.6 });
    const m = Math.max(3, Math.round(n * [1, 0.6, 0.45][lod]));
    for (let i = 0; i < m; i++) {
      const a = i * 2.39996 + s, t = 0.75 * Math.sqrt((i + 0.4) / m), H = h * (0.85 + rnd(i, s) * 0.3), dx = Math.cos(a) * r * t, dz = Math.sin(a) * r * t;
      espiga([x + dx, y + H * 0.42, z + dz], H * 0.62, r * [0.16, 0.24, 0.42][lod], new THREE.Color(cor).multiplyScalar(0.86 + rnd(i + 4, s) * 0.3), [dx * 0.55, dz * 0.55]);
    }
  };
  /** Folha larga e comprida (bananeira, helicônia): lâmina em V, rasgada na beira. */
  const folhao = (a: V3, ry: number, len: number, w: number, color: Col, alto = 0.6) => {
    const cs = Math.cos(ry), sn = Math.sin(ry), n = lod === 0 ? 6 : lod === 1 ? 3 : 2, v: number[] = [], nn: number[] = [], s: number[] = [];
    const eixo = (t: number): V3 => [a[0] + cs * len * t, a[1] + len * (alto * 2 * t - alto * 1.5 * t * t), a[2] + sn * len * t];
    const beira = (t: number, e: number, k: number): V3 => { const p = eixo(t), l = w * Math.sin(Math.PI * Math.min(0.96, t * 0.82 + 0.12)) * k; return [p[0] - sn * l * e, p[1] + l * 0.3, p[2] + cs * l * e]; };
    for (let i = 0; i < n; i++) for (const e of [1, -1]) {
      const p = eixo(i / n), q = eixo((i + 1) / n), A = beira(i / n, e, i % 2 && !lod ? 0.8 : 1), B = beira((i + 1) / n, e, 1), f = 0.8 + (i / n) * 0.34;
      for (const [x, y, z, kx, ky, kz] of [[p, A, q, 1.12, 0.9, 1.12], [A, B, q, 0.9, 0.94, 1.12]] as const) {
        const o = e > 0 ? [x, y, z] : [x, z, y], k = e > 0 ? [kx, ky, kz] : [kx, kz, ky];
        v.push(...o[0], ...o[1], ...o[2], ...o[0], ...o[2], ...o[1]);
        for (let j = 0; j < 6; j++) nn.push(-cs * 0.3 + sn * e * 0.25, 0.85, -sn * 0.3 - cs * e * 0.25);
        s.push(k[0] * f, k[1] * f, k[2] * f, k[0] * f, k[2] * f, k[1] * f);
      }
    }
    add(solta(v, nn, s), color);
  };
  /** Mancha de relva alta e florzinhas na beira de um caminho ou da água. */
  const beirada = (pts: readonly V2[], h: number, color: Col, corFlor: readonly Col[] = []) => pts.forEach(([x, z], k) => {
    touceira(x, z, h * (0.8 + rnd(k, 9) * 0.5), 7, new THREE.Color(color).multiplyScalar(0.9 + rnd(k + 4, 9) * 0.2), { w: 0.0024, alto: 0.72, raio: 0.009, s: k + 2 });
    if (corFlor.length && lod < 2 && k % 2 === 0) flor([x + 0.004, h * 0.9, z + 0.003], 0.0052, corFlor[k % corFlor.length]);
  });
  /** Tronquinho ou galho da planta. */
  const galho = (path: V3[], r0: number, r1: number, color: Col) => {
    const c = lod === 2 ? [path[0], path[path.length - 1]] : path.length > 2 ? curve(path, lod === 0 ? 6 : 3) : path, m = lod === 0 ? 5 : 3;
    const g = loft(c.map((p, k) => { const r = r0 + (r1 - r0) * (k / (c.length - 1)); return secY(p[1], r, r, m, 2, p[0], p[2]); }), [false, false]);
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (k !== 'position') q.deleteAttribute(k);
    alisa(q, -0.2);
    add(q, color, false);
  };

  /** Fruto pousado na planta. */
  const fruta = (at: V3, r: number, color: Col) => {
    const g = (lod ? P.oct(r * 1.15) : P.ico(r, 0)).translate(...at), q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (k !== 'position') q.deleteAttribute(k);
    alisa(q, -0.6);
    add(q, color, false);
  };

  /** O lote montado, no formato das copas (`nrm` e `shade` por vértice, `vol` da planta de jardim). */
  const monta = () => {
    const vols = verde.map((p) => p.geo.attributes.vol.array as Float32Array);
    for (const p of verde) { p.geo.setAttribute('nrm', p.geo.attributes.normal); }
    const g = P.kit(verde), vol = new Float32Array(g.attributes.position.count * 2);
    let o = 0;
    for (const a of vols) { vol.set(a, o); o += a.length; }
    g.setAttribute('vol', new THREE.BufferAttribute(vol, 2));
    return g;
  };
  return { lod, verde, monta, folhar, flor, touceira, feto, roseta, moita, arbusto, bola, sebe, torneado, trepadeira, flores, espiga, cacho, almofada, folhao, beirada, galho, fruta, salpica };
}
