// Recorde por modo e tema (`best.<modo>.<tema>`): o que a linha do placar diz, quando o recorde
// guardado é da própria partida e o que o desfazer faz a ele; e a linha da partida da IA no placar
// final, com os pontos por peça dos dois lados. Puro, testado em tests/record.ts.

/** O valor guardado. `prev` e `prevSeed` são o recorde que valia antes da partida que bateu este. */
interface BestRec {
  score: number;
  seed: number;
  prev?: number;
  prevSeed?: number;
}

/** Lê o valor guardado campo a campo; null se não for um recorde. */
export function parseBest(text: string | null): BestRec | null {
  let v: unknown = null;
  try {
    v = JSON.parse(text ?? 'null');
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  if (!Number.isSafeInteger(r.score) || !Number.isSafeInteger(r.seed)) return null;
  const score = Math.max(0, r.score as number);
  return {
    score,
    seed: r.seed as number,
    prev: Number.isSafeInteger(r.prev) ? Math.min(score, Math.max(0, r.prev as number)) : 0,
    prevSeed: Number.isSafeInteger(r.prevSeed) ? (r.prevSeed as number) : 0,
  };
}

/**
 * A linha do recorde no placar. `before` é o recorde que a partida encontrou ao começar: sem ele a
 * linha fica vazia (antes ela repetia o placar, "recorde 10" no primeiro lance), e quando a partida
 * passa dele a linha diz isso.
 */
export function recordLine(score: number, before: number): string {
  if (before <= 0) return '';
  const n = before.toLocaleString('pt-BR');
  return score > before ? `novo recorde · antes ${n}` : `recorde ${n}`;
}

/**
 * Partida refeita pelo replay (save retomado): o recorde guardado é dela mesma quando a semente é a
 * dela e ela já chegou àquele placar (`reached` = o maior placar das jogadas refeitas). Nesse caso
 * quem vale para a linha e para o "Novo recorde!" é o recorde de antes (`prev`).
 */
export function ownBest(rec: BestRec | null, seed: number, replayed: boolean, reached: number): boolean {
  return !!rec && replayed && rec.seed === seed && rec.score > 0 && reached >= rec.score;
}

/**
 * Depois de desfazer: se o recorde guardado veio da jogada desfeita (é desta semente e passa tanto do
 * recorde de antes quanto do placar que sobrou), ele volta ao que a partida ainda sustenta ou ao de
 * antes dela. Devolve o valor a guardar (null apaga) ou undefined quando não há o que mudar.
 */
export function bestAfterUndo(rec: BestRec | null, seed: number, score: number, before: number, beforeSeed: number): BestRec | null | undefined {
  if (!rec || rec.seed !== seed || rec.score <= Math.max(before, score)) return undefined;
  if (score > before) return { score, seed, prev: before, prevSeed: beforeSeed };
  return before > 0 ? { score: before, seed: beforeSeed } : null;
}

/** Pontos por peça com uma casa decimal ("43,9"); "0,0" sem peça. */
export function perPiece(score: number, tiles: number): string {
  const v = tiles > 0 ? score / tiles : 0;
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * A linha da IA no placar final (R12 e ponto 9 da auditoria): o placar cresce com a duração da partida, então os
 * pontos por peça vêm ao lado dos totais, o da IA e o de quem jogou, para a comparação valer também quando as
 * duas partidas não têm o mesmo número de peças. Não julga: só os números.
 */
export function rivalLine(ai: { score: number; tiles: number }, mine: { score: number; tiles: number }): string {
  const pts = `${ai.score.toLocaleString('pt-BR')} ${ai.score === 1 ? 'ponto' : 'pontos'}`;
  const tiles = `${ai.tiles.toLocaleString('pt-BR')} ${ai.tiles === 1 ? 'peça' : 'peças'}`;
  return `Com as mesmas peças, a IA do jogo fez ${pts} em ${tiles} (${perPiece(ai.score, ai.tiles)} por peça); você fez ${perPiece(mine.score, mine.tiles)} por peça.`;
}
