// Obras: o que a jogada traz leva tempo para existir. A casa sobe fiada por fiada dentro do andaime, a lavoura nasce atrás de quem
// semeia. Só aparência: a regra, os pontos e o save já fecharam na jogada, e o fim é sempre a peça de `buildTile`. `?obra=base` desliga.
//
// A altura construída viaja no `w` da terceira coluna da matriz da instância (`kitMesh.ts`): o vértice acima dela desce até ela, então a
// parede cresce sem esticar a janela e a sombra acompanha. Nenhum triângulo, programa ou draw call a mais pela casa em si.
import * as THREE from 'three/webgpu';
import { sitesVia, soilDust } from './boardClarity';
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
/**
 * Leva 3, a colheita: o que se corta deixa restolho e feixes, e a terra é plantada outra vez atrás de quem recolhe. O resto (vinha, chá,
 * café, flor de corte, abóbora) se colhe no pé. Gelo e hidroponia não têm safra.
 */
const CUT = /^crop:(wheat|barley|spelt|corn|rice|lavender|sunflower|cassava|sugarcane|papyrus|quinoa|flax)/;
const REAPED = /^(row:|crop:(?!icefield|hydro))/;
const STUBBLE = 0.2, SHEAF_GAP = 0.19;
/** A reforma: a casa velha desce até este tanto da parede, e a nova sobe daí. */
const KEEP = 0.35, TAKE = 0.32, REFORM = 9;
/** Fim de toda obra da peça, contado do pouso. */
const LAST = 26;
/** Gente em obra ao mesmo tempo em cada `Works` (a reforma de uma vila grande abre dezenas de canteiros). */
const CREW = 40;
const COURSES = 14;
/** O pó da parede já sai em volta da casa; antes (`?po=base`) saía de um ponto ao lado do meio dela. */
const ASIDE = soilDust ? 0 : 0.5;
/** Plantas mais próximas que isto são da mesma mancha de lavoura. */
const PATCH = 0.24;
const tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4(), tmp3 = new THREE.Matrix4(), v = new THREE.Vector3(), white = new THREE.Color('#ffffff');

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
  /** Reforma: a casa de antes, num lote à parte, com as alturas dela. */
  old?: { wall: Slot; roof: Slot | null; h: number; roofH: number } | null;
}
interface Row { k: number; t0: number; done: boolean; tree?: number; late?: boolean; low?: boolean; sheaf?: Slot | null }
interface Sower { path: [number, number][]; len: number[]; speed: number; t0: number; end: number; cut: boolean }
/** Obra em peça já pronta: `reforma` = a vila subiu de nível; `safra` = a colheita; `chegada` = o celeiro ou a árvore que a paisagem ganhou. */
export type Mode = 'reforma' | 'safra' | 'chegada';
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
  mode?: Mode;
  /** Safra: quando começa a segunda passada, a do replantio. */
  again: number;
  /** Chegada: as construções da peça que já estavam prontas (`holds`). */
  ready?: (readonly [number, number])[];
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
  /** Tudo o que está gravado na peça. */
  standing(key: number): readonly (Slot | null)[];
  /** Para onde se olha: a gente trabalha primeiro ali. */
  readonly eye: { x: number; z: number };
  /** Batida de martelo ou de enxada naquele ponto. */
  noise(kind: 'hammer' | 'hoe', x: number, z: number): void;
  /** Uma obra acabou: a chaminé da peça já pode fumar. */
  finished(): void;
  /** A via ou a água da peça ficou pronta: já se passa por ela. */
  opened(key: number, what: 'road' | 'water'): void;
}

/** A muda desponta logo e cresce devagar. */
const sprout = (u: number) => (u >= 1 ? 1 : u < 0.08 ? (u / 0.08) * 0.3 : 0.3 + 0.7 * THREE.MathUtils.smoothstep(u, 0.08, 1));
const STRAW = new THREE.Color('#e3c878'), tint = new THREE.Color();
const xz = (p: readonly number[]) => [p[0], p[1]] as const;
const SHIRTS = ['#b8744a', '#5b7a8c', '#a89a5e', '#8c5560'].map((c) => new THREE.Color(c));

/** Que coisa, e onde: reconhece a mesma instância numa peça refeita. */
const spot = (k: string, e: ArrayLike<number>) => `${k}|${e[12].toFixed(2)}|${e[14].toFixed(2)}`;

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

  /** Há safra nessa planta? */
  static reaps(key: string) {
    return REAPED.test(key);
  }

  private bounds(key: string) {
    const g = this.h.shape(key);
    if (!g) return null;
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox!;
  }

  /** As casas de antes, um lote por kit, enquanto dura a reforma (`renew`). */
  private before = new Map<string, Pool>();
  /** As que esperam a reforma detalhadas, pelo lugar (`spot`): a peça refeita no meio dá outras vagas às mesmas casas. */
  private readonly close = new Set<string>();
  /**
   * A vila subiu de nível: `list` são as peças com casa que mudou, na ordem em que a obra chega, e `before` os lotes com a forma de antes.
   * As casas de `close` estavam detalhadas (`StreetHouses.turnEra`) e esperam a vez assim, no lote da chave com `+`.
   */
  renew(list: readonly { key: number; decos: readonly Deco[]; slots: (Slot | null)[]; at: number }[], before: Map<string, Pool>, close: ReadonlyMap<Pool, ReadonlySet<number>> = new Map()) {
    this.before = before;
    this.close.clear();
    for (const { decos, slots } of list) slots.forEach((sl, k) => sl && close.get(sl.pool)?.has(sl.i) && this.close.add(spot(decos[k].key, this.h.matrix(sl.pool, sl.i))));
    for (const l of list) this.begin(l.key, l.decos, l.slots, l.at, null, 'reforma');
    this.sweep();
  }
  private sweep() {
    // Sem obra aberta o `tick` não roda mais: a última gente não pode ficar no mapa.
    if (!this.sites.size) this.hands.length = 0;
    if (!this.before.size || [...this.sites.values()].some((s) => s.mode === 'reforma')) return;
    for (const p of this.before.values()) p.dispose();
    this.before.clear();
    this.close.clear();
  }

  begin(key: number, decos: readonly Deco[], slots: (Slot | null)[], at: number, lay: Laying | null = null, mode?: Mode) {
    const s: Site = { mode, again: 0, lay, road: !lay?.roadEnd, water: !lay?.waterEnd, t0: at, slots, keys: decos.map((d) => d.key), full: [], colors: [], jobs: [], rows: [], sowers: [], end: 0 };
    const roofs = new Map<string, number>();
    decos.forEach((d, k) => {
      const sl = slots[k];
      s.full[k] = sl ? Float32Array.from(this.h.matrix(sl.pool, sl.i)) : new Float32Array(16);
      s.colors[k] = d.color.clone();
      if (sl && d.key.startsWith('roof:')) roofs.set(`${d.x.toFixed(3)},${d.z.toFixed(3)}`, k);
    });
    decos.forEach((d, k) => {
      if (!slots[k] || d.transient) return;
      const kind = RISE.find(([r]) => r.test(d.key)), box = kind && this.bounds(d.key), was = mode === 'reforma' ? this.before.get(d.key) : undefined;
      if (!kind || !box || mode === 'safra' || (mode === 'reforma' && !was)) return;
      const e = s.full[k], sy = Math.hypot(e[4], e[5], e[6]), sx = Math.hypot(e[0], e[1], e[2]), sz = Math.hypot(e[8], e[9], e[10]);
      const roof = d.key.startsWith('wall:') ? roofs.get(`${d.x.toFixed(3)},${d.z.toFixed(3)}`) ?? -1 : -1;
      const rb = roof >= 0 ? this.bounds(decos[roof].key) : null;
      const h = box.max.y, world = h * sy;
      const dur = was ? REFORM : THREE.MathUtils.clamp(kind[1] * (world + (roof >= 0 ? 0.08 : 0)), kind[2], kind[3]);
      const tall = kind === RISE[0] || (kind === RISE[1] && world > 0.12);
      s.jobs.push({ k, roof, t0: 0, dur, h, roofH: rb?.max.y ?? 0, step: -1, x: e[12], y: e[13], z: e[14], ry: Math.atan2(e[8], e[10]), w: (box.max.x - box.min.x) * sx, d: (box.max.z - box.min.z) * sz, scaffold: null, pile: 0, round: -1, tall });
    });
    // As obras da peça começam em escada, e todas acabam dentro do prazo.
    s.jobs.sort((a, b) => b.dur - a.dur);
    const longest = s.jobs[0]?.dur ?? 0, gap = Math.min(1.8, ((mode === 'reforma' ? 18 : LAST) - 2 - longest) / Math.max(1, s.jobs.length - 1));
    s.jobs.forEach((j, n) => (j.t0 = 0.6 + n * Math.max(0.2, gap)));
    for (const j of s.jobs) s.end = Math.max(s.end, j.t0 + j.dur + 1.4);
    for (const j of s.jobs) if (mode === 'reforma') this.keepOld(s, j);
    const built = s.end;
    if (mode !== 'reforma') this.sow(s, decos);
    if (mode === 'safra') this.reap(s);
    else if (!mode || mode === 'chegada') decos.forEach((d, k) => {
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

  /** A matriz da casa no lote de antes: leva o índice que ela tem no do mapa, de onde saem as janelas acesas (`StreetHouses.lend`). */
  private asOld(m: THREE.Matrix4, s: Site, k: number) {
    m.fromArray(s.full[k]).elements[7] = (s.slots[k]!.i + 1) / 65536;
    return m;
  }
  /** A casa de antes volta ao lugar dela, no lote à parte, até a vez da reforma. */
  private keepOld(s: Site, j: Job) {
    // Parede e telhado são da mesma forma: ou os dois de perto, ou nenhum.
    const fine = [j.k, j.roof].every((k) => k < 0 || (this.before.has(`${s.keys[k]}+`) && this.close.has(spot(s.keys[k], s.full[k]))));
    const put = (k: number) => {
      const pool = k < 0 ? undefined : this.before.get(fine ? `${s.keys[k]}+` : s.keys[k]);
      return pool ? { pool, i: pool.add(this.asOld(tmp, s, k), s.colors[k]) } : null;
    };
    const wall = put(j.k), roof = put(j.roof), top = (p?: Pool) => {
      const g = p?.shape;
      if (g && !g.boundingBox) g.computeBoundingBox();
      return g?.boundingBox?.max.y ?? 0;
    };
    j.old = wall && { wall, roof, h: top(wall.pool), roofH: top(roof?.pool) };
  }

  /** A safra: a mesma ida e volta do plantio, primeiro cortando e depois plantando de novo. Os feixes ficam no campo entre as duas. */
  private reap(s: Site) {
    const last = Math.max(0, ...s.sowers.map((w) => w.end), ...s.rows.map((r) => r.t0)), cut = s.rows.some((r) => CUT.test(s.keys[r.k]));
    s.again = last + 4;
    s.end = cut ? s.again + last + 5.5 : last + 1.5;
    for (const w of s.sowers) w.cut = cut;
    const put: Float32Array[] = [];
    for (const r of [...s.rows].sort((a, b) => a.t0 - b.t0)) {
      const e = s.full[r.k];
      if (!CUT.test(s.keys[r.k]) || put.some((p) => Math.hypot(p[12] - e[12], p[14] - e[14]) < SHEAF_GAP)) continue;
      put.push(e);
      r.sheaf = null;
    }
  }

  /** Uma planta na safra: de pé, cortada, e outra vez muda. */
  private reapRow(s: Site, r: Row, t: number, all: boolean) {
    const b = t - r.t0, a = b - s.again;
    if (!CUT.test(s.keys[r.k])) {
      // Colhida no pé: a planta só estremece quando a mão passa.
      if (b >= 0.9) r.done = true;
      if (b > 0 || all) this.write(s, r.k, 0, 1, r.done || b <= 0 ? 1 : 1 - 0.14 * Math.sin((Math.PI * b) / 0.9));
      return;
    }
    if (a >= 5) r.done = true;
    if (r.sheaf !== undefined) {
      const e = s.full[r.k], k = b < 0.7 || a > -0.9 ? 0 : Math.min(1, (b - 0.7) / 0.5, (-0.9 - a) / 0.5);
      if (k > 0) {
        const pool = r.sheaf ? r.sheaf.pool : this.h.pool('feixe', e[12], e[14]);
        if (pool) {
          tmp.makeRotationY(r.k * 2.4).scale(v.setScalar(k)).setPosition(e[12], e[13], e[14]);
          const c = tint.copy(s.colors[r.k]).lerp(STRAW, /lavender|flax/.test(s.keys[r.k]) ? 0.12 : 0.7);
          if (!r.sheaf) r.sheaf = { pool, i: pool.add(tmp, c) };
          else if (k < 1 || all) this.h.put(pool, r.sheaf.i, tmp, c);
        }
      } else if (r.sheaf) {
        r.sheaf.pool.remove(r.sheaf.i);
        r.sheaf = null;
      }
    }
    if (a > 0) {
      const g = sprout(a / 5);
      this.write(s, r.k, 0, 0.55 + 0.45 * g, g);
    } else if (b > 0 || all) {
      if (r.low && !all) return;
      r.low = b >= 0.6;
      this.write(s, r.k, 0, 1, 1 - (1 - STUBBLE) * THREE.MathUtils.smoothstep(b, 0, 0.6));
    }
  }

  /** Reparte a lavoura em faixas e dá um caminho em vaivém a cada semeador; a planta nasce quando ele passa. */
  private sow(s: Site, decos: readonly Deco[]) {
    // Cada mancha tem a sua gente: ninguém atravessa o rio que corta a lavoura.
    const sown = s.mode === 'safra' ? REAPED : SOWN, left = new Set(decos.map((d, k) => (s.slots[k] && sown.test(d.key) ? k : -1)).filter((k) => k >= 0));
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
      s.sowers.push({ path, len, speed, t0, cut: false, end: t0 + run / speed });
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
      let q = Math.min(1, step / (COURSES * 2));
      if (j.old) {
        const { wall: ow, roof: or, h, roofH } = j.old, left = 1 - q / TAKE, e = this.asOld(tmp3, s, j.k);
        if (left > 0) {
          // Primeiro sai o telhado, depois a parede, até a altura que fica.
          const w = Math.min(1, left / 0.55), r = Math.max(0, (left - 0.55) / 0.45);
          e.elements[11] = r >= 1 ? 0 : (KEEP + (0.995 - KEEP) * w) * h;
          this.h.put(ow.pool, ow.i, e, s.colors[j.k]);
          if (or) {
            this.asOld(tmp3, s, j.roof);
            if (r <= 0) tmp3.scale(v.setScalar(0));
            else if (r < 1) tmp3.elements[11] = Math.max(0.004, r * roofH);
            this.h.put(or.pool, or.i, tmp3, s.colors[j.roof]);
          }
          this.write(s, j.k, 0, 0);
          if (j.roof >= 0) this.write(s, j.roof, 0, 0);
          if (step > 1 && step % 3 === 0) this.h.dust(j.x, j.z, 2, Math.hypot(j.w, j.d) / 2);
        } else this.dropOld(j);
        q = left > 0 ? -1 : KEEP * 0.62 + (1 - KEEP * 0.62) * ((q - TAKE) / (1 - TAKE));
      }
      const split = j.roof >= 0 ? 0.62 : 1, wall = Math.min(1, q / split), top = split < 1 ? Math.max(0, (q - split) / (1 - split)) : 0;
      if (q >= 0) this.write(s, j.k, wall >= 1 ? 0 : Math.max(0.006, wall * j.h));
      if (j.roof >= 0 && q >= 0) {
        if (top <= 0) this.write(s, j.roof, 0, 0);
        else this.write(s, j.roof, top >= 1 ? 0 : Math.max(0.004, top * j.roofH));
      }
      if (before >= 0 && step > 1 && step % 4 === 0 && u < 1) this.h.dust(j.x + Math.sin(step) * j.w * ASIDE, j.z + Math.cos(step * 1.7) * j.d * ASIDE, 1, Math.hypot(j.w, j.d) / 2);
      if (j.tall) {
        const up = t >= j.t0 - 0.4 && u < 1, H = (j.h + j.roofH * 0.55) * Math.hypot(s.full[j.k][4], s.full[j.k][5], s.full[j.k][6]);
        if (up && !j.scaffold) {
          const pool = this.h.pool('andaime', j.x, j.z);
          if (pool) j.scaffold = { pool, i: pool.add(tmp.makeScale(0, 0, 0), white) };
        }
        if (j.scaffold && up) {
          const grow = j.old ? 1 : Math.min(1, 0.35 + wall * 0.9);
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
      if (s.mode === 'safra') {
        this.reapRow(s, r, t, all);
        continue;
      }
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
      const g = sprout(u);
      this.write(s, r.k, 0, 0.55 + 0.45 * g, g);
    }
  }

  private dropOld(j: Job) {
    if (!j.old) return;
    for (const o of [j.old.wall, j.old.roof]) if (o) o.pool.remove(o.i), o.pool.trim();
    j.old = null;
  }

  private hand(key: Hand['key'], x: number, z: number, ry: number, lean: number, shirt: number, bob = 0) {
    if (this.used >= CREW) return;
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
      if (!j.tall || t < j.t0 - 0.5 || t > j.t0 + j.dur || n > (s.mode ? 9 : 5)) return;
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
      const reap = s.mode === 'safra';
      if (reap && !w.cut) this.walk(w, t, id, 'folk:sack', 0);
      else this.walk(w, t, id, 'folk:hoe', 0, reap);
      if (!reap || !w.cut) continue;
      // Replantio: um recolhe os feixes, o outro vem atrás com a enxada.
      this.walk(w, t - s.again + 1.2, id, 'folk:sack', 1);
      this.walk(w, t - s.again, id, 'folk:hoe', 0);
    }
  }

  /** Quem percorre as fileiras, no instante `t` da passada; com `sickle` o corpo gira com a foice em vez de cavar. */
  private walk(w: Sower, t: number, id: number, key: Hand['key'], shirt: number, sickle = false) {
    if (t < w.t0 - 0.6 || t > w.end + 0.8) return;
    const d = THREE.MathUtils.clamp((t - w.t0) * w.speed, 0, w.len[w.len.length - 1]);
    let i = 1;
    while (i < w.len.length - 1 && w.len[i] < d) i++;
    const p = w.path[i - 1], q = w.path[Math.min(i, w.path.length - 1)], l = (w.len[i] ?? 0) - w.len[i - 1] || 1, k = THREE.MathUtils.clamp((d - w.len[i - 1]) / l, 0, 1);
    const dx = q[0] - p[0], dz = q[1] - p[1], x = p[0] + dx * k, z = p[1] + dz * k, hoe = key === 'folk:hoe', ry = Math.atan2(-dz, dx);
    if (hoe && this.beat(t, 2 / Math.PI, id / (2 * Math.PI) + 0.25)) this.h.noise('hoe', x, z);
    if (this.h.wet(x, z)) return;
    if (sickle) this.hand(key, x, z, ry + 0.55 * Math.sin(t * 2.6 + id), 0.16, id + 2);
    else this.hand(key, x, z, ry, hoe ? 0.12 + 0.18 * Math.max(0, Math.sin(t * 4 + id)) : 0.05, id + 2 + shirt, hoe ? 0 : Math.abs(Math.sin(t * 6)) * 0.002);
  }

  private shade = 0;
  private moved = false;
  private last = 0;
  private step = 0;

  tick() {
    this.used = 0;
    // Quem joga depressa não acumula canteiros: com mais de três abertos, todos andam mais rápido (no filme da partida também).
    const dt = Math.max(0, Math.min(0.2, this.h.time - this.last)), hurry = (s: Site) => !s.lay?.way.over && (!s.mode || s.mode === 'chegada'), rush = Math.max(0, [...this.sites.values()].filter(hurry).length - 3) * 0.6;
    this.last = this.h.time;
    this.step = dt * (1 + rush);
    if (rush) for (const s of this.sites.values()) if (hurry(s)) s.t0 -= dt * rush;
    // A sombra guardada acompanha a obra uma vez por segundo, e só se alguma parede subiu.
    if (this.moved && Math.abs(this.h.time - this.shade) > 1) (this.shade = this.h.time), (this.moved = false), this.h.redrawShadow();
    const crews: [number, Site, number][] = [], eye = this.h.eye;
    for (const [key, s] of this.sites) {
      const t = this.h.time - s.t0;
      this.apply(s, t);
      this.open(key, s, t);
      if (t >= s.end) {
        this.sites.delete(key);
        this.h.finished();
        this.sweep();
      } else if (t > 0) {
        const e = s.full.find((_, k) => s.slots[k]);
        crews.push([e ? Math.hypot(e[12] - eye.x, e[14] - eye.z) : 0, s, t]);
      }
    }
    for (const [, s, t] of crews.sort((a, b) => a[0] - b[0])) {
      if (this.used >= CREW) break;
      this.crew(s, t);
    }
    for (const p of this.before.values()) p.flush();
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
    // Obra em peça pronta: só o que estava em obra continua, no mesmo lugar e com o mesmo kit.
    if (s.mode) {
      const had = new Set(s.slots.flatMap((sl, k) => (sl ? [spot(s.keys[k], s.full[k])] : [])));
      slots = slots.map((sl, k) => (sl && had.has(spot(decos[k].key, this.h.matrix(sl.pool, sl.i))) ? sl : null));
    }
    // Estrada pronta que vira ferrovia: só a via está em obra; as casas e a lavoura da peça já estavam feitas.
    if (s.lay?.way.over) (decos = []), (slots = []);
    this.shut(key);
    if (this.begin(key, decos, slots, at, lay, s.mode)) this.apply(this.sites.get(key)!, this.h.time - at, true);
    // O que a obra de antes ainda fechava e a nova já não refaz abre no próximo quadro: ninguém mais avisaria a cachoeira e quem espera a via.
    const now = this.sites.get(key);
    if (now) (now.road &&= s.road), (now.water &&= s.water);
    else {
      if (!s.road) this.h.opened(key, 'road');
      if (!s.water) this.h.opened(key, 'water');
      this.sweep();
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
    this.shut(key);
    this.sweep();
  }
  private shut(key: number) {
    const s = this.sites.get(key);
    if (!s) return;
    this.strip(s);
    this.sites.delete(key);
  }
  /** Tira do campo o que era só da obra: andaimes, feixes e a casa de antes. */
  private strip(s: Site) {
    for (const j of s.jobs) {
      if (j.scaffold) j.scaffold.pool.remove(j.scaffold.i);
      this.dropOld(j);
    }
    for (const r of s.rows) if (r.sheaf) r.sheaf.pool.remove(r.sheaf.i);
  }

  /** Leva tudo ao fim já (desfazer, foto da peça pronta). */
  finish(mode?: Mode) {
    for (const [key, s] of [...this.sites]) {
      if (mode && s.mode !== mode) continue;
      this.apply(s, 1e6, true);
      this.open(key, s, 1e6);
      this.strip(s);
      this.sites.delete(key);
      this.h.finished();
    }
    this.sweep();
    this.hands.length = this.used = 0;
  }

  clear() {
    this.sites.clear();
    this.sweep();
    this.hands.length = this.used = 0;
  }

  /**
   * As pás ou a roda da peça `key` em `x`, `z` ainda esperam o prédio delas? O eixo fica à frente dele, e a casa ao lado pode estar mais
   * perto: entre as construções quase à mesma distância, vale a que acaba por último.
   */
  holds(key: number, x: number, z: number) {
    const s = this.sites.get(key);
    if (!s || s.mode === 'reforma' || s.mode === 'safra') return false;
    const far = (j: Job) => (j.tall ? Math.hypot(j.x - x, j.z - z) : Infinity);
    const near = Math.min(...s.jobs.map(far)) + 0.1;
    if (s.mode) {
      // Na chegada a peça já tinha prédios: o moinho pronto não para porque o celeiro ao lado está subindo.
      s.ready ??= this.h.standing(key).flatMap((o) => {
        if (!o || !(RISE[0][0].test(o.pool.tag) || RISE[1][0].test(o.pool.tag)) || s.slots.some((sl) => sl && sl.pool === o.pool && sl.i === o.i)) return [];
        const e = this.h.matrix(o.pool, o.i);
        return [[e[12], e[14]] as const];
      });
      if (s.ready.some(([a, b]) => Math.hypot(a - x, b - z) < near - 0.1)) return false;
    }
    let end = -Infinity;
    for (const j of s.jobs) if (j.tall && far(j) <= near) end = Math.max(end, j.t0 + j.dur);
    return this.h.time - s.t0 < end + 0.4;
  }

  centerOf(key: number) {
    const s = this.sites.get(key), f = s?.full.find((_, k) => s.slots[k]);
    return f ? v.set(f[12], f[13], f[14]).clone() : null;
  }
}
