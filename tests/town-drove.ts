// Fila de carga (tabuleiro vivo, leva 3: `Theme.drove` e a parte dela no `Life`), a tropa do Brasil, a caravana da Capadócia, o cortejo do Oriente ou as renas do
// Inverno, conforme o argumento, em Node, sem GPU: a fila sai inteira, uma por rede de
// estrada e no máximo três no mapa, cresce com a estrada, peça a peça; ninguém salta de lugar nem sai do mapa, o espaço entre as mulas se mantém, a fila fica na estrada
// (peça com trilha, sem passar da borda fechada) e longe das coisas; carro nenhum passa por cima de quem vai na frente; e sem o campo
// no tema nada disso existe.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { Board, DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { DROVE_PARTS } from '../src/render/kits/tropa';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { synBase } from '../src/render/pieceSig';
import { buildTile, ROAD_Y, waterReach } from '../src/render/tileBuilder';
import { groundOf, type WalkGround } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const SEED = Number(process.env.TOWN_SEED ?? 20261226);
Math.random = mulberry32(SEED);
const theme = THEMES.find((t) => t.drove && t.id === (process.argv[2] ?? 'brasil'))!, lib = new Lib(), TILES = Number(process.env.TOWN_TILES ?? 120), [lo, hi] = theme.drove!.beasts;
lib.applyTheme(theme);
// Fila nova pede parte nova em `scripts/test.mjs`: sem isto o tema dela ficava fora do teste em silêncio.
for (const t of THEMES) if (t.drove) assert(readFileSync('scripts/test.mjs', 'utf8').includes(`['town-drove', '${t.id}']`), `${t.id}: tem \`drove\` e não está nas partes de town-drove`);

// O cortejo do daimiô e a fila de renas passam por baixo da travessa do portal, no tamanho de perto: o vão é o ponto mais baixo dele no meio da
// estrada. O portal assenta em 0,004, e a fila, na altura da estrada.
if (theme.drove!.kind === 'daimio' || theme.drove!.kind === 'renas') {
  const gate = lib.geo('gate:0')!.attributes.position, over: number[] = [];
  for (let i = 0; i < gate.count; i += 3) {
    const at = [i, i + 1, i + 2], xs = at.map((k) => gate.getX(k)), low = Math.min(...at.map((k) => gate.getY(k)));
    if (Math.min(...xs) < 0.065 && Math.max(...xs) > -0.065) over.push(low + 0.004);
  }
  for (const part of DROVE_PARTS) {
    const g = lib.geo(`drove:${part}`)!;
    g.computeBoundingBox();
    const top = g.boundingBox!.max.y + ROAD_Y[theme.road];
    assert(top < Math.min(...over), `${part}: ${top.toFixed(3)} de altura, e o portal tem ${Math.min(...over).toFixed(3)} de vão`);
  }
}

/** Onde estão, e para onde apontam, as figuras de um lote neste quadro. */
const poses = (life: Life, key: string) => {
  const mesh = (life as unknown as { pools: Map<string, { mesh: THREE.InstancedMesh }> }).pools.get(key)!.mesh, m = new THREE.Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => (mesh.getMatrixAt(i, m), { x: m.elements[12], z: m.elements[14], heading: Math.atan2(m.elements[2], m.elements[0]), size: Math.hypot(m.elements[0], m.elements[1], m.elements[2]) }));
};
const seeds = (process.env.TOWN_SEEDS ?? '3,60,42').split(',').map(Number), bad = new Map<string, number>();
const beside = [0, 0], inside = [0, 0];
// Gente ao lado da fila, e quanta dela dentro de alguém da fila: de perto e de longe, em contas separadas.
const passers = [0, 0], trodden = [0, 0];
let samples = 0, trips = 0, full = 0, near = Infinity, crossed = 0, meets = 0, rubs = 0, tight = Infinity, facing = 0, brushed = 0;
// De perto e, por menos tempo, também de longe: a 26 as figuras são 1,66 vez maiores, e os espaços da fila também.
for (const [seed, cam, time] of [...seeds.map((s) => [s, 6, 400]), ...seeds.map((s) => [s, 26, 200])]) {
  const far = cam > 20 ? 1.66 : 1;
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
  const life = new Life(lib, new THREE.Group()), grounds = new Map<number, WalkGround>();
  lib.setEra(0);
  life.reset(theme);
  while (game.current && game.board.list.length < TILES) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game;
  lib.setEra(board.era);
  for (const p of board.list) {
    const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0));
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) });
    const g = groundOf(b, p.def, p.rot, (k, side) => lib.foot(k, side), false, () => waterReach(p.def.edges, p.def.seed, widths, p.def.special));
    grounds.set(p.key, g);
    life.setGround(p.key, g);
  }
  // O three sorteia um id por geometria: sem recomeçar aqui, qualquer kit novo mudava a cena medida.
  Math.random = mulberry32(SEED + seed * 100 + cam);
  life.sync(board);
  Object.assign(life.focus, { x: 0, z: 0, dist: far > 1 ? cam : 12 });
  life.town!.season = 1;
  life.town!.setHour('day');
  const local = (wx: number, wz: number) => {
    const [q, r] = worldToHex(wx, wz), p = board.tiles.get(hkey(q, r));
    if (!p) return null;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3, dx = wx - o.x, dz = wz - o.z;
    return { p, dx, dz, x: dx * Math.cos(a) + dz * Math.sin(a), z: dz * Math.cos(a) - dx * Math.sin(a) };
  };
  const list = () => [0, 1, 2, 3].map((i) => life.drovePos(i)).filter((o) => !!o);
  const last: { x: number; z: number }[][] = [], home: number[] = [];
  life.update(0.05, cam);
  const count = list().length;
  assert(count >= 1 && count <= 3, `semente ${seed}: ${count} tropas`);
  for (const o of list()) assert(o.at.length >= Math.min(lo, 5) + 2 && o.at.length <= hi + 2, `semente ${seed}: a fila nasceu com ${o.at.length}`), o.at.length >= lo + 2 && full++;
  const phase = new Map<object, string>();
  for (let t = 0; t < time; t += 0.05) {
    life.update(0.05, cam);
    // Dar passagem não encerra a visita: do destino só se chega em casa andando de volta.
    for (const w of life.town!.cast) {
      assert(phase.get(w) !== 'la' || w.phase !== 'casa', `semente ${seed}: gente que estava parada em (${w.x.toFixed(2)}, ${w.z.toFixed(2)}) sumiu sem voltar para casa`);
      phase.set(w, w.phase);
    }
    const all = list();
    assert.equal(all.length, count, 'uma tropa sumiu ou apareceu sozinha');
    for (const [i, o] of all.entries()) {
      if (home[i] !== o.key) trips++, (home[i] = o.key);
      for (const [k, f] of o.at.entries()) {
        const l = last[i]?.[k], at = local(f.x, f.z);
        if (l) assert(Math.hypot(l.x - f.x, l.z - f.z) < 0.02, `semente ${seed}: ${k} da tropa ${i} saltou ${Math.hypot(l.x - f.x, l.z - f.z).toFixed(3)}`);
        assert(at, `semente ${seed}: ${k} da tropa ${i} saiu do mapa`);
        assert(at.p.edges.includes(T.Rail), `semente ${seed}: ${k} da tropa ${i} saiu da estrada`);
        // Rente ao traço: na borda aberta ninguém passa da peça, e o meio do corpo fica na mão dele.
        for (let e = 0; e < 6; e++) if (at.p.edges[e] !== T.Rail) {
          const c = hexToWorld(DIRS[e][0], DIRS[e][1]), n = Math.hypot(c.x, c.z);
          assert((at.dx * c.x + at.dz * c.z) / n < 0.8, `semente ${seed}: ${k} da tropa ${i} na beira que não é estrada`);
        }
        if (k) {
          const b = o.at[k - 1], d = Math.hypot(b.x - f.x, b.z - f.z);
          assert(d < 0.2 * far, `semente ${seed}: buraco de ${d.toFixed(2)} na fila`);
        }
        samples++;
        const g = grounds.get(at.p.key)!;
        for (const d of g.things) {
          if (/^(gate|bridge|halt|station)/.test(d.key)) continue;
          const s = lib.foot(d.key);
          if (!s) continue;
          const dx = at.x - d.x, dz = at.z - d.z, c = Math.cos(d.ry), n = Math.sin(d.ry), lx = (dx * c - dz * n) / d.sx, lz = (dx * n + dz * c) / d.sz;
          if (lx > s[0] && lx < s[1] && lz > s[2] && lz < s[3]) bad.set(d.key, (bad.get(d.key) ?? 0) + 1);
        }
      }
      last[i] = o.at.map(({ x, z }) => ({ x, z }));
      // O que segue mede as cargas no tamanho de perto.
      // Na meia-volta a fila passa por ela mesma: quem vem e quem vai se cruzam sem que as cargas se toquem.
      if (far === 1) for (const [k, f] of o.at.entries()) for (let j = k + 3; j < o.at.length; j++) {
        const g = o.at[j], d = Math.hypot(g.x - f.x, g.z - f.z);
        if (Math.cos(g.heading - f.heading) < -0.8 && d < 0.12) meets++, (tight = Math.min(tight, d)), (rubs += +(d < 0.075));
      }
      // Carro que vem de frente passa ao lado: a junta de bois (0,034 do lado de lá) e a carga da mula (0,031) não se tocam. Na curva e na
      // meia-volta os rumos não se opõem direito, e o que vale é a distância entre os meios.
      if (far === 1) for (const c of life.cartList()) for (const f of o.at) {
        const dx = f.x - c.x, dz = f.z - c.z, along = Math.abs(dx * Math.cos(c.heading) + dz * Math.sin(c.heading)), side = Math.abs(dz * Math.cos(c.heading) - dx * Math.sin(c.heading));
        if (Math.cos(c.heading - f.heading) < -0.8 && along < 0.1 && side < 0.2) facing++, (brushed += +(Math.hypot(dx, dz) < 0.066));
      }
      // Carro que vem atrás, no mesmo sentido, não entra na fila.
      for (const c of life.cartList()) for (const f of o.at) if (Math.cos(c.heading - f.heading) > 0.8) {
        const d = Math.hypot(c.x - f.x, c.z - f.z);
        near = Math.min(near, d);
        if (d < 0.06 * far) crossed++;
      }
      // A gente sai da frente: ninguém da rua fica por dentro de quem vai na fila, nem do esquiador, que vem atrás da última rena.
      const tail = o.at[o.at.length - 1], body = theme.drove!.kind === 'renas' ? [...o.at, { ...tail, x: tail.x - Math.cos(tail.heading) * 0.077 * far, z: tail.z - Math.sin(tail.heading) * 0.077 * far }] : o.at;
      for (const w of life.town!.cast) {
        if (w.vis < 0.5 || w.phase === 'casa') continue;
        const x = w.x - Math.sin(w.heading) * w.side, z = w.z + Math.cos(w.heading) * w.side;
        let near = false, hit = false;
        for (const f of body) {
          const dx = x - f.x, dz = z - f.z, c = Math.cos(f.heading), s = Math.sin(f.heading), along = Math.abs(dx * c + dz * s), side = Math.abs(dz * c - dx * s);
          near ||= along < 0.07 * far && side < 0.12 * far;
          hit ||= along < 0.055 * far && side < 0.03 * far;
        }
        passers[+(far > 1)] += +near;
        trodden[+(far > 1)] += +hit;
      }
      // Corpo a corpo, com o tamanho da vez, lido dos lotes: junta de bois, carro e mula de trás de um lado, cada um da fila do outro.
      const bodies = [...poses(life, 'vehicle:head').map((c) => ({ ...c, from: -0.08, to: 0.11 })), ...poses(life, 'vehicle:car').map((c) => ({ ...c, from: -0.04, to: 0.04 }))];
      for (const f of o.at) for (const [i, same] of [true, false].entries()) {
        const close = bodies.filter((b) => Math.hypot(b.x - f.x, b.z - f.z) < 0.5 && (same ? Math.cos(b.heading - f.heading) > 0.8 : Math.cos(b.heading - f.heading) < -0.8));
        if (!close.length) continue;
        beside[i]++;
        const hit = close.some((b) => {
          for (let u = b.from * b.size; u <= b.to * b.size; u += 0.02) for (const v of [-0.04, 0, 0.04]) {
            if (Math.hypot(b.x + Math.cos(b.heading) * u - f.x - Math.cos(f.heading) * v * far, b.z + Math.sin(b.heading) * u - f.z - Math.sin(f.heading) * v * far) < 0.018 * (b.size + far)) return true;
          }
          return false;
        });
        inside[i] += +hit;
      }
    }
  }
}

// Peça a peça, como quem joga: a tropa nasce curta, na primeira estradinha, e cresce com ela, uma mula de cada vez e sem ninguém saltar;
// duas estradas que se juntam ficam com uma tropa só, e a que sobra some aos poucos. A 20 de distância as figuras são maiores, e a fila
// já nasce inteira. `step` põe uma peça e diz se pôs.
let shed = 0, longest = 0;
const grow = (name: string, board: Board, step: () => boolean, rest = 3): string[] => {
  const life = new Life(lib, new THREE.Group());
  lib.setEra(0);
  life.reset(theme);
  Object.assign(life.focus, { x: 0, z: 0, dist: 20 });
  // A rede de estrada pela conta do teste: peças ligadas borda a borda.
  const net = (key: number) => {
    const seen = new Set([key]);
    for (const k of seen) {
      const p = board.tiles.get(k)!;
      for (let e = 0; e < 6; e++) {
        const n = p.edges[e] === T.Rail ? board.tiles.get(hkey(p.q + DIRS[e][0], p.r + DIRS[e][1])) : null;
        if (n?.edges[(e + 3) % 6] === T.Rail) seen.add(n.key);
      }
    }
    return seen;
  };
  type Drove = { tile: { key: number }; drove: { at: { x: number; z: number }[]; vis: number; leaving: boolean } };
  const who = () => (life as unknown as { movers: Drove[] }).movers.filter((m) => m.drove);
  let was = new Map<Drove, { at: { x: number; z: number }[]; vis: number }>();
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) {
      life.update(0.05, 20);
      const now = new Map(who().map((m) => [m, { at: m.drove.at.map(({ x, z }) => ({ x, z })), vis: m.drove.vis }]));
      for (const [m, l] of was) if (!now.has(m)) assert(m.drove.leaving && l.vis < 0.1, `${name}: uma tropa sumiu de uma vez`), shed++;
      for (const [m, { at }] of now) {
        const l = was.get(m)?.at;
        if (!l) {
          assert(at.length >= Math.min(lo, net(m.tile.key).size * 2 + 1) + 2, `${name}: a fila nasceu com ${at.length}`);
          continue;
        }
        assert(at.length === l.length || at.length === l.length + 1, `${name}: a fila foi de ${l.length} para ${at.length}`);
        // Quem entra é a última mula: os da frente não mudam de lugar, e o arrieiro continua no fim.
        for (let k = 0; k < l.length; k++) {
          const b = k === l.length - 1 ? at[at.length - 1] : at[k];
          assert(Math.hypot(l[k].x - b.x, l[k].z - b.z) < 0.02, `${name}: ${k} da fila que cresce saltou ${Math.hypot(l[k].x - b.x, l[k].z - b.z).toFixed(3)}`);
        }
      }
      was = now;
    }
  };
  while (step()) {
    life.sync(board);
    const nets = who().filter((o) => !o.drove.leaving).map((o) => net(o.tile.key));
    assert(nets.every((n, i) => who().filter((o) => !o.drove.leaving).every((o, j) => i === j || !n.has(o.tile.key))), `${name}: duas tropas na mesma estrada`);
    run(rest);
  }
  run(240);
  return who().map((o) => {
    const tiles = net(o.tile.key).size, mules = o.drove.at.length - 2;
    assert(mules >= Math.min(lo, tiles * 2 + 1) && mules <= hi, `${name}: ${mules} bichos numa estrada de ${tiles} peças`);
    longest = Math.max(longest, mules);
    return `${mules} em ${tiles}`;
  });
};
const grown: string[] = [];
for (const seed of (process.env.TOWN_GROW ?? '3,24').split(',').map(Number)) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
  grown.push(...grow(`semente ${seed}`, game.board, () => {
    const m = game.current && game.board.list.length < 90 ? game.bestMove(rnd) : null;
    if (m) game.rot = m.rot;
    return !!m && !!game.place(m.q, m.r);
  }));
}
// Duas estradas retas de três peças, cada uma com a sua tropa, e por último a peça que as liga.
assert.equal(shed, 0, 'tropa a mais numa partida em que nenhuma estrada se juntou');
const board = new Board({ ...DEFAULT_RULES, ...theme.rules }), order = [0, 1, 2, 4, 5, 6, 3];
const one = grow('junção', board, () => {
  const q = order.shift();
  if (q !== undefined) board.place(q, 0, { edges: [T.Rail, T.Grass, T.Grass, T.Rail, T.Grass, T.Grass], seed: 100 + q } as Parameters<Board['place']>[2], 0);
  return q !== undefined;
}, 20);
assert(one.length === 1 && shed === 1, `duas estradas juntas ficaram com ${one.length} tropas, e ${shed} saíram`);
console.log(`${theme.id}, peça a peça (bichos em peças de estrada): ${grown.join(', ')}; na junção, ${one.join(', ')}`);
assert(longest >= lo, 'a tropa não cresceu com a estrada');

// A 60 quadros por segundo: a cada quadro em que a madrinha anda, a fila anda junto, no mesmo tanto. O mesmo vale para o que o boi puxa.
const smooth = (name: string, trains: () => { x: number; z: number }[][], step: () => void) => {
  let was = trains(), moved = 0, stuck = 0;
  for (let t = 0; t < 60; t += 1 / 60) {
    step();
    const now = trains();
    for (const [i, row] of now.entries()) {
      const go = (k: number) => Math.hypot(row[k].x - was[i][k].x, row[k].z - was[i][k].z), lead = go(0);
      if (lead > 5e-4 && row.length === was[i].length) for (let k = 1; k < row.length; k++) moved++, (stuck += +(go(k) < lead * 0.3 || go(k) > lead * 3));
    }
    was = now;
  }
  assert(moved > 5000 / (name === 'carro' ? 5 : 1), `${name}: só ${moved} passos medidos`);
  assert(stuck < moved * 0.02, `${name}: anda em degraus em ${((100 * stuck) / moved).toFixed(0)}% dos quadros`);
  return `${name} ${((100 * stuck) / moved).toFixed(1)}%`;
};
const road = new Board({ ...DEFAULT_RULES, ...theme.rules }), calm = new Life(lib, new THREE.Group());
calm.reset(theme);
Object.assign(calm.focus, { x: 0, z: 0, dist: 4 });
for (let q = 0; q < 6; q++) road.place(q, 0, { edges: [T.Rail, T.Grass, T.Grass, T.Rail, T.Grass, T.Grass], seed: 200 + q } as Parameters<Board['place']>[2], 0);
calm.sync(road);
const tick = () => calm.update(1 / 60, 4), spots = (key: string) => {
  const mesh = (calm as unknown as { pools: Map<string, { mesh: THREE.InstancedMesh }> }).pools.get(key)!.mesh, m = new THREE.Matrix4(), v = new THREE.Vector3();
  return Array.from({ length: mesh.count }, (_, i) => (mesh.getMatrixAt(i, m), v.setFromMatrixPosition(m), { x: v.x, z: v.z }));
};
tick();
console.log(`em degraus: ${smooth('tropa', () => [calm.drovePos(0)!.at.map(({ x, z }) => ({ x, z }))], tick)}, ${smooth('carro', () => { const cars = spots('vehicle:car'); return spots('vehicle:head').map((h, i) => [h, cars[i]]); }, tick)}`);

const hits = [...bad.values()].reduce((a, b) => a + b, 0);
console.log(`tropa: ${full} filas inteiras, ${trips} peças percorridas; carro a ${near.toFixed(3)} da fila, ${crossed} quadros por cima; ${((100 * hits) / samples).toFixed(2)}% das ${samples} figuras sobre algo: ${[...bad].sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e.join(' ')).join(', ')}`);
const amid = passers.map((n, i) => (100 * trodden[i]) / Math.max(1, n));
console.log(`gente ao lado da fila, de perto e de longe: ${amid[0].toFixed(1)}% de ${passers[0]} e ${amid[1].toFixed(1)}% de ${passers[1]} por dentro dela`);
const share = (i: number) => (100 * inside[i]) / Math.max(1, beside[i]);
console.log(`corpo a corpo, de perto e de longe: no mesmo sentido ${share(0).toFixed(1)}% de ${beside[0]}, de frente ${share(1).toFixed(1)}% de ${beside[1]}`);
console.log(`carro de frente: ${facing} encontros, ${brushed} encostando`);
console.log(`meia-volta: ${meets} encontros, ${rubs} com as cargas se tocando, o mais perto a ${tight.toFixed(3)}`);
assert(facing > 500 && brushed < facing * 0.02, 'o carro que vem de frente encosta na tropa');
assert(beside[0] > 500 && share(0) < 2, 'carro e tropa no mesmo sentido, um dentro do outro');
assert(beside[1] > 500 && share(1) < 2, 'carro e tropa que se cruzam, um dentro do outro');
// Sem `makeWay`, eram 31% no Brasil e 26% no Oriente. Em 12 sorteios no Oriente (28/12/2026), com e sem mudança no jogo, a medida vai de 2,7 a 12,4%.
assert(passers[0] > 1000 && amid[0] < 14, 'a gente atravessa a fila');
// De longe a gente é maior e a rua, a mesma: em 33 sorteios, com e sem mudança no jogo, a medida vai
// de 3,2 a 11,6%, e sem `makeWay` de 22 a 38%. O limite era 8, e passar dependia do sorteio.
assert(passers[1] > 1000 && amid[1] < 14, 'de longe, a gente atravessa a fila');
assert(meets > 500 && rubs === 0, 'as cargas se tocam quando a fila passa por ela mesma');
assert(full > 0 && trips > 12, 'a tropa quase não anda');
assert(hits / samples < 0.01, 'tropa dentro das coisas');
assert.equal(crossed, 0, 'carro por cima da tropa');
for (const other of THEMES.filter((t) => !t.drove)) {
  lib.applyTheme(other);
  assert(!lib.geo('drove:lead'), `${other.id}: tropa sem pedir`);
}
