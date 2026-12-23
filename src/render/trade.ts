// Ofícios em cadeia (tabuleiro vivo, leva 3; `Theme.trades`): o que cada trabalho rende, para que oficina vai e como a carga se empilha.
// Só tabelas e contas; quem anda com a carga é o `Town` e quem a desenha é o `Life`. É aparência: fora do save e das regras.
import type { Placed } from '../core/board';
import type { Trade } from '../themes/types';
import type { SpotKind } from './walkGrid';

/** De onde sai cada carga (a tarefa de quem a traz) e a oficina que a recebe. O peixe vai direto para a feira. */
export const TRADES: Record<Trade, { from: 'mata' | 'campo' | 'cais'; shop: SpotKind; name: string }> = {
  lenha: { from: 'mata', shop: 'serraria', name: 'alguém que leva lenha para a serraria' },
  colheita: { from: 'campo', shop: 'moinho', name: 'alguém que leva a colheita para o moinho' },
  peixe: { from: 'cais', shop: 'feira', name: 'alguém que leva peixe para a feira' },
};
/** Volumes que cabem num monte, quantos o carrinho leva, com quantos ele sai e o tempo (s) de vender um na feira. */
export const STOCK = { max: 6, load: 3, full: 4, sale: 26 };

/** Um monte de carga ao lado da oficina ou na feira. */
export interface Stock {
  p: Placed;
  kind: SpotKind;
  good: Trade;
  /** Lugar na peça (origem) e no mundo. */
  at: [number, number];
  x: number;
  y: number;
  z: number;
  /** Quantos volumes há, e quantos já aparecem (cresce e míngua devagar). */
  n: number;
  shown: number;
  /** O chão da peça mudou: o lugar é medido de novo. */
  stale?: boolean;
  /** Até a próxima venda ou a próxima saída do carrinho. */
  next: number;
}

/** Lugar do volume `k` no monte: x, y, z e giro, em milésimos. A pilha sobe: três embaixo, dois em cima, um no topo. */
export function pile(good: Trade, k: number): readonly [number, number, number, number] {
  const row = k < 3 ? 0 : k < 5 ? 1 : 2, i = k - [0, 3, 5][row], across = i - (2 - row) / 2;
  if (good === 'lenha') return [(k % 2) * 3, row * 8.2, across * 9.6, 0];
  if (good === 'colheita') return [across * 15, row * 11, (k % 2) * 3, k * 1.3];
  // As caixas de peixe: duas pilhas lado a lado.
  return [(k % 2 ? 1 : -1) * 11, (k >> 1) * 9.4, 0, (k % 3) * 0.09 - 0.09];
}
