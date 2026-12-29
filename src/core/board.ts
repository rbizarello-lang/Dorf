import { BLESSING, SYN_BLESSING, type BlessingId } from './blessings';
import { DIRS, hexDistance, hkey, opposite } from './hex';
import { hasLevels, opensEra } from './levels';
import { riverPath, voyage, type ChartId, type FreightContractId, type Port } from './ports';
import { LOOKOUT_MOVES, SITE_REWARD, type Site, type SiteKind } from './sites';
import { SPECIALS, type SpecialKind } from './specials';
import { SEASON_BONUS, SEASON_KIND, seasonAt } from './seasons';
import { INFLUENCE, INFLUENCE_CAP, SYN_KINDS, type SynHit, type SynKind, synergyOf } from './synergy';
import { payRoutes, type RouteHit, type RoutePost } from './routes';
import { STARTER_PROFILE, heightFit, tileProfile, worldHeights } from './relief';
import { PatchCache, TERRA, patchViews, continuity, fitPoints, moistAffected, moistureAt, rotComp, seamPoints, smearComp, tileMix, type Comp, type PatchField, type PatchView, type TerraView } from './terra';
import { hiddenSpringAt, isSpring, springEligible, springRevealed, waterState, type SpringSite, type WaterState, type WaterTile } from './water';
import { LAND, T, isStrict, rotateEdges, type QuestKind, type QuestSpec, type TileDef } from './tiles';

export interface Rules {
  startTiles: number;
  matchPoints: number;
  perfectBonus: number;
  /** Bônus ao cercar uma peça com 6 vizinhos, todos encaixados. */
  closedBonus: number;
  closedTiles: number;
  /**
   * Teto de peças que os cercos devolvem por partida, com a carta Mestres de obras (0 = sem teto). O cerco segue pagando os pontos.
   * Sem ele, num tabuleiro compacto o guloso cerca uma peça a cada duas jogadas e, com a carta (2 peças por cerco), a pilha não acabava.
   */
  closedCap: number;
  questChance: number;
  maxQuests: number;
  /** Pontos por borda de interação (bordas diferentes que "conversam"). */
  synergyPoints: number;
  /** Pontuação que abre cada era da vila (a primeira é 0). Uma só entrada = sem eras. */
  eraScores: number[];
  /** Peças ganhas a cada era nova. */
  eraTiles: number;
  /**
   * Pontuação que abre cada nível da vila (a primeira é 0; `src/core/levels.ts`). As pontuações de `eraScores` estão entre elas: a era é um
   * nível que também troca o Centro, dá carta e mais peças. Os outros níveis mudam a vila e dão `levelTiles`.
   */
  levelScores: number[];
  /** Peças ganhas a cada nível que não abre era (escolha do Roger, 28/12/2026; medida em docs/propostas/niveis/PROPOSTA.md). */
  levelTiles: number;
  /** Bônus do tema: pontos extras por borda encaixada de um terreno. */
  matchBonus: Partial<Record<T, number>>;
  /** Bônus do tema: pontos extras por interação de um tipo. */
  synergyBonus: Partial<Record<SynKind, number>>;
  /** +3 na interação da estação (primavera colmeias, verão moinho, outono serraria, inverno pasto). */
  seasonBonus: boolean;
  /** Trava a estação da pontuação (0 primavera … 3 inverno). O desafio do dia ignora as regras do tema. */
  seasonLock?: 0 | 1 | 2 | 3;
  /** Quantos sítios escondidos o mapa tem. */
  sites: number;
  /** Escala dos anéis onde os sítios aparecem (1 = padrão; 0,5 = metade da distância ao Centro). */
  siteScale: number;
  /** Modo zen: a pilha nunca acaba. */
  infinite: boolean;
  /** Pilha fixa: nenhuma jogada devolve peças (missão, encaixe, era, sítio, peça especial). Partida rápida. */
  fixedStack: boolean;
  /** A partida acaba quando todos os sítios forem achados (cada peça que sobrou vale `leftoverPoints`). */
  endOnSites: boolean;
  leftoverPoints: number;
  /**
   * Maravilha na última era: a próxima peça com 2+ bordas de vila vira o canteiro, e cada
   * peça colocada depois avança uma etapa. 0 = sem maravilha.
   */
  wonderStages: number;
  /** Escolha de 1 entre 2 cartas a cada era nova (src/core/blessings.ts). */
  blessings: boolean;
  /** Influência das construções: peça nova perto de uma interação ganha pontos (src/core/synergy.ts). */
  influence: boolean;
  /** Pontos e peças ao completar a maravilha. */
  wonderPoints: number;
  wonderTiles: number;
  /** Chance de a peça sair com rio (o resto do sorteio não muda se o valor for o de sempre, 0,17). */
  waterChance: number;
  /** Chance de a peça sair com trilho, somada à da água (0,09 de sempre; 0,20 no modo Estrada Real). */
  railChance: number;
  /** Rotas de comércio: mercados e portos da mesma rede rendem pela distância (src/core/routes.ts). */
  routes: boolean;
  /** Entrepostos: ligue três cais à vila pelo rio e cumpra o frete escolhido. */
  riverTrade: boolean;
  layout: ChartId;
  freight: FreightContractId;
  /** Peças por missão: grupo (mais 1 a cada 6 peças pedidas), grupo exato, fechar, contagem (perfeitos, interações). */
  groupQuestTiles: number;
  exactQuestTiles: number;
  closeQuestTiles: number;
  countQuestTiles: number;
  /** Modo Relevo: cada peça traz alturas por borda (src/core/relief.ts) e a altura entra no encaixe (1 degrau vale, 2 não). */
  relief: boolean;
  /** Relevo: pontos por borda com degrau de 1 nível entre terras (o mirante) e a mais por degrau de rio (a cachoeira). */
  stepPoints: number;
  fallPoints: number;
  /** Relevo, águas que descem (src/core/water.ts): nascentes nas peças de rio acima do nível 0; pontos por peça de água corrente, no mar e peças que o mar traz. */
  springs: boolean;
  flowPoints: number;
  seaPoints: number;
  seaTiles: number;
  /** Nascentes escondidas no mapa (src/core/water.ts) e os pontos de quem acha uma com uma peça de rio. */
  hiddenSprings: number;
  hiddenSpringPoints: number;
  /**
   * Terra contínua (src/core/terra.ts): a emenda paga pela continuidade do campo (`matchPoints` é a da emenda perfeita), a mancha de terra
   * paga ao crescer e ao ser fechada, a umidade chega às terras que esperavam a água. Vale em cima do modo Relevo (`relief`): altura por peça e águas que descem são as dele.
   */
  terra: boolean;
  /** Terra: área mínima (em peças) da mancha cujo fechamento devolve peça, peças devolvidas por mancha fechada e teto de peças devolvidas por partida (0 = sem teto). */
  terraBackMin: number;
  terraBackTiles: number;
  terraBackCap: number;
  /** Terra: teto do prêmio de fechamento de UMA mancha, em pontos (0 = sem teto): segura a cauda alta das manchas grandes. */
  terraCloseCap: number;
  /**
   * Regras v15 (docs/propostas/regras/PLANO.md). A missão de encaixes perfeitos só conta os de N ou mais vizinhas (0 = todos):
   * o perfeito de 2 vizinhas é a jogada comum, e a missão se cumpria sozinha em 6 jogadas.
   */
  perfectQuestMin: number;
  /** Peças da missão de grupo: `questTilesBase` + 1 a cada `questTilesPer` peças pedidas A MAIS (0 = a regra de sempre, pelo tamanho do alvo). */
  questTilesPer: number;
  questTilesBase: number;
  /** Missões mais ambiciosas com o tempo: a cada N missões cumpridas, as novas pedem 1 a mais (grupo e contagem). 0 = sempre iguais. */
  questGrowth: number;
  /**
   * As construções produzem: cada interação soma 1 à produção da partida (`Board.production`), e a cada N de produção 1 peça
   * entra na pilha. A carta da era do tipo da construção faz cada uma contar mais (`BLESSING.produce`). 0 = não produzem.
   */
  synergyTilesEvery: number;
  /**
   * Bandeiras (docs/propostas/regras/BANDEIRAS.md; em estudo, desligadas): a missão "N ou mais" cumprida finca uma bandeira no grupo dela, se
   * ele ainda tem borda aberta. Fechar o grupo inteiro paga `flagTiles` peças e `flagPoints` pontos por peça do grupo. É opcional: não ocupa
   * vaga de missão, não falha e não tem prazo.
   */
  flags: boolean;
  flagTiles: number;
  flagPoints: number;
  /** Hipótese H1 (BANDEIRAS-2.md): a missão "feche o grupo" vira peça com bandeira, que a finca ao pousar e não conta nas vagas de missão. */
  flagPiece: boolean;
  /** Hipótese H3 (BANDEIRAS-2.md): cada virada de era finca uma bandeira no maior grupo aberto de mata, plantação ou vila que ainda não tem uma. */
  flagEras: boolean;
}

export const DEFAULT_RULES: Rules = {
  startTiles: 50,
  matchPoints: 10,
  perfectBonus: 20,
  closedBonus: 30,
  closedTiles: 1,
  closedCap: 60,
  questChance: 0.32,
  maxQuests: 4,
  synergyPoints: 5,
  eraScores: [0, 500, 1500, 3000],
  eraTiles: 3,
  levelScores: [0, 200, 500, 900, 1500, 2200, 3000, 4000, 5500, 7000],
  levelTiles: 1,
  matchBonus: {},
  synergyBonus: {},
  seasonBonus: true,
  sites: 6,
  siteScale: 1,
  infinite: false,
  fixedStack: false,
  endOnSites: false,
  leftoverPoints: 20,
  blessings: true,
  influence: true,
  wonderStages: 6,
  wonderPoints: 300,
  wonderTiles: 6,
  waterChance: 0.17,
  railChance: 0.09,
  routes: false,
  riverTrade: false,
  layout: 'confluencia',
  freight: 'direto',
  groupQuestTiles: 5,
  exactQuestTiles: 7,
  closeQuestTiles: 6,
  countQuestTiles: 5,
  relief: false,
  stepPoints: 0,
  fallPoints: 0,
  springs: false,
  flowPoints: 0,
  seaPoints: 0,
  seaTiles: 0,
  hiddenSprings: 0,
  hiddenSpringPoints: 0,
  terra: false,
  terraBackMin: 1,
  terraBackTiles: 1,
  terraBackCap: 0,
  terraCloseCap: 0,
  perfectQuestMin: 3,
  questTilesPer: 2,
  questTilesBase: 3,
  questGrowth: 5,
  synergyTilesEvery: 10,
  flags: false,
  flagTiles: 3,
  flagPoints: 10,
  flagPiece: false,
  flagEras: false,
};

const SECTORS = [0, 1, 2, 3, 4, 5];

/** H1 (`Rules.flagPiece`): a missão de fechar desta peça vira bandeira, e por isso não ocupa vaga. */
export const isFlagPiece = (rules: Rules, quest: QuestSpec) => rules.flags && rules.flagPiece && quest.kind === 'close';

export interface Placed {
  q: number;
  r: number;
  key: number;
  def: TileDef;
  rot: number;
  /** Bordas já rotacionadas (posição no mundo). */
  edges: T[];
  index: number;
  closed: boolean;
  /** Interações criadas quando a peça foi colocada (construções nas bordas). */
  synergies: SynHit[];
  /** Era cujo marco foi erguido nesta peça (a primeira peça com vila depois do avanço). */
  eraMark?: number;
  /** Sítio descoberto nesta peça (a peça mostra a ruína, o baú, o relicário ou a torre). */
  site?: SiteKind;
  /** Canteiro da maravilha (o meio da peça fica livre para ela). */
  wonder?: boolean;
  /** Relevo: nível de cada borda (mundo) e do pico no meio; só com `rules.relief`. */
  heights?: number[];
  hill?: number;
  /** Águas que descem: esta peça de rio é uma nascente. */
  spring?: boolean;
  /** A nascente era uma das escondidas no mapa (a peça pousou sobre ela). */
  hiddenSpring?: boolean;
  /** Terra contínua: a composição de terreno de cada borda (mundo), e a umidade que a peça já rendeu. */
  comp?: Comp;
  moist?: number;
}

/** Terra contínua, na prévia de uma peça: continuidade e pontos de cada borda encostada (NaN / 0 sem vizinho) e se a peça é perfeita. */
interface TerraCheck {
  s: number[];
  pay: number[];
  perfect: boolean;
}

/** Terra contínua, o que uma jogada rendeu além das emendas. */
interface TerraResult {
  /** Pontos das emendas (já com o perfeito e as interações fora; só a soma das bordas). */
  seams: number;
  /** Crescimento das manchas (sobre a maior marca) e fechamento (manchas cercadas). */
  growth: number;
  closePoints: number;
  /** Manchas fechadas nesta jogada e peças devolvidas por elas (já com o teto). */
  closedPatches: number;
  backTiles: number;
  /** Umidade levada às peças que já estavam lá. */
  moisture: number;
  /** Os contornos das manchas que esta jogada fechou (calculados na hora de pedir, só para o efeito de pouso; a mancha fechada nunca muda). */
  closedViews: () => PatchView[];
}

export interface Quest {
  id: number;
  kind: QuestKind;
  terrain: T;
  /**
   * group: tamanho pedido; close: bordas abertas quando a missão nasceu;
   * perfect e synergy: quantas vezes.
   */
  target: number;
  exact: boolean;
  anchor: Placed;
  /** Setor do grupo na peça âncora (group e close); -1 nas missões de contagem. */
  sector: number;
  /** group: tamanho atual; close: bordas já fechadas (target − abertas); perfect e synergy: contagem. */
  progress: number;
  state: 'active' | 'done' | 'failed';
  reward: number;
  /** close: bordas do grupo ainda viradas para o vazio. */
  open?: number;
  /** synergy: o tipo de interação pedido. */
  syn?: SynKind;
  /** perfect e synergy: a contagem do tabuleiro quando a missão nasceu. */
  base?: number;
  /** perfect: só contam os encaixes perfeitos com `min` ou mais vizinhas (`Rules.perfectQuestMin`; ausente = todos). */
  min?: number;
  /** Pontos que a missão rendeu ao ser cumprida. */
  points?: number;
}

/** Bandeira fincada no grupo de uma missão cumprida (`Rules.flags`). O grupo é o de (`anchor`, `sector`), como na missão. */
export interface Flag {
  id: number;
  terrain: T;
  anchor: Placed;
  sector: number;
  /** Bordas do grupo ainda viradas para o vazio. */
  open: number;
  /** merged: o grupo se juntou a outro com bandeira mais antiga (um grupo tem uma bandeira só). */
  state: 'active' | 'done' | 'merged';
}

export interface Check {
  valid: boolean;
  occupied: boolean;
  neighbors: number;
  matches: number;
  /** Por borda: 0 sem vizinho, 1 encaixa, 2 não encaixa, 3 conflito (rio/trilho), 4 interação. */
  edgeState: number[];
  /** Relevo, por borda: 0 sem vizinho (ou sem relevo), 1 mesma altura, 2 degrau de 1 nível, 3 alto demais. */
  heightState: number[];
  /** Terra contínua: continuidade, pontos de cada emenda e perfeito. */
  terra?: TerraCheck;
  /** Águas que descem: o que a peça traria à água (pontos, se corre ou fica parada, se o curso chega ao mar); só com `rules.springs` e água na peça. */
  water?: { gain: number; flows: boolean; sea: boolean; spring: boolean; hidden: boolean };
  /** Relevo: bordas com degrau (mirante) e, dessas, as de rio (cachoeira). */
  steps: number;
  falls: number;
  synergies: SynHit[];
  /** Sítio ainda escondido nesta posição (a prévia mostra a recompensa). */
  site: Site | null;
  /** Era cujo marco esta peça ergueria (o fantasma já mostra), ou null. */
  eraMark: number | null;
  /** Esta peça viraria o canteiro da maravilha (o fantasma já mostra o meio livre). */
  wonder: boolean;
  /** Influência das construções vizinhas: pontos (já com o teto) e quanto cada tipo deu. */
  influence: { points: number; kinds: { kind: SynKind; points: number }[] };
}

export interface PlaceResult {
  placed: Placed;
  points: number;
  matches: number;
  neighbors: number;
  /** Relevo: degraus e cachoeiras desta jogada. */
  steps?: number;
  falls?: number;
  /** Terra contínua: o que a jogada rendeu além das emendas. */
  terra?: TerraResult;
  /** Águas que descem: pontos da água corrente desta jogada, nascente nova, peças com água corrente a mais e chegadas ao mar. */
  water?: { points: number; flowing: number; seas: number; spring: boolean; hidden: boolean };
  perfect: boolean;
  closed: Placed[];
  /** Peças que cada cerco de `closed` devolveu (0 depois do teto `Rules.closedCap`; já contadas em `tilesGained`). */
  closedBack: number[];
  synergies: SynHit[];
  /** Pontos de cada interação de `synergies`, com a estação, a carta da era e o bônus da regra (já contados em `points`). */
  synergyGains: number[];
  tilesGained: number;
  questsDone: Quest[];
  /** Peças que cada missão de `questsDone` pagou, com a carta Peregrinos (já contadas em `tilesGained`). */
  questTiles: number[];
  questsFailed: Quest[];
  newQuest: Quest | null;
  /** Sítio descoberto nesta jogada. */
  site: Site | null;
  /** Peças que o sítio pagou, com a carta Cartógrafos (já contadas em `tilesGained`). */
  siteTiles: number;
  /** Era alcançada nesta jogada (índice a partir de 0), ou null. */
  eraUp: number | null;
  /** Nível a que a vila chegou nesta jogada, ou null (a jogada que abre uma era também sobe de nível). */
  levelUp: number | null;
  /** Quantas eras esta jogada abriu (cada uma traz `Rules.eraTiles` peças). */
  erasUp: number;
  /** Peças dos níveis abertos nesta jogada, fora as das eras (já contadas em `tilesGained`). */
  levelTiles: number;
  /** Maravilha: começou nesta peça (etapa 0), avançou ou ficou pronta nesta jogada; null se nada mudou. */
  wonder: { stage: number; started: boolean; done: boolean } | null;
  /** Exploradores: pontos pelas peças que sobraram quando o último sítio foi achado. */
  leftoverBonus?: number;
  /** Cais pagos nesta jogada, na ordem das entregas. */
  deliveries: Port[];
  /** Peça especial colocada: quantas peças à volta contaram, pontos e peças ganhos. */
  special: { kind: SpecialKind; count: number; points: number; tiles: number } | null;
  /** Influência das construções vizinhas que esta peça aproveitou. */
  influence: Check['influence'];
  /** As construções produzem: peças que a produção devolveu nesta jogada (já contadas em `tilesGained`). */
  produced: number;
  /** Bandeiras (`Rules.flags`): fincadas e fechadas nesta jogada, com o que as fechadas pagaram (já em `points` e `tilesGained`). */
  flagsBorn: Flag[];
  flagsDone: Flag[];
  flagPoints: number;
  flagTiles: number;
  /** Rotas pagas nesta jogada (modo Estrada Real). Vazio no clássico. */
  routes: RouteHit[];
}

export class Board {
  ports: Port[] = [];
  readonly tiles = new Map<number, Placed>();
  readonly list: Placed[] = [];
  readonly frontier = new Set<number>();
  readonly quests: Quest[] = [];
  /** Bandeiras da partida, na ordem em que nasceram (`rules.flags`; vazio com a regra desligada). */
  readonly flags: Flag[] = [];
  score = 0;
  perfects = 0;
  /** Encaixes perfeitos que contam para a missão (com `perfectQuestMin`, só os de N ou mais vizinhas). */
  questPerfects = 0;
  questsCompleted = 0;
  readonly synergyCount: Record<SynKind, number> = { lumber: 0, mill: 0, pasture: 0, apiary: 0 };
  /** Produção das construções: 1 por interação, mais o que a carta da era do tipo acrescenta (`rules.synergyTilesEvery`). */
  production = 0;
  /** Era atual da vila (0 = primeira). */
  era = 0;
  /** Nível da vila (de 0 a 9; `levels.ts`): sobe com a pontuação, entre as eras e depois da última. */
  level = 0;
  /** Era cujo marco espera a próxima peça com vila, ou null. */
  markPending: number | null = null;
  /** Sítios do mapa (preenchidos pelo Game a partir da semente). */
  sites: Site[] = [];
  /** Nascentes escondidas do mapa (preenchidas pelo Game a partir da semente; só no modo Relevo com águas que descem). */
  springSites: SpringSite[] = [];
  /** Jogadas restantes em que o mirante mostra as próximas peças. */
  lookout = 0;
  /** Maravilha: peça do canteiro e etapa (pronta quando chega a `rules.wonderStages`). */
  wonder: { tile: Placed; stage: number } | null = null;
  /** Casas vazias sob influência de construções: chave da casa → tipos de interação. */
  readonly influence = new Map<number, Set<SynKind>>();
  /** Cartas escolhidas nas viradas de era (src/core/blessings.ts), na ordem. */
  readonly blessings: BlessingId[] = [];
  /** Pares de rota já pagos (`market:chave:chave`), para não render duas vezes. */
  readonly routesPaid = new Set<string>();
  /** Postos desenhados no pergaminho quando o modo tem rotas. */
  posts: RoutePost[] = [];
  private questSeq = 0;
  /** Terra contínua: maiores marcas das manchas (crescimento e fechamento; o replay as reconstrói) e peças já devolvidas por manchas fechadas. */
  terraBest: PatchField = { patch: 0, closed: 0, closedN: 0, backN: 0 };
  terraBack = 0;
  /** Peças já devolvidas pelos cercos (o teto é `Rules.closedCap`). */
  closedBack = 0;
  /** Terra contínua: manchas mantidas peça a peça (união-busca incremental); a prévia herda a do tabuleiro. */
  patches?: PatchCache;
  // Union-find sobre (peça, setor): refeito a cada jogada, O(n).
  private parent = new Int32Array(0);
  private groupTiles = new Int32Array(0);

  /** `seed` = semente da partida (reservada; a altura sai do perfil da peça). */
  constructor(public rules: Rules, readonly seed = 0) {}

  get(q: number, r: number) {
    return this.tiles.get(hkey(q, r));
  }

  activeQuests() {
    return this.quests.filter((q) => q.state === 'active');
  }

  /** Terra contínua: composição (mundo) de uma peça de mão girada `rot`. O campo suavizado sai só da semente da peça e é guardado por peça. */
  private static smears = new WeakMap<TileDef, Comp>();
  compOf(def: TileDef, rot: number): Comp {
    let base = Board.smears.get(def);
    if (!base) Board.smears.set(def, (base = smearComp(def.edges, def.seed)));
    return rotComp(base, rot);
  }

  /** Alturas (mundo) de uma peça de mão girada `rot`, ou undefined fora do modo Relevo. */
  heightsOf(def: TileDef, rot: number): number[] | undefined {
    return this.rules.relief ? worldHeights(tileProfile(def.edges, def.seed), rot) : undefined;
  }

  /** `check` de uma peça de mão com o giro dado (bordas e alturas juntas). */
  checkDef(q: number, r: number, def: TileDef, rot: number): Check {
    return this.check(q, r, rotateEdges(def.edges, rot), this.heightsOf(def, rot), def, this.rules.terra ? this.compOf(def, rot) : undefined);
  }

  check(q: number, r: number, edges: readonly T[], heights?: readonly number[], def?: TileDef, comp?: Comp): Check {
    const edgeState = [0, 0, 0, 0, 0, 0];
    const heightState = [0, 0, 0, 0, 0, 0];
    let steps = 0;
    let falls = 0;
    const occupied = this.tiles.has(hkey(q, r));
    let neighbors = 0;
    let matches = 0;
    let conflict = false;
    const synergies: SynHit[] = [];
    // Terra contínua: continuidade e pontos de cada emenda.
    const terra: TerraCheck | undefined = comp ? { s: [NaN, NaN, NaN, NaN, NaN, NaN], pay: [0, 0, 0, 0, 0, 0], perfect: true } : undefined;
    for (let i = 0; i < 6; i++) {
      const n = this.get(q + DIRS[i][0], r + DIRS[i][1]);
      if (!n) continue;
      neighbors++;
      const a = edges[i];
      const b = n.edges[opposite(i)];
      if (heights && n.heights) {
        const hs = heightFit(heights[i], n.heights[opposite(i)], a);
        heightState[i] = hs;
        if (hs === 3) conflict = true;
        else if (hs === 2 && a !== T.Rail && b !== T.Rail) {
          steps++;
          if (a === T.Water && b === T.Water) falls++;
        }
      }
      if (terra && n.comp && !((isStrict(a) || isStrict(b)) && a !== b)) {
        const s = continuity(edges, comp!, i, n.edges, n.comp, opposite(i));
        const pay = seamPoints(s, this.rules.matchPoints);
        terra.s[i] = s;
        terra.pay[i] = pay;
        if (s < TERRA.perfectS) terra.perfect = false;
        if (a === b || pay > 0) {
          matches++;
          edgeState[i] = 1;
        } else {
          const kind = s < TERRA.synOpen ? synergyOf(a, b) : null;
          edgeState[i] = kind ? 4 : 2;
          if (kind) synergies.push({ edge: i, kind });
        }
      } else if (a === b) {
        matches++;
        edgeState[i] = 1;
      } else if (isStrict(a) || isStrict(b)) {
        edgeState[i] = 3;
        conflict = true;
      } else {
        const kind = synergyOf(a, b);
        edgeState[i] = kind ? 4 : 2;
        if (kind) synergies.push({ edge: i, kind });
      }
    }
    if (terra && neighbors < 2) terra.perfect = false;
    const eraMark = this.markPending !== null && edges.includes(T.Village) ? this.markPending : null;
    const R = this.rules;
    const lastEra = R.eraScores.length > 1 && this.era === R.eraScores.length - 1;
    const wonder = !this.wonder && R.wonderStages > 0 && lastEra && eraMark === null && edges.filter((e) => e === T.Village).length >= 2;
    const water = heights && def && this.rules.springs && edges.includes(T.Water) && !occupied ? this.waterIf(q, r, edges, heights[edges.indexOf(T.Water)], def) : undefined;
    const dryPort = this.ports.length > 0 && !edges.includes(T.Water) && this.ports.some((p) => p.q === q && p.r === r);
    return { valid: !occupied && neighbors > 0 && !conflict && !dryPort, occupied, neighbors, matches, edgeState, heightState, terra, steps, falls, water, synergies, site: this.siteAt(q, r), eraMark, wonder, influence: this.influenceAt(q, r, edges) };
  }

  /**
   * Bônus de influência de uma peça com estas bordas em (q, r). Só conta quantos setores de
   * cada terreno a peça tem, então não depende do giro (o mapa mostra as casas que rendem).
   */
  influenceAt(q: number, r: number, edges: readonly T[]) {
    const kinds: { kind: SynKind; points: number }[] = [];
    const here = this.rules.influence ? this.influence.get(hkey(q, r)) : undefined;
    let points = 0;
    if (here) {
      for (const kind of SYN_KINDS) {
        if (!here.has(kind)) continue;
        const inf = INFLUENCE[kind];
        const per = inf.per[Math.min(this.era, inf.per.length - 1)];
        const n = edges.filter((e) => inf.terrains.includes(e)).length;
        if (n) kinds.push({ kind, points: n * per });
        points += n * per;
      }
    }
    return { points: Math.min(INFLUENCE_CAP, points), kinds };
  }

  /** Sítio ainda não descoberto em (q, r). */
  siteAt(q: number, r: number): Site | null {
    for (const s of this.sites) if (!s.found && s.q === q && s.r === r) return s;
    return null;
  }

  sitesLeft() {
    return this.sites.filter((s) => !s.found).length;
  }

  /** Peças com água do tabuleiro (e, se dada, uma peça a mais), no formato do núcleo da água. */
  private waterTiles(extra?: WaterTile): WaterTile[] {
    const out: WaterTile[] = [];
    for (const p of this.list) {
      if (p.heights && p.edges.includes(T.Water)) out.push({ q: p.q, r: p.r, edges: p.edges, level: p.heights[0], spring: !!p.spring });
    }
    if (extra) out.push(extra);
    return out;
  }

  /** Estado da água do tabuleiro agora (corrente por nascente, chegadas ao mar). */
  waterNow(extra?: WaterTile): WaterState {
    return waterState(this.waterTiles(extra));
  }

  /** Quantas peças têm água corrente e quantos cursos chegaram ao mar com `n` peças no tabuleiro (ver `waterIf`). */
  private waterBase?: { n: number; flow: number; reached: number };

  /** O que uma peça de rio traria à água em (q, r): pontos, se a água dela corre e se o curso chega ao mar. */
  private waterIf(q: number, r: number, edges: readonly T[], level: number, def: TileDef) {
    const R = this.rules;
    const kind = this.springKind(q, r, edges, level, def.seed);
    const spring = kind !== null;
    // O "antes" é o mesmo para todas as candidatas do mesmo tabuleiro (a lista só cresce): a IA e o "Onde encaixa" conferem
    // dezenas de casas e giros por jogada, e refazer a água do tabuleiro a cada uma era metade do custo no Relevo e na Terra.
    let before = this.waterBase;
    if (!before || before.n !== this.list.length) {
      const now = this.waterNow();
      before = this.waterBase = { n: this.list.length, flow: now.flow.size, reached: now.reached.size };
    }
    const after = this.waterNow({ q, r, edges, level, spring });
    const flowing = after.flow.size - before.flow;
    const seas = after.reached.size - before.reached;
    const hidden = kind === 'hidden';
    return { gain: flowing * R.flowPoints + seas * R.seaPoints + (hidden ? R.hiddenSpringPoints : 0), flows: after.flow.has(hkey(q, r)), sea: seas > 0, spring, hidden };
  }

  /**
   * Como uma peça de rio em (q, r) nasce: 'hidden' se pousa sobre uma das nascentes escondidas do mapa, 'seen' se é a nascente
   * sorteada pela própria peça, ou null. Só vale com `rules.springs` e peça elegível (rio no nível 1 ou mais, 1 ou 2 bordas de água).
   */
  springKind(q: number, r: number, edges: readonly T[], level: number, seed: number): 'hidden' | 'seen' | null {
    if (!this.rules.springs || !springEligible(edges, level)) return null;
    if (hiddenSpringAt(this.springSites, q, r)) return 'hidden';
    return isSpring(seed, edges, level) ? 'seen' : null;
  }

  /** Nascentes escondidas já reveladas e ainda sem peça em cima (uma peça com água encostou nelas): o mapa mostra a marca. */
  revealedSprings(): SpringSite[] {
    const hasWater = (q: number, r: number) => !!this.get(q, r)?.edges.includes(T.Water);
    return this.springSites.filter((s) => !this.get(s.q, s.r) && springRevealed(this.springSites, s.q, s.r, hasWater));
  }

  /**
   * Cópia para a prévia da jogada. A cópia recebe o `place`; o tabuleiro de verdade não muda.
   * Peças, missões e sítios são objetos novos, para um `found` ou um par de rota pago na cópia
   * não vazar para a partida.
   */
  clone(): Board {
    const b = new Board(this.rules, this.seed);
    b.springSites = this.springSites;
    // Cópia direta (sem `placeRaw`): peças, mapa e fronteira são copiados como estão; o que sai só da semente da peça não é recalculado.
    for (const p of this.list) {
      const c: Placed = { ...p, synergies: p.synergies.map((s) => ({ ...s })) };
      b.tiles.set(c.key, c);
      b.list.push(c);
    }
    for (const k of this.frontier) b.frontier.add(k);
    if (this.patches) b.patches = this.patches.clone();
    if (this.parent.length === this.list.length * 6) {
      b.parent = this.parent.slice();
      b.groupTiles = this.groupTiles.slice();
    }
    b.terraBest = { ...this.terraBest };
    b.terraBack = this.terraBack;
    b.closedBack = this.closedBack;
    b.score = this.score;
    b.perfects = this.perfects;
    b.questPerfects = this.questPerfects;
    b.questsCompleted = this.questsCompleted;
    for (const k of SYN_KINDS) b.synergyCount[k] = this.synergyCount[k];
    b.production = this.production;
    b.era = this.era;
    b.level = this.level;
    b.markPending = this.markPending;
    b.lookout = this.lookout;
    b.questSeq = this.questSeq;
    b.sites = this.sites.map((s) => ({ ...s }));
    b.ports = this.ports.map((p) => ({ ...p }));
    if (this.wonder) b.wonder = { tile: b.list[this.wonder.tile.index], stage: this.wonder.stage };
    for (const [k, set] of this.influence) b.influence.set(k, new Set(set));
    b.blessings.push(...this.blessings);
    for (const k of this.routesPaid) b.routesPaid.add(k);
    b.posts = this.posts.map((p) => ({ ...p }));
    for (const q of this.quests) b.quests.push({ ...q, anchor: b.list[q.anchor.index] });
    for (const f of this.flags) b.flags.push({ ...f, anchor: b.list[f.anchor.index] });
    if (b.parent.length !== b.list.length * 6) b.computeGroups();
    return b;
  }

  /**
   * Terra contínua, o fantasma que mostra a paisagem: as manchas que a peça `def` girada `rot` toca na casa (q, r) (contorno, bordas abertas,
   * se fecha) e as terras antigas que a água dela vai molhar. Sai da regra (setores de bordas), numa cópia, e não muda a pontuação.
   */
  terraView(q: number, r: number, def: TileDef, rot: number): TerraView | null {
    if (!this.patches) return null;
    const c = this.clone();
    const p = c.placeRaw(q, r, def, rot);
    const patches = patchViews(c, c.patches!, p, { w: this, cache: this.patches });
    const moist: TerraView['moist'] = [];
    for (const o of moistAffected(c, p)) {
      if (o === p) continue;
      const gain = fitPoints(tileMix(o.edges, o.comp!), moistureAt(c, o.q, o.r)) - (o.moist ?? 0);
      if (gain > 0) moist.push({ q: o.q, r: o.r, gain });
    }
    return { patches, moist };
  }

  /**
   * O grupo de (p, setor) visto de fora, no mesmo formato da mancha do fantasma (contorno, bordas que dão para o vazio): a missão de grupo ou
   * de fechar mostra no chão o grupo dela e o que falta. Vale em qualquer modo (o grupo é o de `computeGroups`, não o da Terra contínua).
   */
  groupView(p: Placed, sector: number): PatchView {
    const terrain = p.edges[sector];
    const strict = isStrict(terrain);
    const segs: PatchView['segs'] = [];
    let open = 0;
    for (const [t, s] of this.groupMembers(p, sector)) {
      const nb = this.get(t.q + DIRS[s][0], t.r + DIRS[s][1]);
      if (!nb) {
        segs.push({ q: t.q, r: t.r, ray: false, i: s, open: true });
        open++;
      } else if (nb.edges[opposite(s)] !== terrain) segs.push({ q: t.q, r: t.r, ray: false, i: s, open: false });
      if (strict) continue;
      if (t.edges[(s + 5) % 6] !== terrain) segs.push({ q: t.q, r: t.r, ray: true, i: s, open: false });
      if (t.edges[(s + 1) % 6] !== terrain) segs.push({ q: t.q, r: t.r, ray: true, i: (s + 1) % 6, open: false });
    }
    return { terrain, area: this.groupSize(p, sector), before: 0, merged: 0, closes: open === 0, segs };
  }

  /** Terra contínua: os contornos das manchas fechadas que tocam a peça `p` (depois do pouso). */
  closedViews(p: Placed): PatchView[] {
    return this.patches ? patchViews(this, this.patches, p, undefined, 40, true) : [];
  }

  /** Coloca sem pontuar (peça inicial, reconstrução de estado). */
  placeRaw(q: number, r: number, def: TileDef, rot: number, from?: Placed): Placed {
    const key = hkey(q, r);
    const p: Placed = { q, r, key, def, rot, edges: rotateEdges(def.edges, rot), index: this.list.length, closed: false, synergies: [] };
    if (from && (from.heights || from.comp)) {
      // Cópia (prévia da jogada): o que sai só da semente da peça e da casa não é recalculado.
      p.heights = from.heights;
      p.hill = from.hill;
      p.spring = from.spring;
      p.hiddenSpring = from.hiddenSpring;
      p.comp = from.comp;
    } else if (this.rules.relief) {
      const prof = this.list.length === 0 ? STARTER_PROFILE : tileProfile(def.edges, def.seed);
      p.heights = worldHeights(prof, rot);
      p.hill = prof.c;
      if (this.list.length > 0 && p.edges.includes(T.Water)) {
        const kind = this.springKind(q, r, p.edges, p.heights[0], def.seed);
        if (kind) p.spring = true;
        if (kind === 'hidden') p.hiddenSpring = true;
      }
    }
    if (this.rules.terra) p.comp = from?.comp ?? this.compOf(def, rot);
    this.tiles.set(key, p);
    this.list.push(p);
    this.frontier.delete(key);
    for (const [dq, dr] of DIRS) {
      const k = hkey(q + dq, r + dr);
      if (!this.tiles.has(k)) this.frontier.add(k);
    }
    // Terra contínua: as manchas crescem com a peça; a do centro nasce com a umidade e as manchas que já tem (não é jogada, não paga).
    if (p.comp) {
      (this.patches ??= new PatchCache()).add(this, p);
      if (p.index === 0) {
        p.moist = fitPoints(tileMix(p.edges, p.comp), moistureAt(this, q, r));
        this.terraBest = this.patches.read(this.rules.terraBackMin, this.rules.terraCloseCap);
      }
    }
    return p;
  }

  /** Simula as ligações e pagamentos da peça candidata sem alterar o tabuleiro. */
  voyageAt(q: number, r: number, edges: readonly T[]) {
    return voyage(this.ports, this.rules.freight, (x, y) => x === q && y === r ? edges : this.get(x, y)?.edges, q, r);
  }

  riverPath(q: number, r: number, from?: readonly [number, number]): [number, number][] {
    return riverPath((x, y) => this.get(x, y)?.edges, q, r, from);
  }

  place(q: number, r: number, def: TileDef, rot: number): PlaceResult {
    const edges = rotateEdges(def.edges, rot);
    const c = this.checkDef(q, r, def, rot);
    const waterBefore = this.rules.springs && edges.includes(T.Water) ? this.waterNow() : null;
    const placed = this.placeRaw(q, r, def, rot);
    const R = this.rules;
    let points = c.terra ? c.terra.pay.reduce((a, b) => a + b, 0) : c.matches * R.matchPoints;
    const seams = points;
    const perfect = c.terra ? c.terra.perfect : c.neighbors >= 2 && c.matches === c.neighbors;
    if (perfect) {
      points += R.perfectBonus + (this.blessed('surveyors') ? BLESSING.perfect : 0);
      this.perfects++;
      if (c.neighbors >= R.perfectQuestMin) this.questPerfects++;
    }
    placed.synergies = c.synergies;
    // A peça especial tem a sua construção no meio: o marco da era e a maravilha esperam a próxima.
    if (c.eraMark !== null && !def.special) {
      placed.eraMark = c.eraMark;
      this.markPending = null;
    }
    // Relevo: o degrau entre terras rende (mirante) e o de rio rende mais (cachoeira).
    points += c.steps * R.stepPoints + c.falls * R.fallPoints;
    // Águas que descem: a diferença do que a água rende, antes e depois desta peça (só cresce); o mar traz peças.
    let water: PlaceResult['water'];
    let seaTilesGain = 0;
    if (waterBefore) {
      const after = this.waterNow();
      const flowing = after.flow.size - waterBefore.flow.size;
      const seas = after.reached.size - waterBefore.reached.size;
      water = { points: flowing * R.flowPoints + seas * R.seaPoints + (placed.hiddenSpring ? R.hiddenSpringPoints : 0), flowing, seas, spring: !!placed.spring, hidden: !!placed.hiddenSpring };
      points += water.points;
      seaTilesGain = seas * R.seaTiles;
    }
    // A peça do centro não é jogada: a primeira jogada de quem joga é a segunda peça.
    const madeBefore = this.production;
    const seasonKind = R.seasonBonus ? SEASON_KIND[seasonAt(Math.max(0, placed.index - 1), R.seasonLock)] : null;
    const synergyGains: number[] = [];
    for (const h of c.synergies) {
      this.synergyCount[h.kind]++;
      let worth = R.synergyPoints + (R.synergyBonus[h.kind] ?? 0);
      this.production++;
      if (this.blessed(SYN_BLESSING[h.kind])) {
        worth += BLESSING.synergy;
        this.production += BLESSING.produce;
      }
      if (h.kind === seasonKind) worth += SEASON_BONUS;
      synergyGains.push(worth);
      points += worth;
    }
    // Influência das construções em volta; depois, as interações desta peça marcam as vizinhas.
    points += c.influence.points;
    if (R.influence) {
      for (const h of c.synergies) {
        for (const [dq, dr] of DIRS) {
          const k = hkey(q + dq, r + dr);
          if (this.tiles.has(k)) continue;
          let set = this.influence.get(k);
          if (!set) this.influence.set(k, (set = new Set()));
          set.add(h.kind);
        }
      }
      this.influence.delete(placed.key);
    }
    // Bônus do tema por terreno encaixado.
    // Terra contínua: o bônus do tema vale só onde o terreno é o mesmo (a emenda que paga por continuidade, com terrenos diferentes, não conta).
    for (let i = 0; i < 6; i++) if (c.edgeState[i] === 1 && (!c.terra || this.get(q + DIRS[i][0], r + DIRS[i][1])!.edges[opposite(i)] === edges[i])) points += R.matchBonus[edges[i]] ?? 0;

    // Peças que acabaram de ficar cercadas por 6 vizinhos encaixados.
    const closed: Placed[] = [];
    const closedBack: number[] = [];
    let tilesGained = seaTilesGain;
    // As construções produzem: cada vez que a produção cruza um múltiplo de N, 1 peça entra na pilha.
    const produced = R.synergyTilesEvery > 0 ? Math.floor(this.production / R.synergyTilesEvery) - Math.floor(madeBefore / R.synergyTilesEvery) : 0;
    tilesGained += produced;

    // Sítio descoberto: o mirante conta a partir da próxima jogada.
    if (this.lookout > 0) this.lookout--;
    const site = c.site;
    let siteTiles = 0;
    if (site) {
      site.found = true;
      placed.site = site.kind;
      points += SITE_REWARD[site.kind].points;
      siteTiles = this.siteTiles(site.kind);
      tilesGained += siteTiles;
      if (site.kind === 'lookout') this.lookout = Math.max(this.lookout, LOOKOUT_MOVES);
    }
    // Peça especial: pontos por peça à volta com o terreno dela (contadas na hora de colocar).
    let special: PlaceResult['special'] = null;
    if (def.special) {
      const sp = SPECIALS[def.special];
      let count = 0;
      for (const t of this.list) if (t !== placed && hexDistance(q, r, t.q, t.r) <= sp.radius && t.edges.includes(sp.terrain)) count++;
      special = { kind: def.special, count, points: count * sp.per, tiles: sp.tiles };
      points += special.points;
      tilesGained += sp.tiles;
      if (sp.lookout) this.lookout = Math.max(this.lookout, sp.lookout);
    }
    // Terra contínua: manchas (crescimento e fechamento, com a peça devolvida) e a umidade que a água leva às peças vizinhas.
    let terra: TerraResult | undefined;
    if (R.terra) {
      const f = this.patches!.read(R.terraBackMin, R.terraCloseCap);
      const B = this.terraBest;
      const growth = Math.max(0, f.patch - B.patch);
      const closePoints = Math.max(0, f.closed - B.closed);
      const closedPatches = Math.max(0, f.closedN - B.closedN);
      let backTiles = Math.max(0, f.backN - B.backN) * R.terraBackTiles;
      if (R.terraBackCap > 0) backTiles = Math.min(backTiles, Math.max(0, R.terraBackCap - this.terraBack));
      this.terraBack += backTiles;
      this.terraBest = { patch: Math.max(B.patch, f.patch), closed: Math.max(B.closed, f.closed), closedN: Math.max(B.closedN, f.closedN), backN: Math.max(B.backN, f.backN) };
      let moisture = 0;
      for (const o of moistAffected(this, placed)) {
        const fit = fitPoints(tileMix(o.edges, o.comp!), moistureAt(this, o.q, o.r));
        if (fit > (o.moist ?? 0)) {
          if (o !== placed) moisture += fit - (o.moist ?? 0);
          o.moist = fit;
        }
      }
      points += growth + closePoints + moisture;
      tilesGained += backTiles;
      terra = { seams, growth, closePoints, closedPatches, backTiles, moisture, closedViews: () => this.closedViews(placed) };
    }
    const candidates = [placed, ...DIRS.map(([dq, dr]) => this.get(q + dq, r + dr)).filter((x): x is Placed => !!x)];
    for (const t of candidates) {
      if (t.closed || !this.isClosedPerfect(t)) continue;
      t.closed = true;
      closed.push(t);
      points += R.closedBonus;
      let back = R.closedTiles + (this.blessed('builders') ? BLESSING.closed : 0);
      if (R.closedCap > 0) back = Math.min(back, Math.max(0, R.closedCap - this.closedBack));
      this.closedBack += back;
      closedBack.push(back);
      tilesGained += back;
    }

    this.extendGroups(placed);

    const questsDone: Quest[] = [];
    const questTiles: number[] = [];
    const questsFailed: Quest[] = [];
    for (const quest of this.quests) {
      if (quest.state !== 'active') continue;
      let gain = 0;
      if (quest.kind === 'group') {
        quest.progress = this.groupSize(quest.anchor, quest.sector);
        if (quest.exact) {
          if (quest.progress === quest.target) quest.state = 'done';
          else if (quest.progress > quest.target) quest.state = 'failed';
        } else if (quest.progress >= quest.target) quest.state = 'done';
        gain = quest.target * 10;
      } else if (quest.kind === 'close') {
        quest.open = this.openEdges(quest.anchor, quest.sector);
        quest.progress = Math.max(0, quest.target - quest.open);
        if (quest.open === 0) quest.state = 'done';
        gain = this.groupSize(quest.anchor, quest.sector) * 10;
      } else {
        quest.progress = this.counter(quest) - quest.base!;
        if (quest.progress >= quest.target) quest.state = 'done';
        gain = quest.target * (quest.kind === 'perfect' ? 20 : 15);
      }
      if (quest.state === 'done') {
        questsDone.push(quest);
        const back = this.questTiles(quest);
        questTiles.push(back);
        tilesGained += back;
        quest.points = gain;
        points += gain;
        this.questsCompleted++;
      } else if (quest.state === 'failed') questsFailed.push(quest);
    }

    const flags = R.flags ? this.updateFlags(questsDone) : { born: [], done: [], points: 0, tiles: 0 };
    points += flags.points;
    tilesGained += flags.tiles;

    let newQuest: Quest | null = null;
    let spec = def.quest;
    if (spec && isFlagPiece(R, spec)) {
      this.plantFlag(flags.born, SECTORS.filter((s) => edges[s] === spec!.terrain).map((s) => [placed, s]));
      spec = null;
    }
    if (spec && R.questGrowth > 0 && spec.kind !== 'close') spec = { ...spec, delta: spec.delta + Math.floor(this.questsCompleted / R.questGrowth) };
    if (spec && (spec.kind === 'group' || spec.kind === 'close')) {
      const sector = this.bestSector(placed, spec.terrain);
      if (sector >= 0) {
        const size = this.groupSize(placed, sector);
        if (spec.kind === 'group') {
          const target = size + spec.delta;
          newQuest = { id: ++this.questSeq, kind: 'group', terrain: spec.terrain, target, exact: spec.exact, anchor: placed, sector, progress: size, state: 'active', reward: R.questTilesPer > 0 ? R.questTilesBase + Math.floor(spec.delta / R.questTilesPer) + (spec.exact ? R.exactQuestTiles - R.groupQuestTiles : 0) : spec.exact ? R.exactQuestTiles : R.groupQuestTiles + Math.floor(target / 6) };
        } else {
          // Peça num buraco cercado pode já nascer com o grupo fechado: aí não há o que pedir.
          const open = this.openEdges(placed, sector);
          if (open > 0) newQuest = { id: ++this.questSeq, kind: 'close', terrain: spec.terrain, target: open, exact: false, anchor: placed, sector, progress: 0, state: 'active', reward: R.closeQuestTiles, open };
        }
      }
    } else if (spec) {
      newQuest = { id: ++this.questSeq, kind: spec.kind, terrain: spec.terrain, target: spec.delta, exact: false, anchor: placed, sector: -1, progress: 0, state: 'active', reward: R.countQuestTiles, syn: spec.syn };
      newQuest.base = this.counter(newQuest);
      if (spec.kind === 'perfect' && R.perfectQuestMin > 2) newQuest.min = R.perfectQuestMin;
    }
    if (newQuest) this.quests.push(newQuest);

    // Maravilha (só na última era): começa na próxima peça com 2+ bordas de vila que não seja
    // a do marco da era; depois, cada peça colocada avança uma etapa.
    let wonder: PlaceResult['wonder'] = null;
    if (this.wonder && this.wonder.stage < R.wonderStages) {
      const stage = ++this.wonder.stage;
      const done = stage === R.wonderStages;
      if (done) {
        points += R.wonderPoints;
        tilesGained += R.wonderTiles;
      }
      wonder = { stage, started: false, done };
    } else if (c.wonder && !def.special) {
      this.wonder = { tile: placed, stage: 0 };
      placed.wonder = true;
      wonder = { stage: 0, started: true, done: false };
    }

    const routes = R.routes ? payRoutes(this, placed) : [];
    for (const h of routes) {
      points += h.points;
      tilesGained += h.tiles;
    }
    const deliveries: Port[] = [];
    if (this.ports.length) {
      const { connected, shipments } = this.voyageAt(q, r, edges);
      for (const port of connected) port.connectedAt ??= placed.index;
      for (const { port, tiles } of shipments) {
        port.delivered = true;
        port.paidAt = placed.index;
        port.reward = tiles;
        tilesGained += tiles;
        deliveries.push(port);
      }
    }

    this.score += points;
    // Eras: a pontuação acumulada abre a próxima, que traz peças.
    let eraUp: number | null = null;
    const eraBefore = this.era;
    while (this.era + 1 < R.eraScores.length && this.score >= R.eraScores[this.era + 1]) {
      this.era++;
      tilesGained += R.eraTiles;
      eraUp = this.era;
      this.markPending = this.era;
      if (R.flags && R.flagEras) this.plantFlag(flags.born, this.list.flatMap((t) => SECTORS.filter((s) => t.edges[s] !== T.Grass && LAND.includes(t.edges[s])).map((s): [Placed, number] => [t, s])));
    }
    // Níveis: a mesma pontuação abre os degraus da vila, entre as eras e depois da última.
    const levelBefore = this.level;
    let levelTiles = 0;
    if (hasLevels(R)) while (this.level + 1 < R.levelScores.length && this.score >= R.levelScores[this.level + 1]) {
      this.level++;
      if (!opensEra(R, this.level)) levelTiles += R.levelTiles;
    }
    tilesGained += levelTiles;
    return { placed, points, matches: c.matches, neighbors: c.neighbors, steps: c.steps, falls: c.falls, terra, water, perfect, closed, closedBack, synergies: c.synergies, synergyGains, tilesGained, questsDone, questTiles, questsFailed, newQuest, site, siteTiles, eraUp, erasUp: this.era - eraBefore, levelUp: this.level > levelBefore ? this.level : null, levelTiles, wonder, special, influence: c.influence, produced, flagsBorn: flags.born, flagsDone: flags.done, flagPoints: flags.points, flagTiles: flags.tiles, routes, deliveries };
  }

  /** Bandeiras, depois dos grupos e das missões da jogada: junta as que caíram no mesmo grupo, paga as fechadas e finca as das missões cumpridas. */
  private updateFlags(questsDone: readonly Quest[]) {
    const born: Flag[] = [];
    const done: Flag[] = [];
    const taken = new Set<number>();
    let points = 0;
    for (const f of this.flags) {
      if (f.state !== 'active') continue;
      const root = this.find(f.anchor.index * 6 + f.sector);
      if (taken.has(root)) {
        f.state = 'merged';
        continue;
      }
      taken.add(root);
      f.open = this.openEdges(f.anchor, f.sector);
      if (f.open > 0) continue;
      f.state = 'done';
      done.push(f);
      points += this.groupSize(f.anchor, f.sector) * this.rules.flagPoints;
    }
    for (const q of questsDone) {
      if (q.kind !== 'group' || q.exact) continue;
      const root = this.find(q.anchor.index * 6 + q.sector);
      if (taken.has(root)) continue;
      const open = this.openEdges(q.anchor, q.sector);
      if (open === 0) continue;
      taken.add(root);
      const flag: Flag = { id: this.flags.length + 1, terrain: q.terrain, anchor: q.anchor, sector: q.sector, open, state: 'active' };
      this.flags.push(flag);
      born.push(flag);
    }
    return { born, done, points, tiles: done.length * this.rules.flagTiles };
  }

  /** Finca uma bandeira no maior grupo dos setores dados que está aberto e ainda não tem uma (empate: o primeiro da lista). Sem nenhum, nada nasce. */
  private plantFlag(born: Flag[], sectors: readonly (readonly [Placed, number])[]) {
    const seen = new Set(this.flags.filter((f) => f.state === 'active').map((f) => this.find(f.anchor.index * 6 + f.sector)));
    let best: Flag | null = null;
    let bestSize = 0;
    for (const [anchor, sector] of sectors) {
      const root = this.find(anchor.index * 6 + sector);
      if (seen.has(root)) continue;
      seen.add(root);
      const size = this.groupSize(anchor, sector);
      if (size <= bestSize) continue;
      const open = this.openEdges(anchor, sector);
      if (open === 0) continue;
      bestSize = size;
      best = { id: this.flags.length + 1, terrain: anchor.edges[sector], anchor, sector, open, state: 'active' };
    }
    if (!best) return;
    this.flags.push(best);
    born.push(best);
  }

  blessed(id: BlessingId) {
    return this.blessings.includes(id);
  }

  /** Peças que a missão paga se for cumprida agora: a recompensa dela e a da carta Peregrinos. */
  questTiles(q: Quest) {
    return q.reward + (this.blessed('pilgrims') ? BLESSING.quest : 0);
  }

  /** Peças que um sítio paga se for descoberto agora: as dele e a da carta Cartógrafos. */
  siteTiles(kind: SiteKind) {
    return SITE_REWARD[kind].tiles + (this.blessed('cartographers') ? BLESSING.site : 0);
  }

  /** Aplica a carta escolhida na virada de era (vale da próxima jogada em diante). */
  bless(id: BlessingId) {
    this.blessings.push(id);
    if (id === 'cartographers') this.lookout = Math.max(this.lookout, BLESSING.lookout);
  }

  /** Contagem do tabuleiro que uma missão de contagem acompanha. */
  private counter(q: Quest) {
    return q.kind === 'perfect' ? this.questPerfects : this.synergyCount[q.syn!];
  }

  /** Bordas do grupo de (p, setor) viradas para uma casa vazia. */
  openEdges(p: Placed, sector: number) {
    const root = this.find(p.index * 6 + sector);
    let open = 0;
    for (const t of this.list) for (let s = 0; s < 6; s++) if (this.find(t.index * 6 + s) === root && !this.get(t.q + DIRS[s][0], t.r + DIRS[s][1])) open++;
    return open;
  }

  private isClosedPerfect(t: Placed) {
    for (let i = 0; i < 6; i++) {
      const n = this.get(t.q + DIRS[i][0], t.r + DIRS[i][1]);
      if (!n) return false;
      // Terra contínua: cerca a peça que tem as 6 emendas com continuidade de perfeito.
      if (t.comp && n.comp) {
        if (continuity(t.edges, t.comp, i, n.edges, n.comp, opposite(i)) < TERRA.perfectS) return false;
      } else if (n.edges[opposite(i)] !== t.edges[i]) return false;
    }
    return true;
  }

  private bestSector(p: Placed, terrain: T) {
    let best = -1;
    let bestSize = -1;
    for (let s = 0; s < 6; s++) {
      if (p.edges[s] !== terrain) continue;
      const size = this.groupSize(p, s);
      if (size > bestSize) {
        bestSize = size;
        best = s;
      }
    }
    return best;
  }

  private find(x: number): number {
    const parent = this.parent;
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  private union(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[ra] = rb;
  }

  /**
   * Os grupos depois de UMA peça nova (a última da lista): estende a união-busca que já existe em vez de refazê-la.
   * Dá a mesma partição de `computeGroups` (as raízes podem ser outras; ninguém depende delas).
   */
  private extendGroups(t: Placed) {
    const n = this.list.length * 6;
    if (this.parent.length !== n - 6) return this.computeGroups();
    const old = this.parent;
    this.parent = new Int32Array(n);
    this.parent.set(old);
    const base = t.index * 6;
    for (let s = 0; s < 6; s++) this.parent[base + s] = base + s;
    for (let s = 0; s < 6; s++) {
      const terr = t.edges[s];
      if (isStrict(terr)) {
        for (let s2 = s + 1; s2 < 6; s2++) if (t.edges[s2] === terr) this.union(base + s, base + s2);
      } else if (t.edges[(s + 1) % 6] === terr) this.union(base + s, base + ((s + 1) % 6));
      const nb = this.get(t.q + DIRS[s][0], t.r + DIRS[s][1]);
      if (nb && nb.edges[opposite(s)] === terr) this.union(base + s, nb.index * 6 + opposite(s));
    }
    this.countGroupTiles();
  }

  computeGroups() {
    const n = this.list.length * 6;
    this.parent = new Int32Array(n);
    for (let i = 0; i < n; i++) this.parent[i] = i;
    for (const t of this.list) {
      const base = t.index * 6;
      for (let s = 0; s < 6; s++) {
        const terr = t.edges[s];
        // Dentro da peça: setores vizinhos iguais se unem; rio e trilho se unem pelo centro.
        if (isStrict(terr)) {
          for (let s2 = s + 1; s2 < 6; s2++) if (t.edges[s2] === terr) this.union(base + s, base + s2);
        } else if (t.edges[(s + 1) % 6] === terr) this.union(base + s, base + ((s + 1) % 6));
        const nb = this.get(t.q + DIRS[s][0], t.r + DIRS[s][1]);
        if (nb && nb.index > t.index && nb.edges[opposite(s)] === terr) this.union(base + s, nb.index * 6 + opposite(s));
      }
    }
    this.countGroupTiles();
  }

  /** Tamanho do grupo = número de peças distintas. */
  private countGroupTiles() {
    const n = this.list.length * 6;
    this.groupTiles = new Int32Array(n);
    const seen: number[] = [];
    for (const t of this.list) {
      seen.length = 0;
      for (let s = 0; s < 6; s++) {
        const root = this.find(t.index * 6 + s);
        if (!seen.includes(root)) {
          seen.push(root);
          this.groupTiles[root]++;
        }
      }
    }
  }

  groupSize(p: Placed, sector: number) {
    return this.groupTiles[this.find(p.index * 6 + sector)] ?? 0;
  }

  /** Maior grupo de cada terreno, em número de peças (a linha do tempo da partida). */
  largestGroups(): number[] {
    if (this.parent.length !== this.list.length * 6) this.computeGroups();
    const best = [0, 0, 0, 0, 0, 0];
    const seen = new Set<number>();
    for (const t of this.list) {
      for (let s = 0; s < 6; s++) {
        const root = this.find(t.index * 6 + s);
        if (seen.has(root)) continue;
        seen.add(root);
        const size = this.groupTiles[root] ?? 0;
        if (size > best[t.edges[s]]) best[t.edges[s]] = size;
      }
    }
    return best;
  }

  /** Setores (peça, setor) do mesmo grupo — usado para destacar missões. */
  groupMembers(p: Placed, sector: number): Array<[Placed, number]> {
    const root = this.find(p.index * 6 + sector);
    const out: Array<[Placed, number]> = [];
    for (const t of this.list) for (let s = 0; s < 6; s++) if (this.find(t.index * 6 + s) === root) out.push([t, s]);
    return out;
  }
}
