// Cortejo (tabuleiro vivo, leva 3; `Theme.parade`): um grupo que sai em fila de um templo, anda devagar até a margem do rio, para diante da
// água e volta pelo mesmo caminho. No Egito é a barca sagrada de Amon, levada nos ombros dos sacerdotes. Só aparência: sorteio passageiro,
// fora do save e das regras, e tudo anda pelo `dt` do mundo (invariantes 3 e 13). Sem three: o `Life` desenha.
import type { Board, Placed } from '../core/board';
import { DIRS, hexToWorld, hkey, opposite } from '../core/hex';
import { T } from '../core/tiles';
import type { Leg, Node } from './town';
import { gatePoint, sectorOf, type WalkGrid } from './walkGrid';

type V2 = [number, number];
/** Passo, parada na margem, intervalo até o próximo, peças que anda no máximo e folga de cada lado do meio da fila. */
export const PARADE = { speed: 0.042, halt: 26, rest: 45, reach: 6, wide: 0.08 };

export type Marcher = 'estandarte' | 'sacerdote' | 'carregador' | 'oferenda';
/** Quem vai na fila: a distância atrás da frente e o lado. O lugar do carregador é o ponto do varal no ombro dele. */
export const FILE: readonly { kind: Marcher; back: number; side: number }[] = [
  ...[-1, 1].map((s) => ({ kind: 'estandarte' as const, back: 0, side: s * 0.042 })),
  ...[-1, 1].map((s) => ({ kind: 'sacerdote' as const, back: 0.14, side: s * 0.036 })),
  ...[0.27, 0.35, 0.55, 0.63].flatMap((back) => [-1, 1].map((s) => ({ kind: 'carregador' as const, back, side: s }))),
  ...[-1, 1].map((s) => ({ kind: 'estandarte' as const, back: 0.79, side: s * 0.042 })),
  ...[0.92, 1.02, 1.13, 1.23].flatMap((back, k) => [-1, 1].map((s) => ({ kind: 'oferenda' as const, back: back + (s > 0 ? 0.03 : 0), side: s * (0.03 + 0.008 * (k % 2)) }))),
];
/** O meio da barca e o comprimento da fila, atrás da frente. */
export const BARQUE_BACK = 0.45;
const FILE_LONG = 1.28;

interface ParadeHost {
  grid(p: Placed): WalkGrid | null;
  world(p: Placed, at: V2): [number, number, number];
  explore(p: Placed, region: number, depth: number, wide?: boolean): Node[];
  legsTo(nodes: Node[], i: number): Leg[];
  wetAt(x: number, z: number): boolean;
  /** O ponto do mundo é chão livre? Fora do mapa, não. Null = a grade daquela peça ainda vem. */
  openAt(x: number, z: number): boolean | null;
  /** Há peça debaixo do ponto do mundo? */
  onMap(x: number, z: number): boolean;
  /** Quem está na rua a até `far` do ponto para e olha, menos quem `inWay` diz que está no caminho. */
  watch(x: number, z: number, far: number, inWay: (x: number, z: number) => boolean): void;
}

/** Um ponto do caminho: o mundo, a peça e o ponto nela, e quanto da largura da fila cabe ali (0 a 1): `fit` é a medida, `room` anda até ela aos poucos. */
interface Step {
  x: number;
  y: number;
  z: number;
  p: Placed;
  at: V2;
  room: number;
  fit: number;
  /** Já roçava a beira de algo quando o caminho foi traçado (a linha corta a quina da célula): não conta como fechado depois. */
  brushed?: boolean;
}

export interface Parade {
  path: Step[];
  cum: number[];
  /** Onde vai a frente da fila, e para que lado: +1 = para o rio. */
  s: number;
  dir: 1 | -1;
  phase: 'ida' | 'margem' | 'volta';
  wait: number;
  pace: number;
  /** 0 = todos de frente para o rio, 1 = de frente para o templo: quem carrega dá meia-volta debaixo do varal. */
  turn: number;
  vis: number;
  leaving: boolean;
  /** Até que tamanho a fila cresce de longe sem o varal passar da beira do mapa: `cap` é a medida, `size` anda até ela aos poucos. */
  cap: number;
  size: number;
}

/** Um cortejo por sair: o templo, aonde se chega dele, as margens ainda por provar e o melhor caminho até agora. */
interface Plan {
  p: Placed;
  start: V2;
  nodes: Node[];
  goals: { i: number; at: V2 }[];
  best: Step[] | null;
  top: number;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
  heading: number;
  room: number;
  /** 0 a 1: aparece ao passar a porta do templo. */
  vis: number;
}

export class Procession {
  now: Parade | null = null;
  on = false;
  /** Recolhe-se de noite. */
  asleep = false;
  private board: Board | null = null;
  private rest = 6;
  private plan: Plan | null = null;
  private stale = new Set<number>();
  private tries = 0;
  private beat = 0;

  constructor(private h: ParadeHost) {}

  reset() {
    this.now = this.board = this.plan = null;
    this.rest = 6;
    this.stale.clear();
  }

  sync(board: Board) {
    this.board = board;
    this.plan = null;
    // O desfazer traz peças novas em folha (`Town.sync`): o cortejo só some se uma do caminho saiu ou mudou.
    for (const o of this.now?.path ?? []) {
      const n = board.tiles.get(o.p.key);
      if (n && n.rot === o.p.rot && n.def.seed === o.p.def.seed) o.p = n;
      else this.now!.leaving = true;
    }
  }

  /** A peça foi refeita, ou o que há nela mudou de forma (sem `key`, em todas): o caminho é conferido e a altura lida de novo. */
  touch(key?: number) {
    if (!this.now) return;
    if (key !== undefined) this.stale.add(key);
    else for (const { p } of this.now.path) this.stale.add(p.key);
  }

  update(dt: number, focus: { x: number; z: number; dist: number }) {
    if (!this.on || !this.board) return;
    const o = this.now;
    if (!o) {
      if (!this.asleep && (this.rest -= dt) <= 0) this.launch(focus);
      return;
    }
    if (this.stale.size) this.recheck(o);
    this.step(o, dt);
  }

  // --- Caminho ---------------------------------------------------------------------------------------------------------------------

  /** De onde ele pode sair: as portas dos templos e a do Centro da vila. */
  private temples(): { p: Placed; at: V2 }[] {
    return this.board!.list.flatMap((p) => (p.index === 0 || p.edges.includes(T.Village) ? (this.h.grid(p)?.temples() ?? []).map((at) => ({ p, at })) : []));
  }

  /** Procura de onde e para onde sair, um caminho por quadro: traçar todos de uma vez seria um soluço. */
  private launch(focus: { x: number; z: number; dist: number }) {
    this.plan ??= this.survey(focus);
    const { plan } = this, goal = plan?.goals.pop();
    if (plan && goal) {
      const path = this.trace(plan.p, plan.start, this.h.legsTo(plan.nodes, goal.i), goal.at);
      if (!path) return;
      const tight = narrow(path), long = path.length * STEP, snags = this.snags(path);
      let score = long < FILE_LONG + 0.5 || tight > TIGHT || snags === 1 ? 0 : (Math.min(4, long) - Math.max(0, long - 4) * 0.6) * (1 - 6 * tight) * Math.max(0.05, 1 - 5 * snags) * (1 - 0.75 * shaded(path));
      // Entre dois caminhos bons vence o que deixa a fila crescer de longe; medir isso custa, então só no que ainda pode vencer.
      if (score > plan.top) score *= 0.4 + 0.6 * (this.roomy(path) / SIZES[SIZES.length - 1]);
      if (score > plan.top) (plan.top = score), (plan.best = path);
      return;
    }
    const path = plan?.best;
    // Medido de novo com as peças dos lados já prontas: enquanto falta a grade de alguma, espera.
    if (path && !this.measure(path)) return;
    this.plan = null;
    this.rest = 1.5;
    if (!path?.every(({ p }) => this.board!.tiles.get(p.key) === p) || narrow(path) > TIGHT || this.snags(path) === 1) return;
    for (const o of path) (o.room = o.fit), (o.brushed = this.h.openAt(o.x, o.z) === false);
    const cap = this.roomy(path);
    this.now = { path, cum: lengths(path), s: 0, dir: 1, phase: 'ida', wait: 0, pace: 1, turn: 0, vis: 1, leaving: false, cap, size: cap };
  }

  /** Um templo por vez, a partir do mais perto de quem olha, e as margens aonde se chega dele por passagens largas. */
  private survey(focus: { x: number; z: number; dist: number }): Plan | null {
    const far = ({ p }: { p: Placed }) => Math.hypot(hexToWorld(p.q, p.r).x - focus.x, hexToWorld(p.q, p.r).z - focus.z);
    const from = this.temples().filter((o) => far(o) < Math.max(5, focus.dist)).sort((a, b) => far(a) - far(b));
    const door = from[this.tries++ % (from.length || 1)], g = door && this.h.grid(door.p);
    if (!g) return null;
    let out: Plan | null = null;
    for (const region of new Set([0, 1, 2, 3, 4, 5].map((e) => g.gate(e, 0, true).region))) {
      const start = region ? g.free(...door.at, region, 0.6) : null, nodes = start ? this.h.explore(door.p, region, PARADE.reach, true) : [];
      const goals = nodes.flatMap((n, i) => {
        if (!n.depth || !n.p.edges.includes(T.Water)) return [];
        let best: V2 | null = null, top = 0.2;
        for (let a = 0; a < 24; a++) for (const r of [0.3, 0.45, 0.6, 0.72]) {
          const at: V2 = [Math.cos((a * Math.PI) / 12) * r, Math.sin((a * Math.PI) / 12) * r], e = n.g.shore(...at);
          if (e > 0.09 && e < top && n.g.regionAt(...at) === n.region && n.g.aside(...at)) (top = e), (best = at);
        }
        return best ? [{ i, at: best as V2 }] : [];
      });
      if (start && goals.length > (out?.goals.length ?? 0)) out = { p: door.p, start, nodes, goals, best: null, top: 0 };
    }
    // Umas vinte margens, sorteadas: bastam para achar um caminho folgado.
    if (out) out.goals = out.goals.map((o) => [Math.random(), o] as const).sort((a, b) => a[0] - b[0]).slice(0, 20).map(([, o]) => o);
    return out;
  }

  private trace(p: Placed, start: V2, legs: Leg[], goal: V2): Step[] | null {
    const out: Step[] = [];
    let at = start;
    for (let k = 0; k <= legs.length; k++) {
      const g = this.h.grid(p), leg = legs[k];
      const to = leg ? gatePoint((leg.e - p.rot + 6) % 6, leg.off, 0.94) : goal, pts = g?.path(at, to, this.rim(p));
      if (!g || !pts) return null;
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
        for (let j = i ? 1 : n; j <= n; j++) this.put(out, p, [ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]);
      }
      const next = leg && this.board!.tiles.get(hkey(p.q + DIRS[leg.e][0], p.r + DIRS[leg.e][1]));
      if (!leg) break;
      if (!next) return null;
      p = next;
      at = gatePoint((opposite(leg.e) - p.rot + 6) % 6, -leg.off, 0.94);
    }
    // As quinas somem: a barca é comprida e não dobra.
    for (let r = 0; r < 6; r++) for (let i = 1; i < out.length - 1; i++) {
      const a = out[i - 1], b = out[i + 1], o = out[i];
      if (a.p !== o.p || b.p !== o.p) continue;
      const at: V2 = [(a.at[0] + 2 * o.at[0] + b.at[0]) / 4, (a.at[1] + 2 * o.at[1] + b.at[1]) / 4];
      const g = this.h.grid(o.p)!, rim = this.rim(o.p);
      if (g.airy(...at, rim) || (g.open(...at) && !g.airy(...o.at, rim))) o.at = at;
    }
    for (const o of out) [o.x, o.y, o.z] = this.h.world(o.p, o.at);
    this.measure(out);
    return out;
  }

  private put(out: Step[], p: Placed, at: V2) {
    const [x, y, z] = this.h.world(p, at), last = out[out.length - 1];
    if (!last || Math.hypot(x - last.x, z - last.z) > 1e-3) out.push({ x, y, z, p, at, room: 1, fit: 1 });
  }

  /** As bordas da peça (na orientação de origem, um bit cada) que dão para fora do mapa: são parede. */
  private rim(p: Placed): number {
    return DIRS.reduce((bits, [q, r], e) => (this.board!.tiles.has(hkey(p.q + q, p.r + r)) ? bits : bits | (1 << ((e - p.rot + 6) % 6))), 0);
  }

  /** Quanto da largura da fila cabe em cada ponto; onde aperta, ela afina aos poucos. False = falta a grade de alguma peça do lado. */
  private measure(path: Step[]): boolean {
    let ready = true;
    for (let i = 0; i < path.length; i++) {
      const o = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = (-(b.z - a.z) / l) * PARADE.wide, nz = ((b.x - a.x) / l) * PARADE.wide;
      const clear = (f: number) => [-1, 1].every((s) => {
        const free = this.h.openAt(o.x + nx * s * f, o.z + nz * s * f);
        if (free === null) ready = false;
        return free ?? true;
      });
      for (o.fit = 0; o.fit < 0.99 && clear(o.fit + 0.2); ) o.fit += 0.2;
    }
    for (let k = 1; k < path.length; k++) path[k].fit = Math.min(path[k].fit, path[k - 1].fit + 0.12);
    for (let k = path.length - 2; k >= 0; k--) path[k].fit = Math.min(path[k].fit, path[k + 1].fit + 0.12);
    return ready;
  }

  /** O varal da barca não afina nem dobra: que parte do caminho deixa quem o carrega dentro de algo (1 = um canto dele sai do mapa). */
  private snags(path: Step[]): number {
    const way = { path, cum: lengths(path) }, total = way.cum[path.length - 1];
    let shut = 0, n = 0;
    for (let d = 0; d < total - BARQUE_BACK; d += STEP) {
      const a = this.along(way, d - 0.12), b = this.along(way, d + 0.12), m = this.along(way, d), h = Math.atan2(b.z - a.z, b.x - a.x), c = Math.cos(h), s = Math.sin(h);
      for (const f of [-1, 1]) for (const r of [-1, 1]) {
        const at = (k: number): V2 => [m.x + c * f * POLE[0] - s * r * k, m.z + s * f * POLE[0] + c * r * k];
        if (!this.h.onMap(...at(POLE[1]))) return 1;
        n++;
        shut += +(this.h.openAt(...at(0.036)) === false);
      }
    }
    return n ? shut / n : 0;
  }

  /** Até que tamanho (de perto é 1) a fila cabe no mapa: crescida pela câmera longe, ela abre a curva e um canto do varal passaria da beira. */
  private roomy(path: Step[]): number {
    const way = { path, cum: lengths(path) }, total = way.cum[path.length - 1];
    let ok = 1;
    for (const k of SIZES) {
      for (let d = 0; d < total - BARQUE_BACK; d += STEP / 2) {
        const a = this.along(way, d - 0.12 * k), b = this.along(way, d + 0.12 * k), m = this.along(way, d), h = Math.atan2(b.z - a.z, b.x - a.x), c = Math.cos(h) * POLE[0] * k, s = Math.sin(h) * POLE[0] * k;
        for (const f of [-1, 1]) for (const r of [-0.22, 0.22]) if (!this.h.onMap(m.x + c * f - s * r, m.z + s * f + c * r)) return ok;
      }
      ok = k;
    }
    return ok;
  }

  /** Alguma peça mudou: mede o caminho de novo quando todas as grades estiverem prontas; se o meio fechou ou apertou demais, o cortejo some. */
  private recheck(o: Parade) {
    const free = o.path.map((m) => this.h.openAt(m.x, m.z));
    if (!this.measure(o.path) || free.includes(null)) return;
    if (o.path.some((m, i) => free[i] === false && !m.brushed) || narrow(o.path) > TIGHT * 1.5 || this.snags(o.path) === 1) o.leaving = true;
    o.cap = this.roomy(o.path);
    for (const m of o.path) if (this.stale.has(m.p.key)) [, m.y] = this.h.world(m.p, m.at);
    this.stale.clear();
  }

  // --- Marcha ----------------------------------------------------------------------------------------------------------------------

  private step(o: Parade, dt: number) {
    o.vis = Math.max(0, Math.min(1, o.vis + (o.leaving ? -dt : dt) * 0.8));
    if (o.leaving && o.vis <= 0) return this.end();
    for (const m of o.path) m.room += Math.max(-dt * 0.3, Math.min(dt * 0.3, m.fit - m.room));
    // Encolhe depressa: enquanto não cabe, há gente fora do mapa.
    o.size += Math.max(-dt * 2.5, Math.min(dt * 0.4, o.cap - o.size));
    const total = o.cum[o.cum.length - 1], head = this.at(o, o.s);
    // Noite, chuva ou areia: volta para o templo de onde estiver.
    if (o.phase !== 'volta' && (this.asleep || this.h.wetAt(head.x, head.z))) this.back(o);
    if (o.phase === 'margem') {
      if ((o.wait -= dt) <= 0) this.back(o);
    } else {
      const left = o.dir > 0 ? total - o.s : o.s, goal = o.wait > 0 ? 0 : Math.min(1, 0.12 + left / 0.25);
      o.wait -= dt;
      o.pace += (goal - o.pace) * (1 - Math.exp(-dt * 1.3));
      o.s = Math.max(0, Math.min(total, o.s + o.dir * PARADE.speed * o.pace * dt));
      if (left < 2e-3 && o.dir < 0) return this.end();
      if (left < 2e-3) (o.phase = 'margem'), (o.wait = PARADE.halt), (o.pace = 0);
    }
    // A rua para e abre alas: quem está no caminho da fila segue andando e sai dele.
    if ((this.beat -= dt) <= 0) {
      this.beat = 0.6;
      const m = this.at(o, o.s - BARQUE_BACK);
      this.h.watch(m.x, m.z, 0.85, (x, z) => o.path.some((q) => Math.hypot(q.x - x, q.z - z) < 0.11));
    }
    const to = o.phase === 'volta' ? 1 : 0;
    o.turn += Math.sign(to - o.turn) * Math.min(Math.abs(to - o.turn), dt * 0.35);
  }

  private back(o: Parade) {
    o.phase = 'volta';
    o.dir = -1;
    // Cada um dá meia-volta no lugar; a barca tem proa dos dois lados e não vira.
    o.wait = 3.2;
  }

  private end() {
    this.now = null;
    this.rest = PARADE.rest * (0.7 + Math.random() * 0.6);
    this.stale.clear();
  }

  /** O ponto do caminho a `d` do templo, com o rumo de quem vai para o rio (a corda de `chord` para cada lado). */
  at(o: Parade, d: number, chord = 0.03): Spot {
    const a = this.along(o, d - chord), b = this.along(o, d + chord), m = this.along(o, d);
    return { ...m, heading: Math.atan2(b.z - a.z, b.x - a.x), vis: o.vis * Math.max(0, Math.min(1, d / 0.09)) };
  }

  private along({ path, cum }: Pick<Parade, 'path' | 'cum'>, d: number) {
    let lo = 1, hi = cum.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (cum[m] < d) lo = m + 1;
      else hi = m;
    }
    const a = path[lo - 1], b = path[lo], f = Math.max(0, Math.min(1, (d - cum[lo - 1]) / (cum[lo] - cum[lo - 1] || 1)));
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, room: a.room + (b.room - a.room) * f };
  }

}

/** Distância entre dois pontos do caminho. */
const STEP = 0.045;
/** Meio comprimento e meia largura dos varais, com uma folga. */
const POLE = [0.2, 0.085];
/** Os tamanhos provados, até o da câmera mais longe (`Life.updateParade`). */
const SIZES = [1, 1.3, 1.6, 1.9, 2.2, 2.5, 2.8, 3.1, 3.45];
const lengths = (path: Step[]) => {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  return cum;
};
/** Que parte do caminho pode ser apertada, e quanto dele é. */
const TIGHT = 0.16;
const narrow = (path: Step[]) => path.filter((o) => o.fit < 0.5).length / path.length;
/** Que parte do caminho passa pela mata: debaixo das copas ninguém vê a barca, então entre dois caminhos bons vence o aberto. */
const shaded = (path: Step[]) => path.filter((o) => o.p.def.edges[sectorOf(...o.at)] === T.Forest).length / path.length;
