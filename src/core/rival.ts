import type { Rules } from './board';
import { Game } from './game';
import { mulberry32 } from './rng';
import type { SpecialKind } from './specials';

/** Jogadas antes de desistir da partida da IA (a do jogador forte do laboratório passa pouco de 300). */
const RIVAL_CAP = 400;

/** Semente do desempate da IA, à parte da sequência de peças (invariante 2). */
const RIVAL_SEED = 0x51a1;

/** A partida da IA tem placar de comparação: não no Zen (não acaba) nem no Entrepostos (a IA não leva o frete). */
export const rivalFits = (rules: Rules) => !rules.infinite && !rules.riverTrade;

/**
 * Referência para o placar (R12): a IA do jogo (`Game.bestMove`, a gulosa do `?demo`) joga a mesma semente, com as
 * mesmas regras e as mesmas peças especiais, e escolhe sempre a primeira carta da era. Determinística: o desempate sai
 * de um gerador da semente, então o número é o mesmo em qualquer máquina e a cada vez que o placar abre. Em fatias,
 * como o `rankMovesJob`: `step(n)` faz até `n` jogadas e devolve `true` quando a partida da IA acabou.
 */
export function rivalJob(seed: number, rules: Rules, specials: readonly SpecialKind[]) {
  const game = new Game(seed, rules, specials);
  const rand = mulberry32(seed ^ RIVAL_SEED);
  let done = false;
  const job = {
    score: 0,
    tiles: 0,
    step(count: number): boolean {
      for (let i = 0; i < count && !done; i++) {
        while (game.discardIfStuck());
        const m = game.current && game.placedCount < RIVAL_CAP ? game.bestMove(rand) : null;
        if (!m) {
          done = true;
          break;
        }
        game.rot = m.rot;
        game.place(m.q, m.r);
        while (game.offers.length) game.choose(0);
      }
      job.score = game.board.score;
      job.tiles = game.placedCount;
      return done;
    },
  };
  return job;
}
