// Marcos da A7 (direção de arte, decisão 6): os 17 marcos que o Astra modelou no Blender (`scripts/blender/marcos.py` e
// `paisagens.py`, PRs #259 e #261) e que o Roger aprovou, gerados aqui em código a partir do porte das mesmas funções
// (`marcos-oficina.ts`, `marcos-a.ts`, `marcos-b.ts`). Em vez de embutir as 34 malhas (~250 KB comprimidos só a segunda coleção),
// o jogo leva a receita, que comprime para poucos KB, e monta só os marcos do tema aberto.
// O que o porte não refaz sozinho vem do Blender e mora em `marcos.data.ts`, gerado por `scripts/marcos.mjs`: quais polígonos o
// `recalc_face_normals` virou para fora. A triangulação é a nossa (orelhas), igual à do Blender nos polígonos planos.
import * as THREE from 'three/webgpu';
import { C, oficina, type Maquete, type V3 } from './marcos-oficina';
import { COLECAO_A, HUB, SPAN, FRONT } from './marcos-a';
import { COLECAO_A2 } from './marcos-a2';
import { COLECAO_B } from './marcos-b';
import { COLECAO_B2 } from './marcos-b2';
import { AJUSTES } from './marcos.data';

export interface Spec {
  fn: (o: ReturnType<typeof oficina>) => void;
  theme: string;
  /** A casa mais alta possível do tema (A6), na escala do mundo, com que o ateliê mediu o marco. */
  house: number;
  /** A altura do marco sobre essa casa. */
  ratio: number;
  /**
   * A escala do marco no tabuleiro do tema do ateliê (`LANDMARK_SCALE × landmarkScale`: 1,25 no Inverno, 2,125 no Egito, 1,875 nos
   * outros): o ateliê entrega no tamanho final do mundo, e o kit é isso dividido por ela.
   */
  s: number;
  /** O moinho: o corpo sai do ateliê e as pás são as do jogo, numa escala própria (`rotor`). */
  rotor?: true;
}

/** Os 17 marcos, na ordem dos `plan` dos dois scripts. */
export const MARCO_IDS = ['stave', 'kerk', 'stellingmolen', 'romanica', 'meetinghouse', 'kilise', 'bizantina', 'pilone', 'capela', 'matriz', 'ermida', 'bulbo', 'campanile', 'gojunoto', 'jinja', 'pigeonnier', 'schoolhouse'] as const;
export type MarcoId = (typeof MARCO_IDS)[number];
/** A receita de cada marco (o tema do ateliê, a casa e a razão com que ele mediu, a escala no tabuleiro). */
export const COLECAO = { ...COLECAO_A, ...COLECAO_A2, ...COLECAO_B, ...COLECAO_B2 } as Record<MarcoId, Spec>;
export const isMarco = (k: string): k is MarcoId => Object.hasOwn(COLECAO, k);

/** Os polígonos do marco como o ateliê os monta (Z para cima, frente em -Y, unidades do ateliê). */
export function maquete(id: MarcoId, near: boolean): Maquete {
  const o = oficina(near);
  COLECAO[id].fn(o);
  return o.m;
}

/** O raio no chão e a altura de uma maquete, como o fim dos scripts do ateliê as mede. */
const reach = (m: Maquete) => m.verts.reduce(([r, h], [x, y, z]) => [Math.max(r, Math.hypot(x, y)), Math.max(h, z)], [0, 0]);

/**
 * A escala da maquete para o mundo, a do fim dos scripts: a largura cabe em 0,412 e a altura dá `ratio` vezes a casa; a de longe usa
 * a largura da de perto (a troca de distância não desloca nada) e a própria altura. O moinho mede pela pá vertical.
 */
export function marcoScale(id: MarcoId, near: boolean, mNear?: Maquete, mFar?: Maquete): { unit: number; lift: number; rotor: [number, number, number] | null } {
  const spec = COLECAO[id], H = spec.ratio * spec.house;
  if (spec.rotor) {
    const blades = H / (HUB + SPAN), lift = (blades * HUB) / 10;
    return { unit: lift * 0.94, lift, rotor: [blades * HUB, blades * FRONT, blades] };
  }
  const [r, h] = reach(mNear ?? maquete(id, true));
  const unit = Math.min(0.412 / r, H / h);
  return { unit, lift: H / (near ? h : reach(mFar ?? maquete(id, false))[1]), rotor: null };
}

/**
 * As pás do moinho no espaço do kit: [altura do eixo, avanço à frente, escala das pás do jogo sobre a do marco]. O ateliê pôs o eixo
 * mais à frente que o do moinho de sempre, para a galeria caber, e as pás maiores, na altura de 1,6 vez a casa com a pá em pé.
 */
export function marcoSails(id: MarcoId): [number, number, number] | null {
  const r = marcoScale(id, true).rotor, s = COLECAO[id].s;
  return r && [r[0] / s, r[1] / s, r[2] / s];
}

/** Vira o ateliê (Z para cima, frente em -Y) para o kit (Y para cima, frente em +Z), dividindo pela escala do marco no tabuleiro. */
const toKit = ([x, y, z]: V3, unit: number, lift: number, s: number): V3 => [(x * unit) / s, (z * lift) / s, (-y * unit) / s];

/** Alfabeto das listas de `marcos.data.ts`: os 32 primeiros fecham um número, os 32 últimos levam 5 bits e pedem mais. */
export const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Lista crescente de inteiros de `marcos.data.ts`: cada número é a distância ao anterior, menos 1, em pedaços de 5 bits. */
export function unpackIds(s: string): number[] {
  const out: number[] = [];
  let v = 0,
    k = 0,
    prev = -1;
  for (const ch of s) {
    const d = ALFABETO.indexOf(ch);
    v += (d & 31) * 2 ** k;
    k += 5;
    if (d >= 32) continue;
    prev += v + 1;
    out.push(prev);
    v = 0;
    k = 0;
  }
  return out;
}

/** Triangula um polígono simples por orelhas, no plano em que ele mais se espalha. Devolve índices locais. */
export function earcut(pts: readonly V3[]): number[] {
  const n = pts.length;
  if (n === 3) return [0, 1, 2];
  // Normal de Newell: o plano de projeção e o sentido.
  let nx = 0,
    ny = 0,
    nz = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
  const [u, v, sign] = az >= ax && az >= ay ? [0, 1, Math.sign(nz)] : ax >= ay ? [1, 2, Math.sign(nx)] : [2, 0, Math.sign(ny)];
  const P = pts.map((p) => [p[u], p[v] * (sign || 1)]);
  const cross = (a: number, b: number, c: number) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  const inside = (a: number, b: number, c: number, p: number) => cross(a, b, p) > 1e-12 && cross(b, c, p) > 1e-12 && cross(c, a, p) > 1e-12;
  const idx = Array.from({ length: n }, (_, i) => i), out: number[] = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      if (cross(a, b, c) <= 1e-12) continue;
      if (idx.some((p) => p !== a && p !== b && p !== c && inside(a, b, c, p))) continue;
      out.push(a, b, c);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    // Polígono degenerado (colinear): fecha em leque o que sobrou.
    if (!cut) break;
  }
  for (let i = 1; i + 1 < idx.length; i++) out.push(idx[0], idx[i], idx[i + 1]);
  return out;
}

/** Os explícitos de `marcos.data.ts`: por polígono, os triângulos do Blender em índices locais (no polígono), com o sentido dele. */
export function unpackExplicit(s: string): Map<number, number[]> {
  const nums: number[] = [];
  let v = 0,
    k = 0;
  for (const ch of s) {
    const d = ALFABETO.indexOf(ch);
    v += (d & 31) * 2 ** k;
    k += 5;
    if (d >= 32) continue;
    nums.push(v);
    v = 0;
    k = 0;
  }
  const out = new Map<number, number[]>();
  for (let i = 0, poly = -1; i < nums.length; ) {
    poly += nums[i++] + 1;
    const n = nums[i++] * 3;
    out.set(poly, nums.slice(i, i + n));
    i += n;
  }
  return out;
}

/** Os triângulos do marco: índices de vértice da maquete, três por triângulo, e a face de origem de cada um. */
export function marcoTriangles(id: MarcoId, near: boolean, m = maquete(id, near)): { tris: number[]; from: number[] } {
  const [turned, ex] = AJUSTES[id]?.[near ? 0 : 1] ?? ['', ''];
  const flipped = new Set(unpackIds(turned)), explicit = unpackExplicit(ex);
  const tris: number[] = [], from: number[] = [], seen = new Set<string>();
  m.faces.forEach((fc, fi) => {
    // Fora do plano (e nos poucos de sentido misto) valem os triângulos do Blender; no plano, as orelhas dão a mesma superfície.
    const fixed = explicit.get(fi), local = fixed ?? earcut(fc.map((i) => m.verts[i]));
    for (let t = 0; t < local.length; t += 3) {
      let [a, b, c] = [fc[local[t]], fc[local[t + 1]], fc[local[t + 2]]];
      if (!fixed && flipped.has(fi)) [b, c] = [c, b];
      // A validação do Blender tira o triângulo repetido (a tampa de uma peça encostada na de outra): fica o primeiro.
      // Os explícitos já vêm validados.
      const key = [a, b, c].sort((p, q) => p - q).join(',');
      if (seen.has(key) && !fixed) continue;
      seen.add(key);
      tris.push(a, b, c);
      from.push(fi);
    }
  });
  return { tris, from };
}

/**
 * A geometria do marco no espaço do kit (Y para cima, frente em +Z, pé no chão), no formato dos kits (`color`, `tint`, `glow`):
 * as cores do ateliê, fixas, e a janela (`#ffcc70`) acesa à noite.
 */
export function marcoGeometry(id: MarcoId, far = false): THREE.BufferGeometry {
  // A de longe mede a largura pela de perto: as duas maquetes saem uma vez só.
  const near = maquete(id, true), m = far ? maquete(id, false) : near, s = COLECAO[id].s;
  const { unit, lift } = marcoScale(id, !far, near, m);
  const { tris, from } = marcoTriangles(id, !far, m);
  const pos = new Float32Array(tris.length * 3), col = new Float32Array(tris.length * 3), glow = new Float32Array(tris.length);
  const c = new THREE.Color();
  tris.forEach((v, i) => {
    const p = toKit(m.verts[v], unit, lift, s);
    pos.set(p, i * 3);
    const hex = m.colors[from[Math.floor(i / 3)]];
    c.set(`#${hex}`);
    col.set([c.r, c.g, c.b], i * 3);
    if (hex === C.glow) glow[i] = 1;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(tris.length), 1));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  g.computeVertexNormals();
  return g;
}
