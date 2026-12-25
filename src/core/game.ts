import { type BlessingId, blessingOffer } from './blessings';
import { Board, isFlagPiece, type PlaceResult, type Rules } from './board';
import { unkey } from './hex';
import { chart, channelTile } from './ports';
import { mulberry32, type Rng } from './rng';
import { generateSites } from './sites';
import { generateHiddenSprings } from './water';
import { type SpecialKind, specialSlots, specialTile } from './specials';
import { routePosts } from './routes';
import type { TerraView } from './terra';
import { T, generateTile, rotateEdges, type TileDef } from './tiles';

interface Move {
  q: number;
  r: number;
  rot: number;
  score: number;
}

export class Game {
  readonly board: Board;
  readonly rng: Rng;
  stack: number;
  current: TileDef | null;
  next: TileDef;
  rot = 0;
  placedCount = 0;
  discarded = 0;
  finalSupplyBonus = 0;
  private drawn = 0;
  /**
   * Escolhas de era ainda por fazer, a mais antiga primeiro. Não travam a partida: a carta
   * vale da jogada seguinte à escolha em diante, e o save guarda a escolha junto da jogada
   * depois da qual ela foi feita.
   */
  offers: [BlessingId, BlessingId][] = [];
  /** Índice da pilha → peça especial liberada que sai nele. */
  private slots: Map<number, SpecialKind>;

  constructor(
    readonly seed: number,
    readonly rules: Rules,
    /** Peças especiais liberadas que entram nesta partida (vazio no Desafio do dia). */
    readonly specials: readonly SpecialKind[] = [],
  ) {
    this.rng = mulberry32(seed);
    this.slots = specialSlots(seed, specials);
    this.board = new Board(rules, seed);
    if (rules.routes) this.board.posts = routePosts(seed);
    const starter: TileDef = {
      edges: [T.Grass, T.Grass, T.Forest, T.Forest, T.Field, T.Village],
      seed: Math.floor(this.rng() * 2 ** 31),
      quest: null,
    };
    if (rules.riverTrade) {
      const map = chart(seed, rules.layout);
      starter.edges = map.edges;
      this.board.ports = map.ports;
    }
    this.board.placeRaw(0, 0, starter, 0);
    this.board.computeGroups();
    this.board.sites = generateSites(seed, rules.sites, rules.siteScale);
    if (rules.relief && rules.springs) this.board.springSites = generateHiddenSprings(seed, rules.hiddenSprings);
    this.stack = rules.startTiles;
    this.current = this.draw();
    this.next = this.draw();
  }

  get over() {
    return this.current === null;
  }

  /**
   * Cada peça tem um gerador próprio (semente + índice). A mão e o mirante leem a
   * mesma sequência; só a decisão de manter a missão depende do estado da partida.
   */
  private deal(index: number) {
    const rng = mulberry32((this.seed + Math.imul(index, 0x9e3779b1)) >>> 0);
    const kind = this.slots.get(index);
    if (kind) return { def: specialTile(rng, kind), roll: 1 };
    if (this.rules.riverTrade) {
      const def = channelTile(rng, index, this.rules.layout);
      if (def) return { def, roll: 1 };
    }
    const roll = rng();
    const def = generateTile(rng, true, this.rules.waterChance, this.rules.railChance);
    return { def, roll };
  }

  private draw(): TileDef {
    const { def, roll } = this.deal(++this.drawn);
    if (!def.quest) return def;
    // H1 (desligada): a peça com bandeira não disputa as vagas de missão.
    if (isFlagPiece(this.rules, def.quest)) {
      if (roll >= this.rules.questChance) def.quest = null;
      return def;
    }
    // Missões ainda na mão (atual e próxima) contam para o limite.
    let pending = 0;
    for (const t of new Set([this.current, this.next])) if (t?.quest && !isFlagPiece(this.rules, t.quest)) pending++;
    const active = this.board.activeQuests().length + pending;
    if (!(active < this.rules.maxQuests && roll < this.rules.questChance)) def.quest = null;
    return def;
  }

  /**
   * As `n` peças depois da próxima, sem sorteá-las (o mirante as mostra). Só as bordas:
   * a missão de cada uma depende do estado da partida quando ela for sorteada.
   */
  upcoming(n: number): TileDef[] {
    const out: TileDef[] = [];
    for (let k = 1; k <= n; k++) {
      const { def } = this.deal(this.drawn + k);
      out.push({ ...def, quest: null });
    }
    return out;
  }

  currentEdges() {
    return this.current ? rotateEdges(this.current.edges, this.rot) : null;
  }

  rotate(dir: 1 | -1) {
    this.rot = (this.rot + dir + 6) % 6;
  }

  check(q: number, r: number) {
    const edges = this.currentEdges();
    return this.current && edges ? this.board.checkDef(q, r, this.current, this.rot) : null;
  }

  /**
   * O que a jogada renderia em (q, r) com o giro atual, sem colocar a peça e sem mexer
   * na pilha, nas rotas pagas ou na sequência. O total inclui o bônus pela pilha restante.
   */
  preview(q: number, r: number): PlaceResult | null {
    return this.previewAt(q, r, this.rot);
  }

  private previewAt(q: number, r: number, rot: number): PlaceResult | null {
    const def = this.current;
    if (!def) return null;
    if (!this.board.checkDef(q, r, def, rot).valid) return null;
    const board = this.board.clone();
    const res = board.place(q, r, def, rot);
    if (this.goalComplete(board)) {
      const left = Math.max(0, this.stack + (this.rules.fixedStack ? 0 : res.tilesGained) - 1);
      const bonus = left * this.rules.leftoverPoints;
      res.points += bonus;
      res.leftoverBonus = bonus;
    }
    return res;
  }

  /** Terra contínua: as manchas, as bordas abertas e o fechamento da jogada em (q, r) com o giro atual, e a umidade que sobe (para o fantasma). */
  terraView(q: number, r: number): TerraView | null {
    const def = this.current;
    if (!def || !this.rules.terra || !this.board.checkDef(q, r, def, this.rot).valid) return null;
    return this.board.terraView(q, r, def, this.rot);
  }

  place(q: number, r: number): PlaceResult | null {
    const def = this.current;
    if (!def) return null;
    const c = this.check(q, r);
    if (!c?.valid) return null;
    const era = this.board.era;
    const res = this.board.place(q, r, def, this.rot);
    this.placedCount++;
    // Uma jogada pode abrir mais de uma era; cada uma traz a sua escolha. Cartas já escolhidas
    // ou ainda na mesa não voltam.
    if (this.rules.blessings) for (let e = era + 1; e <= this.board.era; e++) this.offers.push(blessingOffer(this.seed, e, [...this.board.blessings, ...this.offers.flat()]));
    if (this.rules.fixedStack) res.tilesGained = 0;
    if (!this.rules.infinite) this.stack += res.tilesGained - 1;
    // O último sítio ou frete encerra a partida e a pilha restante vira pontos.
    if (this.goalComplete(this.board)) {
      const bonus = Math.max(0, this.stack) * this.rules.leftoverPoints;
      this.finalSupplyBonus = bonus;
      this.board.score += bonus;
      res.points += bonus;
      res.leftoverBonus = bonus;
      this.stack = 0;
    }
    this.advance();
    return res;
  }

  private goalComplete(board: Board): boolean {
    if (this.rules.riverTrade) return board.ports.length > 0 && board.ports.every((p) => p.delivered);
    return this.rules.endOnSites && board.sites.length > 0 && board.sitesLeft() === 0;
  }

  /** Escolhe a carta 0 ou 1 da escolha de era mais antiga; devolve a carta, ou null se não havia escolha. */
  choose(pick: number): BlessingId | null {
    const offer = this.offers.shift();
    if (!offer) return null;
    const id = offer[pick === 1 ? 1 : 0];
    this.board.bless(id);
    return id;
  }

  /** Avança para a próxima peça. */
  private advance() {
    this.rot = 0;
    this.current = this.stack > 0 ? this.next : null;
    this.next = this.draw();
  }

  /** Descarta a peça atual quando ela não cabe em lugar nenhum. */
  discardIfStuck(): boolean {
    if (!this.current || this.hasAnyMove(this.current)) return false;
    this.discarded++;
    if (!this.rules.infinite) this.stack -= 1;
    this.advance();
    return true;
  }

  hasAnyMove(def: TileDef) {
    for (const k of this.board.frontier) {
      const [q, r] = unkey(k);
      for (let rot = 0; rot < 6; rot++) if (this.board.checkDef(q, r, def, rot).valid) return true;
    }
    return false;
  }

  /**
   * As `n` melhores casas para a peça atual ("Onde encaixa"), com o giro e os pontos reais da
   * jogada (a mesma conta de `place`, sobre uma cópia do tabuleiro). Determinística: não usa
   * sorteio, não mexe em nada e, para cada casa, fica com o melhor giro. `tiles` são as peças
   * que a jogada devolve (0 nos modos em que a pilha não cresce), para a etiqueta. A ordem é só
   * pelos pontos: contar cada peça como 40 pontos (R6) foi medido com as regras v15 e não rendeu
   * mais (docs/propostas/regras/PLANO.md). Desempate estável: mais pontos, depois menor q,
   * menor r e menor giro.
   */
  rankMoves(n: number): (Move & { points: number; tiles: number })[] {
    const job = this.rankMovesJob(n);
    while (!job.step(Infinity)) {
      // de uma vez
    }
    return job.moves;
  }

  /**
   * O mesmo `rankMoves`, em fatias (O9): com 300 peças a conta leva de 30 ms (Clássico) a 130 ms (Terra) num computador e
   * várias vezes isso num celular, e de uma vez trava o quadro. `step(cells)` confere até `cells` casas da fronteira e
   * devolve `true` quando acabou; aí `moves` tem a resposta, igual à de `rankMoves`. A fronteira é copiada ao pedir:
   * se a partida mudar no meio (jogada, giro, desfazer), quem chama joga o pedido fora.
   */
  rankMovesJob(n: number): { step(cells: number): boolean; moves: (Move & { points: number; tiles: number })[] } {
    const def = this.current;
    const cells = def && n > 0 ? [...this.board.frontier] : [];
    const out: (Move & { points: number; tiles: number })[] = [];
    const counts = !this.rules.fixedStack && !this.rules.infinite;
    let i = 0;
    const job = {
      moves: [] as (Move & { points: number; tiles: number })[],
      step: (count: number) => {
        for (let c = 0; c < count && i < cells.length; c++, i++) {
          const [q, r] = unkey(cells[i]);
          let best: (Move & { points: number; tiles: number }) | null = null;
          for (let rot = 0; rot < 6; rot++) {
            const res = this.previewAt(q, r, rot);
            if (res && (!best || res.points > best.points)) best = { q, r, rot, score: res.points, points: res.points, tiles: counts ? res.tilesGained : 0 };
          }
          if (best) out.push(best);
        }
        if (i < cells.length) return false;
        out.sort((a, b) => b.points - a.points || a.q - b.q || a.r - b.r);
        job.moves = out.slice(0, n);
        return true;
      },
    };
    return job;
  }

  /**
   * Jogada gulosa (modo demonstração e teste de carga). O desempate usa um gerador à parte
   * (Math.random por padrão), para não mexer na sequência de peças.
   */
  bestMove(rand: () => number = Math.random): Move | null {
    const def = this.current;
    if (!def) return null;
    let best: Move | null = null;
    for (const k of this.board.frontier) {
      const [q, r] = unkey(k);
      for (let rot = 0; rot < 6; rot++) {
        const c = this.board.checkDef(q, r, def, rot);
        if (!c.valid) continue;
        // Terra contínua: o que paga é a continuidade das emendas (os pontos de cada uma), não só o terreno igual.
        const score = c.terra
          ? c.terra.pay.reduce((a, b) => a + b, 0) * 0.3 - (c.neighbors - c.matches) * 2 + (c.terra.perfect ? c.neighbors : 0) + (c.water?.gain ?? 0) * 0.3 + rand() * 0.5
          : c.matches * 3 - (c.neighbors - c.matches) * 2 + (c.matches === c.neighbors ? c.neighbors : 0) + (c.water?.gain ?? 0) * 0.3 + rand() * 0.5;
        if (!best || score > best.score) best = { q, r, rot, score };
      }
    }
    return best;
  }
}
