import type { Board, Placed } from './board';
import { DIRS, hexToWorld } from './hex';
import { T } from './tiles';

/**
 * Maravilha que atravessa o terreno (`Theme.wonder.span`, o viaduto dos Alpes): a regra continua a mesma (o canteiro é UMA peça,
 * a primeira de vila na última era, e a obra cresce uma etapa por jogada), mas o desenho sai do canteiro e passa por cima das
 * peças vizinhas até uma ponta mais adiante, escolhidas pelo terreno: o vale entre dois altos, o rio no meio, a mata na encosta
 * onde a via entra no túnel. Só aparência: nada disto vai para o save nem para a pontuação.
 *
 * Só entram peças postas ANTES do canteiro (`index` menor): elas já estavam no mapa quando a obra começou, então a escolha não
 * depende do que vem depois, e o replay, o desfazer e a reconstrução saem iguais (a mesma partida dá sempre a mesma travessia).
 */
export interface WonderSpan {
  /** Peças por onde a obra passa, do canteiro (a primeira) à ponta (a última). */
  cells: Placed[];
  /** Direção do canteiro para a ponta (índice em `DIRS`). */
  dir: number;
  /** Para que lado a via faz a curva: 1 ou -1 (da semente do canteiro). */
  bend: 1 | -1;
}

/** Pesos da escolha do vão. A conta é em níveis de altura (`levelOf`, 0 a 2) e em bordas de terreno. */
const SPAN_SCORE = {
  /** O vão de três peças (canteiro, meio e ponta) vale mais que o de duas: a obra fica do tamanho de uma maravilha. */
  long: 1.4,
  /** Por nível que o meio fica abaixo das duas pontas (o vale). */
  valley: 1.6,
  /** Por nível que o meio fica ACIMA da ponta mais baixa: o viaduto entraria no morro. */
  hill: 2,
  /** Rio no meio do vão (ou na emenda, no vão curto). */
  river: 1,
  riverSeam: 0.6,
  /** Por nível de diferença entre o canteiro e a ponta: a via quase não sobe. */
  climb: 1,
  /** Por borda de vila no meio e na ponta (os pilares e a rocha do túnel tirariam casas). */
  village: 0.35,
  /** Por borda de mata na ponta: a via entra no túnel por uma encosta de mata. */
  forest: 0.12,
  /** Ponta que é quase toda água (lago): a rocha do túnel ficaria no meio dele. */
  lake: 0.8,
} as const;

const count = (p: Placed, t: T) => p.edges.filter((e) => e === t).length;

/** Desempate estável entre vãos de mesma nota (da semente do canteiro, nunca de `Math.random`). */
function jitter(seed: number, d: number, long: boolean): number {
  let h = (seed ^ Math.imul(d + 1, 0x9e3779b1) ^ (long ? 0x85ebca6b : 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * O vão do viaduto: das 6 direções, o de três peças em linha reta (canteiro, meio, ponta) ou, sem ele, o de duas (canteiro e
 * vizinha), o de maior nota. Devolve null sem canteiro. O canteiro sempre tem ao menos uma vizinha mais velha (a jogada exige
 * vizinha), então sempre há um vão.
 */
export function viaductSpan(board: Board, levelOf: (q: number, r: number) => number): WonderSpan | null {
  const w = board.wonder;
  if (!w) return null;
  const C = w.tile;
  const older = (q: number, r: number) => {
    const p = board.get(q, r);
    return p && p.index < C.index ? p : null;
  };
  const lc = levelOf(C.q, C.r);
  let best: { score: number; cells: Placed[]; dir: number } | null = null;
  for (let d = 0; d < 6; d++) {
    const [dq, dr] = DIRS[d];
    const M = older(C.q + dq, C.r + dr);
    if (!M) continue;
    const far = older(C.q + 2 * dq, C.r + 2 * dr);
    for (const cells of far ? [[C, M, far], [C, M]] : [[C, M]]) {
      const tip = cells[cells.length - 1], long = cells.length === 3;
      const lt = levelOf(tip.q, tip.r);
      let s = 0;
      if (long) {
        const lm = levelOf(M.q, M.r);
        const v = Math.min(lc, lt) - lm;
        s += SPAN_SCORE.long + (v > 0 ? SPAN_SCORE.valley * v : -SPAN_SCORE.hill * -v);
        if (count(M, T.Water)) s += SPAN_SCORE.river;
        s -= SPAN_SCORE.village * count(M, T.Village);
      } else if (C.edges[d] === T.Water) s += SPAN_SCORE.riverSeam;
      s -= SPAN_SCORE.climb * Math.abs(lc - lt);
      s -= SPAN_SCORE.village * count(tip, T.Village);
      s += SPAN_SCORE.forest * count(tip, T.Forest);
      if (count(tip, T.Water) >= 3) s -= SPAN_SCORE.lake;
      s += jitter(C.def.seed, d, long) * 1e-3;
      if (!best || s > best.score) best = { score: s, cells, dir: d };
    }
  }
  if (!best) return null;
  return { cells: best.cells, dir: best.dir, bend: (C.def.seed >>> 3) & 1 ? 1 : -1 };
}

/**
 * Medidas da planta do viaduto, no mundo (a altura é do render, que lê o chão). A via vai do meio do canteiro ao meio da ponta numa
 * curva suave (a do Landwasser tem 100 m de raio): `at(t)`, com t de 0 (canteiro) a 1 (ponta). O comprimento ao longo da via é
 * `s = t · len` (a curva é rasa: a diferença fica abaixo de 1%).
 */
export const VIADUCT = {
  /** Flecha da curva, por unidade de comprimento do vão. */
  sag: 0.055,
  /** O terrapleno da estação no canteiro: de `back` atrás do meio da peça até `front` à frente dele (s). */
  back: 0.2,
  front: 0.36,
  /** Boca do túnel: `portal` antes do meio da ponta (s). A rocha fica em volta do meio da ponta. */
  portal: 0.17,
  /** A rocha do túnel: centro a `crag` à frente do meio da ponta, meio comprimento ao longo da via e meia largura. */
  crag: 0.04,
  cragAlong: 0.25,
  cragAcross: 0.33,
  /** Vão de um arco (distância entre pilares) desejado. */
  bay: 0.34,
  /** Raio do que sai de baixo da obra: em volta de cada pilar e ao longo da via (as copas e as casas tocariam o tabuleiro). */
  keepPier: 0.1,
  keepDeck: 0.1,
  /**
   * Na última peça a faixa é mais larga (`keepHill`, a partir de `hillFrom` antes do meio da ponta): quando a ponta é um morro, a via
   * entra no túnel antes do meio dela (`ViaductPlan` com `portal` ajustado pelo chão) e a rocha cobre o caminho até lá.
   */
  keepHill: 0.26,
  hillFrom: 0.75,
} as const;

export interface ViaductPlan {
  /** Comprimento do vão (do meio do canteiro ao meio da ponta). */
  len: number;
  /** Ponto da via no mundo, com t de 0 a 1 (fora da faixa a reta continua, para o terrapleno e o túnel). */
  at(t: number): [number, number];
  /** Rumo da via em t (radianos, atan2 de z por x). */
  heading(t: number): number;
  /** Onde começa a ponte (fim do terrapleno) e a boca do túnel, em s. */
  start: number;
  portal: number;
  /** Os pilares de dentro (s), do canteiro para a ponta. Os arcos ficam entre `start`, os pilares e `portal`. */
  piers: number[];
  /** Centro da rocha do túnel (s). */
  crag: number;
  /** Círculos [x, z, raio] do mundo onde a decoração das peças sai (pilares, via e rocha). */
  keep: [number, number, number][];
}

/**
 * A planta do viaduto de um vão: pura, da posição das peças, da direção e da curva. `portal` (do render, pelo chão) adianta a boca do
 * túnel quando a via encontra o morro da ponta antes do lugar de sempre; os círculos de `keep` são sempre os da planta sem ajuste, então
 * o que sai das peças não depende do chão (a jogada e a reconstrução tiram o mesmo).
 */
export function viaductPlan(span: WonderSpan, portalAt?: number): ViaductPlan {
  const V = VIADUCT;
  const a = span.cells[0], b = span.cells[span.cells.length - 1];
  const A = hexToWorld(a.q, a.r), B = hexToWorld(b.q, b.r);
  const len = Math.hypot(B.x - A.x, B.z - A.z);
  const ux = (B.x - A.x) / len, uz = (B.z - A.z) / len, nx = -uz, nz = ux;
  const sag = V.sag * len * span.bend;
  const at = (t: number): [number, number] => {
    const o = t > 0 && t < 1 ? 4 * sag * t * (1 - t) : 0;
    return [A.x + ux * t * len + nx * o, A.z + uz * t * len + nz * o];
  };
  const heading = (t: number) => {
    const d = t > 0 && t < 1 ? (4 * sag * (1 - 2 * t)) / len : 0;
    return Math.atan2(uz + nz * d, ux + nx * d);
  };
  const start = V.front, full = len - V.portal;
  const portal = portalAt !== undefined && portalAt > start + 0.3 && portalAt < full ? portalAt : full;
  const arches = (p: number) => {
    const n = Math.max(3, Math.round((p - start) / V.bay));
    return Array.from({ length: n - 1 }, (_, i) => start + ((p - start) * (i + 1)) / n);
  };
  const piers = arches(portal);
  const crag = portal + V.portal + V.crag;
  const keep: [number, number, number][] = [];
  for (const s of arches(full)) keep.push([...at(s / len), V.keepPier]);
  const step = V.keepDeck, hill = len - V.hillFrom;
  for (let s = start - 0.1; s <= full; s += step) keep.push([...at(s / len), s < hill ? V.keepDeck : V.keepHill]);
  const [cx, cz] = at((len + V.crag) / len);
  keep.push([cx, cz, Math.max(V.cragAlong, V.cragAcross) + 0.02]);
  return { len, at, heading, start, portal, piers, crag, keep };
}

/** Os círculos de `keep` que tocam a casa (q, r): o hexágono cabe no círculo de raio 1 em volta do meio da casa. */
export function keepIn(plan: ViaductPlan, q: number, r: number): [number, number, number][] {
  const o = hexToWorld(q, r);
  return plan.keep.filter(([x, z, rad]) => Math.hypot(x - o.x, z - o.z) < 1 + rad);
}
