// Barca puxada a cavalo (tabuleiro vivo, leva 3; `Theme.towboat`): a trekschuit holandesa. Anda pelos canais que ganharam o caminho de
// sirga (`core/towpath.ts` escolhe, `towTrack.ts` traça e o `buildTile` abre na margem): o cavalo vai sempre na mesma margem, com a corda à
// frente do casco; na ponta a barca atraca, o cavalo dá a volta e puxa para o outro lado. Só aparência: sorteio passageiro, fora do save
// e das regras, e tudo anda pelo `dt` do mundo (invariantes 3 e 13). Sem three: `life.ts` desenha.
import type { Board, Placed } from '../core/board';
import { T } from '../core/tiles';
import { TOWPATH, type Reach as ReachOf, type TowChain } from '../core/towpath';
import { trackDist } from './towTrack';
import type { WalkGrid } from './walkGrid';

type V2 = [number, number];
type Reach = ReachOf<Placed>;
/** Barcas ao mesmo tempo no mapa, passo, comprimento da corda, tempo de parada numa vila e folga do cavalo até a pegada das coisas (já folgada). */
const TOW = { lines: 3, speed: 0.075, rope: 0.42, halt: 9, clear: 0.006 };

export interface TowHost {
  /** A grade da peça, se já foi montada (senão, pede). */
  grid(p: Placed): WalkGrid | null;
  world(p: Placed, at: V2): [number, number, number];
  /** O contrário de `world`. */
  local(p: Placed, x: number, z: number): V2;
  /** Traçado do rio na peça, da borda `a` à borda `b`: x, z intercalados, no mundo. */
  river(p: Placed, a: number, b: number): number[];
  /** Altura da água da peça acima do nível 0. */
  level(p: Placed): number;
  /** Os canais com caminho de sirga do tabuleiro de agora. */
  chains(): readonly TowChain<Placed>[];
  /** A água da peça ainda está enchendo (obras no tempo)? */
  closed(p: Placed): boolean;
  /** Há um barco nesse ponto da água? */
  taken(x: number, z: number): boolean;
}

/** Linha com o comprimento acumulado e onde cada peça acaba nela. */
interface Line {
  pts: number[];
  cum: number[];
  ends: number[];
}

export interface Tow {
  reaches: Reach[];
  /** Margem do cavalo: +1 = direita de quem vai da primeira peça para a última. */
  side: 1 | -1;
  /** O rio (x, z) e a margem (x, y, z). */
  water: Line;
  bank: Line;
  /** Paradas, em distância pelo rio. */
  stops: { at: number; p: Placed; village: boolean }[];
  /** Barca e cavalo, em distância pelo rio; `dir` = para que ponta vai. */
  s: number;
  h: number;
  dir: 1 | -1;
  phase: 'viagem' | 'parada' | 'troca';
  wait: number;
  pace: number;
  /** 0 a 1: aparece e some devagar; `rope` = quanto da corda está passado. */
  vis: number;
  rope: number;
  leaving: boolean;
  x: number;
  /** Altura do nível da água (Relevo). */
  y: number;
  z: number;
  heading: number;
  wake: number;
  hx: number;
  hy: number;
  hz: number;
  hHeading: number;
}

const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const at = { x: 0, y: 0, z: 0, heading: 0 };
/** O ponto a `d` do começo da linha, e o rumo dela ali. */
function along(l: Line, d: number, dim: 2 | 3, out = at) {
  let k = 1;
  while (k < l.cum.length - 1 && l.cum[k] < d) k++;
  const a = (k - 1) * dim, b = k * dim, seg = l.cum[k] - l.cum[k - 1], f = seg > 0 ? Math.max(0, Math.min(1, (d - l.cum[k - 1]) / seg)) : 0, z = dim - 1;
  out.x = l.pts[a] + (l.pts[b] - l.pts[a]) * f;
  out.y = dim === 3 ? l.pts[a + 1] + (l.pts[b + 1] - l.pts[a + 1]) * f : 0;
  out.z = l.pts[a + z] + (l.pts[b + z] - l.pts[a + z]) * f;
  out.heading = Math.atan2(l.pts[b + z] - l.pts[a + z], l.pts[b] - l.pts[a]);
  return out;
}

function lineOf(parts: number[][], dim: 2 | 3): Line {
  const l: Line = { pts: [], cum: [], ends: [] };
  let acc = 0;
  for (const part of parts) {
    for (let i = 0; i < part.length; i += dim) {
      const n = l.pts.length;
      if (n) {
        const d = Math.hypot(part[i] - l.pts[n - dim], part[i + dim - 1] - l.pts[n - 1]);
        if (d < 1e-4) continue;
        acc += d;
      }
      l.pts.push(...part.slice(i, i + dim));
      l.cum.push(acc);
    }
    l.ends.push(acc);
  }
  return l;
}

export class TowPath {
  list: Tow[] = [];
  private board: Board | null = null;
  private dirty = false;
  private pause = 0;
  /** A barca atracou na peça (o `Town` faz desembarcar quem chega). */
  onLand: (p: Placed, x: number, z: number) => void = () => {};

  constructor(private h: TowHost) {}

  reset() {
    this.list = [];
    this.board = null;
  }

  sync(board: Board) {
    this.board = board;
    this.touch();
  }

  /** O tabuleiro ou o chão de alguma peça mudou: os trechos são revistos. */
  touch() {
    this.dirty = true;
    this.pause = Math.max(this.pause, 0.4);
  }

  update(dt: number) {
    if (this.dirty && (this.pause -= dt) <= 0) {
      this.dirty = !this.plan();
      this.pause = 0.2;
    }
    for (const t of this.list) this.step(t, dt);
    this.list = this.list.filter((t) => !t.leaving || t.vis > 0);
  }

  // --- Traçado ---------------------------------------------------------------------------------------------------------------------

  /** O caminho do cavalo na peça, na orientação dela: a trilha, com um desvio curto onde algo a tapa. Null = não passa. */
  private way({ p, a }: Reach, g: WalkGrid): V2[] | null {
    const { track } = g.g;
    if (!track) return null;
    // A trilha é guardada num sentido só; a borda de entrada diz qual.
    const e = (a - p.rot + 6) % 6, line = track.a === e ? track.pts : [...track.pts].reverse();
    if (!g.hits(line, TOW.clear)) return line;
    const inner = line.map(([x, z]): V2 => [x * 0.97, z * 0.97]);
    const from = g.free(...inner[0], 0, 0.12), to = from && g.free(...inner[inner.length - 1], g.regionAt(...from), 0.12);
    const path = from && to && g.bank(from, to, line);
    if (!path || path.some(([x, z]) => trackDist(line, x, z) > 0.2)) return null;
    return [line[0], ...path, line[line.length - 1]];
  }

  /** Revê os trechos. Devolve false enquanto falta montar alguma grade. */
  private plan(): boolean {
    if (!this.board) return true;
    const chains = this.h.chains();
    let ready = true;
    for (const c of chains) for (const { p } of c.reaches) if (!this.h.grid(p)) ready = false;
    if (!ready) return false;
    // Cada canal é cortado onde o cavalo não passa: valem os pedaços com vila.
    const runs: { reaches: Reach[]; side: 1 | -1; ways: V2[][]; score: number }[] = [];
    for (const { reaches, side } of chains) {
      let run: Reach[] = [], ways: V2[][] = [];
      const close = () => {
        const homes = run.filter((o) => o.p.edges.includes(T.Village)).length;
        if (run.length >= TOWPATH.minTiles && homes) runs.push({ reaches: run, side, ways, score: run.length + 2 * Math.min(3, homes) });
        (run = []), (ways = []);
      };
      for (const r of reaches) {
        const way = this.h.closed(r.p) ? null : this.way(r, this.h.grid(r.p)!);
        if (way) run.push(r), ways.push(way);
        else close();
      }
      close();
    }
    const taken = new Set<unknown>();
    // Quem já viaja continua de onde está, no trecho que hoje passa por ali.
    for (const t of this.list) if (!t.leaving) {
      const at = this.pieceAt(t.water, t.s), was = t.reaches[at.i];
      const run = runs.find((o) => !taken.has(o) && o.reaches.some((r) => r.p.key === was.p.key)), i = run ? run.reaches.findIndex((r) => r.p.key === was.p.key) : -1;
      const back = run?.reaches[i].a === was.b;
      if (!run || (!back && run.reaches[i].a !== was.a) || (back ? -run.side : run.side) !== t.side) {
        t.leaving = true;
        continue;
      }
      taken.add(run);
      Object.assign(t, this.trace(run), { reaches: run.reaches, side: run.side });
      if (back) t.dir = -t.dir as 1 | -1;
      const w0 = t.water.ends[i - 1] ?? 0, total = t.water.ends[t.water.ends.length - 1];
      t.s = Math.max(TOW.rope, Math.min(total - TOW.rope, w0 + (back ? 1 - at.f : at.f) * (t.water.ends[i] - w0)));
      if (t.phase !== 'troca') t.h = Math.max(0, Math.min(total, t.s + t.dir * TOW.rope));
    }
    for (const run of runs.sort((a, b) => b.score - a.score)) if (!taken.has(run) && this.list.filter((t) => !t.leaving).length < TOW.lines) this.list.push(this.launch(run.reaches, run.side, this.trace(run)));
    return true;
  }

  /** Rio, margem e paradas do trecho, no mundo. */
  private trace({ reaches, ways, side }: { reaches: Reach[]; ways: V2[][]; side: 1 | -1 }): Pick<Tow, 'water' | 'bank' | 'stops'> {
    const water = lineOf(reaches.map((r) => this.course(r, side)), 2), total = water.ends[reaches.length - 1];
    const bank = lineOf(ways.map((way, i) => way.flatMap((v) => this.h.world(reaches[i].p, v))), 3);
    const stops = reaches.flatMap(({ p }, i) => {
      const mid = ((water.ends[i - 1] ?? 0) + water.ends[i]) / 2, end = i === 0 || i === reaches.length - 1, village = p.edges.includes(T.Village);
      return end || village ? [{ at: Math.max(TOW.rope + 0.1, Math.min(total - TOW.rope - 0.1, mid)), p, village }] : [];
    });
    return { water, bank, stops };
  }

  /** Por onde a barca vai na peça: o meio do rio, um pouco para o lado do cavalo onde a água é larga (em volta de uma ilhota, não). */
  private course({ p, a, b }: Reach, side: number): number[] {
    const mid = this.h.river(p, a, b), grid = this.h.grid(p), n = mid.length;
    return mid.map((v, i) => {
      const k = i - (i % 2), k0 = Math.max(0, k - 2), k1 = Math.min(n - 2, k + 2), dx = mid[k1] - mid[k0], dz = mid[k1 + 1] - mid[k0 + 1], l = Math.hypot(dx, dz) || 1;
      const x = mid[k] - (dz / l) * side * 0.035, z = mid[k + 1] + (dx / l) * side * 0.035;
      return grid && grid.shore(...this.h.local(p, x, z)) < -0.07 ? (i % 2 ? z : x) : v;
    });
  }

  /** Em que peça do trecho cai a distância `u`, e que fração dela. */
  private pieceAt({ ends }: Line, u: number) {
    let i = 0;
    while (i < ends.length - 1 && ends[i] < u) i++;
    const w0 = ends[i - 1] ?? 0;
    return { i, f: Math.max(0, Math.min(1, (u - w0) / (ends[i] - w0 || 1))) };
  }

  private launch(reaches: Reach[], side: 1 | -1, l: Pick<Tow, 'water' | 'bank' | 'stops'>): Tow {
    const total = l.water.ends[reaches.length - 1], dir = Math.random() < 0.5 ? 1 : -1, s = l.stops[0].at + Math.random() * (l.stops[l.stops.length - 1].at - l.stops[0].at);
    const t: Tow = { reaches, side, ...l, s, h: Math.max(0, Math.min(total, s + dir * TOW.rope)), dir, phase: 'viagem', wait: 0, pace: 1, vis: 0, rope: 1, leaving: false, x: 0, y: 0, z: 0, heading: 0, wake: 0, hx: 0, hy: 0, hz: 0, hHeading: 0 };
    this.seat(t, Infinity);
    return t;
  }

  // --- Viagem ----------------------------------------------------------------------------------------------------------------------

  /** O ponto da margem ao lado de `u` do rio: a mesma fração da mesma peça. */
  private beside(t: Tow, u: number) {
    const { i, f } = this.pieceAt(t.water, u), b0 = t.bank.ends[i - 1] ?? 0;
    return b0 + f * (t.bank.ends[i] - b0);
  }

  /** Põe a barca e o cavalo no lugar deles, com o rumo devagar. */
  private seat(t: Tow, dt: number) {
    const ease = (k: number) => 1 - Math.exp(-dt * k);
    const p = along(t.water, t.s, 2), aim = p.heading + (t.dir < 0 ? Math.PI : 0);
    t.x = p.x;
    t.z = p.z;
    t.y = this.h.level(t.reaches[0].p);
    t.heading += turn(t.heading, aim) * ease(t.phase === 'troca' ? 0.7 : 1.6);
    const ox = t.hx, oz = t.hz, q = along(t.bank, this.beside(t, t.h), 3);
    t.hx = q.x;
    t.hy = q.y;
    t.hz = q.z;
    const mx = q.x - ox, mz = q.z - oz;
    const to = dt === Infinity ? q.heading + (t.dir < 0 ? Math.PI : 0) : Math.hypot(mx, mz) > dt * 0.004 ? Math.atan2(mz, mx) : t.hHeading;
    t.hHeading += Math.max(-1.3 * dt, Math.min(1.3 * dt, turn(t.hHeading, to) * ease(3)));
  }

  private step(t: Tow, dt: number) {
    // Só aparece com a água livre: nascida onde passa um barco, sairia por dentro dele.
    if (t.vis === 0 && !t.leaving && this.h.taken(t.x, t.z)) return;
    t.vis = Math.max(0, Math.min(1, t.vis + (t.leaving ? -dt : dt) * 0.7));
    const total = t.water.ends[t.water.ends.length - 1], lead = (s: number, dir: number) => Math.max(0, Math.min(total, s + dir * TOW.rope));
    let go = 0;
    if (t.phase === 'parada') {
      t.wait -= dt;
      if (t.wait <= 0) t.phase = t.stops.some((o) => (o.at - t.s) * t.dir > 0.2) ? 'viagem' : 'troca';
    } else if (t.phase === 'troca') {
      // O cavalo solta a corda, passa pela barca e a espera do outro lado; ela vira a proa no lugar.
      const to = lead(t.s, -t.dir), d = to - t.h, m = Math.min(Math.abs(d), 0.06 * dt);
      t.h += Math.sign(d) * m;
      if (Math.abs(d) < 1e-3) {
        t.dir = -t.dir as 1 | -1;
        t.phase = 'parada';
        t.wait = 4;
      }
    } else {
      const next = t.stops.filter((o) => (o.at - t.s) * t.dir > 1e-3).sort((a, b) => (a.at - b.at) * t.dir)[0];
      const left = next ? Math.abs(next.at - t.s) : 0;
      go = Math.min(1, 0.15 + left / 0.3);
      t.pace += (go - t.pace) * (1 - Math.exp(-dt * 1.2));
      const m = Math.min(left, TOW.speed * t.pace * dt);
      t.s += t.dir * m;
      t.h = lead(t.s, t.dir);
      if (left - m < 1e-3) {
        t.phase = 'parada';
        t.pace = 0;
        t.wait = next?.village ? TOW.halt * (0.8 + Math.random() * 0.6) : 4;
        if (next?.village && !t.leaving) this.land(t, next.p);
      }
    }
    t.rope += ((t.phase === 'troca' ? 0 : 1) - t.rope) * (1 - Math.exp(-dt * 2.5));
    t.wake += ((t.phase === 'viagem' ? t.pace : 0) - t.wake) * Math.min(1, dt * 1.5);
    this.seat(t, dt);
  }

  /** Quem desembarca pisa na margem do cavalo, ao lado da barca. */
  private land(t: Tow, p: Placed) {
    const q = along(t.bank, this.beside(t, t.s), 3);
    this.onLand(p, q.x, q.z);
  }

  /** A barca mais perto de (x, z) até `r`, e o lado (unitário) da margem dela: os outros barcos passam pelo lado de fora. */
  near(x: number, z: number, r: number): { bx: number; bz: number } | null {
    for (const t of this.list) if (Math.hypot(t.x - x, t.z - z) < r) {
      const a = along(t.water, t.s, 2).heading;
      return { bx: -Math.sin(a) * t.side, bz: Math.cos(a) * t.side };
    }
    return null;
  }
}

