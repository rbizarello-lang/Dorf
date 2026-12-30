import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { sweep } from './escultura';
import { bole, bough, crown, curve, frond, parts, rind, rnd, tuft, type Col, type Lod, type V3 } from './arvore';

// Palmeiras e formas especiais (bambu, cacto, árvores de poste) em estilo de miniatura (ferramentas e contrato em
// arvore.ts). Um `case` por espécie; espécie sem `case` devolve null e fica com o desenho de antes.
//
// Ferramentas locais deste arquivo: `fan` (folha em leque dobrada em sanfona: doum e buriti), `limb` (galho barato de
// poucas faces), `blade` (folha lanceolada solta), `internode` e `leaflet` (gomo e folha do bambu) e `plume` (fronde com folíolos recortados na borda).

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Monta uma geometria de triângulos soltos (faces planas) com o fator de luz `shade` por face. */
function flat(tris: { p: [V3, V3, V3]; f: number; up?: V3 }[]): THREE.BufferGeometry {
  const v: number[] = [], sh: number[] = [];
  for (const { p, f, up } of tris) {
    let [a, b, c] = p;
    if (up && dot(cross(sub(b, a), sub(c, a)), up) < 0) [b, c] = [c, b];
    v.push(...a, ...b, ...c);
    sh.push(f, f, f);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(sh), 1));
  return g;
}

interface FanOpts {
  /** Quanto o leque cai pela ponta (em frações do comprimento; padrão 0,25). */
  droop?: number;
  /** Altura das dobras da sanfona (em frações do comprimento; padrão 0,07). */
  fold?: number;
  /** Fecha o leque por baixo, mais escuro (padrão: só no nível 0). */
  back?: boolean;
  light?: [number, number];
}

/**
 * Folha em leque: sai de um ponto, abre `span` radianos e é dobrada em sanfona (`n` gomos), com a ponta recortada em
 * arco. `ang` é o rumo no plano, `el` a elevação do eixo. Nível 0: duas fiadas de triângulos (a folha arqueia);
 * níveis 1 e 2: uma fiada só (apex à ponta).
 */
function fan(o: V3, ang: number, el: number, len: number, span: number, n: number, lod: Lod, op: FanOpts = {}): Part {
  const droop = op.droop ?? 0.25, fold = op.fold ?? 0.07, [l0, l1] = op.light ?? [0.8, 1.12], back = op.back ?? lod === 0;
  const d: V3 = [Math.cos(el) * Math.cos(ang), Math.sin(el), Math.cos(el) * Math.sin(ang)], l: V3 = [-Math.sin(ang), 0, Math.cos(ang)];
  const up = cross(l, d);
  const R = lod === 0 ? [0.55, 1] : [1], cols = 2 * n;
  const P = (c: number, r: number): V3 => {
    const phi = (c / cols - 0.5) * span, k = (2 * phi) / span, rho = len * R[r] * (r === R.length - 1 ? 1 - 0.24 * k * k : 1);
    const ridge = c % 2 ? fold * rho : 0;
    return [o[0] + (d[0] * Math.cos(phi) + l[0] * Math.sin(phi)) * rho + up[0] * ridge, o[1] + (d[1] * Math.cos(phi) + l[1] * Math.sin(phi)) * rho + up[1] * ridge - droop * len * R[r] * R[r], o[2] + (d[2] * Math.cos(phi) + l[2] * Math.sin(phi)) * rho + up[2] * ridge];
  };
  const tris: { p: [V3, V3, V3]; f: number; up?: V3 }[] = [];
  const lt = (r: number) => l0 + (l1 - l0) * (r + 1) / R.length;
  for (let c = 0; c < cols; c++) {
    const side = c % 2 ? 0.86 : 1.08;
    tris.push({ p: [o, P(c, 0), P(c + 1, 0)], f: lt(0) * side, up });
    for (let r = 1; r < R.length; r++) {
      tris.push({ p: [P(c, r - 1), P(c, r), P(c + 1, r)], f: lt(r) * side, up }, { p: [P(c, r - 1), P(c + 1, r), P(c + 1, r - 1)], f: lt(r) * side, up });
    }
  }
  if (back) {
    const neg: V3 = [-up[0], -up[1], -up[2]], ts = tris.length;
    for (let i = 0; i < ts; i++) tris.push({ p: tris[i].p, f: tris[i].f * 0.6, up: neg });
  }
  return { geo: flat(tris), color: '#fff', tint: 1 };
}

/** Galho de poucas faces (o `bole` gasta o triplo): caminho suavizado só no nível 0. */
function limb(path: V3[], r0: number, r1: number, color: Col, lod: Lod, shade = [0.8, 1.05]): Part {
  const pts = lod === 0 ? curve(path, 4) : lod === 1 ? path : [path[0], path[path.length - 1]];
  const y0 = path[0][1], y1 = path[path.length - 1][1], light = (y: number) => shade[0] + (shade[1] - shade[0]) * THREE.MathUtils.clamp((y - y0) / (y1 - y0 || 1), 0, 1);
  const street = rind(pts, r0, r1, color, light);
  if (street) return street;
  const g = sweep(pts, (t) => { const r = r0 + (r1 - r0) * t; return [r, r]; }, lod === 0 ? 6 : lod === 1 ? 4 : 3, 2, [false, false]);
  const pos = g.attributes.position as THREE.BufferAttribute, sh = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) sh[i] = light(pos.getY(i));
  g.setAttribute('shade', new THREE.BufferAttribute(sh, 1));
  return { geo: g, color, round: lod < 2 };
}

/** Folha lanceolada solta (losango dobrado na nervura): sai de `a`, aponta para `b`, `w` de largura, dobrada `bend`. */
function blade(a: V3, b: V3, w: number, f: number, lod: Lod): Part {
  const m: V3 = [a[0] + (b[0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * 0.45, a[2] + (b[2] - a[2]) * 0.45];
  const dir = sub(b, a), side = cross(dir, [0, 1, 0]);
  const sl = Math.hypot(...side) || 1, s: V3 = [(side[0] / sl) * w, 0, (side[2] / sl) * w];
  const L: V3 = [m[0] + s[0], m[1] - w * 0.3, m[2] + s[2]], Rr: V3 = [m[0] - s[0], m[1] - w * 0.3, m[2] - s[2]];
  const t: { p: [V3, V3, V3]; f: number; up?: V3 }[] = [{ p: [a, L, m], f: f * 1.05, up: [0, 1, 0] }, { p: [a, m, Rr], f: f * 1.05, up: [0, 1, 0] }, { p: [m, L, b], f: f * 0.92, up: [0, 1, 0] }, { p: [m, b, Rr], f: f * 0.92, up: [0, 1, 0] }];
  if (lod === 0) t.push({ p: [a, L, Rr], f: f * 0.6, up: [0, -1, 0] }, { p: [L, b, Rr], f: f * 0.55, up: [0, -1, 0] });
  return { geo: flat(t), color: '#fff', tint: 1 };
}

/** Gomo de bambu: tronco de cone de `a` a `b`, escuro junto ao nó de baixo e claro no alto, onde o próximo começa mais largo. */
function internode(a: V3, b: V3, r0: number, r1: number, lod: Lod, sides: number): Part {
  const g = sweep([a, b], (t) => { const r = r0 + (r1 - r0) * t; return [r, r]; }, sides, 2, [false, false]);
  const pos = g.attributes.position as THREE.BufferAttribute, sh = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) sh[i] = pos.getY(i) < (a[1] + b[1]) / 2 ? (lod === 0 ? 0.66 : 0.88) : 1.28;
  g.setAttribute('shade', new THREE.BufferAttribute(sh, 1));
  return { geo: g, color: '#9db544', tint: 0.25, round: true };
}

/** Folha estreita de `a` à ponta `b`, `w` de meia largura no terço de baixo: duas faces por cima (quem joga olha de cima; as de baixo pagam mais folhas). */
function leaflet(a: V3, b: V3, w: number, f: number): { p: [V3, V3, V3]; f: number; up: V3 }[] {
  const m: V3 = [a[0] + (b[0] - a[0]) * 0.36, a[1] + (b[1] - a[1]) * 0.36 + w * 0.8, a[2] + (b[2] - a[2]) * 0.36];
  const dx = b[0] - a[0], dz = b[2] - a[2], k = w / (Math.hypot(dx, dz) || 1);
  const l: V3 = [m[0] - dz * k, m[1], m[2] + dx * k], r: V3 = [m[0] + dz * k, m[1], m[2] - dx * k];
  return [{ p: [a, l, r], f: f * 0.92, up: [0, 1, 0] }, { p: [l, b, r], f: f * 1.06, up: [0, 1, 0] }];
}

interface PlumeOpts {
  droop?: number;
  rise?: number;
  /** Quantos dentes de folíolo por lado (nível 0; nos outros níveis a fronde é só a fita). */
  teeth?: number;
  light?: [number, number];
}

/**
 * Fronde em pena. De perto (nível 0) é a nervura estreita com os folíolos soltos dos dois lados, compridos no meio, que pendem para a ponta:
 * entre um e outro se vê o céu. Antes era uma fita larga com dentes na borda, e lia como uma chapa recortada. Nos outros níveis a
 * fita lisa já é a fronde.
 */
function plume(from: V3, ang: number, len: number, w: number, lod: Lod, o: PlumeOpts = {}): Part[] {
  if (lod !== 0) return [frond(from, ang, len, w, lod, { droop: o.droop, rise: o.rise, light: o.light })];
  const base = frond(from, ang, len, w * 0.3, lod, { droop: o.droop, rise: o.rise, light: o.light });
  const droop = o.droop ?? 0.45, rise = o.rise ?? 0.25, n = (o.teeth ?? 5) * 2, c = Math.cos(ang), s = Math.sin(ang), [l0, l1] = o.light ?? [0.8, 1.1];
  const rib = (t: number, e = 0, dy = 0): V3 => [from[0] + c * len * t - s * e, from[1] + len * (rise * Math.sin(t * Math.PI * 0.6) * 1.2 - droop * t * t) + dy, from[2] + s * len * t + c * e];
  const tris: { p: [V3, V3, V3]; f: number; up?: V3 }[] = [];
  for (let i = 0; i < n; i++) {
    const t = 0.13 + (0.84 * i) / n, long = w * 1.75 * Math.sin(Math.min(1, t * 0.86 + 0.16) * Math.PI) ** 0.6, thick = 0.5 / n;
    for (const side of [1, -1]) {
      const tip = rib(Math.min(1.04, t + 0.17), side * long, -long * (0.2 + (i % 3) * 0.06));
      tris.push({ p: [rib(t), tip, rib(t + thick * 1.5)], f: (l0 + (l1 - l0) * (1 - t * 0.7)) * (side > 0 ? 1.04 : 0.9) * (0.94 + (i % 2) * 0.1), up: [0, 1, 0] });
    }
  }
  return [base, { geo: flat(tris), color: '#fff', tint: 1 }];
}

/** Tronco com os anéis de folhas velhas: cintas curtas em volta do estipe (nível 0). */
function rings(pts: V3[], r: number, n: number, color: Col, lo: number, hi: number): Part[] {
  return Array.from({ length: n }, (_, i) => {
    const t = lo + ((hi - lo) * i) / Math.max(1, n - 1), k = t * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(k)), u = k - j;
    const p: V3 = [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u, pts[j][2] + (pts[j + 1][2] - pts[j][2]) * u];
    return { geo: new THREE.CylinderGeometry(r * 1.06, r * 1.1, 0.007, 6, 1, true).translate(p[0], p[1], p[2]), color, grad: [0.62, 0.72, 0, 1] as [number, number, number, number] };
  });
}

export function palmeira(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'palm': {
      // Tamareira: estipe que pende e se endireita, com os anéis das folhas velhas, miolo cheio e as frondes em dois
      // andares (as de cima sobem, as de baixo caem), com folíolos recortados na borda, mais um cacho de tâmaras.
      const top: V3 = [0.04, 0.33, 0.006];
      const path: V3[] = [[0, 0, 0], [0.012, 0.11, 0.002], [0.034, 0.23, 0.005], top];
      const out: Part[] = parts(bole(path, 0.021, 0.015, trunk, lod, { flare: 0.5, bark: 0.22 }));
      if (lod === 0) out.push(...rings(curve(path, 12), 0.018, 5, trunk, 0.15, 0.9));
      out.push({ geo: new THREE.OctahedronGeometry(0.04, lod === 0 ? 1 : 0).scale(1.1, 0.7, 1.1).translate(top[0], top[1] + 0.004, top[2]), color: '#fff', tint: 1, grad: [0.72, 1.05, 0.3, 0.37], round: lod === 0 });
      const n = lod === 2 ? 5 : lod === 1 ? 9 : 10;
      for (let i = 0; i < n; i++) {
        const upper = i % 2 === 0, a = (i / n) * Math.PI * 2 + 0.3;
        out.push(...plume([top[0], top[1] + 0.012, top[2]], a, (upper ? 0.19 : 0.21) * (0.92 + rnd(i, 4) * 0.16), lod === 2 ? 0.04 : 0.03, lod, { rise: upper ? 0.42 : 0.12, droop: upper ? 0.5 : 0.62, teeth: upper ? 4 : 5 }));
      }
      if (lod === 0) out.push({ geo: new THREE.OctahedronGeometry(0.014, 0).scale(1, 1.5, 1).translate(top[0] + 0.022, top[1] - 0.03, top[2] + 0.012), color: '#b0672c' });
      return out;
    }
    case 'doum': {
      // Palmeira-dum: o tronco bifurca em Y e um dos braços bifurca de novo; cada ponta leva um leque de folhas rígidas
      // (leque, não pena), em três alturas. Frutos de casca castanha no cacho de uma das pontas.
      const bark = '#6b5238';
      const fork: V3 = [0.004, 0.15, 0], knee: V3 = [0.055, 0.25, -0.004];
      // Os braços nascem dentro do fuste, abaixo da forquilha (de longe, na ponta dele).
      const root = (k: number): V3 => (lod === 2 ? fork : [k ? 0.006 : -0.003, 0.112, 0]);
      const heads: V3[] = [[-0.085, 0.36, 0.02], [0.05, 0.3, -0.03], [0.1, 0.4, 0.04]];
      const out: Part[] = parts(
        bole([[0, 0, 0], [-0.004, 0.08, 0.004], fork], 0.026, 0.02, trunk, lod, { fork: true, flare: 0.55, bark: 0.2 }),
        limb([root(0), [-0.04, 0.26, 0.012], heads[0]], 0.021, 0.012, trunk, lod),
        limb([root(1), [0.03, 0.2, -0.004], knee], 0.021, 0.015, trunk, lod),
        limb([knee, [0.048, 0.28, -0.02], heads[1]], 0.014, 0.01, trunk, lod),
        limb([knee, [0.08, 0.32, 0.02], heads[2]], 0.014, 0.01, trunk, lod),
      );
      void bark;
      heads.forEach(([x, y, z], k) => {
        // Miolo da coroa: o botão de onde saem os leques (a massa tingida, que também segura a silhueta de longe).
        out.push({ geo: new THREE.OctahedronGeometry(0.03, lod === 0 ? 1 : 0).scale(1.1, 0.7, 1.1).translate(x, y + 0.004, z), color: '#fff', tint: 1, grad: [0.78, 1.1, y - 0.03, y + 0.05], round: lod === 0 });
        const m = lod === 2 ? 3 : lod === 1 ? 5 : 7;
        for (let i = 0; i < m; i++) {
          const a = (i / m) * Math.PI * 2 + k * 0.9 + rnd(i, k + 3) * 0.3, up = i % 3 === 0 ? 0.95 : i % 3 === 1 ? 0.5 : 0.1;
          out.push(fan([x, y + 0.012, z], a, up, 0.125 * (0.9 + rnd(i + 5, k) * 0.2), 1.1, lod === 0 ? 3 : 2, lod, { droop: 0.2, fold: 0.13, back: lod === 0 && i % 3 === 2 }));
        }
        if (lod === 0 && k === 2) for (const [dx, dz] of [[0.012, 0.01], [-0.01, 0.012], [0.004, -0.014]]) out.push({ geo: new THREE.OctahedronGeometry(0.011, 0).scale(1, 1.15, 1).translate(x + dx, y - 0.024, z + dz), color: '#8a5a34' });
      });
      return out;
    }
    case 'buriti': {
      // Palmeira de vereda: estipe reto, alto e claro, com os anéis das folhas velhas; no alto uma coroa GRANDE e aberta
      // de costapalmadas (pecíolo comprido que arqueia e leque largo na ponta) em três anéis: as de cima sobem, as do
      // meio abrem, as de baixo caem; logo abaixo, a saia de folhas secas pendentes e o cacho de frutos castanhos.
      const top = 0.38, c: V3 = [0, top + 0.03, 0];
      const path: V3[] = [[0, 0, 0], [0.003, top * 0.5, 0.002], [0, top, 0]];
      const out: Part[] = parts(bole(path, 0.017, 0.012, '#aaa092', lod, { flare: 0.45, bark: 0.14 }));
      if (lod === 0) out.push(...rings(curve(path, 10), 0.013, 5, '#8c8374', 0.12, 0.85));
      out.push({ geo: new THREE.OctahedronGeometry(0.034, lod === 0 ? 1 : 0).scale(1.1, 0.95, 1.1).translate(c[0], c[1] + 0.004, c[2]), color: '#fff', tint: 1, grad: [0.78, 1.1, top - 0.03, top + 0.07], round: lod === 0 });
      // Folhas velhas, secas, pendendo ao redor do pé da coroa, mais longas e abertas que as de antes.
      const dry = lod === 2 ? 0 : lod === 1 ? 4 : 8;
      for (let i = 0; i < dry; i++) {
        const a = (i / dry) * Math.PI * 2 + 0.5, p0: V3 = [Math.cos(a) * 0.018, top + 0.008, Math.sin(a) * 0.018], p1: V3 = [Math.cos(a) * 0.06, top - 0.115 + rnd(i, 2) * 0.02, Math.sin(a) * 0.06];
        out.push({ geo: blade(p0, p1, 0.018, 1, lod).geo, color: i % 2 ? '#8a6a3c' : '#a07e48' });
      }
      if (lod === 0) for (let i = 0; i < 5; i++) out.push({ geo: new THREE.OctahedronGeometry(0.0095, 0).scale(1, 1.2, 1).translate(0.014 + Math.cos(i * 1.9) * 0.012, top - 0.026 - i * 0.008, Math.sin(i * 1.9) * 0.012), color: i % 2 ? '#7a3a22' : '#93482a' });
      // Costapalmadas: [quantas, elevação do pecíolo, comprimento do pecíolo, elevação do leque, queda do leque, giro].
      const rings3: [number, number, number, number, number, number][] = lod === 2
        ? [[3, 1.1, 0.07, 0.8, 0.2, 0.2], [4, 0.45, 0.1, 0.2, 0.4, 1.0]]
        : [[4, 1.2, 0.07, 0.85, 0.2, 0.2], [6, 0.62, 0.1, 0.3, 0.35, 1.0], [4, 0.12, 0.1, -0.15, 0.5, 0.6]];
      const green = '#8e9a5c';
      rings3.forEach(([m, pe, pl, fe, dr, off], r) => {
        for (let i = 0; i < m; i++) {
          const a = (i / m) * Math.PI * 2 + off + rnd(i, r + 7) * 0.3, k = 0.92 + rnd(i + 3, r) * 0.16, L = pl * k;
          const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(pe), se = Math.sin(pe);
          const tip: V3 = [c[0] + ca * ce * L, c[1] + 0.004 + se * L, c[2] + sa * ce * L];
          const mid: V3 = [(c[0] + tip[0]) / 2, (c[1] + tip[1]) / 2 + 0.01, (c[2] + tip[2]) / 2];
          // O pecíolo é uma vara fina de poucas faces; o leque nasce na ponta dele.
          out.push({ geo: sweep(lod === 0 ? [[c[0], c[1] + 0.004, c[2]], mid, tip] : [[c[0], c[1] + 0.004, c[2]], tip], (t) => { const w = 0.0032 - 0.0014 * t; return [w, w]; }, 3, 2, [false, false]), color: green });
          out.push(fan(tip, a, fe, 0.108 * k, 1.5, 3, lod, { droop: dr, fold: 0.1, back: lod === 0 && fe < 0.6 }));
        }
      });
      return out;
    }
    case 'bamboo': {
      // Touceira de bambu: muitas varas de grossuras e idades diferentes, que sobem quase retas, afinam e se curvam na ponta com o
      // peso da folhagem; as da beira abrem mais, e umas novas, curtas, ainda não têm folha. O que diz "bambu" são os nós: cada gomo
      // nasce largo e escuro sobre o anel e afina, claro, até o seguinte. A folha é miúda e estreita, em raminhos que saem dos nós
      // da metade de cima e pendem; larga e pouca, lia como trapo pendurado na vara.
      const n = [13, 9, 8][lod], bare = [2, 1, 0][lod], out: Part[] = [], sides = lod === 0 ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const young = i >= n - bare, a = i * 2.4 + 0.3, r = young ? 0.05 : 0.008 + 0.05 * Math.sqrt(i / n);
        const h = young ? 0.17 + 0.06 * rnd(i, 9) : 0.39 + ((i * 3) % 5) * 0.034 + rnd(i, 9) * 0.03, lean = young ? 0.012 : 0.06 + r * 1.1 + rnd(i, 4) * 0.02;
        const x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, dx = Math.cos(a + 0.35) * lean, dz = Math.sin(a + 0.35) * lean;
        const at = (t: number): V3 => [x0 + dx * t ** 2.3, h * (t - 0.07 * t ** 4), z0 + dz * t ** 2.3];
        const thick = (young ? 0.74 : 0.8 + 0.3 * rnd(i, 12)) * [1, 1, 1.12][lod], w = (t: number) => (0.0086 - 0.0064 * t ** 1.4) * thick;
        const cuts = lod === 0 ? (young ? [0, 0.36, 0.7, 1] : [0, 0.17, 0.36, 0.56, 0.77, 1]) : lod === 1 && !young ? [0, 0.6, 1] : [0, 0.94];
        for (let k = 0; k + 1 < cuts.length; k++) out.push(internode(at(cuts[k]), at(cuts[k + 1]), w(cuts[k]) * (lod === 0 ? 1.22 : 1.1), w(cuts[k + 1]) * 0.94, lod, sides));
        if (young) continue;
        // Raminhos: [altura no colmo, folhas]. Alternam de lado, e o da ponta segue a curva do colmo.
        const out0 = Math.atan2(dz, dx), sprays: [number, number][] = lod === 0 ? [[0.5 + 0.08 * rnd(i, 13), 3], [0.68, 3], [0.8, 3], [0.91, 4], [1, 5]] : lod === 1 ? [[0.62, 2], [0.8, 3], [1, 4]] : [[0.7, i % 4 ? 1 : 0], [0.97, 3]];
        const len = [0.046, 0.058, 0.086][lod], wide = [0.0046, 0.0078, 0.0155][lod], c = at(0.8), dome: V3 = [c[0] * 0.5, c[1] - 0.05, c[2] * 0.5];
        const tris: Parameters<typeof flat>[0] = [];
        sprays.forEach(([t, cnt], f) => {
          const p = at(t), tip = t > 0.95, psi = tip ? out0 : out0 + ((i + f) % 2 ? 1 : -1) * (1.25 - 0.4 * t), twig = tip ? 0.004 : 0.02;
          const o: V3 = [p[0] + Math.cos(psi) * twig, p[1] + (tip ? 0 : 0.008), p[2] + Math.sin(psi) * twig];
          for (let q = 0; q < cnt; q++) {
            const b = psi + (q - (cnt - 1) / 2) * 0.58 + (rnd(q + i * 5, f + 11) - 0.5) * 0.4, L = len * (0.75 + rnd(q + 7, i + f) * 0.55), fall = 0.36 + 0.5 * rnd(q + 3, i * 3 + f);
            tris.push(...leaflet(o, [o[0] + Math.cos(b) * L * 0.85, o[1] - L * fall, o[2] + Math.sin(b) * L * 0.85], wide, 0.84 + rnd(q, i + f * 3) * 0.36));
          }
        });
        out.push({ geo: flat(tris), color: '#fff', tint: 1, dome });
      }
      return out;
    }
    case 'waxpalm': {
      // Palmeira-de-cera: o fuste claro, altíssimo e fino, com anéis, é a espécie; a copa é pequena, de poucas frondes
      // arqueadas com folíolos, no alto.
      const top: V3 = [0.006, 0.46, 0.002], path: V3[] = [[0, 0, 0], [-0.004, 0.2, 0.004], top];
      const out: Part[] = parts(bole(path, 0.015, 0.0105, '#d8d2c2', lod, { flare: 0.4, bark: 0.06, light: [0.85, 1.05] }));
      if (lod === 0) out.push(...rings(curve(path, 14), 0.0118, 6, '#b9b2a0', 0.1, 0.92));
      out.push({ geo: new THREE.OctahedronGeometry(0.03, lod === 0 ? 1 : 0).scale(1.2, 0.65, 1.2).translate(top[0], top[1] - 0.004, top[2]), color: '#fff', tint: 1, grad: [0.85, 1.1, 0.2, 0.35], round: lod === 0 });
      const n = lod === 2 ? 5 : lod === 1 ? 6 : 8;
      for (let i = 0; i < n; i++) {
        const up = i % 2 === 0, a = (i / n) * Math.PI * 2 + 0.4;
        out.push(...plume([top[0], top[1], top[2]], a, 0.15 * (0.92 + rnd(i, 6) * 0.14), lod === 2 ? 0.032 : 0.025, lod, { rise: up ? 0.5 : 0.2, droop: (up ? 0.5 : 0.7) * (lod === 2 ? 1.3 : 1), teeth: 4 }));
      }
      if (lod === 0) out.push({ geo: new THREE.OctahedronGeometry(0.012, 0).translate(top[0], top[1] - 0.022, top[2]), color: '#5a6a3a' });
      return out;
    }
    case 'olive': {
      // Oliveira: tronco curto e torto que abre em dois braços; copa larga e baixa em três tufos achatados, prateados.
      const fork: V3 = [0.016, 0.085, 0.004], a: V3 = [-0.05, 0.15, 0.012], b: V3 = [0.07, 0.145, -0.02];
      const out: Part[] = parts(
        bole([[0, 0.006, 0], [0.006, 0.045, 0.002], fork], 0.022, 0.017, trunk, lod, { fork: true, flare: 0.5, bark: 0.2 }),
        bough(fork, a, 0.014, 0.008, trunk, lod, 0.008),
        bough(fork, b, 0.013, 0.008, trunk, lod, 0.01),
        lod === 0 && bough(fork, [0.006, 0.17, 0.03], 0.009, 0.006, trunk, lod, 0.004),
      );
      const o = { s: [1.4, 0.55, 1.25] as V3, lobes: 0.3, flat: 0.45, light: [0.74, 1.1] as [number, number] };
      out.push(...crown(0.075, [-0.06, 0.18, 0.012], 61, lod, { ...o, sprigs: 4, up: 0.5 }));
      out.push(...crown(0.07, [0.075, 0.172, -0.02], 62, lod, { ...o, sprigs: 4, up: 0.5 }));
      out.push(tuft(0.055, [0.0, 0.215, 0.034], 63, lod, { ...o, s: [1.3, 0.55, 1.2] }));
      return out;
    }
    case 'poplar': {
      // Álamo colunar: três massas alongadas na vertical, coladas, que dão a coluna estreita de uma alameda de pôlder;
      // dois raminhos laterais quebram o fuso no nível 0 e o tronco é curto.
      const o = { lobes: 0.22, flat: 0.12, light: [0.78, 1.08] as [number, number] };
      const out: Part[] = [];
      if (lod < 2) out.push(...parts(bole([[0, 0, 0], [0.002, 0.04, 0], [0, 0.085, 0.001]], 0.012, 0.0105, trunk, lod, { flare: 0.7, bark: 0.14 })));
      out.push(tuft(0.075, [0, 0.19, 0], 71, lod, { ...o, s: [0.7, 1.45, 0.7] }));
      out.push(tuft(0.066, [0.005, 0.29, 0.002], 72, lod, { ...o, s: [0.62, 1.55, 0.62] }));
      out.push(tuft(0.052, [-0.002, 0.395, 0], 73, lod, { ...o, s: [0.55, 1.7, 0.55] }));
      if (lod === 0) {
        out.push(tuft(0.032, [0.036, 0.23, 0.012], 74, lod, { ...o, small: true, s: [0.9, 1.5, 0.9] }));
        out.push(tuft(0.03, [-0.034, 0.33, -0.01], 75, lod, { ...o, small: true, s: [0.9, 1.5, 0.9] }));
      }
      return out;
    }
    default:
      return null;
  }
}
