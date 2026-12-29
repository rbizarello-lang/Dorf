// As linhas do cartão de avisos de uma jogada, a partir do `PlaceResult`. Puro: tests/place-notes.ts joga partidas inteiras, com todas
// as cartas e em todos os modos, e confere que as peças escritas aqui somam as que entraram na pilha.
import { type PlaceResult, type Quest, type Rules } from '../core/board';
import { HARBORS, type Port } from '../core/ports';
import type { RouteHit } from '../core/routes';
import { LOOKOUT_MOVES, SITE_REWARD, type SiteKind } from '../core/sites';
import type { SpecialKind } from '../core/specials';

export interface Note {
  text: string;
  kind?: '' | 'good' | 'bad';
}

/** O que as linhas usam da partida e do tema. */
export interface NoteContext {
  rules: Rules;
  /** Peças que os cercos já devolveram na partida (`Board.closedBack`). */
  closedBack: number;
  /** A Feira acabou de ser ligada e espera a madeira. */
  fairWaits: boolean;
  questLabel(q: Quest): string;
  routeLabel(rt: RouteHit): string;
  eraName(i: number): string;
  levelName(i: number): string;
  siteName(kind: SiteKind): string;
  specialName(kind: SpecialKind): string;
  wonderName: string;
}

/** A pilha cresce com o que a jogada devolve. Na Partida rápida ela é fixa e no Zen não tem fim: ali nenhum aviso promete peça. */
export const stackGrows = (rules: Pick<Rules, 'fixedStack' | 'infinite'>) => !rules.fixedStack && !rules.infinite;

/** " · +3 peças", " · +1 peça" ou nada. */
export const tilesSuffix = (n: number) => (n > 0 ? ` · +${n} peça${n > 1 ? 's' : ''}` : '');

/** O que um sítio rende, com as `tiles` que entram de verdade na pilha (o tesouro só dá peças: onde a pilha não cresce, não rende). */
export const siteText = (kind: SiteKind, tiles: number) => [
  SITE_REWARD[kind].points ? `+${SITE_REWARD[kind].points} pontos` : '',
  tiles > 0 ? `+${tiles} peça${tiles > 1 ? 's' : ''}` : '',
  kind === 'lookout' ? `próximas peças à vista por ${LOOKOUT_MOVES} jogadas` : '',
].filter(Boolean).join(' · ') || 'a pilha deste modo não recebe peças';

export function placeNotes(res: PlaceResult, c: NoteContext): Note[] {
  const R = c.rules, grows = stackGrows(R);
  const back = (n: number) => tilesSuffix(grows ? n : 0);
  const notes: Note[] = [];
  const good = (text: string) => notes.push({ text, kind: 'good' });
  for (const p of res.deliveries as readonly Port[]) good(`${HARBORS[p.id].name}: frete pago${back(p.reward ?? 0)}`);
  if (c.fairWaits) notes.push({ text: 'A Feira está ligada e espera a madeira da Serraria.' });
  if (R.riverTrade && res.leftoverBonus) good(`Três entregas · +${res.leftoverBonus} pontos pelas peças da pilha`);
  for (const rt of res.routes) good(c.routeLabel(rt));
  if (grows && res.produced > 0) good(`As construções produziram${back(res.produced)}`);
  if (res.placed.eraMark !== undefined) good(`Marco da era: ${c.eraName(res.placed.eraMark)}`);
  // O teto de peças dos cercos acabou de ser alcançado: avisa uma vez, para a falta da peça não parecer erro.
  if (grows && R.closedCap > 0 && res.closedBack.some((n) => n > 0) && c.closedBack >= R.closedCap) {
    notes.push({ text: `Os cercos já devolveram ${R.closedCap} peças nesta partida: daqui em diante rendem só os pontos` });
  }
  res.questsDone.forEach((q, i) => good(`Missão cumprida: ${c.questLabel(q)}${back(res.questTiles[i])}`));
  for (const q of res.questsFailed) notes.push({ text: `Missão perdida: ${c.questLabel(q)} (passou de ${q.target})`, kind: 'bad' });
  if (res.newQuest) notes.push({ text: `Nova missão: ${c.questLabel(res.newQuest)}` });
  // Terra contínua: fechar a mancha (cercada, sem borda aberta) paga de uma vez e devolve peça.
  if (res.terra?.closedPatches) good(`${patchText(res)}${back(res.terra.backTiles)}`);
  if (res.water?.hidden) good(`Nascente escondida achada · +${R.hiddenSpringPoints}`);
  else if (res.water?.spring) good('Nascente: a água começa a correr');
  if (res.water && res.water.seas > 0) good(`A água chegou ao mar · +${R.seaPoints * res.water.seas}${back(R.seaTiles * res.water.seas)}`);
  if (res.site) good(`${c.siteName(res.site.kind)}: ${siteText(res.site.kind, grows ? res.siteTiles : 0)}`);
  if (res.levelUp !== null) good(`Nível ${res.levelUp + 1} da vila: ${c.levelName(res.levelUp)}${back(R.eraTiles * res.erasUp + res.levelTiles)}`);
  if (res.wonder?.started) good(`Canteiro: ${c.wonderName} (${R.wonderStages} etapas)`);
  else if (res.wonder?.done) good(`${c.wonderName} pronta: +${R.wonderPoints}${back(R.wonderTiles)}`);
  if (res.special) {
    const { kind, points } = res.special, tiles = back(res.special.tiles);
    good(`${c.specialName(kind)}${points ? `: +${points}` : tiles ? '' : ': nada por perto que renda'}${tiles}`);
  }
  if (res.leftoverBonus && !R.riverTrade) good(`Sítios completos: +${res.leftoverBonus} pelas peças que sobraram`);
  return notes;
}

/** "Mancha fechada +80" ou "Manchas fechadas (2) +80": o cartão e a etiqueta sobre a peça. */
export function patchText(res: PlaceResult) {
  const t = res.terra!;
  return `${t.closedPatches > 1 ? `Manchas fechadas (${t.closedPatches})` : 'Mancha fechada'} +${t.closePoints}`;
}
