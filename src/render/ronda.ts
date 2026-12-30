// A fila de lanternas dos segredos (o evento `procissao`: a Ronda Noturna, a noite de São João, o Obon): por onde ela anda. Até 28/12/2026
// ela cruzava em linha reta o lugar para onde a câmera olhava, e no meio de um lago ia sobre a água (o Roger viu). Agora segue o mapa de
// caminhos das peças (`walkGrid.ts`): rua, beira de estrada, ponte e campo, nunca água nem parede; sem chão seco por perto, não sai. Debaixo
// das copas ninguém vê as lanternas, então entre os caminhos bons vence o que anda mais tempo fora da mata. É só aparência, fora do save e
// das regras. Sem three: o `Life` desenha.
import type { Board, Placed } from '../core/board';
import { DIRS, hexToWorld, hkey, opposite, worldToHex } from '../core/hex';
import { T } from '../core/tiles';
import type { Leg, Node } from './town';
import { gatePoint, sectorOf, type WalkGrid } from './walkGrid';

type V2 = [number, number];
type V3 = [number, number, number];

/** Até onde do foco procura, quantas peças prepara, de quantas tenta sair, comprimento do trecho que a fila anda e o menor que vale a pena. */
export const RONDA = { far: 5.5, tiles: 26, starts: 10, long: 4.2, least: 1.5 };
/** Quanto vale um trecho debaixo da mata, e o que custa afastar o trecho andado do ponto mais perto de quem olha (por unidade). */
const SHADE = 0.3, STRAY = 0.2;
/** Até onde uma árvore entre a câmera e a fila ainda a cobre. */
const COVER = [0, 0.3, 0.6];
const STEP = 0.04;

interface RondaHost {
  /** Monta a grade da peça agora, se ela já tem chão. */
  ready(p: Placed): WalkGrid | null;
  world(p: Placed, at: V2): V3;
  explore(p: Placed, region: number, depth: number): Node[];
  legsTo(nodes: Node[], i: number): Leg[];
}

export interface Trail {
  pts: V3[];
  /** Comprimento andado até cada ponto. */
  cum: number[];
  /** As peças por onde passa: saindo uma, a fila some. */
  tiles: Placed[];
}

/** Procura o caminho aos poucos: uma grade de peça por quadro e depois uma saída por quadro, para não dar soluço. */
export class RondaSearch {
  private readonly near: Placed[];
  private at = 0;
  private from = 0;
  private best: Trail | null = null;
  private worth = 0;

  /** `eye`: o rumo do foco para a câmera, no chão (unitário); sem ele só conta a mata onde a fila pisa. */
  constructor(private readonly h: RondaHost, private readonly board: Board, private readonly x: number, private readonly z: number, private readonly eye: V2 = [0, 0]) {
    const far = (p: Placed) => {
      const o = hexToWorld(p.q, p.r);
      return Math.hypot(o.x - x, o.z - z);
    };
    this.near = board.list.map((p) => [far(p), p] as const).filter(([d]) => d < RONDA.far).sort((a, b) => a[0] - b[0]).slice(0, RONDA.tiles).map(([, p]) => p);
  }

  /** Um quadro: `undefined` = ainda procurando; null = não há por onde andar. */
  step(): Trail | null | undefined {
    if (this.at < this.near.length) return void this.h.ready(this.near[this.at++]);
    if (this.from < Math.min(RONDA.starts, this.near.length) && this.worth < RONDA.long * 0.8) {
      const p = this.near[this.from++], g = this.h.ready(p);
      for (const region of new Set(g ? [0, 1, 2, 3, 4, 5].map((e) => g.gate(e, 0).region) : [])) {
        const t = region ? this.route(p, region) : null, worth = t ? this.seen(t.pts, t.cum).at(-1) ?? 0 : 0;
        if (t && t.cum.at(-1)! >= RONDA.least && worth > this.worth + 0.3) (this.best = t), (this.worth = worth);
      }
      return undefined;
    }
    return this.best;
  }

  /** O comprimento andado à vista até cada ponto: o trecho debaixo da mata vale só `SHADE`. */
  private seen(pts: V3[], cum: number[]): number[] {
    let sum = 0;
    return pts.map((at, i) => (i ? (sum += (cum[i] - cum[i - 1]) * (this.wood(at) ? SHADE : 1)) : 0));
  }

  /** Debaixo da mata, ou atrás dela para quem olha. */
  private wood([px, , pz]: V3): boolean {
    return COVER.some((d) => {
      const x = px + this.eye[0] * d, z = pz + this.eye[1] * d, [q, r] = worldToHex(x, z), o = hexToWorld(q, r);
      return this.board.tiles.get(hkey(q, r))?.edges[sectorOf(x - o.x, z - o.z)] === T.Forest;
    });
  }

  /** O caminho mais comprido que passa por esta região: vai até a ponta mais longe dela e de lá à ponta mais longe de todas. */
  private route(p: Placed, region: number): Trail | null {
    const far = (nodes: Node[]) => nodes.reduce((top, n, i) => {
      const a = hexToWorld(nodes[0].p.q, nodes[0].p.r), d = (o: Placed) => Math.hypot(hexToWorld(o.q, o.r).x - a.x, hexToWorld(o.q, o.r).z - a.z);
      return d(n.p) > d(nodes[top].p) + 0.1 ? i : top;
    }, 0);
    const out = this.h.explore(p, region, 2), a = out[far(out)];
    if (!a) return null;
    const back = this.h.explore(a.p, a.region, 4);
    return back.length ? this.trace(a, back, far(back)) : null;
  }

  private trace(from: Node, nodes: Node[], i: number): Trail | null {
    const legs = this.h.legsTo(nodes, i), goal = nodes[i], pts: V3[] = [], tiles: Placed[] = [];
    let p = from.p, at = from.g.free(0, 0, from.region, 0.9);
    const end = goal.g.free(0, 0, goal.region, 0.9);
    for (let k = 0; k <= legs.length; k++) {
      const g = this.h.ready(p), leg = legs[k], to: V2 | null = leg ? gatePoint((leg.e - p.rot + 6) % 6, leg.off, 0.94) : end;
      const line: V2[] | null = g && at && to && g.path(at, to);
      if (!line) return null;
      tiles.push(p);
      for (let j = 1; j < line.length; j++) {
        const [ax, az] = line[j - 1], [bx, bz] = line[j], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
        for (let f = j > 1 ? 1 : 0; f <= n; f++) pts.push(this.h.world(p, [ax + ((bx - ax) * f) / n, az + ((bz - az) * f) / n]));
      }
      if (!leg) break;
      const next = this.board.tiles.get(hkey(p.q + DIRS[leg.e][0], p.r + DIRS[leg.e][1]));
      if (!next) return null;
      p = next;
      at = gatePoint((opposite(leg.e) - p.rot + 6) % 6, -leg.off, 0.94);
    }
    return this.crop(pts, tiles);
  }

  /** O trecho de `RONDA.long` mais à vista; empatados, o que passa mais perto de quem olha. */
  private crop(all: V3[], tiles: Placed[]): Trail {
    const run = (pts: V3[]) => pts.reduce<number[]>((c, q, i) => (c.push(i ? c[i - 1] + Math.hypot(q[0] - pts[i - 1][0], q[2] - pts[i - 1][2]) : 0), c), []);
    const cum = run(all), total = cum.at(-1) ?? 0;
    let mid = 0;
    for (let i = 1; i < all.length; i++) if (Math.hypot(all[i][0] - this.x, all[i][2] - this.z) < Math.hypot(all[mid][0] - this.x, all[mid][2] - this.z)) mid = i;
    const near = Math.max(0, Math.min(total - RONDA.long, (cum[mid] ?? 0) - RONDA.long / 2)), seen = this.seen(all, cum);
    let s0 = near, top = -Infinity;
    for (let i = 0, j = 0; i < all.length; i++) {
      while (j < all.length - 1 && cum[j + 1] <= cum[i] + RONDA.long) j++;
      const worth = seen[j] - seen[i] - STRAY * Math.abs(cum[i] - near);
      if (worth > top + 1e-6) (top = worth), (s0 = cum[i]);
    }
    // A fila surge e some fora da mata: as pontas debaixo dela saem, enquanto sobra caminho que valha a pena.
    let a = Math.max(0, cum.findIndex((c) => c >= s0)), b = cum.length - 1;
    while (cum[b] > s0 + RONDA.long) b--;
    while (cum[b] - cum[a + 1] > RONDA.least && this.wood(all[a])) a++;
    while (cum[b - 1] - cum[a] > RONDA.least && this.wood(all[b])) b--;
    const pts = all.slice(a, b + 1);
    return { pts, cum: run(pts), tiles };
  }
}

/** Ponto da trilha a `s` do começo e o rumo ali, tirado de um passo antes a um passo depois: a quina do caminho vira curva. */
export function roundAt({ pts, cum }: Trail, s: number): { x: number; y: number; z: number; heading: number } {
  const at = (d: number): V3 => {
    d = Math.max(0, Math.min(cum[cum.length - 1], d));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m] <= d) lo = m;
      else hi = m;
    }
    const f = (d - cum[lo]) / (cum[hi] - cum[lo] || 1), a = pts[lo], b = pts[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  const [x, y, z] = at(s), a = at(s - 0.06), b = at(s + 0.06);
  return { x, y, z, heading: Math.atan2(b[2] - a[2], b[0] - a[0]) };
}
