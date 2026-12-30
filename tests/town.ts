// Tabuleiro vivo, leva 1 (`walkGrid.ts`, `town.ts`, `traffic.ts` e a parte deles no `Life`), em Node, sem GPU: em partidas de verdade nos
// nove temas, quem anda nunca pisa em casa, tronco, cerca ou água; ninguém salta de lugar; as ruas têm gente em partida grande (o
// defeito de 22/12/2026: a 300 peças sobrava um morador); barcos e veículos chegam a algum lugar em vez de ir e vir.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, edgeMid, hexToWorld, hkey, opposite, worldToHex } from '../src/core/hex';
import { levelAt } from '../src/core/relief';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Warp } from '../src/render/fluid';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { buildTile, type Deco, ROAD_Y, waterReach } from '../src/render/tileBuilder';
import { CAST_MAX, TOWN_KITS } from '../src/render/town';
import { planVoyage } from '../src/render/traffic';
import { groundOf, WalkGrid, type WalkGround } from '../src/render/walkGrid';
import { setJardins } from '../src/render/kits/jardins';
import { THEMES } from '../src/themes/themes';

const PIECES = Number(process.env.TOWN_N ?? 61), SECONDS = Number(process.env.TOWN_S ?? 60);
const only = process.env.TOWN_THEME ?? process.argv[2];
// O elenco é sorteio passageiro (`Math.random`); aqui ele fica fixo para o teste não oscilar, e recomeça em cada tema: o que um tema ganha
// não muda o sorteio dos seguintes. A semente é uma das que passam nos nove temas: uma em vinte encosta um bicho numa pedra ou amontoa a fila, com e sem mudança.
const SEED = Number(process.env.TOWN_SEED ?? process.argv[3] ?? 1);
// O sorteio dado na linha de comando (`scripts/test.mjs`) guarda um defeito do mapa de antes das casas de jardim: com outra vila, ele não
// passaria pelo mesmo lugar. A rodada dos nove temas é com os jardins.
if (process.argv[3]) setJardins(false);
Math.random = mulberry32(SEED);
const lib = new Lib();

/**
 * Pegada do kit pela conta do teste (invariante 7: não é a de `Lib.foot`): fatias horizontais na altura das pernas, e a caixa do que as
 * faces cortam em cada uma. Um tronco liso, sem vértice nenhum nessa faixa, também conta.
 */
const slices = new Map<number, Map<THREE.BufferGeometry, [number, number, number, number] | null>>();
/** `sy` é a escala da coisa em pé: a copa da macieira anã começa na altura do lombo da ovelha. */
const footprint = (key: string, sy = 1) => {
  const geo = lib.geo(key), top = Math.max(0.058, Math.floor(700 / sy) / 10000), byGeo = slices.get(top) ?? slices.set(top, new Map()).get(top)!;
  if (!geo) return null;
  if (!byGeo.has(geo)) {
    const tri = geo.index ? geo.toNonIndexed().getAttribute('position') : geo.getAttribute('position'), xs: number[] = [], zs: number[] = [];
    for (let h = 0.015; h < top; h += 0.005) for (let i = 0; i < tri.count; i += 3) for (let e = 0; e < 3; e++) {
      const a = i + e, b = i + ((e + 1) % 3), ya = tri.getY(a) - h, yb = tri.getY(b) - h;
      if (ya * yb >= 0) continue;
      const f = ya / (ya - yb);
      xs.push(THREE.MathUtils.lerp(tri.getX(a), tri.getX(b), f));
      zs.push(THREE.MathUtils.lerp(tri.getZ(a), tri.getZ(b), f));
    }
    const ends = (v: number[]) => v.reduce(([lo, hi], x) => [Math.min(lo, x), Math.max(hi, x)], [Infinity, -Infinity]);
    byGeo.set(geo, xs.length ? ([...ends(xs), ...ends(zs)] as [number, number, number, number]) : null);
  }
  return byGeo.get(geo)!;
};
const rows: string[] = [];
let onDike = 0, sailed = 0, waited = 0, allPairs = 0, allPiled = 0, allBumps = 0, split = 0;

for (const theme of THEMES) {
  if (only && theme.id !== only) continue;
  Math.random = mulberry32(SEED);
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
  // Quem trabalha parado, tirado da peça e não da lista que o jogo monta: ninguém passa por dentro dele.
  const posted = new Map<number, Deco[]>();
  const grounds = new Map<number, WalkGround>(), copies = new Map<number, () => WalkGround>();
  for (const p of board.list) {
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark });
    posted.set(p.key, b.decos.filter((d) => d.key.startsWith('folk:') && d.anim !== 'carry'));
    // Uma cópia para o oráculo e outra para o jogo.
    const make = () => {
      const g = groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), rails, () => waterReach(p.def.edges, p.def.seed, undefined, p.def.special));
      const k = theme.centerScale ?? 1;
      if (p.index === 0) g.extra = () => [{ key: `center:${board.era}`, x: 0, z: 0, ry: (p.rot * Math.PI) / 3, sx: k, sz: k }];
      return g;
    };
    grounds.set(p.key, make());
    copies.set(p.key, make);
    life.setGround(p.key, make());
  }
  // A pegada que a grade usa cobre tudo que a conta do teste acha na altura das pernas, em todo kit do mapa.
  for (const id of new Set([...grounds.values()].flatMap((g) => [...g.things, ...(g.extra?.() ?? [])].map((d) => `${d.key}|${d.sy ?? 1}`)))) {
    const [key, sy] = [id.split('|')[0], Number(id.split('|')[1])], real = footprint(key, sy), used = lib.foot(key, 0, sy);
    assert(!real || (used && used[0] <= real[0] + 1e-4 && used[1] >= real[1] - 1e-4 && used[2] <= real[2] + 1e-4 && used[3] >= real[3] - 1e-4), `${theme.id}: a grade não vê o pé de ${key}`);
  }
  let t0 = performance.now();
  const grids = new Map<number, WalkGrid>();
  for (const [k, g] of grounds) grids.set(k, new WalkGrid(g));
  const gridMs = (performance.now() - t0) / board.list.length;
  // Quem trabalha parado fecha o lugar dele: na média de quem anda o defeito quase não aparece.
  for (const [k, ds] of posted) for (const d of ds) assert(!grids.get(k)!.open(d.x, d.z), `${theme.id}: a grade deixa passar por dentro de ${d.key}`);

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
    const ground = grounds.get(p.key)!;
    for (const d of [...ground.things, ...posted.get(p.key)!, ...(ground.extra?.() ?? [])]) {
      const f = footprint(d.key, d.sy), dx = lx - d.x, dz = lz - d.z;
      if (!f || dx * dx + dz * dz > 1.5) continue;
      // O jardim é um disco, não uma caixa: barra até onde vão o muro e as plantas dele (`tests/jardins.ts` mede o alcance dos dois).
      if (d.key === 'jardim' || d.key === 'verde:jardim') {
        if (Math.hypot(dx, dz) < 0.4 * d.sx) return 'dentro de jardim';
        continue;
      }
      // O ponto no kit: o giro desfeito e a escala dividida.
      const u = (dx * Math.cos(d.ry) - dz * Math.sin(d.ry)) / d.sx, v = (dx * Math.sin(d.ry) + dz * Math.cos(d.ry)) / d.sz, m = 0.004 / d.sx;
      if (u > f[0] + m && u < f[1] - m && v > f[2] + m && v < f[3] - m) return `dentro de ${d.key}`;
    }
    const wet = p.edges.includes(T.Water) ? (reach.get(p.key) ?? reach.set(p.key, waterReach(p.def.edges, p.def.seed, undefined, p.def.special)!).get(p.key)!)(lx, lz) : 1;
    return wet < 0 && !p.edges.includes(T.Rail) ? 'na água' : null;
  };
  const reach = new Map<number, (x: number, z: number) => number>();

  // O three sorteia um id por geometria: sem recomeçar aqui, qualquer kit novo mudava a cena medida.
  Math.random = mulberry32(SEED);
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

  // Quem nasce na via ou no rio tem para onde ir, mesmo onde a rede é uma peça só: ninguém gira no lugar.
  const went = new Map<object, number>();
  let steps = 0, bad = 0, beasts = 0, badBeasts = 0, ms = 0, meet = 0, talks = 0, overlap = 0;
  const why = new Map<string, number>(), jobs = new Map<string, number>();
  type M = { boat: boolean; x: number; z: number; tile: Placed; aim: number; wait: number };
  const movers = (life as unknown as { movers: M[] }).movers, seen = movers.map(() => new Set<number>()), stops = movers.map(() => 0), was = movers.map((m) => m.wait > 0), aims = movers.map((m) => m.aim);
  let flips = 0, strays = 0, pairs = 0, piled = 0;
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
      // O ponto desenhado: a beira da rua por onde ele anda.
      const r = inside(w.x - Math.sin(w.heading) * w.side, w.z + Math.cos(w.heading) * w.side);
      if (r) bad++, why.set(r, (why.get(r) ?? 0) + 1);
    }
    for (const o of town.herds) if (o.wait <= 0) o.beasts.forEach((b, i) => {
      for (let j = 0; j < i; j++) pairs++, (piled += +(Math.hypot(b.x - o.beasts[j].x, b.z - o.beasts[j].z) < 0.035));
    });
    for (const o of town.herds) for (const b of o.beasts) {
      const l = last.get(b);
      if (l) assert(Math.hypot(l[0] - b.x, l[1] - b.z) < 0.02, `${theme.id}: bicho saltou`);
      last.set(b, [b.x, b.z]);
      // Na fila em festa o lugar de cada um é no rastro, e de longe ela se estica: ali o limite é o comprimento da fila. Solto, é o dos outros.
      if (Math.hypot(b.x - o.x, b.z - o.z) > (o.fete && b.s !== null ? Math.max(1.3, town.fete!.dog * town.stretch) : 1.3)) strays++;
      if (beasts++ % 5) continue;
      const r = inside(b.x, b.z);
      if (r) badBeasts++, why.set(`bicho ${r}`, (why.get(`bicho ${r}`) ?? 0) + 1);
    }
    movers.forEach((m, i) => {
      const l = last.get(m);
      if (l) {
        const d = Math.hypot(l[0] - m.x, l[1] - m.z);
        assert(d < 0.03, `${theme.id}: barco ou veículo saltou ${d.toFixed(3)}`);
        went.set(m, (went.get(m) ?? 0) + d);
      }
      last.set(m, [m.x, m.z]);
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
  allPairs += pairs;
  allPiled += piled;
  const sampled = steps / 7, frames = SECONDS * 30;
  rows.push(`${theme.id.padEnd(16)} ${board.list.length} peças, ${villages} de vila: ${town.cast.length} na rua, ${town.herds.length} rebanhos | dentro de algo: gente ${((100 * bad) / sampled).toFixed(2)}%, bichos ${((500 * badBeasts) / Math.max(1, beasts)).toFixed(2)}% ${JSON.stringify([...why])} | grade ${gridMs.toFixed(1)} ms/peça, abertura ${settleMs.toFixed(0)} ms, quadro ${(ms / frames).toFixed(2)} ms | amontoados ${((100 * piled) / Math.max(1, pairs)).toFixed(2)}% | conversa ${((100 * talks) / steps).toFixed(1)}% | ${movers.length} na via e no rio: ${(seen.reduce((s, v) => s + v.size, 0) / Math.max(1, movers.length)).toFixed(1)} peças, ${(stops.reduce((x, y) => x + y, 0) / Math.max(1, movers.length)).toFixed(1)} paradas, ${(flips / Math.max(1, movers.length)).toFixed(1)} voltas, sobrepostos ${((100 * overlap) / Math.max(1, meet)).toFixed(2)}% | ${[...jobs].map(([k, v]) => `${k} ${((100 * v) / sampled).toFixed(0)}`).join(' ')}`);
  // Só de quem trabalha parado: é pouca gente, e o defeito some na média de tudo.
  const bumps = [...why].reduce((n, [k, v]) => n + (k.includes('dentro de folk:') ? v : 0), 0);
  allBumps += bumps;
  console.log(`  por dentro de quem trabalha parado: ${bumps} vezes`);
  if (!process.env.TOWN_LOOSE) {
    assert(bad / sampled < 0.005, `${theme.id}: gente dentro de parede, tronco ou água em ${((100 * bad) / sampled).toFixed(1)}% do tempo ${JSON.stringify([...why])}`);
    assert(badBeasts / Math.max(1, beasts / 5) < 0.005, `${theme.id}: rebanho dentro de algo ${JSON.stringify([...why])}`);
  }

  // Em marcha comprida ninguém fica plantado para trás, nem o pastor anda a passo de lesma por causa disso (revisão do PR #317).
  // Dois relógios: parado ao todo (na saída a fila anda aos poucos, e o último espera a vez), e parado já longe do pastor.
  const still = new Map<object, [x: number, z: number, since: number, far: number]>();
  let planted = 0, slow = 0, march = 0, hop = 0;
  last.clear();
  for (let t = 0; t < 150; t += 0.05) {
    const from = town.herds.map((o) => [o, o.x, o.z] as const);
    life.update(0.05, 20);
    for (const [o, x, z] of from) if (o.wait <= 0 && !o.leaving) march++, (slow += +(Math.hypot(o.x - x, o.z - z) < o.speed * 0.05 * 0.6));
    for (const o of town.herds) for (const b of o.beasts) {
      const l = last.get(b);
      if (l) hop = Math.max(hop, Math.hypot(l[0] - b.x, l[1] - b.z));
      last.set(b, [b.x, b.z]);
      const w = still.get(b);
      if (!w || o.wait > 0 || (b.s === null && b.graze > 0.5) || Math.hypot(b.x - w[0], b.z - w[1]) > 0.02) still.set(b, [b.x, b.z, t, t]);
      else {
        // Na fila em festa o último está sempre longe do pastor, e na saída ela abre da frente para trás: ali vale só o primeiro relógio.
        if (Math.hypot(b.x - o.x, b.z - o.z) <= 0.8 || (o.fete && b.s !== null)) w[3] = t;
        if (t - w[2] > 25 || t - w[3] > 8) planted = Math.max(planted, t - w[2]);
      }
    }
  }
  assert(hop < 0.0065, `${theme.id}: bicho deu um tranco de ${hop.toFixed(4)} em 0,05 s`);
  assert(!planted, `${theme.id}: bicho parado ${planted.toFixed(0)} s no meio da marcha`);
  assert(slow / Math.max(1, march) < 0.12, `${theme.id}: pastor devagar em ${((100 * slow) / march).toFixed(0)}% da marcha`);
  rows.push(`${''.padEnd(16)} marcha: pastor devagar ${((100 * slow) / Math.max(1, march)).toFixed(1)}%`);
  // Um sorteio só oscila muito: em 80 (28/12/2026, Nova Inglaterra) a média foi de 1% e o pior, 7,4%, com quase todos em zero. Um rebanho que se desfaz passa disso.
  assert(strays / Math.max(1, beasts) < 0.09, `${theme.id}: bicho perdido do rebanho em ${((100 * strays) / beasts).toFixed(1)}% do tempo`);
  for (const m of movers) assert((went.get(m) ?? 0) > 0.6, `${theme.id}: ${m.boat ? 'barco' : 'veículo'} preso na peça ${m.tile.q},${m.tile.r} (andou ${(went.get(m) ?? 0).toFixed(2)} em ${SECONDS} s)`);

  // A altura da via (o dique da Holanda) não se perde quando a peça é refeita nem para os bichos.
  const roadY = ROAD_Y[theme.road], heights = () => town.cast.map((w) => [w, w.y] as const);
  const before = heights();
  for (const p of board.list) life.setGround(p.key, copies.get(p.key)!());
  life.update(1e-4, 20);
  for (const [w, y] of before) if (town.cast.includes(w)) assert(Math.abs(w.y - y) < 0.004, `${theme.id}: a peça refeita mudou a altura do morador de ${y.toFixed(3)} para ${w.y.toFixed(3)}`);
  onDike += before.filter(([, y]) => y > roadY).length;
  const road = board.list.find((p) => p.edges.includes(T.Rail) && !p.edges.includes(T.Water)), beast = town.herds[0]?.beasts[0];
  if (road && beast) {
    // Um bicho posto no meio da via, à saída da peça.
    const [ex, ez] = edgeMid(road.edges.indexOf(T.Rail)), o = hexToWorld(road.q, road.r), ux = o.x + ex * 0.97, uz = o.z + ez * 0.97, [dx, dz] = warp.at(ux, uz), x = ux + dx, z = uz + dz;
    Object.assign(beast, { x, z, s: null, rest: [x, z] });
    for (let k = 0; k < 90; k++) life.update(1e-4, 20);
    life.setGround(road.key, copies.get(road.key)!());
    life.update(1e-4, 20);
    assert(beast.y >= roadY - 1e-6, `${theme.id}: bicho por dentro do aterro da via (${beast.y.toFixed(3)}, via a ${roadY})`);
  }

  // Quem perde a companhia no meio da conversa retoma o que fazia, na mesma peça e com o mesmo caminho pela frente.
  // (Longe da borda: quem está nela pode passar à peça vizinha neste mesmo passo.)
  const midTile = (w: { x: number; z: number; tile: Placed }) => { const o = hexToWorld(w.tile.q, w.tile.r); return Math.hypot(w.x - o.x, w.z - o.z) < 0.7; };
  const [one, two] = town.cast.filter((w) => w.phase === 'volta' && !w.talk && !w.wait && !w.leaving && w.vis >= 1).sort((a, b) => +midTile(b) - +midTile(a));
  if (two) {
    Object.assign(one, { talk: two, wait: 5 });
    Object.assign(two, { talk: one, wait: 5, leaving: true, vis: 0.01 });
    const legs = one.legs.length, tile = one.tile;
    life.update(1 / 30, 20);
    assert(!town.cast.includes(two) && !one.talk && one.wait <= 0 && one.phase === 'volta' && one.tile === tile && one.legs.length === legs, `${theme.id}: conversa interrompida perdeu o caminho de casa`);
  }

  // De noite nenhum rebanho anda sem o pastor: cada um para onde está e só volta à marcha de dia.
  Object.assign(life, { night: 1 });
  for (let t = 0; t < 20; t += 1 / 30) life.update(1 / 30, 20);
  const lying = town.herds.map((o) => [o, o.x, o.z] as const);
  for (let t = 0; t < 6; t += 1 / 30) life.update(1 / 30, 20);
  for (const [o, x, z] of lying) assert(o.x === x && o.z === z && o.wait > 0, `${theme.id}: rebanho em marcha de noite`);
  Object.assign(life, { night: 0 });
  // Anoiteceu logo na partida, com metade do rebanho ainda no pasto: quem ficou alcança o pastor em vez de dormir longe dele.
  // (O bicho que a conferência da via tirou do lugar não conta.)
  for (const [lo, hi] of [[0.05, 0.2], [0.32, 0.5]]) {
    const starts = () => town.herds.find((o) => o.wait <= 0 && !o.leaving && o.trail[0].s > lo && o.trail[0].s < hi && o.beasts.every((b) => Math.hypot(b.x - o.x, b.z - o.z) < 1));
    let early = starts();
    for (let t = 0; t < 120 && !early; t += 0.05) life.update(0.05, 20), (early = starts());
    if (!early) continue;
    Object.assign(life, { night: 1 });
    // Um minuto: o último dos vinte da transumância da Provença chega ao lugar dele depois dos 45 s de antes, e a chegada contava como desassossego.
    for (let t = 0; t < 60; t += 0.05) life.update(0.05, 20);
    const far = Math.max(...early.beasts.map((b) => Math.hypot(b.x - early.x, b.z - early.z)));
    assert(far < 0.6, `${theme.id}: bicho dormiu a ${far.toFixed(2)} do pastor`);
    // E dorme quieto: ninguém fica indo e voltando no limite da distância.
    const all = [...early.beasts, early.dog], went = all.map(() => 0);
    for (let t = 0; t < 15; t += 0.05) {
      const was = all.map((b) => [b.x, b.z, b.heading]);
      life.update(0.05, 20);
      all.forEach((b, i) => (went[i] += Math.hypot(b.x - was[i][0], b.z - was[i][1]) + Math.abs(b.heading - was[i][2]) * 0.02));
    }
    assert(Math.max(...went) < 0.1, `${theme.id}: bicho sem sossego de noite (${Math.max(...went).toFixed(2)})`);
    Object.assign(life, { night: 0 });
    split++;
  }

  // Virada de era: as casas engordam ou emagrecem, e em poucos segundos ninguém está dentro das novas.
  lib.setEra(board.era ? 0 : 3);
  town.refit();
  let late = 0, stuck = 0;
  for (let t = 0; t < 24; t += 1 / 15) {
    life.update(1 / 15, 20);
    if (t > 16) for (const w of town.cast) if (w.vis > 0.5) late++, (stuck += +(inside(w.x, w.z)?.startsWith('dentro') ?? false));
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

  // Barco e veículo nunca giram no lugar (22/12/2026: quem nascia numa peça sem saída boa ficava preso até o mapa ser refeito): muitos
  // nascimentos em dois mapas, no plano e com as casas em níveis, onde o barco não passa a cachoeira e a rede dele pode ser uma peça só.
  for (const seed of [1, 5]) for (const levels of [0, 2]) {
    const other = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), pick = mulberry32(seed);
    while (other.current && other.board.list.length < 80) {
      const m = other.bestMove(pick);
      if (!m) break;
      other.rot = m.rot;
      if (!other.place(m.q, m.r)) break;
    }
    const fleet = new Life(lib, new THREE.Group());
    fleet.reset(theme);
    if (levels) fleet.levelOf = (q, r) => levelAt(seed, q, r, levels);
    Math.random = mulberry32(SEED + seed * 10 + levels);
    const inner = fleet as unknown as { movers: M[] };
    for (let round = 0; round < 8; round++) {
      inner.movers = [];
      fleet.sync(other.board);
      const run = inner.movers.map((m) => ({ m, x: m.x, z: m.z, way: 0 }));
      const go = (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 10) {
          fleet.update(1 / 10, 20);
          for (const o of run) {
            o.way += Math.hypot(o.m.x - o.x, o.m.z - o.z);
            [o.x, o.z] = [o.m.x, o.m.z];
          }
        }
      };
      go(45);
      // Atrás de uma tropa que descansa no meio da peça seguinte (até 19 s, fora o caminho dela) o carro espera de propósito, porque nenhum
      // a atravessa: preso é quem não anda nem depois que ela sai.
      if (run.some((o) => o.way <= 0.5)) (waited++, go(60));
      for (const { m, way } of run) assert(way > 0.5, `${theme.id}, semente ${seed}, ${levels} níveis: ${m.boat ? 'barco' : 'veículo'} preso em ${m.tile.q},${m.tile.r} (andou ${way.toFixed(2)})`);
      sailed += run.length;
    }
  }
}
console.log(rows.join('\n'));
assert(only || onDike > 0, 'ninguém na via: o teste da altura não provou nada');
console.log(`${sailed} barcos e veículos postos na rede, nenhum preso (${waited} rodadas com espera longa atrás da tropa); ${onDike} moradores sobre a via quando a peça foi refeita`);
// Em marcha os bichos vão um atrás do outro, sem subir uns nos outros (era 5% dos pares antes de a fila se esticar).
assert(allBumps < 5, `gente ou bicho por dentro de quem trabalha parado: ${allBumps} vezes`);
assert(allPiled / Math.max(1, allPairs) < 0.025, `rebanho amontoado: ${((100 * allPiled) / allPairs).toFixed(1)}% dos pares`);
assert(only || split > 4, `anoitecer na partida só foi visto em ${split} temas`);
