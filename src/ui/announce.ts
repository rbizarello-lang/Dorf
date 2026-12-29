// Os avisos de uma jogada (os sons no pouso, os textos e as etiquetas flutuantes, as dicas e o rótulo das rotas), tirados do main.ts
// (ponto 7 da auditoria). O que eles leem da partida chega por `AnnounceHost`; `game` e `theme` são lidos na hora, por getter.
import type { PlaceResult } from '../core/board';
import type { Game } from '../core/game';
import { isTopLevel } from '../core/levels';
import { DIRS, hexToWorld } from '../core/hex';
import type { RouteHit } from '../core/routes';
import { SEASON_KIND, SEASON_NAME, seasonAt } from '../core/seasons';
import type { SiteKind } from '../core/sites';
import { T } from '../core/tiles';
import { type Note, patchText, placeNotes, stackGrows, tilesSuffix } from './placeNotes';
import type { World } from '../render/world';
import type { Theme } from '../themes/themes';
import type { Sfx } from '../audio';
import { questLabel, type Hud } from './hud';
import { specialName } from './progress';
import type { TipEvent } from './tipText';
import type { TipId } from './tutorial';

/** O que os avisos da jogada usam do main.ts. */
export interface AnnounceHost {
  readonly hud: Hud;
  readonly sfx: Sfx;
  readonly world: World;
  readonly game: Game;
  readonly theme: Theme;
  readonly siteLabel: Record<SiteKind, { name: string; icon: string }>;
  /** Os avisos de interação agendados: a lista é do main.ts, que os cancela na partida nova. */
  readonly synTimers: number[];
  buzz(ms: number): void;
  screenOf(q: number, r: number, y?: number): { x: number; y: number; visible: boolean };
  eraName(i: number): string;
  levelName(i: number): string;
  shownTheme(): Theme;
  offerTip(id: TipId, ev?: TipEvent): void;
}

/** Monta os avisos sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function announcements(h: AnnounceHost) {
  const { hud, sfx, world, siteLabel: SITE_LABEL, synTimers, buzz, screenOf, eraName, levelName, shownTheme, offerTip } = h;

  function routeLabel(rt: RouteHit) {
    const name = rt.kind === 'market' ? 'Mercado' : 'Porto';
    return `${name}: ${rt.d} casas, +${rt.points}${rt.tiles && stackGrows(h.game.rules) ? ' e +1 peça' : ''}`;
  }

  /**
   * Os sons e a vibração de uma jogada, no instante em que a peça toca o chão (`World.onContact`, A3 da direção de arte): o "toc", o
   * terreno, o perfeito, a obra, a era e as descobertas batem com a poeira e as faíscas, e não 0,27 s antes, no clique. A jogada
   * desfeita antes do contato não soa. O texto e os números do HUD seguem no clique (`announce`).
   */
  function placeSounds(res: PlaceResult) {
    buzz(res.perfect ? 12 + 4 * Math.min(6, res.neighbors) : 12);
    sfx.place(res.matches);
    const e = res.placed.edges;
    sfx.land({ water: e.includes(T.Water), forest: e.includes(T.Forest), rail: e.includes(T.Rail) });
    if (res.perfect) sfx.perfect(res.neighbors);
    if (res.deliveries.length) sfx.quest();
    if (res.synergies.length || res.placed.eraMark !== undefined) sfx.hammer(0.3);
    // Peça ganha (produção, cercos e nível da vila): o som de peças empilhando, uma batida por peça. Na pilha fixa (Partida rápida) e na
    // sem fim (Zen) a pilha não muda: o `Board` ainda conta o que o cerco devolveria, mas o `Game` não o põe na pilha.
    const grows = stackGrows(h.game.rules);
    const every = grows ? h.game.rules.synergyTilesEvery : 0;
    const gained = grows ? (every > 0 ? res.produced : 0) + res.closedBack.reduce((a, n) => a + n, 0) + res.levelTiles : 0;
    if (gained > 0) sfx.tileGain(gained);
    for (let i = 0; i < res.questsDone.length; i++) sfx.quest();
    for (let i = 0; i < res.questsFailed.length; i++) sfx.fail();
    if (res.terra?.closedPatches) sfx.discover();
    if (res.water && res.water.seas > 0) sfx.discover();
    if (res.site) sfx.discover();
    // A fanfarra é da era nova e do último nível; os outros têm o som da obra e do achado.
    if (res.eraUp !== null || (res.levelUp !== null && isTopLevel(h.game.rules, res.levelUp))) {
      sfx.eraFanfare(h.game.board.era);
      sfx.hammer(0.45);
    } else if (res.levelUp !== null) {
      sfx.discover();
      sfx.hammer(0.45);
    }
    if (res.wonder?.started) sfx.hammer(0.2);
    else if (res.wonder?.done) sfx.eraFanfare(h.game.board.era);
    else if (res.wonder) sfx.hammer(0.4);
    if (res.special) sfx.special(res.special.kind, h.theme.vehicle === 'steam');
  }

  /** Dicas das primeiras partidas, conforme o que a jogada fez acontecer. */
  function offerTips(res: PlaceResult) {
    const R = h.game.rules;
    if (R.riverTrade) return;
    if (res.perfect) offerTip('perfeito');
    if (res.newQuest) offerTip('missao', { quest: { label: questLabel(res.newQuest, h.theme), reward: stackGrows(h.game.rules) ? h.game.board.questTiles(res.newQuest) : 0 } });
    if (res.synergies.length) offerTip('interacao');
    if (res.terra?.closedPatches) offerTip('mancha', { backTile: !!res.terra.backTiles });
    if (res.site) offerTip('sitio');
    // Sem as cartas da era, quem conta a virada é o cartão do marco (`milestones.ts`), em toda partida.
    if (res.eraUp !== null && R.blessings) offerTip('era');
    if (res.wonder?.started) offerTip('maravilha');
    // Na pilha fixa (Partida rápida) nada devolve peça: a dica ali mentia.
    if (!R.infinite && !R.fixedStack && h.game.stack > 0 && h.game.stack <= 10) offerTip('pilha');
  }

  function announce(res: PlaceResult, fairConnected: boolean) {
    const s = screenOf(res.placed.q, res.placed.r);
    world.placeFx(res);
    offerTips(res);
    if (res.points > 0) {
      hud.floater(s.x, s.y - 10, `+${res.points}`, res.perfect ? 'big' : '');
      hud.bumpScore(res.perfect || res.synergies.length ? 'big' : '');
    }
    if (res.perfect) {
      // R11: a comemoração cresce com as vizinhas (som, brilho e o texto a partir de 4).
      hud.floater(s.x, s.y - 46, res.neighbors >= 4 ? `Perfeito · ${res.neighbors} vizinhas!` : 'Perfeito!', 'big');
    }
    const fair = h.game.board.ports[0];
    const notes: Note[] = placeNotes(res, {
      rules: h.game.rules,
      closedBack: h.game.board.closedBack,
      fairWaits: !!fair && !fairConnected && fair.connectedAt !== undefined && !fair.delivered,
      questLabel: (q) => questLabel(q, h.theme),
      routeLabel, eraName, levelName,
      siteName: (kind) => SITE_LABEL[kind].name,
      specialName: (kind) => specialName(kind, h.theme),
      wonderName: h.theme.wonder?.name ?? 'Maravilha',
    });
    for (const p of res.deliveries) {
      const at = screenOf(p.q, p.r, 0.55);
      if (at.visible) hud.floater(at.x, at.y - 46, `+${p.reward} peças`, 'tiles');
    }
    res.routes.forEach((rt, i) => {
      hud.floater(s.x, s.y - (res.perfect ? 78 : 46) - i * 28, routeLabel(rt), 'route');
    });
    // Interações: um aviso por borda, perto dela. A última leva a produção das construções (quanto falta para a próxima peça).
    const grows = stackGrows(h.game.rules);
    const every = grows ? h.game.rules.synergyTilesEvery : 0;
    const made = every > 0 && res.synergies.length ? ` · produção ${h.game.board.production % every}/${every}` : '';
    res.synergies.forEach((syn, k) => {
      const [dq, dr] = DIRS[syn.edge];
      const a = hexToWorld(res.placed.q, res.placed.r);
      const b = hexToWorld(res.placed.q + dq, res.placed.r + dr);
      const p = world.project((a.x + b.x) / 2, 0.35 + world.heightOf(res.placed.q, res.placed.r), (a.z + b.z) / 2);
      synTimers.push(window.setTimeout(() => {
        hud.floater(p.x, p.y, `${h.theme.synergy[syn.kind]} +${res.synergyGains[k]}${k === res.synergies.length - 1 ? made : ''}`, 'syn');
        sfx.note(7 + k * 2, 0, 0.5, 0.08);
      }, 250 + k * 160));
    });
    if (res.produced > 0 && every > 0) {
      hud.floater(s.x, s.y - (res.perfect ? 78 : 46), `Produção +${res.produced} peça${res.produced > 1 ? 's' : ''}`, 'tiles');
    }
    res.closed.forEach((t, k) => {
      const p = screenOf(t.q, t.r);
      const n = grows ? res.closedBack[k] ?? 0 : 0;
      hud.floater(p.x, p.y - 20, n > 0 ? `+${n} peça${n > 1 ? 's' : ''}` : `Cercada +${h.game.rules.closedBonus}`, n > 0 ? 'tiles' : '');
    });
    if (res.terra?.closedPatches) hud.floater(s.x, s.y - (res.perfect ? 78 : 46), `${patchText(res)}${tilesSuffix(grows ? res.terra.backTiles : 0)}`, 'tiles');
    if (res.levelUp !== null) {
      const el = document.getElementById('era')!;
      el.classList.remove('up');
      void el.offsetWidth;
      el.classList.add('up');
    }
    if (h.game.rules.seasonBonus && h.theme.season === undefined && h.game.rules.seasonLock === undefined && res.placed.index > 1 && (res.placed.index - 1) % 20 === 0) {
      const s = seasonAt(res.placed.index - 1);
      notes.push({ text: `${h.theme.seasonLook?.[s]?.name ?? SEASON_NAME[s]}: ${h.theme.synergy[SEASON_KIND[s]]} rende +3`, kind: 'good' });
    }
    if (notes.length) {
      if (res.points > 0) notes.unshift({ text: `+${res.points}`, kind: 'good' });
      hud.summary(notes);
    }
    hud.renderQuests(h.game.board.quests, shownTheme());
  }

  return { placeSounds, announce, routeLabel };
}
