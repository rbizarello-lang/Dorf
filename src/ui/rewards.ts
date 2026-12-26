// As cartas da virada de era (a escolha, o que grava e a espera até elas abrirem) e os avisos do que a partida liberou (peças especiais e
// monumentos, com o que ainda falta), tirados do main.ts (ponto 7 da auditoria). O que eles usam chega por `RewardsHost`; `game`,
// `moves` e `theme` mudam a cada partida e, como `capture` (criado depois no main.ts), são lidos na hora, por getter.
import type { Sfx } from '../audio';
import type { Game } from '../core/game';
import { SPECIALS, type SpecialKind } from '../core/specials';
import type { Theme } from '../themes/themes';
import type { Capture } from './capture';
import { blessingName, blessingRule, choiceHtml } from './eraChoice';
import type { Hud } from './hud';
import { levelText } from './milestones';
import { MONUMENT_NAME, SPECIAL_NAME, type MonumentKind, type Progress } from './progress';

/** O que as cartas e os avisos usam do main.ts. */
export interface RewardsHost {
  readonly hud: Hud;
  readonly sfx: Sfx;
  readonly capture: Capture;
  readonly progress: Progress;
  readonly game: Game;
  /** As jogadas da partida: a carta escolhida entra no fim da última. */
  readonly moves: number[][];
  readonly theme: Theme;
  eraName(i: number): string;
  /** O cartão-postal do nível `era` (HTML), ou vazio se não há foto dele. */
  levelPhoto(era: number): string;
  /** O tema como está na tela (a alta contraste troca as cores dos terrenos). */
  shownTheme(): Theme;
  refreshHud(): void;
  persist(): void;
}

/** Monta as cartas e os avisos sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function rewards(h: RewardsHost) {
  const { hud, sfx, progress, eraName, refreshHud, persist } = h;

  let choiceTimer = 0;

  /** Sem o passeio da virada (`levelMoment.ts`), as cartas abrem com um atraso: primeiro a onda dourada e a fanfarra. */
  function scheduleChoice(wait = 1500) {
    clearTimeout(choiceTimer);
    choiceTimer = window.setTimeout(() => !hud.modalOpen && showChoice(), wait);
  }

  /** As duas cartas da escolha de era mais antiga ainda na mesa. */
  function showChoice() {
    const offer = h.game.offers[0];
    if (!offer || h.game.over) return;
    clearTimeout(choiceTimer);
    // A era da carta: a atual menos as escolhas que ainda vêm depois desta.
    const era = h.game.board.era - h.game.offers.length + 1;
<<<<<<< origin/main
    hud.showModal(choiceHtml(offer, `Era ${eraName(era)}`, h.theme, h.game.rules, levelText({ rules: h.game.rules, placed: h.game.placedCount }, era)));
=======
    hud.showModal(choiceHtml(offer, `Era ${eraName(era)}`, h.theme, h.game.rules, levelText({ rules: h.game.rules, placed: h.game.placedCount }, era), h.levelPhoto(era)));
>>>>>>> HEAD
  }

  /** Escolhe a carta 0 ou 1; a escolha fica gravada junto da última jogada (replay e desfazer). */
  function chooseBlessing(pick: number) {
    if (!h.game.offers.length || !h.moves.length) return false;
    const id = h.game.choose(pick)!;
    h.moves[h.moves.length - 1].push(pick);
    h.capture.take?.event({ kind: 'choose', pick });
    hud.hideModal();
    sfx.quest();
    hud.toast(`${blessingName(id, h.theme)}: ${blessingRule(id, h.theme, h.game.rules)}`, 'good');
    refreshHud();
    // A carta pode mudar o que as missões pagam (Peregrinos).
    hud.renderQuests(h.game.board.quests, h.shownTheme());
    persist();
    if (h.game.offers.length) showChoice();
    return true;
  }

  /** O que a peça especial rende, em uma frase (os nomes dos terrenos vêm do tema). */
  function specialRule(k: SpecialKind) {
    const s = SPECIALS[k];
    const near = s.radius === 1 ? 'vizinha' : `a até ${s.radius} casas`;
    return `Vale +${s.per} por peça ${near} com ${h.theme.terrainNames[s.terrain].toLowerCase()}${s.tiles ? ` e +${s.tiles} peça${s.tiles > 1 ? 's' : ''}` : ''}${s.lookout ? ` e mostra as próximas peças por ${s.lookout} jogadas` : ''}.`;
  }

  function unlockedToast(k: SpecialKind) {
    hud.notice(`Peça especial liberada: ${SPECIAL_NAME[k]}! Entra na pilha a partir da próxima partida.`);
    sfx.quest();
  }

  function monumentToast(k: MonumentKind) {
    hud.notice(`Monumento na praça do Centro: ${MONUMENT_NAME[k]}.`);
    sfx.quest();
  }

  /** Fim de partida: as peças especiais que faltam liberar e quanto falta para cada uma. */
  function specialsLine() {
    const left = progress.pending(null);
    if (!left.length) return `<p class="muted">Todas as peças especiais liberadas: ${progress.unlocked.map((k) => SPECIAL_NAME[k]).join(', ')}.</p>`;
    return `<p class="muted">Peças especiais a liberar: ${left.map((n) => `<b>${SPECIAL_NAME[n.kind]}</b> ${n.have} de ${n.need} ${n.label}`).join(' · ')}.</p>`;
  }

  return { showChoice, scheduleChoice, chooseBlessing, specialRule, unlockedToast, monumentToast, specialsLine };
}
