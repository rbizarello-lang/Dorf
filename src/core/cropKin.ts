// A lavoura que se iguala (pedido do Roger, 26/12/2026): a peça de plantação toma a cultura do campo a que se une, em vez de plantar a
// que a semente dela sorteou. Só aparência: não entra na pontuação, no replay nem no save. Aqui sai de QUAL semente vem a cultura de
// cada peça; que cultura é essa quem diz é o tema (`tileCrop`, em `render/tileBuilder.ts`).
//
// Regra: contam as vizinhas postas ANTES que encostam plantação com plantação. Vence o campo que toca mais bordas da peça; no empate,
// o da vizinha mais antiga. Sem nenhuma, vale a semente da própria peça. A peça já assentada nunca muda: quem junta dois campos
// diferentes fica com um deles, e a divisa entre os dois continua à vista.
import { DIRS, hkey, opposite } from './hex';
import type { Placed } from './board';
import { T } from './tiles';

/** A semente que dá a cultura de cada peça assentada com plantação, pela chave dela. */
export type CropSeeds = Map<number, number>;

type Cell = Pick<Placed, 'key' | 'q' | 'r' | 'edges'> & { def: { seed: number } };

/** A semente da cultura de uma peça em (q, r), com `edges` já giradas, ao lado das que `known` conhece. */
export function joinedCrop(q: number, r: number, edges: readonly T[], seed: number, known: CropSeeds, get: (key: number) => { readonly edges: readonly T[]; readonly index: number } | undefined): number {
  const votes = new Map<number, { n: number; first: number }>();
  for (let i = 0; i < 6; i++) {
    if (edges[i] !== T.Field) continue;
    const key = hkey(q + DIRS[i][0], r + DIRS[i][1]);
    const from = known.get(key), nb = get(key);
    if (from === undefined || nb?.edges[opposite(i)] !== T.Field) continue;
    const v = votes.get(from);
    if (v) {
      v.n++;
      v.first = Math.min(v.first, nb.index);
    } else votes.set(from, { n: 1, first: nb.index });
  }
  let best = seed, top = { n: 0, first: Infinity };
  for (const [from, v] of votes) if (v.n > top.n || (v.n === top.n && v.first < top.first)) [best, top] = [from, v];
  return best;
}

/** As sementes de todas as peças de `list` (na ordem das jogadas) a partir de `from`: a peça só olha para as anteriores, então o que já estava em `known` não muda. */
export function growCrops(list: readonly Cell[], known: CropSeeds, from: number, get: Parameters<typeof joinedCrop>[5]): CropSeeds {
  for (let i = from; i < list.length; i++) {
    const p = list[i];
    if (p.edges.includes(T.Field)) known.set(p.key, joinedCrop(p.q, p.r, p.edges, p.def.seed, known, get));
  }
  return known;
}
