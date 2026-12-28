// O placar final (`showGameOver`) e o compartilhar do desafio, tirados do main.ts (ponto 7 da auditoria). O que eles leem da
// partida chega por `GameOverHost`; o que muda a cada partida é lido na hora, por getter.
import { hasLevels } from '../core/levels';
import type { Game } from '../core/game';
import type { Mode } from '../core/modes';
import { dailyRule } from '../core/modes';
import { CHARTS, FREIGHT_CONTRACTS, HARBORS } from '../core/ports';
import type { rivalJob } from '../core/rival';
import { shareText, shareUrl, terrainPoints } from '../core/share';
import { PERIOD_LABEL, type Theme } from '../themes/themes';
import type { Sfx } from '../audio';
import { EMBLEM_SVG } from './frames';
import type { Hud } from './hud';
import { timelineSvg, type TurnNote } from './minimap';
import { plural, pluralWord } from './plural';
import { quadroForTheme, quadroOn } from './quadroFim';
import { perPiece } from './record';
import { blessingName } from './eraChoice';
import { posterBits, posterMoreBtn, retalhoOn } from './retalho';
import type { Voyage } from './voyage';

/** O que o placar final usa do main.ts. O que muda a cada partida (`game`, `mode`, `theme`, recordes, IA...) é lido na hora. */
export interface GameOverHost {
  readonly hud: Hud;
  readonly sfx: Sfx;
  readonly params: URLSearchParams;
  /** Partida de captura ou de teste (`?auto`, `?stress`...): não grava nem comemora recorde. */
  readonly special: boolean;
  readonly game: Game;
  readonly mode: Mode;
  readonly theme: Theme;
  readonly rulesTheme: Theme;
  readonly voyageSettings: Voyage;
  readonly moves: readonly unknown[];
  readonly turns: readonly TurnNote[];
  readonly rival: ReturnType<typeof rivalJob> | null;
  readonly rivalDone: boolean;
  readonly best: number;
  readonly bestSeed: number;
  readonly bestAtStart: number;
  readonly ended: boolean;
  readonly undone: number;
  readonly hinted: boolean;
  /** Marca que o placar final já apareceu nesta partida (o botão "Placar final" só vale depois). */
  markOverSeen(): void;
  ensureTurns(): void;
  noteBest(): void;
  startRival(): void;
  rivalText(): string;
  levelName(i: number): string;
  modeLabel(): string;
  shownTheme(): Theme;
  marksLine(): string;
  dailyBlock(): string;
  specialsLine(): string;
}

/** Monta o placar final sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function gameOver(h: GameOverHost) {
  const { hud, sfx, params, special, ensureTurns, noteBest, startRival, rivalText, levelName, modeLabel, shownTheme, marksLine, dailyBlock, specialsLine } = h;

  /** Compartilhar o resultado do desafio: `navigator.share` quando há, área de transferência como reserva. */
  async function shareResult() {
    const top = terrainPoints(h.game.board, h.game.rules).slice(0, 3).map(([t]) => t);
    const base = location.href.split(/[?#]/)[0];
    const text = shareText(h.game.seed, h.game.board.score, top, dailyRule(h.game.seed).name, h.hinted);
    const url = shareUrl(base, h.game.seed);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text, url });
        return;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return; // a pessoa fechou a folha de compartilhar
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      hud.toast('Resultado copiado. É só colar.', 'good');
    } catch {
      hud.toast('Não deu para copiar: o navegador bloqueou a área de transferência.', 'bad');
    }
  }

  function showGameOver(again = false) {
    h.markOverSeen();
    ensureTurns();
    const b = h.game.board;
    noteBest();
    // Partida de teste (?auto, ?stress, ?demo) não grava recorde, então não o comemora.
    const record = !special && b.score > h.bestAtStart && b.score > 0;
    const hasQuests = (h.game.rules.maxQuests > 0 && h.game.rules.questChance > 0) || b.questsCompleted > 0;
    const nSites = b.sites.length;
    startRival();
    const nSyn = Object.values(b.synergyCount).reduce((a, c) => a + c, 0);
    const details = [
      ...(hasLevels(h.game.rules) ? [`Nível ${b.level + 1} da vila, ${levelName(b.level)}`] : []),
      ...(nSites ? [`${b.sites.filter((x) => x.found).length} de ${nSites} ${pluralWord(nSites, 'sítio', 'sítios')}`] : []),
      plural(b.perfects, 'encaixe perfeito', 'encaixes perfeitos'),
      plural(nSyn, 'interação', 'interações'),
      // Com a linha da IA, os pontos por peça vão nela, ao lado dos da IA.
      ...(h.rival ? [] : [`${perPiece(b.score, h.game.placedCount)} pontos por peça`]),
    ].join(', ');
    // Recorde: o anterior quando esta partida o bateu, o vigente quando não; nada sem recorde nem em partida de teste.
    const bestLine = special ? '' :
      record ? h.bestAtStart > 0 ? `Recorde anterior em ${h.mode.name} · ${h.rulesTheme.name}: ${h.bestAtStart.toLocaleString('pt-BR')} ${pluralWord(h.bestAtStart, 'ponto', 'pontos')}.` : `Primeiro recorde em ${h.mode.name} · ${h.rulesTheme.name}.` :
      h.best > 0 ? `Recorde em ${h.mode.name} · ${h.rulesTheme.name}: ${h.best.toLocaleString('pt-BR')} ${pluralWord(h.best, 'ponto', 'pontos')} (semente ${h.bestSeed}).` : '';
    const harborCount = b.ports.filter((p) => p.delivered).length;
    const voyageWon = b.ports.length > 0 && harborCount === b.ports.length;
    const title = h.game.rules.riverTrade ? voyageWon ? 'Viagem concluída!' : 'A pilha acabou' :
      record ? 'Novo recorde!' : h.ended ? 'Partida encerrada' : b.sites.length && !b.sitesLeft() && h.game.rules.endOnSites ? 'Todos os sítios achados!' : 'Pilha vazia';
    const head = `<h2 id="modal-title">${title}</h2>
    <p class="muted">${modeLabel()} · ${h.theme.name} · semente ${h.game.seed}</p>
    <div class="final">
      <div><b data-count="${b.score}">${b.score.toLocaleString('pt-BR')}</b><span>${pluralWord(b.score, 'ponto', 'pontos')}</span></div>
      <div><b>${h.game.placedCount}</b><span>${pluralWord(h.game.placedCount, 'peça', 'peças')}</span></div>
      ${h.game.rules.riverTrade ? `<div><b>${harborCount}/${b.ports.length}</b><span>${pluralWord(harborCount, 'entrega', 'entregas')}</span></div>` : hasQuests ? `<div><b>${b.questsCompleted}</b><span>${pluralWord(b.questsCompleted, 'missão', 'missões')}</span></div>` : ''}
    </div>`;
    const body = `${h.game.rules.riverTrade ? `<p><b>${CHARTS[h.voyageSettings.layout]} · ${FREIGHT_CONTRACTS[h.voyageSettings.freight]}</b></p>
      <ul>${b.ports.map((p) => `<li>${HARBORS[p.id].name} · ${p.delivered ? `entrega concluída, +${p.reward} peças` : p.connectedAt !== undefined ? 'em espera' : 'sem ligação à vila'}</li>`).join('')}</ul>
      ${voyageWon ? `<p>Bônus da pilha: +${h.game.finalSupplyBonus.toLocaleString('pt-BR')} pontos.</p>` : ''}` : ''}
    ${timelineSvg(h.turns, shownTheme().terrainColors, h.theme.ui.accent, h.theme.terrainNames, h.theme.ui.panel)}
    ${h.game.rules.riverTrade ? '' : `<p class="muted">${details}.</p>`}
    ${b.blessings.length ? `<p class="muted">Cartas da vila: ${b.blessings.map((id) => blessingName(id, h.theme)).join(', ')}.</p>` : ''}
    ${bestLine ? `<p class="muted">${bestLine}</p>` : ''}
    ${h.rival ? `<p class="muted" data-rival${h.rivalDone ? '' : ' hidden'}>${rivalText()}</p>` : ''}
    ${marksLine()}
    ${dailyBlock()}
    ${h.ended ? `<p class="muted">Você encerrou esta partida. ${h.mode.undos - h.undone > 0 ? 'O desfazer (<kbd>U</kbd>) a retoma.' : ''}</p>` : ''}
    ${special ? '' : specialsLine()}`;
    const main = `<button class="primary" type="button" data-act="new">Jogar de novo</button>
      <button class="secondary" type="button" data-act="close">Ver a paisagem</button>`;
    const rest = `${h.mode.daily ? `<button class="secondary" type="button" data-act="share">Compartilhar</button>` : `<button class="secondary" type="button" data-act="replay-seed">Repetir a semente</button>`}
      <button class="secondary" type="button" data-act="theme">Trocar tema</button>
      ${special ? '' : `<button class="secondary" type="button" data-act="almanac">Almanaque</button>`}`;
    const extra = `${h.moves.length ? '<button class="secondary" type="button" data-act="film">Gravar o filme da partida</button>' : ''}
      ${special ? '' : '<button class="secondary" type="button" data-act="link">Copiar o link</button>'}
      ${quadroOn(params) && quadroForTheme(h.theme) ? '<button class="secondary" type="button" data-act="quadro">Guardar o quadro</button>' : ''}`;
    if (retalhoOn()) {
      // Cartaz (interface costurada): o mapa à vista, o cartão à direita com o essencial e duas ações; o gráfico, as linhas de
      // detalhe e as outras ações abrem no ⋯ ali mesmo. Nada sai do placar de sempre, só muda de lugar.
      const bits = posterBits({ emblem: EMBLEM_SVG[shownTheme().ui.emblem], seal: record ? 'Novo recorde' : `Nível ${b.level + 1}`, over: `${PERIOD_LABEL[h.theme.period]} · ${levelName(b.level)}`, name: h.theme.name });
      hud.showModal(`${bits.seal}${head}
    <div class="row">${main}${posterMoreBtn()}</div>
    <div id="rt-more" class="rt-more" hidden>
      <div class="row">${rest}${extra}</div>
      ${body}
    </div>`, { outside: bits.caption });
    } else {
      hud.showModal(`
    ${head}
    ${body}
    <div class="row">
      ${main}
      ${rest}
    </div>
    <div class="row">
      ${extra}
    </div>`);
    }
    if (record) hud.modalBody.querySelector('h2')!.classList.add('record');
    // Reaberto pelo botão "Placar final": sem a fanfarra nem a contagem de novo.
    if (again) return;
    sfx.gameOver(record);
    hud.countUp(hud.modalBody.querySelector<HTMLElement>('[data-count]')!, b.score);
  }

  return { showGameOver, shareResult };
}
