import type { SynKind } from './synergy';

// Estações da partida: a cada 20 jogadas, nesta ordem. A conta é o índice da peça
// (0 na primeira), então o replay e o desfazer reconstroem a estação sem guardá-la.

export const SEASON_NAME = ['Primavera', 'Verão', 'Outono', 'Inverno'] as const;

/** Interação que ganha o bônus da estação: colmeias, moinho, serraria, pasto. */
export const SEASON_KIND: readonly SynKind[] = ['apiary', 'mill', 'lumber', 'pasture'];

export const SEASON_BONUS = 3;

/** Estação da jogada `index`. `lock` (0 a 3) fixa um tema que já é uma estação. */
export function seasonAt(index: number, lock?: number): 0 | 1 | 2 | 3 {
  if (lock === 0 || lock === 1 || lock === 2 || lock === 3) return lock;
  return (Math.floor(index / 20) % 4) as 0 | 1 | 2 | 3;
}

/** Jogadas de cada lado da virada em que a paisagem já anda para a estação seguinte: dez de passagem e dez de estação cheia. */
export const SEASON_DRIFT = 5;

/**
 * Estação DESENHADA na jogada `index`, contínua em [0, 4) (pedido do Roger, 28/12/2026: a troca é gradual). A virada da regra
 * (`seasonAt`, a do bônus) cai no meio da passagem: ali o desenho está a meio caminho (1,5 = metade verão, metade outono). Sai só do
 * índice, como a regra, então carregar e desfazer mostram o mesmo.
 */
export function seasonDrift(index: number, lock?: number): number {
  const now = seasonAt(index, lock);
  if (lock === now) return now;
  const at = index % 20, past = index >= 20 && at < SEASON_DRIFT ? (at - SEASON_DRIFT) / (2 * SEASON_DRIFT) : 0;
  const next = at > 20 - SEASON_DRIFT ? (at - 20 + SEASON_DRIFT) / (2 * SEASON_DRIFT) : 0;
  return (now + past + next + 4) % 4;
}
