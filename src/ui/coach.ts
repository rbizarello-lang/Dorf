// Quem ensina jogando, tirado do main.ts (ponto 7 da auditoria): as dicas e o lugar delas ao lado do cartão do HUD, e as três jogadas
// guiadas da primeira partida (o cartão `#guide`, o anel na casa sugerida, o convite à floração). O texto e a fila seguem em
// tipText.ts, tutorial.ts e guide.ts, puros. O que este módulo usa chega por `CoachHost`; `game`, `mode` e `theme` mudam a cada partida
// e são lidos na hora, por getter. O `visitBloom` e o `bloomTour` são do main.ts.
import type { Game } from '../core/game';
import { unkey } from '../core/hex';
import type { Mode } from '../core/modes';
import type { Theme } from '../themes/themes';
import { BLOOM, Guide, GUIDE_BYE_MS, guideWanted } from './guide';
import { tipText, type TipEvent } from './tipText';
import { tipSpot, Tutorial, type TipAnchor, type TipId } from './tutorial';

/** O que as dicas e a guia usam do main.ts. */
export interface CoachHost {
  readonly store: { get(k: string): string | null; set(k: string, v: string | null): void };
  readonly special: boolean;
  readonly bloomTour: boolean;
  readonly bloomLink: boolean;
  readonly coarsePointer: boolean;
  readonly game: Game;
  readonly mode: Mode;
  readonly theme: Theme;
  /** Entra na prática da floração ou volta dela. */
  visitBloom(enter: boolean): void;
}

/** Monta as dicas e a guia sobre o main.ts (cria o botão da floração e liga os cliques) e devolve o que o resto do jogo chama. */
export function coach(h: CoachHost) {
  const { store, special, bloomTour, bloomLink, coarsePointer, visitBloom } = h;

  const tutorial = new Tutorial(store);
  tutorial.enabled = !special;
  /** Pede a dica com o texto do tema e das regras da partida (`tipText`); `ev` é o que a jogada trouxe. */
  function offerTip(id: TipId, ev?: TipEvent, sticky = false) {
    const t = tipText(id, h.theme, h.game.rules, ev);
    tutorial.offer(id, t.title, t.html, sticky);
  }
  /**
   * A dica que fala de um cartão do HUD (pilha, missões, placar) aparece ao lado dele, com uma ponta
   * (J3.2). Em tela estreita, ou se não couber, fica no lugar de sempre: embaixo no meio.
   */
  function placeTip(anchor: TipAnchor | null) {
    const el = document.getElementById('tip')!;
    el.classList.remove('anchored');
    delete el.dataset.side;
    if (!anchor || innerWidth <= 720) return;
    const target = anchor === 'pilha' ? document.querySelector('.stack-count') : anchor === 'missao' ? document.getElementById('quests') : document.querySelector('.score-block');
    const b = target?.getBoundingClientRect();
    if (!b) return;
    // Na pilha, a dica fica à esquerda da pilha inteira (a "próxima" fica à esquerda do contador).
    const left = anchor === 'pilha' ? document.querySelector('.stack')?.getBoundingClientRect().left ?? b.left : b.left;
    const spot = tipSpot(anchor, { l: left, t: b.top, r: b.right, b: b.bottom }, innerWidth, innerHeight, el.offsetWidth, el.offsetHeight);
    if (!spot) return;
    el.style.setProperty('--tx', `${Math.round(spot.x)}px`);
    el.style.setProperty('--ty', `${Math.round(spot.y)}px`);
    el.style.setProperty('--tc', `${Math.round(spot.caret)}px`);
    el.dataset.side = spot.side;
    el.classList.add('anchored');
  }
  tutorial.onShow = placeTip;
  /**
   * As três jogadas guiadas da primeira partida (J3.1, `src/ui/guide.ts`): um cartão por jogada, no
   * lugar da dica `inicio`. null fora dela. Enquanto o cartão está na tela, as dicas esperam.
   */
  let guide: Guide | null = null;
  let guideTimer = 0;
  const guideEl = document.getElementById('guide')!;
  const visitBtn = document.createElement('button');
  visitBtn.className = 'bloom-link';
  visitBtn.textContent = 'Experimentar a floração';
  visitBtn.addEventListener('click', () => visitBloom(true));
  guideEl.append(visitBtn);
  function renderGuide() {
    const card = guide?.card ?? null;
    guideEl.hidden = !card;
    const mark = guide?.mark ?? null;
    for (const id of ['rot-left', 'rot-right']) document.getElementById(id)!.classList.toggle('nudge', mark === 'giro');
    if (!guide || !card) return;
    visitBtn.hidden = special || !bloomLink || guide.step !== 0;
    guideEl.classList.toggle('bloom', guide.bloom);
    guideEl.querySelector('small')!.textContent = (guide.bloom ? 'Floração · prática sem salvar · ' : '') + (guide.active ? `${guide.step + 1} de ${guide.length}` : guide.bloom ? 'Concluída' : '');
    guideEl.querySelector('b')!.textContent = card.title;
    guideEl.querySelector('p')!.innerHTML = card.html;
    guideEl.querySelector('button')!.textContent = guide.bloom ? 'Voltar ao jogo' : guide.active ? 'Pular' : 'Entendi';
  }
  function endGuide() {
    clearTimeout(guideTimer);
    guide = null;
    renderGuide();
  }
  /** A guia já foi vista (uma jogada basta): não volta, e a dica `inicio`, que diz o mesmo, conta como vista. */
  function guideSeen() {
    store.set('guide', '1');
    tutorial.markSeen('inicio');
  }
  guideEl.querySelector('button')!.addEventListener('click', () => {
    if (bloomTour) return visitBloom(false);
    if (guide?.active) {
      guide.skip();
      guideSeen();
    }
    endGuide();
  });
  /** A casa do anel da primeira jogada guiada: a que mais rende com a peça como está (sem pedir giro). */
  let guideCell: { q: number; r: number } | null = null;
  let guideCellKey = '';
  function guideTarget() {
    if (guide?.bloom && guide.step === 0) return BLOOM;
    const key = `${h.game.seed}:${h.game.board.list.length}:${h.game.rot}`;
    if (key === guideCellKey) return guideCell;
    guideCellKey = key;
    let best: { q: number; r: number; points: number } | null = null;
    for (const k of h.game.board.frontier) {
      const [q, r] = unkey(k);
      const res = h.game.preview(q, r);
      if (res && (!best || res.points > best.points || (res.points === best.points && (q < best.q || (q === best.q && r < best.r))))) best = { q, r, points: res.points };
    }
    // Nenhuma casa serve sem girar: fica a melhor de todas (a etiqueta dela pede o giro).
    return (guideCell = best ?? h.game.rankMoves(1)[0] ?? null);
  }
  addEventListener('resize', () => placeTip(tutorial.anchor));

  /** Partida nova de verdade: na primeira de todas, abre as três jogadas guiadas. */
  function openGuide() {
    clearTimeout(guideTimer);
    guide = !h.game.rules.riverTrade && guideWanted(store.get('guide'), tutorial.has('inicio'), tutorial.enabled) ? new Guide(h.game.rules.matchPoints, coarsePointer, h.mode.id) : null;
    renderGuide();
  }
  /** O cartão da prática da floração. */
  function bloomGuide(matchPoints: number) {
    guide = new Guide(matchPoints, false, h.mode.id, true);
    renderGuide();
  }
  /** Depois de uma jogada: a guia avança, e a que já acabou sai. */
  function guidePlaced() {
    if (!guide) return;
    if (!guide.active) endGuide();
    else {
      guide.placed();
      guideSeen();
      if (guide.finished && !guide.bloom) guideTimer = window.setTimeout(endGuide, GUIDE_BYE_MS);
      renderGuide();
    }
  }
  function guideRotated() {
    if (!guide?.active) return;
    guide.rotated();
    renderGuide();
  }
  /** Depois do desfazer, com `moves` jogadas na mesa: a guia volta um passo; a da floração é refeita no passo certo. */
  function guideUndone(moves: number) {
    if (bloomTour) {
      guide = new Guide(h.game.rules.matchPoints, false, h.mode.id, true);
      guide.step = moves - BLOOM.start.length;
      renderGuide();
    } else if (guide?.active) {
      guide.undone();
      renderGuide();
    } else if (guide) endGuide();
  }

  return {
    tutorial,
    offerTip,
    /** O cartão da guia em andamento (ou a despedida dele); null fora dela. */
    currentGuide: () => guide,
    guideTarget,
    openGuide,
    bloomGuide,
    guidePlaced,
    guideRotated,
    guideUndone,
  };
}
