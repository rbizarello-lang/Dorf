// Obras: o que a jogada traz leva tempo para existir. A casa sobe fiada por fiada dentro do andaime, a lavoura nasce atrás de quem
// semeia. Só aparência: a regra, os pontos e o save já fecharam na jogada, e o fim é sempre a peça de `buildTile`. `?obra=base` desliga.
//
// A altura construída viaja no `w` da terceira coluna da matriz da instância (`kitMesh.ts`): o vértice acima dela desce até ela, então a
// parede cresce sem esticar a janela e a sombra acompanha. Nenhum triângulo, programa ou draw call a mais pela casa em si.
import * as THREE from 'three/webgpu';
import { sitesVia } from './boardClarity';
import type { Pool } from './pool';
import type { Laying, ViaKind } from './laying';
import type { Deco } from './tileBuilder';

/** O que sobe por fiadas. Cada família: segundos por unidade de altura e limites da obra (s do mundo). */
const RISE: [RegExp, number, number, number][] = [
  [/^wall:/, 38, 9, 15],
  [/^(barn|shed|farm:(house|silo|tank)|mill$|mill:water|silo|granary|landmark|special:|site:|gate:)/, 38, 8, 18],
  [/^(bridge|pier)/, 60, 8, 14],
  [/^(mureta|fence|well|logs|woodpile|shaduf|hazakake|apiary)/, 60, 4, 9],
];
const SOWN = /^(crop:|row:)/;
/** O que nasce muda e ganha corpo no lugar, sem ninguém. */
const SPROUT = /^(tree:|bush)/;
/** O que só faz sentido com a obra pronta: a flâmula do marco e o fogo da torre. */
const LATE = /^(pennant|flame$)/;
/** Andaime de antes e o que gira: ficam fora da queda. */
const MOVES = /^(scaffold|sails|rotor|wheel:)/;
/** Fim de toda obra da peça, contado do pouso. */
const LAST = 26;
const COURSES = 14;
/** Plantas mais próximas que isto são da mesma mancha de lavoura. */
const PATCH = 0.24;
const tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4(), v = new THREE.Vector3(), white = new THREE.Color('#ffffff');

export interface Slot { pool: Pool; i: number }
export interface Hand { key: 'folk:axe' | 'folk:hoe' | 'folk:sack'; m: THREE.Matrix4; color: THREE.Color }

/** Uma construção: as instâncias dela (parede e telhado), o tempo e o andaime. */
interface Job {
  k: number;
  roof: number;
  t0: number;
  dur: number;
  h: number;
  roofH: number;
  step: number;
  x: number; y: number; z: number; ry: number; w: number; d: number;
  scaffold: Slot | null;
  /** Lado da casa por onde o material chega, revisto a cada volta de quem o traz (-1: só há água em redor). */
  pile: number;
  round: number;
  tall: boolean;
}
interface Row { k: number; t0: number; done: boolean; tree?: number; late?: boolean }
interface Sower { path: [number, number][]; len: number[]; speed: number; t0: number; end: number }
interface Site {
  t0: number;
  slots: (Slot | null)[];
  keys: string[];
  full: Float32Array[];
  colors: THREE.Color[];
  jobs: Job[];
  rows: Row[];
  sowers: Sower[];
  end: number;
  /** A via e a água da peça (`laying.ts`). */
  lay: Laying | null;
  road: boolean;
  water: boolean;
}

export interface WorksHost {
  readonly time: number;
  matrix(pool: Pool, i: number): Float32Array;
  put(pool: Pool, i: number, m: THREE.Matrix4, c: THREE.Color): void;
  pool(key: string, x: number, z: number): Pool | null;
  shape(key: string): THREE.BufferGeometry | undefined;
  ground(x: number, z: number): number;
  /** Há água ali? Ninguém trabalha dentro do canal. */
  wet(x: number, z: number): boolean;
  /** `r` = raio de onde o pó sai: fora da parede, senão ele nasce dentro da casa. */
  dust(x: number, z: number, n: number, r: number): void;
  redrawShadow(): void;
  /** Batida de martelo ou de enxada naquele ponto. */
  noise(kind: 'hammer' | 'hoe', x: number, z: number): void;
  /** Uma obra acabou: a chaminé da peça já pode fumar. */
  finished(): void;
  /** A via ou a água da peça ficou pronta: já se passa por ela. */
  opened(key: number, what: 'road' | 'water'): void;
}

const xz = (p: readonly number[]) => [p[0], p[1]] as const;
const SHIRTS = ['#b8744a', '#5b7a8c', '#a89a5e', '#8c5560'].map((c) => new THREE.Color(c));

export class Works {
  constructor(private readonly h: WorksHost) {}
  readonly sites = new Map<number, Site>();
  /** Quem trabalha agora: a `Life` os desenha nos lotes de sempre. */
  readonly hands: Hand[] = [];
  private used = 0;

  /** A decoração espera a obra? (a peça que cai já desce como lote por construir). */
  static waits(key: string) {
    return (sitesVia && /^(lily|moored|fish)$/.test(key)) || SOWN.test(key) || SPROUT.test(key) || key.startsWith('roof:') || LATE.test(key) || MOVES.test(key) || RISE.some(([r]) => r.test(key));
  }

  private bounds(key: string) {
    const g = this.h.shape(key);
    if (!g) return null;
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox!;
  }

  begin(key: number, decos: readonly Deco[], slots: (Slot | null)[], at: number, lay: Laying | null = null) {
    const s: Site = { lay, road: !lay?.roadEnd, water: !lay?.waterEnd, t0: at, slots, keys: decos.map((d) => d.key), full: [], colors: [], jobs: [], rows: [], sowers: [], end: 0 };
    const roofs = new Map<string, number>();
    decos.forEach((d, k) => {
      const sl = slots[k];
      s.full[k] = sl ? Float32Array.from(this.h.matrix(sl.pool, sl.i)) : new Float32Array(16);
      s.colors[k] = d.color.clone();
      if (sl && d.key.startsWith('roof:')) roofs.set(`${d.x.toFixed(3)},${d.z.toFixed(3)}`, k);
    });
    decos.forEach((d, k) => {
      if (!slots[k] || d.transient) return;
      const kind = RISE.find(([r]) => r.test(d.key)), box = kind && this.bounds(d.key);
      if (!kind || !box) return;
      const e = s.full[k], sy = Math.hypot(e[4], e[5], e[6]), sx = Math.hypot(e[0], e[1], e[2]), sz = Math.hypot(e[8], e[9], e[10]);
      const roof = d.key.startsWith('wall:') ? roofs.get(`${d.x.toFixed(3)},${d.z.toFixed(3)}`) ?? -1 : -1;
      const rb = roof >= 0 ? this.bounds(decos[roof].key) : null;
      const h = box.max.y, world = h * sy;
      const dur = THREE.MathUtils.clamp(kind[1] * (world + (roof >= 0 ? 0.08 : 0)), kind[2], kind[3]);
      const tall = kind === RISE[0] || (kind === RISE[1] && world > 0.12);
      s.jobs.push({ k, roof, t0: 0, dur, h, roofH: rb?.max.y ?? 0, step: -1, x: e[12], y: e[13], z: e[14], ry: Math.atan2(e[8], e[10]), w: (box.max.x - box.min.x) * sx, d: (box.max.z - box.min.z) * sz, scaffold: null, pile: 0, round: -1, tall });
    });
    // As obras da peça começam em escada, e todas acabam dentro do prazo.
    s.jobs.sort((a, b) => b.dur - a.dur);
    const longest = s.jobs[0]?.dur ?? 0, gap = Math.min(1.8, (LAST - 2 - longest) / Math.max(1, s.jobs.length - 1));
    s.jobs.forEach((j, n) => (j.t0 = 0.6 + n * Math.max(0.2, gap)));
    for (const j of s.jobs) s.end = Math.max(s.end, j.t0 + j.dur + 1.4);
    const built = s.end;
    this.sow(s, decos);
    decos.forEach((d, k) => {
      if (!slots[k] || !SPROUT.test(d.key)) return;
      const u = (Math.sin(s.full[k][12] * 12.9 + s.full[k][14] * 78.2) * 43758.5) % 1, r = Math.abs(u);
      s.rows.push({ k, t0: r * 2.5, done: false, tree: 14 + r * 7 });
      s.end = Math.max(s.end, r * 9.5 + 14);
    });
    if (s.jobs.length) s.keys.forEach((k, i) => slots[i] && LATE.test(k) && s.rows.push({ k: i, t0: built - 0.8, done: false, late: true }));
    if (lay?.waterEnd) s.keys.forEach((k, i) => slots[i] && k === 'lily' && s.rows.push({ k: i, t0: lay.waterEnd - 0.4, done: false, late: true }));
    if (lay) s.end = Math.max(s.end, lay.roadEnd, lay.end);
    if (!s.jobs.length && !s.rows.length && !lay?.end) return false;
    this.sites.set(key, s);
    this.apply(s, 0, true);
    return true;
  }

  /** Reparte a lavoura em faixas e dá um caminho em vaivém a cada semeador; a planta nasce quando ele passa. */
  private sow(s: Site, decos: readonly Deco[]) {
    // Cada mancha tem a sua gente: ninguém atravessa o rio que corta a lavoura.
    const left = new Set(decos.map((d, k) => (s.slots[k] && SOWN.test(d.key) ? k : -1)).filter((k) => k >= 0));
    for (const seed of left) {
      const ks = [seed];
      left.delete(seed);
      for (const a of ks) for (const b of left) if (Math.hypot(s.full[a][12] - s.full[b][12], s.full[a][14] - s.full[b][14]) < PATCH) left.delete(b), ks.push(b);
      if (ks.length > 3) this.sowPatch(s, ks);
      else for (const k of ks) s.rows.push({ k, t0: 2 + ((k * 0.618) % 1) * 9, done: false }), (s.end = Math.max(s.end, 17));
    }
  }

  private sowPatch(s: Site, ks: number[]) {
    // As fileiras seguem o giro mais comum das plantas; sem ele, o lado comprido do campo.
    let cx = 0, cz = 0, xx = 0, zz = 0, xz = 0;
    for (const k of ks) (cx += s.full[k][12]), (cz += s.full[k][14]);
    cx /= ks.length;
    cz /= ks.length;
    for (const k of ks) {
      const x = s.full[k][12] - cx, z = s.full[k][14] - cz;
      (xx += x * x), (zz += z * z), (xz += x * z);
    }
    const a = 0.5 * Math.atan2(2 * xz, xx - zz), ux = Math.cos(a), uz = Math.sin(a);
    const pts = ks.map((k) => ({ k, u: (s.full[k][12] - cx) * ux + (s.full[k][14] - cz) * uz, v: -(s.full[k][12] - cx) * uz + (s.full[k][14] - cz) * ux }));
    const v0 = Math.min(...pts.map((p) => p.v)), v1 = Math.max(...pts.map((p) => p.v)), u0 = Math.min(...pts.map((p) => p.u)), u1 = Math.max(...pts.map((p) => p.u));
    const area = (u1 - u0) * (v1 - v0), crew = area > 1.6 ? 3 : area > 0.5 ? 2 : 1, SPEED = 0.13, T = 19;
    const strip = Math.max(0.1, area / (crew * SPEED * T)), n = Math.max(crew, Math.round((v1 - v0) / strip)), sv = (v1 - v0) / n || 1;
    const lanes: { k: number; u: number }[][] = Array.from({ length: n }, () => []);
    for (const p of pts) lanes[Math.min(n - 1, Math.floor((p.v - v0) / sv))].push(p);
    const each = Math.ceil(n / crew);
    for (let c = 0; c < crew; c++) {
      const path: [number, number][] = [], len = [0], when: { k: number; at: number }[] = [];
      let run = 0, fwd = true;
      for (let l = c * each; l < Math.min(n, (c + 1) * each); l++) {
        const lane = lanes[l];
        if (!lane.length) continue;
        lane.sort((p, q) => (fwd ? p.u - q.u : q.u - p.u));
        const vv = v0 + (l + 0.5) * sv, a0 = lane[0].u, a1 = lane[lane.length - 1].u;
        for (const u of [a0, a1]) {
          const x = cx + u * ux - vv * uz, z = cz + u * uz + vv * ux, last = path[path.length - 1];
          if (last) (run += Math.hypot(x - last[0], z - last[1])), len.push(run);
          path.push([x, z]);
        }
        const start = run - Math.abs(a1 - a0);
        for (const p of lane) when.push({ k: p.k, at: start + Math.abs(p.u - a0) });
        fwd = !fwd;
      }
      if (!path.length) continue;
      const speed = Math.max(0.05, Math.min(0.2, run / T)), t0 = 0.8 + c * 0.7;
      for (const w of when) s.rows.push({ k: w.k, t0: t0 + w.at / speed + 0.25, done: false });
      s.sowers.push({ path, len, speed, t0, end: t0 + run / speed });
      s.end = Math.max(s.end, t0 + run / speed + 6);
    }
  }

  private write(s: Site, k: number, clip: number, scale = 1, sy = scale) {
    const sl = s.slots[k];
    if (!sl) return;
    tmp.fromArray(s.full[k]);
    if (scale !== 1 || sy !== 1) tmp.multiply(tmp2.makeScale(scale, sy, scale));
    tmp.elements[11] = clip;
    this.h.put(sl.pool, sl.i, tmp, s.colors[k]);
  }

  private apply(s: Site, t: number, all = false) {
    s.lay?.apply(t);
    for (const j of s.jobs) {
      // Parede até 62% do tempo, telhado depois; a obra anda aos degraus, uma fiada de cada vez.
      const u = THREE.MathUtils.clamp((t - j.t0) / j.dur, 0, 1), step = t < j.t0 ? 0 : Math.floor(u * COURSES * 2) + 1;
      if (step === j.step && !all) continue;
      const before = j.step;
      j.step = step;
      this.moved = true;
      const split = j.roof >= 0 ? 0.62 : 1, q = Math.min(1, step / (COURSES * 2)), wall = Math.min(1, q / split), top = split < 1 ? Math.max(0, (q - split) / (1 - split)) : 0;
      this.write(s, j.k, wall >= 1 ? 0 : Math.max(0.006, wall * j.h));
      if (j.roof >= 0) {
        if (top <= 0) this.write(s, j.roof, 0, 0);
        else this.write(s, j.roof, top >= 1 ? 0 : Math.max(0.004, top * j.roofH));
      }
      if (before >= 0 && step > 1 && step % 4 === 0 && u < 1) this.h.dust(j.x, j.z, 1, Math.hypot(j.w, j.d) / 2);
      if (j.tall) {
        const up = t >= j.t0 - 0.4 && u < 1, H = (j.h + j.roofH * 0.55) * Math.hypot(s.full[j.k][4], s.full[j.k][5], s.full[j.k][6]);
        if (up && !j.scaffold) {
          const pool = this.h.pool('andaime', j.x, j.z);
          if (pool) j.scaffold = { pool, i: pool.add(tmp.makeScale(0, 0, 0), white) };
        }
        if (j.scaffold && up) {
          const grow = Math.min(1, 0.35 + wall * 0.9);
          tmp.makeRotationY(j.ry).multiply(tmp2.makeScale(j.w + 0.045, H * grow, j.d + 0.045)).setPosition(j.x, j.y, j.z);
          j.scaffold.pool.set(j.scaffold.i, tmp, white);
        } else if (j.scaffold) {
          j.scaffold.pool.remove(j.scaffold.i);
          j.scaffold = null;
          this.h.dust(j.x, j.z, 5, Math.hypot(j.w, j.d) / 2);
        }
      }
    }
    for (const r of s.rows) {
      if (r.done) continue;
      if (r.late) {
        const w = THREE.MathUtils.clamp((t - r.t0) / 0.6, 0, 1);
        if (w >= 1) r.done = true;
        if (w > 0 || all) this.write(s, r.k, 0, THREE.MathUtils.smoothstep(w, 0, 1));
        continue;
      }
      if (r.tree) {
        const w = THREE.MathUtils.clamp((t - r.t0) / r.tree, 0, 1);
        if (w >= 1) r.done = true;
        else if (w === 0 && !all) continue;
        const g = 0.28 + 0.72 * THREE.MathUtils.smootherstep(w, 0, 1);
        this.write(s, r.k, 0, g, g);
        continue;
      }
      const u = (t - r.t0) / 5;
      if (u <= 0) {
        if (all) this.write(s, r.k, 0, 0);
        continue;
      }
      if (u >= 1) r.done = true;
      // A muda desponta logo e cresce devagar.
      const g = u >= 1 ? 1 : u < 0.08 ? (u / 0.08) * 0.3 : 0.3 + 0.7 * THREE.MathUtils.smoothstep(u, 0.08, 1);
      this.write(s, r.k, 0, 0.55 + 0.45 * g, g);
    }
  }

  private hand(key: Hand['key'], x: number, z: number, ry: number, lean: number, shirt: number, bob = 0) {
    const h = (this.hands[this.used++] ??= { key, m: new THREE.Matrix4(), color: white });
    h.key = key;
    h.color = SHIRTS[shirt % SHIRTS.length];
    h.m.makeRotationY(ry).setPosition(x, this.h.ground(x, z) + bob, z);
    if (lean) h.m.multiply(tmp2.makeRotationZ(-lean));
  }

  /** A batida (`rate` por segundo, no meio de cada volta) caiu neste quadro? */
  private beat(t: number, rate: number, phase: number) {
    return this.step > 0 && Math.floor(t * rate + phase + 0.5) !== Math.floor((t - this.step) * rate + phase + 0.5);
  }

  /** Quem abre a estrada: a turma anda aos lances, trabalha parada e muda de lugar quando a camada avança. */
  private gang(lay: Laying, t: number) {
    const work = 2.6, n = Math.floor(t / work), s = (n + THREE.MathUtils.smoothstep((t / work) % 1, 0.65, 1)) * work, busy = (t / work) % 1 < 0.68;
    const at = (kind: ViaKind, key: Hand['key'], side: number, back: number, rate: number, shirt: number) => {
      const f = lay.front(kind, s);
      if (!f) return;
      const x = f.x - f.tx * back - f.tz * side, z = f.z - f.tz * back + f.tx * side, c = (t * rate + shirt * 0.37) % 1;
      // Parado, vira-se para o meio da via; andando, para a frente.
      const [dx, dz] = busy ? [f.tz * Math.sign(side) + f.tx * 0.4, -f.tx * Math.sign(side) + f.tz * 0.4] : [f.tx, f.tz];
      if (busy && this.beat(t, rate, shirt * 0.37)) this.h.noise(key === 'folk:axe' ? 'hammer' : 'hoe', x, z);
      this.hand(key, x, z, Math.atan2(-dz, dx), busy ? Math.pow(Math.sin(Math.PI * c), 2) * 0.5 : 0, shirt, busy ? 0 : Math.abs(Math.sin(t * 8)) * 0.002);
    };
    if (!lay.way.over) at('bed', 'folk:hoe', 0.075, -0.03, 0.7, 0), at('bed', 'folk:hoe', -0.07, 0.05, 0.6, 1);
    if (lay.iron) at('tie', 'folk:sack', 0.08, -0.04, 0, 2), at('rail', 'folk:axe', 0.07, 0.02, 1.1, 3), at('rail', 'folk:axe', -0.07, 0.07, 1, 0);
    else if (!lay.gentle) {
      const kind = lay.has('stone') ? 'stone' : 'pave';
      at(kind, 'folk:axe', 0.06, 0.03, 1.2, 2), at(kind, 'folk:axe', -0.06, 0.08, 1, 3);
    }
  }

  /** Pedreiros e semeadores no instante `t` da obra. */
  private crew(s: Site, t: number) {
    let n = 0;
    if (s.lay && t < s.lay.roadEnd) this.gang(s.lay, t);
    s.jobs.forEach((j, id) => {
      if (!j.tall || t < j.t0 - 0.5 || t > j.t0 + j.dur || n > 5) return;
      n += 2;
      const at = (side: number, along: number, out: number) => {
        // Ponto em volta da casa: lado (0 a 3), ao longo dele (-1 a 1) e a folga para fora.
        const a = j.ry + (side * Math.PI) / 2, half = side % 2 ? j.w / 2 : j.d / 2, wide = side % 2 ? j.d / 2 : j.w / 2;
        return [j.x + Math.sin(a) * (half + out) + Math.cos(a) * along * wide, j.z + Math.cos(a) * (half + out) - Math.sin(a) * along * wide, a] as const;
      };
      // Quem bate: três martelos e uma pausa, um lado da casa de cada vez.
      const turn = Math.floor((t - j.t0) / 4.5), [x, z, a] = at((turn + id) % 4 === 2 ? 0 : (turn + id) % 4, ((turn * 0.37 + id * 0.21) % 1) * 1.2 - 0.6, 0.035);
      const c = (t * 1.25 + id) % 5;
      if (c < 4 && this.beat(t, 1.25, id)) this.h.noise('hammer', x, z);
      if (!this.h.wet(x, z)) this.hand('folk:axe', x, z, a + Math.PI / 2, c < 4 ? Math.pow(Math.sin(Math.PI * (c % 1)), 2) * 0.6 : 0, id);
      // Quem traz: vai e volta entre a pilha e a porta.
      const per = 7, round = Math.floor((t + id * 2.3) / per);
      if (round !== j.round) (j.round = round), (j.pile = [0, 2, 1, 3].find((e) => !this.h.wet(...xz(at(e, 1.1, 0.2))) && !this.h.wet(...xz(at(e, 0.2, 0.04)))) ?? -1);
      if (j.pile < 0) return;
      const w = ((t + id * 2.3) % per) / per, back = w > 0.5, k = back ? 2 - w * 2 : w * 2, f = THREE.MathUtils.smoothstep(k, 0.08, 0.92);
      const [x0, z0] = at(j.pile, 0.2, 0.04), [x1, z1] = at(j.pile, 1.1, 0.2), dx = (x0 - x1) * (back ? -1 : 1), dz = (z0 - z1) * (back ? -1 : 1);
      this.hand('folk:sack', x1 + (x0 - x1) * f, z1 + (z0 - z1) * f, Math.atan2(-dz, dx), 0, id + 1, Math.abs(Math.sin(t * 8)) * 0.002);
    });
    for (const [id, w] of s.sowers.entries()) {
      if (t < w.t0 - 0.6 || t > w.end + 0.8) continue;
      const d = THREE.MathUtils.clamp((t - w.t0) * w.speed, 0, w.len[w.len.length - 1]);
      let i = 1;
      while (i < w.len.length - 1 && w.len[i] < d) i++;
      const p = w.path[i - 1], q = w.path[Math.min(i, w.path.length - 1)], l = (w.len[i] ?? 0) - w.len[i - 1] || 1, k = THREE.MathUtils.clamp((d - w.len[i - 1]) / l, 0, 1);
      const dx = q[0] - p[0], dz = q[1] - p[1];
      if (this.beat(t, 2 / Math.PI, id / (2 * Math.PI) + 0.25)) this.h.noise('hoe', p[0] + dx * k, p[1] + dz * k);
      if (!this.h.wet(p[0] + dx * k, p[1] + dz * k)) this.hand('folk:hoe', p[0] + dx * k, p[1] + dz * k, Math.atan2(-dz, dx), 0.12 + 0.18 * Math.max(0, Math.sin(t * 4 + id)), id + 2);
    }
  }

  private shade = 0;
  private moved = false;
  private last = 0;
  private step = 0;

  tick() {
    this.used = 0;
    // Quem joga depressa não acumula canteiros: com mais de três abertos, todos andam mais rápido (no filme da partida também).
    const dt = Math.max(0, Math.min(0.2, this.h.time - this.last)), rush = Math.max(0, [...this.sites.values()].filter((s) => !s.lay?.way.over).length - 3) * 0.6;
    this.last = this.h.time;
    this.step = dt * (1 + rush);
    if (rush) for (const s of this.sites.values()) s.t0 -= dt * rush;
    // A sombra guardada acompanha a obra uma vez por segundo, e só se alguma parede subiu.
    if (this.moved && Math.abs(this.h.time - this.shade) > 1) (this.shade = this.h.time), (this.moved = false), this.h.redrawShadow();
    for (const [key, s] of this.sites) {
      const t = this.h.time - s.t0;
      this.apply(s, t);
      this.open(key, s, t);
      if (t >= s.end) {
        this.sites.delete(key);
        this.h.finished();
      } else this.crew(s, t);
    }
    this.hands.length = Math.min(this.hands.length, this.used);
  }

  private open(key: number, s: Site, t: number) {
    if (!s.road && t >= (s.lay?.roadEnd ?? 0)) (s.road = true), this.h.opened(key, 'road');
    if (!s.water && t >= (s.lay?.waterEnd ?? 0)) (s.water = true), this.h.opened(key, 'water');
  }

  /** A via (ou a água) da peça ainda não está pronta: carroça, trem e barco esperam. */
  closed(key: number, boat: boolean) {
    const s = this.sites.get(key);
    return !!s && !(boat ? s.water : s.road);
  }

  /** A peça foi refeita por causa de uma vizinha: as formas finais são outras, o ponto da obra é o mesmo. */
  rebind(key: number, decos: readonly Deco[], slots: (Slot | null)[], lay: Laying | null = null) {
    const s = this.sites.get(key);
    if (!s) return;
    const at = s.t0;
    // Estrada pronta que vira ferrovia: só a via está em obra; as casas e a lavoura da peça já estavam feitas.
    if (s.lay?.way.over) (decos = []), (slots = []);
    this.drop(key);
    if (this.begin(key, decos, slots, at, lay)) this.apply(this.sites.get(key)!, this.h.time - at, true);
    // O que a obra de antes ainda fechava e a nova já não refaz abre no próximo quadro: ninguém mais avisaria a cachoeira e quem espera a via.
    const now = this.sites.get(key);
    if (now) (now.road &&= s.road), (now.water &&= s.water);
    else {
      if (!s.road) this.h.opened(key, 'road');
      if (!s.water) this.h.opened(key, 'water');
    }
  }

  /** As casas trocaram de forma (a vila mudou de era): a parede em obra segue na mesma fração da altura nova. */
  reshape() {
    for (const s of this.sites.values()) {
      for (const j of s.jobs) {
        const box = this.bounds(s.keys[j.k]), top = j.roof >= 0 ? this.bounds(s.keys[j.roof]) : null, e = s.full[j.k];
        if (box) (j.h = box.max.y), (j.w = (box.max.x - box.min.x) * Math.hypot(e[0], e[1], e[2])), (j.d = (box.max.z - box.min.z) * Math.hypot(e[8], e[9], e[10]));
        if (top) j.roofH = top.max.y;
      }
      this.apply(s, this.h.time - s.t0, true);
    }
  }

  /** Solta a obra sem escrever nas instâncias da peça (ela vai sair ou ser refeita). */
  drop(key: number) {
    const s = this.sites.get(key);
    if (!s) return;
    for (const j of s.jobs) if (j.scaffold) j.scaffold.pool.remove(j.scaffold.i);
    this.sites.delete(key);
  }

  /** Leva tudo ao fim já (desfazer, foto da peça pronta). */
  finish() {
    for (const [key, s] of [...this.sites]) {
      this.apply(s, 1e6, true);
      this.open(key, s, 1e6);
      for (const j of s.jobs) if (j.scaffold) j.scaffold.pool.remove(j.scaffold.i);
      this.sites.delete(key);
      this.h.finished();
    }
    this.hands.length = this.used = 0;
  }

  clear() {
    this.sites.clear();
    this.hands.length = this.used = 0;
  }

  /**
   * As pás ou a roda da peça `key` em `x`, `z` ainda esperam o prédio delas? O eixo fica à frente dele, e a casa ao lado pode estar mais
   * perto: entre as construções quase à mesma distância, vale a que acaba por último.
   */
  holds(key: number, x: number, z: number) {
    const s = this.sites.get(key);
    if (!s) return false;
    const far = (j: Job) => (j.tall ? Math.hypot(j.x - x, j.z - z) : Infinity);
    const near = Math.min(...s.jobs.map(far)) + 0.1;
    let end = -Infinity;
    for (const j of s.jobs) if (j.tall && far(j) <= near) end = Math.max(end, j.t0 + j.dur);
    return this.h.time - s.t0 < end + 0.4;
  }

  centerOf(key: number) {
    const s = this.sites.get(key), f = s?.full.find((_, k) => s.slots[k]);
    return f ? v.set(f[12], f[13], f[14]).clone() : null;
  }
}
