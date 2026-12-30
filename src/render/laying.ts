// Leva 2 das obras (`works.ts`): o que está desenhado na malha do chão e da água também leva tempo para existir. A estrada começa
// trilha e o calçamento avança a partir da vizinha; na ferrovia vêm a brita, os dormentes e os trilhos, um atrás do outro; a água entra
// pela borda ligada e enche o leito. Só reescreve vértices que a peça já gravou, na forma final: nenhum triângulo, atributo ou programa
// a mais, e o fim é a malha de `buildTile` bit a bit.
import * as THREE from 'three/webgpu';
import { GROUND_COLOR_RANGE } from './groundMesh';
import type { TileBuild } from './tileBuilder';

/** Trecho da via em `TileBuild.pos`: leito, piso do dique, pedra ou laje, dormente, trilho e marca rente ao leito. */
export type ViaKind = 'bed' | 'pave' | 'stone' | 'tie' | 'rail' | 'mark';
export interface Via {
  spans: [ViaKind, number, number][];
  /** Nas Encostas o decalque se divide para seguir o chão: onde foi parar cada triângulo de `spans`, a partir de `start`. */
  moved?: { start: number; to: Uint32Array };
  /** Eixo de cada ramo: x, z, x, z... */
  axis: Float32Array[];
  /** Meia largura. */
  half: number;
  /** Via cuja beira se desfaz no chão (areia, terra batida). */
  soft: boolean;
}

/** Os vetores de uma malha (bloco do mapa ou peça viva) e como avisar a placa. `at` leva do vértice de triângulo solto ao soldado. */
export interface Skin {
  arrays(): { pos: Float32Array; col?: Uint16Array; spl?: Uint16Array; bed?: Float32Array };
  at(corner: number): number;
  touch(from: number, n: number): void;
}

/** Por onde a via e a água chegam à peça (pontos locais, no meio de cada borda já ligada). `over`: a estrada pronta que vira ferrovia. */
export interface Way { roads: [number, number][]; waters: [number, number][]; over?: boolean; wet?: boolean }

interface Part { i: Uint32Array; when: Float32Array; pos: Float32Array; col: Uint16Array; spl: Uint16Array; foot: Float32Array; rim: Float32Array; kind: ViaKind; row?: Float32Array }
/** O leito descoberto: barro até a água o cobrir. */
interface Mud { i: Uint32Array; when: Float32Array; col: Uint16Array; deep: Float32Array }
/** O corte da água na lateral da peça: a beira de cima sobe com o nível, a de baixo é o leito. As bolhas da nascente boiam e vão junto. */
interface Glass { i: Uint32Array; when: Float32Array; top: Float32Array; low: Float32Array; drop: number }
interface Pool { i: Uint32Array; when: Float32Array; y: Float32Array; deep: Float32Array; drop: Float32Array }

/** Quando cada camada começa e quanto leva para cruzar uma peça de lado a lado (s). */
const PACE: Record<ViaKind, readonly [number, number]> = { bed: [0.8, 11], pave: [1.4, 15], stone: [1.6, 15], tie: [3, 12], rail: [6.5, 12], mark: [1.6, 11] };
const IRON_BED = [0.6, 7] as const;
/** Trilho sobre a estrada que já existia: a turma passa depressa, uma peça depois da outra. */
const OVER: Partial<Record<ViaKind, readonly [number, number]>> = { tie: [0.1, 5], rail: [1.6, 5] };
/** De um lado ao outro da peça, a medida de `PACE`. */
const ACROSS = 1.73;
const WATER_T0 = 0.3, WATER_RUN = 4.5, WATER_RISE = 1.6;
/** Quanto a peça solta fica enterrada antes da vez dela, e a altura de que ela assenta. */
const SUNK = 0.09, HOP = 0.022;
/** Largura da trilha antes de a via abrir. */
const TRAIL = 0.45, BURIED = 0.03;
/** O leito guarda a cor de barro até a água acima dele encher, e a perde aos poucos. */
const MUD_FADE = 1.2;
/** Fundura que a água escondida declara: rasa o bastante para ter a cor do leito, funda o bastante para não espumar. */
const HIDDEN_DEPTH = 0.02;
const MUD = new THREE.Color('#5b4a34');
const SOIL = new THREE.Color('#7a5c3e');
const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class Laying {
  /** Fim da via e da água, em segundos do pouso (0 = a peça não tem). */
  roadEnd = 0;
  waterEnd = 0;
  readonly iron: boolean;
  private parts: Part[] = [];
  private pool: Pool | null = null;
  private mud: Mud | null = null;
  private glass: Glass | null = null;
  private roadDone = false;
  private waterDone = false;
  private mudDone = false;
  /** Para a frente de trabalho: os trechos do eixo, do ponto `a` ao `b`, com a distância de cada um à origem. */
  private readonly line: { ax: number; az: number; bx: number; bz: number; da: number; db: number }[] = [];

  /**
   * `m` leva o eixo ao espaço da malha. `rise`: altura do chão ali, para a trilha estreita não afundar na encosta.
   */
  constructor(b: TileBuild, public way: Way, private readonly ground: Skin, private readonly water: Skin | null, m: THREE.Matrix4 | null, private readonly rise: (x: number, z: number) => number) {
    this.iron = !!b.via?.spans.some(([k]) => k === 'rail');
    if (b.via) this.readRoad(b, b.via, way.roads, ground, m);
    if (water && b.water.length && !way.over && !way.wet) this.readWater(b, way.waters, water);
  }

  private pace(kind: ViaKind) {
    return this.way.over ? OVER[kind] : kind === 'bed' && this.iron ? IRON_BED : PACE[kind];
  }

  private readRoad(b: TileBuild, via: Via, from: readonly (readonly [number, number])[], skin: Skin, m: THREE.Matrix4 | null) {
    const src = from.length ? from : [[via.axis[0][0], via.axis[0][1]] as const];
    const dist = (x: number, z: number) => src.reduce((d, [sx, sz]) => Math.min(d, Math.hypot(x - sx, z - sz)), Infinity);
    const e = m?.elements, out = (x: number, z: number) => (e ? [e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]] : [x, z]);
    for (const a of via.axis) for (let k = 2; k < a.length; k += 2) {
      const [ax, az] = out(a[k - 2], a[k - 1]), [bx, bz] = out(a[k], a[k + 1]);
      this.line.push({ ax, az, bx, bz, da: dist(a[k - 2], a[k - 1]), db: dist(a[k], a[k + 1]) });
    }
    /** Ponto do eixo mais perto, no espaço da malha. */
    const foot = (x: number, z: number) => {
      let best = Infinity, fx = x, fz = z;
      for (const a of via.axis) for (let k = 2; k < a.length; k += 2) {
        const dx = a[k] - a[k - 2], dz = a[k + 1] - a[k - 1], t = Math.max(0, Math.min(1, ((x - a[k - 2]) * dx + (z - a[k - 1]) * dz) / (dx * dx + dz * dz || 1)));
        const cx = a[k - 2] + dx * t, cz = a[k - 1] + dz * t, d = Math.hypot(x - cx, z - cz);
        if (d < best) (best = d), (fx = cx), (fz = cz);
      }
      return [...out(fx, fz), best];
    };
    // A fiada de tijolo: o ponto do eixo de onde ela sai, o anterior e o de antes dele, cada um com a normal da via e a hora de chegar lá.
    const node = (x: number, z: number, pace: readonly [number, number]) => {
      let best = Infinity, a = via.axis[0], k = 0;
      for (const b of via.axis) for (let j = 0; j < b.length; j += 2) {
        const d = Math.hypot(x - b[j], z - b[j + 1]);
        if (d < best) (best = d), (a = b), (k = j);
      }
      const back = dist(a[0], a[1]) < dist(a[a.length - 2], a[a.length - 1]) ? -2 : 2;
      const at = (j: number) => {
        const i = Math.max(0, j - 2), e = Math.min(a.length - 2, j + 2), l = Math.hypot(a[e] - a[i], a[e + 1] - a[i + 1]) || 1;
        return { x: a[j], z: a[j + 1], nx: (a[i + 1] - a[e + 1]) / l, nz: (a[e] - a[i]) / l, t: pace[0] + (dist(a[j], a[j + 1]) / ACROSS) * pace[1] };
      };
      const step = (j: number) => (j + back < 0 || j + back >= a.length ? j : j + back), k1 = step(k), n0 = at(k), n1 = at(k1), n2 = at(step(k1));
      const dx = x - n0.x, dz = z - n0.z, off = dx * n0.nx + dz * n0.nz, on = dx * n0.nz - dz * n0.nx;
      const seat = (n: typeof n0) => out(n.x + n.nx * off + n.nz * on, n.z + n.nz * off - n.nx * on);
      return [...seat(n1), ...seat(n2), n0.t, n1.t, n2.t];
    };
    const { pos, col, spl } = skin.arrays(), moved = via.moved;
    /** O canto (em `b.pos`) em que o triângulo gravado em `i` começa. */
    const corner = (i: number) => (moved ? moved.to[(i - moved.start) / 9] : i) / 3;
    for (const [kind, a, z] of via.spans) {
      const pace = this.pace(kind);
      if (!pace) continue;
      const [t0, across] = pace;
      // Pedra, dormente e trilho são vigas de 18 cantos (`beam`) e as marcas, quadros de 6: cada um assenta inteiro.
      const size = kind === 'bed' || kind === 'pave' ? 9 : kind === 'mark' ? 18 : 54, loose = size === 9;
      const seen = new Map<number, number>(), when: number[] = [], feet: number[] = [], rim: number[] = [], row: number[] = [];
      for (let at = a; at < z; at += size) {
        const c = corner(at), group = corner(at + size) - c;
        let gx = 0, gz = 0;
        for (let j = 0; j < group; j++) (gx += b.pos[(c + j) * 3] / group), (gz += b.pos[(c + j) * 3 + 2] / group);
        for (let j = 0; j < group; j++) {
          const v = skin.at(c + j), i = (c + j) * 3, x = b.pos[i], zz = b.pos[i + 2];
          if (seen.has(v)) continue;
          // Do dique só o piso muda: o talude gramado é a terra que a peça já traz.
          if (kind === 'pave' && !(b.splat[((c + j) << 2) + 3] === Math.fround(0.001) && b.splat[(c + j) << 2] === 0) && !(b.splat[((c + j) << 2) + 1] === 1 && b.splat[((c + j) << 2) + 2] > 0.89)) continue;
          seen.set(v, seen.size);
          if (kind === 'pave') row.push(...node(x, zz, pace));
          when.push(kind === 'pave' ? row.at(-3)! : t0 + ((loose ? dist(x, zz) : dist(gx, gz)) / ACROSS) * across);
          const [fx, fz, off] = kind === 'bed' ? foot(x, zz) : [0, 0, 0];
          feet.push(fx, fz);
          // A beira da estrada de terra espera sob o capim; a da calçada, que é reta, encosta na trilha.
          rim.push(via.soft ? BURIED * smooth((off / via.half - 0.3) / 0.5) : 0);
        }
      }
      const n = seen.size, i = Uint32Array.from(seen.keys()), part: Part = { i, kind, when: Float32Array.from(when), foot: Float32Array.from(feet), rim: Float32Array.from(rim), row: row.length ? Float32Array.from(row) : undefined, pos: new Float32Array(n * 3), col: new Uint16Array(n * 3), spl: new Uint16Array(n * 4) };
      i.forEach((v, k) => {
        for (let j = 0; j < 3; j++) (part.pos[k * 3 + j] = pos[v * 3 + j]), (part.col[k * 3 + j] = col![v * 4 + j]);
        for (let j = 0; j < 4; j++) part.spl[k * 4 + j] = spl![v * 4 + j];
      });
      this.parts.push(part);
      for (const w of when) this.roadEnd = Math.max(this.roadEnd, w + (kind === 'bed' ? 2.2 : 0.4));
    }
  }

  private readWater(b: TileBuild, from: readonly (readonly [number, number])[], skin: Skin) {
    const { pos, bed } = skin.arrays(), n = b.water.length / 3, slot = new Map<number, number>(), up: number[] = [];
    const root = (k: number): number => { while (up[k] !== k) k = up[k] = up[up[k]]; return k; };
    const when: number[] = [], reach = (x: number, z: number) => Math.min(...from.map(([sx, sz]) => Math.hypot(x - sx, z - sz)));
    for (let c = 0; c < n; c++) {
      const v = skin.at(c);
      let k = slot.get(v);
      if (k === undefined) {
        slot.set(v, (k = slot.size));
        up.push(k);
        const x = b.water[c * 3], z = b.water[c * 3 + 2];
        when.push(from.length ? reach(x, z) : -1);
      }
      if (c % 3) up[root(k)] = root(slot.get(skin.at(c - (c % 3)))!);
    }
    const m = slot.size, p: Pool = { i: Uint32Array.from(slot.keys()), when: new Float32Array(m), y: new Float32Array(m), deep: new Float32Array(m), drop: new Float32Array(m) }, most = new Map<number, number>();
    p.i.forEach((v, k) => {
      p.y[k] = pos[v * 3 + 1];
      p.deep[k] = bed![v * 4 + 3];
      most.set(root(k), Math.max(most.get(root(k)) ?? 0, p.deep[k]));
    });
    for (let k = 0; k < m; k++) {
      p.drop[k] = most.get(root(k))! + 0.006;
      // Sem vizinha com água, o leito enche por igual, do fundo para a margem.
      p.when[k] = when[k] < 0 ? -1 : WATER_T0 + (when[k] / ACROSS) * WATER_RUN;
      this.waterEnd = Math.max(this.waterEnd, when[k] < 0 ? WATER_T0 + WATER_RUN : p.when[k] + WATER_RISE);
    }
    this.pool = p;
    const soil = this.ground.arrays().pos, pane = new Map<number, [number, number]>();
    for (const at of b.glass ?? []) for (let c = at / 3; c < at / 3 + 6; c++) {
      const x = b.pos[c * 3], y = b.pos[c * 3 + 1], z = b.pos[c * 3 + 2];
      let foot = y;
      for (let o = at; o < at + 18; o += 3) if (b.pos[o] === x && b.pos[o + 2] === z) foot = Math.min(foot, b.pos[o + 1]);
      if (y - foot > 1e-6) pane.set(this.ground.at(c), [from.length ? WATER_T0 + (reach(x, z) / ACROSS) * WATER_RUN : -1, y - foot]);
    }
    if (b.bubbles) for (let c = b.bubbles[0] / 3; c < b.bubbles[1] / 3; c++) pane.set(this.ground.at(c), [from.length ? WATER_T0 + (reach(b.pos[c * 3], b.pos[c * 3 + 2]) / ACROSS) * WATER_RUN : -1, 1]);
    if (pane.size) {
      const i = Uint32Array.from(pane.keys()), of = [...pane.values()], top = Float32Array.from(i, (v) => soil[v * 3 + 1]);
      this.glass = { i, top, when: Float32Array.from(of, (g) => g[0]), low: Float32Array.from(of, (g, k) => top[k] - g[1]), drop: Math.max(...p.drop) + 0.012 };
    }
    // O chão e a água saem da mesma grade: o ponto do leito é o que tem o mesmo x e z.
    const name = (x: number, z: number) => Math.round(x * 1e4) * 131071 + Math.round(z * 1e4), over = new Map<number, number>();
    for (let c = 0; c < n; c++) {
      const k = slot.get(skin.at(c))!;
      if (p.deep[k] > 0.003) over.set(name(b.water[c * 3], b.water[c * 3 + 2]), k);
    }
    const bedOf = new Map<number, number>();
    for (let c = 0; c < b.groundEnd / 3; c++) {
      const k = over.get(name(b.pos[c * 3], b.pos[c * 3 + 2]));
      if (k !== undefined) bedOf.set(this.ground.at(c), k);
    }
    const i = Uint32Array.from(bedOf.keys()), ks = [...bedOf.values()], col = this.ground.arrays().col!;
    this.mud = { i, when: Float32Array.from(ks, (k) => (p.when[k] < 0 ? WATER_T0 + WATER_RUN : p.when[k] + WATER_RISE)), deep: Float32Array.from(ks, (k) => smooth(p.deep[k] / 0.05) * 0.8), col: Uint16Array.from({ length: i.length * 3 }, (_, j) => col[i[Math.floor(j / 3)] * 4 + (j % 3)]) };
  }

  get end() { return Math.max(this.roadEnd, this.waterEnd && this.waterEnd + MUD_FADE); }

  /** Escreve a via e a água no instante `t` do pouso. `left`: quanto resta da peça pronta, na queda (a prévia se recolhe). */
  apply(t: number, left = 0) {
    if (!this.roadDone && this.parts.length) {
      this.roadDone = t >= this.roadEnd;
      const { pos, col, spl } = this.ground.arrays();
      let lo = Infinity, hi = 0;
      const k0 = 65535 / GROUND_COLOR_RANGE, soil = [SOIL.r * k0, SOIL.g * k0, SOIL.b * k0];
      for (const p of this.parts) {
        const soft = p.kind === 'bed', pave = soft || p.kind === 'pave';
        for (let k = 0; k < p.i.length; k++) {
          const v = p.i[k], age = this.roadDone ? 9 : t - p.when[k];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
          const x = p.pos[k * 3], y = p.pos[k * 3 + 1], z = p.pos[k * 3 + 2];
          if (pave) {
            const u = Math.max(left, smooth(age / (soft ? 1.6 : 0.5)));
            if (soft && u < 1 && this.gentle) {
              pos[v * 3 + 1] = y - (1 - u) * p.rim[k];
            } else if (soft && u < 1) {
              const w = TRAIL + (1 - TRAIL) * u, nx = p.foot[k * 2] + (x - p.foot[k * 2]) * w, nz = p.foot[k * 2 + 1] + (z - p.foot[k * 2 + 1]) * w;
              pos[v * 3] = nx;
              pos[v * 3 + 1] = y + this.rise(nx, nz) - this.rise(x, z);
              pos[v * 3 + 2] = nz;
            } else if (soft) (pos[v * 3] = x), (pos[v * 3 + 1] = y), (pos[v * 3 + 2] = z);
            const c = v * 4, f = k * 3;
            const raw = (1 - u) * (this.gentle ? 0.3 : 0.65);
            for (let j = 0; j < 3; j++) col![c + j] = p.col[f + j] + (soil[j] - p.col[f + j]) * raw;
            // O tijolo só se lê com a marca inteira (`laid`). O leito guarda os pesos dele.
            if (p.row) {
              // O piso cresce pela ponta: a fiada seguinte espera encostada nela, senão o triângulo entre tijolo e terra misturava as marcas.
              const r = p.row, q = k * 7, t1 = r[q + 5], t2 = r[q + 6], on = left > 0.5 || this.roadDone || t >= t1;
              let nx = x, nz = z;
              if (left <= 0.5 && !this.roadDone && t >= t2 && t < r[q + 4]) {
                const s = on ? (t - t1) / (r[q + 4] - t1 || 1) : (t - t2) / (t1 - t2 || 1), ax = r[on ? q : q + 2], az = r[on ? q + 1 : q + 3], bx = on ? x : r[q], bz = on ? z : r[q + 1];
                nx = ax + (bx - ax) * s;
                nz = az + (bz - az) * s;
              }
              pos[v * 3] = nx;
              pos[v * 3 + 1] = nx === x && nz === z ? y : y + this.rise(nx, nz) - this.rise(x, z);
              pos[v * 3 + 2] = nz;
              for (let j = 0; j < 3; j++) col![c + j] = p.col[f + j] + (soil[j] - p.col[f + j]) * (on ? 0 : 0.65);
              for (let j = 0; j < 4; j++) spl![c + j] = on ? p.spl[k * 4 + j] : j === 3 ? 66 : 0;
            }
          } else {
            pos[v * 3 + 1] = y + (age >= 0 ? (1 - smooth(age / 0.35)) * (p.kind === 'mark' ? 0 : HOP) : -SUNK * (1 - left));
          }
        }
      }
      if (hi >= lo) this.ground.touch(lo, hi - lo + 1);
    }
    const w = this.pool;
    if (w && !this.waterDone) {
      this.waterDone = t >= this.waterEnd;
      const { pos, bed } = this.water!.arrays();
      let lo = Infinity, hi = 0;
      const full = (when: number) => (this.waterDone ? 1 : Math.max(left, smooth(when < 0 ? (t - WATER_T0) / WATER_RUN : (t - when) / WATER_RISE)));
      for (let k = 0; k < w.i.length; k++) {
        const v = w.i[k], u = full(w.when[k]), low = (1 - u) * w.drop[k];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        pos[v * 3 + 1] = w.y[k] - low;
        // Sob o leito a lâmina seria só espuma: aparecia branca por frestas da margem, em cacos na queda e onde o meio do canal desponta primeiro.
        // Ela sobe como água rasa, e a espuma da beira chega com o nível quase cheio.
        const deep = w.deep[k] - low, calm = 1 - smooth((u - 0.6) / 0.4);
        bed![v * 4 + 3] = calm > 0 ? Math.max(deep, HIDDEN_DEPTH * calm) : deep;
      }
      this.water!.touch(lo, hi - lo + 1);
      const s = this.glass;
      if (s) {
        const soil = this.ground.arrays().pos;
        lo = Infinity, hi = 0;
        s.i.forEach((v, k) => {
          const u = full(s.when[k]);
          soil[v * 3 + 1] = u === 1 ? s.top[k] : Math.max(s.low[k], s.top[k] - (1 - u) * s.drop);
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        });
        this.ground.touch(lo, hi - lo + 1);
      }
    }
    const m = this.mud;
    if (m && !this.mudDone && m.i.length) {
      this.mudDone = t >= this.waterEnd + MUD_FADE;
      const { col } = this.ground.arrays(), k0 = 65535 / GROUND_COLOR_RANGE, mud = [MUD.r * k0, MUD.g * k0, MUD.b * k0];
      let lo = Infinity, hi = 0;
      for (let k = 0; k < m.i.length; k++) {
        const v = m.i[k], raw = this.mudDone ? 0 : (1 - left) * m.deep[k] * (1 - smooth((t - m.when[k]) / MUD_FADE));
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        for (let j = 0; j < 3; j++) col![v * 4 + j] = m.col[k * 3 + j] + (mud[j] - m.col[k * 3 + j]) * raw;
      }
      this.ground.touch(lo, hi - lo + 1);
    }
  }

  /** Onde a camada `kind` está sendo feita agora, com o rumo da obra; null antes da vez dela e depois do fim. */
  front(kind: ViaKind, t: number) {
    const pace = this.pace(kind);
    if (!pace || !this.has(kind)) return null;
    const d = ((t - pace[0]) / pace[1]) * ACROSS;
    for (const { ax, az, bx, bz, da, db } of this.line) {
      if (d < Math.min(da, db) || d > Math.max(da, db) || da === db) continue;
      const k = (d - da) / (db - da), s = db > da ? 1 : -1, l = Math.hypot(bx - ax, bz - az) || 1;
      return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, tx: ((bx - ax) / l) * s, tz: ((bz - az) / l) * s };
    }
    return null;
  }

  has(kind: ViaKind) {
    return this.parts.some((p) => p.kind === kind && p.i.length);
  }

  /** Estrada de terra ou de areia: não tem o que assentar, só o chão que se abre. */
  get gentle() {
    return !this.iron && !this.has('stone') && !this.has('pave');
  }

  /** Escreve a forma final já. `resume` volta ao ponto da obra (quem só queria ler a malha pronta). */
  finish() {
    this.apply(Infinity);
  }

  finishWater() {
    if (!this.pool) return;
    const road = this.roadDone;
    this.roadDone = true;
    this.apply(Infinity);
    this.roadDone = road;
    this.waterEnd = 0;
    this.way = { ...this.way, wet: true };
  }

  resume(t: number) {
    this.roadDone = this.waterDone = this.mudDone = false;
    this.apply(t);
  }
}
