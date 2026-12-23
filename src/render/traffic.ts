// Destino de barcos e veículos (tabuleiro vivo, leva 1): para onde vão pela rede de rio ou de estrada. Só aparência, sem three.
import { DIRS, hkey, opposite } from '../core/hex';
import type { Board, Placed } from '../core/board';
import { isMarket } from '../core/routes';
import { T } from '../core/tiles';

interface Voyage {
  /** Bordas de saída, peça a peça, até o destino. */
  exits: number[];
  dest: Placed;
}

/** O quanto a peça vale como parada: feira, estação e porto primeiro; depois a beira de vila; por fim a ponta da rede. */
function stopWeight(p: Placed, terr: T): number {
  if (isMarket(p)) return 6;
  if (p.def.special === 'station') return 6;
  const village = p.edges.filter((t) => t === T.Village).length, open = p.edges.filter((t) => t === terr).length;
  return village ? 2 + village : open === 1 ? 2 : p.edges.includes(T.Field) ? 0.7 : 0.25;
}

/**
 * Sorteia um destino a partir de `tile`, saindo por qualquer borda da rede menos `from` (de onde veio; -1 = nenhuma). Paradas boas a
 * poucas peças de distância pesam mais que as vizinhas de porta. `joins` diz se dá para passar à vizinha (o barco não sobe cachoeira).
 */
export function planVoyage(board: Board, tile: Placed, from: number, terr: T, joins: (a: Placed, b: Placed) => boolean, rand: () => number, max = 14): Voyage | null {
  const nodes: { p: Placed; exit: number; parent: number; depth: number }[] = [{ p: tile, exit: -1, parent: -1, depth: 0 }], seen = new Set([tile.key]);
  for (let i = 0; i < nodes.length && nodes.length < 160; i++) {
    const { p, depth } = nodes[i];
    if (depth >= max) continue;
    for (let e = 0; e < 6; e++) {
      if (p.edges[e] !== terr || (!i && e === from)) continue;
      const n = board.tiles.get(hkey(p.q + DIRS[e][0], p.r + DIRS[e][1]));
      if (!n || seen.has(n.key) || n.edges[opposite(e)] !== terr || !joins(p, n)) continue;
      seen.add(n.key);
      nodes.push({ p: n, exit: e, parent: i, depth: depth + 1 });
    }
  }
  if (nodes.length < 2) return null;
  const w = nodes.map((n, i) => (i ? stopWeight(n.p, terr) * Math.min(4, n.depth) : 0));
  let r = rand() * w.reduce((a, b) => a + b, 0), i = 1;
  while (i < nodes.length - 1 && (r -= w[i]) > 0) i++;
  const exits: number[] = [], dest = nodes[i].p;
  for (; i > 0; i = nodes[i].parent) exits.push(nodes[i].exit);
  return { exits: exits.reverse(), dest };
}
