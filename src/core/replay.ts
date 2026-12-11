// Replay de uma partida guardada: a mesma sequência de passos para o save, o desfazer, o gráfico do fim e o vídeo.
// Puro como o resto de src/core; testado em tests/save.ts com saves de exemplo de todos os modos.
import type { Game } from './game';
import type { PlaceResult } from './board';

/** Uma jogada guardada: q, r, giro e as escolhas de era (0 ou 1) feitas logo depois dela. */
export type MoveRec = readonly number[];

/**
 * Faz uma jogada guardada: o giro, a peça, as cartas da era guardadas com ela e o descarte das peças que não cabem em lugar
 * nenhum. Ao vivo o descarte vem antes da carta (quem joga escolhe depois da animação, ou numa jogada seguinte, e a carta fica
 * guardada junto da última jogada). A ordem não muda o replay: a carta (`Board.bless`) só pesa nos pontos das jogadas
 * seguintes, e o descarte lê só se a peça da vez cabe (`hasAnyMove`, bordas e alturas), sem carta nenhuma. O jogo guloso
 * quase nunca descarta: os saves de exemplo de tests/save.ts não têm descarte, e quem o cobre é o cenário 1 de
 * tests/synthetic.ts. `each` vê a jogada inteira, com as cartas e o descarte. Devolve null, sem mexer em nada além do giro,
 * quando a casa não aceita a peça.
 */
function playMove(game: Game, move: MoveRec, each?: (res: PlaceResult, game: Game) => void): PlaceResult | null {
  const [q, r, rot, ...picks] = move;
  game.rot = rot;
  const res = game.place(q, r);
  if (!res) return null;
  for (const p of picks) game.choose(p);
  while (game.discardIfStuck());
  each?.(res, game);
  return res;
}

/** Refaz as jogadas em ordem e para na primeira recusada; devolve quantas entraram. O giro termina em 0, como numa peça nova. */
export function replayGame(game: Game, moves: readonly MoveRec[], each?: (res: PlaceResult, game: Game) => void): number {
  let n = 0;
  for (const m of moves) {
    if (!playMove(game, m, each)) break;
    n++;
  }
  game.rot = 0;
  return n;
}
