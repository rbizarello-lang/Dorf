// Jardins das casas especiais: quais peças de vila trazem a casa com jardim e lago no meio. Só aparência: não entra na pontuação, no
// replay nem no save. Depende só das bordas e da semente da peça (invariante 3), então a peça da pilha já mostra o jardim que vai pousar
// (ele só não sai onde o chão da casa é inclinado, no Relevo e na Terra contínua, e onde passa uma obra: viaduto, muralha, marco de era),
// e o marco da vila (`villageCore.ts`) escolhe outra peça sem depender da ordem das jogadas.
import { T } from './tiles';

/** Parte das peças que comportam um jardim que de fato o têm: cerca de 1 em 60 peças (era 0,3, umas 3, e o Roger achou demais: 28/12/2026). */
const SHARE = 0.1;
/** Bordas de vila mínimas: com uma só, a casa do jardim ficaria sem rua que chegasse a ela. */
const MIN_VILLAGE = 2;

/** Espalha a semente (murmur3): as sementes das peças são vizinhas entre si. */
function spread(seed: number): number {
  let h = (seed ^ 0x6a7d1e) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A peça cabe um jardim e foi sorteada: sem água, via nem lavoura (que passam pelo meio) e com rua para chegar à casa. */
export const gardenTile = (edges: readonly T[], seed: number): boolean => {
  let village = 0;
  for (const e of edges) {
    if (e === T.Water || e === T.Rail || e === T.Field) return false;
    if (e === T.Village) village++;
  }
  return village >= MIN_VILLAGE && spread(seed) < SHARE;
};
