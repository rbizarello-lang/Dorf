// O caderno de campo, as marcas pessoais e o Desafio do dia anotados quando a partida acaba (e o que a tela mostra deles), tirados
// do main.ts (ponto 7 da auditoria). O que eles leem da partida chega por `EndNotesHost`; o que muda a cada partida é lido na
// hora, por getter.
import { DEFAULT_RULES } from '../core/board';
import { eraNameOf } from '../themes/progress';
import type { Game } from '../core/game';
import { MODES, dailySeed, type Mode } from '../core/modes';
import { SYN_KINDS } from '../core/synergy';
import type { Theme } from '../themes/themes';
import { cleanDaily, dailyCalendar, dayStreak, noteDaily } from './daily';
import { marcoText, marcosGot, marcosOf, noteMarcos, type FieldFacts, type Fieldbook, type RewardId } from './fieldbook';
import { EMBLEM_NAME } from './frames';
import type { Hud } from './hud';
import { beaten, cleanMarks, headline, markText, marksOf, mergeMarks, type MarkId, type Marks } from './marks';
import { plural, pluralWord } from './plural';
import { secretCount } from './secrets';

/** O que o caderno, as marcas e o desafio usam do main.ts. */
export interface EndNotesHost {
  readonly store: { get(k: string): string | null; set(k: string, v: string | null): void };
  readonly hud: Hud;
  /** Partida de captura ou de teste (`?auto`, `?stress`...): não anota nada. */
  readonly special: boolean;
  readonly game: Game;
  readonly mode: Mode;
  readonly theme: Theme;
  readonly rulesTheme: Theme;
  readonly hinted: boolean;
  readBook(): Fieldbook;
  hasSecrets(t: Theme): boolean;
  foundSecrets(): Set<string>;
}

/** Monta as anotações sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function endNotes(h: EndNotesHost) {
  const { store, hud, special, readBook, hasSecrets, foundSecrets } = h;

  /** O histórico de marcas do modo antes desta partida (J4.2, ver `settleEnd`); null enquanto ela não acabou. */
  let marksBefore: { prev: Marks | undefined } | null = null;
  /** Partida nova: esquece o histórico de antes da anterior. */
  function resetMarks() {
    marksBefore = null;
  }

  /**
   * Marcas pessoais (J4.2) e o dia do desafio (J4.3), anotados quando a partida acaba. `marksBefore` é o
   * histórico do modo antes desta partida: fica o mesmo se ela for retomada pelo desfazer e acabar de novo,
   * para o placar final comparar com as outras partidas e não com ela mesma.
   */
  /** O que a partida mostra ao caderno de campo: tudo do tabuleiro, menos o segredo (que é da paisagem, de qualquer partida). */
  function fieldFacts(): FieldFacts {
    const b = h.game.board, R = h.game.rules;
    return {
      groups: b.largestGroups(),
      lastEra: R.eraScores.length > 1 && b.era >= R.eraScores.length - 1,
      wonder: !!b.wonder && b.wonder.stage >= R.wonderStages,
      synergies: Object.values(b.synergyCount).filter((c) => c > 0).length,
      synergyKinds: SYN_KINDS.length,
      sitesFound: b.sites.filter((x) => x.found).length,
      sitesTotal: b.sites.length,
      secret: secretCount(h.rulesTheme.id, h.rulesTheme.eggs, foundSecrets()).got > 0,
    };
  }
  const fieldNames = (t: Theme) => ({ terrainNames: t.terrainNames, lastEra: eraNameOf(t, DEFAULT_RULES.eraScores.length - 1), wonder: t.wonder?.name });

  /**
   * Anota no caderno os marcos que a partida alcançou (na paisagem das regras dela) e avisa: o marco num aviso comum,
   * o enfeite liberado num cartão que espera o clique. A partida de teste não conta; o desfazer não tira o marco.
   */
  function noteFieldbook() {
    if (special) return;
    const t = h.rulesTheme, has = hasSecrets(t);
    const r = noteMarcos(readBook(), t.id, fieldFacts(), has);
    if (!r.fresh.length) return;
    store.set('caderno', JSON.stringify(r.book));
    const total = marcosOf(has).length, got = marcosGot(r.book, t.id, has).length;
    r.fresh.forEach((id, i) => hud.toast(`Marco do caderno (${got - r.fresh.length + i + 1} de ${total}): ${marcoText(id, fieldNames(t))}`, 'good'));
    for (const rw of r.rewards) hud.notice(rewardNotice(rw, t));
  }
  function rewardNotice(r: RewardId, t: Theme) {
    // O nome do tema vai entre parênteses: "de Egito" e "de Holanda" não concordam com todo nome.
    return r === 'movel' ? `Caderno de campo (${t.name}): o brasão ganhou o móvel ${EMBLEM_NAME[t.ui.emblem]}. Escolha no menu de temas.`
      : r === 'moldura' ? `Caderno de campo (${t.name}): as fotos desta paisagem ganharam moldura. Ligue no modo foto (tecla P).`
      : `Caderno de campo (${t.name}) completo: a cor da casa desta paisagem está no menu de temas.`;
  }

  const marksNow = () => marksOf(h.game.board.largestGroups(), h.game.board.perfects, Object.values(h.game.board.synergyCount).reduce((a, c) => a + c, 0), h.game.board.questsCompleted, h.game.placedCount);
  /** O Entrepostos tem placar próprio (entregas), e a partida de teste não entra no histórico. */
  const marksOn = () => !special && !h.game.rules.riverTrade;
  function settleEnd() {
    if (special) return;
    noteFieldbook();
    if (marksOn()) {
      const all = cleanMarks(store.get('marks'), MODES.map((m) => m.id));
      marksBefore ??= { prev: all[h.mode.id] };
      all[h.mode.id] = mergeMarks(all[h.mode.id], marksNow());
      store.set('marks', JSON.stringify(all));
    }
    if (h.mode.daily) store.set('daily', JSON.stringify(noteDaily(cleanDaily(store.get('daily')), h.game.seed, h.game.board.score, dailySeed())));
  }

  /** A linha das marcas no placar final: as batidas (com o valor de antes), ou as do modo quando nenhuma caiu. */
  function marksLine() {
    if (!marksOn() || !marksBefore) return '';
    const names = h.theme.terrainNames, prev = marksBefore.prev, now = marksNow();
    // Pilha fixa (Partida rápida): toda partida tem as mesmas peças, então o número delas não é marca.
    const skip: MarkId[] = h.game.rules.fixedStack ? ['tiles'] : [];
    const hit = beaten(prev, now, skip).slice(0, 3);
    if (hit.length) return `<p class="marks"><b>${hit.length > 1 ? 'Marcas pessoais batidas' : 'Marca pessoal batida'}:</b> ${hit.map((l) => `${markText(l.id, l.value, names)} <small>(antes ${l.prev.toLocaleString('pt-BR')})</small>`).join(' · ')}.</p>`;
    const show = prev ?? now;
    const ids = headline(show, skip);
    if (!ids.length) return '';
    return `<p class="muted">${prev ? `Suas marcas em ${h.mode.name}` : `Primeiras marcas em ${h.mode.name}`}: ${ids.map((id) => markText(id, show[id], names)).join(' · ')}.</p>`;
  }

  /** Os dias seguidos e os últimos 14 dias do Desafio do dia (placar final e Almanaque). Quebrar a sequência não tira nada, e o texto só conta. */
  function dailyLogHtml(extra = '') {
    const today = dailySeed(), log = cleanDaily(store.get('daily'));
    const streak = dayStreak(log, today);
    const days = dailyCalendar(log, today);
    const cal = days.map((c) => {
      const day = `${String(c.d).padStart(2, '0')}/${String(c.m).padStart(2, '0')}`;
      return `<span class="${c.score !== null ? 'on' : ''}${c.today ? ' today' : ''}" title="${day}${c.score !== null ? ` · ${c.score.toLocaleString('pt-BR')} ${pluralWord(c.score, 'ponto', 'pontos')}` : ' · sem partida'}">${c.d}</span>`;
    }).join('');
    const played = Object.keys(log).length;
    return `<div class="daily-log">
      <p class="muted">${streak > 1 ? `<b>${streak} dias seguidos</b> de desafio. ` : ''}${plural(played, 'dia jogado', 'dias jogados')} ao todo.${extra}</p>
      <div class="cal" role="img" aria-label="Últimos 14 dias: ${days.filter((c) => c.score !== null).length} com partida">${cal}</div>
    </div>`;
  }

  /** Desafio do dia no placar final. */
  function dailyBlock() {
    if (!h.mode.daily || special) return '';
    return dailyLogHtml(h.hinted ? ' Esta partida usou o "Onde encaixa": o texto de compartilhar avisa.' : '');
  }

  /** O que o cartão do Desafio do dia diz em "Nova partida": o placar de hoje e os dias seguidos. */
  function dailyNote() {
    const today = dailySeed(), log = cleanDaily(store.get('daily'));
    const streak = dayStreak(log, today), done = log[today];
    const parts = [...(done !== undefined ? [`Hoje: ${done.toLocaleString('pt-BR')} ${pluralWord(done, 'ponto', 'pontos')}`] : []), ...(streak > 1 ? [`${streak} dias seguidos`] : [])];
    return parts.length ? `<small>${parts.join(' · ')}</small>` : '';
  }

  return { fieldNames, noteFieldbook, resetMarks, settleEnd, marksLine, dailyLogHtml, dailyBlock, dailyNote };
}
