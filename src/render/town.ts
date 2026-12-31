// Gente com destino e rebanhos em marcha (tabuleiro vivo, levas 1 e 2). O elenco mora perto de onde a câmera olha: cada morador nasce à
// porta de uma casa, vai a algum lugar (a lavoura, a feira, o cais, a mata, outra casa), faz o que foi fazer e volta com a carga. O
// pastor leva os bichos de um prado a outro, com o cão atrás. Com `day` (leva 2) a hora, a estação e a chuva mandam na rotina
// (`townDay.ts`), há feira ao meio-dia, lanterna ao escurecer, e quem está perto olha a peça que pousa. Os caminhos saem da grade de cada peça (`walkGrid.ts`). É só aparência:
// sorteio passageiro, fora do save e das regras, e tudo anda pelo `dt` do mundo (invariantes 3 e 13). Sem three: `life.ts` desenha.
import { DIRS, hexToWorld, hkey, opposite, worldToHex } from '../core/hex';
import type { Board, Placed } from '../core/board';
import { T } from '../core/tiles';
import type { Fete, Feter } from './fete';
import { warpPath, type Warp } from './fluid';
import { DAY, FAIR, hourOf, pickJobs, WINTER_STAY, type Job } from './townDay';
import type { Trade } from '../themes/types';
import { STOCK, TRADES, type Stock } from './trade';
import { gatePoint, sectorOf, WalkGrid, type SpotKind, type WalkGround } from './walkGrid';
import { spinTo, steer, turn } from './turning';

type V2 = [number, number];

/** Até onde se procura, em volta de quem passeia na rua, a peça ao lado que põe algo para cá da divisa. */
const OVERHANG = 0.3;
/** A chegada do passeio: até onde do ponto livre mais perto se procura (e quantos pontos ao menos), de quanto em quanto, em quantos rumos, até onde se olha, o mínimo à frente, e o que custam a meia-volta e a distância. */
const ARRIVE = { reach: 0.45, few: 12, apart: 0.1, ways: 24, view: 1.4, nose: 0.6, turn: 0.3, away: 0.5 };
/** O que é lugar para passear, e não um vão entre casas: a área que se alcança andando dali (a peça tem 2,6) e o passo da conta. */
const ROOM = { area: 0.3, step: 0.05 };
/** Teto do elenco e quanto dele cabe numa peça de vila. */
export const CAST_MAX = 150;
const TILE_CAST = 7;
/** Rebanhos em marcha à vista, um a cada tantas peças em volta do foco. */
const HERDS_MAX = 5, HERD_TILES = 16;
/** Passagens testadas em cada borda (deslocamento a partir do meio). */
const GATES = [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.32, -0.32];
/** Dois moradores que se cruzam a menos disto param para conversar, com esta chance por encontro. */
const CHAT_NEAR = 0.075, CHAT_CHANCE = 0.4;

export const TOWN_KITS = ['folk:walk', 'folk:sack', 'folk:basket', 'folk:moca', 'folk:hoe', 'folk:axe', 'folk:watch', 'folk:barrow'] as const;
type TownKit = (typeof TOWN_KITS)[number];
/** Viajantes: um grupo a cada tanto, no máximo, e por quanto tempo ele espera o chão da peça nova ficar pronto (segundos do mundo). */
const GUESTS_EVERY = 24, GUESTS_WAIT = 8;

interface TownHost {
  warp: Warp | null;
  levelOf(q: number, r: number): number;
  /** Altura do chão no ponto (casa, rampa e encosta) e a da via sobre ele. */
  lift(x: number, z: number): number;
  /** A mesma altura sem a encosta (quem desenha o bicho a soma, com a inclinação do corpo). */
  low(x: number, z: number): number;
  roadY(rails: boolean): number;
  has(kit: string): boolean;
  /** 0 a 1: quanto chove ou neva no ponto. */
  wet(x: number, z: number): number;
}

export interface Leg {
  e: number;
  off: number;
}

/** O que anda pela grade: a peça e a região de agora, o traçado dentro dela e as bordas que faltam. */
interface Body {
  tile: Placed;
  region: number;
  legs: Leg[];
  /** Onde a viagem acaba, na orientação de origem da última peça. */
  goal: V2;
  /** Traçado na peça: x, y, z intercalados, no mundo; e o comprimento acumulado. */
  route: number[];
  cum: number[];
  k: number;
  d: number;
  /** Ponto da peça (origem) onde o traçado de agora acaba. */
  end: V2;
  speed: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** O chão da peça mudou: a altura do traçado é lida de novo. */
  stale: boolean;
}

interface Walker extends Body {
  home: Placed;
  door: V2;
  /** `entrega` leva a carga à oficina; `carreto` sai dela com o carrinho. */
  job: Job | 'entrega' | 'carreto';
  phase: 'ida' | 'la' | 'volta' | 'casa';
  back: Leg[];
  kit: TownKit;
  /** O que leva nas mãos; no escuro a lanterna toma o lugar dele no desenho (`kit`). */
  load: TownKit;
  /** Vaga dele no lote do kit; -1 = fora de cena. */
  slot: number;
  wait: number;
  shirt: number;
  /** Beira da rua por onde anda e o quanto dela já tomou. */
  lane: number;
  side: number;
  /** Parte da velocidade dele em que vai agora (0 = parado). */
  pace: number;
  /** O que a rua pede: passo para não pisar em quem vai na frente e desvio para o lado. */
  hold: number;
  dodge: number;
  /** O lugar de lado, na mesma medida de `side`, de quem saiu da frente de um comboio; null = na mão dele. */
  aside: number | null;
  /** Quanto a cabeça e o corpo estão virados, olhando em volta. */
  look: number;
  /** 0 a 1: cresce ao sair de casa, encolhe ao entrar ou ao sair de perto da câmera. */
  vis: number;
  leaving: boolean;
  watch: boolean;
  talk: Walker | null;
  chatAfter: number;
  /** Com quem saiu, e a quantos passos atrás vai: o grupo trabalha junto e volta junto. */
  lead: Walker | null;
  /** Onde fica o destino da ida (quem vem junto escolhe um ponto ao lado). */
  dest: Node | null;
  /** Passo e fase de cada um (para o corpo não andar em coro). */
  beat: number;
  /** Hora de largar o que faz e voltar para casa (fim da lida, noite, chuva); Infinity = ninguém o chamou. */
  recall: number;
  /** Hora de atender ao sino da feira, estando na rua. */
  invite: number;
  /** Apressa o passo até chegar em casa. */
  hurry: boolean;
  /** Para onde se vira quando chega (a banca, a porta), no mundo. */
  face: V2 | null;
  /** Olha a peça que pousou, de `from` a `until`; com `joy`, festeja. */
  gaze: { x: number; z: number; from: number; until: number; joy: boolean } | null;
  /** Viajante que chegou pela estrada (some na casa onde se hospeda) ou carreteiro (some na oficina): não conta nas vagas da vila. */
  guest: boolean;
  /** Carga dos ofícios em cadeia, e quantos volumes dela. */
  cargo: { good: Trade; n: number } | null;
}

interface Beast {
  x: number;
  y: number;
  z: number;
  heading: number;
  spin?: number;
  speed: number;
  /** Lugar na fila (distância atrás do pastor e lado), e onde pasta no descanso. */
  back: number;
  side: number;
  /** Em marcha: onde vai no rastro do pastor (distância andada) e a que distância do meio dele. Null = solto, fora da fila. */
  s: number | null;
  off: number;
  rest: V2 | null;
  /** O pastor parou longe dele: ainda vai até a fila em vez de pastar onde está. */
  late: boolean;
  /** Barrado a caminho da fila: entra nela pela saída do pasto, e não muda de ideia no meio. */
  round: boolean;
  /** Rumo que ele quer tomar. */
  aim?: number;
  graze: number;
  tint: number;
  beat: number;
  stuck: number;
  /** Na festa: o mais perto que chegou do lugar aonde vai, e há quanto tempo não passa disso. */
  best?: number;
  held?: number;
  /** Quem ele é no rebanho em festa. */
  role?: Feter;
}

interface Herd extends Body {
  /** O rebanho em festa (`fete.ts`). */
  fete: boolean;
  beasts: Beast[];
  dog: Beast;
  /** Descansa em fila, sem se espalhar pelo pasto (`Fete.stays`). */
  halted?: boolean;
  /** O caminho do pastor desde que saiu, do ponto mais novo ao mais velho, cada um com a distância andada até ali. */
  trail: { x: number; z: number; s: number }[];
  /** Peças da marcha de agora, da saída ao prado de chegada. */
  claim: number[];
  wait: number;
  vis: number;
  leaving: boolean;
}

export interface Node {
  p: Placed;
  g: WalkGrid;
  region: number;
  leg: Leg | null;
  parent: number;
  depth: number;
}

/** Quantos acompanham quem sai de casa: mais da metade sai só; o resto, de dois em dois ou de três em três. */
const company = () => (Math.random() < 0.55 ? 0 : Math.random() < 0.6 ? 1 : 2);

/** Quanto a mais anda quem corre para casa. */
const HURRY = 1.55;
/** Passo natural: alcance da vista e folga entre duas pessoas; quanto do passo ganha e perde por segundo. */
const EASY = { see: 0.1, room: 0.028, go: 1.5, stop: 2.6 };

/** Dar passagem a quem vai pela estrada: até onde se olha à frente e atrás dele, a folga, a distância do meio do corpo que dá no vão da fila e quanto a pessoa se afasta do caminho dela; tudo no tamanho de perto. */
const WAY = { ahead: 0.26, behind: 0.1, room: 0.018, gap: 0.06, most: 0.085 };
/** Quem ocupa a estrada neste quadro: carro ou figura de fila (`Life.convoys`), com a meia largura e o tamanho da vez. */
export type Convoy = { x: number; z: number; heading: number; half: number; size: number; moving: boolean };


export class Town {
  /** Chão de cada peça, posto pelo `World` quando ela é montada ou refeita. */
  private grounds = new Map<number, WalkGround>();
  private grids = new Map<number, WalkGrid>();
  private wanted = new Set<number>();
  cast: Walker[] = [];
  herds: Herd[] = [];
  /** O rebanho em festa do tema (`Theme.fete`); null = não tem. Só um por vez vai enfeitado. */
  fete: Fete | null = null;
  /** Quem ocupa cada vaga do lote de cada kit; null = vaga livre. */
  readonly slots: Record<TownKit, (Walker | null)[]> = { 'folk:walk': [], 'folk:sack': [], 'folk:basket': [], 'folk:moca': [], 'folk:hoe': [], 'folk:axe': [], 'folk:watch': [], 'folk:barrow': [] };
  /** Bichos por rebanho e cores deles; o `Life` escolhe pelo tema. */
  herdSize = 12;
  /** Distância entre eles na fila. */
  herdGap = 0.04;
  /** O comprimento do bicho. */
  herdLong = 0.084;
  /** Quanto a fila da festa se estica: de longe os bichos são desenhados maiores (`Life.grow`). */
  stretch = 1;
  tints = 1;
  shirts = 1;
  /** Gente dentro de casa (noite): só os vigias seguem na rua, e o rebanho deita. */
  asleep = false;
  /** Leva 2 ligada: a rotina segue a hora, a estação e a chuva, e a vila responde à jogada. */
  day = false;
  /** Passo natural (`easyGait`): ganha e perde velocidade aos poucos, freia na curva e dá passagem a quem vem. */
  easy = false;
  /** Carros e filas que andam na estrada, um por corpo (só com `easy`). */
  convoy: Convoy[] = [];
  /** Estação desenhada (0 a 3), se já escureceu e se há lanterna no tema. */
  season = 0;
  dark = false;
  lamps = false;
  private hour: ReturnType<typeof hourOf> | null = null;
  /** A feira de agora: o meio dela no mundo, até quando dura e os lugares ainda livres em volta. */
  fair: { p: Placed; region: number; x: number; z: number; until: number; places: V2[] } | null = null;
  private nextFair = 0;
  /** Ofícios em cadeia do tema (leva 3); vazio = ninguém entrega nada. E os montes de carga à vista. */
  trades: readonly Trade[] = [];
  stocks: Stock[] = [];
  private landings: { p: Placed; side: number; until: number; at?: V2 }[] = [];
  private nextGuests = 0;
  private board: Board | null = null;
  private homes: { p: Placed; n: number }[] = [];
  private near = 0;
  private focus = { x: 0, z: 0, r: 8, at: -1 };
  private time = 0;
  private tick = 0;

  constructor(private h: TownHost) {}

  /** Outra partida ou outro tema: tudo sai. */
  reset() {
    this.grounds.clear();
    this.grids.clear();
    this.wanted.clear();
    this.board = null;
    this.cast = [];
    this.herds = [];
    this.homes = [];
    this.fair = null;
    this.landings = [];
    this.stocks = [];
    this.nextFair = this.nextGuests = 0;
    this.focus.at = -1;
    for (const k of TOWN_KITS) this.slots[k].length = 0;
  }

  setGround(key: number, g: WalkGround | null) {
    if (g) this.grounds.set(key, g);
    else this.grounds.delete(key);
    this.grids.delete(key);
    for (const b of this.cast) if (b.tile.key === key) b.stale = true;
    for (const b of this.herds) if (b.tile.key === key) b.stale = true;
    for (const o of this.stocks) if (o.p.key === key) o.stale = true;
  }

  /** O que barra o caminho mudou de forma (virada de era, monumento, maravilha): a grade da peça, ou de todas, é medida de novo conforme alguém passa. */
  refit(key?: number) {
    if (key === undefined) this.grids.clear();
    else this.grids.delete(key);
  }

  sync(board: Board) {
    this.board = board;
    this.focus.at = -1;
    // O desfazer traz peças novas em folha: quem está numa que continua igual segue o caminho; quem perdeu o chão ou a casa sai.
    const same = (p: Placed) => {
      const n = board.tiles.get(p.key);
      return n && n.rot === p.rot && n.def.seed === p.def.seed ? n : null;
    };
    for (const w of [...this.cast]) {
      const tile = same(w.tile), home = same(w.home);
      if (tile && home) [w.tile, w.home] = [tile, home];
      else this.drop(w);
    }
    this.herds = this.herds.filter((o) => {
      const tile = same(o.tile);
      if (tile) o.tile = tile;
      // O rebanho ocupa também as peças em volta: perdeu o chão de um bicho ou do cão, ou o rastro por onde a fila em festa ainda passa, sai de cena,
      // senão alguém ficaria no ar.
      if (tile && ([...o.beasts, o.dog].some((b) => !this.spot(b.x, b.z)) || (o.fete && (o.wait <= 0 || o.halted) && this.under(o).has(-1)))) o.leaving = true;
      return !!tile;
    });
    const fair = this.fair && same(this.fair.p);
    if (fair) this.fair!.p = fair;
    else this.fair = null;
    this.stocks = this.stocks.flatMap((o) => (same(o.p) ? [{ ...o, p: same(o.p)! }] : []));
    this.landings = this.landings.flatMap((o) => (same(o.p) ? [{ ...o, p: same(o.p)! }] : []));
  }

  grid(p: Placed): WalkGrid | null {
    const had = this.grids.get(p.key);
    if (had) return had;
    if (this.grounds.has(p.key)) this.wanted.add(p.key);
    return null;
  }

  /** A grade de quem já está em cima da peça ou entrando nela: não espera a vez. */
  private need(p: Placed): WalkGrid | null {
    const g = this.grounds.get(p.key);
    if (!this.grids.has(p.key) && g) this.grids.set(p.key, new WalkGrid(g));
    this.wanted.delete(p.key);
    return this.grids.get(p.key) ?? null;
  }

  /** A grade da peça, montada agora se ela já tem chão: para quem procura caminho um pouco por quadro (`ronda.ts`). */
  ready(p: Placed): WalkGrid | null {
    return this.need(p);
  }

  /** Monta até `n` grades pedidas; devolve quantas faltam. */
  private build(n: number) {
    for (const key of this.wanted) {
      if (n-- <= 0) break;
      this.wanted.delete(key);
      const g = this.grounds.get(key);
      if (g) this.grids.set(key, new WalkGrid(g));
    }
    return this.wanted.size;
  }

  /** Deixa o elenco pronto de uma vez (capturas e testes): monta as grades em volta do foco e põe todo mundo na rua. */
  settle() {
    for (let i = 0; i < 40; i++) {
      this.census();
      this.recruit(CAST_MAX);
      if (!this.build(Infinity) && i > 6) break;
    }
    for (const w of this.cast) w.vis = 1;
    for (const o of this.herds) o.vis = 1;
  }

  update(dt: number, x: number, z: number, dist: number, people: boolean) {
    if (!this.board) return;
    this.time += dt;
    this.tick++;
    const f = this.focus, r = Math.min(22, Math.max(4, dist * 0.8 + 1));
    if (this.time > f.at || Math.hypot(x - f.x, z - f.z) > 1.5 || Math.abs(r - f.r) > 1.5) {
      f.x = x;
      f.z = z;
      f.r = r;
      this.census();
      f.at = this.time + 1;
    }
    // Um pouco por quadro (mais se o quadro é longo): a rua enche em uns dois segundos, sem soluço.
    const beat = Math.min(8, Math.max(1, Math.round(dt * 60)));
    this.build(beat);
    this.recruit(beat * 2);
    if (people) {
      if (this.day) {
        this.market();
        this.welcome();
        this.supply(dt);
      }
      for (let i = this.cast.length - 1; i >= 0; i--) this.stepWalker(this.cast[i], dt);
      this.chats();
    }
    for (let i = this.herds.length - 1; i >= 0; i--) this.stepHerd(this.herds[i], dt);
  }

  // --- Elenco ----------------------------------------------------------------------------------------------------------------------

  /** Quem mora perto do foco: a vaga de cada peça de vila sai das casas dela; quem ficou longe se despede. */
  private census() {
    const { x, z, r } = this.focus;
    this.homes.length = this.near = 0;
    let sum = 0;
    for (const p of this.board!.list) {
      const c = hexToWorld(p.q, p.r);
      if ((c.x - x) ** 2 + (c.z - z) ** 2 > r * r) continue;
      this.near++;
      const n = Math.min(TILE_CAST, Math.ceil((this.grounds.get(p.key)?.houses.length ?? 0) * 0.6));
      if (n) this.homes.push({ p, n });
      sum += n;
    }
    if (sum > CAST_MAX) for (const o of this.homes) o.n = Math.max(1, Math.round((o.n * CAST_MAX) / sum));
    const far = (b: Body) => (b.x - x) ** 2 + (b.z - z) ** 2 > (r * 1.25 + 1) ** 2;
    for (const w of this.cast) if (far(w)) w.leaving = true;
    for (const o of this.herds) if (far(o)) o.leaving = true;
    if (this.cast.length > CAST_MAX) for (const w of this.cast.slice(CAST_MAX)) if (!w.guest) w.leaving = true;
    // Começou a chover em cima dele: larga tudo e corre para casa.
    if (this.day) for (const w of this.cast) if (!w.hurry && this.wetAt(w.x, w.z) && !(w.watch && this.hour === 'noite')) this.call(w, 4, true);
  }

  private recruit(n: number) {
    if (!this.homes.length || this.cast.length >= CAST_MAX) return this.muster();
    const have = new Map<number, number>();
    for (const w of this.cast) if (!w.guest) have.set(w.home.key, (have.get(w.home.key) ?? 0) + 1);
    const open = this.homes.filter((o) => (have.get(o.p.key) ?? 0) < o.n);
    // Muita vaga aberta = a partida acabou de abrir ou a câmera andou: quem entra já vem pelo meio do caminho.
    const total = this.homes.reduce((a, o) => a + o.n, 0), midway = this.cast.length < total * 0.8;
    while (n-- > 0 && open.length && this.cast.length < CAST_MAX) {
      const i = Math.floor(Math.random() * open.length), o = open[i];
      if (!this.enlist(o.p, midway) || (have.set(o.p.key, (have.get(o.p.key) ?? 0) + 1), have.get(o.p.key)! >= o.n)) open.splice(i, 1);
    }
    this.muster();
  }

  private enlist(p: Placed, midway: boolean): boolean {
    const g = this.grid(p);
    if (!g?.g.houses.length) return false;
    const house = g.g.houses[Math.floor(Math.random() * g.g.houses.length)], door = g.free(house[0], house[1], 0, 0.28);
    if (!door) return false;
    const w = this.person(p, door, g.regionAt(...door));
    w.watch = this.cast.reduce((a, o) => a + +o.watch, 0) * 5 <= this.cast.length;
    // Há quem esteja em casa quando a câmera chega: sai quando for a hora dele.
    if (this.day && this.stays(w)) {
      w.wait = 2 + Math.random() * 10;
      this.dress(w, 'folk:walk');
      this.cast.push(w);
      return true;
    }
    this.leave(w);
    const group = [w];
    for (let k = w.watch || w.leaving ? 0 : company(); k > 0 && this.cast.length + group.length < CAST_MAX; k--) {
      const o = this.person(p, door, w.region);
      this.join(o, w, group.length);
      group.push(o);
    }
    // Pelo meio da viagem: o grupo anda (sem desenhar) um tanto dela.
    if (midway) for (let s = Math.random() * 45; s > 0; s -= 0.5) for (const o of group) if (!o.leaving) this.stepWalker(o, 0.5);
    // A cadeia dos ofícios já está andando quando a câmera chega: parte de quem foi trabalhar já traz a carga.
    if (midway && group.length === 1 && this.trades.some((t) => TRADES[t].from === w.job) && Math.random() < 0.6) {
      for (let s = 0; s < 150 && w.phase === 'ida' && !w.leaving; s += 0.5) this.stepWalker(w, 0.5);
      if (w.phase === 'la' && this.deliver(w)) for (let s = Math.random() * 25; s > 0 && !w.leaving; s -= 0.5) this.stepWalker(w, 0.5);
    }
    for (const o of group) {
      if (o.leaving) this.dress(o, null);
      else {
        if (midway) o.vis = 0;
        this.cast.push(o);
      }
    }
    return !w.leaving;
  }

  private person(p: Placed, door: V2, region: number): Walker {
    const [x, y, z] = this.world(p, door);
    return {
      tile: p, region, legs: [], goal: door, route: [], cum: [], k: 1, d: 0, end: door, speed: this.easy ? 0.039 + Math.random() * 0.025 : 0.046 + Math.random() * 0.016,
      x, y, z, heading: Math.random() * 6.28, stale: false, home: p, door, job: 'visita', phase: 'casa', back: [], kit: 'folk:walk', slot: -1,
      wait: 0, shirt: Math.floor(Math.random() * this.shirts), lane: 0.004 + Math.random() * 0.02, side: 0, pace: 0, hold: 1, dodge: 0, aside: null, look: 0, vis: 0, leaving: false,
      watch: false, talk: null, chatAfter: 0, lead: null, dest: null, beat: Math.random() * 100, load: 'folk:walk', recall: Infinity, invite: Infinity, hurry: false, face: null, gaze: null, guest: false, cargo: null,
    };
  }

  /** `w` sai atrás de `lead`, `k` lugares depois, para o mesmo lugar e com a mesma tarefa. */
  private join(w: Walker, lead: Walker, k: number) {
    w.lead = lead;
    w.job = lead.job;
    w.phase = 'ida';
    w.wait = 0;
    w.legs = lead.legs.map((l) => ({ ...l }));
    w.back = [];
    w.speed = lead.speed;
    [w.x, w.y, w.z] = [lead.x, lead.y, lead.z];
    [w.tile, w.region, w.end, w.door] = [lead.tile, lead.region, lead.door, lead.door];
    // O lugar dele fica ao lado do de quem vai à frente, quando há chão livre ali.
    w.face = lead.face;
    if (lead.job === 'feira' && this.fair && lead.dest?.p === this.fair.p) {
      // Sem lugar em volta da banca, ele fica.
      const place = this.fair.places.shift();
      if (!place) return void (w.leaving = true);
      w.goal = place;
    } else w.goal = lead.dest?.g.free(lead.goal[0] + 0.07 * (k % 2 ? 1 : -1), lead.goal[1] + 0.05 * k, lead.dest.region, 0.12) ?? lead.goal;
    this.dress(w, lead.load === 'folk:walk' && k === 1 ? 'folk:basket' : lead.load);
    if (this.lay(w)) w.d = -0.055 * k;
    else w.leaving = true;
  }

  private drop(w: Walker) {
    const i = this.cast.indexOf(w);
    if (i >= 0) this.cast.splice(i, 1);
    // Quem conversava com ele retoma o que fazia, como no fim de toda conversa.
    if (w.talk) this.hush(w.talk);
    this.dress(w, null);
  }

  /** Troca o que ele leva: solta a vaga no lote antigo e toma a primeira livre do novo (as dos outros não mudam de lugar). */
  private dress(w: Walker, kit: TownKit | null) {
    if (w.slot >= 0) {
      const old = this.slots[w.kit];
      old[w.slot] = null;
      while (old.length && !old[old.length - 1]) old.pop();
      w.slot = -1;
    }
    if (!kit) return;
    w.load = this.h.has(kit) ? kit : 'folk:sack';
    w.kit = this.lit(w) ? 'folk:watch' : this.look(w);
    const list = this.slots[w.kit], free = list.indexOf(null);
    w.slot = free < 0 ? list.length : free;
    list[w.slot] = w;
  }

  /** Quem é que leva aquilo: dos que andam de mãos livres, metade são moças; a cesta vai na cabeça, no braço ou fica em casa. */
  private look(w: Walker): TownKit {
    if (w.cargo) return w.load;
    const who = (w.beat * 7.3) % 1, moca = this.h.has('folk:moca');
    if (w.load === 'folk:walk') return moca && who < 0.5 ? 'folk:moca' : w.load;
    if (w.load === 'folk:basket') return who < 0.45 ? w.load : who < 0.75 && moca ? 'folk:moca' : 'folk:walk';
    return w.load;
  }

  // --- O dia da vila (leva 2) ------------------------------------------------------------------------------------------------------

  /** Anda de lanterna: o vigia e quem volta tarde, sempre; ao entardecer, mais da metade. */
  private lit(w: Walker) {
    return this.day && this.dark && this.lamps && (w.watch || this.hour === 'noite' || w.beat % 1 < 0.6) && this.h.has('folk:watch');
  }

  wetAt(x: number, z: number) {
    return this.h.wet(x, z) > 0.5;
  }

  /** A hora do jogo (`World.hour`). Na virada, a lida acaba, a vila se recolhe ou acorda, cada um a seu tempo. */
  setHour(tod: string) {
    const hour = hourOf(tod), first = this.hour === null;
    if (hour === this.hour) return;
    this.hour = hour;
    if (first || !this.day) return;
    const { recall, work } = DAY[hour];
    if (hour !== 'dia') this.fair = null;
    for (const w of this.cast) {
      if (w.phase === 'casa') w.wait = Math.min(w.wait, 1 + Math.random() * 16);
      else if (recall && !(w.watch && hour === 'noite') && (!work || w.job === 'campo' || w.job === 'mata' || w.job === 'cais')) this.call(w, recall, hour === 'noite');
    }
  }

  /** Chama para casa em até `within` segundos. */
  private call(w: Walker, within: number, hurry: boolean) {
    if (w.leaving || w.phase === 'casa') return;
    w.hurry ||= hurry;
    w.recall = Math.min(w.recall, this.time + Math.random() * within);
  }

  /** Larga o que fazia: quem já chegou pega a carga; quem ia dá meia-volta pelo caminho por onde veio. */
  private goHome(w: Walker) {
    w.recall = Infinity;
    if (w.talk) this.hush(w);
    if (w.phase === 'la') w.wait = 1e-6;
    if (w.phase !== 'ida') return;
    if (w.job === 'entrega') return this.homeward(w);
    const at = this.local(w.tile, w.x, w.z), g = this.need(w.tile);
    w.end = (g?.regionAt(...at) ? at : g?.free(...at)) ?? at;
    w.phase = 'volta';
    w.legs = w.back;
    w.back = [];
    w.goal = w.door;
    w.lead = null;
    if (!this.lay(w)) w.leaving = true;
  }

  /** Fica em casa desta vez? */
  private stays(w: Walker) {
    if (w.watch && this.hour === 'noite') return false;
    const { x, z } = w;
    if (this.wetAt(x, z)) return true;
    if (this.fair && Math.hypot(this.fair.x - x, this.fair.z - z) < FAIR.reach) return false;
    // Fora da noite sempre há quem saia: a soma com o inverno não chega a 1.
    const { stay } = DAY[this.hour ?? 'dia'];
    return Math.random() < (this.hour === 'noite' ? stay : Math.min(0.92, stay + (this.season === 3 ? WINTER_STAY : 0)));
  }

  /** Feira do meio-dia: de tempos em tempos a vila se junta em volta de uma banca, de um poço ou da estação. */
  private market() {
    const f = this.fair;
    if (f) {
      if (this.time < f.until && !this.wetAt(f.x, f.z)) {
        // Sobra lugar: quem passa por perto vê o ajuntamento e muda de rumo.
        if (f.places.length && this.tick % 120 === 0) for (const w of this.cast) if (w.job !== 'feira' && !w.watch && !w.guest && Math.random() < 0.4 && Math.hypot(w.x - f.x, w.z - f.z) < 2.6) w.invite = Math.min(w.invite, this.time + Math.random() * 4);
        return;
      }
      this.fair = null;
      this.nextFair = this.time + FAIR.rest;
      return;
    }
    if (this.hour !== 'dia' || this.time < this.nextFair || this.tick % 30) return;
    const spots: { p: Placed; s: V2; n: number }[] = [];
    for (const { p } of this.homes) {
      const c = hexToWorld(p.q, p.r), g = this.grid(p);
      if (!g || this.wetAt(c.x, c.z)) continue;
      let folk = 0;
      for (const o of this.homes) {
        const h = hexToWorld(o.p.q, o.p.r);
        folk += +(Math.hypot(h.x - c.x, h.z - c.z) < FAIR.reach);
      }
      // A banca, o poço ou a estação; o miolo da praça; o prado à beira das casas. Entre paredes ninguém vê a feira: vale o lugar aberto.
      const stall = g.g.spots.find((o) => o.kind === 'feira'), green = g.spotOn(T.Grass, 0, Math.random);
      for (const [s, k] of [[stall && [stall.x, stall.z], 1.5], [g.g.edges.filter((t) => t === T.Village).length > 3 ? [0, 0] : null, 1], [green, 1]] as [V2 | null | undefined, number][]) {
        if (s) spots.push({ p, s, n: (folk * k * (0.8 + Math.random() * 0.4)) / (1 + 0.6 * g.g.houses.filter((h) => Math.hypot(h[0] - s[0], h[1] - s[1]) < 0.45).length) });
      }
    }
    // Dos seis melhores, o que recebe mais gente a pé (há vila do outro lado do rio, e banca apertada entre muros).
    let best: { p: Placed; s: V2; region: number; places: V2[] } | null = null, top = 1;
    for (const { p, s, n: open } of spots.sort((a, b) => b.n - a.n).slice(0, 6)) {
      const ring = this.ring(this.need(p)!, s);
      if (ring.places.length < 8) continue;
      // Quem mora a duas peças chega cedo; a quatro ou cinco, quando a feira já acaba.
      const come = new Map(this.explore(p, ring.region, 5).map((n) => [n.p.key, 1 / (1 + n.depth)]));
      const n = this.homes.reduce((a, o) => a + (come.get(o.p.key) ?? 0) * o.n, 0) * open * Math.min(1, ring.places.length / 22);
      if (n > top) [top, best] = [n, { p, s, ...ring }];
    }
    this.nextFair = this.time + (best ? FAIR.rest : 6);
    if (!best) return;
    // Quem já estava ali, ou a caminho, guarda o lugar dele.
    const { p, s, region } = best, [x, , z] = this.world(p, s), kept = this.cast.filter((w) => w.dest?.p === p && w.phase !== 'volta').map((w) => w.goal);
    const places = best.places.filter((a) => kept.every((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.04));
    this.fair = { p, region, x, z, until: this.time + FAIR.lasts, places };
    // O sino toca: quem está em casa sai logo; quem está na rua ou na lavoura ali perto muda de rumo, quase todos.
    for (const w of this.cast) if (!w.watch && !w.guest && Math.hypot(w.x - x, w.z - z) < FAIR.reach) {
      if (w.phase === 'casa') w.wait = Math.min(w.wait, Math.random() * 12);
      else if (Math.random() < 0.8) w.invite = this.time + Math.random() * 18;
    }
  }

  /** A região ligada à rua mais perto do ponto (não o quintal cercado); 0 = nenhuma. */
  private gateNear(g: WalkGrid, s: V2) {
    let region = 0, near = Infinity;
    for (let e = 0; e < 6; e++) for (const off of GATES) {
      const at = g.gate(e, off).region, to = at ? g.free(...s, at, 0.3) : null, d = to ? Math.hypot(to[0] - s[0], to[1] - s[1]) : Infinity;
      if (d < near) [near, region] = [d, at];
    }
    return region;
  }

  /** Roda em volta da banca: cada um tem o seu lugar, a um passo do vizinho. */
  private ring(g: WalkGrid, s: V2) {
    const region = this.gateNear(g, s), places: V2[] = [];
    if (!region) return { region, places };
    for (let r = 0.09; r < 0.32 && places.length < FAIR.places; r += 0.055) {
      const n = Math.floor((6.28 * r) / 0.07), a0 = Math.random() * 6.28;
      for (let k = 0; k < n; k++) {
        const at = g.free(s[0] + Math.cos(a0 + (6.28 * k) / n) * r, s[1] + Math.sin(a0 + (6.28 * k) / n) * r, region, 0.04);
        if (at && places.every((o) => Math.hypot(o[0] - at[0], o[1] - at[1]) > 0.049)) places.push(at);
      }
    }
    return { region, places };
  }

  /** O lugar da feira entre os nós alcançáveis a pé; -1 = não dá, está longe ou já acaba. */
  private toFair(w: Walker, nodes: Node[]) {
    const f = this.fair;
    if (!f?.places.length) return -1;
    // Só vai quem ainda chega a tempo de ficar um pouco.
    const d = Math.hypot(w.x - f.x, w.z - f.z);
    return d < FAIR.reach && f.until - this.time > 12 + d * 24 ? nodes.findIndex((n) => n.p.key === f.p.key && n.region === f.region) : -1;
  }

  /** Muda de rumo para a feira, no meio do caminho; a volta para casa continua anotada. */
  private divert(w: Walker) {
    w.invite = Infinity;
    if (!this.fair || w.talk || w.hurry || w.cargo || w.job === 'carreto' || w.phase === 'casa' || w.leaving) return;
    const at = this.local(w.tile, w.x, w.z), g = this.need(w.tile), end = g?.regionAt(...at) ? at : g?.free(...at);
    if (!g || !end) return;
    const nodes = this.explore(w.tile, g.regionAt(...end), 5), i = this.toFair(w, nodes);
    if (i < 0) return;
    const back = w.phase === 'volta' ? w.legs : w.back;
    w.wait = 0;
    w.end = end;
    w.lead = null;
    this.set(w, 'feira', nodes, i, this.fair.places.shift()!, [this.fair.x, this.fair.z]);
    w.back = back;
  }

  // --- O mundo responde (leva 2) ---------------------------------------------------------------------------------------------------

  /** Uma peça pousou em (x, z): quem está na rua ali perto para e olha; com `joy`, festeja. */
  notice(x: number, z: number, joy: boolean) {
    if (!this.day) return;
    const far = joy ? 2.4 : 1.7;
    for (const w of this.cast) {
      const d = Math.hypot(w.x - x, w.z - z);
      if (d > far || w.phase === 'casa' || w.leaving || w.vis < 1) continue;
      const from = this.time + d * 0.25 + Math.random() * 0.4;
      w.gaze = { x, z, from, until: from + 1.4 + Math.random() * 1.6 + +joy, joy };
    }
  }

  /** Passa um cortejo: quem está ali perto para e olha enquanto ele passa. */
  watch(x: number, z: number, far: number, inWay: (x: number, z: number) => boolean) {
    for (const w of this.cast) {
      if (w.phase === 'casa' || w.leaving || w.hurry || w.cargo || Math.hypot(w.x - x, w.z - z) > far || w.gaze?.joy || inWay(w.x, w.z)) continue;
      w.gaze = { x, z, from: w.gaze?.from ?? this.time + Math.random() * 0.8, until: this.time + 1.6, joy: false };
    }
  }

  /** Quem é e o que faz agora, para o aviso de quem o acompanha com a câmera. */
  nameOf(w: Walker) {
    if (w.job === 'carreto') return w.phase === 'volta' ? 'o carreteiro que volta à oficina' : 'o carreteiro a caminho da feira';
    if (w.job === 'entrega' && w.phase !== 'volta') return w.cargo ? TRADES[w.cargo.good].name : 'alguém que acabou uma entrega';
    if (w.guest) return 'viajantes que chegam à vila';
    if (w.watch && this.hour === 'noite') return 'a ronda do vigia';
    if (w.phase === 'volta') return 'alguém que volta para casa';
    const going = w.phase === 'ida';
    return { campo: going ? 'alguém a caminho da lavoura' : 'o trabalho na lavoura', feira: going ? 'alguém a caminho da feira' : 'a conversa na feira', cais: going ? 'alguém a caminho do cais' : 'a espera no cais', mata: going ? 'alguém a caminho da mata' : 'o corte da lenha', visita: going ? 'alguém que vai ver os vizinhos' : 'a conversa com os vizinhos', prado: 'um passeio pelo prado' }[w.job as Job];
  }

  /** Quem festeja agora dá uns pulinhos. */
  cheering(w: Walker) {
    return !!w.gaze?.joy && this.time >= w.gaze.from;
  }

  /** A peça nova tem estrada que sai do mapa: por ela chega gente de fora. */
  landed(p: Placed) {
    if (!this.day || this.time < this.nextGuests || this.hour === 'noite') return;
    const side = p.edges.findIndex((t, i) => t === T.Rail && !this.board?.tiles.has(hkey(p.q + DIRS[i][0], p.r + DIRS[i][1])));
    if (side >= 0) this.landings.push({ p, side, until: this.time + GUESTS_WAIT });
  }

  /** A barca atracou: quem desembarca pisa na margem, no ponto (x, z) do mundo, e vai para uma casa. */
  ashore(p: Placed, x: number, z: number) {
    if (this.day && this.time >= this.nextGuests && this.hour !== 'noite') this.landings.push({ p, side: 0, until: this.time + 6, at: this.local(p, x, z) });
  }

  /** Viajantes: assim que há caminho da ponta da estrada até uma casa, o grupo aparece ali e vai se hospedar. */
  private welcome() {
    const o = this.landings[0];
    if (!o) return;
    if (this.time > o.until || this.time < this.nextGuests) return void this.landings.shift();
    const g = this.grid(o.p);
    if (!g || this.tick % 6) return;
    const start = g.free(...(o.at ?? gatePoint((o.side - o.p.rot + 6) % 6, 0, 0.9)), 0, 0.15);
    if (!start) return void this.landings.shift();
    const nodes = this.explore(o.p, g.regionAt(...start), 5), i = nodes.findIndex((n) => n.g.g.houses.length > 0);
    if (i < 0) return;
    const probe = this.person(o.p, start, nodes[0].region), door = this.place(nodes[i], 'visita', probe);
    if (!door) return;
    const n = 2 + Math.floor(Math.random() * 3), speed = probe.speed;
    for (let k = 0; k < n; k++) {
      const w = k ? this.person(o.p, start, nodes[0].region) : probe;
      Object.assign(w, { guest: true, home: nodes[i].p, door, goal: door, phase: 'volta', legs: this.legsTo(nodes, i), speed });
      if (!this.lay(w)) continue;
      w.d = -0.06 * k;
      this.dress(w, k % 2 ? 'folk:basket' : 'folk:sack');
      this.cast.push(w);
    }
    this.nextGuests = this.time + GUESTS_EVERY;
    this.landings.length = 0;
  }

  // --- Viagens ---------------------------------------------------------------------------------------------------------------------

  /** Tudo a que se chega a pé a partir daqui, em até `depth` peças, na ordem da distância. */
  explore(p: Placed, region: number, depth: number, wide = false): Node[] {
    const g = this.grid(p);
    if (!g || !region) return [];
    const nodes: Node[] = [{ p, g, region, leg: null, parent: -1, depth: 0 }], seen = new Set([p.key * 256 + region]);
    for (let i = 0; i < nodes.length && nodes.length < 90; i++) {
      const at = nodes[i];
      if (at.depth >= depth) continue;
      for (let side = 0; side < 6; side++) {
        const n = this.board!.tiles.get(hkey(at.p.q + DIRS[side][0], at.p.r + DIRS[side][1]));
        if (!n || this.h.levelOf(n.q, n.r) !== this.h.levelOf(at.p.q, at.p.r)) continue;
        // O rebanho dá a volta na vila.
        if (wide && n.edges.filter((t) => t === T.Village).length > 3) continue;
        const ng = this.grid(n);
        if (!ng) continue;
        const e = (side - at.p.rot + 6) % 6, o = (opposite(side) - n.rot + 6) % 6;
        const best = new Map<number, [number, number]>();
        for (const off of GATES) {
          const a = at.g.gate(e, off, wide), b = ng.gate(o, -off, wide);
          if (a.region !== at.region || !b.region) continue;
          const c = a.cost + b.cost + Math.random() * 4;
          if (c < (best.get(b.region)?.[0] ?? Infinity)) best.set(b.region, [c, off]);
        }
        for (const [to, [, off]] of best) {
          const id = n.key * 256 + to;
          if (seen.has(id)) continue;
          seen.add(id);
          nodes.push({ p: n, g: ng, region: to, leg: { e: side, off }, parent: i, depth: at.depth + 1 });
        }
      }
    }
    return nodes;
  }

  legsTo(nodes: Node[], i: number): Leg[] {
    const out: Leg[] = [];
    for (; nodes[i].leg; i = nodes[i].parent) out.push(nodes[i].leg!);
    return out.reverse();
  }

  /** Sai de casa: sorteia o que vai fazer e o lugar; sem lugar para ir, dá uma volta por perto. */
  private leave(w: Walker) {
    const nodes = this.explore(w.tile, w.region, w.watch || (this.day && this.hour === 'entardecer') ? 2 : this.fair ? 5 : 4);
    if (!nodes.length) {
      w.leaving = true;
      return;
    }
    w.recall = Infinity;
    w.hurry = false;
    w.face = null;
    // Feira na vizinhança: a maioria vai, enquanto há lugar em volta da banca.
    const at = !w.watch && Math.random() < 0.8 ? this.toFair(w, nodes) : -1;
    if (at >= 0) return this.set(w, 'feira', nodes, at, this.fair!.places.shift()!, [this.fair!.x, this.fair!.z]);
    const roll = Math.random();
    const jobs: Job[] = this.day && !w.watch ? pickJobs(this.hour ?? 'dia', this.season, Math.random) : w.watch ? ['visita'] : roll < 0.25 ? ['visita', 'feira', 'campo'] : roll < 0.6 ? ['campo', 'feira', 'visita'] : roll < 0.8 ? ['feira', 'cais', 'visita']
      : roll < 0.88 ? ['cais', 'feira', 'campo'] : roll < 0.95 ? ['mata', 'campo', 'visita'] : ['prado', 'visita'];
    for (const job of [...jobs, 'prado'] as Job[]) {
      for (let tries = 0; tries < 10; tries++) {
        // Os nós saem na ordem da distância: o quadrado puxa para o que está mais perto.
        const i = Math.floor(Math.random() ** 1.5 * nodes.length), goal = this.place(nodes[i], job, w);
        if (goal) return this.set(w, job, nodes, i, goal, w.face);
      }
    }
    w.leaving = true;
  }

  /** Parte para `goal`, no nó `i`, com a ferramenta da tarefa. */
  private set(w: Walker, job: Job, nodes: Node[], i: number, goal: V2, face: V2 | null) {
    w.job = job;
    w.phase = 'ida';
    w.legs = this.legsTo(nodes, i);
    w.back = [];
    w.goal = goal;
    w.dest = nodes[i];
    w.face = face;
    this.dress(w, job === 'campo' ? 'folk:hoe' : job === 'mata' ? 'folk:axe' : job === 'feira' ? 'folk:basket' : Math.random() < 0.3 ? 'folk:basket' : 'folk:walk');
    this.lay(w);
  }

  private place(n: Node, job: Job, w: Walker): V2 | null {
    const near = (x: number, z: number) => {
      const [wx, , wz] = this.world(n.p, [x, z]);
      w.face = this.day ? [wx, wz] : null;
      return n.g.free(x + (Math.random() - 0.5) * 0.14, z + (Math.random() - 0.5) * 0.14, n.region, 0.2);
    };
    w.face = null;
    if (job === 'campo') return n.g.spotOn(T.Field, n.region, Math.random);
    if (job === 'mata') return n.g.spotOn(T.Forest, n.region, Math.random);
    if (job === 'prado') return n.g.spotOn(T.Grass, n.region, Math.random) ?? n.g.spotOn(T.Village, n.region, Math.random);
    if (job === 'visita') {
      const hs = n.g.g.houses, h = hs[Math.floor(Math.random() * hs.length)], to = h && near(h[0], h[1]);
      return to && (n.p !== w.tile || Math.hypot(to[0] - w.door[0], to[1] - w.door[1]) > 0.35) ? to : null;
    }
    // Na banca da feira de agora só há os lugares da roda.
    if (this.fair?.p === n.p) return null;
    const kind: SpotKind = job, spots = n.g.g.spots.filter((s) => s.kind === kind), s = spots[Math.floor(Math.random() * spots.length)];
    return s ? near(s.x, s.z) : null;
  }

  /** Ponto da peça (na orientação de origem) no mundo, sobre o chão. */
  world(p: Placed, at: V2): [number, number, number] {
    const a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), o = hexToWorld(p.q, p.r);
    let x = at[0] * c - at[1] * s, z = at[0] * s + at[1] * c;
    if (this.h.warp) [[x, z]] = warpPath([[x, z]], o.x, o.z, this.h.warp);
    x += o.x;
    z += o.z;
    return [x, this.height(p, at, x, z), z];
  }

  /** O contrário de `world`: o ponto do mundo na orientação de origem da peça. */
  local(p: Placed, x: number, z: number): V2 {
    // Oito passos: com os quatro de sempre o ponto erra até 0,023, e no barranco do dique isso é quase metade da altura dele.
    if (this.h.warp) [x, z] = this.h.warp.inverse(x, z, 8);
    return this.inTile(p, x, z);
  }

  /** O mesmo, de um ponto já sem o encaixe fluido. */
  private inTile(p: Placed, x: number, z: number): V2 {
    const o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
    return [(x - o.x) * c + (z - o.z) * s, (z - o.z) * c - (x - o.x) * s];
  }

  private height(p: Placed, at: V2, x: number, z: number) {
    const g = this.grids.get(p.key);
    return 0.005 + this.h.lift(x, z) + (g ? this.h.roadY(g.rails) * g.onRoad(...at) : 0);
  }

  /** Passeio na rua: a cota do chão no ponto do mundo, pela mesma grade de quem anda na vila; null fora do tabuleiro. */
  footY(x: number, z: number) {
    const s = this.spot(x, z);
    if (!s) return null;
    this.need(s.p);
    return this.height(s.p, s.at, x, z);
  }

  /** Dá passagem a quem passeia na rua: célula livre e folga até a pegada mais perto, contando o que a peça ao lado põe para cá da divisa (a copa do salgueiro). */
  stroll(x: number, z: number) {
    const s = this.spot(x, z);
    // Na beira da peça a célula cai do lado de fora: vale a de dentro, senão cada divisa seria uma parede. A folga se mede no ponto.
    if (!s || !this.need(s.p)?.open(s.at[0] * 0.96, s.at[1] * 0.96)) return false;
    const near = new Set([s.p]), [ux, uz] = this.h.warp ? this.h.warp.inverse(x, z) : [x, z];
    for (let i = 0; i < 6; i++) {
      const o = this.board!.get(...worldToHex(ux + Math.cos((i * Math.PI) / 3) * OVERHANG, uz + Math.sin((i * Math.PI) / 3) * OVERHANG));
      if (o) near.add(o);
    }
    for (const p of near) if (this.need(p)?.clear(...this.inTile(p, x, z)) === false) return false;
    return true;
  }

  /** O terreno do setor debaixo do ponto do mundo; null fora do tabuleiro. */
  landAt(x: number, z: number): T | null {
    const s = this.spot(x, z);
    return s && s.p.def.edges[sectorOf(...s.at)];
  }

  /** Os pontos em que se pisa na peça de (x, z), na ordem de `WalkGrid.spacious`; `room` diz quanto se anda a partir dali (1 = `ROOM.area`, um lugar; menos, um vão). */
  private *footholds(x: number, z: number): Generator<{ at: V2; room: () => number }> {
    const s = this.spot(x, z), known = new Map<string, number>();
    for (const f of (s && this.need(s.p)?.spacious(...s.at)) || []) {
      const [wx, , wz] = this.world(s!.p, f);
      if (this.stroll(wx, wz)) yield { at: [wx, wz], room: () => this.room(s!.p, f, known) };
    }
  }

  /** O chão que se alcança andando do ponto `f` da peça, em partes de `ROOM.area` (até 1). Todos os pontos caem na mesma malha: `known` guarda a resposta dos já visitados. */
  private room(p: Placed, f: V2, known: Map<string, number>): number {
    const { area, step } = ROOM, todo: V2[] = [[Math.round(f[0] / step), Math.round(f[1] / step)]], seen = new Set([todo[0].join()]);
    let size = known.get(todo[0].join()) ?? 0;
    if (size) return size;
    const free = (i: number, k: number) => {
      const [x, , z] = this.world(p, [i * step, k * step]);
      return this.stroll(x, z);
    };
    for (let n = 0; size < 1 && n < todo.length; n++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = todo[n][0] + a, k = todo[n][1] + b, id = `${i},${k}`;
      // Por dois trilhos lado a lado: há faixa fechada mais estreita que o passo, e fresta por onde só se passaria em linha exata.
      if (seen.has(id) || ![0, 0.25, 0.5, 0.75, 1].every((f) => free(i - a * f - b / 4, k - b * f - a / 4) && free(i - a * f + b / 4, k - b * f + a / 4))) continue;
      seen.add(id);
      todo.push([i, k]);
      size = Math.max(size, known.get(id) ?? 0, Math.min(1, (seen.size * step ** 2) / area));
    }
    size ||= step ** 2 / area;
    for (const id of seen) known.set(id, size);
    return size;
  }

  /** O ponto livre mais perto de (x, z) de onde se sai andando ou, se a peça só tem vãos, o do maior deles; null se ela não tem chão que se pise. */
  foothold(x: number, z: number): V2 | null {
    let best: V2 | null = null, most = 0;
    for (const { at, room } of this.footholds(x, z)) {
      const size = room();
      if (size > most) (best = at), (most = size);
      if (most === 1) break;
    }
    return best;
  }

  /**
   * Onde o passeio desce e para onde olha: perto de (x, z) e do giro que o mapa tinha, mas com a rua à frente e não uma parede. Compara os pontos
   * livres a até `ARRIVE.reach` do mais perto, em 24 rumos; null se a peça não tem chão que se pise.
   */
  arrive(x: number, z: number, yaw: number): { at: V2; yaw: number } | null {
    const spots: { at: V2; yaw: number; score: number; room: () => number }[] = [];
    let near = -1;
    for (const { at, room } of this.footholds(x, z)) {
      const away = Math.hypot(at[0] - x, at[1] - z);
      if (near < 0) near = away;
      if (away > near + ARRIVE.reach && spots.length >= ARRIVE.few) break;
      if (spots.some((p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) < ARRIVE.apart)) continue;
      const face = this.face(at, yaw);
      spots.push({ ...face, room, score: face.score - ARRIVE.away * (away - near) });
    }
    const best = spots.sort((p, q) => q.score - p.score).find((p) => p.room() === 1);
    if (best || !spots.length) return best ?? null;
    // Em volta só há vãos: vale o lugar aberto da peça, por longe que seja, ou o maior vão.
    return this.face(this.foothold(x, z)!, yaw);
  }

  /** O rumo de onde, no ponto, mais se vê, com preferência pelo giro pedido. */
  private face(at: V2, yaw: number) {
    const n = ARRIVE.ways, sight = Array.from({ length: n }, (_, k) => this.sight(...at, yaw + (k * 2 * Math.PI) / n, ARRIVE.view)), best = { at, yaw, score: -Infinity };
    for (let k = 0; k < n; k++) {
      // O meio da tela pesa mais que os lados: numa rua as casas ficam mesmo dos dois lados.
      const see = (d: number) => sight[(k + d + n) % n], view = 0.4 * see(0) + 0.2 * (see(1) + see(-1)) + 0.1 * (see(2) + see(-2));
      const clear = (Math.min(1, see(-1) / ARRIVE.nose) + Math.min(1, see(0) / ARRIVE.nose) + Math.min(1, see(1) / ARRIVE.nose)) / 3;
      const score = view / ARRIVE.view + clear - ARRIVE.turn * (Math.min(k, n - k) / (n / 2));
      if (score > best.score) (best.score = score), (best.yaw = yaw + ((k > n / 2 ? k - n : k) * 2 * Math.PI) / n);
    }
    return best;
  }

  /** Até onde quem está em (x, z) enxerga no rumo `yaw`, até `far`: para numa parede, num tronco, no morro e na beira da ilha. */
  sight(x: number, z: number, yaw: number, far: number) {
    const ux = -Math.sin(yaw), uz = -Math.cos(yaw), near = new Set<Placed>(), y = this.footY(x, z) ?? 0;
    for (let d = 0; d < far; d += 0.1) {
      const s = this.spot(x + ux * d, z + uz * d);
      if (!s || this.h.lift(x + ux * d, z + uz * d) > y + 0.09) {
        far = d;
        break;
      }
      near.add(s.p);
    }
    for (const p of near) {
      const [ax, az] = this.inTile(p, x, z), [bx, bz] = this.inTile(p, x + ux, z + uz);
      far = this.need(p)?.sight(ax, az, bx - ax, bz - az, far) ?? far;
    }
    return far;
  }

  /** Traça o trecho dentro da peça de agora, da posição em que está até a próxima passagem ou até o fim da viagem. */
  private lay(b: Body): boolean {
    const g = this.need(b.tile), leg = b.legs[0];
    if (!g) return false;
    const e = leg ? (leg.e - b.tile.rot + 6) % 6 : 0;
    const to: V2 = leg ? gatePoint(e, leg.off, 0.94) : b.goal;
    // A peça pode ter sido refeita com ele no meio: parte do ponto livre mais perto.
    const from = g.regionAt(...b.end) ? b.end : g.free(...b.end, 0, 0.3);
    const pts = from && g.path(from, to);
    if (!pts) return false;
    b.region = g.regionAt(...from);
    b.route.length = b.cum.length = 0;
    b.route.push(b.x, b.y, b.z);
    b.cum.push(0);
    let px = b.x, pz = b.z, acc = 0;
    const put = (x: number, z: number) => {
      const [wx, wy, wz] = this.world(b.tile, [x, z]), l = Math.hypot(wx - px, wz - pz);
      if (l < 1e-4) return;
      b.route.push(wx, wy, wz);
      b.cum.push((acc += l));
      px = wx;
      pz = wz;
    };
    // Vem da peça de trás: o primeiro trecho liga as duas passagens, retas uma para a outra.
    let [qx, qz] = this.local(b.tile, b.x, b.z);
    for (const [x, z] of pts) {
      const n = Math.max(1, Math.ceil(Math.hypot(x - qx, z - qz) / 0.09));
      for (let k = 1; k <= n; k++) if (k === n || Math.hypot(x - qx, z - qz) > 0.09) put(qx + ((x - qx) * k) / n, qz + ((z - qz) * k) / n);
      qx = x;
      qz = z;
    }
    if (b.cum.length < 2) {
      b.route.push(b.x + 1e-4, b.y, b.z);
      b.cum.push(1e-4);
    }
    b.k = 1;
    b.d = 0;
    b.end = to;
    b.stale = false;
    return true;
  }

  /** O chão da peça mudou debaixo dele: a altura do traçado e a do ponto onde está são lidas de novo, também para quem está parado. */
  private refresh(b: Body) {
    b.stale = false;
    this.need(b.tile);
    const y = (x: number, z: number) => this.height(b.tile, this.local(b.tile, x, z), x, z);
    for (let i = 0; i < b.cum.length; i++) b.route[i * 3 + 1] = y(b.route[i * 3], b.route[i * 3 + 2]);
    b.y = y(b.x, b.z);
  }

  /** Anda `step` pelo traçado; true = acabou a viagem; null = o caminho se perdeu (peça desfeita ou refeita). */
  private follow(b: Body, step: number, dt: number): boolean | null {
    b.d += step;
    let guard = 0;
    while (b.d >= b.cum[b.cum.length - 1]) {
      const over = b.d - b.cum[b.cum.length - 1], n = b.cum.length * 3;
      b.x = b.route[n - 3];
      b.y = b.route[n - 2];
      b.z = b.route[n - 1];
      const leg = b.legs[0];
      if (!leg) {
        b.d = b.cum[b.cum.length - 1];
        return true;
      }
      const next = this.board!.tiles.get(hkey(b.tile.q + DIRS[leg.e][0], b.tile.r + DIRS[leg.e][1]));
      if (!next || guard++ > 3) return null;
      b.legs.shift();
      b.tile = next;
      b.end = gatePoint((opposite(leg.e) - next.rot + 6) % 6, -leg.off, 0.94);
      if (!this.lay(b)) return null;
      b.d = over;
    }
    while (b.k < b.cum.length - 1 && b.cum[b.k] < b.d) b.k++;
    const i = b.k, r = b.route, seg = b.cum[i] - b.cum[i - 1], f = seg > 0 ? Math.max(0, (b.d - b.cum[i - 1]) / seg) : 0, o = i * 3 - 3;
    b.x = r[o] + (r[o + 3] - r[o]) * f;
    b.y = r[o + 1] + (r[o + 4] - r[o + 1]) * f;
    b.z = r[o + 2] + (r[o + 5] - r[o + 2]) * f;
    b.heading += pivot(turn(b.heading, Math.atan2(r[o + 5] - r[o + 2], r[o + 3] - r[o])) * (1 - Math.exp(-dt * 6)), dt);
    return false;
  }

  /**
   * O que a rua pede de quem anda: quem vem de frente ou está parado no caminho ganha passagem (cada um pela sua direita, a não ser
   * que já estejam para o outro lado), e atrás de quem vai mais devagar ele segura o passo. Em cruzamento, um dos dois espera.
   */
  private yieldTo(w: Walker) {
    const c = Math.cos(w.heading), s = Math.sin(w.heading), x = w.x - s * w.side, z = w.z + c * w.side;
    let hold = 1, dodge = 0, near = EASY.see;
    for (const o of this.cast) {
      if (o === w || o.vis < 0.5 || Math.abs(o.x - w.x) > 0.13 || Math.abs(o.z - w.z) > 0.13 || Math.abs(o.y - w.y) > 0.05) continue;
      const ox = o.x - Math.sin(o.heading) * o.side - x, oz = o.z + Math.cos(o.heading) * o.side - z, ahead = ox * c + oz * s, lat = oz * c - ox * s;
      if (ahead < 0.004 || ahead > EASY.see || Math.abs(lat) > EASY.room) continue;
      const still = o.pace < 0.1, along = Math.cos(o.heading - w.heading);
      if (!still && along > 0.3) {
        if (ahead < 0.05 && Math.abs(lat) < 0.02) hold = Math.min(hold, Math.max(0.1, ((o.speed * o.pace * (o.hurry ? HURRY : 1)) / (w.speed * (w.hurry ? HURRY : 1))) * (0.55 + ahead * 9)));
      } else if (!still && along > -0.3) {
        if (ahead < 0.05 && o.beat < w.beat) hold = Math.min(hold, 0.25);
      } else if (ahead < near) {
        near = ahead;
        dodge = (lat > 0.008 ? -1 : 1) * (EASY.room - Math.abs(lat)) * (still ? 1 : 0.6);
      }
    }
    w.hold = hold;
    this.makeWay(w, x, z);
    // Só sai para onde há chão livre; sem ele, tenta o outro lado, e na passagem estreita os dois se apertam.
    const fits = (d: number) => this.clear2(w.x - s * (w.side + d) + c * 0.02, w.z + c * (w.side + d) + s * 0.02);
    w.dodge = !dodge || fits(dodge) ? dodge : fits(-dodge) ? -dodge : 0;
  }

  /**
   * Carro, tropa ou cortejo na estrada: quem está na faixa dele passa para o lado mais perto e fica ali até o último passar; quem ia
   * atravessar espera na beira. `w.aside` é o lugar de lado, medido como `w.side`; null = ninguém por perto.
   */
  private makeWay(w: Walker, x: number, z: number) {
    const c = Math.cos(w.heading), s = Math.sin(w.heading);
    let near = Infinity, aside: number | null = null, caught = false;
    for (const b of this.convoy) {
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx) > 0.3 * b.size || Math.abs(dz) > 0.3 * b.size) continue;
      const bc = Math.cos(b.heading), bs = Math.sin(b.heading), ahead = dx * bc + dz * bs, lat = dz * bc - dx * bs, need = b.half + WAY.room * b.size, gap = WAY.gap * b.size, most = WAY.most * b.size, along = c * bc + s * bs;
      if (ahead > WAY.ahead * b.size || ahead < -WAY.behind * b.size) continue;
      if (Math.abs(along) < 0.5) {
        const to = lat + (s * bc - c * bs) * 0.06;
        if (b.moving && Math.abs(lat) <= need) caught = true;
        else if (b.moving && (Math.abs(to) < need || to * lat < 0)) w.hold = 0;
        // Fila parada: passa pelo vão entre um e outro, não por dentro de ninguém.
        else if (!b.moving && Math.abs(ahead) < near && Math.abs(ahead) < gap && Math.abs(lat) < need + 0.06) {
          const at = w.side + ((ahead < 0 ? -gap : gap) - ahead) / (c * bs - s * bc);
          if (Math.abs(at) > most || !this.clear2(w.x - s * at, w.z + c * at)) continue;
          near = Math.abs(ahead);
          aside = at;
        }
        continue;
      }
      if (Math.abs(lat) > need + 0.02 || Math.abs(ahead) >= near) continue;
      // Sem chão livre para a folga inteira, a pessoa ao menos se encolhe na beira. Quem já está de um lado se encolhe ali antes de
      // atravessar para o outro: iria por dentro da fila.
      const on = lat < 0 ? -need : need;
      for (const room of Math.abs(lat) > need * 0.35 ? [on, on * 0.7, -on, -on * 0.7] : [on, -on, on * 0.7, -on * 0.7]) {
        const at = w.side + (room - lat) / along;
        if (Math.abs(at) > most || !this.clear2(w.x - s * at, w.z + c * at)) continue;
        near = Math.abs(ahead);
        aside = at;
        break;
      }
    }
    w.aside = aside;
    // Já na faixa, atravessado: de lado não sai dela. Segue caminho, e deixa a conversa, a vista ou a parada para depois.
    if (!caught) return;
    w.hold = 1;
    // Quem está na feira fica; quem trabalha encurta a parada, e a volta sai do fim da espera, como sempre.
    if (w.phase === 'casa' || (w.phase === 'la' && this.atFair(w))) return;
    if (w.talk) this.hush(w);
    w.gaze = null;
    w.wait = w.phase === 'la' ? Math.min(w.wait, 0.01) : 0;
  }

  /** Passo de agora, entre 0 e 1: devagar ao sair, na curva fechada, ao chegar e atrás de quem vai na frente. */
  private ease(w: Walker, left: number, dt: number): number {
    const i = w.k * 3, r = w.route, off = Math.abs(turn(w.heading, Math.atan2(r[i + 2] - r[i - 1], r[i] - r[i - 3])));
    const goal = Math.min(w.hold, 0.2 + left / 0.05, off > 0.4 ? Math.max(0.4, 1.25 - off * 0.62) : 1);
    return (w.pace += Math.max(-EASY.stop * dt, Math.min(EASY.go * dt, goal - w.pace)));
  }

  /** Quem para no meio da rua (para conversar, para olhar) perde o passo aos poucos; true = ainda andou. */
  private coast(w: Walker, dt: number): boolean {
    w.pace = Math.max(0, w.pace - EASY.stop * dt);
    if (w.pace <= 0.05 || (w.phase !== 'ida' && w.phase !== 'volta') || w.cum[w.cum.length - 1] - w.d <= 0.03) return false;
    return this.follow(w, w.speed * (w.hurry ? HURRY : 1) * w.pace * dt, dt) === false;
  }

  private stepWalker(w: Walker, dt: number) {
    if (w.stale) this.refresh(w);
    const inside = w.phase === 'casa' && !w.leaving;
    w.vis = Math.max(0, Math.min(1, w.vis + (w.leaving || inside ? -dt : dt) * 1.4));
    if (w.leaving) {
      if (w.vis <= 0) this.drop(w);
      return;
    }
    // Parado no meio da estrada (conversando, olhando), também sai da frente.
    const still = this.easy && (w.talk !== null || w.wait > 0 || w.gaze !== null) && w.phase !== 'casa';
    if (still && (this.tick + Math.floor(w.beat * 7)) % 4 === 0) this.makeWay(w, w.x - Math.sin(w.heading) * w.side, w.z + Math.cos(w.heading) * w.side);
    if (still && w.aside !== null) w.side += (w.aside - w.side) * (1 - Math.exp(-dt * 3));
    const toward = (x: number, z: number) => (w.heading += pivot(turn(w.heading, Math.atan2(z - w.z, x - w.x)) * (1 - Math.exp(-dt * 5)), dt));
    if (this.day) {
      if (this.time > w.recall) this.goHome(w);
      if (this.time > w.invite) this.divert(w);
      // Escureceu ou clareou: acende ou apaga a lanterna, cada um no seu momento.
      if (w.slot >= 0 && (this.tick + Math.floor(w.beat * 7)) % 90 === 0 && this.lit(w) !== (w.kit === 'folk:watch')) this.dress(w, w.load);
      const g = w.gaze;
      if (g && this.time > g.until) w.gaze = null;
      else if (g && this.time >= g.from) {
        if (!this.easy || !this.coast(w, dt)) toward(g.x, g.z);
        return;
      }
    }
    // Quem para no meio da rua ainda dá um passo ou dois, dentro da mesma peça.
    if (this.easy && (w.talk || w.wait > 0)) this.coast(w, dt);
    if (w.talk) {
      toward(w.talk.x, w.talk.z);
      if ((w.wait -= dt) <= 0) this.hush(w);
      return;
    }
    if (w.wait > 0) {
      w.wait -= dt;
      if (w.aside === null || w.phase === 'casa') w.side += (0 - w.side) * (1 - Math.exp(-dt * 3));
      if (w.phase === 'la' && w.face) toward(...w.face);
      if (w.wait > 0) return;
      if (w.phase === 'casa') {
        if (this.day && this.stays(w)) {
          w.wait = (this.wetAt(w.x, w.z) ? 8 : DAY[this.hour ?? 'dia'].pause) * (0.5 + Math.random());
          return;
        }
        w.region = this.need(w.tile)?.regionAt(...w.door) ?? 0;
        w.end = w.door;
        this.leave(w);
        if (w.leaving || w.watch) return;
        // Quem mais estiver em casa vai junto.
        const n = company();
        let k = 0;
        for (const o of this.cast) if (k < n && o !== w && o.home === w.home && o.phase === 'casa' && o.wait > 0 && o.vis <= 0 && !o.leaving && !o.watch) this.join(o, w, ++k);
        return;
      }
      if (w.job === 'entrega') return this.homeward(w);
      if (this.deliver(w)) return;
      // Terminou o que foi fazer: pega a carga e volta pelo caminho por onde veio.
      w.phase = 'volta';
      w.legs = w.back;
      w.back = [];
      w.goal = w.door;
      w.lead = null;
      this.dress(w, w.job === 'campo' ? (Math.random() < 0.5 ? 'folk:sack' : 'folk:basket') : w.job === 'feira' || w.job === 'mata' ? 'folk:sack' : w.job === 'cais' ? 'folk:basket' : w.load);
      if (!this.lay(w)) w.leaving = true;
      return;
    }
    const legs = w.legs.length, first = w.legs[0], from = w.tile;
    const left = w.legs.length ? 1 : w.cum[w.cum.length - 1] - w.d;
    if (this.easy && (this.tick + Math.floor(w.beat * 7)) % 4 === 0) this.yieldTo(w);
    const beside = this.easy && w.aside !== null ? w.aside : this.easy ? Math.max(-0.03, Math.min(0.04, Math.min(1, left / 0.12) * w.lane + w.dodge)) : Math.min(1, left / 0.12) * w.lane;
    w.side += (beside - w.side) * (1 - Math.exp(-dt * 3));
    const done = this.follow(w, w.speed * dt * (w.hurry ? HURRY : 1) * (this.easy ? this.ease(w, left, dt) : 1), dt);
    if (done === null) {
      w.leaving = true;
      return;
    }
    // O caminho de volta é o da ida ao contrário, anotado a cada passagem.
    if (w.phase === 'ida' && w.legs.length < legs && from !== w.tile) w.back.unshift({ e: opposite(first.e), off: -first.off });
    if (!done) return;
    if (w.phase === 'ida') {
      w.phase = 'la';
      if (w.cargo) return this.unload(w);
      // Quem veio junto trabalha até o outro acabar, e volta uns passos atrás.
      w.wait = w.lead?.phase === 'la' ? w.lead.wait + 1 : w.job === 'campo' || w.job === 'mata' ? 9 + Math.random() * 12 : w.job === 'visita' ? 2 + Math.random() * 5 : 5 + Math.random() * 7;
      if (this.atFair(w)) w.wait = Math.max(w.wait, this.fair!.until - this.time + Math.random() * 8);
    } else if (w.guest) w.leaving = true;
    else {
      w.phase = 'casa';
      w.hurry = false;
      w.recall = Infinity;
      w.wait = 1.5 + Math.random() * 6;
    }
  }

  private atFair(w: Walker) {
    return w.job === 'feira' && this.fair !== null && w.tile.key === this.fair.p.key;
  }

  /** Encontros na rua: uma fatia do elenco por quadro procura com quem conversar. */
  private chats() {
    if (this.asleep) return;
    const { cast } = this, slice = 6;
    const free = (w: Walker) => !w.talk && !w.hurry && !w.gaze && !w.leaving && w.phase !== 'casa' && w.chatAfter < this.time && w.vis >= 1 && w.job !== 'campo';
    for (let i = this.tick % slice; i < cast.length; i += slice) {
      const w = cast[i];
      if (!free(w)) continue;
      for (const o of cast) {
        if (o === w || Math.abs(o.x - w.x) > CHAT_NEAR || Math.abs(o.z - w.z) > CHAT_NEAR || !free(o)) continue;
        const d = Math.hypot(o.x - w.x, o.z - w.z);
        if (d > CHAT_NEAR || d < 0.02) continue;
        w.chatAfter = o.chatAfter = this.time + 14;
        if (Math.random() < CHAT_CHANCE) {
          w.talk = o;
          o.talk = w;
          w.wait = o.wait = 3 + Math.random() * 4;
        }
        break;
      }
    }
  }

  private hush(w: Walker) {
    const o = w.talk;
    w.talk = null;
    w.wait = 0;
    w.chatAfter = this.time + 14;
    // Quem estava parado no destino retoma a tarefa por mais um pouco.
    if (w.phase === 'la') w.wait = this.atFair(w) ? Math.max(2, this.fair!.until - this.time) + Math.random() * 6 : 2;
    if (o?.talk === w) this.hush(o);
  }

  /** Há alguém andando a menos de `r` de (x, z)? (as galinhas correm da frente) */
  passing(x: number, z: number, r: number): Body | null {
    for (const w of this.cast) if (w.vis > 0.5 && w.wait <= 0 && Math.abs(w.x - x) < r && Math.abs(w.z - z) < r) return w;
    for (const o of this.herds) if (o.wait <= 0 && Math.abs(o.x - x) < r * 2 && Math.abs(o.z - z) < r * 2) return o;
    return null;
  }

  // --- Ofícios em cadeia (leva 3) --------------------------------------------------------------------------------------------------

  /** O monte de `good` junto de um lugar da peça; com `region`, abre um novo num canto livre ali perto. */
  private stockAt(p: Placed, kind: SpotKind, good: Trade, region = 0): Stock | null {
    const had = this.stocks.find((o) => o.p.key === p.key && o.kind === kind && o.good === good);
    if (had || !region) return had ?? null;
    const g = this.grid(p), s = g?.g.spots.find((o) => o.kind === kind);
    if (!g || !s) return null;
    // Encostado na oficina e fora da rua: o canto livre mais perto que não seja passagem, de preferência fora da lavoura.
    let at: V2 | null = null, near = Infinity;
    for (let k = 0; k < 48; k++) {
      const a = k * 2.4, r = 0.1 + k * 0.006, c = g.free(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, region, 0.04);
      if (!c || !g.aside(...c) || this.stocks.some((o) => o.p.key === p.key && Math.hypot(o.at[0] - c[0], o.at[1] - c[1]) < 0.14)) continue;
      const d = Math.hypot(c[0] - s.x, c[1] - s.z), rank = d + (g.tilled(...c) ? 0.2 : 0);
      if (d < 0.42 && rank < near) [near, at] = [rank, c];
    }
    if (!at) return null;
    const [x, y, z] = this.world(p, at), stock: Stock = { p, kind, good, at, x, y, z, n: 0, shown: 0, next: this.time + 6 };
    this.stocks.push(stock);
    return stock;
  }

  /** Onde fica quem vai mexer no monte: ao lado dele, não em cima. */
  private beside(o: Stock, g: WalkGrid, region: number): V2 | null {
    const a0 = Math.random() * 6.28;
    for (let k = 0; k < 8; k++) {
      const at = g.free(o.at[0] + Math.cos(a0 + k * 0.785) * 0.1, o.at[1] + Math.sin(a0 + k * 0.785) * 0.1, region, 0.045);
      if (at && Math.hypot(at[0] - o.at[0], at[1] - o.at[1]) > 0.07) return at;
    }
    return null;
  }

  /** Acabou o trabalho na mata, na lavoura ou no cais: leva o que rendeu à oficina mais perto. */
  private deliver(w: Walker): boolean {
    const good = this.trades.find((t) => TRADES[t].from === w.job);
    if (!good || w.hurry || w.watch || this.hour === 'entardecer' || this.hour === 'noite' ) return false;
    const { shop } = TRADES[good], nodes = this.explore(w.tile, w.region, 5);
    for (let i = 0; i < nodes.length; i++) {
      const { p, g, region } = nodes[i];
      if (!g.g.spots.some((s) => s.kind === shop)) continue;
      const o = this.stockAt(p, shop, good, region), at = o && o.n < STOCK.max ? this.beside(o, g, region) : null;
      if (!o || !at) continue;
      this.set(w, 'visita', nodes, i, at, [o.x, o.z]);
      w.job = 'entrega';
      w.lead = null;
      w.cargo = { good, n: 1 };
      this.dress(w, good === 'colheita' ? 'folk:sack' : good === 'peixe' ? 'folk:basket' : 'folk:walk');
      return true;
    }
    return false;
  }

  /** Chegou com a carga: ela vai para o monte. */
  private unload(w: Walker) {
    const { good, n } = w.cargo!, kind = w.job === 'carreto' ? 'feira' : TRADES[good].shop, o = this.stockAt(w.tile, kind, good, w.region);
    if (o) o.n = Math.min(STOCK.max, o.n + n);
    w.cargo = null;
    w.wait = 3 + Math.random() * 3;
    if (w.job === 'entrega') this.dress(w, 'folk:walk');
  }

  /** Da oficina para casa; se ela ficou longe demais, para a de um conhecido no caminho. */
  private homeward(w: Walker) {
    const at = this.local(w.tile, w.x, w.z), g = this.need(w.tile), end = g?.regionAt(...at) ? at : g?.free(...at);
    const nodes = g && end ? this.explore(w.tile, g.regionAt(...end), 7) : [];
    let i = nodes.findIndex((n) => n.p.key === w.home.key && n.region === n.g.regionAt(...w.door));
    if (i < 0) {
      i = nodes.findIndex((n) => n.g.g.houses.length > 0);
      const door = i < 0 ? null : this.place(nodes[i], 'visita', w) ?? null;
      if (!door) return void (w.leaving = true);
      [w.home, w.door] = [nodes[i].p, door];
    }
    Object.assign(w, { phase: 'volta', cargo: null, lead: null, wait: 0, face: null, end, back: [], legs: this.legsTo(nodes, i), goal: w.door });
    if (w.load !== 'folk:walk') this.dress(w, 'folk:walk');
    if (!this.lay(w)) w.leaving = true;
  }

  /** Os montes: os da feira são vendidos aos poucos; da oficina cheia sai o carrinho. */
  private supply(dt: number) {
    if (!this.trades.length) return;
    const { x, z, r } = this.focus, open = this.hour !== 'entardecer' && this.hour !== 'noite';
    if (this.tick % 40 === 0) for (const good of this.trades) {
      // Oficina que entra em cena já tem algum serviço à porta.
      const { shop } = TRADES[good];
      if (shop !== 'feira') for (const p of this.board!.list) {
        const c = hexToWorld(p.q, p.r);
        if ((c.x - x) ** 2 + (c.z - z) ** 2 > r * r || !this.grounds.get(p.key)?.spots.some((s) => s.kind === shop) || this.stockAt(p, shop, good)) continue;
        const g = this.grid(p), s = g?.g.spots.find((o) => o.kind === shop), door = g && s ? this.gateNear(g, [s.x, s.z]) : 0;
        const o = door ? this.stockAt(p, shop, good, door) : null;
        if (o) o.n = o.shown = 1 + Math.floor(Math.random() * 3);
      }
    }
    for (let i = this.stocks.length - 1; i >= 0; i--) {
      const o = this.stocks[i], g = o.stale ? this.grid(o.p) : null;
      // A peça foi refeita: o monte desce ou sobe com o chão, e sai se o lugar dele foi tomado.
      if (g) {
        [o.x, o.y, o.z] = this.world(o.p, o.at);
        o.stale = false;
        if (!g.open(...o.at)) {
          this.stocks.splice(i, 1);
          continue;
        }
      }
      o.shown += Math.max(-dt, Math.min(dt, o.n - o.shown));
      if ((o.x - x) ** 2 + (o.z - z) ** 2 > (r * 1.25 + 1) ** 2 || (o.kind === 'feira' && !o.n && o.shown < 0.01)) {
        this.stocks.splice(i, 1);
        continue;
      }
      if (this.time < o.next) continue;
      o.next = this.time + (o.kind === 'feira' ? STOCK.sale * (0.6 + Math.random() * 0.8) : 5);
      if (o.kind === 'feira') o.n = Math.max(0, o.n - 1);
      else if (open && o.n >= STOCK.full && !this.wetAt(o.x, o.z)) this.cart(o);
    }
  }

  /** O carreteiro enche o carrinho na oficina e o leva à feira; na volta, some por onde saiu. */
  private cart(o: Stock) {
    const g = this.grid(o.p), region = g?.regionAt(...o.at) ?? 0, start = g && this.beside(o, g, region);
    if (!g || !start) return;
    const nodes = this.explore(o.p, region, 6);
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.g.g.spots.some((s) => s.kind === 'feira')) continue;
      const to = this.stockAt(n.p, 'feira', o.good, n.region), at = to && to.n < STOCK.max ? this.beside(to, n.g, n.region) : null;
      if (!to || !at) continue;
      const w = this.person(o.p, start, region);
      this.set(w, 'feira', nodes, i, at, [to.x, to.z]);
      Object.assign(w, { job: 'carreto', guest: true, speed: 0.04, cargo: { good: o.good, n: STOCK.load } });
      this.dress(w, 'folk:barrow');
      this.cast.push(w);
      o.n -= STOCK.load;
      return;
    }
    // Sem feira a pé dali: a oficina gasta ela mesma o que recebeu.
    o.n--;
  }

  // --- Rebanho ---------------------------------------------------------------------------------------------------------------------

  /** Tentativas da festa que não acharam caminho neste tamanho de mapa. */
  private barren = { size: 0, tries: 0 };

  private muster() {
    const want = Math.min(HERDS_MAX, Math.floor(this.near / HERD_TILES));
    if (this.asleep || !want || this.tick % 20) return;
    const { x, z, r } = this.focus, inSight = (p: Placed) => { const c = hexToWorld(p.q, p.r); return (c.x - x) ** 2 + (c.z - z) ** 2 <= r * r; };
    // A festa tem lugar guardado: com os outros rebanhos chegando antes e ficando, ela não nasceria. Num mapa pequeno em que ela não acha
    // caminho, o lugar volta a ser dos outros até a próxima peça.
    const size = this.board!.list.length;
    if (this.barren.size !== size) this.barren = { size, tries: 0 };
    const gala = !this.fete || this.barren.tries > 5 || this.herds.some((e) => e.fete), stage = !gala ? this.board!.list.filter((p) => pasture(p) && open(p) && inSight(p)) : [], fete = stage.length > 0;
    if (!fete && this.herds.length >= (!gala && want > 1 ? want - 1 : want)) return;
    const list = fete ? stage : this.board!.list, p = list[Math.floor(Math.random() * list.length)], c = hexToWorld(p.q, p.r);
    if (!inSight(p) || !pasture(p) || this.herds.some((o) => (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < (fete ? 1 : 9))) return;
    const g = this.grid(p);
    if (!g) return;
    const at = g.spotOn(T.Grass, 0, Math.random);
    if (!at) {
      if (fete) this.barren.tries++;
      return;
    }
    const region = g.regionAt(...at);
    const [wx, wy, wz] = this.world(p, at);
    const beast = (k: number): Beast => ({ x: wx, y: wy, z: wz, heading: 0, speed: 0, back: 0.08 + this.herdGap * (0.6 + k), side: ((k * 5) % 3 - 1) * 0.04 + (Math.random() - 0.5) * 0.014, s: null, off: 0, rest: null, late: false, round: false, graze: 0, tint: Math.floor(Math.random() * this.tints), beat: Math.random() * 6, stuck: 0 });
    const o: Herd = {
      fete, tile: p, region, legs: [], goal: at, route: [], cum: [], k: 1, d: 0, end: at, speed: 0.04, x: wx, y: wy, z: wz, heading: 0, stale: false,
      beasts: fete ? this.fete!.order.map((e, k) => ({ ...beast(k), ...e })) : Array.from({ length: this.herdSize }, (_, k) => beast(k)), dog: { ...beast(this.herdSize + 1), ...(fete && { back: this.fete!.dog }) }, trail: [{ x: wx, z: wz, s: 0 }], claim: [], wait: 0, vis: 0, leaving: false,
    };
    if (!this.drive(o)) {
      if (fete) this.barren.tries++;
      return;
    }
    // Já em marcha quando aparece: a fila está formada.
    if (fete) this.formUp(o);
    else for (let s = 0; s < 36; s += 0.25) this.stepHerd(o, 0.25);
    o.vis = 0;
    if (!o.leaving) this.herds.push(o);
  }

  /** Escolhe o próximo prado e parte. Dois rebanhos não dividem o caminho nem o prado: o que sai depois escolhe outro, ou espera. */
  private drive(o: Herd, shut?: Set<number>): boolean {
    const nodes = this.explore(o.tile, o.region, o.fete ? 8 : 6, true), taken = new Set(this.easy ? this.herds.flatMap((e) => (e === o ? [] : e.wait > 0 ? [e.tile.key] : [e.tile.key, ...e.claim])) : []);
    for (let tries = 0; tries < (o.fete ? 30 : 16) && nodes.length > 1; tries++) {
      const i = Math.floor((1 - Math.random() ** 2) * nodes.length), n = nodes[i];
      // A fila da festa leva meio minuto para se formar: enquanto houver escolha, o prado seguinte fica longe, para ela andar inteira.
      if (!n || n.depth < (!o.fete || tries > 25 ? 1 : tries > 17 ? 2 : 4) || !pasture(n.p)) continue;
      const claim: number[] = [];
      for (let k = i; k >= 0; k = nodes[k].parent) claim.push(nodes[k].p.key);
      if (claim.some((k) => taken.has(k) || shut?.has(k))) continue;
      // A festa é para se ver: enquanto houver escolha, passa ao largo da lavoura alta, da mata e do meio das casas.
      if (o.fete && tries < 24 && claim.some((k) => !open(this.board!.tiles.get(k)!))) continue;
      const goal = n.g.spotOn(T.Grass, n.region, Math.random);
      if (!goal) continue;
      o.legs = this.legsTo(nodes, i);
      o.goal = goal;
      o.claim = claim;
      return this.lay(o);
    }
    return false;
  }

  /** O rebanho em festa nasce em marcha: o pastor anda o comprimento da fila e cada um é posto no lugar dele no rastro. */
  private formUp(o: Herd) {
    const long = this.fete!.dog * this.stretch + 0.06;
    for (let n = 0; n < 200 && o.trail[0].s < long; n++) {
      const done = this.follow(o, 0.0125, 0.3), t = o.trail[0];
      if (done === null) o.leaving = true;
      if (done !== false) break;
      o.trail.unshift({ x: o.x, z: o.z, s: t.s + Math.hypot(t.x - o.x, t.z - o.z) });
    }
    for (const b of [...o.beasts, o.dog]) {
      const s = o.trail[0].s - b.back * this.stretch;
      // Caminho curto demais para a fila inteira: os últimos ainda estão no pasto de saída.
      if (s <= 0) continue;
      const at = this.onTrail(o, s), off = [1, 0.5, 0].map((f) => b.side * this.stretch * f).find((e) => !e || this.clear2(at.x - at.uz * e, at.z + at.ux * e))!;
      Object.assign(b, { s, off, x: at.x - at.uz * off, z: at.z + at.ux * off, heading: Math.atan2(at.uz, at.ux) });
    }
  }

  private stepHerd(o: Herd, dt: number) {
    if (o.stale) this.refresh(o);
    o.vis = Math.max(0, Math.min(1, o.vis + (o.leaving ? -dt : dt) * 0.8));
    if (o.leaving) {
      if (o.vis <= 0) this.herds.splice(this.herds.indexOf(o), 1);
      return;
    }
    // Anoiteceu no meio da marcha: o rebanho para onde está e deita até o dia voltar.
    if (this.asleep && o.wait <= 0) {
      const at = this.local(o.tile, o.x, o.z), g = this.need(o.tile);
      o.legs = [];
      o.end = (g?.regionAt(...at) ? at : g?.free(...at)) ?? at;
      o.region = g?.regionAt(...o.end) ?? 0;
      if (!this.halt(o)) this.graze(o);
    }
    if (o.wait > 0) {
      if (!this.asleep) o.wait -= dt;
      if (o.wait <= 0 && o.halted) {
        // Sem saída que não seja por dentro da fila: espalham-se no pasto, e a próxima marcha pode ser para qualquer lado.
        o.halted = false;
        o.wait = 0;
        if (!this.drive(o, this.under(o))) this.graze(o);
      } else if (o.wait <= 0) {
        o.wait = 0;
        // Rastro novo: cada um larga o pasto quando chega a vez dele na fila.
        o.trail = [{ x: o.x, z: o.z, s: 0 }];
        for (const b of [...o.beasts, o.dog]) b.s = null;
        if (!this.drive(o)) o.wait = 8;
      }
    } else {
      // O pastor espera quem ficou para trás.
      const gone = o.trail[0].s, lag = o.fete ? this.gap(o) : Math.max(0, ...o.beasts.map((b) => (b.s === null ? 0 : gone - b.back - b.s))) - this.herdLong * this.herdSize * 0.45;
      // Com um rebanho grande, enquanto ainda há quem entre na fila, ele vai um pouco mais devagar, para ninguém ficar longe.
      const pace = Math.max(0.3, Math.min(o.fete && this.fete!.stays && o.beasts.some((b) => b.s === null) ? 0.8 : 1, 1 - lag * 3)), done = this.follow(o, o.speed * pace * dt, dt);
      if (done === null) o.leaving = true;
      const t = o.trail[0], d = Math.hypot(t.x - o.x, t.z - o.z);
      if (d > 0.012) {
        o.trail.unshift({ x: o.x, z: o.z, s: t.s + d });
        // O rastro vai até o último da fila, e nunca acaba antes dele: na ponta, quem se atrasou ficaria um dentro do outro.
        if (o.trail.length > 150) {
          const tail = Math.min(gone - o.dog.back * (o.fete ? this.stretch : 1), ...o.beasts.map((b) => b.s ?? Infinity), o.dog.s ?? Infinity) - 0.1;
          while (o.trail.length > 150 && o.trail[o.trail.length - 2].s < tail) o.trail.pop();
        }
      }
      if (done && !this.halt(o)) this.graze(o);
    }
    for (const b of [...o.beasts, o.dog]) this.stepBeast(o, b, dt);
  }

  /**
   * O maior buraco na fila em festa, além do que ela tem de desenho. No chão estreito as fileiras viram uma só e a fila fica mais comprida, com
   * todos no lugar: contado do pastor até o último, isso seria atraso, e ele andaria devagar, com a fila num anda e para, até o fim da marcha.
   */
  private gap(o: Herd): number {
    let at = o.trail[0].s, back = 0, most = 0;
    // Quem guia conta mesmo solto: sem ele ninguém entra na fila, e o pastor iria embora sozinho.
    const end = o.trail[o.trail.length - 1].s, place = (b: Beast) => b.s ?? (b.role === 'guia' ? end : null);
    for (const b of o.beasts.filter((b) => place(b) !== null).sort((a, b) => place(b)! - place(a)!)) {
      most = Math.max(most, at - place(b)! - Math.max(this.herdLong, b.back - back) * this.stretch);
      [at, back] = [place(b)!, b.back];
    }
    return most;
  }

  /** O rebanho grande em festa descansa em fila, onde está: espalhado, levaria um minuto para se formar de novo. */
  private halt(o: Herd): boolean {
    if (!o.fete || !this.fete!.stays || o.beasts.some((b) => b.s === null)) return false;
    o.wait = 10 + Math.random() * 12;
    o.halted = true;
    for (const b of [...o.beasts, o.dog]) b.rest = null;
    return true;
  }

  /** As peças em que a fila ainda está, menos a do pastor: por elas ele não volta, senão andaria por dentro do rebanho. -1 = ponto sem peça. */
  private under(o: Herd): Set<number> {
    const keys = new Set<number>(), tail = Math.min(o.trail[0].s - this.fete!.dog * this.stretch, ...o.beasts.map((b) => b.s ?? Infinity));
    for (const t of o.trail) if (t.s > tail) {
      const at = this.spot(t.x, t.z);
      if (at?.p !== o.tile) keys.add(at ? at.p.key : -1);
    }
    return keys;
  }

  /** Chegou ao prado: os bichos se espalham pelo capim em volta do pastor e pastam. */
  private graze(o: Herd) {
    o.wait = 16 + Math.random() * 16;
    const g = this.need(o.tile);
    if (!g) return;
    const all = [...o.beasts, o.dog];
    // Quem está longe é decidido uma vez só, aqui: medido a cada quadro, o bicho parado no limite iria e voltaria sem sossego.
    for (const b of all) (b.rest = null), (b.round = false), (b.late = b.s === null && Math.hypot(b.x - o.x, b.z - o.z) > 0.34);
    for (const b of all) for (let tries = 0; tries < 16 && !b.rest; tries++) {
      const a = Math.random() * 6.28, r = 0.07 + Math.random() * (o.fete ? 0.3 : 0.2), at: V2 = [o.end[0] + Math.cos(a) * r, o.end[1] + Math.sin(a) * r];
      const free = g.regionAt(...at) === o.region && g.free(...at, o.region, 0.05);
      // Cada um com o seu pedaço de capim (os lugares são os meios das células), com o caminho livre até o pastor: na saída ele volta por ali.
      if (free && g.sees(o.end, free) && all.every(({ rest: e }) => !e || Math.hypot(e[0] - free[0], e[1] - free[1]) > (o.fete && tries < 12 ? 0.11 : 0.06))) b.rest = free;
    }
    for (const b of all) if (b.rest) {
      const [x, , z] = this.world(o.tile, b.rest);
      b.rest = [x, z];
    }
  }

  /** O ponto do rastro a `d` da saída e o rumo dele ali. */
  private onTrail(o: Herd, d: number) {
    const t = o.trail, at = (d: number) => {
      let lo = 0, hi = t.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (t[m].s > d) lo = m + 1;
        else hi = m;
      }
      const p = t[lo], q = t[Math.max(0, lo - 1)], f = Math.max(0, Math.min(1, (d - p.s) / (q.s - p.s || 1)));
      return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f };
    };
    const p = at(d), a = at(d - 0.035), b = at(d + 0.035), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { ...p, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l };
  }

  private stepBeast(o: Herd, b: Beast, dt: number) {
    const gone = o.trail[0].s;
    if (b.s !== null && !(b.rest && gone - b.s < 0.28)) this.march(o, b, b.s, dt);
    else this.roam(o, b, dt);
    // Parado, pasta: no prado e também na fila, à espera da vez.
    const eat = b.speed < 0.006;
    b.graze += ((eat ? 1 : 0) - b.graze) * (1 - Math.exp(-dt * (eat ? 0.8 : 2.5)));
    const at = this.spot(b.x, b.z);
    // Peça refeita agora: a altura fica como estava até a grade dela voltar, em um ou dois quadros.
    const g = at && this.grid(at.p);
    if (g) b.y = this.h.low(b.x, b.z) + this.h.roadY(g.rails) * g.onRoad(...at.at);
  }

  /** Do meio de um ao do outro na mesma fileira: o do tema, ou o do bicho miúdo da festa entre dois do bando. */
  private longOf(b: Beast, e = b) {
    return (b.role === 'bicho' && e.role === 'bicho' && this.fete?.long) || this.herdLong;
  }

  /** Meia largura de uma fileira. */
  private laneOf(b: Beast) {
    return b.role ? (this.fete?.lane ?? 0.0374) * this.stretch : 0.034;
  }

  /** Na fila: anda pelo rastro do pastor, que é chão livre, tão para o lado quanto cabe ali. */
  private march(o: Herd, b: Beast, s: number, dt: number) {
    // Quem já chegou ao fim do rastro continua até perto do pastor e só então se espalha pelo capim.
    const k = o.fete ? this.stretch : 1, want = o.trail[0].s - (b.rest ? 0.2 : b.back * k) - s;
    let goal = want < 0.004 ? 0 : Math.min(0.062, o.speed * 0.5 + want * 0.5);
    // De costas para o caminho (acabou de entrar na fila), ele vira antes de ganhar passo.
    goal *= 0.15 + 0.85 * Math.max(0, Math.cos(turn(b.heading, b.aim ?? b.heading)));
    // Ninguém sobe em cima de quem vai na frente: na passagem estreita a fila se estica. Na festa, a carga e quem fecha a fila também não
    // passam ao lado do rebanho que ficou para trás.
    for (const e of o.beasts) if (e !== b && e.s !== null && ((e.role !== b.role && e.back < b.back) || Math.abs(e.off - b.off) < this.laneOf(b))) {
      const far = e.s - s, long = this.longOf(b, e) * k;
      if ((far > 0 || (far === 0 && o.beasts.indexOf(e) < o.beasts.indexOf(b))) && far < long) {
        goal = Math.min(goal, Math.max(0, e.speed + (far - long * 0.85) * 0.8));
        // Entrou na frente quem tinha lugar mais atrás: trocam, senão ele esperaria a vez no meio do caminho.
        if (e.back > b.back && e.role === b.role) [e.back, b.back] = [b.back, e.back];
      }
    }
    b.speed += (goal - b.speed) * (1 - Math.exp(-dt * 2.5));
    b.s = Math.min(o.trail[0].s, s + b.speed * dt);
    // O lado: o dele, ou o que couber entre aqui e um passo adiante.
    const at = this.onTrail(o, b.s), next = this.onTrail(o, b.s + 0.06), side = b.side * k + Math.sin(this.time * 0.3 + b.beat) * 0.008;
    const fits = (f: number) => [at, next].every((p) => this.clear2(p.x - p.uz * side * f, p.z + p.ux * side * f));
    const to = side * (fits(1) ? 1 : fits(0.5) ? 0.5 : 0), pace = Math.abs(to) < Math.abs(b.off) ? 0.05 : 0.02;
    b.off += Math.max(-pace * dt, Math.min(pace * dt, to - b.off)) * Math.min(1, b.speed / 0.02);
    // Ao entrar na fila e onde o rastro dobra em bico, ele chega ao ponto andando, sem tranco.
    const dx = at.x - at.uz * b.off - b.x, dz = at.z + at.ux * b.off - b.z, d = Math.hypot(dx, dz), f = Math.min(1, (Math.max(0.03, b.speed) * 1.7 * dt) / (d || 1));
    // Olha para onde o rastro vai, um corpo adiante: assim a curva começa antes do bico.
    b.aim = Math.atan2(next.z + next.ux * b.off - b.z, next.x - next.uz * b.off - b.x);
    steer(b, b.aim, b.speed, dt, b === o.dog ? 1.6 : 1);
    b.x += dx * f;
    b.z += dz * f;
  }

  /**
   * Na festa a ordem conta: quem vem depois (as vacas depois da guia, a mula depois das vacas, a moça por último) segue pastando até os da
   * frente passarem pelo ponto do rastro onde ele vai entrar.
   */
  private myTurn(o: Herd, b: Beast): boolean {
    let near = Infinity, join = 0, front = Infinity;
    for (const t of b.round ? [o.trail[o.trail.length - 1]] : o.trail) {
      const e = Math.hypot(t.x - b.x, t.z - b.z);
      if (e < near) [near, join] = [e, t.s];
    }
    for (const e of o.beasts) {
      if (e.role === b.role) break;
      front = Math.min(front, e.s ?? -1);
    }
    return front > join + this.longOf(b) * 0.5;
  }

  /** Solto: vai ao lugar de pastar, ou do pasto à fila quando chega a vez dele. */
  private roam(o: Herd, b: Beast, dt: number) {
    // Se o pastor parou antes da vez dele (anoiteceu), ainda vai pela fila: em linha reta haveria casa e rio no meio.
    const gone = o.trail[0].s, off = o.wait > 0 ? b.late : gone > b.back * (o.fete ? this.stretch : 1) && (!b.role || b.s !== null || this.myTurn(o, b));
    if (b.s !== null) (b.s = null), (b.stuck = 0);
    let to: V2 = b.rest ?? [b.x, b.z], busy = false;
    if (off) {
      if (o.wait <= 0) b.rest = null;
      // O ponto do rastro mais perto dele; barrado por um tronco, a saída, de onde se chega a todo canto do pasto.
      let near = Infinity, join = o.trail[o.trail.length - 1];
      const k = o.fete ? this.stretch : 1;
      if (b.stuck > 0.6) b.round = true;
      if (!b.round) for (const t of o.trail) {
        const e = Math.hypot(t.x - b.x, t.z - b.z);
        if (e < near) [near, join] = [e, t];
      }
      // Na festa cada um entra já na fileira dele, se couber ali: num rebanho grande, todos pelo meio do rastro fariam fila para entrar na fila.
      const at = this.onTrail(o, join.s), lane = b.role && !b.round && this.clear2(at.x - at.uz * b.side * k, at.z + at.ux * b.side * k) ? b.side * k : 0;
      to = [at.x - at.uz * lane, at.z + at.ux * lane];
      // Na festa ele só entra quando há lugar: espera a uns passos do rastro quem vem passando.
      busy = !!b.role && o.beasts.some((e) => e !== b && e.s !== null && Math.abs(e.s - join.s) < this.longOf(b, e) * 0.7 * k && (e.role !== b.role || Math.abs(e.off - lane) < this.laneOf(b)));
      const dx = b.x - to[0], dz = b.z - to[1];
      if (!busy && Math.hypot(dx, dz) < 0.03 && (Math.abs(dx * at.ux + dz * at.uz) < 0.007 || Math.hypot(dx, dz) < 0.013)) {
        b.s = join.s;
        b.late = b.round = false;
        b.off = lane + dx * -at.uz + dz * at.ux;
        b.stuck = 0;
        return;
      }
    } else if (b.stuck > 0.6) {
      // Há algo entre ele e o lugar de pastar: pasta onde está. No meio da célula livre, não na beira dela: ali o corpo já encosta no arbusto.
      const s = this.spot(b.x, b.z), at = s && this.grid(s.p)?.free(...s.at, 0, 0.05);
      if (at) {
        const [x, , z] = this.world(s.p, at);
        to = b.rest = [x, z];
        b.stuck = 0;
      }
    }
    let dx = to[0] - b.x, dz = to[1] - b.z, d = Math.hypot(dx, dz), goal = d < (busy ? 0.065 * this.stretch : 0.012) ? 0 : Math.min(off ? 0.055 : 0.04, 0.014 + d * 0.4);
    if (!goal && !this.clear2(b.x, b.z)) {
      // Quem ficou preso atravessa o que há no meio (ver abaixo). Na hora de esperar, não fica plantado dentro da pedra: sai para o chão livre.
      const s = this.spot(b.x, b.z), at = s && this.grid(s.p)?.free(...s.at, 0, 0.15);
      if (at) {
        const [x, , z] = this.world(s.p, at);
        [dx, dz] = [x - b.x, z - b.z];
        d = Math.hypot(dx, dz);
        goal = Math.min(0.04, 0.014 + d * 0.4);
      }
    }
    // Num rebanho grande ele pode andar sem sair do lugar, empurrado pelos vizinhos ou raspando num canto: sem chegar mais perto por uns segundos,
    // vai direto, e se nem assim, passa.
    if (!goal || d < (b.best ?? Infinity) - 0.004 || d > b.best! + 0.15) (b.best = goal ? d : Infinity), (b.held = 0);
    else b.held = (b.held ?? 0) + dt;
    const held = b.role ? b.held! : 0;
    b.speed += (goal - b.speed) * (1 - Math.exp(-dt * 2.5));
    if (b.speed <= 0.004 || d < 1e-4) return spinTo(b, 0, dt);
    // Contorna os outros: o rumo se afasta de quem está perto.
    let ux = dx / d, uz = dz / d;
    if (b.role && held < 3) {
      for (const e of o.beasts) {
        const room = this.longOf(b, e) * 0.55 * this.stretch, ex = b.x - e.x, ez = b.z - e.z, far = Math.hypot(ex, ez);
        if (e === b || far >= room || far < 1e-5) continue;
        // De frente um para o outro, os dois saem para o mesmo lado de quem anda.
        const push = 1.6 * (1 - far / room), side = (ex * uz - ez * ux) >= 0 ? 1 : -1;
        ux += (push * ex) / far + push * 0.5 * uz * side;
        uz += (push * ez) / far - push * 0.5 * ux * side;
      }
      const l = Math.hypot(ux, uz) || 1;
      ux /= l;
      uz /= l;
    }
    // Anda para onde o corpo aponta, em curva; de costas para o lugar, quase para até virar, senão ficaria rodando em volta dele.
    const faces = steer(b, Math.atan2(uz, ux), b.speed, dt, b === o.dog ? 1.6 : 1), m = Math.min(d, b.speed * (0.12 + 0.88 * faces * faces) * dt);
    const hx = Math.cos(b.heading), hz = Math.sin(b.heading), ahead = b.stuck <= 0 && this.clear2(b.x + hx * (m + 0.02), b.z + hz * (m + 0.02));
    if (ahead) [ux, uz] = [hx, hz];
    const nx = b.x + ux * m, nz = b.z + uz * m;
    // Desvia do que está no meio: tenta um eixo de cada vez; preso por muito tempo, passa.
    const here = b.stuck > 4 || held > 7 || !this.clear2(b.x, b.z), free = (x: number, z: number) => here || (this.clear2(x, z) && this.clear2(x + ux * 0.012, z + uz * 0.012));
    if (free(nx, nz)) [b.x, b.z, b.stuck] = [nx, nz, Math.max(0, b.stuck - dt * 0.5)];
    else if (free(nx, b.z) && Math.abs(nx - b.x) > m * 0.2) b.x = nx;
    else if (free(b.x, nz) && Math.abs(nz - b.z) > m * 0.2) b.z = nz;
    else b.stuck += dt;
  }

  /** A peça debaixo do ponto do mundo e o ponto na orientação de origem dela; null = fora do tabuleiro. */
  private spot(x: number, z: number): { p: Placed; at: V2 } | null {
    const [ux, uz] = this.h.warp ? this.h.warp.inverse(x, z) : [x, z], [q, r] = worldToHex(ux, uz), p = this.board!.tiles.get(hkey(q, r));
    return p ? { p, at: this.inTile(p, ux, uz) } : null;
  }

  /** O ponto do mundo é chão livre? Fora do mapa, não; null = a grade da peça foi pedida e ainda vem (`parade.ts`). */
  openAt(x: number, z: number): boolean | null {
    const s = this.spot(x, z), g = s && this.grid(s.p);
    if (!s) return false;
    if (!g && this.grounds.has(s.p.key)) return null;
    // Na beira da peça a célula cai do lado de fora: vale a de dentro.
    return g?.open(s.at[0] * 0.96, s.at[1] * 0.96) ?? true;
  }

  /** Ainda dá para passar por aqui, a um passo da parede ou da água? null = a grade da peça foi pedida e ainda vem (a fila de lanternas). */
  passable(x: number, z: number): boolean | null {
    const s = this.spot(x, z), g = s && this.grid(s.p);
    if (!s) return false;
    if (!g) return this.grounds.has(s.p.key) ? null : false;
    return !!g.free(s.at[0] * 0.96, s.at[1] * 0.96, 0, 0.09);
  }

  /** A peça debaixo do ponto do mundo (o cão não sai da dele: noutra o chão pode ter outra altura). */
  keyAt(x: number, z: number) {
    return this.spot(x, z)?.p.key;
  }

  onMap(x: number, z: number) {
    return !!this.spot(x, z);
  }

  /** O ponto do mundo está livre na grade da peça dele? Sem grade, vale como livre. */
  private clear2(x: number, z: number): boolean {
    const s = this.spot(x, z);
    return !!s && (this.grid(s.p)?.open(...s.at) ?? true);
  }
}

/** Gente vira depressa, mas não num estalo: meia-volta em cerca de um segundo. */
const pivot = (by: number, dt: number) => Math.max(-3.2 * dt, Math.min(3.2 * dt, by));
/** Peça de campo aberto: sem lavoura, e com mais prado do que mata e casa. */
const open = (p: Placed) => !p.edges.includes(T.Field) && p.edges.filter((t) => t === T.Grass).length > p.edges.filter((t) => t === T.Forest || t === T.Village).length;
/** Prado de verdade: capim em duas bordas ou mais. */
const pasture = (p: Placed) => p.edges.filter((t) => t === T.Grass).length >= 2;
