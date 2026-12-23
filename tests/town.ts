// Tabuleiro vivo, leva 1 (`walkGrid.ts`, `town.ts`, `traffic.ts` e a parte deles no `Life`), em Node, sem GPU: em partidas de verdade nos
// nove temas, quem anda nunca pisa em casa, tronco, cerca ou água; ninguém salta de lugar; as ruas têm gente em partida grande (o
// defeito de 22/12/2026: a 300 peças sobrava um morador); barcos e veículos chegam a algum lugar em vez de ir e vir.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, hkey, opposite, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Warp } from '../src/render/fluid';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { CAST_MAX, TOWN_KITS } from '../src/render/town';
import { planVoyage } from '../src/render/traffic';
import { groundOf, WalkGrid, type WalkGround } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const PIECES = Number(process.env.TOWN_N ?? 61), SECONDS = Number(process.env.TOWN_S ?? 60);
const only = process.env.TOWN_THEME;
// O elenco é sorteio passageiro (`Math.random`); aqui ele fica fixo para o teste não oscilar.
Math.random = mulberry32(20261222);
const lib = new Lib();
const rows: string[] = [];

for (const theme of THEMES) {
  if (only && theme.id !== only) continue;
  lib.applyTheme(theme);
  const game = new Game(42, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), 42) }, []), rnd = mulberry32(5);
  while (game.current && game.board.list.length < PIECES) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game;
  lib.setEra(board.era);
  const life = new Life(lib, new THREE.Group()), warp = new Warp(42), rails = theme.vehicle === 'steam' || theme.vehicle === 'maglev';
  life.warp = warp;
  life.reset(theme);
  const grounds = new Map<number, WalkGround>();
  for (const p of board.list) {
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark });
    // Uma cópia para o oráculo e outra para o jogo.
    const make = () => groundOf(b, p.def, p.rot, (k) => lib.foot(k), rails, () => waterReach(p.def.edges, p.def.seed, undefined, p.def.special));
    grounds.set(p.key, make());
    life.setGround(p.key, make());
  }
  let t0 = performance.now();
  const grids = new Map<number, WalkGrid>();
  for (const [k, g] of grounds) grids.set(k, new WalkGrid(g));
  const gridMs = (performance.now() - t0) / board.list.length;

  /** Onde o ponto do mundo cai: a peça e o ponto na orientação de origem, sem o encaixe fluido. */
  const local = (x: number, z: number): [Placed, number, number] | null => {
    const [ux, uz] = warp.inverse(x, z), [q, r] = worldToHex(ux, uz), p = board.tiles.get(hkey(q, r));
    if (!p) return null;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
    return [p, (ux - o.x) * c + (uz - o.z) * s, (uz - o.z) * c - (ux - o.x) * s];
  };
  /** Dentro de uma parede, de um tronco ou da água? Conta própria, direto nas caixas e no campo da água, sem passar pela grade. */
  const inside = (x: number, z: number): string | null => {
    const at = local(x, z);
    if (!at) return 'fora do tabuleiro';
    const [p, lx, lz] = at;
    for (const d of grounds.get(p.key)!.things) {
      const f = lib.foot(d.key), dx = lx - d.x, dz = lz - d.z;
      if (!f || dx * dx + dz * dz > 1.5) continue;
      // O ponto no kit: o giro desfeito e a escala dividida.
      const u = (dx * Math.cos(d.ry) - dz * Math.sin(d.ry)) / d.sx, v = (dx * Math.sin(d.ry) + dz * Math.cos(d.ry)) / d.sz, m = 0.004 / d.sx;
      if (u > f[0] + m && u < f[1] - m && v > f[2] + m && v < f[3] - m) return 'dentro de um kit';
    }
    const wet = p.edges.includes(T.Water) ? (reach.get(p.key) ?? reach.set(p.key, waterReach(p.def.edges, p.def.seed, undefined, p.def.special)!).get(p.key)!)(lx, lz) : 1;
    return wet < 0 && !p.edges.includes(T.Rail) ? 'na água' : null;
  };
  const reach = new Map<number, (x: number, z: number) => number>();

  life.sync(board);
  const town = life.town!;
  const mid = board.list.reduce((a, p) => ((a.x += hexToWorld(p.q, p.r).x / board.list.length), (a.z += hexToWorld(p.q, p.r).z / board.list.length), a), { x: 0, z: 0 });
  Object.assign(life.focus, { ...mid, dist: 20 });
  life.update(1 / 30, 20);
  t0 = performance.now();
  town.settle();
  const settleMs = performance.now() - t0;
  const villages = board.list.filter((p) => p.edges.includes(T.Village)).length;
  assert(town.cast.length <= CAST_MAX, 'o elenco passou do teto');
  assert(town.cast.length >= Math.min(CAST_MAX * 0.5, villages), `${theme.id}: ruas vazias (${town.cast.length} moradores em ${villages} peças de vila)`);

  let steps = 0, bad = 0, beasts = 0, badBeasts = 0, ms = 0, meet = 0, talks = 0, overlap = 0;
  const why = new Map<string, number>(), jobs = new Map<string, number>();
  type M = { boat: boolean; x: number; z: number; tile: Placed; aim: number; wait: number };
  const movers = (life as unknown as { movers: M[] }).movers, seen = movers.map(() => new Set<number>()), stops = movers.map(() => 0), was = movers.map((m) => m.wait > 0), aims = movers.map((m) => m.aim);
  let flips = 0;
  const last = new Map<object, [number, number]>();
  for (let t = 0; t < SECONDS; t += 1 / 30) {
    const a = performance.now();
    life.update(1 / 30, 20);
    ms += performance.now() - a;
    for (const w of town.cast) {
      // Dentro de casa ele pode sair por outra porta.
      const l = w.vis > 0.1 ? last.get(w) : undefined;
      if (l) assert(Math.hypot(l[0] - w.x, l[1] - w.z) < 0.02, `${theme.id}: morador saltou ${Math.hypot(l[0] - w.x, l[1] - w.z).toFixed(3)}`);
      last.set(w, [w.x, w.z]);
      if (w.talk) talks++;
      if (steps++ % 7) continue;
      jobs.set(w.job, (jobs.get(w.job) ?? 0) + 1);
      const r = inside(w.x, w.z);
      if (r) bad++, why.set(r, (why.get(r) ?? 0) + 1);
    }
    for (const o of town.herds) for (const b of o.beasts) {
      const l = last.get(b);
      if (l) assert(Math.hypot(l[0] - b.x, l[1] - b.z) < 0.02, `${theme.id}: bicho saltou`);
      last.set(b, [b.x, b.z]);
      if (beasts++ % 5) continue;
      const r = inside(b.x, b.z);
      if (r) badBeasts++, why.set(`bicho ${r}`, (why.get(`bicho ${r}`) ?? 0) + 1);
    }
    movers.forEach((m, i) => {
      seen[i].add(m.tile.key);
      if (m.wait > 0 && !was[i]) stops[i]++;
      was[i] = m.wait > 0;
      if (Math.cos(m.aim - aims[i]) < -0.5) flips++;
      aims[i] = m.aim;
      for (let j = 0; j < i; j++) if (movers[j].boat === m.boat) {
        meet++;
        if (Math.hypot(movers[j].x - m.x, movers[j].z - m.z) < 0.05) overlap++;
      }
    });
    // Cada vaga dos lotes tem um dono só, e o dono sabe qual é a dele.
    if (Math.floor(t * 30) % 60 === 0) for (const kit of TOWN_KITS) town.slots[kit].forEach((w, k) => assert(!w || (w.slot === k && w.kit === kit && town.cast.includes(w)), 'vaga de lote com dono errado'));
  }
  const sampled = steps / 7, frames = SECONDS * 30;
  rows.push(`${theme.id.padEnd(16)} ${board.list.length} peças, ${villages} de vila: ${town.cast.length} na rua, ${town.herds.length} rebanhos | dentro de algo: gente ${((100 * bad) / sampled).toFixed(2)}%, bichos ${((500 * badBeasts) / Math.max(1, beasts)).toFixed(2)}% ${JSON.stringify([...why])} | grade ${gridMs.toFixed(1)} ms/peça, abertura ${settleMs.toFixed(0)} ms, quadro ${(ms / frames).toFixed(2)} ms | conversa ${((100 * talks) / steps).toFixed(1)}% | ${movers.length} na via e no rio: ${(seen.reduce((s, v) => s + v.size, 0) / Math.max(1, movers.length)).toFixed(1)} peças, ${(stops.reduce((x, y) => x + y, 0) / Math.max(1, movers.length)).toFixed(1)} paradas, ${(flips / Math.max(1, movers.length)).toFixed(1)} voltas, sobrepostos ${((100 * overlap) / Math.max(1, meet)).toFixed(2)}% | ${[...jobs].map(([k, v]) => `${k} ${((100 * v) / sampled).toFixed(0)}`).join(' ')}`);
  if (!process.env.TOWN_LOOSE) {
    assert(bad / sampled < 0.01, `${theme.id}: gente dentro de parede, tronco ou água em ${((100 * bad) / sampled).toFixed(1)}% do tempo ${JSON.stringify([...why])}`);
    assert(badBeasts / Math.max(1, beasts / 5) < 0.03, `${theme.id}: rebanho dentro de algo ${JSON.stringify([...why])}`);
  }

  // Virada de era: as casas engordam ou emagrecem, e em poucos segundos ninguém está dentro das novas.
  lib.setEra(board.era ? 0 : 3);
  town.refit();
  let late = 0, stuck = 0;
  for (let t = 0; t < 24; t += 1 / 15) {
    life.update(1 / 15, 20);
    if (t > 16) for (const w of town.cast) if (w.vis > 0.5) late++, (stuck += +(inside(w.x, w.z) === 'dentro de um kit'));
  }
  assert(town.cast.length > 20 && stuck / late < 0.03, `${theme.id}: depois da virada de era, ${((100 * stuck) / late).toFixed(1)}% dentro de casa`);

  // O destino de um barco ou veículo é sempre alcançável pela rede, borda a borda.
  for (const terr of [T.Water, T.Rail]) for (const p of board.list) {
    if (!p.edges.includes(terr)) continue;
    const v = planVoyage(board, p, -1, terr, () => true, Math.random);
    if (!v) continue;
    let at = p;
    for (const e of v.exits) {
      assert.equal(at.edges[e], terr);
      at = board.tiles.get(hkey(at.q + DIRS[e][0], at.r + DIRS[e][1]))!;
      assert.equal(at?.edges[opposite(e)], terr);
    }
    assert.equal(at, v.dest);
  }
}
console.log(rows.join('\n'));
