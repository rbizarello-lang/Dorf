// As duas contas que andam alguns ms por quadro, tiradas do main.ts (ponto 7 da auditoria): o "Onde encaixa" (as três melhores casas
// da peça da vez) e a partida da IA na mesma semente, que o placar final mostra. O que elas usam chega por `HintJobsHost`; `game`,
// `moves` e `mode` mudam a cada partida e, como `capture` (criado depois no main.ts), são lidos na hora, por getter. O desenho das
// etiquetas e o `revealCells` seguem no main.ts.
import { rivalFits, rivalJob } from '../core/rival';
import type { Game } from '../core/game';
import type { Mode } from '../core/modes';
import type { Capture } from './capture';
import type { Hud } from './hud';
import { type HintStock, hintsEarned, hintSource } from './hintStock';
import { rivalLine } from './record';

/** O que o "Onde encaixa" e a partida da IA usam do main.ts. */
export interface HintJobsHost {
  readonly hud: Hud;
  readonly store: { set(k: string, v: string | null): void };
  readonly special: boolean;
  readonly capture: Capture;
  readonly game: Game;
  /** As jogadas da partida: a conta delas entra na chave do pedido. */
  readonly moves: number[][];
  readonly mode: Mode;
  /** O "Onde encaixa" já foi usado nesta partida do Desafio do dia (o texto de compartilhar avisa). */
  readonly hinted: boolean;
  markHinted(): void;
  /** As ajudas da partida (`hintStock.ts`): cada peça em que se pede gasta uma. */
  readonly stock: HintStock;
  /** Uma ajuda foi gasta agora: o botão mostra quantas sobram. */
  onSpent(): void;
  isOver(): boolean;
  /** Traz as casas sugeridas para a parte livre da tela. */
  revealCells(cells: readonly { q: number; r: number }[]): void;
}

/** Monta as duas contas sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function hintJobs(h: HintJobsHost) {
  const { hud, store, special, isOver, revealCells } = h;

  /** "Onde encaixa": as melhores casas da peça atual. Valem só para a jogada em que foram pedidas; girar a peça as mantém (a etiqueta recalcula o giro). */
  let hints: { q: number; r: number; rot: number; points: number; tiles: number }[] | null = null;
  /** A conta do "Onde encaixa" em andamento (O9): anda alguns ms por quadro em `stepHints`, para não travar o quadro com o mapa grande. */
  let hintJob: ReturnType<Game['rankMovesJob']> | null = null;
  const HINT_BUDGET_MS = 8;
  let hintsKey = '';
  const hintsKeyNow = () => `${h.moves.length}:${h.game.board.list.length}:${h.game.stack}:${h.game.seed}`;
  function clearHints() {
    if (!hints && !hintJob) return;
    hints = null;
    hintJob = null;
    document.getElementById('btn-hints')!.setAttribute('aria-pressed', 'false');
  }
  /** Some ao colocar a peça (a chave muda). */
  function clearStaleHints() {
    if ((hints || hintJob) && hintsKey !== hintsKeyNow()) clearHints();
  }
  /** Anda a conta por até `HINT_BUDGET_MS`. Mapa pequeno acaba na primeira chamada, a do próprio clique. */
  function stepHints() {
    if (!hintJob) return;
    const t0 = performance.now();
    while (!hintJob.step(2)) if (performance.now() - t0 >= HINT_BUDGET_MS) return;
    hints = hintJob.moves;
    hintJob = null;
    if (!hints.length) {
      clearHints();
      return;
    }
    // A ajuda se paga quando aparece, e uma vez por peça.
    if (!h.stock.paid(h.moves.length)) {
      h.stock.pay(h.moves.length);
      h.onSpent();
    }
    if (h.mode.daily && !h.hinted && !special) {
      h.markHinted();
      store.set('hinted', String(h.game.seed));
    }
    // Sugestão fora da janela ou debaixo de um cartão não aparecia (a etiqueta some): a câmera se ajeita para mostrar as três.
    revealCells(hints);
  }
  /**
   * A partida da IA na mesma semente (R12): começa quando o placar final abre e anda alguns ms por quadro, como o "Onde
   * encaixa". `rivalKey` diz de qual partida ela é: reabrir o placar não refaz a conta.
   */
  let rival: ReturnType<typeof rivalJob> | null = null;
  let rivalKey = '';
  let rivalDone = false;
  function startRival() {
    const key = `${h.game.seed}:${JSON.stringify(h.game.rules)}:${h.game.specials.join(',')}`;
    if (key === rivalKey) return;
    rivalKey = key;
    rivalDone = false;
    rival = special || !rivalFits(h.game.rules) ? null : rivalJob(h.game.seed, h.game.rules, h.game.specials);
  }
  const rivalText = () => rival && rivalDone ? rivalLine(rival, { score: h.game.board.score, tiles: h.game.placedCount }) : '';
  function stepRival() {
    if (!rival || rivalDone) return;
    const t0 = performance.now();
    while (!rival.step(4)) if (performance.now() - t0 >= HINT_BUDGET_MS) return;
    rivalDone = true;
    const el = hud.modalBody.querySelector<HTMLElement>('[data-rival]');
    if (el) {
      el.textContent = rivalText();
      el.hidden = false;
    }
  }
  function toggleHints() {
    const btn = document.getElementById('btn-hints')!;
    if (hints || hintJob || !h.game.current || isOver() || hud.modalOpen || h.capture.stage !== 'play') {
      hints = null;
      hintJob = null;
    } else if (!h.stock.paid(h.moves.length) && h.stock.left(hintsEarned(h.game.rules, h.game.board)) === 0) {
      hud.toast(`Sem ajudas agora. ${hintSource(h.game.rules, h.game.board.era)}`.trim());
    } else {
      hintJob = h.game.rankMovesJob(3);
      hintsKey = hintsKeyNow();
      stepHints();
    }
    btn.setAttribute('aria-pressed', String(!!(hints || hintJob)));
  }

  return {
    clearHints,
    clearStaleHints,
    stepHints,
    toggleHints,
    /** As sugestões à vista, para as etiquetas e a seta de borda; null sem pedido ou com a conta em andamento. */
    shownHints: () => hints,
    startRival,
    rivalText,
    stepRival,
    rival: () => rival,
    rivalDone: () => rivalDone,
  };
}
