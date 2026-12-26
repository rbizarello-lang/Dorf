// Cartas da virada de era (proposta 3 do docs/IDEIAS_AOE.md): nomes, o que cada uma faz numa
// frase e o diálogo com as duas cartas. A regra está em src/core/blessings.ts.

import type { Rules } from '../core/board';
import { BLESSING, type BlessingId } from '../core/blessings';
import type { Theme } from '../themes/types';

const NAME: Record<BlessingId, string> = {
  lumber: 'Guilda dos carpinteiros',
  mill: 'Moleiros',
  pasture: 'Pastores',
  apiary: 'Apicultores',
  surveyors: 'Agrimensores',
  builders: 'Mestres de obras',
  pilgrims: 'Peregrinos',
  cartographers: 'Cartógrafos',
};

const ICON: Record<BlessingId, string> = {
  lumber: '🪓',
  mill: '🌾',
  pasture: '🐑',
  apiary: '🐝',
  surveyors: '📐',
  builders: '🧱',
  pilgrims: '🕯️',
  cartographers: '🧭',
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export const blessingName = (id: BlessingId, theme: Theme) => theme.blessingNames?.[id] ?? NAME[id];

/** O que a frase da carta precisa saber das regras: se as construções devolvem peças nesta partida. */
export type CardRules = Pick<Rules, 'synergyTilesEvery' | 'fixedStack' | 'infinite'>;

/** O efeito em uma frase, com os nomes das construções do tema. Onde a produção não rende peças (Terra contínua, pilha sem fim), a carta não a promete. */
export function blessingRule(id: BlessingId, theme: Theme, rules: CardRules) {
  switch (id) {
    case 'lumber':
    case 'mill':
    case 'pasture':
    case 'apiary':
      return `Cada ${theme.synergy[id].toLowerCase()} vale +${BLESSING.synergy} pontos${rules.synergyTilesEvery > 0 && !rules.fixedStack && !rules.infinite ? ` e conta por ${1 + BLESSING.produce} na produção das construções` : ''}.`;
    case 'surveyors':
      return `Cada encaixe perfeito vale +${BLESSING.perfect} pontos.`;
    case 'builders':
      return `Cada peça cercada devolve +${BLESSING.closed} peça a mais, dentro do teto de peças dos cercos.`;
    case 'pilgrims':
      return `Cada missão cumprida dá +${BLESSING.quest} peças a mais.`;
    case 'cartographers':
      return `Mostra as próximas peças por ${BLESSING.lookout} jogadas, e cada sítio descoberto dá +${BLESSING.site} peça.`;
  }
}

/** Uma carta já escolhida, para a linha da era no placar. */
export const blessingCard = (id: BlessingId, theme: Theme, rules: CardRules) => ({ icon: ICON[id], name: blessingName(id, theme), rule: blessingRule(id, theme, rules) });

<<<<<<< origin/main
/** O diálogo com as duas cartas (teclas 1 e 2). `level` diz o que trouxe a vila até aqui e o que ela ganhou (`levelText`, já em HTML). */
export function choiceHtml(offer: readonly [BlessingId, BlessingId], eraName: string, theme: Theme, rules: CardRules, level: string) {
=======
/** O diálogo com as duas cartas (teclas 1 e 2). `level` diz o que trouxe a vila até aqui e o que ela ganhou (`levelText`), e `photo` é o cartão-postal da virada, os dois já em HTML. */
export function choiceHtml(offer: readonly [BlessingId, BlessingId], eraName: string, theme: Theme, rules: CardRules, level: string, photo = '') {
>>>>>>> HEAD
  const card = (id: BlessingId, i: number) => `<button class="blessing" type="button" data-act="bless" data-pick="${i}">
      <span class="blessing-icon" aria-hidden="true">${ICON[id]}</span>
      <strong>${esc(blessingName(id, theme))}</strong>
      <span>${esc(blessingRule(id, theme, rules))}</span>
      <kbd>${i + 1}</kbd>
    </button>`;
  return `<h2>${esc(eraName)}</h2>
    <p class="level">${level}</p>
    <p class="muted">Escolha uma carta para esta era. Ela vale até o fim da partida.</p>
<<<<<<< origin/main
    <div class="blessings">${offer.map(card).join('')}</div>`;
=======
    <div class="blessings">${offer.map(card).join('')}</div>${photo}`;
>>>>>>> HEAD
}
