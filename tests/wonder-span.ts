// Maravilha de paisagem (src/core/wonderSpan.ts): o vão do viaduto dos Alpes e a planta dele, e a muralha do Oriente. Só aparência, mas a escolha tem de
// ser a mesma na jogada, no replay e na reconstrução, e a obra não pode passar por peças que não são dela. Confere:
//   1. cenários montados à mão (um tabuleiro falso com níveis escolhidos): o vale ganha do plano, o morro no meio perde, o rio no meio
//      desempata, a vizinha mais nova que o canteiro não entra, sem canteiro não há vão;
//   2. partidas inteiras no tema dos Alpes: com o canteiro, sempre há vão; a primeira casa é o canteiro, as outras são mais velhas e
//      ficam em linha reta na direção do vão; a escolha é a mesma no replay e não muda com as peças que chegam depois do canteiro;
//   3. a planta: os círculos do que sai das peças e a via inteira ficam dentro das casas do vão (a obra não pisa em peça de fora);
//      a planta com a boca do túnel adiantada (o morro da ponta) tira exatamente o mesmo, e os pilares ficam entre o terrapleno e a boca;
//      a montanha de além (`WonderSpan.mount`) só pega peças de prado ou mata mais velhas que o canteiro, vizinhas da ponta;
//   4. a muralha do Oriente (`wallSpan`, `wallPlan`), em outro lugar do mapa: a origem e os braços são mais velhos que o canteiro, a
//      muralha cresce só pela ponta e em ordem de índice (o que já estava é prefixo do que vem depois), é a mesma no replay e nunca
//      passa pelo Centro, por marco de era, sítio, nascente, peça especial nem pelo canteiro.
import { DEFAULT_RULES, type Board, type Placed, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexDistance, hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { levelAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { VIADUCT, WALL_ARM, viaductPlan, viaductSpan, wallPlan, wallSpan, type WallSpan, type WonderSpan } from '../src/core/wonderSpan';
import { THEMES } from '../src/themes/themes';

const N = Number(process.argv[2] ?? 40);
let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok && failed++ < 30) console.error('FALHOU:', msg);
};

// ----- 1. cenários montados à mão -----
type Cell = { q: number; r: number; index: number; level: number; edges?: T[] };
function fake(cells: Cell[], wonderAt: number | null) {
  const map = new Map<number, Placed>();
  const level = new Map<number, number>();
  for (const c of cells) {
    const p = { q: c.q, r: c.r, key: hkey(c.q, c.r), index: c.index, edges: c.edges ?? [T.Grass, T.Grass, T.Grass, T.Grass, T.Grass, T.Grass], def: { seed: 1234 + c.index } } as unknown as Placed;
    map.set(p.key, p);
    level.set(p.key, c.level);
  }
  const list = [...map.values()].sort((a, b) => a.index - b.index);
  const board = { wonder: wonderAt === null ? null : { tile: map.get(hkey(cells[wonderAt].q, cells[wonderAt].r))!, stage: 0 }, get: (q: number, r: number) => map.get(hkey(q, r)), list } as unknown as Board;
  return { board, levelOf: (q: number, r: number) => level.get(hkey(q, r)) ?? 0 };
}
/** A casa a `k` passos do meio na direção `d`. */
const step = (d: number, k: number): [number, number] => [DIRS[d][0] * k, DIRS[d][1] * k];
const span = (cells: Cell[], at = 0) => {
  const { board, levelOf } = fake(cells, at);
  return viaductSpan(board, levelOf);
};
const RIVER = [T.Water, T.Grass, T.Grass, T.Water, T.Grass, T.Grass];
{
  // O vale (meio mais baixo que as duas pontas) ganha da reta no plano, do outro lado.
  const s = span([
    { q: 0, r: 0, index: 10, level: 1 },
    { q: step(0, 1)[0], r: step(0, 1)[1], index: 2, level: 0 },
    { q: step(0, 2)[0], r: step(0, 2)[1], index: 3, level: 1 },
    { q: step(3, 1)[0], r: step(3, 1)[1], index: 4, level: 1 },
    { q: step(3, 2)[0], r: step(3, 2)[1], index: 5, level: 1 },
  ]);
  check(!!s && s.dir === 0 && s.cells.length === 3, `vale: esperava o vão de três casas na direção 0, veio ${s && `${s.dir}/${s.cells.length}`}`);
}
{
  // O morro no meio (o viaduto entraria nele) perde para o vão curto no plano.
  const s = span([
    { q: 0, r: 0, index: 10, level: 1 },
    { q: step(1, 1)[0], r: step(1, 1)[1], index: 2, level: 2 },
    { q: step(1, 2)[0], r: step(1, 2)[1], index: 3, level: 1 },
    { q: step(4, 1)[0], r: step(4, 1)[1], index: 4, level: 1 },
  ]);
  check(!!s && s.dir === 4 && s.cells.length === 2, `morro no meio: esperava o vão curto na direção 4, veio ${s && `${s.dir}/${s.cells.length}`}`);
}
{
  // Dois vales iguais: o que tem rio no meio.
  const s = span([
    { q: 0, r: 0, index: 10, level: 1 },
    { q: step(2, 1)[0], r: step(2, 1)[1], index: 2, level: 0 },
    { q: step(2, 2)[0], r: step(2, 2)[1], index: 3, level: 1 },
    { q: step(5, 1)[0], r: step(5, 1)[1], index: 4, level: 0, edges: RIVER },
    { q: step(5, 2)[0], r: step(5, 2)[1], index: 5, level: 1 },
  ]);
  check(!!s && s.dir === 5, `rio no meio: esperava a direção 5, veio ${s?.dir}`);
}
{
  // A vizinha posta DEPOIS do canteiro não entra, por melhor que fosse o vão.
  const s = span([
    { q: 0, r: 0, index: 10, level: 1 },
    { q: step(0, 1)[0], r: step(0, 1)[1], index: 11, level: 0 },
    { q: step(0, 2)[0], r: step(0, 2)[1], index: 3, level: 1 },
    { q: step(3, 1)[0], r: step(3, 1)[1], index: 4, level: 1 },
  ]);
  check(!!s && s.dir === 3 && s.cells.length === 2, `vizinha mais nova: esperava o vão curto na direção 3, veio ${s && `${s.dir}/${s.cells.length}`}`);
  // Nem a casa da ponta: com a do meio velha e a da ponta nova, o vão fica curto.
  const t = span([
    { q: 0, r: 0, index: 10, level: 1 },
    { q: step(0, 1)[0], r: step(0, 1)[1], index: 2, level: 0 },
    { q: step(0, 2)[0], r: step(0, 2)[1], index: 12, level: 1 },
  ]);
  check(!!t && t.dir === 0 && t.cells.length === 2, `ponta mais nova: esperava o vão curto, veio ${t && `${t.dir}/${t.cells.length}`}`);
}
{
  const { board, levelOf } = fake([{ q: 0, r: 0, index: 10, level: 0 }, { q: 1, r: 0, index: 1, level: 0 }], null);
  check(viaductSpan(board, levelOf) === null, 'sem canteiro não há vão');
}

// ----- 2 e 3. partidas inteiras -----
const theme = THEMES.find((t) => t.wonder?.span === 'viaduto');
if (!theme) throw new Error('nenhum tema com maravilha de paisagem');
const maxLevel = theme.relief?.levels ?? 0;
const sigOf = (s: WonderSpan | null) => (s ? `${s.dir}|${s.bend}|${s.cells.map((c) => c.key).join(',')}|${s.mount.map((c) => c.key).join(',')}` : 'nada');

/** A planta fica nas casas do vão: os círculos do que sai e a via, do terrapleno à rocha. */
function planInside(s: WonderSpan, seed: number) {
  const keys = new Set([...s.cells, ...s.mount].map((c) => c.key));
  const plan = viaductPlan(s);
  const inside = (x: number, z: number) => keys.has(hkey(...worldToHex(x, z)));
  for (const [x, z, rad] of plan.keep) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (!inside(x + Math.cos(a) * rad, z + Math.sin(a) * rad)) {
        check(false, `semente ${seed}: círculo do que sai em (${x.toFixed(2)}, ${z.toFixed(2)}) r ${rad} passa para fora das casas do vão`);
        return;
      }
    }
  }
  for (let s0 = -0.45; s0 <= plan.len + VIADUCT.crag + VIADUCT.cragAlong; s0 += 0.02) {
    const [x, z] = plan.at(s0 / plan.len);
    check(inside(x, z), `semente ${seed}: a via em s = ${s0.toFixed(2)} sai das casas do vão`);
  }
  // O caminho começa e acaba no meio das casas das pontas.
  const A = hexToWorld(s.cells[0].q, s.cells[0].r), B = hexToWorld(s.cells[s.cells.length - 1].q, s.cells[s.cells.length - 1].r);
  const [ax, az] = plan.at(0), [bx, bz] = plan.at(1);
  check(Math.hypot(ax - A.x, az - A.z) < 1e-9 && Math.hypot(bx - B.x, bz - B.z) < 1e-9, `semente ${seed}: a via não liga o meio do canteiro ao meio da ponta`);
  // Boca adiantada pelo morro: o que sai é o mesmo; pilares em ordem entre o terrapleno e a boca; a rocha logo depois da boca.
  for (const f of [0.35, 0.6, 0.85]) {
    const p = plan.start + 0.31 + (plan.portal - plan.start - 0.31) * f;
    const fit = viaductPlan(s, p);
    check(JSON.stringify(fit.keep) === JSON.stringify(plan.keep), `semente ${seed}: a boca adiantada muda o que sai das peças`);
    check(Math.abs(fit.portal - p) < 1e-9, `semente ${seed}: a boca pedida (${p.toFixed(3)}) não foi usada (${fit.portal.toFixed(3)})`);
    check(Math.abs(fit.crag - (p + VIADUCT.portal + VIADUCT.crag)) < 1e-9, `semente ${seed}: a rocha não fica logo depois da boca adiantada`);
    const ps = [fit.start, ...fit.piers, fit.portal];
    check(ps.every((v, i) => i === 0 || v > ps[i - 1]) && fit.piers.length >= 2, `semente ${seed}: pilares fora de ordem ou poucos com a boca em ${p.toFixed(2)}`);
  }
  // Fora da faixa, a boca de sempre.
  check(viaductPlan(s, plan.len).portal === plan.portal && viaductPlan(s, plan.start).portal === plan.portal, `semente ${seed}: boca fora da faixa aceita`);
}

let games = 0, withWonder = 0, long = 0, mounted = 0;
const dirs = new Set<number>();
for (let seed = 1; seed <= N; seed++) {
  const rules: Rules = { ...DEFAULT_RULES, ...theme.rules };
  const g = new Game(seed, rules, []);
  const rnd = mulberry32(seed * 31 + 7);
  const levelOf = (q: number, r: number) => levelAt(seed, q, r, maxLevel);
  const moves: [number, number, number][] = [];
  let first: string | null = null, at = -1, guard = 0;
  while (g.current && guard++ < 260) {
    const m = g.bestMove(rnd);
    if (!m) break;
    g.rot = m.rot;
    if (!g.place(m.q, m.r)) break;
    moves.push([m.q, m.r, m.rot]);
    if (g.board.wonder && first === null) {
      const s = viaductSpan(g.board, levelOf);
      first = sigOf(s);
      at = moves.length;
      check(!!s, `semente ${seed}: canteiro sem vão`);
      if (!s) break;
      check(sigOf(viaductSpan(g.board, levelOf)) === first, `semente ${seed}: a escolha muda de uma chamada para a outra`);
      const C = g.board.wonder.tile;
      check(s.cells[0] === C, `semente ${seed}: a primeira casa do vão não é o canteiro`);
      check(s.cells.length === 2 || s.cells.length === 3, `semente ${seed}: vão de ${s.cells.length} casas`);
      s.cells.forEach((c, k) => {
        check(c.q === C.q + DIRS[s.dir][0] * k && c.r === C.r + DIRS[s.dir][1] * k, `semente ${seed}: a casa ${k} do vão fora da reta`);
        if (k) check(c.index < C.index, `semente ${seed}: a casa ${k} do vão é mais nova que o canteiro`);
      });
      check(s.bend === 1 || s.bend === -1, `semente ${seed}: curva ${s.bend}`);
      // A montanha de além da ponta: peças mais velhas, encostadas na ponta do lado de lá, só de prado e mata, fora do vão.
      const tip = s.cells[s.cells.length - 1];
      check(s.mount.length <= 2, `semente ${seed}: montanha por ${s.mount.length} peças`);
      for (const m of s.mount) {
        const d = DIRS.findIndex(([dq, dr]) => tip.q + dq === m.q && tip.r + dr === m.r);
        check(d >= 0 && [0, 1, 5].includes((d - s.dir + 6) % 6), `semente ${seed}: peça da montanha fora do lado de lá da ponta`);
        check(m.index < C.index && !s.cells.includes(m) && m.edges.every((e) => e === T.Grass || e === T.Forest), `semente ${seed}: peça da montanha nova, do vão ou com terreno que não é aberto`);
        check(m.index !== 0 && m.eraMark === undefined && !m.site && !m.spring && !m.def.special, `semente ${seed}: a montanha cobre peça conquistada`);
      }
      if (s.mount.length) mounted++;
      withWonder++;
      if (s.cells.length === 3) long++;
      dirs.add(s.dir);
      planInside(s, seed);
    }
  }
  games++;
  if (first === null) continue;
  // As peças que chegam depois do canteiro não mudam a obra.
  check(sigOf(viaductSpan(g.board, levelOf)) === first, `semente ${seed}: o vão mudou com as ${moves.length - at} peças que vieram depois do canteiro`);
  // O replay (até o canteiro e até o fim) dá a mesma obra.
  for (const upto of [at, moves.length]) {
    const h = new Game(seed, rules, []);
    for (const [q, r, rot] of moves.slice(0, upto)) {
      h.rot = rot;
      h.place(q, r);
    }
    check(sigOf(viaductSpan(h.board, levelOf)) === first, `semente ${seed}: o replay até a jogada ${upto} dá outro vão`);
  }
}
check(withWonder >= Math.ceil(N / 3), `só ${withWonder} de ${games} partidas chegaram ao canteiro: a amostra não confere nada`);
check(long > 0, 'nenhuma partida deu o vão de três casas');
check(mounted > 0, 'nenhum vão com a montanha além da ponta');
console.log(`${games} partidas no tema ${theme.id}: ${withWonder} com o canteiro, ${long} com o vão de três casas, ${dirs.size} direções, ${mounted} com a montanha além da ponta`);

// ----- 4. a Muralha do Oriente (`wallSpan`, `wallPlan`): outra obra, noutro lugar, que cresce com as peças que chegam -----
// Cenários à mão: o canteiro fica longe (a torre não tem nada com a muralha) e as casas começam no índice 1 (a 0 é o Centro).
const FAR: Cell = { q: 9, r: -2, index: 20, level: 0 };
const ROAD = [T.Rail, T.Grass, T.Grass, T.Rail, T.Grass, T.Grass];
const wall = (cells: Cell[]) => {
  const { board, levelOf } = fake([FAR, ...cells], 0);
  return wallSpan(board, levelOf);
};
const at = (d: number, k: number, from: [number, number] = [0, 0]): [number, number] => [from[0] + DIRS[d][0] * k, from[1] + DIRS[d][1] * k];
const wsig = (w: WallSpan | null) => (w ? `${w.origin.key}|${w.arms.map((a) => a.map((c) => c.key).join(',')).join('/')}` : 'nada');
{
  // O passo: a peça baixa com estrada entre duas altas fica com a passagem, e os dois braços sobem pelas altas.
  const w = wall([
    { q: 0, r: 0, index: 2, level: 0, edges: ROAD },
    { q: at(1, 1)[0], r: at(1, 1)[1], index: 3, level: 2 },
    { q: at(4, 1)[0], r: at(4, 1)[1], index: 4, level: 2 },
  ]);
  check(!!w && w.origin.q === 0 && w.origin.r === 0 && w.arms.length === 2, `passo: esperava a passagem no vale com os dois braços, veio ${wsig(w)}`);
  check(!!w && w.first === 3 && w.cells.length === 3, `passo: a muralha inicial tem ${w?.first} peças`);
}
{
  // Peça mais nova que o canteiro não entra na escolha; encostada na ponta, em linha, estende o braço (o tabuleiro vivo).
  const base: Cell[] = [
    { q: 0, r: 0, index: 2, level: 0, edges: ROAD },
    { q: at(1, 1)[0], r: at(1, 1)[1], index: 3, level: 2 },
  ];
  const w0 = wall(base);
  check(!!w0 && w0.arms.length === 1 && w0.first === 2, `uma vizinha: esperava um braço só, veio ${wsig(w0)}`);
  const tip = at(1, 2);
  const w1 = wall([...base, { q: tip[0], r: tip[1], index: 25, level: 2 }]);
  check(!!w1 && w1.first === 2 && w1.arms[0].length === 2 && w1.arms[0][1].q === tip[0] && w1.arms[0][1].r === tip[1], `peça nova na ponta: o braço não cresceu (${wsig(w1)})`);
  // Do outro lado da passagem, a peça nova abre o segundo braço.
  const back = at(4, 1);
  const w2 = wall([...base, { q: back[0], r: back[1], index: 26, level: 1 }]);
  check(!!w2 && w2.arms.length === 2 && w2.arms[1][0].q === back[0] && w2.arms[1][0].r === back[1], `peça nova do outro lado: não abriu o segundo braço (${wsig(w2)})`);
  // Peça nova que encosta no braço de lado (não na ponta) não entra; e o braço para em WALL_ARM peças.
  const side = at(0, 1);
  const w3 = wall([...base, { q: side[0], r: side[1], index: 27, level: 2 }]);
  check(!!w3 && w3.cells.length === 2, `peça nova encostada de lado: entrou na muralha (${wsig(w3)})`);
  const line: Cell[] = [2, 3, 4, 5].map((k, i) => ({ q: at(1, k)[0], r: at(1, k)[1], index: 30 + i, level: 2 }));
  const w4 = wall([...base, ...line]);
  check(!!w4 && w4.arms[0].length === WALL_ARM, `braço comprido: ${w4?.arms[0].length} peças, o teto é ${WALL_ARM}`);
}
{
  // O que quem joga conquistou fica fora: o Centro (índice 0), o marco de era, o sítio, a nascente, a peça especial.
  const mk = (extra: Partial<Placed>) => {
    const { board, levelOf } = fake([FAR, { q: 0, r: 0, index: 2, level: 0, edges: ROAD }, { q: at(1, 1)[0], r: at(1, 1)[1], index: 3, level: 2 }], 0);
    Object.assign(board.get(at(1, 1)[0], at(1, 1)[1])!, extra);
    return wallSpan(board, levelOf);
  };
  for (const [name, extra] of [['marco', { eraMark: 1 }], ['sítio', { site: 'ruina' }], ['nascente', { spring: true }]] as const) {
    const w = mk(extra as Partial<Placed>);
    check(!w || !w.cells.some((c) => c.q === at(1, 1)[0] && c.r === at(1, 1)[1]), `${name}: a muralha passou pela peça`);
  }
  const { board, levelOf } = fake([FAR, { q: 0, r: 0, index: 0, level: 0 }, { q: 1, r: 0, index: 2, level: 2 }, { q: 2, r: 0, index: 3, level: 2 }], 0);
  check(!(wallSpan(board, levelOf)?.cells ?? []).some((c) => c.index === 0), 'a muralha passou pelo Centro');
  check(wallSpan(board, levelOf, (p) => p.index === 2)?.cells.every((c) => c.index !== 2) ?? true, 'o `skip` (kit de segredo) não tirou a peça');
}

/** A planta da muralha fica nas peças dela: os círculos do que sai e o caminho. */
function wallInside(w: WallSpan, seed: number) {
  const keys = new Set(w.cells.map((c) => c.key));
  const plan = wallPlan(w);
  const inside = (x: number, z: number) => keys.has(hkey(...worldToHex(x, z)));
  for (const [x, z, rad] of plan.keep) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (!inside(x + Math.cos(a) * rad, z + Math.sin(a) * rad)) {
        check(false, `semente ${seed}: círculo da muralha em (${x.toFixed(2)}, ${z.toFixed(2)}) r ${rad} passa para fora das peças dela`);
        return;
      }
    }
  }
  check(plan.towers.every((t, i) => i === 0 || t > plan.towers[i - 1]), `semente ${seed}: torres fora de ordem`);
  check(plan.gate > 0 && plan.gate < plan.len, `semente ${seed}: a passagem fora do caminho`);
}

const oriente = THEMES.find((t) => t.wonder?.span === 'muralha');
if (!oriente) throw new Error('nenhum tema com a muralha');
let wGames = 0, wWith = 0, wTwo = 0, wGrew = 0, wSteps = 0;
for (let seed = 1; seed <= N; seed++) {
  const rules: Rules = { ...DEFAULT_RULES, ...oriente.rules };
  const g = new Game(seed, rules, []);
  const rnd = mulberry32(seed * 17 + 3);
  const levelOf = (q: number, r: number) => levelAt(seed, q, r, oriente.relief?.levels ?? 0);
  const moves: [number, number, number][] = [];
  let prev: WallSpan | null = null, start = '', guard = 0;
  while (g.current && guard++ < 260) {
    const m = g.bestMove(rnd);
    if (!m) break;
    g.rot = m.rot;
    if (!g.place(m.q, m.r)) break;
    moves.push([m.q, m.r, m.rot]);
    if (!g.board.wonder) continue;
    const w = wallSpan(g.board, levelOf), C = g.board.wonder.tile;
    if (!prev) {
      // A muralha nasce com o canteiro, só de peças mais velhas que ele, e longe do que foi conquistado.
      check(!!w, `semente ${seed}: canteiro sem muralha`);
      if (!w) break;
      wWith++;
      start = wsig(w);
      check(w.first === w.cells.length && w.cells.every((c) => c.index < C.index && c !== C), `semente ${seed}: a muralha inicial usa peça mais nova que o canteiro`);
      wallInside(w, seed);
    } else if (w) {
      // Tabuleiro vivo: a muralha de agora é a de antes mais, no máximo, a peça que acabou de chegar, na ponta de um braço.
      const last = g.board.list[g.board.list.length - 1];
      check(w.origin === prev.origin && w.first === prev.first, `semente ${seed}: a passagem mudou de lugar na jogada ${moves.length}`);
      check(prev.arms.every((a, i) => a.every((c, k) => w.arms[i]?.[k] === c)), `semente ${seed}: um braço mudou (não só cresceu) na jogada ${moves.length}`);
      const extra = w.cells.length - prev.cells.length;
      check(extra === 0 || (extra === 1 && w.cells.includes(last)), `semente ${seed}: a muralha ganhou ${extra} peças na jogada ${moves.length}`);
      if (extra) wSteps++;
    }
    if (!w) continue;
    check(w.cells.every((c) => c.index !== 0 && c.eraMark === undefined && !c.site && !c.spring && !c.def.special && !c.wonder), `semente ${seed}: a muralha passa por peça conquistada`);
    check(w.arms.every((a) => a.length <= WALL_ARM) && w.arms.length <= 2, `semente ${seed}: braços demais ou compridos demais`);
    // Cada peça do braço encosta na anterior (a primeira, na passagem), e os dois braços não se tocam.
    for (const a of w.arms) a.forEach((c, k) => check(hexDistance(c.q, c.r, (k ? a[k - 1] : w.origin).q, (k ? a[k - 1] : w.origin).r) === 1, `semente ${seed}: braço com buraco`));
    if (w.arms.length === 2) check(w.arms[0].every((x) => w.arms[1].every((y) => hexDistance(x.q, x.r, y.q, y.r) >= 2)), `semente ${seed}: os dois braços se tocam`);
    prev = w;
  }
  wGames++;
  if (!prev) continue;
  if (prev.arms.length === 2) wTwo++;
  if (prev.cells.length > prev.first) wGrew++;
  wallInside(prev, seed);
  // O replay dá a mesma muralha: a inicial e a do fim.
  const h = new Game(seed, rules, []);
  let firstSeen = '';
  for (const [q, r, rot] of moves) {
    h.rot = rot;
    h.place(q, r);
    if (!firstSeen && h.board.wonder) firstSeen = wsig(wallSpan(h.board, levelOf));
  }
  check(firstSeen === start, `semente ${seed}: o replay dá outra muralha inicial`);
  check(wsig(wallSpan(h.board, levelOf)) === wsig(prev), `semente ${seed}: o replay dá outra muralha no fim`);
}
check(wWith >= Math.ceil(N / 3), `só ${wWith} de ${wGames} partidas do Oriente chegaram ao canteiro`);
check(wTwo > 0, 'nenhuma muralha com dois braços');
check(wGrew > 0, 'nenhuma muralha cresceu com as peças que chegaram depois');
console.log(`${wGames} partidas no tema ${oriente.id}: ${wWith} com a muralha, ${wTwo} com dois braços, ${wGrew} que cresceram (${wSteps} passos); ${failed ? `${failed} falhas` : 'tudo certo'}`);
process.exit(failed ? 1 : 0);
