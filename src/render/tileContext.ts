import type { Board, Placed } from '../core/board';
import { growCrops, joinedCrop, type CropSeeds } from '../core/cropKin';
import type { WaterState } from '../core/water';
import { DIRS, HEX_R, hexToWorld, hkey, opposite, unkey, worldToHex } from '../core/hex';
import { boardHill, fieldRuns, handHill, hillSignature, logicLevels, softHill, softMiddle, stepSeams, type StepSeams } from '../core/hills';
import { NO_STAGES, livingStages, matchingStages, stageSig, type StageMap, type Stages } from '../core/living';
import { levelAt, swellAt, tileProfile, worldHeights } from '../core/relief';
import { railway, railwayAt, type Railway } from '../core/railway';
import { settledTier } from '../core/settled';
import { towpaths, type TowChain } from '../core/towpath';
import type { SiteKind } from '../core/sites';
import { T, isStrict, rotateEdges, type TileDef } from '../core/tiles';
import { previewVillageCore, villageCores } from '../core/villageCore';
import type { Theme } from '../themes/types';
import { ASCENT_FOOT, villageBy } from './ascentLayer';
import type { GhostLayer } from './ghostLayer';
import type { HillSurface } from './hillSurface';
import type { Lib } from './lib';
import { earlyRails, ironRoads, townTrade } from './boardClarity';
import { MAGRA } from './magra';
import { flowBase } from './pieceSig';
import type { Quality } from './post';
import type { PlazaSpec } from './plaza';
import { bandMargins } from './tulipFields';
import { LEVEL_STEP, RIO, buildTile, tileCrop, resolveFlow, waterReach, waterShape, riceField, type BuildOpts, type NbWater } from './tileBuilder';
import { trackOf, type TowTrack } from './towTrack';
import { canHostCore, coreBase, type CoreHost } from './villageMark';

// As consultas que dizem como uma peça deve ser montada naquele lugar do tabuleiro, tiradas do world.ts (ponto 7 da auditoria): níveis e
// alturas do relevo, emendas e encostas, estágios da Paisagem viva, centro da vila, camada dos detalhes vivos e água (correnteza e
// larguras), com as memórias delas. O `World` cria a classe e a chama; o que ela lê dele chega pelo `TileContextHost`. O que muda a
// cena ou o registro da peça (`build`, `bake`, `rebakeHill`, `settleFlow`, `settleWidths`, `setViva`, `updateBays`) continua no `World`,
// que também zera as memórias (`levelCache`, `seams`, `stageCache`, `coreCache`, `waterMemo`).

/** Altura do alto das colinas do ondulado (D60) nos temas sem platô e sem `relief.swell`. */
const SWELL_DEFAULT = 0.45;
/** Detalhes vivos: a camada mais alta que cada nível desenha (a Baixa e a Média ficam com menos coisa miúda). */
const TIER_CAP: Record<Quality, number> = { cinema: 3, ultra: 3, high: 3, medium: 2, low: 1 };
/** O morro no meio da peça sobe mais que o nível lógico dele (só a aparência; baixo, para o morro não virar uma cúpula por peça). */
/**
 * O relevo é do mundo: onde a vizinha já assentada tem a borda mais baixa (ou mais alta), o alvo do setor puxa esta fração do caminho
 * até ela. Sem isso, cada peça cercada de vizinhas mais baixas vira uma almofada (platô no meio e encosta para todos os lados).
 */
const WORLD_PULL = 0.42;

/** O caminho de sirga na assinatura do chão. */
const towSig = (t?: TowTrack) => (t ? `|j:${t.a}${t.b}${t.side}` : '');
/** Os patamares do arrozal na assinatura do chão. */
const stepSig = (s?: StepSeams) => (s?.wide.includes(true) ? `|p:${s.wide.map(Number).join('')}${[...s.edges, ...s.corners].map((v) => v.toFixed(3)).join()}` : '');
const EARLY_RAILS = { era: 0, min: [2] };
/** A marca de trilho (`Theme.railway`) no fim da assinatura do chão. */
export const RAIL_MARK = '|t:';

const SQRT3 = Math.sqrt(3);
const COS6 = Array.from({ length: 6 }, (_, i) => Math.cos((i * Math.PI) / 3));
const SIN6 = Array.from({ length: 6 }, (_, i) => Math.sin((i * Math.PI) / 3));
const UNWARP_OUT: [number, number] = [0, 0];

/** Casa e giro da peça. */
type At = { q: number; r: number; rot: number };
/** Casa e giro da peça, e o que a jogada ergue nela (o marco do miolo não vai onde já há marco de era, sítio ou maravilha). */
type CoreAt = At & { eraMark?: number; site?: SiteKind; wonder?: boolean };

/** O que as consultas leem do `World`, sempre na hora. */
export interface TileContextHost {
  readonly theme: Theme;
  readonly board: Board | null;
  readonly quality: Quality;
  readonly lib: Lib;
  /** Inverso do encaixe fluido (indefinido sem ele). */
  readonly unwarp: ((x: number, z: number, out?: [number, number]) => readonly [number, number]) | undefined;
  readonly reliefSeed: number;
  readonly levelsEnabled: boolean;
  /** Nível máximo do tema atual (0 = tabuleiro plano). */
  readonly reliefMax: number;
  readonly pieceRelief: boolean;
  readonly hillsOn: boolean;
  readonly shoreBanks: boolean;
  readonly reliefSoft: boolean;
  readonly vivaOn: boolean;
  readonly tierForce: number | null;
  /** Registros das peças assentadas, escritos só pelo `World`. */
  readonly bays: ReadonlyMap<number, number>;
  readonly baked: ReadonlyMap<number, { readonly keys: readonly string[] }>;
  readonly surfaces: ReadonlyMap<number, HillSurface | undefined>;
  readonly flows: ReadonlyMap<number, number[]>;
  readonly widths: ReadonlyMap<number, number[]>;
  /** Os encaixes previstos para o fantasma que anda (`GhostLayer`). */
  readonly nbWant: GhostLayer['nbWant'];
  /** O nível da vila que o mundo mostra, de 0 a 9 (`core/levels.ts`), e a era das casas nele, com meio passo (`houseStage`). */
  readonly shownLevel: number;
  readonly shownStage: number;
  /** A parte do viaduto de paisagem na assinatura do chão (`WonderLayer`). */
  spanSig(at: At): string;
}

export class TileContext {
  constructor(private readonly h: TileContextHost) {}

  /** Nível de cada casa já consultada (`levelOf`): o `World` zera quando o tema ou o relevo mudam. */
  readonly levelCache = new Map<number, number>();
  /** Topo da peça assentada em (q, r): o maior nível entre os setores e o pico (para o clique). */
  topOf(q: number, r: number): number {
    const p = this.h.board?.get(q, r);
    return p?.heights ? Math.max(p.hill ?? 0, ...p.heights) : 0;
  }

  /** Nível (0 a 2) da casa (q, r): função pura da semente, vale para casas ainda vazias. */
  levelOf(q: number, r: number, board: Board | null = this.h.board): number {
    if (!this.h.reliefMax) return 0;
    if (this.h.pieceRelief) {
      const h = board?.get(q, r)?.heights;
      return h ? Math.min(...h) : 0;
    }
    const k = hkey(q, r);
    let l = this.levelCache.get(k);
    if (l === undefined) this.levelCache.set(k, (l = levelAt(this.h.reliefSeed, q, r, this.h.reliefMax)));
    return l;
  }
  /**
   * No Relevo e na Terra com as Encostas, a altura por peça (`tileProfile`) continua sendo REGRA (encaixe, degraus, águas que descem:
   * `levelOf` segue lógico), mas o chão é desenhado no nível 0 com as Encostas por cima: sem platô por peça, sem saia, sem cachoeira
   * desenhada (a queda pontuada vira só correnteza). A altura lógica entra no relevo como um fio a mais de ombro (`LOGIC_RISE`).
   */
  get flatDraw() {
    return this.h.pieceRelief && this.h.hillsOn;
  }
  /**
   * Ondulado do relevo suave (D60, `Theme.relief.swell`): nos temas sem platô o campo era só planície e o morro da mata (a Holanda
   * ficava chata). Função só da semente e da casa, como o nível; desligado com `?levels=0`.
   */
  private get swellOf(): ((q: number, r: number) => number) | undefined {
    const rel = this.h.theme?.relief;
    const amp = rel?.swell ?? (rel?.levels ? 0 : SWELL_DEFAULT);
    if (!amp || !this.h.levelsEnabled) return undefined;
    const seed = this.h.reliefSeed;
    return (q, r) => amp * swellAt(seed, q, r);
  }

  /** Altura do chão da casa (q, r) no mundo. */
  heightOf(q: number, r: number): number {
    return this.h.reliefMax && !this.flatDraw ? this.levelOf(q, r) * LEVEL_STEP : 0;
  }

  /** Altura do chão sob o ponto (x, z) do mundo (a da casa que o cobre). */
  heightAt(x: number, z: number): number {
    if (!this.h.reliefMax) return 0;
    const [q, r] = worldToHex(x, z);
    return this.heightOf(q, r);
  }

  /** Perfil de emenda já resolvido de cada peça assentada (relevo contínuo): zera junto com o mapa. */
  seams = new Map<number, { he: number[]; co: number[] }>();

  /**
   * Perfil da emenda de uma peça em orientação de mundo: altura do meio de cada borda (`he`) e de cada canto (`co`, o canto
   * `k` abre a borda `k`). Sem vizinha antes dela é a altura-alvo da própria peça (cantos: a média das duas bordas); com
   * vizinha de terra já assentada, a borda e os dois cantos dela são os da vizinha, então a emenda casa ponto a ponto e a
   * peça nova faz o talude por dentro. Água e trilho não copiam: a diferença vira cachoeira, não talude.
   */
  private seamOf(q: number, r: number, hw: readonly number[], ew: readonly T[], idx: number) {
    const he = hw.slice(), co = hw.map((v, k) => (hw[(k + 5) % 6] + v) / 2);
    for (let w = 0; w < 6; w++) {
      if (isStrict(ew[w])) continue;
      const n = this.h.board?.get(q + DIRS[w][0], r + DIRS[w][1]);
      if (!n?.heights || n.index >= idx) continue;
      const rn = this.seamOfPlaced(n), o = opposite(w);
      he[w] = rn.he[o];
      co[w] = rn.co[(o + 1) % 6];
      co[(w + 1) % 6] = rn.co[o];
    }
    return { he, co };
  }

  seamOfPlaced(p: Placed) {
    let sm = this.seams.get(p.key);
    if (!sm) this.seams.set(p.key, (sm = this.seamOf(p.q, p.r, p.heights!, p.edges, p.index)));
    return sm;
  }

  /**
   * Níveis da casa e das 6 vizinhas, na orientação de origem da peça (`BuildOpts.levels`); sem relevo, indefinido.
   * No modo Relevo a peça traz as alturas: os setores sobem acima do menor deles, e só as vizinhas colocadas ANTES contam
   * para a queda e a rampa (assim a peça sai igual no jogo e na reconstrução, em qualquer ordem).
   */
  levelsFor(q: number, r: number, rot: number, def?: TileDef): BuildOpts['levels'] {
    if (!this.h.reliefMax || this.flatDraw) return undefined;
    if (this.h.pieceRelief) {
      const here = this.h.board?.get(q, r);
      let hw: number[], c: number, idx = Infinity, ew: readonly T[];
      if (here?.heights) (hw = here.heights), (c = here.hill ?? Math.max(...hw)), (idx = here.index), (ew = here.edges);
      else if (def) {
        const prof = tileProfile(def.edges, def.seed);
        (hw = worldHeights(prof, rot)), (c = prof.c), (ew = rotateEdges(def.edges, rot));
      } else return undefined;
      const own = Math.min(...hw);
      // Alvo do meio: o pico do morro, ou a média dos setores (o meio de uma encosta não é o topo dela).
      let ct = c > Math.max(...hw) ? c + MAGRA.morro : hw.reduce((p, v) => p + v, 0) / 6;
      const sm = this.seamOf(q, r, hw, ew, idx);
      // O relevo é do mundo: o alvo de cada setor (e do meio) já puxa para a borda da vizinha assentada, que é de terra (a água não copia).
      const tg = hw.map((v, w) => {
        const n = this.h.board?.get(q + DIRS[w][0], r + DIRS[w][1]);
        return n?.heights && n.index < idx && !isStrict(ew[w]) ? v + (sm.he[w] - v) * WORLD_PULL : v;
      });
      ct += tg.reduce((p, v) => p + v, 0) / 6 - hw.reduce((p, v) => p + v, 0) / 6;
      const nb: number[] = [], placed: boolean[] = [], sec: number[] = [];
      const loc = (a: readonly number[]) => [0, 1, 2, 3, 4, 5].map((s) => a[(s + rot) % 6] - own);
      for (let s = 0; s < 6; s++) {
        const w = (s + rot) % 6;
        sec.push(hw[w] - own);
        const n = this.h.board?.get(q + DIRS[w][0], r + DIRS[w][1]);
        const known = !!n && n.index < idx && !!n.heights;
        nb.push(known ? n!.heights![opposite(w)] : hw[w]);
        placed.push(known);
      }
      const { x: wx, z: wz } = hexToWorld(q, r);
      return { own, nb, sec, placed, terrain: { h: loc(tg), c: ct - own, he: loc(sm.he), co: loc(sm.co), world: { x: wx, z: wz, rot, seed: this.h.reliefSeed } } };
    }
    const own = this.levelOf(q, r);
    return { own, nb: [0, 1, 2, 3, 4, 5].map((s) => {
      const [dq, dr] = DIRS[(s + rot) % 6];
      return this.levelOf(q + dq, r + dr);
    }) };
  }

  /**
   * Encostas da peça `def`: com `at`, o perfil dela naquela casa e giro (com as vizinhas assentadas); sem `at` (a pilha), o perfil
   * "na mão". `hand` fixa onde as casas assentam. Sem `hillsOn`, nada (o chão de antes).
   */
  /** Distância até a água de cada peça (`waterReach`), pela semente e pelas larguras: a conta do campo é cara para refazer a cada peça. */
  private reachCache = new Map<string, ((x: number, z: number) => number) | null>();

  /**
   * Relevo suave: a água das vizinhas assentadas de (q, r) para a margem valer dos dois lados da emenda (`BuildOpts.nbWater`).
   * A conta de cada lado lê as mesmas peças (as duas da emenda e as dos cantos), então a borda sai igual nas duas.
   */
  /**
   * As larguras do rio de uma peça assentada (no mundo), como `settleWidths` as deixou. Na reconstrução integral as peças são montadas
   * na ordem das jogadas e a vizinha colocada depois ainda não tem as dela: refaz a mesma conta (sem a Paisagem viva, a peça adota a
   * largura da vizinha colocada antes; com ela, `widthsAt` não depende da ordem), para a margem da vizinha sair igual à da cena jogada.
   */
  placedWidths(p: Placed, board: Board, memo: Map<number, number[]>): number[] {
    const known = this.h.widths.get(p.key) ?? memo.get(p.key);
    if (known) return known;
    let out: number[];
    if (this.h.vivaOn) out = this.widthsAt(p.q, p.r, p.def, p.rot, board);
    else {
      const own = waterShape(p.def.edges, p.def.seed).widths;
      out = [0, 0, 0, 0, 0, 0, ...this.corners(p, board)];
      for (let i = 0; i < 6; i++) {
        const s = (i + p.rot) % 6;
        out[s] = own[i];
        if (!own[i]) continue;
        const o = board.get(p.q + DIRS[s][0], p.r + DIRS[s][1]);
        if (!o || o.index > p.index) continue;
        const ow = this.placedWidths(o, board, memo)[opposite(s)];
        if (ow) out[s] = ow;
      }
    }
    memo.set(p.key, out);
    return out;
  }

  nbWaterFor(at: { q: number; r: number; rot: number }, board: Board): { list: NbWater[]; sig: string } {
    const list: NbWater[] = [];
    let sig = '';
    const { x: cx, z: cz } = hexToWorld(at.q, at.r);
    const memo = new Map<number, number[]>();
    for (let w = 0; w < 6; w++) {
      const nb = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      if (!nb || !nb.def.edges.includes(T.Water)) continue;
      const widths = flowBase(this.placedWidths(nb, board, memo), nb.rot);
      const key = `${nb.def.seed}|${nb.def.edges.join('')}|${widths?.join(',') ?? ''}|${nb.def.special ?? ''}`;
      let reach = this.reachCache.get(key);
      if (reach === undefined) {
        reach = waterReach(nb.def.edges, nb.def.seed, widths, nb.def.special);
        this.reachCache.set(key, reach);
      }
      if (!reach) continue;
      // Ponto local desta peça -> mundo (giro de `at.rot` sextos) -> local da vizinha (giro de -nb.rot, menos o centro dela).
      const { x: nx, z: nz } = hexToWorld(nb.q, nb.r);
      const b = -(nb.rot * Math.PI) / 3, dx = nx - cx, dz = nz - cz;
      // Platôs da semente: a água da vizinha fica na altura dela (o Relevo e a Terra desenham tudo no nível 0), também a da vizinha
      // do outro lado de uma cachoeira, senão a emenda seca ao lado da queda, entre esta peça e uma terceira, abria um degrau.
      const rise = this.flatDraw ? 0 : (this.levelOf(nb.q, nb.r, board) - this.levelOf(at.q, at.r, board)) * LEVEL_STEP;
      list.push({ reach, edge: (w - at.rot + 6) % 6, turn: at.rot - nb.rot, ox: dx * Math.cos(b) - dz * Math.sin(b), oz: dx * Math.sin(b) + dz * Math.cos(b), rise });
      sig += `${w}:${key}:${rise};`;
    }
    return { list, sig };
  }

  hillFor(def: TileDef, at?: { q: number; r: number; rot: number }, board: Board | null = this.h.board): Pick<BuildOpts, 'hill' | 'hand' | 'skirt' | 'bay' | 'rapids' | 'lone' | 'sluice' | 'ascent' | 'nbWater' | 'tow' | 'railway' | 'steps'> & { nbSig?: string } {
    if (!this.h.hillsOn || !board) return {};
    const seedLevel = this.h.reliefMax && !this.h.pieceRelief ? (q: number, r: number) => this.levelOf(q, r, board) : undefined;
    const hand = this.h.reliefSoft ? softHill(board, def) : handHill(def, logicLevels(board, def));
    const hill = !at ? hand : this.h.reliefSoft ? softHill(board, def, at, seedLevel, LEVEL_STEP, this.swellOf) : boardHill(board, at.q, at.r, def, at.rot, seedLevel);
    const ascent = at ? this.ascentFor(def, at, board) : undefined;
    const tow = at ? this.towFor(def, at, board) : undefined, railway = !!at && this.railed(def, at, board);
    const nbw = at && this.h.reliefSoft ? this.nbWaterFor(at, board) : undefined;
    const steps = at && this.h.reliefSoft ? this.stepsFor(def, at, board, seedLevel) : undefined;
    const nbWater = nbw?.list.length ? nbw.list : undefined, nbSig = nbw?.sig;
    // Clássico: só a borda sem vizinha assentada (a queda para a casa vazia não desce a lâmina até o mar, ver `BuildOpts.lone`).
    if (!this.flatDraw) {
      if (!at) return { hill, hand };
      const sluice = this.sluiceFor(def, at, board);
      const lone = [false, false, false, false, false, false];
      for (let i = 0; i < 6; i++) {
        const w = (i + at.rot) % 6;
        // O talude de terra também sai ao ocupar a casa. A assinatura da borda retira a faixa no mesmo refazer da emenda.
        lone[i] = (def.edges[i] === T.Water || (this.h.shoreBanks && !!hill.corners)) && !board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      }
      return { hill, hand, lone, sluice, ascent, nbWater, nbSig, tow, railway, steps };
    }
    // Relevo e Terra: costa da base nas bordas abertas (a vizinha ainda não veio) e corredeira onde a água pontuada desce de nível
    // para a vizinha. A corredeira é desenhada pela peça ALTA da borda (soleira, espuma e a névoa da queda), seja ela a mais nova ou a
    // mais velha: só os dois níveis decidem, nunca a ordem das jogadas (a peça baixa não desenha nada ali, e a mais velha é refeita
    // quando a vizinha chega, porque `rapids` está na assinatura dela). Uma corredeira completa por borda.
    const skirt = [true, true, true, true, true, true];
    const bay = new Array<number | undefined>(6);
    const rapids = [0, 0, 0, 0, 0, 0];
    if (at) {
      const here = board.get(at.q, at.r);
      const mine = here?.heights ?? board.heightsOf(def, at.rot);
      const own = mine ? Math.min(...mine) : 0;
      for (let i = 0; i < 6; i++) {
        const w = (i + at.rot) % 6;
        const q = at.q + DIRS[w][0], r = at.r + DIRS[w][1];
        const nb = board.get(q, r);
        skirt[i] = !nb;
        const mouth = this.h.bays.get(hkey(q, r));
        if (!nb && mouth !== undefined) bay[i] = mouth < 0 ? -1 : (mouth + 6 - at.rot) % 6;
        if (nb && def.edges[i] === T.Water && nb.edges[opposite(w)] === T.Water) rapids[i] = Math.max(0, own - this.levelOf(nb.q, nb.r, board));
      }
    }
    return { hill, hand, skirt, bay, rapids, ascent, nbWater, nbSig, tow, railway, steps };
  }

  /**
   * Arrozal em patamares (`Theme.paddyFields.steps`): a força dos degraus em cada borda e canto desta peça de arroz. Sai só das cotas
   * do meio das peças que se tocam, então a curva de nível atravessa a emenda em qualquer ordem das jogadas.
   */
  private stepsFor(def: TileDef, at: At, board: Board, levelOf?: (q: number, r: number) => number): StepSeams | undefined {
    const { theme } = this.h;
    if (!theme?.paddyFields?.steps || !riceField(theme, this.plantOf(def, at, board))) return undefined;
    const relief = board.rules.relief, swell = this.swellOf;
    const middle = (q: number, r: number, edges: readonly T[], heights?: readonly number[]) =>
      softMiddle({ edges, heights: relief ? heights : undefined }, levelOf?.(q, r) ?? 0, swell?.(q, r) ?? 0);
    const here = board.get(at.q, at.r);
    const mid = middle(at.q, at.r, rotateEdges(def.edges, at.rot), relief ? (here && here.def === def ? here.heights : board.heightsOf(def, at.rot)) : undefined);
    // Divisa em degraus só entre dois trechos de duas bordas ou mais: o conjunto decide, igual dos dois lados.
    const runs = fieldRuns(def.edges);
    const nbs = runs.map((run, i) => {
      const w = (i + at.rot) % 6, nb = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      return run > 1 && nb && fieldRuns(nb.edges)[opposite(w)] > 1 && riceField(theme, this.plantOf(nb.def, nb, board)) ? nb : undefined;
    });
    // No canto `k`, as vizinhas das bordas `k - 1` e `k` se encostam pela borda de mundo `k + 1` da primeira.
    const round = nbs.map((b, k) => {
      const a = nbs[(k + 5) % 6], w = (k + at.rot + 1) % 6;
      return !!a && !!b && a.edges[w] === T.Field && b.edges[opposite(w)] === T.Field;
    });
    return stepSeams(mid, runs, nbs.map((n) => n && middle(n.q, n.r, n.edges, n.heights)), round);
  }

  /**
   * Comporta entre arrozais (`Theme.sluice`): por borda (origem) de plantação encaixada noutra de plantação já assentada, a diferença de
   * nível desenhada entre as duas casas (> 0: esta é a de cima). Só os dois níveis decidem, nunca a ordem: a peça mais velha é refeita
   * quando a vizinha chega, porque o valor está na assinatura (`hillSig`). Sem platô desenhado (Relevo e Terra), nada.
   */
  sluiceFor(def: TileDef, at: { q: number; r: number; rot: number }, board: Board): number[] | undefined {
    if (!this.h.theme?.sluice || !this.h.reliefMax || this.flatDraw || !this.h.levelsEnabled) return undefined;
    let out: number[] | undefined;
    const own = this.levelOf(at.q, at.r, board);
    for (let i = 0; i < 6; i++) {
      if (def.edges[i] !== T.Field) continue;
      const w = (i + at.rot) % 6;
      const nb = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      if (!nb || nb.edges[opposite(w)] !== T.Field) continue;
      const d = own - this.levelOf(nb.q, nb.r, board);
      if (d) (out ??= [0, 0, 0, 0, 0, 0])[i] = d;
    }
    return out;
  }

  /**
   * Cordada (`Theme.ascent`): bordas (origem) de prado, mata ou vila desta peça com a vila de uma peça assentada ao pé delas
   * (`villageBy`). O par de peças decide, nunca a ordem: a peça da serra é refeita quando a vila chega (o valor está na `hillSig`). A peça já assentada
   * sem serra não guarda nada, para a vila ao lado não a refazer à toa (a serra só se sabe depois da montagem: `rec.keys`).
   */
  ascentFor(def: TileDef, at: { q: number; r: number; rot: number }, board: Board): boolean[] | undefined {
    if (!this.h.theme?.ascent || this.h.theme.relief?.style !== 'serra') return undefined;
    const here = board.get(at.q, at.r);
    const rec = here && here.def === def ? this.h.baked.get(here.key) : undefined;
    if (rec && !rec.keys.includes('peak')) return undefined;
    let out: boolean[] | undefined;
    for (let i = 0; i < 6; i++) {
      if (!ASCENT_FOOT.has(def.edges[i])) continue;
      const w = (i + at.rot) % 6;
      if (villageBy(board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]), opposite(w))) (out ??= [false, false, false, false, false, false])[i] = true;
    }
    return out;
  }
  private towCache: { board: Board; n: number; chains: TowChain<Placed>[]; at: Map<number, { chain: TowChain<Placed>; i: number }> } | null = null;
  /** Canais com caminho de sirga (`Theme.towboat`), refeitos só quando o tabuleiro muda: função do tabuleiro final. */
  towMap(board = this.h.board) {
    if (!board || !townTrade || !this.h.theme?.towboat || !this.h.hillsOn) return null;
    if (this.towCache?.board !== board || this.towCache.n !== board.list.length) {
      const chains = towpaths(board.list, (p) => !p.def.special, (a, b) => this.levelOf(a.q, a.r, board) === this.levelOf(b.q, b.r, board),
        (p, corner) => this.drowned(p.q, p.r, corner, (q, r) => board.get(q, r)));
      this.towCache = { board, n: board.list.length, chains, at: new Map(chains.flatMap((chain) => chain.reaches.map((r, i) => [r.p.key, { chain, i }] as const))) };
    }
    return this.towCache;
  }
  /** O caminho de sirga nesta peça, na orientação de origem. Só a peça já no tabuleiro tem: ele nasce quando o canal passa por ela. */
  private towFor(def: TileDef, at: { q: number; r: number; rot: number }, board: Board): TowTrack | undefined {
    const here = board.get(at.q, at.r);
    if (!here || here.def !== def || board !== this.h.board) return undefined;
    const o = this.towMap(board)?.at.get(here.key);
    if (!o) return undefined;
    const { a, b } = o.chain.reaches[o.i];
    return trackOf(a, b, o.chain.side, at.rot);
  }
  private wayCache: { board: Board; last: Placed | undefined; n: number; era: number; way: Railway } | null = null;
  /** As estradas do tabuleiro e quais já são ferrovia (`Theme.railway`), refeitas só quando ele muda. */
  railWay(board = this.h.board): Railway | null {
    const rule = this.h.theme?.railway && earlyRails ? EARLY_RAILS : this.h.theme?.railway;
    if (!board || !rule || !ironRoads || !this.h.hillsOn) return null;
    // A última peça entra na conta: desfazer e pôr outra deixa a lista do mesmo tamanho.
    const c = this.wayCache, last = board.list[board.list.length - 1];
    if (c?.board !== board || c.last !== last || c.n !== board.list.length || c.era !== board.era) this.wayCache = { board, last, n: board.list.length, era: board.era, way: railway(board.list, board.era, rule) };
    return this.wayCache!.way;
  }
  /** A estrada desta peça é ferrovia? A peça no ar ou na mão já nasce de trilho quando entra numa rede dele. */
  private railed(def: TileDef, at: { q: number; r: number; rot: number }, board: Board): boolean {
    if (!def.edges.includes(T.Rail)) return false;
    const way = this.railWay(board), here = board.get(at.q, at.r);
    if (!way) return false;
    return here ? here.def === def && way.order.has(here.key) : railwayAt(way, at.q, at.r, rotateEdges(def.edges, at.rot));
  }
  /** A semente da cultura de cada peça com plantação (`core/cropKin.ts`), por tabuleiro; o `World` a zera junto do `stageCache`. */
  cropCache = new WeakMap<Board, { n: number; seeds: CropSeeds }>();
  private cropMap(board: Board): CropSeeds {
    let c = this.cropCache.get(board);
    if (!c || c.n > board.list.length) this.cropCache.set(board, (c = { n: 0, seeds: new Map() }));
    if (c.n < board.list.length) {
      growCrops(board.list, c.seeds, c.n, (k) => board.tiles.get(k));
      c.n = board.list.length;
    }
    return c.seeds;
  }
  /** De qual semente sai a cultura desta peça: assentada, a que ela tomou ao entrar; no ar, a do campo a que se uniria ali. */
  cropSeedAt(def: TileDef, at: At, board: Board | null = this.h.board): number {
    if (!board || !def.edges.includes(T.Field)) return def.seed;
    const here = board.get(at.q, at.r), seeds = this.cropMap(board);
    if (here) return here.def === def ? seeds.get(here.key) ?? def.seed : def.seed;
    return joinedCrop(at.q, at.r, rotateEdges(def.edges, at.rot), def.seed, seeds, (k) => board.tiles.get(k));
  }
  private plantOf(def: TileDef, at: At, board: Board) {
    return { edges: def.edges, seed: this.cropSeedAt(def, at, board) };
  }
  /** A cultura tomada das vizinhas na assinatura do chão (nada quando é a que a peça já tinha). */
  private cropSig(def: TileDef, at: At, board: Board | null) {
    const seed = this.cropSeedAt(def, at, board), { theme } = this.h;
    if (seed === def.seed) return '';
    const crop = tileCrop(theme, seed);
    return crop === tileCrop(theme, def.seed) ? '' : `|k:${theme.crops.indexOf(crop)}`;
  }
  stageCache: { board: Board; n: number; map: StageMap } | null = null;
  /** Estágios de todas as peças assentadas, refeitos só quando o tabuleiro cresceu (o mapa é função do tabuleiro final: sem ordem). */
  stageMap(): StageMap {
    const b = this.h.board!;
    if (!this.stageCache || this.stageCache.board !== b || this.stageCache.n !== b.list.length) this.stageCache = { board: b, n: b.list.length, map: livingStages(b) };
    return this.stageCache.map;
  }
  /** Estágios assentados ou previstos para a peça; enquanto o fantasma se move, só os encaixes. */
  stagesAt(def: TileDef, at?: { q: number; r: number; rot: number }): Stages {
    if (!this.h.vivaOn || !this.h.board || !at) return NO_STAGES;
    const here = this.h.board.get(at.q, at.r);
    if (here && here.def === def) return this.stageMap().get(here.key) ?? NO_STAGES;
    if (here) return NO_STAGES;
    const w = this.h.nbWant;
    if (w?.stages && w.board === this.h.board && w.n === this.h.board.list.length && w.def === def && w.q === at.q && w.r === at.r && w.rot === at.rot) return w.stages;
    return matchingStages(this.h.board, at.q, at.r, rotateEdges(def.edges, at.rot));
  }
  /** Quantas peças têm cada estágio máximo (0 a 3), para depuração e testes. */
  livingHistogram(): number[] {
    const h = [0, 0, 0, 0];
    if (this.h.board) for (const st of this.stageMap().values()) h[Math.max(...st)]++;
    return h;
  }
  /**
   * Assinatura do que muda só a decoração da peça: o estágio da Paisagem viva (vazio com ela desligada) e a camada dos detalhes
   * vivos (`tierOf`); na peça inicial, também o nível da vila (a praça). Quando muda, a peça é refeita sem mexer no chão (`rebakeHill`).
   */
  vsigOf(stages: Stages | null, core: number, tier: number, at?: { q: number; r: number; rot?: number; def?: TileDef }) {
    // A igreja da vizinha vai junto do marco do miolo: vira a matriz e refaz o chão. Fica aqui, e não na `hillSig`, porque ela muda
    // longe da peça nova (o marco do miolo da vizinha troca de peça) e sem as Encostas.
    const church = core && at?.def ? this.churchAt(at.def, at as At, core) : undefined;
    return `${stages ? stageSig(stages) : ''}|${core}${church ? 'i' + church.map(Number).join('') : ''}|${tier}${at && !at.q && !at.r ? `n${this.h.shownLevel}` : ''}`;
  }
  /** A praça do Centro, na peça inicial (`BuildOpts.plaza`). */
  plazaSpec(): PlazaSpec {
    const era = Math.floor(this.h.shownStage);
    return { level: this.h.shownLevel, works: this.h.shownStage > era, room: this.h.lib.centerRoom(era) };
  }
  vivaSig(def: TileDef, at?: CoreAt) {
    return this.vsigOf(this.h.vivaOn ? this.stagesAt(def, at) : null, this.coreAt(def, at), at ? this.tierOf(at.q, at.r) : 0, at && { q: at.q, r: at.r, rot: at.rot, def });
  }
  private churchMemo = new WeakMap<TileDef, Map<string, boolean>>();
  /**
   * A peça ergue igreja (ou outro marco)? Montada sem vizinhança, e sem `churchAt` (não há recursão): o marco depende só do que é dela e de
   * levar o miolo, então a resposta é função do tabuleiro final (`tests/churchyard.ts` confere com a montagem real).
   */
  private hasChurch(p: Placed): boolean {
    const { theme, lib } = this.h;
    const core = this.coreAt(p.def, p), key = `${theme.id}|${core > 0}|${p.index === 0}|${p.eraMark ?? ''}|${p.site ?? ''}|${!!p.wonder}|${!!p.spring}`;
    let memo = this.churchMemo.get(p.def);
    if (!memo) this.churchMemo.set(p.def, (memo = new Map()));
    let has = memo.get(key);
    if (has === undefined) {
      const tile = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, coreMark: lib.coreMark, villageCore: core, center: p.index === 0, special: p.def.special, eraMark: p.eraMark, site: p.site, wonder: p.wonder, spring: p.spring });
      memo.set(key, (has = tile.decos.some((d) => d.key.startsWith('landmark'))));
    }
    return has;
  }
  /** As bordas (origem) de vila do miolo cuja vizinha ergue igreja (`BuildOpts.churchAt`); sem nenhuma, indefinido. */
  churchAt(def: TileDef, at: At, core: number): boolean[] | undefined {
    const board = this.h.board;
    if (!core || !board || !this.h.theme.churchyard) return undefined;
    let out: boolean[] | undefined;
    for (let i = 0; i < 6; i++) {
      if (def.edges[i] !== T.Village) continue;
      const w = (i + at.rot) % 6, nb = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
      if (nb && this.hasChurch(nb)) (out ??= [false, false, false, false, false, false])[i] = true;
    }
    return out;
  }
  /**
   * Vila com centro (A6): peça de cada vila grande que leva o marco do miolo → tamanho da vila (`core/villageCore.ts`). Função do tabuleiro
   * final, refeita quando ele muda; zerada junto do `stageCache` (desfazer e pôr outra peça deixa a lista do mesmo tamanho).
   */
  coreCache: { board: Board; n: number; map: Map<number, number> } | null = null;
  coreMap(): Map<number, number> {
    const b = this.h.board!;
    if (!this.coreCache || this.coreCache.board !== b || this.coreCache.n !== b.list.length) this.coreCache = { board: b, n: b.list.length, map: villageCores<CoreHost>(b.list, canHostCore) };
    return this.coreCache.map;
  }
  /** O tamanho da vila se a peça leva o marco do miolo nesta casa (assentada, ou a prévia do fantasma), ou 0. */
  coreAt(def: TileDef, at?: CoreAt): number {
    if (coreBase || !this.h.board || !at || !this.h.lib.coreMark || !def.edges.includes(T.Village)) return 0;
    const here = this.h.board.get(at.q, at.r);
    if (here && here.def === def) return this.coreMap().get(here.key) ?? 0;
    if (here) return 0;
    return previewVillageCore<CoreHost>(this.h.board.list, { q: at.q, r: at.r, edges: rotateEdges(def.edges, at.rot), def, eraMark: at.eraMark, site: at.site, wonder: at.wonder }, canHostCore);
  }
  /** As peças com marco do miolo agora, [q, r, tamanho da vila], para os ganchos (`__miolo`). */
  coreCells(): [number, number, number][] {
    if (!this.h.board || coreBase || !this.h.lib.coreMark) return [];
    return [...this.coreMap()].map(([k, n]) => [...unkey(k), n] as [number, number, number]);
  }
  /**
   * Detalhes vivos (`Theme.details`): a camada da casa, de 0 (fronteira) a 3 (miolo), por quantas das casas a até 2 passos estão ocupadas
   * (`core/settled.ts`). É função do conjunto de peças assentadas, e a própria casa não conta: fantasma, queda e peça assentada leem
   * o mesmo valor. A Baixa para na camada 1 e a Média na 2 (`TIER_CAP`).
   */
  tierOf(q: number, r: number, board: Board | null = this.h.board): number {
    if (!this.h.theme.details || !board) return 0;
    if (this.h.tierForce !== null) return this.h.tierForce;
    return Math.min(TIER_CAP[this.h.quality], settledTier((a, b) => board.tiles.has(hkey(a, b)), q, r));
  }
  /** Quantas peças assentadas há em cada camada (0 a 3), para depuração e testes (`window.__tiers`). */
  tierHistogram(): number[] {
    const h = [0, 0, 0, 0];
    if (this.h.board) for (const p of this.h.board.list) h[this.tierOf(p.q, p.r)]++;
    return h;
  }

  /** Assinatura de tudo o que, na vizinhança, muda o chão da peça: o perfil, as bordas abertas e as corredeiras. */
  hillSig(def: TileDef, at: { q: number; r: number; rot: number }, board: Board | null = this.h.board) {
    const o = this.hillFor(def, at, board);
    // `v:` é o viaduto de paisagem que passa pela casa (lido sempre do tabuleiro de agora: a prévia num tabuleiro hipotético não o muda).
    const margins = bandMargins(this.h.theme, def, at, board, (p) => this.cropSeedAt(p.def, p, board));
    const crop = this.cropSig(def, at, board);
    return `${hillSignature(o.hill)}|${o.skirt?.map(Number).join('') ?? ''}|${o.bay?.join(',') ?? ''}|${o.rapids?.join(',') ?? ''}|${o.lone?.map(Number).join('') ?? ''}|${o.sluice?.join(',') ?? ''}|a:${o.ascent?.map(Number).join('') ?? ''}|n:${o.nbSig ?? ''}|v:${this.h.spanSig(at)}${margins ? '|f:' + margins : ''}${towSig(o.tow)}${stepSig(o.steps)}${crop}${o.railway ? RAIL_MARK : ''}`;
  }
  /**
   * Quanto o chão sobe nesse ponto do mundo (já deslocado pelo fluido): a soma da encosta da peça que o cobre. `falling` é a peça que acaba de
   * tocar o chão, que ainda não está entre as assentadas (`surfaces`).
   */
  riseAt(x: number, z: number, falling?: { key: number; hill?: HillSurface }): number {
    if (!this.h.hillsOn || !this.h.board || !(this.h.surfaces.size || falling)) return 0;
    let ux = x, uz = z;
    if (this.h.unwarp) {
      const u = this.h.unwarp(x, z, UNWARP_OUT);
      ux = u[0];
      uz = u[1];
    }
    // `worldToHex` sem alocar tupla.
    const qf = ((2 / 3) * ux) / HEX_R;
    const rf = (-ux / 3 + (SQRT3 / 3) * uz) / HEX_R;
    const sf = -qf - rf;
    let q = Math.round(qf), r = Math.round(rf);
    const s = Math.round(sf), dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
    if (dq > dr && dq > ds) q = -r - s;
    else if (dr > ds) r = -q - s;
    const p = this.h.board.get(q, r);
    const hill = p && (falling?.key === p.key ? falling.hill : this.h.surfaces.get(p.key));
    if (!p || !hill || hill.flat) return 0;
    const dx = ux - 1.5 * HEX_R * q, dz = uz - SQRT3 * HEX_R * (r + q * 0.5);
    const c = COS6[p.rot], sn = SIN6[p.rot];
    return hill.at(dx * c + dz * sn, -dx * sn + dz * c);
  }

  /**
   * Sentido da correnteza (por borda, no mundo) de uma peça em (q, r): herda das vizinhas
   * já colocadas, para o rio descer na mesma direção de peça em peça. Peças assentadas
   * nunca mudam; se duas correntezas opostas se encontram, a peça nova vira remanso.
   */
  flowAt(q: number, r: number, edges: readonly T[], ownLevel?: number, idx = Infinity, spring = false) {
    const known = [0, 0, 0, 0, 0, 0];
    const own = ownLevel ?? this.levelOf(q, r);
    // Águas que descem: a correnteza vem do núcleo (nascentes e curso que só desce); água fora do curso fica parada, sem correnteza.
    if (this.h.pieceRelief && this.h.board?.rules.springs) {
      if (!edges.includes(T.Water)) return known;
      const st = idx === Infinity && !this.h.board.get(q, r) ? this.h.board.waterNow({ q, r, edges, level: own, spring }) : this.waterOf();
      return st.flow.get(hkey(q, r))?.slice() ?? known;
    }
    for (let i = 0; i < 6; i++) {
      if (edges[i] !== T.Water) continue;
      // Relevo (R2): a água só desce. Onde a vizinha é mais baixa ela sai, onde é mais alta ela entra, sem olhar a ordem
      // (a vizinha chega à mesma conclusão pelo nível, então as duas concordam).
      const nb = this.h.pieceRelief ? this.h.board?.get(q + DIRS[i][0], r + DIRS[i][1]) : undefined;
      const nl = this.h.pieceRelief ? (nb && nb.index < idx ? this.levelOf(nb.q, nb.r) : own) : this.levelOf(q + DIRS[i][0], r + DIRS[i][1]);
      if (nl !== own) {
        known[i] = own > nl ? 1 : -1;
        continue;
      }
      const nf = this.h.flows.get(hkey(q + DIRS[i][0], r + DIRS[i][1]));
      if (nf && nf[opposite(i)]) known[i] = -nf[opposite(i)];
    }
    return resolveFlow(edges, known);
  }

  /** Estado da água do tabuleiro (núcleo), guardado até a próxima peça. */
  waterMemo: { board: Board; n: number; st: WaterState } | null = null;
  waterOf(): WaterState {
    const b = this.h.board!;
    if (!this.waterMemo || this.waterMemo.board !== b || this.waterMemo.n !== b.list.length) this.waterMemo = { board: b, n: b.list.length, st: b.waterNow() };
    return this.waterMemo.st;
  }
  /**
   * Meia-largura da água por borda (mundo) de uma peça em (q, r): a da vizinha já colocada
   * onde ela existe, senão a da própria peça. Assim o rio muda de largura de peça em peça
   * sem degrau, e a boca larga de um lago emenda com o lago ao lado.
   */
  widthsAt(q: number, r: number, def: TileDef, rot: number, board = this.h.board, viva = this.h.vivaOn) {
    const own = waterShape(def.edges, def.seed).widths;
    // Os seis últimos valores são os cantos alagados (ver `BuildOpts.widths`).
    const out: number[] = Array(12).fill(0);
    if (!own.some(Boolean)) return out;
    const candidate = { q, r, def, rot, edges: rotateEdges(def.edges, rot), heights: board?.get(q, r)?.heights ?? (this.h.pieceRelief ? board?.heightsOf(def, rot) : undefined) };
    const at = (aq: number, ar: number) => aq === q && ar === r ? candidate : board?.get(aq, ar);
    const stage = (p: { q: number; r: number; edges: readonly T[] }) => DIRS.reduce((n, [dq, dr], side) =>
      n + Number(p.edges[side] === T.Water && at(p.q + dq, p.r + dr)?.edges[opposite(side)] === T.Water), 0);
    const ownStage = viva ? stage(candidate) : 0;
    for (let i = 0; i < 6; i++) {
      const s = (i + rot) % 6;
      out[s] = own[i];
      if (!own[i]) continue;
      const nq = q + DIRS[s][0], nr = r + DIRS[s][1], other = opposite(s);
      if (viva) {
        const nb = at(nq, nr);
        if (!nb || nb.edges[other] !== T.Water) continue;
        const base = waterShape(nb.def.edges, nb.def.seed).widths[(other - nb.rot + 6) % 6];
        const gain = 0.04 + 0.025 * (Math.min(3, Math.max(ownStage, stage(nb))) - 1);
        // A boca comum cresce com o estágio maior, deixando terra antes dos cantos.
        out[s] = Math.min(0.43, Math.max(own[i], base) + gain);
      } else {
        const nw = this.h.widths.get(hkey(nq, nr));
        if (nw?.[other]) out[s] = nw[other];
      }
    }
    for (let s = 0; s < 6; s++) out[6 + s] = Number(this.drowned(q, r, s, at));
    return out;
  }

  private corners(p: { q: number; r: number }, board: Board | null) {
    return DIRS.map((_, s) => Number(this.drowned(p.q, p.r, s, (q, r) => board?.get(q, r))));
  }

  /**
   * As larguras que uma peça assentada tem de ter agora. Sem a Paisagem viva as bocas ficam como na hora em que ela pousou (a vizinha
   * nova é que se ajusta), mas o canto entre três rios só fecha com a terceira peça: ele é sempre o do tabuleiro de agora.
   */
  widthsNow(p: Placed): number[] {
    const old = this.h.vivaOn ? undefined : this.h.widths.get(p.key);
    return old ? [...old.slice(0, 6), ...this.corners(p, this.h.board)] : this.widthsAt(p.q, p.r, p.def, p.rot);
  }

  /**
   * Canto alagado (entre as bordas `s` e `s + 1` do mundo): três peças de rio em volta dele, com água nas três divisas e no mesmo nível. As
   * três chegam à mesma conclusão. No Relevo e na Terra a altura é a da peça. Entre alturas diferentes a água desce: com as Encostas
   * (`flatDraw`) há uma corredeira na divisa (`rapids`, a mesma conta de nível), e é na margem do canto que as pedras dela se apoiam.
   */
  private drowned(q: number, r: number, s: number, at: (q: number, r: number) => { edges: readonly T[]; heights?: readonly number[] } | undefined) {
    const relief = this.h.pieceRelief;
    if (!RIO.continuo || (relief && !this.flatDraw)) return false;
    const wet = (p: { edges: readonly T[] } | undefined, side: number) => p?.edges[side % 6] === T.Water && p.edges[(side + 1) % 6] === T.Water;
    const [aq, ar] = [q + DIRS[s][0], r + DIRS[s][1]], [bq, br] = [q + DIRS[(s + 1) % 6][0], r + DIRS[(s + 1) % 6][1]];
    const level = (lq: number, lr: number) => (relief ? Math.min(...(at(lq, lr)?.heights ?? [0])) : this.levelOf(lq, lr));
    return wet(at(q, r), s) && wet(at(aq, ar), s + 2) && wet(at(bq, br), s + 4) && level(aq, ar) === level(q, r) && level(bq, br) === level(q, r);
  }

  /** Peças de rio que a jogada muda. Com a Paisagem viva, uma emenda nova também pode alargar as outras bocas da vizinha. */
  channelNeighbors(p: Placed, board: Board) {
    const out = new Set<Placed>();
    if (!p.edges.includes(T.Water)) return out;
    const collect = (from: Placed) => {
      for (const [side, [dq, dr]] of DIRS.entries()) {
        if (from.edges[side] !== T.Water) continue;
        const nb = board.get(from.q + dq, from.r + dr);
        if (nb?.edges[opposite(side)] === T.Water) out.add(nb);
      }
    };
    collect(p);
    if (this.h.vivaOn) for (const nb of [...out]) collect(nb);
    out.delete(p);
    return out;
  }

  channelChanged(p: Placed, next: readonly number[]) {
    const old = this.h.widths.get(p.key);
    return !!old && next.some((w, i) => w !== old[i]);
  }
}
