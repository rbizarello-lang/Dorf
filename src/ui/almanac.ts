// O Almanaque (tecla `I`, menu ⋯, fim da partida) e as abas da ajuda, tirados do main.ts (ponto 7 da auditoria). O que eles leem da
// partida chega por `AlmanacHost`; o que muda a cada partida (tema, partida, sessão) é lido na hora, por getter.
import type { Game } from '../core/game';
import { MODES, type ModeId } from '../core/modes';
import { CHARTS, FREIGHT_CONTRACTS } from '../core/ports';
import type { SiteKind } from '../core/sites';
import { SPECIAL_KINDS, type SpecialKind } from '../core/specials';
import type { World } from '../render/world';
import { THEMES, themeById, type Theme } from '../themes/themes';
import { cleanDaily } from './daily';
import { REWARD_IDS, REWARD_NAME, marcoText, marcosGot, marcosOf, rewardNeed, type Fieldbook } from './fieldbook';
import { EMBLEM_NAME } from './frames';
import type { Hud } from './hud';
import { MARK_IDS, MARK_MIN, cleanMarks, markText } from './marks';
import { MONUMENT_KINDS, MONUMENT_NAME, SPECIAL_NAME, type Progress } from './progress';
import { parseBest } from './record';
import { secretCount, secretRows } from './secrets';
import type { Voyage } from './voyage';

/** O que o Almanaque usa do main.ts. */
export interface AlmanacHost {
  readonly store: { get(k: string): string | null };
  readonly hud: Hud;
  readonly world: World;
  readonly progress: Progress;
  /** Partida de captura ou de teste (`?auto`, `?stress`...): o caderno não conta a partida em curso. */
  readonly special: boolean;
  readonly theme: Theme;
  readonly rulesTheme: Theme;
  readonly game: Game;
  readonly sessionId: string;
  readonly eraNames: readonly string[];
  readonly siteLabel: Record<SiteKind, { name: string; icon: string }>;
  bestKey(id: ModeId, themeId: string, voyage?: Voyage): string;
  readBook(): Fieldbook;
  /** O nome da cena da paisagem (`ui/scenes.ts`), ou null, e as paisagens cuja cena já foi vista. */
  sceneOf(t: Theme): string | null;
  readScenes(): readonly string[];
  hasSecrets(t: Theme): boolean;
  fieldNames(t: Theme): Parameters<typeof marcoText>[1];
  specialRule(k: SpecialKind): string;
  foundSecrets(): Set<string>;
  dailyLogHtml(extra?: string): string;
}

/** Monta o Almanaque sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function almanac(h: AlmanacHost) {
  const { store, hud, world, progress, special, eraNames: ERA_NAMES, siteLabel: SITE_LABEL, bestKey, readBook, sceneOf, readScenes, hasSecrets, fieldNames, specialRule, foundSecrets, dailyLogHtml } = h;

  /** O maior recorde de um modo num tema (o Entrepostos guarda um por carta e frete: vale o maior). */
  function modeBest(id: ModeId, themeId: string) {
    const keys: string[] = [];
    if (id !== 'entrepostos') keys.push(bestKey(id, themeId));
    else {
      for (const layout of Object.keys(CHARTS) as Voyage['layout'][]) {
        for (const freight of Object.keys(FREIGHT_CONTRACTS) as Voyage['freight'][]) keys.push(bestKey(id, themeId, { layout, freight }));
      }
    }
    return keys.reduce((top, key) => Math.max(top, parseBest(store.get(key))?.score ?? 0), 0);
  }

  /** Maior recorde do tema entre os modos (cada modo guarda o seu). */
  const themeBest = (id: string) => MODES.reduce((top, m) => Math.max(top, modeBest(m.id, id)), 0);

  /** As abas do Almanaque (J4.6), na ordem em que aparecem. */
  const ALMANAC_TABS = [
    ['paisagens', 'Paisagens'],
    ['caderno', 'Caderno'],
    ['segredos', 'Segredos'],
    ['recordes', 'Recordes'],
    ['copia', 'Cópia'],
  ] as const;
  type AlmanacTab = (typeof ALMANAC_TABS)[number][0];

  /**
   * Almanaque (tecla `I`, menu ⋯, fim da partida): o que já se fez em todas as partidas, lido do que o navegador guarda.
   * Cinco abas no lugar da lista comprida: as paisagens jogadas, o caderno do que já se liberou, os segredos (com pista
   * para os que faltam), os recordes e marcas por modo e a cópia de segurança.
   */
  function showAlmanac(tab: string = 'paisagens') {
    const html: Record<AlmanacTab, string> = {
      paisagens: almanacThemes(),
      caderno: almanacNotebook(),
      segredos: almanacSecrets(),
      recordes: almanacRecords(),
      copia: `<p class="muted">O progresso fica só neste navegador. Exporte para um arquivo como cópia de segurança ou para levar a outro aparelho.</p>
    <div class="row"><button class="secondary" type="button" data-act="export-progress">Exportar progresso</button><button class="secondary" type="button" data-act="import">Importar progresso</button></div>`,
    };
    const pick = ALMANAC_TABS.some(([id]) => id === tab) ? tab : 'paisagens';
    hud.showModal(`
    <h2 id="modal-title">Almanaque</h2>
    ${tabsHtml(ALMANAC_TABS.map(([id, name]) => [id, name, html[id]]), pick)}
    <div class="row"><button class="primary" type="button" data-act="close">Jogar</button><button class="secondary" type="button" data-act="help">Como jogar</button></div>`);
  }

  /**
   * Abas da ajuda e do Almanaque no padrão de abas do ARIA: a aba escolhida é a única no Tab (as outras
   * com `tabindex` -1, as setas andam entre elas; `hud.modal`, abaixo) e cada seção é o painel da sua aba.
   */
  function tabsHtml(list: readonly (readonly [string, string, string])[], pick: string) {
    const tabs = list.map(([id, name]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" data-tab="${id}" aria-selected="${id === pick}" tabindex="${id === pick ? 0 : -1}">${name}</button>`).join('');
    const panels = list.map(([id, , html]) => `<section class="tab" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" data-tab="${id}"${id === pick ? '' : ' hidden'}>${html}</section>`).join('');
    return `<div class="tabs" role="tablist">${tabs}</div>\n    ${panels}`;
  }

  const fmt = (v: number) => v.toLocaleString('pt-BR');

  /** Aba "Paisagens": os totais e, por tema, as partidas, a maior era e o recorde. */
  function almanacThemes() {
    const d = progress.data;
    const t = d.totals;
    const cell = (v: number, label: string) => `<div><b>${fmt(v)}</b><span>${label}</span></div>`;
    const rows = THEMES.map((th) => {
      const r = d.themes[th.id];
      const top = themeBest(th.id);
      if (!r && !top) return `<tr class="locked"><td>${th.name}</td><td colspan="3" class="none">ainda não jogado</td></tr>`;
      const era = (th.eras ?? ERA_NAMES)[r?.era ?? 0] ?? ERA_NAMES[0];
      const wonder = r?.wonder ? ` · ${th.wonder?.name ?? 'maravilha'}` : '';
      return `<tr><td>${th.name}</td><td>${fmt(r?.games ?? 0)}</td><td>${era}${wonder}</td><td>${top ? fmt(top) : '–'}</td></tr>`;
    }).join('');
    return `<p class="muted">Tudo o que você já fez, somado entre as partidas (a atual entra quando acaba).</p>
    <div class="final small">${cell(t.games, 'partidas')}${cell(t.tiles, 'peças')}${cell(t.quests, 'missões')}${cell(t.synergies, 'interações')}${cell(t.perfects, 'perfeitos')}${cell(t.wonders, 'maravilhas')}</div>
    <h3>Temas</h3>
    <table class="almanac"><thead><tr><th>Tema</th><th>Partidas</th><th>Maior era</th><th>Recorde</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  /** Aba "Caderno": o que as partidas já liberaram (peças especiais, monumentos) e os sítios achados, por tipo. */
  /** O caderno de campo no Almanaque: um bloco por paisagem (a da partida primeiro e aberta), com os marcos e os enfeites. */
  function fieldbookHtml() {
    const book = readBook(), seen = readScenes();
    const cur = themeById(h.rulesTheme.id);
    const blocks = [cur, ...THEMES.filter((t) => t.id !== cur.id)].map((t) => {
      const has = hasSecrets(t), all = marcosOf(has), got = marcosGot(book, t.id, has), names = fieldNames(t);
      const marcos = all.map((id) => `<li class="${got.includes(id) ? 'done' : 'locked'}"><b>${got.includes(id) ? '✓' : '○'}</b> ${marcoText(id, names)}</li>`).join('');
      const rewards = REWARD_IDS.map((r) => {
        const need = rewardNeed(r, all.length), on = got.length >= need;
        const what = r === 'movel' ? `${REWARD_NAME[r]} ${EMBLEM_NAME[t.ui.emblem]}` : REWARD_NAME[r];
        return `<span class="${on ? 'done' : 'locked'}">${on ? '✓' : `${need === all.length ? 'todos os' : need} ${need === 1 ? 'marco' : 'marcos'}:`} ${what}</span>`;
      }).join(' · ');
      const name = sceneOf(t), on = seen.includes(t.id);
      const scene = name ? `<p class="fieldbook-rewards"><span class="${on ? 'done' : 'locked'}">${on ? '✓' : '○'} Cena da paisagem: ${on ? name : 'ainda não vista'}</span></p>` : '';
      return `<details class="almanac-theme"${t.id === cur.id ? ' open' : ''}><summary><b>${t.name}</b> <span class="muted">${got.length} de ${all.length}</span></summary><ul class="almanac-specials">${marcos}</ul><p class="fieldbook-rewards">${rewards}</p>${scene}</details>`;
    });
    return `<div class="almanac-secrets fieldbook">${blocks.join('')}</div>`;
  }

  function almanacNotebook() {
    const d = progress.data;
    const left = new Map(progress.pending(special ? null : h.game.board, h.sessionId).map((p) => [p.kind, p]));
    const specials = SPECIAL_KINDS.map((k) => {
      const p = left.get(k);
      return p
        ? `<li class="locked"><b>${SPECIAL_NAME[k]}</b>: presa, ${p.have} de ${p.need} ${p.label}.</li>`
        : `<li><b>${SPECIAL_NAME[k]}</b>: liberada, colocada ${fmt(d.specialsPlaced[k])} ${d.specialsPlaced[k] === 1 ? 'vez' : 'vezes'}. ${specialRule(k)}</li>`;
    }).join('');
    const sites = (Object.keys(SITE_LABEL) as SiteKind[]).map((k) => `<span><i>${SITE_LABEL[k].icon}</i>${SITE_LABEL[k].name} <b>${fmt(d.siteKinds[k])}</b></span>`).join('');
    return `<p class="muted">O que as suas partidas já liberaram. O que está preso diz quanto falta.</p>
    <h3>Caderno de campo</h3>
    <p class="muted">Marcos de cada paisagem, alcançados numa partida só. Eles liberam enfeites dela: um móvel para o brasão, a moldura da foto e uma cor da casa.</p>
    ${fieldbookHtml()}
    <h3>Peças especiais</h3>
    <ul class="almanac-specials">${specials}</ul>
    <h3>Monumentos da praça</h3>
    <ul class="almanac-specials">${MONUMENT_KINDS.map((k) => {
        const on = d.monuments.includes(k);
        const how = k === 'log' ? '10 serrarias numa partida' : k === 'statue' ? 'a primeira maravilha' : '20 relíquias no total';
        return on ? `<li><b>${MONUMENT_NAME[k]}</b>: na praça do Centro.</li>` : `<li class="locked"><b>${MONUMENT_NAME[k]}</b>: preso, ${how}.</li>`;
      }).join('')}</ul>
    <h3>Sítios descobertos</h3>
    <div class="legend sites">${sites}</div>`;
  }

  /**
   * Aba "Segredos" (J5.1): por tema, o achado com o contexto e o que falta como "?" com uma pista (`secretHint`).
   * O tema da partida vem primeiro, e o segredo que está no mapa desta partida ganha "ver no mapa".
   */
  function almanacSecrets() {
    const found = foundSecrets();
    const items = [h.theme, ...THEMES.filter((th) => th.id !== h.theme.id)].flatMap((th) => {
      const eggs = th.eggs ?? [];
      if (!eggs.length) return [];
      const { got, total } = secretCount(th.id, eggs, found);
      const list = secretRows(th.id, eggs, found, th.terrainNames).map((row) => {
        if (!row.found) return `<li class="locked"><b>?</b> ${row.text}</li>`;
        const at = th.id === h.theme.id ? world.eggSpot(row.id) : null;
        const go = at ? ` <button class="inline" type="button" data-act="secret-go" data-q="${at.q}" data-r="${at.r}">ver no mapa</button>` : '';
        return `<li><b>${row.name}</b>: ${row.text}${go}</li>`;
      }).join('');
      // Só o tema da partida abre: os outros mostram a conta e abrem com um clique, para a aba não virar outra lista comprida.
      return [`<details class="almanac-theme"${th.id === h.theme.id ? ' open' : ''}><summary><b>${th.name}</b> <span class="muted">${got} de ${total}</span></summary><ul class="almanac-specials">${list}</ul></details>`];
    });
    return `<p class="muted">Cada paisagem guarda alguns segredos, que aparecem enquanto você joga. O que ainda falta fica com uma pista.</p>
    <div class="almanac-secrets">${items.join('')}</div>`;
  }

  /** Aba "Recordes": por modo, o recorde em cada paisagem e as marcas pessoais (J4.2); embaixo, os dias do Desafio do dia (J4.3). */
  function almanacRecords() {
    const marks = cleanMarks(store.get('marks'), MODES.map((m) => m.id));
    const rows = MODES.flatMap((m) => {
      const bests = THEMES.map((th) => ({ name: th.name, score: modeBest(m.id, th.id) })).filter((b) => b.score > 0).sort((a, b) => b.score - a.score);
      const mk = marks[m.id];
      const ids = mk ? MARK_IDS.filter((id) => mk[id] >= (id[0] === 'g' ? MARK_MIN : 1) && id !== 'g4' && id !== 'g5' && !(id === 'tiles' && m.rules.fixedStack)) : [];
      if (!bests.length && !ids.length) return [];
      const top = bests[0];
      const others = bests.slice(1).map((b) => `${b.name} ${fmt(b.score)}`).join(' · ');
      return [`<li><b>${m.name}</b>${top ? `<span>Recorde: <b>${fmt(top.score)}</b> em ${top.name}${others ? ` <small>(${others})</small>` : ''}</span>` : ''}${ids.length ? `<span class="muted">Marcas: ${ids.map((id) => markText(id, mk[id], h.theme.terrainNames)).join(' · ')}</span>` : ''}</li>`];
    });
    const log = cleanDaily(store.get('daily'));
    const daily = Object.keys(log).length ? `<h3>Desafio do dia</h3>${dailyLogHtml()}` : '';
    if (!rows.length && !daily) return '<p class="muted">Os recordes e as marcas de cada modo aparecem aqui depois da primeira partida acabada.</p>';
    return `<p class="muted">O melhor de cada modo. As marcas contam a maior de todas as partidas do modo, em qualquer paisagem.</p>
    <ul class="almanac-records">${rows.join('')}</ul>${daily}`;
  }

  return { showAlmanac, tabsHtml };
}
