import * as THREE from 'three/webgpu';
import { normalsJob } from './escultura';
import { finish } from '../slices';
import { type Telha, dado } from './esquadrias';

/**
 * O acabamento da rua: igreja, moinho e Centro já têm a forma certa no mapa, e de perto falta o que se vê a um palmo. Em vez de
 * desenhar cada um de novo, esta oficina lê as faces do kit do mapa e, pela cor e pela inclinação de cada uma, cobre a água de telhas,
 * veste a parede, divide a porta em tábuas e põe moldura e caixilho na janela. No fim escurece os cantos por uma grade grossa do próprio kit.
 */
export interface Pele {
  /** A cobertura da face: na inclinada, ou em qualquer uma com `steep` (o corpo de colmo do moinho, a parede de escamas). */
  telha?: Telha;
  steep?: boolean;
  /** A aparência da parede em pé (`wallNear`): a primeira ou a segunda da família. */
  wall?: 0 | 1;
  /** Porta: tábuas em pé, com a junta (a viga da mesma cor, estreita, fica lisa). */
  door?: boolean;
  /** Copa de árvore: folhas soltas sobre a massa. */
  leaf?: boolean;
}
export interface Acabamento {
  /** Cor da face no mapa → o que ela vira; quem não acha cor parecida fica como está. */
  peles: readonly (readonly [cores: string, pele: Pele])[];
  /** Cor do caixilho. */
  frame: string;
  /** As duas aparências de parede, no número que o shader lê (`looksCode`). */
  near: number;
}

/** A segunda aparência de parede vai na tinta (`wallNear`): abaixo de 1 e ainda acima do corte de 0,98. */
export const SECOND_LOOK = 0.985;
/** Aresta máxima da parede, para a sombra dos cantos ter onde pousar, e o lado da célula da grade de sombra (centésimos do mundo). */
const PANEL = 4.2, VOXEL = 1.1;
/** Pedaços de telha por construção: a que tem telhado demais (o pagode) leva telha maior. */
const CELLS = 2600;

const TABUAS: Telha = { row: 90, pitch: 0.78, cols: 4, lip: 0.02, wave: (i) => (i % 4 ? 0.13 : 0), skin: { color: '#ffffff' } };

type V = [u: number, s: number, r: number, g: number, b: number];
type P3 = readonly [number, number, number];
interface Plane { n: THREE.Vector3; U: THREE.Vector3; S: THREE.Vector3; d: number; sky: Map<number, number> }
interface Tri { v: V[]; border: boolean[] }
interface Facet extends Plane { tris: Tri[]; area: number; color: [number, number, number]; glow: number; tint: number; base: number }

/** Corta o polígono convexo pela reta `c = at`, ficando com o lado de `side` (+1 = acima). */
function clip(p: V[], c: 0 | 1, at: number, side: 1 | -1): V[] {
  const out: V[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], da = (a[c] - at) * side, db = (b[c] - at) * side;
    if (da >= 0) out.push(a);
    if (da > 1e-9 !== db > 1e-9 && Math.abs(da - db) > 1e-12 && da * db < 0) {
      const t = da / (da - db);
      out.push(a.map((x, k) => x + (b[k] - x) * t) as V);
    }
  }
  return out;
}

/** Que células da grade o kit ocupa, para saber quanto do céu cada ponto vê. */
class Shade {
  private readonly cells = new Set<number>();
  constructor(private readonly size: number) {}
  private key(x: number, y: number, z: number) {
    return (Math.floor(x / this.size) + 512) * 1048576 + (Math.floor(y / this.size) + 512) * 1024 + Math.floor(z / this.size) + 512;
  }
  add(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
    const n = Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (this.size * 0.7)) + 1;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const s = i / n, t = j / n, r = 1 - s - t;
      this.cells.add(this.key(a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t, a.z * r + b.z * s + c.z * t));
    }
  }
  /** 1 = céu aberto; perto de 0,4 = canto fundo. */
  at(p: THREE.Vector3, n: THREE.Vector3) {
    let dark = 0, all = 0;
    const z = this.size, x0 = p.x + n.x * z * 1.7, y0 = p.y + n.y * z * 1.7, z0 = p.z + n.z * z * 1.7;
    for (const [dx, dy, dz] of SKY) {
      const w = dx * n.x + dy * n.y + dz * n.z + (dy > 0 ? 0.15 : 0);
      if (w < 0.25) continue;
      all += w;
      for (const r of [1, 2.2, 3.8, 6]) {
        const y = y0 + dy * r * z;
        if (y < 0 || this.cells.has(this.key(x0 + dx * r * z, y, z0 + dz * r * z))) {
          dark += w * (y < 0 ? 0.45 : 1) * (1.1 - r * 0.12);
          break;
        }
      }
    }
    return 1 - 0.68 * (all ? dark / all : 0);
  }
}
const SKY: P3[] = [];
for (let i = 0; i < 22; i++) {
  const y = 1 - (2 * (i + 0.5)) / 22, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  SKY.push([Math.cos(a) * r, y, Math.sin(a) * r]);
}

/** A pele da cor mais parecida, na mesma família de claro e escuro, entre as que servem à inclinação da face (`ny`). */
function pick(peles: Acabamento['peles'], [r, g, b]: Facet['color'], ny: number): Pele {
  const top = Math.max(r, g, b, 1e-4), c = new THREE.Color();
  let best: Pele = {}, least = 0.13;
  const roof = ny < 0.985 && ny > 0.28, wall = Math.abs(ny) < 0.35;
  for (const [cores, pele] of peles) if (pele.leaf || (pele.telha && (roof || (pele.steep && wall))) || ((pele.door || pele.wall !== undefined) && wall) || !Object.keys(pele).length) for (const hex of cores.split(' ')) {
    c.set(`#${hex}`);
    const m = Math.max(c.r, c.g, c.b, 1e-4), d = Math.hypot(r / top - c.r / m, g / top - c.g / m, b / top - c.b / m) + Math.abs(Math.log(top / m)) * 0.16;
    if (d < least) (least = d), (best = pele);
  }
  return best;
}

export interface Acabado {
  /** A obra, com as cores prontas: a tinta marca só a parede, então ela se desenha com a cor da instância branca. */
  body: THREE.BufferGeometry;
  /** As partes que levam a cor da instância (os panos das bandeiras do Centro). */
  cloth: THREE.BufferGeometry | null;
}

/**
 * Monta a forma da rua do kit `src`. `scale` = a escala dele no mapa, para o caixilho e a telha saírem no tamanho dos das casas; `grain` = a
 * telha maior das igrejas, que têm muito telhado e ficam no alto.
 */
export function acabamento(src: THREE.BufferGeometry, a: Acabamento, scale: number, grain = 1): Acabado {
  return finish(acabamentoJob(src, a, scale, grain));
}

/** A mesma conta em fatias: uma igreja leva mais que um quadro, e quem anda não pode parar por ela. Para entre um triângulo do mapa e outro. */
export function* acabamentoJob(src: THREE.BufferGeometry, a: Acabamento, scale: number, grain: number): Generator<void, Acabado> {
  const K = 0.01 / scale, at = src.attributes, ix = src.index, total = ix ? ix.count : at.position.count;
  const read = (name: string, v: number, k = 0) => at[name].getComponent(v, k);
  const heap = () => ({ pos: [] as number[], col: [] as number[], tint: [] as number[], glow: [] as number[] });
  const glass = heap(), body = heap(), cloth = heap();
  // O vento empurra o pano pela normal: refeita face a face, as dobras se abriam em frestas.
  const folds: number[] = [];
  const shade = new Shade(VOXEL * K);
  const facets = new Map<string, Facet>();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3();

  // 1. As faces: triângulos no mesmo plano e da mesma cor, na régua do plano (`u` deitado, `s` para cima).
  for (let i = 0; i < total; i += 3) {
    if (i % 240 === 0) yield;
    const v = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k));
    A.fromBufferAttribute(at.position, v[0]);
    B.fromBufferAttribute(at.position, v[1]);
    C.fromBufferAttribute(at.position, v[2]);
    N.copy(B).sub(A).cross(E.copy(C).sub(A));
    const area = N.length() / 2;
    if (area < 1e-9) continue;
    // O pano: a tinta leva a cor da instância e o peso de tremular, negativo no desenho de cor própria (`flap.ts`).
    if (v.some((k) => read('tint', k) !== 0)) {
      for (const k of v) {
        for (let c = 0; c < 3; c++) cloth.pos.push(read('position', k, c)), cloth.col.push(read('color', k, c)), folds.push(read('normal', k, c));
        cloth.tint.push(read('tint', k));
        cloth.glow.push(read('glow', k));
      }
      continue;
    }
    N.normalize();
    shade.add(A, B, C);
    const color = [0, 1, 2].map((c) => (read('color', v[0], c) + read('color', v[1], c) + read('color', v[2], c)) / 3) as Facet['color'], glow = read('glow', v[0]);
    const q = (x: number, s: number) => Math.round(x * s), d = N.dot(A);
    // O degradê do kit muda o valor da cor de um triângulo para o outro: a face se reconhece pelo matiz.
    const top = Math.max(...color, 1e-4);
    const id = [q(N.x, 60), q(N.y, 60), q(N.z, 60), q(d, 40 / K), ...color.map((c) => q(c / top, 14)), glow > 0 ? 1 : 0].join();
    let f = facets.get(id);
    if (!f) {
      const n = N.clone(), S = Math.abs(n.y) > 0.999 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
      facets.set(id, (f = { n, S, U: S.clone().cross(n), d, sky: new Map(), tris: [], area: 0, color, glow, tint: 0, base: Infinity }));
    }
    const p = [A, B, C].map((P, k): V => [P.dot(f.U), P.dot(f.S), read('color', v[k], 0), read('color', v[k], 1), read('color', v[k], 2)]);
    f.tris.push({ v: p, border: [true, true, true] });
    f.area += area;
    for (const [, s] of p) f.base = Math.min(f.base, s);
  }

  // 2. As ferramentas: põe um ponto da régua da face no lote, com a sombra dos cantos.
  const X = new THREE.Vector3();
  const lift = (f: Plane, u: number, s: number, h: number) => X.copy(f.U).multiplyScalar(u).addScaledVector(f.S, s).addScaledVector(f.n, f.d + h);
  // A sombra é larga: um valor por centésimo de face basta para as telhas todas.
  const sky = (f: Plane, u: number, s: number) => {
    const id = Math.round(u / K) * 65536 + Math.round(s / K);
    let v = f.sky.get(id);
    if (v === undefined) f.sky.set(id, (v = shade.at(lift(f, u, s, 0), f.n)));
    return v;
  };
  const put = (h: typeof body, f: Plane, [u, s, r, g, b]: V, up: number, k: number, tint = 0, glow = 0) => {
    const o = glow ? 1 : k * sky(f, u, s);
    lift(f, u, s, up);
    h.pos.push(X.x, X.y, X.z);
    h.col.push(r * o, g * o, b * o);
    h.tint.push(tint);
    h.glow.push(glow);
  };
  const fan = (h: typeof body, f: Plane, p: V[], up: (v: V) => number, k: (v: V) => number, tint = 0, glow = 0) => {
    for (let i = 1; i + 1 < p.length; i++) for (const v of [p[0], p[i], p[i + 1]]) put(h, f, v, up(v), k(v), tint, glow);
  };
  /** Lateral de `a` a `b` (contorno anti-horário), da altura `ha`/`hb` até `low`. */
  const side = (f: Plane, p: V, q: V, ha: number, hb: number, low: number, k0: number, k1: number) => {
    const all: [V, number, number][] = [[p, low, k0], [q, low, k0], [q, hb, k1], [p, low, k0], [q, hb, k1], [p, ha, k1]];
    for (const [v, h, k] of all) put(body, f, v, h, k);
  };

  // 3. A face lisa, em painéis; a coberta, fiada por fiada.
  const panels = (f: Facet, tint: number, step = PANEL * K) => {
    for (const { v } of f.tris) {
      const [u0, u1, s0, s1] = box(v);
      if (u1 - u0 < step && s1 - s0 < step) {
        fan(body, f, v, () => 0, () => 1, tint);
        continue;
      }
      for (let i = Math.floor(u0 / step); i * step < u1; i++) {
        const strip = clip(clip(v, 0, i * step, 1), 0, (i + 1) * step, -1);
        if (strip.length < 3) continue;
        for (let j = Math.floor(s0 / step); j * step < s1; j++) {
          const p = clip(clip(strip, 1, j * step, 1), 1, (j + 1) * step, -1);
          if (p.length > 2) fan(body, f, p, () => 0, () => 1, tint);
        }
      }
    }
  };
  const cover = function* (f: Facet, t: Telha): Generator<void> {
    borders(f);
    const row = t.row * grain * K, col = (t.pitch / t.cols) * grain * K, from = t.cols * 1000, lip = t.lip * K, thick = (t.thick ?? 0) * K, eps = K * 0.004;
    for (const { v, border } of f.tris) {
      yield;
      const [u0, u1, s0, s1] = box(v);
      const edge = (p: V, q: V) => border.some((on, i) => on && far(v[i], v[(i + 1) % 3], p) < eps && far(v[i], v[(i + 1) % 3], q) < eps);
      for (let r = Math.floor((s0 - f.base) / row + 1e-6); f.base + r * row < s1 - eps; r++) {
        const low = f.base + r * row, band = clip(clip(v, 1, low, 1), 1, low + row, -1);
        if (band.length < 3) continue;
        for (let i = Math.floor(u0 / col); i * col < u1; i++) {
          const p = clip(clip(band, 0, i * col, 1), 0, (i + 1) * col, -1);
          if (p.length < 3) continue;
          const h0 = t.wave(from + i, r) * K, h1 = t.wave(from + i + 1, r) * K;
          const up = (q: V) => thick + lip * (1 - (0.82 * (q[1] - low)) / row) + h0 + (h1 - h0) * (q[0] / col - i);
          fan(body, f, p, up, (q) => 1.06 - 0.32 * ((q[1] - low) / row));
          p.forEach((q, k) => {
            const w = p[(k + 1) % p.length];
            if (Math.hypot(q[0] - w[0], q[1] - w[1]) < eps) return;
            if (Math.abs(q[1] - low) < eps && Math.abs(w[1] - low) < eps) side(f, q, w, up(q), up(w), r ? thick : 0, 0.42, 0.8);
            else if (edge(q, w)) side(f, q, w, up(q), up(w), 0, 0.6, 0.8);
          });
        }
      }
    }
  };
  /** Folhas soltas sobre a massa da copa. */
  const leaves = (f: Facet, salt: number) => {
    for (const { v } of f.tris) fan(body, f, v, () => 0, () => 0.62);
    let i = 0;
    for (const { v } of f.tris) {
      const area = Math.abs((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (v[1][1] - v[0][1])) / 2 / (K * K);
      for (let n = area * 1.7 + dado(salt, i); n > 0; n--, i++) {
        const r1 = Math.sqrt(dado(i, salt)), r2 = dado(salt + 7, i), w = [1 - r1, r1 * (1 - r2), r1 * r2];
        const c = [0, 1, 2, 3, 4].map((k) => v[0][k] * w[0] + v[1][k] * w[1] + v[2][k] * w[2]) as V, tone = 0.72 + dado(i, salt + 3) * 0.62;
        const turn = dado(i + 5, salt) * 6.283, l = (0.75 + dado(i, salt + 9) * 0.5) * K, cu = Math.cos(turn), su = Math.sin(turn);
        const tip = (a: number, b: number): V => [c[0] + (cu * a - su * b) * l, c[1] + (su * a + cu * b) * l, c[2], c[3], c[4]];
        const q = [tip(-1, 0), tip(0, -0.55), tip(1, 0), tip(0, 0.55)], up = [0.1, 0.35, 0.5 + dado(salt, i) * 0.8, 0.35];
        fan(body, f, q, (p) => up[q.indexOf(p)] * K, () => tone);
      }
    }
  };

  // 4. A janela: o vidro fica onde estava, e em volta dele nascem a moldura, os caixilhos e o peitoril.
  const ink = new THREE.Color(a.frame);
  const dye = (u: number, s: number): V => [u, s, ink.r, ink.g, ink.b];
  const pane = (f: Facet) => {
    for (const { v } of f.tris) fan(glass, f, v, () => 0, () => 1, 0, f.glow);
    // Abaixo da metade é dourado ou mostrador de relógio, que só cintila: não é janela.
    if (f.glow > 0.5 && Math.abs(f.n.y) < 0.3) for (const loop of outlines(f)) frame(f, loop);
  };
  const frame = (f: Facet, loop: V[]) => {
    const us = loop.map((p) => p[0]), ss = loop.map((p) => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), s0 = Math.min(...ss), s1 = Math.max(...ss), w = (u1 - u0) / K, h = (s1 - s0) / K;
    if (w < 0.7 || h < 0.7) return;
    const t = Math.min(0.34, Math.min(w, h) * 0.13) * K, front = 0.46 * K, inner = inset(loop, t).map(([u, s]) => dye(u, s)), outer = inset(loop, -t * 0.7).map(([u, s]) => dye(u, s));
    outer.forEach((p, i) => {
      const j = (i + 1) % outer.length;
      fan(body, f, [p, outer[j], inner[j], inner[i]], () => front, () => 1);
      side(f, p, outer[j], front, front, -0.5 * K, 0.6, 0.8);
      side(f, inner[j], inner[i], front, front, 0, 0.5, 0.75);
    });
    const bar = (c: 0 | 1, m: number) => {
      const b = 0.09 * K;
      let p = clip(clip(inner, c, m - b, 1), c, m + b, -1);
      if (p.length < 3) return;
      p = p.map((q) => dye(q[0], q[1]));
      fan(body, f, p, () => front * 0.7, () => 0.95);
      p.forEach((q, i) => {
        const r = p[(i + 1) % p.length];
        if (Math.abs(q[c] - r[c]) < b * 0.2) side(f, q, r, front * 0.7, front * 0.7, 0, 0.55, 0.7);
      });
    };
    // Rosácea, óculo e relógio têm os raios deles: ganham só o aro.
    if (loop.length > 7 && Math.abs(w - h) < w * 0.12) return;
    const across = Math.min(6, Math.max(w > 1.3 ? 2 : 1, Math.round(w / 1.5))), up = Math.min(9, Math.max(h > 1.6 ? 2 : 1, Math.round(h / 1.7)));
    for (let i = 1; i < across; i++) bar(0, u0 + ((u1 - u0) * i) / across);
    for (let i = 1; i < up; i++) bar(1, s0 + ((s1 - s0) * i) / up);
    // Peitoril só onde o vão tem pé reto.
    const foot = loop.filter((p) => p[1] - s0 < 0.05 * K).map((p) => p[0]);
    if (foot.length > 1 && Math.max(...foot) - Math.min(...foot) > (u1 - u0) * 0.8 && w > 1.2) {
      const o = 0.45 * K, y0 = s0 - 0.62 * K, y1 = s0 - 0.16 * K, n = 0.75 * K, c = [dye(u0 - o, y0), dye(u1 + o, y0), dye(u1 + o, y1), dye(u0 - o, y1)];
      fan(body, f, c, () => n, () => 0.92);
      c.forEach((p, i) => side(f, p, c[(i + 1) % 4], n, n, -0.5 * K, i === 2 ? 1 : 0.55, i === 2 ? 1.05 : 0.7));
    }
  };

  let salt = 0;
  const roofs: [Facet, Telha][] = [];
  for (const f of facets.values()) {
    salt++;
    yield;
    if (f.glow > 0) {
      pane(f);
      continue;
    }
    const skin = pick(a.peles, f.color, f.n.y), [w, h, full] = span(f), big = f.area > 0.9 * K * K;
    if (skin.leaf) leaves(f, salt);
    else if (big && skin.telha && (skin.steep || f.n.y > 0.28)) roofs.push([f, skin.telha]);
    else if (skin.door && w > 2.6 * K && h > 3.6 * K && h > w * 0.7 && full > 0.3) yield* cover(f, TABUAS);
    else panels(f, big && skin.wall !== undefined && w > 3 * K ? (skin.wall ? SECOND_LOOK : 1) : 0);
  }
  yield;
  level(roofs.map(([f]) => f));
  yield;
  const cells = roofs.reduce((n, [f, t]) => n + (f.area * t.cols) / (t.row * t.pitch * K * K), 0) / grain ** 2;
  grain *= Math.max(1, Math.sqrt(cells / CELLS));
  for (const [f, t] of roofs) {
    yield* cover(f, t);
  }
  yield;

  const out = function* (...hs: (typeof body)[]): Generator<void, THREE.BufferGeometry> {
    const g = new THREE.BufferGeometry();
    const all = (k: keyof typeof body, size: number) => {
      const to = new Float32Array(hs.reduce((n, h) => n + h[k].length, 0));
      let o = 0;
      for (const h of hs) to.set(h[k], o), (o += h[k].length);
      g.setAttribute(k === 'pos' ? 'position' : k === 'col' ? 'color' : k, new THREE.BufferAttribute(to, size));
    };
    for (const [k, size] of [['pos', 3], ['col', 3], ['tint', 1], ['glow', 1]] as const) all(k, size), yield;
    g.setAttribute('normal', new THREE.BufferAttribute(yield* normalsJob(g.attributes.position.array as Float32Array), 3));
    return g;
  };
  const made = yield* out(glass, body);
  made.userData.near = a.near;
  if (!folds.length) return { body: made, cloth: null };
  const flag = yield* out(cloth);
  flag.setAttribute('normal', new THREE.Float32BufferAttribute(folds, 3));
  return { body: made, cloth: flag };
}

/** Largura e altura do maior triângulo da face, e quanto dessa caixa ele enche: porta e parede enchem metade; viga inclinada, quase nada. */
const span = (f: Facet) => {
  let w = 0, h = 0, full = 0;
  for (const { v } of f.tris) {
    const [u0, u1, s0, s1] = box(v);
    if ((u1 - u0) * (s1 - s0) > w * h) (w = u1 - u0), (h = s1 - s0), (full = Math.abs((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (v[1][1] - v[0][1])) / 2 / (w * h));
  }
  return [w, h, full];
};
/** Faces vizinhas de um telhado curvo começam a contar as fiadas da mesma altura, senão a telha desencontra na emenda. */
function level(roofs: Facet[]) {
  const lead = new Map(roofs.map((f) => [f, f])), at = new Map<string, Facet>(), P = new THREE.Vector3();
  const top = (f: Facet): Facet => (lead.get(f) === f ? f : top(lead.get(f)!));
  const low = new Map(roofs.map((f) => [f, f.base * f.S.y + f.n.y * f.d]));
  for (const f of roofs) for (const { v } of f.tris) {
    const ends = v.map((p) => P.copy(f.U).multiplyScalar(p[0]).addScaledVector(f.S, p[1]).addScaledVector(f.n, f.d).toArray().map((x) => Math.round(x * 2e4)).join());
    ends.forEach((k, i) => {
      const id = [k, ends[(i + 1) % 3]].sort().join('|'), g = at.get(id);
      if (!g) at.set(id, f);
      else if (g.n.dot(f.n) > 0.9) {
        const x = top(f), y = top(g);
        if (x !== y) lead.set(x, y), low.set(y, Math.min(low.get(x)!, low.get(y)!));
      }
    });
  }
  for (const f of roofs) f.base = (low.get(top(f))! - f.n.y * f.d) / f.S.y;
}
const box = (v: V[]) => [Math.min(v[0][0], v[1][0], v[2][0]), Math.max(v[0][0], v[1][0], v[2][0]), Math.min(v[0][1], v[1][1], v[2][1]), Math.max(v[0][1], v[1][1], v[2][1])];
/** Distância do ponto à reta. */
const far = (a: V, b: V, p: V) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
const spot = ([u, s]: V) => `${Math.round(u * 2e5)},${Math.round(s * 2e5)}`;

/** Marca que arestas são da beira da face, e não emenda entre dois triângulos dela. */
function borders(f: Facet) {
  const seen = new Set<string>();
  for (const { v } of f.tris) v.forEach((p, i) => seen.add(`${spot(p)}|${spot(v[(i + 1) % 3])}`));
  for (const t of f.tris) t.border = t.v.map((p, i) => !seen.has(`${spot(t.v[(i + 1) % 3])}|${spot(p)}`));
}
/** Os contornos da face, anti-horários (as janelas de uma fachada estão no mesmo plano), sem os pontos no meio de um lado reto. */
function outlines(f: Facet): V[][] {
  borders(f);
  const next = new Map<string, V>(), from = new Map<string, V>(), loops: V[][] = [];
  for (const { v, border } of f.tris) v.forEach((p, i) => border[i] && (next.set(spot(p), v[(i + 1) % 3]), from.set(spot(p), p)));
  while (next.size) {
    const loop: V[] = [];
    for (let k = next.keys().next().value!; next.has(k); ) {
      loop.push(from.get(k)!);
      const q = next.get(k)!;
      next.delete(k);
      k = spot(q);
    }
    const p = loop.filter((q, i) => far(loop.at(i - 1)!, loop[(i + 1) % loop.length], q) > 1e-5);
    if (p.length > 2) loops.push(p);
  }
  return loops;
}
/** Recua (ou, com `t` negativo, avança) cada lado do contorno. */
function inset(p: V[], t: number): V[] {
  return p.map((q, i) => {
    const a = p.at(i - 1)!, b = p[(i + 1) % p.length], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]), l2 = Math.hypot(b[0] - q[0], b[1] - q[1]);
    const n1 = [-(q[1] - a[1]) / l1, (q[0] - a[0]) / l1], n2 = [-(b[1] - q[1]) / l2, (b[0] - q[0]) / l2], k = t / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k, q[2], q[3], q[4]];
  });
}
