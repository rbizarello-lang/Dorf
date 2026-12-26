// O texto de cada dica (J3.3): um lugar só, para a dica que aparece jogando e para a lista "Dicas"
// da ajuda, que relê as já vistas. Puro: sai do tema, das regras e, quando a dica nasce de uma jogada,
// do que aconteceu nela (`TipEvent`). Sem o evento, o texto fala do assunto em geral.
import type { Rules } from '../core/board';
import { modeById } from '../core/modes';
import { T } from '../core/tiles';
import type { Theme } from '../themes/types';
import { HINT_START, hintSource } from './hintStock';
import type { TipId } from './tutorial';

/** O que a jogada trouxe, para a dica falar dela: tudo opcional. */
export interface TipEvent {
  /** Missão nova: o rótulo dela e as peças que rende. */
  quest?: { label: string; reward: number };
  /** Peça especial na mão: o nome e a regra dela (uma frase com ponto final). */
  special?: { name: string; rule: string };
  /** Lavoura: as duas culturas que se encostaram. */
  crops?: readonly [string, string];
  /** Terra contínua: a mancha fechada devolveu peça. */
  backTile?: boolean;
  /** Desafio do dia: a regra de hoje. */
  daily?: { name: string; desc: string };
}

/** Cartão de modo (J3.4): três linhas, não mais. */
const lines = (...l: [string, string, string]) => l.join('<br>');

interface TipText { title: string; html: string }

export function tipText(id: TipId, theme: Theme, R: Rules, ev: TipEvent = {}): TipText {
  const water = theme.terrainNames[T.Water], rail = theme.terrainNames[T.Rail];
  switch (id) {
    case 'inicio':
      return {
        title: 'Monte a paisagem',
        html: `Coloque a peça encostada no mapa: cada borda igual à vizinha vale ${R.matchPoints} pontos. Gire com <kbd>R</kbd> ou o botão direito (no toque, os botões de girar). A partida acaba quando a pilha esvazia. As regras completas ficam no <b>?</b>.`,
      };
    case 'estrito':
      return {
        title: `${water} e ${rail}`,
        html: `Estas bordas precisam continuar: só encostam nelas mesmas. Uma borda de ${water.toLowerCase()} não pode encostar num ${theme.terrainNames[T.Grass].toLowerCase()}, por exemplo.`,
      };
    case 'perfeito':
      return { title: 'Encaixe perfeito', html: `Todas as bordas que encostam em vizinhas combinaram: +${R.perfectBonus}. Cercar uma peça com 6 vizinhas encaixadas devolve uma peça à pilha.` };
    case 'missao':
      return {
        title: ev.quest ? 'Nova missão' : 'Missões',
        html: `${ev.quest ? `${ev.quest.label}: ${ev.quest.reward > 0 ? `cumprida, rende +${ev.quest.reward} peças` : 'cumprida, rende pontos'}. ` : 'Cumprida, a missão rende pontos e devolve peças à pilha. '}Peças com "!" trazem missões; as ativas ficam no canto e com um estandarte no mapa.`,
      };
    case 'interacao':
      return { title: 'Interação', html: `Bordas diferentes que "conversam" também pontuam (+${R.synergyPoints}) e erguem uma construção.${R.synergyTilesEvery > 0 && !R.fixedStack && !R.infinite ? ` As construções produzem: a cada ${R.synergyTilesEvery} interações, 1 peça entra na pilha.` : ''} A prévia acende em dourado antes de colocar.` };
    case 'mancha':
      return {
        title: 'Mancha fechada',
        html: `Uma mancha fechada, cercada sem borda aberta, paga de uma vez${(ev.backTile ?? R.terraBackTiles > 0) ? ' e devolve uma peça' : ''}. Fechar é o contrário de casar: cerque a mancha com outros terrenos.`,
      };
    case 'lavoura': {
      const field = theme.terrainNames[T.Field];
      const [a, b] = ev.crops ?? ['', ''];
<<<<<<< origin/main
      const what = a && a !== b ? `${a[0].toUpperCase()}${a.slice(1)} ao lado de ${b} encaixa e pontua igual` : 'Qualquer cultura ou cor encaixa e pontua igual';
=======
      const what = a && a !== b ? `Unida a este campo, a peça troca ${a} por ${b}. É só aparência: qualquer cultura encaixa e pontua igual` : 'Qualquer cultura ou cor encaixa e pontua igual';
>>>>>>> HEAD
      return { title: 'Toda plantação combina', html: `${what}. Toda lavoura é o mesmo terreno, que aqui se chama <b>${field}</b>.${R.terra ? '' : ` Cada borda vale ${R.matchPoints + (R.matchBonus?.[T.Field] ?? 0)} pontos.`} Nos grupos e nas missões vale o mesmo.` };
    }
    case 'ajuda':
      return { title: 'Onde encaixa', html: `Cada pedido mostra as três melhores casas da peça da vez e gasta uma ajuda. Girar a peça ou pedir de novo na mesma peça não gasta outra. A partida começa com ${HINT_START}. ${hintSource(R, 0)}`.trim() };
    case 'sitio':
      return { title: 'Sítio descoberto', html: 'Os carimbos no mapa escondem ruínas (pontos), tesouros (peças), relíquias (os dois) e mirantes (mostram as próximas peças). Coloque uma peça em cima para descobrir.' };
    case 'era':
      return { title: 'Nova era', html: `A vila mudou de era e ganhou +${R.eraTiles} peças. O Centro mudou de forma, e a próxima peça com vila ergue o marco da era.` };
    case 'maravilha':
      return { title: 'Maravilha', html: `Uma peça de vila virou o canteiro da maravilha. Cada peça colocada depois avança uma etapa; pronta, rende +${R.wonderPoints} pontos e +${R.wonderTiles} peças.` };
    case 'pilha':
      return { title: 'Pilha acabando', html: 'Missões, peças cercadas, sítios e eras devolvem peças à pilha. Vale mirar a missão mais perto de terminar.' };
    case 'especial':
      return {
        title: 'Peça especial',
        html: `${ev.special ? `${ev.special.name}: ${ev.special.rule.toLowerCase()} ` : ''}As peças especiais são liberadas jogando e entram duas vezes em cada partida.`,
      };
    case 'influencia':
      return {
        title: 'Influência',
        html: `As casas com contorno dourado ficam perto de construções de interação: uma peça ali ganha pontos por setor do terreno que elas trabalham (${theme.synergy.mill.toLowerCase()} com ${theme.terrainNames[T.Field].toLowerCase()}, ${theme.synergy.lumber.toLowerCase()} com ${theme.terrainNames[T.Forest].toLowerCase()}...). O valor cresce com a era.`,
      };
    // Cartões de modo: o que muda em relação ao Clássico. Os números saem das regras do modo, não da partida aberta
    // (a aba "Dicas" relê o cartão de um modo com outro em jogo).
    case 'zen':
    case 'diario':
    case 'exploradores':
    case 'rotas':
    case 'rapida':
    case 'relevo':
    case 'terra': {
      const mode = modeById(id);
      const M = { ...R, ...mode.rules };
      // Linhas curtas: o cartão tem de caber em três linhas de leitura rápida (o resto está na ajuda).
      const html = {
        zen: () => lines('A pilha não acaba: jogue sem pressa.', 'Pontos, missões e eras continuam, por gosto.', 'Dá para desfazer quantas jogadas quiser.'),
        diario: () =>
          lines(
            'As mesmas peças para todo mundo hoje.',
            ev.daily ? `Regra de hoje: ${ev.daily.desc.charAt(0).toLowerCase()}${ev.daily.desc.slice(1)}` : 'Cada dia tem uma regra própria, avisada no começo.',
            'Sem desfazer. No fim, compartilhe o resultado.',
          ),
        exploradores: () => lines(`${M.sites} sítios escondidos sob os carimbos do mapa.`, 'A partida acaba quando você achar o último.', `Cada peça que sobrar vale ${M.leftoverPoints} pontos.`),
        rotas: () => lines('As etiquetas marcam mercados e portos.', 'Ligar dois da mesma rede rende pela distância, uma vez.', 'Rota de 6 casas ou mais devolve uma peça.'),
        rapida: () =>
          lines(
            `${M.startTiles} peças e nada mais: nenhuma jogada devolve peça.`,
            'Sem missões, sítios nem cartas da era.',
            mode.undos === 1 ? 'Dá para desfazer uma jogada só.' : `Dá para desfazer ${mode.undos} jogadas.`,
          ),
        relevo: () =>
          lines(
            `Cada peça tem altura: 1 degrau encaixa (+${M.stepPoints}), 2 não.`,
            `O rio só desce: água corrente rende ${M.flowPoints} por peça.`,
            `${M.hiddenSprings} nascentes escondidas: água ao lado revela a casa.`,
          ),
        terra: () =>
          lines(
            `A paisagem é um campo só: a emenda rende até ${M.matchPoints}.`,
            'A mancha paga ao crescer e, de uma vez, ao ser cercada.',
            'A água que chega faz render as terras de antes.',
          ),
      }[id]();
      return { title: mode.name, html };
    }
  }
}
