// A ferrovia que chega (`Theme.railway`, `core/railway.ts` e a parte dela no `tileBuilder` e no `Life`), em Node, sem GPU: que redes viram
// trilho, conferido por um oráculo próprio; trilho que não volta a ser estrada enquanto a partida cresce; a prévia da peça igual à peça posta;
// o resto da peça igual com estrada e com trilho; e, no mapa, o trem só na linha pronta, sobre ela, com a carroça e a tropa fora dali.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES, type Board, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, edgeMid, hkey, unkey, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { newLine, railway, railwayAt } from '../src/core/railway';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { TRAINS } from '../src/render/kits/trens';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { synBase } from '../src/render/pieceSig';
import { buildTile, railCurve } from '../src/render/tileBuilder';
import { groundOf } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

const themes = THEMES.filter((t) => t.railway);
assert.deepEqual(themes.map((t) => t.id).sort(), ['brasil', 'novainglaterra', 'provenca'], 'os temas com ferrovia');

/** Oráculo: junta as peças por estrada encostada, par a par, até nada mudar (nada do código do jogo). */
function networks(list: readonly Placed[]) {
  const roads = list.filter((p) => p.edges.includes(T.Rail)), label = roads.map((_, i) => i);
  for (let moved = true; moved; ) {
    moved = false;
    roads.forEach((a, i) => roads.forEach((b, j) => {
      const e = DIRS.findIndex(([dq, dr]) => a.q + dq === b.q && a.r + dr === b.r);
      if (e < 0 || a.edges[e] !== T.Rail || b.edges[(e + 3) % 6] !== T.Rail || label[i] <= label[j]) return;
      label[i] = label[j];
      moved = true;
    }));
  }
  return { roads, label };
}
function oracle(list: readonly Placed[], era: number, from: number, min: readonly number[]): Set<number> {
  const { roads, label } = networks(list);
  if (era < from) return new Set();
  const need = era - from >= min.length ? min[min.length - 1] : min[era - from];
  return new Set(roads.filter((_, i) => label.filter((l) => l === label[i]).length >= need).map((p) => p.key));
}

/** Partida do melhor lance, com preferência por emendar estrada, para as redes crescerem. */
function play(seed: number, tiles: number, rules: object, step?: (board: Board, last: Placed) => void): Board {
  const rand = mulberry32(seed), g = new Game(seed, { ...DEFAULT_RULES, ...rules, ...modeRules(modeById('zen')!, seed) }, []);
  for (let n = 0; n < tiles; n++) {
    let best = g.bestMove(rand);
    if (!best) break;
    if (g.current!.edges.includes(T.Rail)) {
      let top = 0;
      for (const cell of g.board.frontier) for (let rot = 0; rot < 6; rot++) {
        const [q, r] = unkey(cell), edges = g.current!.edges.map((_, i, a) => a[(i - rot + 6) % 6]);
        if (!g.board.check(q, r, edges).valid) continue;
        const joins = DIRS.filter(([dq, dr], i) => edges[i] === T.Rail && g.board.get(q + dq, r + dr)?.edges[(i + 3) % 6] === T.Rail).length;
        if (joins > top) (top = joins), (best = { ...best, q, r, rot });
      }
    }
    g.rot = best.rot;
    const res = g.place(best.q, best.r);
    if (!res) break;
    step?.(g.board, res.placed);
  }
  return g.board;
}

let railed = 0, steps = 0, previews = 0, lines = 0;
for (const seed of [2, 5, 9]) {
  const theme = themes[seed % themes.length], { era, min } = theme.railway!;
  let was = new Set<number>(), way = railway([], 0, { era, min });
  const board = play(seed, 110, theme.rules, (b, p) => {
    // Na prévia vale a era de antes da jogada, a mesma com que o fantasma foi desenhado.
    const guess = railwayAt(way, p.q, p.r, p.edges), need = way.need;
    way = railway(b.list, b.era, { era, min });
    const now = new Set(way.order.keys());
    assert.deepEqual([...now].sort(), [...oracle(b.list, b.era, era, min)].sort(), `semente ${seed}, peça ${b.list.length}: as peças de trilho`);
    for (const key of was) assert(now.has(key), 'trilho voltou a ser estrada');
    if (need === way.need && p.edges.includes(T.Rail)) assert.equal(guess, now.has(p.key), 'a prévia não é a peça posta'), previews++;
    // A ordem da obra anda de vizinha em vizinha, a partir da cabeça da linha.
    for (const [key, d] of way.order) if (d) {
      const o = b.tiles.get(key)!;
      assert(DIRS.some(([dq, dr], i) => o.edges[i] === T.Rail && way.order.get(hkey(o.q + dq, o.r + dr)) === d - 1), 'peça assentada longe da linha');
    }
    // A linha nova (aviso e apito): a rede de trilho em que nenhuma peça o tinha antes desta jogada, mesmo que a peça posta já nasça com ele.
    const { roads, label } = networks(b.list), old = new Set(roads.flatMap((o, i) => (was.has(o.key) ? [label[i]] : [])));
    const born = roads.filter((o, i) => now.has(o.key) && !old.has(label[i])).map((o) => o.key);
    const queue = [...now].filter((key) => !was.has(key) && key !== p.key);
    const head = newLine(way, queue, new Set(), (key) => was.has(key) || key === p.key, p.key);
    if (head === undefined) assert(!born.some((key) => key !== p.key), 'uma linha nasceu sem aviso');
    else assert(born.includes(head) && way.order.get(head) === 0, 'aviso de linha que já existia'), lines++;
    // Quem já esperava na fila de uma jogada anterior foi avisado então.
    if (queue.length) assert.equal(newLine(way, queue, new Set(queue), () => false, p.key), undefined, 'a mesma linha avisada duas vezes');
    was = now;
    steps++;
  });
  const back = railway([...board.list].reverse(), board.era, { era, min });
  assert.deepEqual([...back.order].sort(), [...way.order].sort(), 'a ordem da lista mudou a ferrovia');
  railed += was.size;
}
assert(railed >= 12 && lines >= 3, `poucas peças de trilho para o teste valer (${railed}, ${lines} linhas)`);

// O resto da peça não muda quando o trilho chega: a mesma decoração no mesmo lugar, menos o portal, a casa do fim da linha e o desenho da parada
// (a da estrada dá lugar à plataforma, no mesmo ponto).
const lib = new Lib();
let same = 0;
for (const theme of themes) {
  lib.applyTheme(theme);
  for (const key of ['train:head', 'train:car', 'train:load', 'depot']) assert(lib.geo(key), `${theme.id}: falta ${key}`);
  for (let seed = 1; seed <= 40; seed++) {
    const r = mulberry32(seed * 77), a = Math.floor(r() * 6), b = (a + 2 + Math.floor(r() * 3)) % 6, land = [T.Meadow, T.Forest, T.Field, T.Village];
    const edges = Array.from({ length: 6 }, (_, i) => (i === a || (i === b && seed % 4) ? T.Rail : land[Math.floor(r() * 4)]));
    const opts = { detail: 1, houses: lib.houseMeta, tier: 2 }, road = buildTile(edges, seed, theme, opts), iron = buildTile(edges, seed, theme, { ...opts, railway: true });
    const rest = (t: typeof road) => t.decos.filter((d) => !/^(gate:|terminus|depot)/.test(d.key)).map((d) => [d.key.replace(/^station:epoca$/, 'station'), d.x, d.y, d.z, d.ry, d.s]);
    const ends = edges.flatMap((e, i) => (e === T.Rail ? [i] : [])), path = ends.length > 1 ? railCurve(edges, seed, ends[0], ends[1], false, 60) : Array.from({ length: 31 }, (_, i) => edgeMid(ends[0]).map((v) => (v * i) / 30));
    const nearRoad = (x: number, z: number, far: number) => path.some(([px, pz]) => Math.hypot(px - x, pz - z) < far);
    // O capim e a pedra solta da margem são da estrada de terra (`roadLook`) e saem com ela.
    const kept = new Set(rest(iron).map(String)), own = (d: unknown[]) => theme.roadLook?.kind === 'terra' && (d[0] === 'grass' || (d[0] === 'rock' && !!theme.roadLook.stones)) && !kept.has(String(d)) && nearRoad(Number(d[1]), Number(d[3]), d[0] === 'rock' ? 0.2 : 0.17);
    assert.deepEqual(rest(iron), rest(road).filter((d) => !own(d)), `${theme.id}, semente ${seed}: o trilho mexeu no resto da peça`);
    assert(iron.railway && !road.railway && !iron.decos.some((d) => /^(gate:|terminus)/.test(d.key)));
    assert.equal(iron.decos.filter((d) => d.key === 'depot').length, seed % 4 ? 0 : 1, 'a estação fica no fim da linha');
    same++;
  }
}

// No mapa: antes da ferrovia, carroça e tropa; com ela, trem na linha pronta e mais nada ali.
for (const theme of themes) {
  Math.random = mulberry32(31);
  lib.applyTheme(theme);
  const spec = TRAINS[theme.railway!.train], life = new Life(lib, new THREE.Group()), board = play(9, 110, theme.rules);
  lib.setEra(board.era);
  life.reset(theme);
  const way = railway(board.list, 9, theme.railway!), laid = new Set<number>();
  assert(way.order.size >= 3, `${theme.id}: a partida do teste não tem ferrovia`);
  life.onIron = (p) => laid.has(p.key);
  for (const p of board.list) {
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, synergies: synBase(p.synergies, p.rot), center: p.index === 0 });
    life.setGround(p.key, groundOf(b, p.def, p.rot, (key, side, sy) => lib.foot(key, side, sy), false, () => null, undefined));
  }
  const spots = (key: string) => {
    const pool = (life as unknown as { pools: Map<string, { mesh: THREE.InstancedMesh }> }).pools.get(key), m = new THREE.Matrix4();
    return pool ? Array.from({ length: pool.mesh.count }, (_, i) => (pool.mesh.getMatrixAt(i, m), { x: m.elements[12], z: m.elements[14], s: Math.hypot(m.elements[0], m.elements[2]) })) : [];
  };
  const on = (o: { x: number; z: number }) => { const [q, r] = worldToHex(o.x, o.z); return way.order.has(hkey(q, r)); };
  const run = (seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 1 / 30) life.update(1 / 30, 6), each?.(); };
  life.sync(board);
  run(3);
  assert.equal(spots('train:head').length, 0, 'trem sem ferrovia');
  assert(spots('vehicle:head').some(on), `${theme.id}: a estrada que vai virar trilho tem carroça`);
  // Só a cabeça de cada linha assentada: a carroça já sai, o trem ainda não entra.
  const lines = new Set([...way.order.keys()].map((k) => way.net.get(k))).size;
  for (const [key, d] of way.order) if (!d) laid.add(key);
  life.sync(board);
  run(3);
  assert.equal(spots('train:head').length, 0, `${theme.id}: trem antes de a linha ficar pronta`);
  for (const key of way.order.keys()) laid.add(key);
  life.sync(board);
  run(3);
  assert(!spots('vehicle:head').some(on), `${theme.id}: carroça em cima do trilho`);
  assert(!spots('drove:lead').some(on), `${theme.id}: tropa em cima do trilho`);
  const heads = spots('train:head');
  assert(heads.length >= lines, `${theme.id}: ${heads.length} trens em ${lines} linhas`);
  // Um minuto de marcha: o trem fica no trilho, não salta e leva os carros atrás.
  let last = heads, far = 0;
  run(60, () => {
    const now = spots('train:head');
    now.forEach((o, i) => {
      assert(on(o), `${theme.id}: trem fora da linha`);
      const d = Math.hypot(o.x - last[i].x, o.z - last[i].z);
      assert(d < 0.03, `${theme.id}: o trem saltou ${d.toFixed(3)}`);
      far += d;
    });
    last = now;
  });
  assert(far > 4, `${theme.id}: o trem quase não andou (${far.toFixed(1)})`);
  const cars = spots('train:car'), loads = spots('train:load');
  assert(cars.length === heads.length * (spec.cars.length - 1) && loads.length === heads.length, `${theme.id}: trem sem os carros`);
  for (const c of [...cars, ...loads]) assert(last.some((h) => Math.hypot(h.x - c.x, h.z - c.z) < spec.cars[spec.cars.length - 1] * c.s + 0.02), 'carro solto do trem');
}
console.log(`ok · ${steps} jogadas, ${railed} peças de trilho, ${previews} prévias, ${same} peças iguais fora da via, 3 trens em marcha`);
