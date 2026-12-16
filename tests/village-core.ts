// Marco da vila (src/core/villageCore.ts): a peça que leva o marco de cada vila, em partidas inteiras de todos os temas e de quatro
// modos (Clássico, Zen, Relevo e Terra contínua) e em tabuleiros montados à mão. Confere:
//   1. o mapa contra um ORÁCULO escrito aqui, que não chama o código testado: tabela própria de vizinhos, componentes por busca em
//      largura, e o desempate (ligações, soma das distâncias, bordas de vila, `tie`, chave) reimplementado do zero; a cada jogada e no fim;
//   2. as invariantes: no máximo um marco por vila, toda peça de marco com 3 bordas de vila ou mais, o tamanho bate, toda vila de
//      4 peças ou mais com candidata tem exatamente um, a função não muda `board.list`;
//   3. independência da ordem: o mesmo conjunto de peças em outras ordens (crescimento conexo e lista embaralhada) dá o mesmo mapa;
//   4. replay e desfazer: refazer a partida jogada a jogada dá, a cada jogada, o mesmo mapa; desfazer devolve o mapa de antes;
//   5. a prévia do fantasma (`previewVillageCore`) bate com o que a peça vira ao pousar, com e sem `canHost`;
//   6. `canHost`: nenhum marco cai numa peça recusada e o resultado bate com o oráculo que usa o mesmo predicado;
//   7. casos montados à mão (linhas, flores, ponte, peça de 2 bordas);
//   8. cobertura: marcos em partidas reais, vilas grandes, e quantas vezes o marco mudou de peça de uma jogada para a seguinte.
import { DEFAULT_RULES, type Board, type Placed, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { modeById, modeRules, type ModeId } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { THEMES } from '../src/themes/themes';
import { VILLAGE_CORE, previewVillageCore, villageCores, type CoreCell } from '../src/core/villageCore';

const N = Number(process.argv[2] ?? 12);
let failed = 0;
const fail = (msg: string) => {
  if (failed++ < 30) console.error('FALHOU:', msg);
};
const check = (ok: boolean, msg: string) => {
  if (!ok) fail(msg);
};

// ----- o oráculo -----
/** Vizinhos axiais, escritos aqui (a borda i encosta na casa i; o lado oposto é i + 3). */
const NB: [number, number][] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const V = 3; // T.Village, escrito à mão
const MIN_TILES = 4;
const MIN_EDGES = 3;
type Cell = { q: number; r: number; edges: readonly number[] };

const okey = (q: number, r: number) => ((q + 4096) << 13) | (r + 4096);
const otie = (q: number, r: number) => {
  let h = (Math.imul(q, 0x27d4eb2d) ^ Math.imul(r, 0x165667b1)) | 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return h >>> 0;
};
const odist = (a: Cell, b: Cell) => {
  const dq = a.q - b.q, dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

interface Village { members: Cell[] }
function components(cells: readonly Cell[]): Village[] {
  const at = new Map<string, Cell>();
  for (const c of cells) at.set(`${c.q},${c.r}`, c);
  const isNode = (c: Cell) => c.edges.some((e) => e === V);
  const links = (c: Cell): Cell[] => {
    const out: Cell[] = [];
    for (let i = 0; i < 6; i++) {
      if (c.edges[i] !== V) continue;
      const n = at.get(`${c.q + NB[i][0]},${c.r + NB[i][1]}`);
      if (n && n.edges[(i + 3) % 6] === V) out.push(n);
    }
    return out;
  };
  const seen = new Set<Cell>();
  const res: Village[] = [];
  for (const c of cells) {
    if (!isNode(c) || seen.has(c)) continue;
    const members: Cell[] = [];
    const stack = [c];
    seen.add(c);
    while (stack.length) {
      const a = stack.pop()!;
      members.push(a);
      for (const n of links(a)) if (!seen.has(n)) (seen.add(n), stack.push(n));
    }
    res.push({ members });
  }
  return res;
}

/** Candidatas e vencedora de uma vila, pelo desempate da regra. */
function winnerOf(cells: readonly Cell[], vil: Village, canHost?: (c: Cell) => boolean): Cell | null {
  const at = new Map<string, Cell>();
  for (const c of cells) at.set(`${c.q},${c.r}`, c);
  const edgesV = (c: Cell) => c.edges.filter((e) => e === V).length;
  const linksOf = (c: Cell) => {
    let n = 0;
    for (let i = 0; i < 6; i++) {
      if (c.edges[i] !== V) continue;
      const nb = at.get(`${c.q + NB[i][0]},${c.r + NB[i][1]}`);
      if (nb && nb.edges[(i + 3) % 6] === V) n++;
    }
    return n;
  };
  const cands = vil.members.filter((c) => edgesV(c) >= MIN_EDGES && (!canHost || canHost(c)));
  if (vil.members.length < MIN_TILES || !cands.length) return null;
  const score = (c: Cell) => ({ l: linksOf(c), d: vil.members.reduce((s, m) => s + odist(c, m), 0), e: edgesV(c), t: otie(c.q, c.r), k: okey(c.q, c.r) });
  let best = cands[0], bs = score(best);
  for (const c of cands.slice(1)) {
    const s = score(c);
    const better =
      s.l !== bs.l ? s.l > bs.l : s.d !== bs.d ? s.d < bs.d : s.e !== bs.e ? s.e > bs.e : s.t !== bs.t ? s.t < bs.t : s.k < bs.k;
    if (better) (best = c, bs = s);
  }
  return best;
}

function oracle(cells: readonly Cell[], canHost?: (c: Cell) => boolean): Map<number, number> {
  const out = new Map<number, number>();
  for (const vil of components(cells)) {
    const w = winnerOf(cells, vil, canHost);
    if (w) out.set(okey(w.q, w.r), vil.members.length);
  }
  return out;
}

const sig = (m: Map<number, number>) => [...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`).join('|');
const hosts = (c: { q: number; r: number }) => otie(c.q, c.r) % 2 === 1; // recusa as peças de `tie` par
const MODES: ModeId[] = ['classico', 'zen', 'relevo', 'terra'];
const cellsOf = (b: Board): Cell[] => b.list.map((p) => ({ q: p.q, r: p.r, edges: p.edges }));
/** Giro das bordas escrito aqui (out[(i + rot) % 6] = base[i]). */
function rotated(base: readonly number[], rot: number): T[] {
  const out = new Array<T>(6);
  for (let i = 0; i < 6; i++) out[(i + rot) % 6] = base[i] as T;
  return out;
}

let games = 0, tiles = 0, steps = 0, orders = 0, replays = 0, undos = 0, previews = 0, withMarks = 0, marks = 0, bigVillages = 0, markShifts = 0, hostMarks = 0;

/** Confere um mapa contra o oráculo e as invariantes; devolve a assinatura. */
function verify(list: readonly Placed[], canHost: ((c: CoreCell) => boolean) | undefined, ctx: string) {
  const before = JSON.stringify(list.map((p) => [p.q, p.r, p.edges, p.index]));
  const got = villageCores(list, canHost);
  check(before === JSON.stringify(list.map((p) => [p.q, p.r, p.edges, p.index])), `${ctx}: o cálculo mudou o tabuleiro`);
  const cells = list.map((p) => ({ q: p.q, r: p.r, edges: p.edges }));
  const want = oracle(cells, canHost);
  check(sig(got) === sig(want), `${ctx}: oráculo ${sig(got)} contra ${sig(want)}`);
  const vils = components(cells);
  const at = new Map<number, Cell>();
  for (const c of cells) at.set(okey(c.q, c.r), c);
  const owner = new Map<Cell, number>();
  vils.forEach((v, i) => v.members.forEach((m) => owner.set(m, i)));
  const perVillage = new Array(vils.length).fill(0);
  for (const [k, size] of got) {
    const c = at.get(k);
    check(!!c, `${ctx}: marco fora do tabuleiro ${k}`);
    if (!c) continue;
    check(c.edges.filter((e) => e === V).length >= VILLAGE_CORE.minVillageEdges, `${ctx}: marco com menos de 3 bordas de vila`);
    check(vils[owner.get(c)!].members.length === size, `${ctx}: tamanho errado`);
    check(size >= VILLAGE_CORE.minTiles, `${ctx}: vila pequena com marco`);
    if (canHost) check(canHost({ q: c.q, r: c.r, edges: c.edges as T[] }), `${ctx}: marco em peça recusada`);
    perVillage[owner.get(c)!]++;
  }
  vils.forEach((v, i) => {
    check(perVillage[i] <= 1, `${ctx}: mais de um marco numa vila`);
    const cand = v.members.some((m) => m.edges.filter((e) => e === V).length >= MIN_EDGES && (!canHost || canHost(m)));
    if (v.members.length >= MIN_TILES && cand) check(perVillage[i] === 1, `${ctx}: vila de ${v.members.length} com candidata e sem marco`);
  });
  return got;
}

function playGame(seed: number, mode: ModeId) {
  const theme = THEMES[seed % THEMES.length];
  const rules: Rules = { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById(mode), seed) };
  const g = new Game(seed, rules, []);
  const rnd = mulberry32(seed * 7 + 1);
  const moves: [number, number, number][] = [];
  const snaps: string[] = [];
  let prev = new Map<number, number>();
  let guard = 0;
  while (g.current && guard++ < 90) {
    const m = g.bestMove(rnd);
    if (!m) break;
    g.rot = m.rot;
    const ghost: CoreCell = { q: m.q, r: m.r, edges: rotated(g.current.edges, m.rot) };
    const listBefore = [...g.board.list];
    const pre = previewVillageCore(listBefore, ghost);
    const preHost = previewVillageCore(listBefore, ghost, hosts);
    const listJson = JSON.stringify(listBefore.map((p) => [p.q, p.r, p.edges]));
    if (!g.place(m.q, m.r)) break;
    check(listJson === JSON.stringify(listBefore.map((p) => [p.q, p.r, p.edges])), 'a prévia mudou a lista');
    moves.push([m.q, m.r, m.rot]);
    const key = g.board.get(m.q, m.r)!.key;
    // 1, 2, 5, 6: a cada jogada
    const got = verify(g.board.list, undefined, `seed ${seed} ${mode} jogada ${moves.length - 1}`);
    const gotHost = verify(g.board.list, hosts, `seed ${seed} ${mode} jogada ${moves.length - 1} canHost`);
    check(pre === (got.get(key) ?? 0), `prévia seed ${seed} ${mode} ${m.q},${m.r}: ${pre} contra ${got.get(key) ?? 0}`);
    check(preHost === (gotHost.get(key) ?? 0), `prévia com canHost seed ${seed} ${mode} ${m.q},${m.r}: ${preHost} contra ${gotHost.get(key) ?? 0}`);
    check(pre === (oracle(cellsOf(g.board)).get(okey(m.q, m.r)) ?? 0), `prévia contra o oráculo seed ${seed} ${mode}`);
    previews++;
    steps++;
    for (const k of prev.keys()) if (!got.has(k)) markShifts++;
    for (const k of gotHost.keys()) { hostMarks++; check(hosts(g.board.get(Math.floor((k >> 13) - 4096), (k & 8191) - 4096)!), 'marco recusado'); }
    prev = got;
    snaps.push(sig(got));
  }
  return { g, rules, moves, snaps };
}

for (let seed = 1; seed <= N && failed < 30; seed++) {
  for (const mode of MODES) {
    const { g, rules, moves, snaps } = playGame(seed, mode);
    const b = g.board;
    games++;
    tiles += b.list.length;
    const final = villageCores(b.list);
    if (final.size) withMarks++;
    marks += final.size;
    for (const s of final.values()) if (s >= 7) bigVillages++;
    // 3. independência da ordem
    const finalSig = sig(final);
    const finalHost = sig(villageCores(b.list, hosts));
    for (let o = 0; o < 4; o++) {
      const rng = mulberry32(seed * 977 + o * 31 + 5);
      const pending = [...b.list];
      const have = new Set<string>();
      const key = (q: number, r: number) => `${q},${r}`;
      const order: Placed[] = [];
      const first = pending.shift()!;
      have.add(key(first.q, first.r));
      order.push(first);
      while (pending.length) {
        const cand = pending.filter((p) => NB.some(([dq, dr]) => have.has(key(p.q + dq, p.r + dr))));
        if (!cand.length) break;
        const pick = cand[Math.floor(rng() * cand.length)];
        pending.splice(pending.indexOf(pick), 1);
        have.add(key(pick.q, pick.r));
        order.push(pick);
      }
      const grown = [...order];
      check(!pending.length ? sig(villageCores(grown)) === finalSig : true, `ordem de crescimento ${o} seed ${seed} ${mode}`);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (!pending.length) {
        check(sig(villageCores(order)) === finalSig, `lista embaralhada ${o} seed ${seed} ${mode}`);
        check(sig(villageCores(order, hosts)) === finalHost, `lista embaralhada com canHost ${o} seed ${seed} ${mode}`);
        orders++;
      }
    }
    // 4. replay e desfazer
    const replay = new Game(seed, rules, []);
    for (let i = 0; i < moves.length; i++) {
      replay.rot = moves[i][2];
      replay.place(moves[i][0], moves[i][1]);
      check(sig(villageCores(replay.board.list)) === snaps[i], `replay seed ${seed} ${mode} jogada ${i}`);
    }
    replays++;
    if (moves.length > 2) {
      const k = moves.length - 1;
      const undo = new Game(seed, rules, []);
      for (let i = 0; i < k; i++) {
        undo.rot = moves[i][2];
        undo.place(moves[i][0], moves[i][1]);
      }
      check(sig(villageCores(undo.board.list)) === snaps[k - 1], `desfazer seed ${seed} ${mode}`);
      undos++;
    }
  }
}

// ----- 7. casos montados à mão -----
const E = (v: number[]): T[] => Array.from({ length: 6 }, (_, i) => (v.includes(i) ? T.Village : T.Grass));
const full = (q: number, r: number): CoreCell => ({ q, r, edges: E([0, 1, 2, 3, 4, 5]) });
const flower = (cq: number, cr: number): CoreCell[] => [full(cq, cr), ...NB.map(([dq, dr]) => full(cq + dq, cr + dr))];
const keyOf = (c: { q: number; r: number }) => okey(c.q, c.r);
const same = (cells: CoreCell[], ctx: string, canHost?: (c: CoreCell) => boolean) => {
  const got = villageCores(cells, canHost);
  check(sig(got) === sig(oracle(cells, canHost)), `à mão ${ctx}: ${sig(got)} contra ${sig(oracle(cells, canHost))}`);
  return got;
};
{
  const line = (n: number) => Array.from({ length: n }, (_, i) => full(i, 0));
  check(same(line(3), '3 em linha').size === 0, '3 peças em linha não têm marco');
  const l4 = same(line(4), '4 em linha');
  check(l4.size === 1 && [...l4.entries()].every(([k, s]) => (k === okey(1, 0) || k === okey(2, 0)) && s === 4), '4 em linha: marco em (1,0) ou (2,0), tamanho 4');
  const f = same(flower(0, 0), 'flor');
  check(f.size === 1 && f.get(okey(0, 0)) === 7, 'flor: marco no centro, tamanho 7');
  const two = same([...flower(0, 0), ...flower(10, 0)], 'duas flores');
  check(two.size === 2 && two.get(okey(0, 0)) === 7 && two.get(okey(10, 0)) === 7, 'duas flores: dois marcos');
  const bridge = same([...flower(0, 0), full(2, 0), ...flower(4, 0)], 'ponte');
  check(bridge.size === 1 && [...bridge.values()][0] === 15, 'ponte: um marco só, tamanho 15');
  const thin = Array.from({ length: 4 }, (_, i) => ({ q: i - 1, r: 0, edges: E([0, 3]) }));
  check(same(thin, 'peças de 2 bordas').size === 0, 'peças de 2 bordas não levam marco');
  const t3 = [full(0, 0), { q: 1, r: 0, edges: E([0, 3]) }, { q: -1, r: 0, edges: E([0, 3]) }, { q: 2, r: 0, edges: E([3]) }];
  same(t3, 'vila mista');
  check(same(flower(0, 0), 'flor sem o centro', (c) => !(c.q === 0 && c.r === 0)).get(okey(0, 0)) === undefined, 'canHost recusa o centro');
  check(same(flower(0, 0), 'flor recusada', () => false).size === 0, 'canHost recusa tudo: sem marco');
  check(previewVillageCore([...flower(0, 0)].filter((c) => !(c.q === 0 && c.r === 0)), full(0, 0)) === 7, 'prévia do centro da flor: 7');
  check(previewVillageCore(flower(0, 0).slice(1), full(0, 0), () => false) === 0, 'prévia com canHost recusando: 0');
  check(previewVillageCore(line(3), full(3, 0)) === 0 || previewVillageCore(line(3), full(3, 0)) === 4, 'prévia da linha');
  check(previewVillageCore(line(3), full(3, 0)) === (oracle([...line(3), full(3, 0)]).get(okey(3, 0)) ?? 0), 'prévia da linha contra o oráculo');
  check(VILLAGE_CORE.minTiles === 4 && VILLAGE_CORE.minVillageEdges === 3, 'constantes do marco');
  void keyOf;
}

check(marks > 0 && withMarks > 0, 'nenhum marco em partidas reais');
check(bigVillages > 0, 'nenhuma vila grande (7 peças ou mais) com marco');
check(hostMarks > 0, 'nenhum marco com canHost');

if (failed) {
  console.error(`${failed} falhas`);
  process.exit(1);
}
console.log(`marco da vila ok: ${games} partidas, ${tiles} peças, ${steps} jogadas conferidas, ${orders} ordens, ${replays} replays, ${undos} desfazer, ${previews} prévias, ${withMarks} partidas com marco (${marks} marcos, ${bigVillages} vilas de 7 ou mais), ${markShifts} vezes o marco mudou de peça, ${hostMarks} marcos com canHost`);
