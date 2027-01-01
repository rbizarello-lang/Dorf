// Mapa de caminhos (tabuleiro vivo, leva 1): por onde cada peça deixa passar quem anda a pé. Uma grade fina por peça, na orientação de
// origem e sem o encaixe fluido (como a decoração sai do `buildTile`): casa, tronco, pedra, cerca, morro e água bloqueiam; rua e beira de
// estrada são o caminho mais barato; a lavoura e a mata custam mais que o prado. Só contas, sem cena: é aparência, fora do save e das
// regras. A grade é montada quando alguém precisa dela pela primeira vez e refeita com a peça.
import { edgeMid, INR } from '../core/hex';
import { T } from '../core/tiles';
import { JARDIM_KEY, VERDE_KEY } from './kits/jardins';
import { RAIO } from './kits/jardins/oficina';
import { moundOf, type ReliefSpot } from './mound';
import { type Deco, railPaths, type TileBuild } from './tileBuilder';

type V2 = [number, number];
/** Lado da célula e células por lado (o hexágono cabe em ±1). */
const CELL = 0.05, N = 41, HALF = (N - 1) / 2;
/** Folga do corpo até a parede ou o tronco. */
const CLEAR = 0.024;
/** Folga de quem passeia na rua, medida no ponto e não na célula. Menor que `CLEAR`: o meio de toda célula livre serve. */
export const EYE_CLEAR = 0.02;
/** Quanto a forma de perto passa da pegada do mapa, na altura dos olhos: a porta, a moldura e o degrau da casa (na escala dela), e nas outras construções
 * a tábua e o rodapé (a árvore e o que está na feira ficam na pegada); `place` é a das paradas e dos segredos construídos, de beirais baixos. É medida, não gosto: `tests/street-houses.ts` compara com cada forma da rua. */
export const SKIN = { wall: 0.026, other: 0.016, place: 0.032 };
/** Paradas, estações e segredos que são prédio: de perto ganham o acabamento das casas (`StreetHouses`). */
export const PLACE = /^(terminus|depot$|special:station$|egg:(abadia|lavoir|acucar|pouso|pombal)$)/;
/** Meia-largura da via onde se pisa na estrada; até aqui a ponte e a estrada passam sobre a água. */
const ROAD_FOOT = 0.075;
/** Células livres e ligadas que fazem de um trecho um lugar para passear (100 = um décimo da peça). */
const ROOM = 100;
const COST = { street: 4, road: 6, open: 9, yard: 12, crop: 15, wood: 20, rails: 40 };

/** Lugar de trabalho ou de encontro dentro da peça, tirado da decoração. */
export type SpotKind = 'feira' | 'cais' | 'lenha' | 'serraria' | 'moinho';
const SPOT: Record<string, SpotKind> = {
  'prop:banca': 'feira', well: 'feira', 'well:epoca': 'feira', station: 'feira', 'station:epoca': 'feira', terminus: 'feira', 'terminus:epoca': 'feira', depot: 'feira', 'prop:sacos': 'feira', 'prop:barris': 'feira', 'prop:tapetes': 'feira', 'prop:anforas': 'feira',
  pier: 'cais', moored: 'cais', 'prop:rede': 'cais', woodpile: 'lenha', 'prop:lenha': 'lenha', silo: 'lenha',
  logs: 'serraria', mill: 'moinho', 'mill:water': 'moinho',
};
/** O que não barra ninguém: rasteiras, o que anda e o que fica na água ou no ar. */
const SOFT = /^(grass|flower|lily|reed|fish|crop:|row:|roof:|sails|rotor|wheel|bridge|animal|fauna:|folk:|yard:|wade:|moored|mist)/;

/** Quem trabalha ou espera parado (a lavadeira, o pescador, o lenhador) barra como uma pedra; quem leva sacos vai e volta e não barra. */
const stands = (d: Deco) => d.key.startsWith('folk:') && d.anim !== 'carry';

export interface WalkGround {
  edges: readonly T[];
  seed: number;
  rot: number;
  station: boolean;
  /** Via férrea: anda-se ao lado dela, e só se atravessa. */
  rails: boolean;
  /** O que barra o caminho: kit, lugar, giro e escala (`drawn` = o lugar com o encaixe fluido). A pegada é medida ao montar a grade, porque a casa muda de forma na virada de era. */
  things: { key: string; x: number; z: number; ry: number; sx: number; sy?: number; sz: number; drawn?: V2; rock?: number[] }[];
  foot: (key: string, side?: -1 | 0 | 1, sy?: number) => Foot;
  /** O que barra o caminho sem ser decoração da peça (o Centro da vila, os monumentos, o pódio da maravilha), lido ao montar a grade. */
  extra?: () => WalkGround['things'];
  streets: V2[][];
  /** Caminho de sirga na margem, a partir da borda `a` (de origem). */
  track?: { a: number; pts: V2[] };
  spots: { kind: SpotKind; x: number; z: number }[];
  houses: V2[];
  relief?: ReliefSpot;
  /** A lavoura é em patamares: a altura deles não está no campo de encostas, então ninguém anda ali. */
  terraced: boolean;
  /** Encaixe fluido: desfaz o deslocamento da decoração (a grade é da peça sem ele). */
  undo?: (x: number, z: number) => V2;
  /** Distância à água da peça, calculada só quando a grade é montada. */
  reach: () => ((x: number, z: number) => number) | null;
}

/** Pegada posta na peça: centro, metades e giro (cosseno e seno). */
interface Box { key: string; bx: number; bz: number; hx: number; hz: number; c: number; s: number; k: number }

/** Pegada do kit na altura das pernas: [x0, x1, z0, z1]; null = nada ali. */
export type Foot = readonly [number, number, number, number] | null;

export function groundOf(b: Pick<TileBuild, 'decos' | 'streets' | 'towpath' | 'relief' | 'terraceStart'>, def: { edges: readonly T[]; seed: number; special?: string }, rot: number, foot: WalkGround['foot'], rails: boolean, reach: WalkGround['reach'], undo?: WalkGround['undo']): WalkGround {
  const things: WalkGround['things'] = [], spots: WalkGround['spots'] = [], houses: V2[] = [];
  for (const d of b.decos) {
    if (d.transient || d.low) continue;
    const key = d.key.replace(/~$/, '');
    if (SPOT[key]) spots.push({ kind: SPOT[key], x: d.x, z: d.z });
    if (key.startsWith('wall:')) houses.push([d.x, d.z]);
    if (SOFT.test(key) && !stands(d)) continue;
    things.push({ key, x: d.x, z: d.z, ry: d.ry, sx: d.sx, sy: d.sy, sz: d.sz, rock: d.rock });
  }
  return { edges: def.edges, seed: def.seed, rot, station: def.special === 'station', rails, things, foot, streets: b.streets, track: b.towpath, spots, houses, relief: b.relief, terraced: b.terraceStart !== undefined, reach, undo };
}

const cellOf = (x: number, z: number) => {
  const i = Math.round(x / CELL) + HALF, k = Math.round(z / CELL) + HALF;
  return i < 0 || k < 0 || i >= N || k >= N ? -1 : k * N + i;
};
const at = (c: number): V2 => [((c % N) - HALF) * CELL, (Math.floor(c / N) - HALF) * CELL];
const MIDS = Array.from({ length: 6 }, (_, i) => edgeMid(i) as V2);
export const sectorOf = (x: number, z: number) => {
  let best = 0, top = -Infinity;
  for (let i = 0; i < 6; i++) {
    const d = x * MIDS[i][0] + z * MIDS[i][1];
    if (d > top) (top = d), (best = i);
  }
  return best;
};
const inside = (x: number, z: number) => MIDS.every(([mx, mz]) => (x * mx + z * mz) / INR <= INR + 1e-6);
const INSIDE = Uint8Array.from({ length: N * N }, (_, c) => +inside(...at(c)));

/** Os trechos das linhas, um depois do outro (x, z, dx, dz, 1/comprimento²), e a distância do ponto ao mais perto deles. */
const segments = (lines: V2[][]) => Float64Array.from(lines.flatMap((pts) => pts.slice(1).flatMap(([x, z], i) => {
  const [ax, az] = pts[i], dx = x - ax, dz = z - az;
  return [ax, az, dx, dz, 1 / (dx * dx + dz * dz || 1)];
})));
const distance = (seg: Float64Array, x: number, z: number) => {
  let best = 81;
  for (let i = 0; i < seg.length; i += 5) {
    const px = x - seg[i], pz = z - seg[i + 1], t = Math.max(0, Math.min(1, (px * seg[i + 2] + pz * seg[i + 3]) * seg[i + 4]));
    const ex = px - seg[i + 2] * t, ez = pz - seg[i + 3] * t, d = ex * ex + ez * ez;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
};

const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]] as const;

// Memória de trabalho da busca, uma só para todas as peças.
const dist = new Float64Array(N * N), from = new Int32Array(N * N), heap: number[] = [], heapD: number[] = [];
const push = (c: number, d: number) => {
  let i = heap.length;
  heap.push(c);
  heapD.push(d);
  while (i) {
    const p = (i - 1) >> 1;
    if (heapD[p] <= d) break;
    heap[i] = heap[p];
    heapD[i] = heapD[p];
    i = p;
  }
  heap[i] = c;
  heapD[i] = d;
};
const pop = () => {
  const top = heap[0], c = heap.pop()!, d = heapD.pop()!, n = heap.length;
  if (n) {
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= n) break;
      if (k + 1 < n && heapD[k + 1] < heapD[k]) k++;
      if (heapD[k] >= d) break;
      heap[i] = heap[k];
      heapD[i] = heapD[k];
      i = k;
    }
    heap[i] = c;
    heapD[i] = d;
  }
  return top;
};

export class WalkGrid {
  /** Custo de pisar em cada célula; 0 = não passa. */
  readonly cost = new Uint8Array(N * N);
  /** Região ligada de cada célula (0 = bloqueada): duas margens de um rio sem ponte são regiões diferentes. */
  readonly region = new Uint8Array(N * N);
  private roadSeg: Float64Array;
  private memo = new Map<number, V2[] | null>();

  constructor(readonly g: WalkGround) {
    const { edges, undo } = g;
    if (undo) {
      for (const d of g.things) {
        d.drawn = [d.x, d.z];
        [d.x, d.z] = undo(d.x, d.z);
      }
      for (const s of g.spots) [s.x, s.z] = undo(s.x, s.z);
      g.houses = g.houses.map(([x, z]) => undo(x, z));
      g.undo = undefined;
    }
    const road = railPaths(edges, g.seed, g.station).paths;
    const reach = edges.includes(T.Water) ? g.reach() : null;
    const mound = g.relief ? moundOf(g.relief, () => 1) : null;
    const streets = segments([...g.streets.filter(Boolean), ...(g.track ? [g.track.pts] : [])]), rails = (this.roadSeg = segments(road.map((r) => r.pts)));
    // As caixas primeiro, cada uma só nas células em volta dela.
    const shut = new Uint8Array(N * N);
    for (const { bx, bz, hx, hz, c, s } of this.boxes()) {
      const rx = Math.abs(hx * c) + Math.abs(hz * s) + CLEAR, rz = Math.abs(hx * s) + Math.abs(hz * c) + CLEAR;
      const i1 = Math.min(N - 1, Math.floor((bx + rx) / CELL) + HALF), k1 = Math.min(N - 1, Math.floor((bz + rz) / CELL) + HALF);
      for (let k = Math.max(0, Math.ceil((bz - rz) / CELL) + HALF); k <= k1; k++) for (let q = Math.max(0, Math.ceil((bx - rx) / CELL) + HALF); q <= i1; q++) {
        const dx = (q - HALF) * CELL - bx, dz = (k - HALF) * CELL - bz;
        const u = Math.abs(dx * c - dz * s) - hx, v = Math.abs(dx * s + dz * c) - hz;
        if (Math.max(u, 0) ** 2 + Math.max(v, 0) ** 2 < CLEAR * CLEAR) shut[k * N + q] = 1;
      }
    }
    for (let c = 0; c < N * N; c++) {
      if (shut[c] || !INSIDE[c]) continue;
      const [x, z] = at(c), way = distance(rails, x, z);
      if (way > ROAD_FOOT && reach && reach(x, z) < 0.085) continue;
      if (mound && mound(x, z) > 0.012) continue;
      const land = edges[sectorOf(x, z)];
      if (land === T.Field && g.terraced && way > 0.12) continue;
      this.cost[c] = distance(streets, x, z) < 0.05 ? COST.street
        : way < 0.13 ? (g.rails ? (way < 0.07 ? COST.rails : COST.open) : COST.road)
        : land === T.Village ? COST.yard : land === T.Field ? COST.crop : land === T.Forest ? COST.wood : COST.open;
    }
    this.label();
  }

  /** A pegada de cada coisa que barra o caminho: centro, metades e giro. */
  private *boxes(drawn = false): Generator<Box> {
    const { g } = this;
    for (const d of g.extra ? [...g.things, ...g.extra()] : g.things) {
      // O jardim é redondo: seis retângulos cruzados fazem o disco. A caixa dele passaria dos cantos e fecharia a rua em volta.
      if (d.key === JARDIM_KEY) {
        const r = RAIO * d.sx, [bx, bz] = (drawn && d.drawn) || [d.x, d.z], w = Math.PI / 12;
        for (let k = 0; k < 6; k++) yield { key: d.key, bx, bz, hx: r * Math.cos(w), hz: r * Math.sin(w), c: Math.cos(2 * k * w), s: Math.sin(2 * k * w), k: 1 };
        continue;
      }
      if (d.key === VERDE_KEY) continue;
      // No portal e no maciço de tufo, medir cada apoio em separado deixa o caminho central livre.
      const passage = d.key.startsWith('gate:') || d.key.startsWith('tuffArch:');
      for (const side of passage ? [-1, 1] as const : [0] as const) {
        const f = g.foot(d.key, side, side ? undefined : d.sy);
        if (!f) continue;
        // Giro em y de `ry`: (x, z) local vira (x·cos + z·sen, -x·sen + z·cos). O centro da base nem sempre é a origem do kit.
        // A rocha que liga o maciço à moradia de trás é desenhada no chão: o apoio desse lado vai até lá.
        const c = Math.cos(d.ry), s = Math.sin(d.ry), z0 = f[2] - (d.rock?.includes(side) ? 0.2 : 0), mx = ((f[0] + f[1]) / 2) * d.sx, mz = ((z0 + f[3]) / 2) * d.sz;
        const [x, z] = (drawn && d.drawn) || [d.x, d.z];
        yield { key: d.key, bx: x + mx * c + mz * s, bz: z - mx * s + mz * c, hx: ((f[1] - f[0]) / 2) * d.sx, hz: ((f[3] - z0) / 2) * d.sz, c, s, k: Math.max(d.sx, d.sz) };
      }
    }
  }

  /** A primeira coisa a menos de `clear` da linha, medida na pegada e não nas células: o caminho de sirga passa rente aos troncos. */
  hits(line: readonly V2[], clear: number): string | null {
    for (const { key, bx, bz, hx, hz, c, s } of this.boxes()) for (let i = 1; i < line.length; i++) for (let f = 0; f <= 1; f += 0.25) {
      const dx = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f - bx, dz = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f - bz;
      if (Math.hypot(Math.max(Math.abs(dx * c - dz * s) - hx, 0), Math.max(Math.abs(dx * s + dz * c) - hz, 0)) < clear) return key;
    }
    return null;
  }

  private label() {
    let n = 0;
    const stack: number[] = [];
    for (let s = 0; s < N * N; s++) {
      if (!this.cost[s] || this.region[s] || n === 255) continue;
      this.region[s] = ++n;
      stack.push(s);
      while (stack.length) {
        const c = stack.pop()!, i = c % N, k = (c - i) / N;
        for (let q = 0; q < 4; q++) {
          const a = i + STEPS[q][0], b = k + STEPS[q][1], m = b * N + a;
          if (a < 0 || b < 0 || a >= N || b >= N || !this.cost[m] || this.region[m]) continue;
          this.region[m] = n;
          stack.push(m);
        }
      }
    }
  }

  regionAt(x: number, z: number) {
    const c = cellOf(x, z);
    return c < 0 ? 0 : this.region[c];
  }

  /** O ponto livre mais perto de (x, z), até `far`, na região pedida (0 = qualquer uma). Null se não há. */
  free(x: number, z: number, region = 0, far = 0.3): V2 | null {
    let best: V2 | null = null, top = far * far;
    const r = Math.ceil(far / CELL), i0 = Math.round(x / CELL) + HALF, k0 = Math.round(z / CELL) + HALF;
    for (let k = Math.max(0, k0 - r); k <= Math.min(N - 1, k0 + r); k++) for (let i = Math.max(0, i0 - r); i <= Math.min(N - 1, i0 + r); i++) {
      const c = k * N + i;
      if (!this.cost[c] || (region && this.region[c] !== region)) continue;
      const p = at(c), d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
      if (d < top) (top = d), (best = p);
    }
    return best;
  }

  /** Os pontos livres, do mais perto de (x, z) ao mais longe: primeiro os das regiões grandes, depois os bolsos (o vão entre casas, um quintal, a beira que só se liga à peça ao lado); nenhum se a peça só tem bolsos. */
  spacious(x: number, z: number): V2[] {
    const size = new Uint16Array(256);
    let most = 0;
    for (const r of this.region) if (r) most = Math.max(most, ++size[r]);
    if (most < ROOM) return [];
    const wide: V2[] = [], tight: V2[] = [], far = (p: V2) => (p[0] - x) ** 2 + (p[1] - z) ** 2;
    for (let c = 0; c < N * N; c++) if (this.cost[c]) (size[this.region[c]] >= most * 0.4 ? wide : tight).push(at(c));
    return [wide, tight].flatMap((l) => l.sort((p, q) => far(p) - far(q)));
  }

  /** Passagem no ponto da borda `e` deslocado `off` ao longo dela: a região e o custo (0 = fechada). `wide` pede folga de rebanho. */
  gate(e: number, off: number, wide = false): { region: number; cost: number } {
    const c = cellOf(...gatePoint(e, off, 0.94));
    if (c < 0 || !this.region[c] || (wide && (!this.open(...gatePoint(e, off - 0.07, 0.94)) || !this.open(...gatePoint(e, off + 0.07, 0.94))))) return { region: 0, cost: 0 };
    return { region: this.region[c], cost: this.cost[c] };
  }

  open(x: number, z: number) {
    const c = cellOf(x, z);
    return c >= 0 && this.cost[c] > 0;
  }

  private solid: Box[] | null = null;
  /** As pegadas como quem passeia as vê: onde a coisa está desenhada e com o que a forma de perto põe para fora. */
  private walls() {
    return (this.solid ??= [...this.boxes(true)].map((b) => {
      const out = b.key.startsWith('wall:') ? SKIN.wall * b.k : /^(shed|barn|farm:|mill|landmark|center:)/.test(b.key) ? SKIN.other : PLACE.test(b.key) ? SKIN.place : 0;
      return { ...b, hx: b.hx + out, hz: b.hz + out };
    }));
  }
  /**
   * O ponto fica a `EYE_CLEAR` ou mais de toda pegada: a célula livre só garante a folga no meio dela, e na rua a câmera encosta na parede.
   * Mede onde a coisa está desenhada (o encaixe fluido leva a casa inteira, sem entortá-la), com o ponto na peça sem desfazer o encaixe.
   */
  clear(x: number, z: number) {
    for (const { bx, bz, hx, hz, c, s } of this.walls()) {
      const dx = x - bx, dz = z - bz;
      if (Math.hypot(Math.max(Math.abs(dx * c - dz * s) - hx, 0), Math.max(Math.abs(dx * s + dz * c) - hz, 0)) < EYE_CLEAR) return false;
    }
    return true;
  }

  /** Até onde se vê do ponto na direção (ux, uz), de comprimento 1, antes da primeira coisa de pé; `far` se nada aparece até lá. */
  sight(x: number, z: number, ux: number, uz: number, far: number) {
    for (const { bx, bz, hx, hz, c, s } of this.walls()) {
      const dx = x - bx, dz = z - bz, pu = dx * c - dz * s, pv = dx * s + dz * c, du = ux * c - uz * s, dv = ux * s + uz * c;
      const u1 = (-hx - pu) / du, u2 = (hx - pu) / du, v1 = (-hz - pv) / dv, v2 = (hz - pv) / dv;
      const near = Math.max(Math.min(u1, u2), Math.min(v1, v2), 0);
      if (near <= Math.min(Math.max(u1, u2), Math.max(v1, v2)) && near < far) far = near;
    }
    return far;
  }

  /** Dá para ir de `a` a `b` em linha reta, sem arbusto, tronco ou gente no meio? */
  sees(a: V2, b: V2) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.4)));
    for (let i = 0; i <= n; i++) if (!this.open(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  }

  /** Chão livre fora da rua e da beira da estrada. */
  aside(x: number, z: number) {
    return this.cost[cellOf(x, z)] > COST.road;
  }

  private water: ((x: number, z: number) => number) | null | undefined;
  /** Distância do ponto à água da peça (negativa dentro dela; infinita sem água). */
  shore(x: number, z: number) {
    if (this.water === undefined) this.water = this.g.reach();
    return this.water ? this.water(x, z) : Infinity;
  }

  /** Está no meio da lavoura? (um monte ali some entre as plantas) */
  tilled(x: number, z: number) {
    return this.cost[cellOf(x, z)] === COST.crop;
  }

  private roomy = new Map<number, Uint8Array<ArrayBuffer>>();
  /** Caminho de `a` até `b` (pontos livres da peça), já alisado; null se não se ligam. `rim` foge das paredes, que é o de um cortejo: um bit por
   * borda da peça que dá para fora do mapa e conta como parede. */
  path(a: V2, b: V2, rim?: number): V2[] | null {
    const s = cellOf(...a), t = cellOf(...b);
    if (s < 0 || t < 0 || !this.region[s] || this.region[s] !== this.region[t]) return null;
    if (rim !== undefined) {
      const out = this.search(s, t, this.room(rim));
      return out && [a, ...out, b];
    }
    const key = s * N * N + t;
    let out = this.memo.get(key);
    if (out === undefined) {
      out = this.search(s, t);
      if (this.memo.size > 60) this.memo.clear();
      this.memo.set(key, out);
    }
    return out && [a, ...out, b];
  }

  /** Os custos com as paredes afastadas: a célula encostada numa coisa custa muito mais, e a seguinte, um pouco mais. */
  private room(rim: number) {
    let out = this.roomy.get(rim);
    if (out) return out;
    const near = (i: number, r: number) => STEPS.some(([di, dk]) => {
      const m = i + (dk * N + di) * r;
      return !this.cost[m] && (INSIDE[m] || (rim >> sectorOf(...at(m))) & 1);
    });
    out = this.cost.map((c, i) => c && c + (near(i, 1) ? 110 : near(i, 2) ? 40 : 0));
    this.roomy.set(rim, out);
    return out;
  }

  /** O ponto está a uma célula ou mais de qualquer parede? */
  airy(x: number, z: number, rim: number) {
    const c = cellOf(x, z);
    return c >= 0 && this.cost[c] > 0 && this.room(rim)[c] < this.cost[c] + 100;
  }

  /** As portas dos templos da peça (o marco do tema e o Centro da vila): o ponto diante da fachada, que é o +Z do kit. */
  temples(): V2[] {
    const { g } = this;
    return [...g.things, ...(g.extra?.() ?? [])].filter((d) => d.key === 'landmark' || d.key.startsWith('center:')).map((d) => {
      const front = (g.foot(d.key)?.[3] ?? 0) * d.sz + 0.08;
      return [d.x + Math.sin(d.ry) * front, d.z + Math.cos(d.ry) * front];
    });
  }

  /** Caminho que segue uma linha (a trilha do cavalo da barca, na orientação da peça): como `path`, mas cada passo longe dela custa mais. */
  bank(a: V2, b: V2, line: V2[]): V2[] | null {
    const s = cellOf(...a), t = cellOf(...b);
    if (s < 0 || t < 0 || !this.region[s] || this.region[s] !== this.region[t]) return null;
    const seg = segments([line]), cost = this.cost.map((c, i) => (c ? Math.min(250, 3 + distance(seg, ...at(i)) ** 2 * 220) : 0)), out = this.search(s, t, cost);
    return out && [a, ...out, b];
  }

  private search(s: number, t: number, cost = this.cost): V2[] | null {
    const [tx, tz] = at(t);
    dist.fill(Infinity);
    heap.length = heapD.length = 0;
    dist[s] = 0;
    from[s] = -1;
    push(s, 0);
    while (heap.length) {
      const c = pop();
      if (c === t) break;
      const i = c % N, k = (c - i) / N;
      for (const [di, dk, w] of STEPS) {
        const a = i + di, b = k + dk;
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const m = b * N + a;
        // Na diagonal os dois lados precisam estar livres: ninguém corta a quina de uma casa.
        if (!cost[m] || (di && dk && (!cost[k * N + a] || !cost[b * N + i]))) continue;
        const d = dist[c] + w * (cost[c] + cost[m]);
        if (d >= dist[m] - 1e-9) continue;
        dist[m] = d;
        from[m] = c;
        push(m, d + (Math.hypot(((a - HALF) * CELL) - tx, ((b - HALF) * CELL) - tz) / CELL) * 2 * COST.street);
      }
    }
    if (!Number.isFinite(dist[t])) return null;
    const cells: number[] = [];
    for (let c = t; c >= 0; c = from[c]) cells.push(c);
    cells.reverse();
    return this.smooth(cells, cost);
  }

  /** Custo da reta entre duas células (Infinity se esbarra em algo). */
  private straight(a: number, b: number, cost: Uint8Array) {
    const [ax, az] = at(a), [bx, bz] = at(b), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / (CELL * 0.4)));
    let sum = 0;
    for (let k = 0; k <= n; k++) {
      const v = cost[cellOf(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)];
      if (!v) return Infinity;
      sum += v;
    }
    return ((sum / (n + 1)) * 2 * l) / CELL;
  }

  /** Estica o caminho da grade onde a reta não custa mais e arredonda as quinas (uma passada de Chaikin duas vezes). */
  private smooth(cells: number[], cost: Uint8Array): V2[] {
    const keep = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let j = i + 1;
      for (let k = Math.min(cells.length - 1, i + 14); k > i + 1; k--) if (this.straight(cells[i], cells[k], cost) <= (dist[cells[k]] - dist[cells[i]]) * 1.04) {
        j = k;
        break;
      }
      keep.push(cells[j]);
      i = j;
    }
    let pts = keep.map(at);
    for (let r = 0; r < 2 && pts.length > 2; r++) {
      const out: V2[] = [pts[0]];
      for (let k = 1; k < pts.length - 1; k++) {
        const [ax, az] = pts[k - 1], [x, z] = pts[k], [bx, bz] = pts[k + 1];
        // O corte da quina não passa de uma célula e meia: o caminho continua dentro do que a grade provou livre.
        const cut = (px: number, pz: number): V2 => {
          const l = Math.hypot(px - x, pz - z) || 1, d = Math.min(l * 0.35, CELL * 1.5);
          return [x + ((px - x) * d) / l, z + ((pz - z) * d) / l];
        };
        // O corte que passaria por cima de algo fica de fora: ali a quina é a da grade.
        const p = cut(ax, az), q = cut(bx, bz);
        if (this.open(p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25) && this.open((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) && this.open(p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75)) out.push(p, q);
        else out.push([x, z]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }

  /** A via daqui é de trilho. */
  get rails() {
    return this.g.rails;
  }

  /** Quanto da altura da via vale no ponto: 1 no leito, 0 fora dele. */
  onRoad(x: number, z: number): number {
    if (!this.roadSeg.length) return 0;
    const d = distance(this.roadSeg, x, z);
    return d <= 0.06 ? 1 : d >= 0.115 ? 0 : 1 - (d - 0.06) / 0.055;
  }

  /** Um ponto livre sorteado no setor de um terreno, na região dada (0 = qualquer uma). */
  spotOn(land: T, region: number, rand: () => number): V2 | null {
    const sides = this.g.edges.flatMap((e, i) => (e === land ? [i] : []));
    for (let tries = 0; tries < 8 && sides.length; tries++) {
      const [mx, mz] = MIDS[sides[Math.floor(rand() * sides.length)]], f = 0.4 + rand() * 0.42, s = (rand() - 0.5) * 0.6;
      const c = cellOf(mx * f - mz * s * f, mz * f + mx * s * f);
      if (c >= 0 && this.region[c] && (!region || this.region[c] === region)) return at(c);
    }
    return null;
  }
}

/** Ponto da borda `e` a `off` do meio dela (no sentido anti-horário de quem olha de dentro) e à fração `f` do centro. */
export function gatePoint(e: number, off: number, f = 1): V2 {
  const [mx, mz] = MIDS[e];
  return [mx * f - (mz / INR) * off, mz * f + (mx / INR) * off];
}
