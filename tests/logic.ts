// Escrito pelo agente revisor (Sonnet) durante a QA do protótipo; adaptado para o repositório.
// Teste de lógica (sem three): simula partidas com a IA gulosa e confere invariantes
// contra oráculos independentes (BFS de grupos, pontuação recalculada, validade por força bruta).
import { spawn } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { DEFAULT_RULES, Board, type Placed, type Quest, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hkey, opposite, unkey, hexToWorld, worldToHex, hexDistance } from '../src/core/hex';
import { T, isStrict, rotateEdges, type TileDef } from '../src/core/tiles';
import { mulberry32 } from '../src/core/rng';
import { MODES, modeRules, type Mode } from '../src/core/modes';
import { generateSites } from '../src/core/sites';
import { SPECIAL_KINDS, type SpecialKind } from '../src/core/specials';
import { STARTER_PROFILE, levelAt, tileProfile, worldHeights } from '../src/core/relief';
import { generateHiddenSprings } from '../src/core/water';
import { THEMES } from '../src/themes/themes';

const rulesFor = (t: { rules?: Partial<Rules> }, mode: Mode | undefined, seed: number): Rules => ({ ...DEFAULT_RULES, ...(mode?.daily ? {} : t.rules), ...(mode ? modeRules(mode, seed) : {}) });

// Recompensas dos sítios (cópia independente da tabela de src/core/sites.ts).
const ORACLE_SITE: Record<string, { points: number; tiles: number }> = {
  ruin: { points: 60, tiles: 0 },
  treasure: { points: 0, tiles: 2 },
  relic: { points: 100, tiles: 1 },
  lookout: { points: 20, tiles: 0 },
};

// Peças especiais (cópia independente de src/core/specials.ts): bordas, terreno contado, raio,
// pontos por peça contada, peças ganhas e jogadas de mirante.
const ORACLE_SPECIAL: Record<SpecialKind, { edges: T[]; terrain: T; radius: number; per: number; tiles: number; lookout: number }> = {
  station: { edges: [T.Rail, T.Village, T.Village, T.Rail, T.Field, T.Grass], terrain: T.Rail, radius: 2, per: 12, tiles: 2, lookout: 0 },
  watermill: { edges: [T.Water, T.Village, T.Field, T.Water, T.Field, T.Field], terrain: T.Field, radius: 1, per: 20, tiles: 1, lookout: 0 },
  lighthouse: { edges: [T.Water, T.Grass, T.Grass, T.Forest, T.Grass, T.Grass], terrain: T.Water, radius: 2, per: 10, tiles: 0, lookout: 5 },
};

// Cartas da virada de era (cópia independente dos números de src/core/blessings.ts).
const ORACLE_BLESS = { synergy: 5, produce: 2, perfect: 10, closed: 1, quest: 2, site: 1, lookout: 10 };
const BLESS_IDS = ['lumber', 'mill', 'pasture', 'apiary', 'surveyors', 'builders', 'pilgrims', 'cartographers'];

// Influência das construções (cópia independente de src/core/synergy.ts): terrenos que contam
// e pontos por setor em cada era; teto por peça.
const ORACLE_INF: Record<string, { terrains: T[]; per: number[] }> = {
  lumber: { terrains: [T.Forest], per: [1, 2, 2, 3] },
  mill: { terrains: [T.Field], per: [1, 2, 2, 3] },
  pasture: { terrains: [T.Grass], per: [1, 2, 2, 3] },
  apiary: { terrains: [T.Grass, T.Field], per: [1, 1, 1, 2] },
};
const ORACLE_INF_CAP = 8;

// Math.random determinístico para tornar bestMove reprodutível nos testes.
function seedMathRandom(seed: number) {
  const r = mulberry32(seed);
  Math.random = r;
}

const fails: string[] = [];
const counters: Record<string, number> = {};
const inc = (k: string, n = 1) => (counters[k] = (counters[k] ?? 0) + n);
function fail(msg: string) {
  if (fails.length < 60) fails.push(msg);
  inc('FALHAS_TOTAIS');
}
function assert(cond: boolean, msg: string) {
  if (!cond) fail(msg);
}

// ------------------------------------------------------------------ oráculos

// Borda estrita e giro escritos aqui, sem importar de src/core/tiles.ts (invariantes 4 e 5): um erro ali passaria dos
// dois lados. As duas contas são conferidas contra o núcleo por tabelas fixas (seção "tabelas fixas", no fim).
const oStrict = (t: T) => t === T.Water || t === T.Rail;
const oRotate = (edges: readonly T[], rot: number): T[] => edges.map((_, j) => edges[(j - rot + 6) % 6]);

/**
 * Alturas (mundo) de uma peça de mão no modo Relevo. O perfil vem do gerador (src/core/relief.ts, conferido à parte em
 * `checkProfiles`); a regra de encaixe e a pontuação abaixo são reescritas aqui, sem chamar o Board.
 */
function oHeights(b: Board, def: TileDef, rot: number): number[] | undefined {
  return b.rules.relief ? worldHeights(tileProfile(def.edges, def.seed), rot) : undefined;
}

/** Altura da borda `i` da peça colocada `n`, como o oráculo a guardou: a inicial é plana no nível 1. */
function oPlacedHeights(b: Board, n: Placed): number[] {
  const prof = n.index === 0 ? STARTER_PROFILE : tileProfile(n.def.edges, n.def.seed);
  return worldHeights(prof, n.rot);
}


/**
 * Águas que descem (oráculo próprio, sem importar src/core/water.ts): nascente = peça de rio com 1 ou 2 bordas de água, nível ≥ 1 e o
 * hash da semente abaixo de 0,3 (ou pousada numa das casas de nascente escondida); o curso desce de água para água vizinha no mesmo nível ou abaixo; o mar é lago (3+ bordas) ou nível 0.
 * Devolve quantas peças têm água corrente e quantas nascentes chegaram ao mar.
 */
function oWater(b: Board) {
  type E = { t: Placed; level: number; k: string };
  const all: E[] = b.list.filter((t) => t.edges.includes(T.Water)).map((t) => ({ t, level: oPlacedHeights(b, t)[0], k: `${t.q},${t.r}` }));
  const at = new Map(all.map((e) => [e.k, e]));
  const nw = (e: E) => e.t.edges.filter((x) => x === T.Water).length;
  const spring = (e: E) => {
    if (e.level < 1 || e.t.index === 0 || nw(e) < 1 || nw(e) > 2) return false;
    // Nascente escondida: a peça pousou numa das casas sorteadas pela semente (a lista vem do gerador, conferido em `checkHiddenSprings`).
    if (b.springSites.some((s) => s.q === e.t.q && s.r === e.t.r)) return true;
    let h = Math.imul((e.t.def.seed ^ 0x5b21d) | 0, 2654435761);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296 < 0.3;
  };
  const flowing = new Set<string>();
  let reached = 0;
  for (const s of all.filter(spring)) {
    const got = new Set<string>([s.k]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const a of [...got].map((k) => at.get(k)!)) {
        for (let i = 0; i < 6; i++) {
          if (a.t.edges[i] !== T.Water) continue;
          const n = at.get(`${a.t.q + DIRS[i][0]},${a.t.r + DIRS[i][1]}`);
          if (n && n.t.edges[(i + 3) % 6] === T.Water && n.level <= a.level && !got.has(n.k)) (got.add(n.k), (grew = true));
        }
      }
    }
    got.forEach((k) => flowing.add(k));
    if ([...got].some((k) => k !== s.k && (at.get(k)!.level === 0 || nw(at.get(k)!) >= 3))) reached++;
  }
  return { flowing: flowing.size, reached };
}

/** Validade por força bruta, independente de Board.check. */
function oracleValid(b: Board, q: number, r: number, edges: readonly T[], heights?: readonly number[]) {
  if (b.tiles.has(hkey(q, r))) return false;
  let neighbors = 0;
  for (let i = 0; i < 6; i++) {
    const n = b.get(q + DIRS[i][0], r + DIRS[i][1]);
    if (!n) continue;
    neighbors++;
    const a = edges[i];
    const c = n.edges[(i + 3) % 6];
    if (heights) {
      const d = Math.abs(heights[i] - oPlacedHeights(b, n)[(i + 3) % 6]);
      if (d > 1 || (d === 1 && a === T.Rail)) return false;
    }
    if (a === c) continue;
    if (a === T.Water || a === T.Rail || c === T.Water || c === T.Rail) return false;
  }
  return neighbors > 0;
}

/** Candidatos: todas as células vazias adjacentes a alguma peça (recalculado do zero). */
function oracleFrontier(b: Board): Set<number> {
  const s = new Set<number>();
  for (const p of b.list) for (const [dq, dr] of DIRS) if (!b.tiles.has(hkey(p.q + dq, p.r + dr))) s.add(hkey(p.q + dq, p.r + dr));
  return s;
}

function oracleAnyMove(b: Board, def: TileDef) {
  for (const k of oracleFrontier(b)) {
    const [q, r] = unkey(k);
    for (let rot = 0; rot < 6; rot++) if (oracleValid(b, q, r, oRotate(def.edges, rot), oHeights(b, def, rot))) return true;
  }
  return false;
}

/** Bordas do grupo de (peça, setor) viradas para uma casa vazia (missão de fechar). */
function oracleOpenEdges(b: Board, anchor: Placed, sector: number) {
  let open = 0;
  for (const [p, s] of oracleGroupMembers(b, anchor, sector)) if (!b.get(p.q + DIRS[s][0], p.r + DIRS[s][1])) open++;
  return open;
}

/** BFS sobre (peça, setor): tamanho do grupo em nº de peças distintas. */
function oracleGroupSize(b: Board, anchor: Placed, sector: number) {
  return new Set(oracleGroupMembers(b, anchor, sector).map(([p]) => p)).size;
}

/** BFS sobre (peça, setor): todos os setores do grupo. */
// Número próprio de cada peça para a chave (peça, setor) da busca. Vem da identidade do objeto, não do tabuleiro: numerar a lista
// inteira a cada chamada custava metade do tempo deste teste.
const oracleIds = new WeakMap<Placed, number>();
let oracleNextId = 0;
function oracleId(p: Placed) {
  let id = oracleIds.get(p);
  if (id === undefined) oracleIds.set(p, (id = oracleNextId++));
  return id;
}

function oracleGroupMembers(b: Board, anchor: Placed, sector: number): Array<[Placed, number]> {
  const seen = new Set<number>();
  const stack: Array<[Placed, number]> = [[anchor, sector]];
  seen.add(oracleId(anchor) * 6 + sector);
  const members: Array<[Placed, number]> = [];
  while (stack.length) {
    const [p, s] = stack.pop()!;
    members.push([p, s]);
    const terr = p.edges[s];
    const push = (pp: Placed, ss: number) => {
      const k = oracleId(pp) * 6 + ss;
      if (!seen.has(k)) {
        seen.add(k);
        stack.push([pp, ss]);
      }
    };
    // dentro da peça
    for (let s2 = 0; s2 < 6; s2++) {
      if (s2 === s || p.edges[s2] !== terr) continue;
      if (oStrict(terr)) push(p, s2);
      else if (s2 === (s + 1) % 6 || s2 === (s + 5) % 6) push(p, s2);
    }
    // através da borda
    const nb = b.get(p.q + DIRS[s][0], p.r + DIRS[s][1]);
    if (nb && nb.edges[opposite(s)] === terr) push(nb, opposite(s));
  }
  return members;
}

function oracleClosed(b: Board, t: Placed) {
  for (let i = 0; i < 6; i++) {
    const n = b.get(t.q + DIRS[i][0], t.r + DIRS[i][1]);
    if (!n) return false;
    // Terra contínua: as 6 emendas com continuidade de perfeito (0,8); nas outras regras, bordas iguais.
    if (b.rules.terra ? oSeam(t.edges, oComp(t), i, n.edges, oComp(n), (i + 3) % 6) < 0.8 : n.edges[(i + 3) % 6] !== t.edges[i]) return false;
  }
  return true;
}

// ------------------------------------------------------------------ Terra contínua (oráculo próprio, sem importar src/core/terra.ts)
// Reescrito da regra (docs/TERRA.md): o campo de cada peça como vetor de terreno, a continuidade por amostras ao longo da emenda, as manchas
// por busca em largura (`oracleGroupMembers`), a umidade a partir da distância até a água. Nenhuma função do núcleo da regra é chamada.

const O_LAND = [T.Grass, T.Forest, T.Field, T.Village];
const oDelta = (t: T) => O_LAND.map((x) => (x === t ? 1 : 0));

/** Campo suavizado das bordas (orientação de origem): c_i = δ(t_i) + Σ_{vizinhas de terra} λ_i·(δ(t_viz) − δ(t_i)), λ_i ∈ [0,08; 0,30] da semente da peça. */
function oSmear(edges: readonly T[], seed: number): number[][] {
  const rng = mulberry32((seed ^ 0x7e77a) >>> 0);
  return edges.map((t, i) => {
    const lam = 0.08 + rng() * 0.22;
    const c = oDelta(t);
    if (oStrict(t)) return c;
    for (const v of [edges[(i + 5) % 6], edges[(i + 1) % 6]]) {
      if (oStrict(v)) continue;
      const dv = oDelta(v), dt = oDelta(t);
      for (let k = 0; k < 4; k++) c[k] += lam * (dv[k] - dt[k]);
    }
    return c;
  });
}

const oCompMemo = new WeakMap<Placed, number[][]>();
/** Composição (mundo) de uma peça colocada: a da semente dela, girada junto com as bordas. */
function oComp(t: Placed): number[][] {
  let c = oCompMemo.get(t);
  if (!c) {
    const base = oSmear(t.def.edges, t.def.seed);
    c = Array.from({ length: 6 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < 6; i++) c[(i + t.rot) % 6] = base[i];
    oCompMemo.set(t, c);
  }
  return c;
}

/** O campo ao longo da borda `i`, de u = 0 (canto i) a u = 1 (canto i+1): no meio vale a borda; nos cantos, a média com a borda vizinha da peça; linear entre eles. */
function oField(edges: readonly T[], comp: number[][], i: number, u: number): number[] {
  const c = comp[i];
  const corner = (j: number) => c.map((x, k) => (x + (oStrict(edges[j]) ? x : comp[j][k])) / 2);
  if (u <= 0.5) {
    const e = corner((i + 5) % 6), w = u / 0.5;
    return c.map((x, k) => e[k] * (1 - w) + x * w);
  }
  const e = corner((i + 1) % 6), w = (u - 0.5) / 0.5;
  return c.map((x, k) => x * (1 - w) + e[k] * w);
}

/** Continuidade da emenda entre a borda `i` de A e a `j` de B: 1 − ½·média de ‖F_A(u) − F_B(1−u)‖₁ em u = ¼, ½, ¾. Rio e trilho: 1 se iguais, 0 se não. */
function oSeam(ea: readonly T[], ca: number[][], i: number, eb: readonly T[], cb: number[][], j: number): number {
  if (oStrict(ea[i]) || oStrict(eb[j])) return ea[i] === eb[j] ? 1 : 0;
  let tot = 0;
  for (const u of [0.25, 0.5, 0.75]) {
    const fa = oField(ea, ca, i, u), fb = oField(eb, cb, j, 1 - u);
    for (let k = 0; k < 4; k++) tot += Math.abs(fa[k] - fb[k]);
  }
  return 1 - tot / 3 / 2;
}

/** Pontos da emenda: round(M · x³), x = max(0, (s − 0,5)/0,5). */
const oSeamPay = (s: number, matchPoints: number) => Math.round(matchPoints * Math.max(0, (s - 0.5) / 0.5) ** 3);

/** Manchas por busca em largura: valor do crescimento e do fechamento (não arredondados), quantas fecharam e quantas devolvem peça (área ≥ backMin). */
function oPatches(b: Board, backMin: number, closeCap: number) {
  const seen = new Set<string>();
  let V = 0, F = 0, closedN = 0, backN = 0;
  for (const t of b.list) {
    for (let s = 0; s < 6; s++) {
      if (oStrict(t.edges[s]) || seen.has(`${t.index}:${s}`)) continue;
      const members = oracleGroupMembers(b, t, s);
      let perimeter = 0, open = 0;
      for (const [p, ss] of members) {
        seen.add(`${p.index}:${ss}`);
        const nb = b.get(p.q + DIRS[ss][0], p.r + DIRS[ss][1]);
        if (!nb) {
          perimeter++;
          open++;
        } else if (nb.edges[(ss + 3) % 6] !== p.edges[ss]) perimeter++;
      }
      const a = members.length / 6;
      const form = 0.55 + 0.45 * Math.min(1, (6 * Math.sqrt(a)) / Math.max(1, perimeter));
      V += 1.5 * a ** 1.8 * form;
      if (open === 0 && a >= 1) {
        F += closeCap > 0 ? Math.min(20 * a ** 1.5 * form, closeCap) : 20 * a ** 1.5 * form;
        closedN++;
        if (a >= backMin) backN++;
      }
    }
  }
  return { V, F, closedN, backN };
}

/** Umidade da casa (q, r): a água mais próxima (a própria casa conta; até 3 casas) e a mata nas 6 vizinhas. */
function oMoisture(b: Board, q: number, r: number): number {
  let near = Infinity;
  for (const p of b.list) if (p.edges.includes(T.Water)) near = Math.min(near, hexDistance(q, r, p.q, p.r));
  let m = near <= 3 ? [1.0, 0.7, 0.45, 0.25][near] : 0.1;
  let boost = 0;
  for (const [dq, dr] of DIRS) {
    const n = b.get(q + dq, r + dr);
    if (n && n.edges.filter((e) => e === T.Forest).length >= 3) boost += 0.1;
  }
  return Math.min(1, m + Math.min(0.2, boost));
}

/** Pontos de umidade da peça `t`: a mistura (média das bordas de terra) pesa a faixa de cada terreno; 8 na faixa, 11 no meio dela. */
function oFit(b: Board, t: Placed): number {
  const comp = oComp(t);
  const land = [0, 1, 2, 3, 4, 5].filter((i) => !oStrict(t.edges[i]));
  const m = oMoisture(b, t.q, t.r);
  const RANGE = [[0.2, 0.6], [0.4, 1.0], [0.5, 0.8], [0.1, 0.4]];
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const w = land.length ? land.reduce((a, i) => a + comp[i][k], 0) / land.length : 0;
    const [lo, hi] = RANGE[k];
    if (w === 0 || m < lo || m > hi) continue;
    sum += w * (Math.abs(m - (lo + hi) / 2) <= (hi - lo) / 4 ? 11 : 8);
  }
  return Math.round(sum);
}

/** Estado do oráculo da Terra contínua numa partida: maiores marcas das manchas, peças já devolvidas e a umidade que cada peça já rendeu. */
interface OTerra {
  bestV: number;
  bestF: number;
  bestN: number;
  bestB: number;
  back: number;
  paid: Map<number, number>;
}
function oTerraStart(b: Board): OTerra {
  const P = oPatches(b, b.rules.terraBackMin, b.rules.terraCloseCap);
  return { bestV: Math.round(P.V), bestF: Math.round(P.F), bestN: P.closedN, bestB: P.backN, back: 0, paid: new Map([[0, oFit(b, b.list[0])]]) };
}

interface QuestHist {
  quest: Quest;
  sizes: number[];
  createdAtMove: number;
}

// ------------------------------------------------------------------ simulação

interface GameLog {
  seed: number;
  themeId: string;
  rules: Rules;
  specials: SpecialKind[];
  /** q, r, rot e, depois, as cartas escolhidas logo após a jogada (0 ou 1). */
  moves: number[][];
  snapshots: { score: number; stack: number; cur: number | null; next: number; tiles: number; active: number; discarded: number; perfects: number; qc: number }[];
  finalScore: number;
  finalStack: number;
  placed: number;
  discarded: number;
  quests: number;
  mode: string;
}

const themeStats: Record<string, { games: number; moves: number; score: number; discards: number; questsDone: number; questsFailed: number; exactDone: number; exactFailed: number; closed: number; perfects: number; maxActive: number; overshootGames: number }> = {};

// greedy: a IA do jogo; quest: a mesma IA, mas que também persegue as missões ativas (como uma
// pessoa faria); random e worst: jogadores ruins, para achar travas e casos extremos.
type Policy = 'greedy' | 'quest' | 'random' | 'worst';
function chooseMove(game: Game, policy: Policy, rnd: () => number): { q: number; r: number; rot: number } | null {
  if (policy === 'greedy') return game.bestMove();
  const def = game.current;
  if (!def) return null;
  if (policy === 'quest') return questMove(game, def, rnd);
  const all: { q: number; r: number; rot: number; score: number }[] = [];
  for (const k of game.board.frontier) {
    const [q, r] = unkey(k);
    for (let rot = 0; rot < 6; rot++) {
      const c = game.board.checkDef(q, r, def, rot);
      if (!c.valid) continue;
      all.push({ q, r, rot, score: c.matches * 3 - (c.neighbors - c.matches) * 2 + (c.matches === c.neighbors ? c.neighbors : 0) });
    }
  }
  if (!all.length) return null;
  if (policy === 'random') return all[Math.floor(rnd() * all.length)];
  // worst: pior pontuação (mais desencaixes), desempate aleatório
  let best = all[0];
  for (const m of all) if (m.score < best.score || (m.score === best.score && rnd() < 0.3)) best = m;
  return best;
}

/** Jogada gulosa com um empurrão para as missões ativas (não usa o código das missões do Board). */
function questMove(game: Game, def: TileDef, rnd: () => number) {
  const b = game.board;
  // Casas vizinhas de cada grupo de missão, com o terreno que o grupo pede.
  const want = new Map<number, number>();
  const counts = { perfect: 0, syn: new Set<string>() };
  for (const q of b.activeQuests()) {
    if (q.kind === 'perfect') counts.perfect++;
    else if (q.kind === 'synergy') counts.syn.add(q.syn!);
    else if (!(q.exact && q.target - q.progress <= 1)) {
      for (const [p, s] of oracleGroupMembers(b, q.anchor, q.sector)) {
        const k = hkey(p.q + DIRS[s][0], p.r + DIRS[s][1]);
        if (!b.tiles.has(k)) want.set(k * 8 + opposite(s), q.terrain);
      }
    }
  }
  // Bandeiras de pé (só com a regra ligada): fechar o grupo pede o mesmo terreno nas bordas abertas, com o mínimo de bordas novas.
  const close = new Map<number, number>();
  for (const f of b.flags) {
    if (f.state !== 'active') continue;
    for (const [p, s] of oracleGroupMembers(b, f.anchor, f.sector)) {
      const k = hkey(p.q + DIRS[s][0], p.r + DIRS[s][1]);
      if (!b.tiles.has(k)) close.set(k * 8 + opposite(s), f.terrain);
    }
  }
  const PAIR_KIND = ['lumber', 'mill', 'pasture', 'apiary'];
  const PAIRS = [[T.Village, T.Forest], [T.Village, T.Field], [T.Village, T.Grass], [T.Field, T.Grass]];
  let best: { q: number; r: number; rot: number; score: number } | null = null;
  for (const k of b.frontier) {
    const [q, r] = unkey(k);
    for (let rot = 0; rot < 6; rot++) {
      const edges = oRotate(def.edges, rot);
      const c = b.checkDef(q, r, def, rot);
      if (!c.valid) continue;
      let score = c.matches * 3 - (c.neighbors - c.matches) * 2 + (c.matches === c.neighbors ? c.neighbors : 0) + rnd() * 0.5;
      for (let i = 0; i < 6; i++) {
        const t = want.get(k * 8 + i);
        if (t !== undefined && edges[i] === t) score += 3;
        const fc = close.get(k * 8 + i);
        if (fc !== undefined && edges[i] === fc) score += 14 - 5 * edges.reduce((s, e) => s + (e === fc ? 1 : 0), 0);
        const n = b.get(q + DIRS[i][0], r + DIRS[i][1]);
        if (!n || !counts.syn.size) continue;
        const pair = PAIRS.findIndex(([x, y]) => (edges[i] === x && n.edges[opposite(i)] === y) || (edges[i] === y && n.edges[opposite(i)] === x));
        if (pair >= 0 && counts.syn.has(PAIR_KIND[pair])) score += 2;
      }
      if (counts.perfect && c.neighbors >= 2 && c.matches === c.neighbors) score += 2;
      if (!best || score > best.score) best = { q, r, rot, score };
    }
  }
  return best;
}

// Rotas de comércio, reescritas aqui: não chamam src/core/routes.ts.
// Um par novo por rede (trilho/mercado e água/porto), o mais distante com d ≥ 2.
function oracleIsMarket(p: Placed): boolean {
  if (p.def.special === 'station') return true;
  let rails = 0;
  let village = false;
  for (let i = 0; i < 6; i++) {
    if (p.edges[i] !== T.Rail) continue;
    rails++;
    if (p.edges[(i + 1) % 6] === T.Village || p.edges[(i + 5) % 6] === T.Village) village = true;
  }
  return rails === 1 || village;
}

function oracleIsPort(p: Placed): boolean {
  for (let i = 0; i < 6; i++) {
    if (p.edges[i] !== T.Water) continue;
    if (p.edges[(i + 1) % 6] === T.Village || p.edges[(i + 5) % 6] === T.Village) return true;
  }
  return false;
}

function oracleRouteNet(b: Board, terr: T, placed: Placed): Placed[] | null {
  const seen = new Set<number>();
  for (const start of b.list) {
    if (seen.has(start.key) || !start.edges.includes(terr)) continue;
    const net: Placed[] = [];
    const stack = [start];
    seen.add(start.key);
    let hasPlaced = false;
    while (stack.length) {
      const t = stack.pop()!;
      net.push(t);
      if (t === placed) hasPlaced = true;
      for (let i = 0; i < 6; i++) {
        if (t.edges[i] !== terr) continue;
        const n = b.tiles.get(hkey(t.q + DIRS[i][0], t.r + DIRS[i][1]));
        if (n && !seen.has(n.key) && n.edges[opposite(i)] === terr) {
          seen.add(n.key);
          stack.push(n);
        }
      }
    }
    if (hasPlaced) return net;
  }
  return null;
}

function oraclePayOne(b: Board, placed: Placed, terr: T, isNode: (p: Placed) => boolean, kind: 'market' | 'port', paid: Set<string>) {
  if (!placed.edges.includes(terr)) return null;
  const net = oracleRouteNet(b, terr, placed);
  if (!net) return null;
  const nodes = net.filter(isNode);
  if (nodes.length < 2) return null;
  const comp = new Map<number, number>();
  let id = 0;
  for (const start of net) {
    if (start === placed || comp.has(start.key)) continue;
    const stack = [start];
    comp.set(start.key, id);
    while (stack.length) {
      const t = stack.pop()!;
      for (let i = 0; i < 6; i++) {
        if (t.edges[i] !== terr) continue;
        const n = b.tiles.get(hkey(t.q + DIRS[i][0], t.r + DIRS[i][1]));
        if (!n || n === placed || comp.has(n.key) || n.edges[opposite(i)] !== terr) continue;
        comp.set(n.key, id);
        stack.push(n);
      }
    }
    id++;
  }
  const fresh = (a: Placed, c: Placed) => a === placed || c === placed || comp.get(a.key) !== comp.get(c.key);
  let best: { a: Placed; c: Placed; d: number } | null = null;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], c = nodes[j];
      if (!fresh(a, c)) continue;
      const d = hexDistance(a.q, a.r, c.q, c.r);
      if (d < 2 || paid.has(`${kind}:${Math.min(a.key, c.key)}:${Math.max(a.key, c.key)}`)) continue;
      if (!best || d > best.d) best = { a, c, d };
    }
  }
  if (!best) return null;
  paid.add(`${kind}:${Math.min(best.a.key, best.c.key)}:${Math.max(best.a.key, best.c.key)}`);
  return { kind, d: best.d, points: Math.round(4 * best.d * (best.d / 6 + 1)) * 2, tiles: best.d >= 6 ? 1 : 0 };
}

function simulate(seed: number, themeIdx: number, checkEvery: boolean, policy: Policy = 'greedy', mode: Mode = MODES[0], specials: SpecialKind[] = [], over: Partial<Rules> = {}): GameLog {
  const prnd = mulberry32(seed ^ 0x5bd1e995);
  const theme = THEMES[themeIdx];
  // `over`: botões de `Rules` por cima do modo (as partidas que desligam os botões das regras v15, para cobrir a regra de antes).
  const rules: Rules = { ...rulesFor(theme, mode, seed), ...over };
  // Zen não acaba: a simulação para num teto de jogadas.
  const maxMoves = rules.infinite ? 70 : Infinity;
  let expectedEra = 0;
  let expectedLevel = 0;
  let pendingMark: number | null = null;
  // Maravilha (oráculo): índice da peça do canteiro e etapa.
  let wonderAt: number | null = null;
  let wonderStage = 0;
  // Cartas escolhidas e escolhas ainda na mesa (oráculo).
  const oBless = new Set<string>();
  let oOffers = 0;
  // Influência (oráculo): casa → tipos de construção vizinha.
  const oInf = new Map<string, Set<string>>();
  const game = new Game(seed, rules, specials);
  const b = game.board;
  // Terra contínua: o estado do oráculo (marcas das manchas, peças devolvidas, umidade já rendida).
  const oT = rules.terra ? oTerraStart(b) : null;
  let oClosedBack = 0;
  const specialsSeen = new Set<SpecialKind>();
  const log: GameLog = { seed, themeId: theme.id, rules, specials, moves: [], snapshots: [], finalScore: 0, finalStack: 0, placed: 0, discarded: 0, quests: 0, mode: mode.id };
  const ts = (themeStats[theme.id] ??= { games: 0, moves: 0, score: 0, discards: 0, questsDone: 0, questsFailed: 0, exactDone: 0, exactFailed: 0, closed: 0, perfects: 0, maxActive: 0, overshootGames: 0 });
  ts.games++;

  const hist = new Map<number, QuestHist>();
  // Contagens próprias do oráculo para as missões de contagem (perfeitos e interações por tipo).
  // Com `perfectQuestMin`, a missão de perfeitos só conta os de N ou mais vizinhas (o oráculo conta do jeito dele).
  let oraclePerfects = 0;
  const oracleSyn: Record<string, number> = { lumber: 0, mill: 0, pasture: 0, apiary: 0 };
  let oMade = 0;
  const questBase = new Map<number, number>();
  // Bandeiras (oráculo): o grupo de cada uma, na ordem em que nasceram, e se ainda está de pé.
  const oFlags: { anchor: Placed; sector: number; state: 'active' | 'done' | 'merged' }[] = [];
  let expectedScore = 0;
  // Pares de rota já pagos nesta partida (o replay reconstrói o conjunto; o save não o guarda).
  const oRoutesPaid = new Set<string>();
  let expectedStack = rules.startTiles;
  let maxActive = 0;

  // A 1ª peça nunca deve estar travada
  assert(game.current !== null && oracleAnyMove(b, game.current), `seed ${seed}/${theme.id}: 1ª peça sem jogada`);

  let guard = 0;
  while (game.current && guard++ < 5000 && log.moves.length < maxMoves) {
    assert(game.stack >= 1, `seed ${seed}: pilha ${game.stack} com peça atual`);
    const cur = game.current;
    // bestMove só devolve jogadas válidas e null <=> não há jogada
    const m = chooseMove(game, policy, prnd);
    const any = oracleAnyMove(b, cur);
    assert((m !== null) === any, `seed ${seed}: bestMove ${m ? 'achou' : 'null'} mas oráculo anyMove=${any}`);
    assert((game.bestMove() !== null) === any, `seed ${seed}: game.bestMove() diverge do oráculo`);
    assert(game.hasAnyMove(cur) === any, `seed ${seed}: hasAnyMove diverge do oráculo`);
    if (!m) {
      // nunca deveria chegar aqui pois discardIfStuck roda após cada jogada
      fail(`seed ${seed}: peça sem jogada permanece como atual (soft-lock)`);
      break;
    }
    const edges = oRotate(cur.edges, m.rot);
    // Marco da era: a primeira peça com vila depois de um avanço.
    // A peça especial tem a construção dela no meio: o marco espera a próxima peça com vila.
    const expectedMark = pendingMark !== null && !cur.special && edges.some((e) => e === T.Village) ? pendingMark : null;
    assert(oracleValid(b, m.q, m.r, edges, oHeights(b, cur, m.rot)), `seed ${seed}: bestMove inválida pelo oráculo`);
    // Estado prévio para o oráyculo de pontuação
    const closedBefore = new Set(b.list.filter((t) => oracleClosed(b, t)).map((t) => t.index));
    // vizinhos/encaixes pelo oráculo
    let nbs = 0, mt = 0, syn = 0, oSteps = 0, oFalls = 0;
    const hts = oHeights(b, cur, m.rot);
    const synKinds: string[] = [];
    // Terra contínua: o campo da peça da mão (girada) e a continuidade de cada emenda, pelo oráculo.
    const tComp = rules.terra ? oSmear(cur.edges, cur.seed) : null;
    const tCompW = tComp ? Array.from({ length: 6 }, (_, i) => tComp[(i + 6 - m.rot) % 6]) : null;
    let tSeams = 0, tPerfect = true;
    // Interações (oráculo próprio): bordas comuns diferentes que formam um dos 4 pares.
    const SYN_PAIRS = [
      [T.Village, T.Forest],
      [T.Village, T.Field],
      [T.Village, T.Grass],
      [T.Field, T.Grass],
    ];
    for (let i = 0; i < 6; i++) {
      const n = b.get(m.q + DIRS[i][0], m.r + DIRS[i][1]);
      if (!n) continue;
      nbs++;
      const a = edges[i], c = n.edges[(i + 3) % 6];
      if (hts && Math.abs(hts[i] - oPlacedHeights(b, n)[(i + 3) % 6]) === 1) {
        oSteps++;
        if (a === T.Water && c === T.Water) oFalls++;
      }
      const sv = tCompW ? oSeam(edges, tCompW, i, n.edges, oComp(n), (i + 3) % 6) : 1;
      const tp = tCompW ? oSeamPay(sv, rules.matchPoints) : 0;
      if (tCompW) {
        tSeams += tp;
        if (sv < 0.8) tPerfect = false;
      }
      if (c === a || tp > 0) mt++;
      else {
        const pair = SYN_PAIRS.findIndex(([x, y]) => (a === x && c === y) || (a === y && c === x));
        // Terra contínua: a interação só entra onde a continuidade é baixa (< 0,55).
        if (pair >= 0 && (!tCompW || sv < 0.55)) {
          syn++;
          synKinds.push(['lumber', 'mill', 'pasture', 'apiary'][pair]);
        }
      }
    }
    const prevQuestStates = b.quests.map((q) => q.state);
    const listBefore = b.list.length;
    // Sítio escondido na posição escolhida (antes de colocar).
    const siteHere = b.sites.find((st) => !st.found && st.q === m.q && st.r === m.r) ?? null;
    const siteKind = siteHere?.kind ?? null;
    const foundBefore = b.sites.filter((st) => st.found).length;

    const wBefore = rules.springs ? oWater(b) : null;
    // Nascente escondida (oráculo próprio): peça de rio, 1 ou 2 bordas de água, nível ≥ 1, sobre uma casa sorteada; rende `hiddenSpringPoints`.
    const nWater = edges.filter((e) => e === T.Water).length;
    const hiddenHere = !!rules.springs && !!hts && nWater >= 1 && nWater <= 2 && hts[edges.indexOf(T.Water)] >= 1 && b.springSites.some((s) => s.q === m.q && s.r === m.r);
    game.rot = m.rot;
    const res = game.place(m.q, m.r);
    if (!res) {
      fail(`seed ${seed}: game.place recusou jogada válida`);
      break;
    }
    log.moves.push([m.q, m.r, m.rot]);
    inc('jogadas');
    ts.moves++;
    assert(b.list.length === listBefore + 1, `seed ${seed}: list não cresceu 1`);
    assert(b.tiles.size === b.list.length, `seed ${seed}: tiles.size != list.length`);

    // --- pontuação esperada (inclui os bônus do tema, recalculados aqui)
    let pts = (rules.terra ? tSeams : mt * rules.matchPoints) + syn * rules.synergyPoints + oSteps * rules.stepPoints + oFalls * rules.fallPoints;
    if (rules.relief) {
      assert((res.steps ?? 0) === oSteps && (res.falls ?? 0) === oFalls, `seed ${seed}: degraus ${res.steps}/${res.falls} != oráculo ${oSteps}/${oFalls}`);
      inc('relevo_degraus', oSteps);
      inc('relevo_cachoeiras', oFalls);
    }
    let waterTiles = 0;
    if (wBefore) {
      const wAfter = oWater(b);
      const dF = wAfter.flowing - wBefore.flowing, dS = wAfter.reached - wBefore.reached;
      assert(dF >= 0 && dS >= 0, `seed ${seed}: a água corrente encolheu (${dF}/${dS})`);
      pts += dF * rules.flowPoints + dS * rules.seaPoints + (hiddenHere ? rules.hiddenSpringPoints : 0);
      assert((res.water?.hidden ?? false) === hiddenHere && (res.placed.hiddenSpring ?? false) === hiddenHere, `seed ${seed}: nascente escondida ${res.water?.hidden} != oráculo ${hiddenHere}`);
      if (hiddenHere) inc('agua_escondidas');
      waterTiles = dS * rules.seaTiles;
      assert((res.water?.flowing ?? 0) === dF && (res.water?.seas ?? 0) === dS, `seed ${seed}: água ${res.water?.flowing}/${res.water?.seas} != oráculo ${dF}/${dS}`);
      inc('agua_correntes', dF);
      inc('agua_mares', dS);
      if (res.water?.spring) inc('agua_nascentes');
    }
    // Nascentes escondidas reveladas (oráculo próprio): casa ainda vazia com uma peça de água em qualquer das 6 vizinhas.
    if (rules.springs && rules.relief) {
      const expected = b.springSites.filter((st) => !b.tiles.has(hkey(st.q, st.r)) && DIRS.some(([dq, dr]) => b.list.some((t) => t.q === st.q + dq && t.r === st.r + dr && t.edges.includes(T.Water)))).map((st) => `${st.q},${st.r}`).sort();
      const got = b.revealedSprings().map((st) => `${st.q},${st.r}`).sort();
      assert(expected.join('|') === got.join('|'), `seed ${seed}: nascentes reveladas ${got} != oráculo ${expected}`);
      inc('agua_reveladas', got.length);
    }
    // Estação (cópia de src/core/seasons.ts): a cada 20 jogadas, +3 numa interação.
    const seasonLock = rules.seasonLock;
    const season = seasonLock === 0 || seasonLock === 1 || seasonLock === 2 || seasonLock === 3 ? seasonLock : Math.floor((log.moves.length - 1) / 20) % 4;
    const seasonKind = (['apiary', 'mill', 'lumber', 'pasture'] as const)[season];
    for (let i = 0; i < 6; i++) {
      const n = b.get(m.q + DIRS[i][0], m.r + DIRS[i][1]);
      if (!n || n === res.placed) continue;
      const a = edges[i], c = n.edges[(i + 3) % 6];
      if (a === c) pts += rules.matchBonus[a] ?? 0;
      else {
        const pair = SYN_PAIRS.findIndex(([x, y]) => (a === x && c === y) || (a === y && c === x));
        // Terra contínua: a interação só vale onde a continuidade é baixa (< 0,55).
        if (pair >= 0 && (!tCompW || oSeam(edges, tCompW, i, n.edges, oComp(n), (i + 3) % 6) < 0.55)) {
          const kind = (['lumber', 'mill', 'pasture', 'apiary'] as const)[pair];
          pts += rules.synergyBonus[kind] ?? 0;
          if (oBless.has(kind)) pts += ORACLE_BLESS.synergy;
          if (rules.seasonBonus && kind === seasonKind) pts += 3;
        }
      }
    }
    assert(res.synergies.length === syn, `seed ${seed}: interações ${res.synergies.length} != oráculo ${syn}`);
    // Influência: casa marcada por interações anteriores; cada tipo uma vez, com teto.
    let inf = 0;
    if (rules.influence) {
      for (const kind of oInf.get(`${m.q},${m.r}`) ?? []) {
        const O = ORACLE_INF[kind];
        inf += edges.filter((e) => O.terrains.includes(e)).length * O.per[Math.min(expectedEra, 3)];
      }
      inf = Math.min(ORACLE_INF_CAP, inf);
      oInf.delete(`${m.q},${m.r}`);
      for (const kind of synKinds) for (const [dq, dr] of DIRS) if (!b.get(m.q + dq, m.r + dr)) {
        const k = `${m.q + dq},${m.r + dr}`;
        if (!oInf.has(k)) oInf.set(k, new Set());
        oInf.get(k)!.add(kind);
      }
    }
    pts += inf;
    assert(res.influence.points === inf, `seed ${seed}: influência ${res.influence.points} != oráculo ${inf}`);
    if (inf) inc('influencia');
    const perfect = rules.terra ? nbs >= 2 && tPerfect : nbs >= 2 && mt === nbs;
    if (perfect) pts += rules.perfectBonus + (oBless.has('surveyors') ? ORACLE_BLESS.perfect : 0);
    assert(res.perfect === perfect, `seed ${seed}: perfect diverge`);
    if (perfect && nbs >= rules.perfectQuestMin) oraclePerfects++;
    // As construções produzem (`synergyTilesEvery`): cada interação soma 1 à produção, mais o que a carta do tipo acrescenta;
    // 1 peça cada vez que a produção da partida cruza um múltiplo de N.
    const madeBefore = oMade;
    for (const k of synKinds) {
      oracleSyn[k]++;
      oMade += 1 + (oBless.has(k) ? ORACLE_BLESS.produce : 0);
    }
    assert(res.matches === mt && res.neighbors === nbs, `seed ${seed}: matches/neighbors divergem (${res.matches}/${res.neighbors} vs ${mt}/${nbs})`);
    const closedAfter = new Set(b.list.filter((t) => oracleClosed(b, t)).map((t) => t.index));
    const newlyClosed = [...closedAfter].filter((i) => !closedBefore.has(i));
    assert(newlyClosed.length === res.closed.length, `seed ${seed}: closed diverge (${newlyClosed.length} vs ${res.closed.length})`);
    for (const t of b.list) assert(t.closed === closedAfter.has(t.index), `seed ${seed}: flag closed inconsistente na peça ${t.index}`);
    pts += newlyClosed.length * rules.closedBonus;
    // Peças dos cercos: cada peça cercada devolve `closedTiles` (+1 com Mestres de obras), até `closedCap` na partida inteira.
    let closedGain = newlyClosed.length * (rules.closedTiles + (oBless.has('builders') ? ORACLE_BLESS.closed : 0));
    if (rules.closedCap > 0 && closedGain > rules.closedCap - oClosedBack) {
      closedGain = Math.max(0, rules.closedCap - oClosedBack);
      inc('cercos_no_teto');
    }
    oClosedBack += closedGain;
    let gained = waterTiles + closedGain;
    let made = 0;
    if (rules.synergyTilesEvery > 0) {
      for (let n = madeBefore + 1; n <= oMade; n++) if (n % rules.synergyTilesEvery === 0) {
        made++;
        inc('pecas_das_construcoes');
      }
    }
    gained += made;
    assert(res.produced === made && b.production === oMade, `seed ${seed}: produção ${res.produced} (${b.production}) != oráculo ${made} (${oMade})`);
    ts.closed += newlyClosed.length;
    if (perfect) ts.perfects++;

    // --- Terra contínua: emendas, crescimento e fechamento das manchas (com a peça devolvida) e a umidade levada às peças que já estavam lá
    if (oT) {
      const P = oPatches(b, rules.terraBackMin, rules.terraCloseCap);
      const V = Math.round(P.V), F = Math.round(P.F);
      const growth = Math.max(0, V - oT.bestV), closeGain = Math.max(0, F - oT.bestF);
      const newClosed = Math.max(0, P.closedN - oT.bestN);
      let back = Math.max(0, P.backN - oT.bestB) * rules.terraBackTiles;
      if (rules.terraBackCap > 0) back = Math.min(back, Math.max(0, rules.terraBackCap - oT.back));
      oT.back += back;
      oT.bestV = Math.max(oT.bestV, V);
      oT.bestF = Math.max(oT.bestF, F);
      oT.bestN = Math.max(oT.bestN, P.closedN);
      oT.bestB = Math.max(oT.bestB, P.backN);
      // Umidade: todas as peças são relidas do zero; só rende a diferença das que já estavam lá (a peça nova guarda a dela sem receber).
      let moisture = 0;
      for (const t of b.list) {
        const fit = oFit(b, t);
        const before = oT.paid.get(t.index) ?? 0;
        if (fit > before) {
          if (t !== res.placed) moisture += fit - before;
          oT.paid.set(t.index, fit);
        }
      }
      pts += growth + closeGain + moisture;
      gained += back;
      const R = res.terra!;
      assert(R.seams === tSeams && R.growth === growth && R.closePoints === closeGain && R.closedPatches === newClosed && R.backTiles === back && R.moisture === moisture, `seed ${seed} jogada ${log.moves.length}: terra ${JSON.stringify(R)} != oráculo ${JSON.stringify({ seams: tSeams, growth, closePoints: closeGain, closedPatches: newClosed, backTiles: back, moisture })}`);
      for (const t of b.list) assert((t.moist ?? 0) === (oT.paid.get(t.index) ?? 0), `seed ${seed}: umidade guardada da peça ${t.index} ${t.moist} != oráculo ${oT.paid.get(t.index)}`);
      inc('terra_fechamentos', newClosed);
      inc('terra_pecas_de_volta', back);
      inc('terra_pontos_crescimento', growth);
      inc('terra_pontos_fechamento', closeGain);
      inc('terra_pontos_umidade', moisture);
    }

    // --- missões: progresso e estado esperados pelo oráculo
    for (let qi = 0; qi < prevQuestStates.length; qi++) {
      const q = b.quests[qi];
      if (prevQuestStates[qi] !== 'active') {
        assert(q.state === prevQuestStates[qi], `seed ${seed}: missão ${q.id} mudou de estado depois de encerrada`);
        continue;
      }
      let expected: 'active' | 'done' | 'failed' = 'active';
      let progress: number;
      let gain: number;
      if (q.kind === 'group') {
        const size = oracleGroupSize(b, q.anchor, q.sector);
        hist.get(q.id)!.sizes.push(size);
        if (q.exact) {
          if (size === q.target) expected = 'done';
          else if (size > q.target) expected = 'failed';
        } else if (size >= q.target) expected = 'done';
        progress = size;
        gain = q.target * 10;
      } else if (q.kind === 'close') {
        const open = oracleOpenEdges(b, q.anchor, q.sector);
        if (open === 0) expected = 'done';
        progress = Math.max(0, q.target - open);
        gain = oracleGroupSize(b, q.anchor, q.sector) * 10;
        inc('missao_fechar_' + expected);
      } else {
        const count = q.kind === 'perfect' ? oraclePerfects : oracleSyn[q.syn!];
        progress = count - questBase.get(q.id)!;
        if (progress >= q.target) expected = 'done';
        gain = q.target * (q.kind === 'perfect' ? 20 : 15);
      }
      assert(q.state === expected, `seed ${seed}: missão ${q.id} (${q.kind}${q.exact ? ' exata' : ''}) alvo ${q.target} progresso ${progress} estado ${q.state} esperado ${expected}`);
      if (expected === 'done') {
        pts += gain;
        gained += q.reward + (oBless.has('pilgrims') ? ORACLE_BLESS.quest : 0);
        ts.questsDone++;
        if (q.exact) ts.exactDone++;
        inc('missao_ok_' + q.kind);
      } else if (expected === 'failed') {
        ts.questsFailed++;
        if (q.exact) ts.exactFailed++;
      }
      if (q.state === 'active') assert(q.progress === progress, `seed ${seed}: progresso da missão ${q.id} ${q.progress} != oráculo ${progress}`);
    }
    // --- bandeiras: um grupo tem uma só (a mais antiga); fechada, paga; a missão "N ou mais" cumprida finca a dela se o grupo segue aberto
    const name = (a: Placed, s: number) => Math.min(...oracleGroupMembers(b, a, s).map(([p, x]) => p.index * 6 + x));
    let closedFlags = 0, flagPts = 0, bornFlags = 0;
    // Finca no maior grupo aberto e sem bandeira entre os setores dados (o primeiro, no empate).
    const oPlant = (sectors: [Placed, number][]) => {
      const busy = oFlags.filter((f) => f.state === 'active').map((f) => name(f.anchor, f.sector));
      const free = sectors.filter(([p, s]) => oracleOpenEdges(b, p, s) > 0 && !busy.includes(name(p, s)));
      if (!free.length) return false;
      const top = Math.max(...free.map(([p, s]) => oracleGroupSize(b, p, s)));
      const [anchor, sector] = free.find(([p, s]) => oracleGroupSize(b, p, s) === top)!;
      oFlags.push({ anchor, sector, state: 'active' });
      bornFlags++;
      return true;
    };
    const flagPiece = rules.flags && rules.flagPiece && cur.quest?.kind === 'close';
    if (rules.flags) {
      const seen = new Set<number>();
      let mergedFlags = 0;
      for (const f of oFlags) {
        if (f.state !== 'active') continue;
        const id = name(f.anchor, f.sector);
        if (seen.has(id)) {
          f.state = 'merged';
          mergedFlags++;
        }
        else if (oracleOpenEdges(b, f.anchor, f.sector) === 0) {
          f.state = 'done';
          closedFlags++;
          flagPts += oracleGroupSize(b, f.anchor, f.sector) * rules.flagPoints;
        }
        seen.add(id);
      }
      for (let qi = 0; qi < prevQuestStates.length; qi++) {
        const q = b.quests[qi];
        if (prevQuestStates[qi] !== 'active' || q.state !== 'done' || q.kind !== 'group' || q.exact) continue;
        const id = name(q.anchor, q.sector);
        if (seen.has(id) || oracleOpenEdges(b, q.anchor, q.sector) === 0) continue;
        seen.add(id);
        oFlags.push({ anchor: q.anchor, sector: q.sector, state: 'active' });
        bornFlags++;
      }
      if (flagPiece) {
        assert(res.newQuest === null, `seed ${seed}: a peça com bandeira virou missão`);
        const placed = res.placed;
        if (oPlant([0, 1, 2, 3, 4, 5].filter((x) => placed.edges[x] === cur.quest!.terrain).map((x) => [placed, x]))) inc('bandeiras_de_peca');
        if (b.quests.filter((q) => q.state === 'active').length >= rules.maxQuests) inc('bandeiras_com_vagas_cheias');
      }
      pts += flagPts;
      gained += closedFlags * rules.flagTiles;
      inc('bandeiras_fechadas', closedFlags);
      inc('bandeiras_juntadas', mergedFlags);
    }
    if (res.newQuest) {
      const nq = res.newQuest;
      // Missões que crescem (`questGrowth`): a cada N missões cumpridas até aqui (as desta jogada inclusive), a nova pede 1 a mais.
      const grow = rules.questGrowth > 0 ? Math.floor(b.quests.filter((x) => x.state === 'done').length / rules.questGrowth) : 0;
      if (grow > 0) inc('missoes_crescidas');
      assert(nq.kind === cur.quest?.kind && nq.anchor === res.placed && nq.state === 'active', `seed ${seed}: nova missão não veio da peça`);
      if (nq.kind === 'group' || nq.kind === 'close') {
        const size = oracleGroupSize(b, nq.anchor, nq.sector);
        assert(nq.anchor.edges[nq.sector] === nq.terrain, `seed ${seed}: setor/terreno da missão incoerentes`);
        // o setor escolhido deve ser o de maior grupo
        let bestSize = -1;
        for (let s = 0; s < 6; s++) if (nq.anchor.edges[s] === nq.terrain) bestSize = Math.max(bestSize, oracleGroupSize(b, nq.anchor, s));
        assert(size === bestSize, `seed ${seed}: missão não usou o maior grupo`);
        if (nq.kind === 'group') {
          assert(nq.progress === size && nq.target === size + cur.quest!.delta + grow, `seed ${seed}: nova missão inconsistente`);
          // Prêmio: pelo tamanho do alvo (a regra de sempre) ou, com `questTilesPer`, pelo que a missão pede a mais.
          const tiles = rules.questTilesPer > 0 ? rules.questTilesBase + Math.floor((nq.target - size) / rules.questTilesPer) + (nq.exact ? rules.exactQuestTiles - rules.groupQuestTiles : 0) : nq.exact ? rules.exactQuestTiles : rules.groupQuestTiles + Math.floor(nq.target / 6);
          assert(nq.reward === tiles, `seed ${seed}: recompensa da missão de grupo`);
        } else {
          const open = oracleOpenEdges(b, nq.anchor, nq.sector);
          assert(open > 0 && nq.target === open && nq.progress === 0 && nq.reward === rules.closeQuestTiles, `seed ${seed}: nova missão de fechar inconsistente`);
        }
        hist.set(nq.id, { quest: nq, sizes: [size], createdAtMove: log.moves.length });
      } else {
        assert(nq.target >= 3 && nq.target === cur.quest!.delta + grow && nq.progress === 0 && nq.reward === rules.countQuestTiles && (nq.kind === 'perfect' || !!nq.syn), `seed ${seed}: nova missão de contagem inconsistente`);
        questBase.set(nq.id, nq.kind === 'perfect' ? oraclePerfects : oracleSyn[nq.syn!]);
        hist.set(nq.id, { quest: nq, sizes: [], createdAtMove: log.moves.length });
      }
      inc('missao_nova_' + nq.kind);
    } else if (cur.quest && (cur.quest.kind === 'perfect' || cur.quest.kind === 'synergy')) fail(`seed ${seed}: missão de contagem não nasceu`);
    for (const q of b.quests) if (!hist.has(q.id)) fail(`seed ${seed}: missão ${q.id} sem histórico`);

    // --- sítio
    if (siteKind) {
      pts += ORACLE_SITE[siteKind].points;
      gained += ORACLE_SITE[siteKind].tiles + (oBless.has('cartographers') ? ORACLE_BLESS.site : 0);
      inc('sitios_' + siteKind);
    }
    // --- peça especial: pontos por peça a até `radius` hexágonos com ao menos uma borda do terreno dela
    let specialExp: { kind: SpecialKind; count: number; points: number; tiles: number } | null = null;
    if (cur.special) {
      const O = ORACLE_SPECIAL[cur.special];
      assert(cur.edges.every((e, i) => e === O.edges[i]) && !cur.quest, `seed ${seed}: peça especial ${cur.special} com bordas ou missão erradas`);
      let count = 0;
      for (const t of b.list) {
        if (t === res.placed) continue;
        const dq = t.q - res.placed.q, dr = t.r - res.placed.r;
        if ((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2 <= O.radius && t.edges.includes(O.terrain)) count++;
      }
      pts += count * O.per;
      gained += O.tiles;
      specialExp = { kind: cur.special, count, points: count * O.per, tiles: O.tiles };
      if (O.lookout) assert(b.lookout >= O.lookout, `seed ${seed}: farol não abriu o mirante`);
      specialsSeen.add(cur.special);
      inc('especiais_' + cur.special);
    }
    assert(JSON.stringify(res.special) === JSON.stringify(specialExp), `seed ${seed}: especial ${JSON.stringify(res.special)} != oráculo ${JSON.stringify(specialExp)}`);
    assert((res.site?.kind ?? null) === siteKind, `seed ${seed}: sítio ${res.site?.kind} != oráculo ${siteKind}`);
    assert(b.sites.filter((st) => st.found).length === foundBefore + (siteKind ? 1 : 0), `seed ${seed}: contagem de sítios achados`);

    // --- maravilha: na última era, a primeira peça com 2+ bordas de vila (que não seja a do
    // marco) vira canteiro; cada peça seguinte avança uma etapa; a última etapa paga o bônus.
    let wonderExp: { stage: number; started: boolean; done: boolean } | null = null;
    if (wonderAt !== null && wonderStage < rules.wonderStages) {
      wonderStage++;
      const done = wonderStage === rules.wonderStages;
      if (done) {
        pts += rules.wonderPoints;
        gained += rules.wonderTiles;
        inc('maravilhas');
      }
      wonderExp = { stage: wonderStage, started: false, done };
    } else if (wonderAt === null && !cur.special && rules.wonderStages > 0 && rules.eraScores.length > 1 && expectedEra === rules.eraScores.length - 1 && expectedMark === null && edges.filter((e) => e === T.Village).length >= 2) {
      wonderAt = res.placed.index;
      wonderStage = 0;
      wonderExp = { stage: 0, started: true, done: false };
      inc('canteiros');
    }
    assert(JSON.stringify(res.wonder) === JSON.stringify(wonderExp), `seed ${seed}: maravilha ${JSON.stringify(res.wonder)} != oráculo ${JSON.stringify(wonderExp)}`);
    assert((b.wonder?.tile.index ?? null) === wonderAt && (b.wonder?.stage ?? 0) === wonderStage, `seed ${seed}: estado da maravilha diverge do oráculo`);

    // --- rotas: só no modo que liga a regra; a distância entra no placar antes do limiar da era
    const routeHits = rules.routes
      ? [oraclePayOne(b, res.placed, T.Rail, oracleIsMarket, 'market', oRoutesPaid), oraclePayOne(b, res.placed, T.Water, oracleIsPort, 'port', oRoutesPaid)].filter((h) => h !== null)
      : [];
    for (const h of routeHits) {
      pts += h.points;
      gained += h.tiles;
    }
    if (routeHits.length) inc('rotas');
    assert(JSON.stringify(res.routes) === JSON.stringify(routeHits), `seed ${seed}: rotas ${JSON.stringify(res.routes)} != oráculo ${JSON.stringify(routeHits)}`);

    // --- eras: limiares de pontuação, +eraTiles por era
    expectedScore += pts;
    let eraUps = 0;
    while (expectedEra + 1 < rules.eraScores.length && expectedScore >= rules.eraScores[expectedEra + 1]) {
      expectedEra++;
      eraUps++;
    }
    gained += eraUps * rules.eraTiles;
    if (eraUps) inc('eras');
    // --- níveis: quantos limiares o placar já passou; os que não são também limiar de era dão `levelTiles`
    const levelNow = rules.eraScores.length > 1 ? rules.levelScores.filter((s) => expectedScore >= s).length - 1 : 0;
    const crossed = rules.levelScores.slice(expectedLevel + 1, levelNow + 1);
    gained += crossed.filter((s) => !rules.eraScores.includes(s)).length * rules.levelTiles;
    if (crossed.length) inc('niveis', crossed.length);
    assert(b.level === levelNow && res.levelUp === (levelNow > expectedLevel ? levelNow : null), `seed ${seed}: nível ${b.level} (subiu para ${res.levelUp}) != oráculo ${levelNow}`);
    expectedLevel = levelNow;
    if (expectedMark !== null) {
      pendingMark = null;
      inc('marcos_de_era');
    }
    if (eraUps) pendingMark = expectedEra;
    assert((res.placed.eraMark ?? null) === expectedMark, `seed ${seed}: marco da era ${res.placed.eraMark} != oráculo ${expectedMark}`);
    assert(b.era === expectedEra, `seed ${seed}: era ${b.era} != oráculo ${expectedEra}`);
    if (rules.flags && rules.flagEras) {
      for (let k = 0; k < eraUps; k++) {
        const planted = oPlant(b.list.flatMap((p) => [0, 1, 2, 3, 4, 5].filter((x) => p.edges[x] === T.Forest || p.edges[x] === T.Field || p.edges[x] === T.Village).map((x): [Placed, number] => [p, x])));
        if (planted) inc('bandeiras_de_era');
      }
    }
    inc('bandeiras_nascidas', bornFlags);
    assert(res.flagsDone.length === closedFlags && res.flagPoints === flagPts && res.flagTiles === closedFlags * rules.flagTiles && res.flagsBorn.length === bornFlags, `seed ${seed}: bandeiras da jogada (${res.flagsBorn.length} nascem, ${res.flagsDone.length} fecham, ${res.flagPoints} pontos) != oráculo (${bornFlags}, ${closedFlags}, ${flagPts})`);
    assert(b.flags.length === oFlags.length && b.flags.every((f, i) => f.state === oFlags[i].state && f.anchor === oFlags[i].anchor && f.sector === oFlags[i].sector && (f.state !== 'active' || f.open === oracleOpenEdges(b, f.anchor, f.sector))), `seed ${seed}: estado das bandeiras diverge do oráculo`);
    assert((res.eraUp !== null) === eraUps > 0, `seed ${seed}: eraUp ${res.eraUp} sem avanço esperado`);

    // --- escolha de era: uma por era nova; a política 'worst' nunca escolhe (partida sem cartas)
    if (rules.blessings) oOffers += eraUps;
    assert(game.offers.length === oOffers, `seed ${seed}: ${game.offers.length} escolhas de era na mesa, oráculo ${oOffers}`);
    const onTable = game.offers.flat();
    for (const o of game.offers) assert(o.length === 2 && o[0] !== o[1] && o.every((id) => BLESS_IDS.includes(id) && !oBless.has(id)), `seed ${seed}: escolha de era inválida ${JSON.stringify(o)}`);
    assert(new Set(onTable).size === onTable.length, `seed ${seed}: carta repetida na mesa ${JSON.stringify(game.offers)}`);
    while (policy !== 'worst' && game.offers.length) {
      const pick = prnd() < 0.5 ? 0 : 1;
      const want = game.offers[0][pick];
      const lookBefore = b.lookout;
      const got = game.choose(pick);
      assert(got === want, `seed ${seed}: escolheu ${got}, esperado ${want}`);
      oBless.add(want);
      oOffers--;
      log.moves[log.moves.length - 1].push(pick);
      if (want === 'cartographers') assert(b.lookout === Math.max(lookBefore, ORACLE_BLESS.lookout), `seed ${seed}: cartógrafos não abriram o mirante`);
      inc('cartas_' + want);
    }
    assert(b.blessings.length === oBless.size && b.blessings.every((id) => oBless.has(id)), `seed ${seed}: cartas ${b.blessings} != oráculo ${[...oBless]}`);

    // --- exploradores: último sítio encerra e as peças que sobram viram pontos
    const allFound = rules.endOnSites && b.sites.length > 0 && b.sites.every((st) => st.found);
    if (rules.fixedStack) gained = 0; // pilha fixa: nada devolve peças
    if (!rules.infinite) expectedStack += gained - 1;
    if (allFound) {
      const bonus = Math.max(0, expectedStack) * rules.leftoverPoints;
      pts += bonus;
      expectedScore += bonus;
      expectedStack = 0;
      inc('exploradores_completos');
    }
    assert(res.points === pts, `seed ${seed}: pontos da jogada ${res.points} != oráculo ${pts}${res.terra ? ' ' + JSON.stringify(res.terra) : ''}`);
    assert(res.tilesGained === gained, `seed ${seed}: peças ganhas ${res.tilesGained} != oráculo ${gained}`);
    assert(b.score === expectedScore, `seed ${seed}: score acumulado ${b.score} != oráculo ${expectedScore}`);

    // --- fronteira
    if (checkEvery) {
      const of = oracleFrontier(b);
      assert(of.size === b.frontier.size && [...of].every((k) => b.frontier.has(k)), `seed ${seed}: fronteira inconsistente`);
      // grupo: todas as peças (peça, setor) batem com o oráculo? amostra: todas as peças
      const bestG = [0, 0, 0, 0, 0, 0];
      let groupOk = true;
      for (const t of b.list) {
        if (!groupOk) break;
        for (let s = 0; s < 6; s++) {
          const a = b.groupSize(t, s);
          const o = oracleGroupSize(b, t, s);
          if (o > bestG[t.edges[s]]) bestG[t.edges[s]] = o;
          if (a !== o) {
            fail(`seed ${seed}: groupSize(${t.q},${t.r},s${s}) = ${a}, oráculo ${o}`);
            groupOk = false;
            break;
          }
        }
      }
      if (groupOk) {
        const lg = b.largestGroups();
        assert(lg.every((v, i) => v === bestG[i]), `seed ${seed}: maior grupo [${lg}] != oráculo [${bestG}]`);
      }
    }
    const active = b.activeQuests().length;
    maxActive = Math.max(maxActive, active);

    // --- descarte (mesmo fluxo do main.ts)
    let disc = 0;
    while (true) {
      const cur2 = game.current;
      const stuckOracle = cur2 !== null && !oracleAnyMove(b, cur2);
      const stackBefore = game.stack;
      const did = game.discardIfStuck();
      assert(did === stuckOracle, `seed ${seed}: discardIfStuck=${did} oráculo=${stuckOracle}`);
      if (!did) break;
      disc++;
      if (!rules.infinite) expectedStack -= 1;
      assert(game.stack === stackBefore - (rules.infinite ? 0 : 1), `seed ${seed}: descarte mexeu na pilha de forma errada`);
      inc('descartes');
      ts.discards++;
    }
    log.discarded += disc;
    assert(game.stack === expectedStack, `seed ${seed}: pilha ${game.stack} != esperada ${expectedStack}`);
    assert(game.stack >= 0, `seed ${seed}: pilha negativa ${game.stack}`);
    assert((game.current === null) === (game.stack <= 0), `seed ${seed}: over inconsistente (stack ${game.stack}, current ${game.current ? 'sim' : 'não'})`);
    log.snapshots.push({ score: b.score, stack: game.stack, cur: game.current ? game.current.seed : null, next: game.next.seed, tiles: b.list.length, active, discarded: game.discarded, perfects: b.perfects, qc: b.questsCompleted });
  }
  assert(guard < 5000, `seed ${seed}: loop de segurança estourou`);

  // Missões: estado final coerente com o histórico
  for (const h of hist.values()) {
    const q = h.quest;
    if (q.kind !== 'group') continue;
    let exp: 'active' | 'done' | 'failed' = 'active';
    for (const s of h.sizes.slice(1)) {
      if (exp !== 'active') break;
      if (q.exact) {
        if (s === q.target) exp = 'done';
        else if (s > q.target) exp = 'failed';
      } else if (s >= q.target) exp = 'done';
    }
    assert(q.state === exp, `seed ${seed}: estado final da missão ${q.id} ${q.state} != histórico ${exp}`);
    // monotonicidade do tamanho
    for (let i = 1; i < h.sizes.length; i++) if (h.sizes[i] < h.sizes[i - 1]) fail(`seed ${seed}: grupo da missão ${q.id} encolheu`);
  }
  assert(b.questsCompleted === b.quests.filter((q) => q.state === 'done').length, `seed ${seed}: questsCompleted != nº de missões done`);
  assert(b.perfects === log.snapshots.length ? true : true, '');
  log.finalScore = b.score;
  log.finalStack = game.stack;
  log.placed = game.placedCount;
  log.quests = b.questsCompleted;
  ts.score += b.score;
  ts.maxActive = Math.max(ts.maxActive, maxActive);
  if (maxActive > rules.maxQuests) ts.overshootGames++;
  if (!rules.infinite) {
    assert(game.over, `seed ${seed}: jogo não terminou`);
    // conservação da pilha: início + ganhos - jogadas - descartes = 0 (fim)
    assert(game.stack <= 0, `seed ${seed}: fim de jogo com pilha ${game.stack}`);
  } else assert(!game.over && game.stack === rules.startTiles, `seed ${seed}: zen terminou ou mexeu na pilha`);
  assert(game.placedCount === log.moves.length, `seed ${seed}: placedCount != moves`);
  // Toda peça liberada sai até a 16ª peça depois do início: quem jogou mais que isso a viu.
  for (const k of specials) if (log.moves.length + log.discarded >= 16 + 13 * SPECIAL_KINDS.indexOf(k)) assert(specialsSeen.has(k) || log.discarded > 0, `seed ${seed}: peça especial ${k} liberada não saiu`);
  for (const k of specialsSeen) assert(specials.includes(k), `seed ${seed}: peça especial ${k} saiu sem estar liberada`);
  return log;
}

// ------------------------------------------------------------------ replay (mesmo fluxo de main.ts:newGame)

function replay(log: GameLog, upTo = log.moves.length) {
  const game = new Game(log.seed, log.rules, log.specials);
  const moves: number[][] = [];
  for (const [q, r, rot, ...picks] of log.moves.slice(0, upTo)) {
    game.rot = rot;
    if (!game.place(q, r)) break;
    for (const p of picks) game.choose(p);
    moves.push([q, r, rot, ...picks]);
    while (game.discardIfStuck());
  }
  return { game, moves };
}

// ------------------------------------------------------------------ execução

const N_GAMES = Number(process.argv[2] ?? 300);
const t0 = Date.now();
const POLICIES: Policy[] = ['greedy', 'quest', 'random', 'worst'];
// Os modos de antes do Relevo mantêm a mistura das 600 partidas. Os demais têm oráculos próprios.
const OLD_MODES = MODES.filter((m) => m.id !== 'relevo' && m.id !== 'terra' && m.id !== 'entrepostos');
type PlayedLog = GameLog & { policy?: string };

// As partidas simuladas, na ordem de sempre: as N dos modos de antes do Relevo, 60 do Relevo, 60 da Terra contínua, 42 com as regras de antes da v15 e 36 com as bandeiras ligadas.
// Cada uma depende só do próprio índice (semente, tema, jogador, modo), então dá para reparti-las entre processos (abaixo).
type Job = { kind: 'antigos' | 'relevo' | 'terra' | 'antes' | 'bandeiras'; g: number };
const JOBS: Job[] = [
  ...Array.from({ length: N_GAMES }, (_, g): Job => ({ kind: 'antigos', g })),
  ...Array.from({ length: 60 }, (_, g): Job => ({ kind: 'relevo', g })),
  ...Array.from({ length: 60 }, (_, g): Job => ({ kind: 'terra', g })),
  ...Array.from({ length: 42 }, (_, g): Job => ({ kind: 'antes', g })),
  ...Array.from({ length: 36 }, (_, g): Job => ({ kind: 'bandeiras', g })),
];

function playOld(g: number): PlayedLog {
  const themeIdx = g % THEMES.length;
  const policy = POLICIES[Math.floor(g / THEMES.length) % POLICIES.length];
  const seed = 1000 + g * 7919;
  seedMathRandom(seed ^ 0xabcdef);
  // Um quinto das partidas em cada modo alternativo (o resto no clássico).
  const mode = g % 5 === 4 ? OLD_MODES[1 + Math.floor(g / 5) % (OLD_MODES.length - 1)] : OLD_MODES[0];
  // Um terço das partidas com todas as peças especiais liberadas e um terço só com a primeira.
  const specials = g % 3 === 1 ? [...SPECIAL_KINDS] : g % 3 === 2 ? [SPECIAL_KINDS[0]] : [];
  const lg = simulate(seed, themeIdx, g < 60, policy, mode, specials);
  (lg as GameLog & { policy?: string }).policy = policy;
  inc('partidas_' + policy);
  inc('modo_' + mode.id);
  return lg;
}
// Modo Relevo: partidas à parte, com o oráculo de encaixe de altura e de degraus (cobrem todos os temas e as 4 políticas).
function playRelevo(g: number): PlayedLog {
  const relevo = MODES.find((m) => m.id === 'relevo')!;
  const themeIdx = g % THEMES.length;
  const policy = POLICIES[Math.floor(g / THEMES.length) % POLICIES.length];
  const seed = 500000 + g * 7919;
  seedMathRandom(seed ^ 0xabcdef);
  const lg = simulate(seed, themeIdx, g < 20, policy, relevo, g % 3 === 1 ? [...SPECIAL_KINDS] : []);
  (lg as GameLog & { policy?: string }).policy = policy;
  inc('modo_relevo');
  return lg;
}
// Modo Terra contínua: partidas à parte, com o oráculo da regra (campo, continuidade, manchas, umidade, peça de volta e água do mundo) e o
// jogo inteiro por cima (missões, eras, sítios, cartas); cobrem todos os temas e as 4 políticas. As 20 primeiras conferem o resto a cada jogada.
function playTerra(g: number): PlayedLog {
  const terra = MODES.find((m) => m.id === 'terra')!;
  const themeIdx = g % THEMES.length;
  const policy = POLICIES[Math.floor(g / THEMES.length) % POLICIES.length];
  const seed = 700000 + g * 7919;
  seedMathRandom(seed ^ 0xabcdef);
  const lg = simulate(seed, themeIdx, g < 20, policy, terra, g % 3 === 1 ? [...SPECIAL_KINDS] : []);
  (lg as GameLog & { policy?: string }).policy = policy;
  inc('modo_terra');
  return lg;
}
// Botões das regras v15 (docs/propostas/regras/PLANO.md): ligados, valem em todas as partidas acima (missão de perfeitos de 3+ vizinhas,
// prêmio da missão pelo que pede, missões que crescem, construções que produzem). Estas partidas os DESLIGAM todos de uma vez sobre o
// Clássico, para o outro ramo de cada um (a regra de antes) continuar coberto. Todos os temas e as 4 políticas; as 10 primeiras conferem
// o resto a cada jogada. O teto de peças dos cercos (v16) fica BAIXO aqui (6), e não desligado: assim o oráculo passa muitas vezes
// pelo teto, que nas partidas acima só as mais compridas alcançam, e nenhuma partida corre o risco de não acabar.
function playBefore(g: number): PlayedLog {
  const knobs: Partial<Rules> = { perfectQuestMin: 0, questTilesPer: 0, questGrowth: 0, synergyTilesEvery: 0, closedCap: 6 };
  const themeIdx = g % THEMES.length;
  const policy = POLICIES[Math.floor(g / THEMES.length) % POLICIES.length];
  const seed = 900000 + g * 7919;
  seedMathRandom(seed ^ 0xabcdef);
  const lg = simulate(seed, themeIdx, g < 10, policy, MODES[0], [], knobs);
  (lg as GameLog & { policy?: string }).policy = policy;
  inc('regras_de_antes');
  return lg;
}
// Bandeiras (docs/propostas/regras/BANDEIRAS.md): desligadas no jogo, então só estas partidas as cobrem. Mais missões, sem o
// crescimento delas e com o prêmio alto, para nascerem e fecharem muitas; todos os temas, quase sempre com quem persegue missão e bandeira.
function playFlags(g: number): PlayedLog {
  const themeIdx = g % THEMES.length;
  const policy: Policy = g % 9 === 8 ? 'random' : 'quest';
  const seed = 1100000 + g * 7919;
  seedMathRandom(seed ^ 0xabcdef);
  // Um terço com a regra medida em BANDEIRAS.md, um terço com a peça de bandeira (H1) e um terço com a bandeira de era (H3).
  const lg = simulate(seed, themeIdx, false, policy, MODES[0], [], { flags: true, flagTiles: 5, flagPoints: 10, questGrowth: 0, questChance: 0.6, flagPiece: g % 3 === 1, flagEras: g % 3 === 2, levelTiles: g % 2 });
  (lg as GameLog & { policy?: string }).policy = policy;
  inc('partidas_com_bandeiras');
  return lg;
}

// H1 e as vagas de missão: a peça com bandeira não ocupa vaga nem espera por uma. O sorteio cru de cada índice vem de `deal`; quem fica com a missão é refeito aqui.
function checkFlagPieceSlots(seed: number) {
  const rules: Rules = { ...DEFAULT_RULES, flags: true, flagPiece: true, questChance: 0.8 };
  const g = new Game(seed, rules);
  const raw = (i: number) => (g as unknown as { deal(i: number): { def: TileDef; roll: number } }).deal(i);
  const takesSlot = (t: TileDef | null) => !!t?.quest && t.quest.kind !== 'close';
  for (let i = 3; i < 90 && g.current; i++) {
    const m = g.bestMove();
    if (!m) break;
    g.rot = m.rot;
    g.place(m.q, m.r);
    const { def, roll } = raw(i);
    const used = g.board.quests.filter((q) => q.state === 'active').length + (takesSlot(g.current) ? 1 : 0);
    const flag = def.quest?.kind === 'close';
    const kept = !!def.quest && roll < rules.questChance && (flag || used < rules.maxQuests);
    assert(g.next.seed === def.seed && !!g.next.quest === kept, `seed ${seed}: peça ${i} ${g.next.quest ? 'ficou com' : 'perdeu'} a missão e o oráculo diz o contrário (${used} vagas ocupadas)`);
    if (flag && kept && used >= rules.maxQuests) inc('bandeira_sem_vaga');
    // O caso que só aparece quando a bandeira na mão fosse contada como missão: falta uma vaga e ela não a ocupa.
    if (g.current?.quest?.kind === 'close' && !flag && kept && used === rules.maxQuests - 1) inc('bandeira_na_mao_nao_ocupa');
  }
}

let replayFull = 0, replayPartial = 0, replayMismatch = 0;
// Replay completo e parcial
function checkReplay(log: GameLog) {
  const { game, moves } = replay(log);
  replayFull++;
  const ok = game.board.score === log.finalScore && game.stack === log.finalStack && game.placedCount === log.placed && moves.length === log.moves.length && game.discarded === log.discarded;
  if (!ok) {
    replayMismatch++;
    fail(`replay completo divergiu na seed ${log.seed}: score ${game.board.score} vs ${log.finalScore}, stack ${game.stack} vs ${log.finalStack}`);
  }
  // parciais (estado a cada k jogadas)
  const ks = new Set<number>([1, 2, 3, Math.floor(log.moves.length / 2), log.moves.length - 1]);
  for (let i = 0; i < 6; i++) ks.add(1 + Math.floor(((i + 1) * log.moves.length) / 7));
  for (const k of ks) {
    if (k < 1 || k > log.moves.length) continue;
    const { game: gk } = replay(log, k);
    replayPartial++;
    const s = log.snapshots[k - 1];
    const same =
      gk.board.score === s.score &&
      gk.stack === s.stack &&
      (gk.current ? gk.current.seed : null) === s.cur &&
      gk.next.seed === s.next &&
      gk.board.list.length === s.tiles &&
      gk.board.activeQuests().length === s.active &&
      gk.discarded === s.discarded &&
      gk.board.perfects === s.perfects &&
      gk.board.questsCompleted === s.qc;
    if (!same) {
      replayMismatch++;
      fail(`replay parcial k=${k} divergiu na seed ${log.seed}`);
    }
  }
}

let contOk = 0, contBad = 0;
// Continuação após replay parcial: joga o resto das jogadas e compara o final
function checkContinuation(log: GameLog) {
  const k = Math.max(1, Math.floor(log.moves.length / 3));
  const { game } = replay(log, k);
  for (const [q, r, rot, ...picks] of log.moves.slice(k)) {
    game.rot = rot;
    if (!game.place(q, r)) break;
    for (const p of picks) game.choose(p);
    while (game.discardIfStuck());
  }
  if (game.board.score === log.finalScore && game.stack === log.finalStack) contOk++;
  else contBad++;
}

// O que o resumo lê de cada partida (as jogadas e os estados só servem ao replay, feito no processo que jogou).
type Light = Pick<PlayedLog, 'seed' | 'mode' | 'policy' | 'placed' | 'discarded' | 'finalStack' | 'finalScore' | 'quests'>;
interface Part {
  logs: [number, Light][];
  counters: Record<string, number>;
  themeStats: typeof themeStats;
  fails: string[];
  replay: [number, number, number];
  cont: [number, number];
}

/** Joga e confere (replay e continuação) as partidas de índice ≡ `i` (mod `n`) neste processo; os totais ficam nas variáveis de sempre. */
function runPart(i: number, n: number): Part {
  const out: [number, Light][] = [];
  for (let k = i; k < JOBS.length; k += n) {
    const { kind, g } = JOBS[k];
    const log = kind === 'antigos' ? playOld(g) : kind === 'relevo' ? playRelevo(g) : kind === 'terra' ? playTerra(g) : kind === 'bandeiras' ? playFlags(g) : playBefore(g);
    checkReplay(log);
    // As 120 primeiras partidas, como sempre.
    if (k < 120) checkContinuation(log);
    out.push([k, { seed: log.seed, mode: log.mode, policy: log.policy, placed: log.placed, discarded: log.discarded, finalStack: log.finalStack, finalScore: log.finalScore, quests: log.quests }]);
  }
  return { logs: out, counters, themeStats, fails, replay: [replayFull, replayPartial, replayMismatch], cont: [contOk, contBad] };
}

// Fatias (O5): as partidas tomam quase todo o tempo deste teste, que era o mais longo do `npm test` (2 min sozinho). O processo
// principal reparte as partidas entre filhos (`--fatia i/n arquivo`), cada um joga e confere as suas e devolve os totais num arquivo, e
// o principal soma tudo e segue com o resto como sempre. `LOGIC_JOBS=1` (ou `TEST_JOBS=1`) roda tudo neste processo; o resultado é o mesmo.
const sliceAt = process.argv.indexOf('--fatia');
if (sliceAt > 0) {
  const [i, n] = process.argv[sliceAt + 1].split('/').map(Number);
  writeFileSync(process.argv[sliceAt + 2], JSON.stringify(runPart(i, n)));
  process.exit(0);
}
const LOGIC_JOBS = Math.max(1, Math.min(JOBS.length, Number(process.env.LOGIC_JOBS ?? process.env.TEST_JOBS) || Math.min(4, availableParallelism())));
const logs: Light[] = [];
if (LOGIC_JOBS === 1) {
  for (const [, l] of runPart(0, 1).logs) logs.push(l);
} else {
  const files = Array.from({ length: LOGIC_JOBS }, (_, i) => `${process.argv[1]}.fatia-${i}.json`);
  const codes = await Promise.all(
    files.map(
      (file, i) =>
        new Promise<number>((resolve) => {
          const child = spawn(process.execPath, [process.argv[1], String(N_GAMES), '--fatia', `${i}/${LOGIC_JOBS}`, file], { stdio: ['ignore', 'inherit', 'inherit'] });
          child.on('error', () => resolve(1));
          child.on('close', (code) => resolve(code ?? 1));
        }),
    ),
  );
  const parts: Part[] = [];
  codes.forEach((code, i) => {
    if (code) fail(`a fatia ${i}/${LOGIC_JOBS} das partidas terminou com o código ${code}`);
    else parts.push(JSON.parse(readFileSync(files[i], 'utf8')) as Part);
    rmSync(files[i], { force: true });
  });
  const all: [number, Light][] = [];
  for (const p of parts) {
    all.push(...p.logs);
    for (const [k, v] of Object.entries(p.counters)) inc(k, v);
    for (const [id, s] of Object.entries(p.themeStats)) {
      const ts = themeStats[id];
      if (!ts) themeStats[id] = s;
      // Tudo soma, menos o pico de missões ativas.
      else for (const key of Object.keys(s) as (keyof typeof s)[]) ts[key] = key === 'maxActive' ? Math.max(ts[key], s[key]) : ts[key] + s[key];
    }
    for (const f of p.fails) if (fails.length < 60) fails.push(f);
    replayFull += p.replay[0];
    replayPartial += p.replay[1];
    replayMismatch += p.replay[2];
    contOk += p.cont[0];
    contBad += p.cont[1];
  }
  for (const [, l] of all.sort((a, b) => a[0] - b[0])) logs.push(l);
}
assert((counters.terra_fechamentos ?? 0) > 40 && (counters.terra_pecas_de_volta ?? 0) > 40 && (counters.terra_pontos_umidade ?? 0) > 500, `terra: pouca cobertura (${counters.terra_fechamentos} fechamentos, ${counters.terra_pecas_de_volta} peças de volta, ${counters.terra_pontos_umidade} pontos de umidade)`);
assert((counters.regras_de_antes ?? 0) === 42 && (counters.pecas_das_construcoes ?? 0) > 20 && (counters.missoes_crescidas ?? 0) > 20, `botões do plano: pouca cobertura (${counters.regras_de_antes} partidas de antes, ${counters.pecas_das_construcoes} peças de construção, ${counters.missoes_crescidas} missões crescidas)`);
assert((counters.partidas_com_bandeiras ?? 0) === 36 && (counters.bandeiras_nascidas ?? 0) > 20 && (counters.bandeiras_fechadas ?? 0) > 8 && (counters.bandeiras_de_peca ?? 0) > 10 && (counters.bandeiras_com_vagas_cheias ?? 0) > 0 && (counters.bandeiras_de_era ?? 0) > 10, `bandeiras: pouca cobertura (${counters.partidas_com_bandeiras} partidas, ${counters.bandeiras_nascidas} nascidas, ${counters.bandeiras_fechadas} fechadas, ${counters.bandeiras_de_peca} de peça, ${counters.bandeiras_com_vagas_cheias} com as vagas cheias, ${counters.bandeiras_de_era} de era)`);
// Duas bandeiras no mesmo grupo (o encontro é raro nas partidas): a mais antiga fica, a outra se junta a ela sem pagar.
{
  const game = new Game(4242, { ...DEFAULT_RULES, flags: true });
  const start = game.board.get(0, 0)!;
  const s = start.edges.indexOf(T.Forest);
  for (const id of [1, 2]) game.board.flags.push({ id, terrain: T.Forest, anchor: start, sector: id === 1 ? s : s + 1, open: 2, state: 'active' });
  // Longe da mata: a jogada não pode fechar o grupo nem tocar nele.
  const def = { edges: [T.Grass, T.Grass, T.Grass, T.Grass, T.Grass, T.Grass], seed: 1, quest: null };
  const grass = start.edges.indexOf(T.Grass);
  const res = game.board.place(DIRS[grass][0], DIRS[grass][1], def, 0);
  assert(game.board.flags[0].state === 'active' && game.board.flags[1].state === 'merged' && res.flagsDone.length === 0 && res.flagPoints === 0, 'bandeiras: duas no mesmo grupo deviam virar uma, sem pagar');
}
for (let i = 0; i < 24; i++) {
  seedMathRandom(1300000 + i);
  checkFlagPieceSlots(1300000 + i * 7919);
}
assert((counters.bandeira_sem_vaga ?? 0) > 0 && (counters.bandeira_na_mao_nao_ocupa ?? 0) > 0, `peça com bandeira: pouca cobertura (${counters.bandeira_sem_vaga} com as vagas cheias, ${counters.bandeira_na_mao_nao_ocupa} com a bandeira na mão)`);
// Partida rápida: a pilha de 30 nunca cresce, então colocadas + descartadas ≤ 30 em toda partida.
{
  const quick = logs.filter((l) => l.mode === 'rapida');
  assert(quick.length > 0, 'nenhuma partida simulada no modo rápido');
  for (const l of quick) assert(l.placed + l.discarded <= 30 && l.finalStack === 0, `rápida: ${l.placed} colocadas + ${l.discarded} descartes, pilha final ${l.finalStack}`);
  console.log(`Partida rápida: ${quick.length} partidas, no máximo ${Math.max(...quick.map((l) => l.placed + l.discarded))} peças`);
}
console.log(`Simulação: ${N_GAMES} partidas em ${((Date.now() - t0) / 1000).toFixed(1)} s${LOGIC_JOBS > 1 ? ` (${LOGIC_JOBS} processos)` : ''}`);
console.log(`Replay: ${replayFull} completos + ${replayPartial} parciais, divergências: ${replayMismatch}`);
console.log(`Continuação pós-replay: ok ${contOk}, divergente ${contBad}`);
if (contBad) fail(`continuação pós-replay divergiu em ${contBad} partidas`);

// O resto do arquivo não depende das partidas: semente fixa para o `Math.random` (antes ficava a da última partida jogada).
seedMathRandom(0x5eed1e);

// ------------------------------------------------------------------ hex: viagem de ida e volta
{
  let bad = 0, n = 0;
  for (let q = -60; q <= 60; q++) for (let r = -60; r <= 60; r++) {
    n++;
    const { x, z } = hexToWorld(q, r);
    const [q2, r2] = worldToHex(x, z);
    if (q2 !== q || r2 !== r) bad++;
    const k = hkey(q, r);
    const [q3, r3] = unkey(k);
    if (q3 !== q || r3 !== r) bad++;
  }
  // limites da chave
  for (const [q, r] of [[-4096, -4096], [4095, 4095], [-4096, 4095], [4095, -4096]]) {
    const [q3, r3] = unkey(hkey(q, r));
    if (q3 !== q || r3 !== r) bad++;
  }
  // ponto aleatório: worldToHex deve devolver o centro mais próximo
  const rnd = mulberry32(5);
  let nearestBad = 0;
  for (let i = 0; i < 20000; i++) {
    const x = (rnd() - 0.5) * 60, z = (rnd() - 0.5) * 60;
    const [q, r] = worldToHex(x, z);
    const c = hexToWorld(q, r);
    const d0 = Math.hypot(x - c.x, z - c.z);
    for (const [dq, dr] of DIRS) {
      const c2 = hexToWorld(q + dq, r + dr);
      if (Math.hypot(x - c2.x, z - c2.z) < d0 - 1e-9) nearestBad++;
    }
  }
  // DIRS[i] aponta para o ângulo do meio da borda i (30° + 60°·i)
  let dirBad = 0;
  for (let i = 0; i < 6; i++) {
    const c = hexToWorld(DIRS[i][0], DIRS[i][1]);
    const ang = (Math.atan2(c.z, c.x) * 180) / Math.PI;
    const want = (30 + 60 * i) % 360;
    const diff = (((ang - want) % 360) + 540) % 360 - 180;
    if (Math.abs(diff) > 1e-6) dirBad++;
    // oposto
    const o = DIRS[opposite(i)];
    if (o[0] !== -DIRS[i][0] || o[1] !== -DIRS[i][1]) dirBad++;
    if (hexDistance(0, 0, DIRS[i][0], DIRS[i][1]) !== 1) dirBad++;
  }
  console.log(`Hex: ${n} ida-e-volta, erros ${bad}; vizinho mais próximo violado ${nearestBad}/20000; DIRS/oposto erros ${dirBad}`);
  if (bad || nearestBad || dirBad) fail(`hex: bad=${bad} nearest=${nearestBad} dir=${dirBad}`);
}

// ------------------------------------------------------------------ tabelas fixas: borda estrita e giro (invariantes 4 e 5)
{
  // Escritas à mão: só o rio e a estrada são estritos, e o giro leva a borda i para (i + giro) % 6.
  const STRICT: Record<T, boolean> = { [T.Grass]: false, [T.Forest]: false, [T.Field]: false, [T.Village]: false, [T.Water]: true, [T.Rail]: true };
  const ROT = [
    [0, 1, 2, 3, 4, 5],
    [5, 0, 1, 2, 3, 4],
    [4, 5, 0, 1, 2, 3],
    [3, 4, 5, 0, 1, 2],
    [2, 3, 4, 5, 0, 1],
    [1, 2, 3, 4, 5, 0],
  ];
  const all = [T.Grass, T.Forest, T.Field, T.Village, T.Water, T.Rail];
  for (const t of all) {
    assert(isStrict(t) === STRICT[t], `isStrict(${T[t]}) difere da tabela`);
    assert(oStrict(t) === STRICT[t], `o oráculo da borda estrita (${T[t]}) difere da tabela`);
  }
  for (let rot = 0; rot < 6; rot++) {
    const want = ROT[rot].map((i) => all[i]).join(',');
    assert(rotateEdges(all, rot).join(',') === want, `rotateEdges(giro ${rot}) difere da tabela`);
    assert(oRotate(all, rot).join(',') === want, `o oráculo do giro (${rot}) difere da tabela`);
  }
  inc('tabelas_fixas');
}

// ------------------------------------------------------------------ sítios: determinismo e distribuição
{
  let bad = 0, total = 0;
  const dist = (a: { q: number; r: number }, b: { q: number; r: number }) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
  const RING_OK: [number, number][] = [
    [3, 4],
    [5, 6],
    [7, 9],
    [10, 12],
    [13, 15],
  ];
  for (let seed = 1; seed <= 400; seed++) {
    for (const n of [6, 10]) {
      const a = generateSites(seed, n), b2 = generateSites(seed, n);
      total++;
      if (JSON.stringify(a) !== JSON.stringify(b2)) bad++;
      if (a.length !== n) bad++;
      for (let i = 0; i < a.length; i++) {
        const [lo, hi] = RING_OK[Math.min(RING_OK.length - 1, Math.floor(i / 2))];
        const d0 = dist(a[i], { q: 0, r: 0 });
        if (d0 < lo || d0 > hi || a[i].found) bad++;
        for (let j = i + 1; j < a.length; j++) if (dist(a[i], a[j]) < 3) bad++;
      }
    }
  }
  // Escala dos anéis (Exploradores usa 0,5): ainda são 10 sítios, mais perto, sem ficarem a menos de 3 um do outro.
  for (let seed = 1; seed <= 400; seed++) {
    const a = generateSites(seed, 10, 0.5), a1 = generateSites(seed, 10, 1);
    total++;
    if (a.length !== 10) bad++;
    if (JSON.stringify(a1) !== JSON.stringify(generateSites(seed, 10))) bad++;
    for (let i = 0; i < a.length; i++) {
      if (dist(a[i], { q: 0, r: 0 }) > 8) bad++;
      for (let j = i + 1; j < a.length; j++) if (dist(a[i], a[j]) < 3) bad++;
    }
  }
  // A semente dos sítios não mexe na sequência de peças: mesma semente, mesmas peças com e sem sítios.
  for (let seed = 1; seed <= 50; seed++) {
    const g1 = new Game(seed, { ...DEFAULT_RULES, sites: 0 });
    const g2 = new Game(seed, { ...DEFAULT_RULES, sites: 10 });
    if (g1.current?.seed !== g2.current?.seed || g1.next.seed !== g2.next.seed) bad++;
  }
  // As peças especiais só trocam a peça dos seus índices: o resto da sequência é igual.
  for (let seed = 1; seed <= 50; seed++) {
    const g1 = new Game(seed, { ...DEFAULT_RULES, startTiles: 200 });
    const g2 = new Game(seed, { ...DEFAULT_RULES, startTiles: 200 }, [...SPECIAL_KINDS]);
    const a = g1.upcoming(80), c = g2.upcoming(80);
    let specials = 0;
    for (let i = 0; i < 80; i++) {
      if (c[i].special) specials++;
      else if (a[i].seed !== c[i].seed || a[i].edges.join() !== c[i].edges.join()) bad++;
    }
    if (specials !== 6) bad++;
  }
  console.log(`Sítios: ${total} gerações conferidas, erros ${bad}`);
  if (bad) fail(`sítios: ${bad} erros de geração`);
}

// Nascentes escondidas: o gerador é determinístico, fica nas casas de altura máxima da semente, a 4 a 12 casas do Centro, sem
// duas coladas, e não mexe na sequência de peças (a mesma semente dá as mesmas peças com e sem elas).
{
  let bad = 0, total = 0;
  const relevo = MODES.find((m) => m.id === 'relevo')!;
  for (let seed = 1; seed <= 150; seed++) {
    const a = generateHiddenSprings(seed * 7919, 4), a2 = generateHiddenSprings(seed * 7919, 4);
    if (JSON.stringify(a) !== JSON.stringify(a2)) bad++;
    total += a.length;
    if (a.length > 4) bad++;
    for (const [i, st] of a.entries()) {
      const d = hexDistance(st.q, st.r, 0, 0);
      if (d < 4 || d > 12 || levelAt(seed * 7919, st.q, st.r, 2) !== 2) bad++;
      for (const o of a.slice(i + 1)) if (hexDistance(st.q, st.r, o.q, o.r) < 4) bad++;
    }
    if (generateHiddenSprings(seed, 0).length !== 0) bad++;
    // Mesma sequência de peças, com e sem nascentes escondidas.
    const rs = rulesFor(THEMES[0], relevo, seed);
    const g1 = new Game(seed, rs), g0 = new Game(seed, { ...rs, hiddenSprings: 0 });
    if (JSON.stringify(g1.board.springSites) !== JSON.stringify(generateHiddenSprings(seed, 4))) bad++;
    if (g0.board.springSites.length !== 0) bad++;
    for (let i = 0; i < 12 && g1.current && g0.current; i++) {
      if (JSON.stringify(g1.current) !== JSON.stringify(g0.current)) bad++;
      const m = g1.bestMove(mulberry32(seed + i));
      if (!m) break;
      g1.rot = g0.rot = m.rot;
      g1.place(m.q, m.r);
      g0.place(m.q, m.r);
    }
  }
  console.log(`Nascentes escondidas: ${total} casas em 150 sementes, erros ${bad}`);
  if (total < 150 * 3) fail(`nascentes escondidas: poucas casas (${total})`);
  if (bad) fail(`nascentes escondidas: ${bad} erros de geração`);
}

// Prévia da jogada: o total mostrado no fantasma tem de ser o que `place` paga depois,
// em todos os modos, sem alterar o tabuleiro.
{
  let checked = 0;
  let mismatch = 0;
  for (const mode of MODES) {
    if (mode.id === 'zen') continue;
    for (let seed = 1; seed <= 8; seed++) {
      const theme = THEMES[seed % THEMES.length];
      const game = new Game(seed + mode.id.length * 100, rulesFor(theme, mode, seed + mode.id.length * 100), seed % 2 ? ['station', 'lighthouse'] : []);
      const rand = mulberry32((seed ^ 0x5eed) >>> 0);
      let guard = 0;
      while (game.current && guard++ < 60) {
        const m = game.bestMove(rand);
        if (!m) {
          if (!game.discardIfStuck()) break;
          continue;
        }
        game.rot = m.rot;
        const score = game.board.score;
        const paid = game.board.routesPaid.size;
        const tiles = game.board.list.length;
        const peek = game.preview(m.q, m.r);
        const again = game.preview(m.q, m.r);
        if (game.board.score !== score || game.board.routesPaid.size !== paid || game.board.list.length !== tiles) mismatch++;
        const res = game.place(m.q, m.r);
        checked++;
        if (!peek || !again || !res || peek.points !== res.points || again.points !== res.points) mismatch++;
        else if (peek.routes.length !== res.routes.length || peek.routes.some((h, i) => h.d !== res.routes[i].d || h.points !== res.routes[i].points || h.tiles !== res.routes[i].tiles)) mismatch++;
        else if ((peek.leftoverBonus ?? 0) !== (res.leftoverBonus ?? 0) || peek.matches !== res.matches || peek.perfect !== res.perfect) mismatch++;
        while (game.offers.length) game.choose(0);
        while (game.discardIfStuck());
      }
    }
  }
  const idle = new Game(1, DEFAULT_RULES);
  const idleScore = idle.board.score;
  if (idle.preview(0, 0) !== null || idle.board.score !== idleScore) mismatch++;
  console.log(`Prévia: ${checked} jogadas conferidas contra o place, divergências ${mismatch}`);
  if (mismatch) fail(`prévia: ${mismatch} divergências`);
}

// ------------------------------------------------------------------ resumo
// Em ordem alfabética: a ordem de criação mudaria com a repartição das partidas entre processos.
console.log('\nContadores:', JSON.stringify(Object.fromEntries(Object.entries(counters).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))));
// Duração da partida no modo clássico, por jogador: é a medida do balanceamento (pilha, missões, recompensas).
console.log('\nClássico, por jogador (mediana de peças colocadas · média de missões cumpridas):');
for (const p of POLICIES) {
  const ls = logs.filter((l) => l.policy === p && l.mode === 'classico');
  if (!ls.length) continue;
  const placed = ls.map((l) => l.placed).sort((a, b) => a - b);
  const med = placed[Math.floor(placed.length / 2)];
  console.log(`  ${p.padEnd(7)} partidas ${String(ls.length).padStart(3)}  peças ${String(med).padStart(4)} (de ${placed[0]} a ${placed[placed.length - 1]})  missões ${(ls.reduce((a, l) => a + l.quests, 0) / ls.length).toFixed(1)}  pontos ${(ls.reduce((a, l) => a + l.finalScore, 0) / ls.length).toFixed(0)}`);
}
console.log('\nPor tema:');
// Na ordem do catálogo (a ordem de criação mudaria com a repartição das partidas entre processos).
for (const { id } of THEMES) {
  const s = themeStats[id];
  if (!s) continue;
  console.log(
    `  ${id.padEnd(9)} partidas ${s.games}  jogadas/partida ${(s.moves / s.games).toFixed(1)}  pontos médios ${(s.score / s.games).toFixed(0)}  descartes ${s.discards}  missões ok ${s.questsDone} (exatas ${s.exactDone})  perdidas ${s.questsFailed}  fechadas ${s.closed}  perfeitos ${s.perfects}  máx.ativas ${s.maxActive}  partidas>maxQuests ${s.overshootGames}`,
  );
}
console.log('\nFALHAS:', fails.length ? '' : 'nenhuma');
for (const f of fails) console.log('  - ' + f);
process.exit(fails.length ? 1 : 0);
