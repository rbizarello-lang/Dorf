// A ajuda em abas (tecla `H`, botão ?) e a legenda das interações, tiradas do main.ts (ponto 7 da auditoria). O que elas leem da
// partida chega por `HelpHost`; o que muda a cada partida (tema, partida, viagem) é lido na hora, por getter.
import type { Rules } from '../core/board';
import type { Game } from '../core/game';
import { opensEra } from '../core/levels';
import { SPECIAL_KINDS, type SpecialKind } from '../core/specials';
import type { Theme } from '../themes/themes';
import { glyph, type Hud } from './hud';
import { blessingName } from './eraChoice';
import { HINT_START, hintSource } from './hintStock';
import { SPECIAL_NAME, UNLOCKS } from './progress';
import { tipText } from './tipText';
import type { Tutorial } from './tutorial';
import { voyageHelp, type Voyage } from './voyage';

/** "a, b e c". */
const list = (l: readonly string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l.join(''));

/** O que a ajuda usa do main.ts. */
export interface HelpHost {
  readonly hud: Hud;
  readonly tutorial: Tutorial;
  readonly game: Game;
  readonly theme: Theme;
  readonly voyageSettings: Voyage;
  /** O tema com as cores de quem joga (daltonismo, cor da casa). */
  shownTheme(): Theme;
  specialRule(k: SpecialKind): string;
  showAlmanac(tab?: string): void;
  tabsHtml(tabs: readonly (readonly [string, string, string])[], pick: string): string;
}

/** Monta a ajuda sobre o main.ts: devolve a função que o resto do jogo chama. */
export function help(h: HelpHost) {
  const { hud, tutorial, shownTheme, specialRule, showAlmanac, tabsHtml } = h;

  /** Ajuda em abas: o básico primeiro, o resto por assunto. */
  function showHelp(tab = 'basico') {
    // O Almanaque saiu da ajuda (J4.6): tem diálogo e abas próprios; o atalho antigo leva até ele.
    if (tab === 'almanaque') return showAlmanac();
    const R = h.game.rules;
    const legend = h.theme.terrainNames.map((n, i) => `<span><i style="background:${shownTheme().terrainColors[i]}">${glyph(`t${i}`, shownTheme().terrainColors[i])}</i>${n}</span>`).join('');
    const wonder = R.wonderStages > 0 && R.eraScores.length > 1;
    const tabs: [string, string, string][] = [
      [
        'basico',
        'Básico',
        `${R.terra ? `<p>Monte uma paisagem peça por peça. Aqui ela é um campo só: o terreno de cada borda se mistura com o das vizinhas dentro da peça, e a emenda paga pela <b>continuidade</b> (até ${R.matchPoints} pontos quando casa de verdade, quase nada quando mal casa).</p>` : `<p>Monte uma paisagem peça por peça. Cada borda que combina com a vizinha vale ${R.matchPoints} pontos.</p>`}
      <div class="legend">${legend}</div>
      ${R.terra ? terraHelp(R) : ''}
      <ul>
        <li><b>${h.theme.terrainNames[4]}</b> e <b>${h.theme.terrainNames[5]}</b> precisam continuar: só encostam neles mesmos.</li>
        <li>Toda plantação é o mesmo terreno, <b>${h.theme.terrainNames[2]}</b>: espécies e cores diferentes encaixam, pontuam e contam nas missões como iguais. Com matas e casas é a mesma coisa.</li>
        <li><b>Encaixe perfeito</b>: a peça encosta em 2 ou mais vizinhas e todas as bordas combinam (+${R.perfectBonus}).</li>
        <li>Cercar uma peça com 6 vizinhas encaixadas rende <b>+${R.closedTiles} peça</b>${R.closedCap > 0 ? `, até ${R.closedCap} peças por partida (depois, só os pontos)` : ''}.</li>
        <li>A cada 20 jogadas a estação muda (primavera, verão, outono, inverno) e uma interação rende +3: colmeias, moinho, serraria e pasto, nessa ordem.</li>
        <li>Com o fantasma sobre a casa, a etiqueta mostra os pontos da jogada antes de colocar.</li>
        <li><b>Onde encaixa</b> (<kbd>O</kbd>) mostra as três melhores casas da peça e gasta uma ajuda. A partida começa com ${HINT_START}. ${hintSource(R, 0)}</li>
        ${R.routes ? `<li><b>Estrada Real</b>: mercados e portos da mesma rede rendem pela distância, uma vez. 2 casas valem 22, 4 valem 54 e 6 valem 96 e devolvem uma peça. A etiqueta marca cada um no mapa, e a prévia soma a rota no total.</li>` : ''}
        <li>${R.riverTrade ? 'A viagem termina quando os três fretes forem pagos ou a pilha esvaziar.' : 'A partida acaba quando a pilha esvazia.'} <kbd>U</kbd> desfaz a última jogada (o número de vezes depende do modo).</li>
      </ul>`,
      ],
      [
        'missoes',
        'Missões',
        `<p>Peças marcadas com "!" trazem uma missão. Cumprida, ela devolve peças à pilha.</p>
      <ul>
        <li><b>Grupo</b>: o terreno chegar a N peças. "Exatamente N" falha se passar.</li>
        <li><b>Fechar</b>: nenhuma borda do grupo virada para o vazio.</li>
        <li><b>Encaixes perfeitos</b>: N encaixes perfeitos${R.perfectQuestMin > 2 ? ` com ${R.perfectQuestMin} ou mais vizinhas` : ''} a partir dali.</li>
        <li><b>Interação</b>: N interações daquele tipo a partir dali.</li>
      </ul>
      ${R.questTilesPer > 0 ? `<p>A missão de grupo paga pelo que pede: ${R.questTilesBase} peças mais 1 a cada ${R.questTilesPer} peças pedidas além do tamanho do grupo.${R.questGrowth > 0 ? ` A cada ${R.questGrowth} missões cumpridas, as novas pedem 1 a mais.` : ''}</p>` : ''}
      <p><b>Interações</b>: bordas diferentes que se encostam também contam (+${R.synergyPoints}) e erguem construções. A borda acende em dourado.${R.synergyTilesEvery > 0 && !R.fixedStack && !R.infinite ? ` <b>As construções produzem</b>: a cada ${R.synergyTilesEvery} interações da partida, 1 peça entra na pilha.` : ''}</p>
      <div class="synergies">${synergyLegend()}</div>`,
      ],
      [
        'eras',
        'Níveis e eras',
        `<ul>
        <li>A vila tem ${R.levelScores.length} níveis, que se abrem com ${list(R.levelScores.slice(1).map((v) => v.toLocaleString('pt-BR')))} pontos. A cada um a praça do Centro cresce ou as casas mudam: a feira, as árvores, a luz de rua, as bandeiras.${R.levelTiles > 0 && !R.fixedStack && !R.infinite ? ` Cada nível traz +${R.levelTiles} peça, e os que abrem uma era, +${R.eraTiles}.` : ''}</li>
        <li><b>Eras</b>: nos níveis ${list(R.levelScores.flatMap((_, i) => (opensEra(R, i) ? [String(i + 1)] : [])))} a vila muda de era${R.eraTiles > 0 && !R.fixedStack && !R.infinite ? ` e ganha +${R.eraTiles} peças` : ''}. O Centro, no meio da primeira peça, muda de forma, as casas mudam de estilo, e a próxima peça com vila ergue o marco da era.</li>
        ${R.influence ? `<li><b>Influência</b>: cada interação marca as casas em volta da peça dela, com contorno dourado. Uma peça colocada ali ganha pontos por setor do terreno que a construção trabalha (até +8), e o valor cresce com a era.</li>` : ''}
        ${R.blessings ? `<li><b>Escolha da era</b>: a cada era nova a vila escolhe 1 de 2 cartas (teclas <kbd>1</kbd> e <kbd>2</kbd>), como ${blessingName('mill', h.theme)} ou ${blessingName('surveyors', h.theme)}. A carta vale até o fim da partida.</li>` : ''}
        ${wonder ? `<li><b>Maravilha</b>: na última era, a próxima peça com 2 ou mais bordas de vila vira o canteiro da maravilha do tema. Cada peça colocada depois avança uma etapa, e as ${R.wonderStages} etapas rendem +${R.wonderPoints} pontos e +${R.wonderTiles} peças.</li>` : ''}
        <li><b>Peças especiais</b>: ${SPECIAL_KINDS.map((k) => `${SPECIAL_NAME[k]} (${specialRule(k).toLowerCase().replace(/\.$/, '')}; libera com ${UNLOCKS[k].need} ${UNLOCKS[k].label})`).join('; ')}. Liberadas, entram duas vezes em cada partida, menos no Desafio do dia.</li>
        <li><b>Sítios</b>: carimbos no mapa marcam ruínas (pontos), tesouros (peças), relíquias (os dois) e mirantes (mostram as próximas peças). Coloque uma peça em cima para descobrir.</li>
      </ul>`,
      ],
      [
        'controles',
        'Controles',
        `<ul>
        <li>Mouse: clique coloca, botão direito ou <kbd>R</kbd> gira a peça para a direita, apertar a roda gira para a esquerda, segurar o botão direito e rolar a roda gira para os dois lados, arrastar move, rolar a roda dá zoom, roda lateral (nos mouses que têm) gira a peça para os dois lados, <kbd>Q</kbd>/<kbd>E</kbd> giram a câmera, <kbd>C</kbd> enquadra a ilha inteira.</li>
        <li>Clique ou toque em alguém, num rebanho, barco ou carroça: a câmera o acompanha. Arrastar o mapa solta.</li>
        <li>Só o teclado: as setas levam a peça de casa em casa, <kbd>Enter</kbd> a coloca e <kbd>R</kbd> ou <kbd>Espaço</kbd> giram; <kbd>WASD</kbd> (ou <kbd>Shift</kbd> com as setas) move a câmera. Com <kbd>Tab</kbd> o foco passa pelos botões, e aí <kbd>Espaço</kbd> e <kbd>Enter</kbd> os apertam; <kbd>Esc</kbd> devolve o teclado ao tabuleiro.</li>
        <li>Passear na rua: <kbd>G</kbd>, o botão com a figura andando ou dois cliques numa peça. <kbd>WASD</kbd> ou um clique no chão anda, arrastar olha em volta, <kbd>Shift</kbd> corre e <kbd>Esc</kbd> volta ao tabuleiro. Pede a qualidade Alta.</li>
        <li>Inclinar a câmera: arrastar com o botão direito para cima ou para baixo, ou <kbd>PgUp</kbd>/<kbd>PgDn</kbd>; <kbd>Home</kbd> volta ao ângulo padrão.</li>
        <li>O menu ⋯ também enquadra a ilha inteira, no computador e no toque.</li>
        <li>No toque, um dedo arrasta o mapa. Com dois dedos: deslizar de lado ou torcer gira, deslizar para cima ou para baixo inclina, afastar ou juntar muda o zoom.</li>
        <li>Toque: toque num espaço para ver a peça, toque de novo (ou ✓) para colocar. No celular o topo fica com o tema, o desfazer e o menu ⋯, e as missões cabem num botão.</li>
        <li>O botão Aa (no ⋯, no celular) abre o tamanho do texto, as cores para daltônicos e o menos movimento.</li>
        <li>O botão de som alterna entre música e efeitos, só efeitos e mudo.</li>
        <li><kbd>I</kbd> abre o Almanaque. A "Interface mínima" (Acessibilidade, Aa) esconde o brasão do placar e começa com o minimapa fechado.</li>
        <li><kbd>M</kbd> abre ou fecha o minimapa. Um clique ou toque nele leva a câmera até ali. No celular ele começa fechado.</li>
        <li>O botão Câmera tira fotos sem a interface (<kbd>P</kbd>) e grava vídeos de até 2 minutos (<kbd>V</kbd>), salvos em MP4 de até 4K.</li>
      </ul>`,
      ],
      ['dicas', 'Dicas', tipsHelp()],
    ];
    if (R.riverTrade) {
      tabs.splice(1, 2);
      tabs.unshift(['entrepostos', 'Entrepostos', voyageHelp(h.voyageSettings, R.leftoverPoints)]);
      if (tab === 'basico') tab = 'entrepostos';
    }
    const pick = tabs.some(([id]) => id === tab) ? tab : 'basico';
    hud.showModal(`
    <h2 id="modal-title">Retalhos</h2>
    ${tabsHtml(tabs, pick)}
    <div class="row"><button class="primary" type="button" data-act="close">Jogar</button><button class="secondary" type="button" data-act="tips">Rever as dicas</button><button class="secondary" type="button" data-act="almanac">Almanaque</button></div>`);
  }

  /** A aba "Dicas" da ajuda (J3.3): as dicas que já apareceram, para reler, com o texto do tema e do modo de agora. */
  function tipsHelp() {
    const ids = tutorial.seenIds;
    if (!ids.length) return '<p>As dicas aparecem enquanto você joga, uma de cada vez, quando o assunto acontece. As que você já viu ficam guardadas aqui.</p>';
    const items = ids.map((id) => {
      const t = tipText(id, h.theme, h.game.rules);
      return `<li><b>${t.title}</b><span>${t.html}</span></li>`;
    });
    return `<p>As dicas que já apareceram, para reler. As outras chegam quando o assunto acontecer; "Rever as dicas" faz todas voltarem a aparecer no jogo.</p><ul class="tip-list">${items.join('')}</ul>`;
  }

  /** Terra contínua: o que o modo muda, no "Como jogar". */
  function terraHelp(R: Rules) {
    const back = R.terraBackTiles > 0 ? ` Cada mancha fechada${R.terraBackMin > 1 ? ` de ${R.terraBackMin} peças ou mais` : ''} devolve ${R.terraBackTiles} peça${R.terraBackCap > 0 ? ` (no máximo ${R.terraBackCap} por partida)` : ''}.` : '';
    return `<ul class="terra-help">
        <li><b>Manchas</b>: terrenos iguais que se encostam formam uma mancha. Ela paga ao crescer, mais se for gorda e redonda do que se for um fio, e paga <b>de uma vez</b> quando é fechada, isto é, cercada, sem nenhuma borda virada para o vazio. Fechar é o contrário de casar: cerque a mancha com outros terrenos.${back} O fantasma desenha no chão o contorno da mancha a que a peça se junta; as bordas dela que ainda dão para o vazio pulsam devagar (é o que falta para fechar); se a jogada fecha, o contorno vira um laço dourado e a etiqueta diz "fecha".</li>
        <li><b>Perfeito e cerco</b>: valem quando todas as emendas têm continuidade alta (${R.perfectBonus} e ${R.closedBonus} pontos, o cerco devolve ${R.closedTiles} peça).</li>
        <li><b>Água</b>: o rio nasce numa nascente acima do nível do mar e só desce. Cada peça de água corrente rende ${R.flowPoints}, e o curso que chega ao mar rende ${R.seaPoints} e ${R.seaTiles} peças. A altura é a do terreno do mapa, não da peça.</li>
        <li><b>Umidade</b>: a água (e a mata) que chega faz render as terras que já estavam lá e gostam dela: prado, mata, plantação e vila têm cada um a sua faixa. A peça nova não recebe a própria umidade: quem a recebe é a vizinha, quando a água chega.</li>
        <li>As interações entre terrenos diferentes (${R.synergyPoints} pontos) só contam onde a emenda não paga.</li>
      </ul>`;
  }

  function synergyLegend() {
    const T4 = h.theme.terrainNames;
    const C = shownTheme().terrainColors;
    const row = (a: number, b: number, name: string) => `<span><i style="background:${C[a]}"></i><i style="background:${C[b]}"></i>${T4[a]} + ${T4[b]} = <b>${name}</b></span>`;
    return [row(3, 1, h.theme.synergy.lumber), row(3, 2, h.theme.synergy.mill), row(3, 0, h.theme.synergy.pasture), row(2, 0, h.theme.synergy.apiary)].join('');
  }

  return { showHelp };
}
