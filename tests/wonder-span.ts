// Maravilha de paisagem (src/core/wonderSpan.ts): o vão do viaduto dos Alpes e a planta dele. Só aparência, mas a escolha tem de
// ser a mesma na jogada, no replay e na reconstrução, e a obra não pode passar por peças que não são dela. Confere:
//   1. cenários montados à mão (um tabuleiro falso com níveis escolhidos): o vale ganha do plano, o morro no meio perde, o rio no meio
//      desempata, a vizinha mais nova que o canteiro não entra, sem canteiro não há vão;
//   2. partidas inteiras no tema dos Alpes: com o canteiro, sempre há vão; a primeira casa é o canteiro, as outras são mais velhas e
//      ficam em linha reta na direção do vão; a escolha é a mesma no replay e não muda com as peças que chegam depois do canteiro;
//   3. a planta: os círculos do que sai das peças e a via inteira ficam dentro das casas do vão (a obra não pisa em peça de fora);
//      a planta com a boca do túnel adiantada (o morro da ponta) tira exatamente o mesmo, e os pilares ficam entre o terrapleno e a boca.
import { DEFAULT_RULES, type Board, type Placed, type Rules } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { levelAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { VIADUCT, viaductPlan, viaductSpan, type WonderSpan } from '../src/core/wonderSpan';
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
    const p = { q: c.q, r: c.r, key: hkey(c.q, c.r), index: c.index, edges: c.edges ?? [T.Meadow, T.Meadow, T.Meadow, T.Meadow, T.Meadow, T.Meadow], def: { seed: 1234 + c.index } } as unknown as Placed;
    map.set(p.key, p);
    level.set(p.key, c.level);
  }
  const board = { wonder: wonderAt === null ? null : { tile: map.get(hkey(cells[wonderAt].q, cells[wonderAt].r))!, stage: 0 }, get: (q: number, r: number) => map.get(hkey(q, r)) } as unknown as Board;
  return { board, levelOf: (q: number, r: number) => level.get(hkey(q, r)) ?? 0 };
}
/** A casa a `k` passos do meio na direção `d`. */
const step = (d: number, k: number): [number, number] => [DIRS[d][0] * k, DIRS[d][1] * k];
const span = (cells: Cell[], at = 0) => {
  const { board, levelOf } = fake(cells, at);
  return viaductSpan(board, levelOf);
};
const RIVER = [T.Water, T.Meadow, T.Meadow, T.Water, T.Meadow, T.Meadow];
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
const theme = THEMES.find((t) => t.wonder?.span);
if (!theme) throw new Error('nenhum tema com maravilha de paisagem');
const maxLevel = theme.relief?.levels ?? 0;
const sigOf = (s: WonderSpan | null) => (s ? `${s.dir}|${s.bend}|${s.cells.map((c) => c.key).join(',')}` : 'nada');

/** A planta fica nas casas do vão: os círculos do que sai e a via, do terrapleno à rocha. */
function planInside(s: WonderSpan, seed: number) {
  const keys = new Set(s.cells.map((c) => c.key));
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

let games = 0, withWonder = 0, long = 0;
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
console.log(`${games} partidas no tema ${theme.id}: ${withWonder} com o canteiro, ${long} com o vão de três casas, ${dirs.size} direções; ${failed ? `${failed} falhas` : 'tudo certo'}`);
process.exit(failed ? 1 : 0);
