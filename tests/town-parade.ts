// Cortejo (tabuleiro vivo, leva 3: `parade.ts` e a parte dele no `Life`), em Node, sem GPU: a barca sai do templo, chega à margem e volta;
// ninguém da fila pisa na água nem dentro de casa (com a água e a pegada dos kits medidas por este teste), ninguém salta de lugar nem, crescido pela câmera longe, sai do mapa, a barca
// fica sobre quem a carrega; de noite e na chuva o cortejo se recolhe; e sem o campo no tema nada disso existe.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { hexToWorld, hkey, worldToHex } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { FILE, type Parade } from '../src/render/parade';
import { synBase } from '../src/render/pieceSig';
import { buildTile, waterReach } from '../src/render/tileBuilder';
import { groundOf, type WalkGround } from '../src/render/walkGrid';
import { THEMES } from '../src/themes/themes';

Math.random = mulberry32(Number(process.env.TOWN_SEED ?? 20261225));
const theme = THEMES.find((t) => t.parade)!, lib = new Lib(), TILES = Number(process.env.TOWN_TILES ?? 100);
lib.applyTheme(theme);

function setup(seed: number) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('zen'), seed) }, []), rnd = mulberry32(seed + 5);
  while (game.current && game.board.list.length < TILES) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
  }
  const { board } = game, life = new Life(lib, new THREE.Group()), grounds = new Map<number, WalkGround>(), reach = new Map<number, (x: number, z: number) => number>();
  lib.setEra(board.era);
  life.reset(theme);
  for (const p of board.list) {
    const widths = p.def.edges.map((t) => (t === T.Water ? 0.19 : 0));
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 1, houses: lib.houseMeta, continuous: true, center: p.index === 0, eraMark: p.eraMark, widths, synergies: synBase(p.synergies, p.rot) });
    const water = () => waterReach(p.def.edges, p.def.seed, widths, p.def.special);
    if (p.edges.includes(T.Water)) reach.set(p.key, water()!);
    const g = groundOf(b, p.def, p.rot, (k, side, sy) => lib.foot(k, side, sy), false, water), k = theme.centerScale ?? 1;
    if (p.index === 0) g.extra = () => [{ key: `center:${board.era}`, x: 0, z: 0, ry: 0, sx: k, sz: k }];
    grounds.set(p.key, g);
    life.setGround(p.key, g);
  }
  life.sync(board);
  let x = 0, z = 0;
  for (const p of board.list) (x += hexToWorld(p.q, p.r).x / board.list.length), (z += hexToWorld(p.q, p.r).z / board.list.length);
  Object.assign(life.focus, { x, z, dist: 12 });
  life.town!.season = 1;
  life.town!.setHour('day');
  const local = (wx: number, wz: number) => {
    const [q, r] = worldToHex(wx, wz), p = board.tiles.get(hkey(q, r));
    if (!p) return null;
    const o = hexToWorld(q, r), a = (p.rot * Math.PI) / 3, dx = wx - o.x, dz = wz - o.z;
    return { p, x: dx * Math.cos(a) + dz * Math.sin(a), z: dz * Math.cos(a) - dx * Math.sin(a) };
  };
  /** O que há debaixo do ponto: a água, ou a coisa em que ele entra. */
  const under = (wx: number, wz: number): string | null => {
    const at = local(wx, wz);
    if (!at) return 'fora do mapa';
    if ((reach.get(at.p.key)?.(at.x, at.z) ?? 1) < 0.02) return 'agua';
    const g = grounds.get(at.p.key)!;
    for (const d of g.extra ? [...g.things, ...g.extra()] : g.things) {
      if (d.key.startsWith('gate:')) continue;
      const f = lib.foot(d.key);
      if (!f) continue;
      const dx = at.x - d.x, dz = at.z - d.z, c = Math.cos(d.ry), s = Math.sin(d.ry), lx = (dx * c - dz * s) / d.sx, lz = (dx * s + dz * c) / d.sz;
      if (lx > f[0] && lx < f[1] && lz > f[2] && lz < f[3]) return d.key;
    }
    return null;
  };
  return { board, life, under, reach, local, grounds };
}
/** Onde cada figura foi desenhada: [kit, x, z, escala]. */
const drawn = (life: Life) => ['parade:barca', 'folk:estandarte', 'folk:sacerdote', 'folk:carregador', 'folk:oferenda'].flatMap((key) => {
  const m = (life as unknown as { pools: Map<string, { mesh: THREE.InstancedMesh }> }).pools.get(key)?.mesh, a = m?.instanceMatrix.array;
  return Array.from({ length: m?.count ?? 0 }, (_, i) => ({ key, i, x: a![i * 16 + 12], z: a![i * 16 + 14], k: Math.hypot(a![i * 16], a![i * 16 + 2]) }));
});

let walks = 0, arrived = 0, back = 0, samples = 0, watched = 0;
const bad = new Map<string, number>(), seeds = (process.env.TOWN_SEEDS ?? '42,7,5').split(',').map(Number);
for (const seed of seeds) {
  const { life, under, local, reach } = setup(seed);
  let was: Parade | null = null, last = new Map<string, { x: number; z: number; k: number }>(), rest = 0, phase = '';
  for (let t = 0; t < 420; t += 0.05) {
    life.update(0.05, 6);
    const o = life.parade!.now;
    if (o !== was) {
      if (o) walks++;
      else back++;
      last = new Map();
      was = o;
      if (o) {
        const end = o.path[o.path.length - 1], at = local(end.x, end.z)!, e = reach.get(at.p.key)?.(at.x, at.z) ?? 9;
        assert(e > 0.05 && e < 0.25, `semente ${seed}: o caminho não acaba na margem (${e.toFixed(2)})`);
      }
    }
    if (!o) {
      rest += 0.05;
      continue;
    }
    if (o.phase === 'margem' && phase !== 'margem') arrived++;
    phase = o.phase;
    watched = Math.max(watched, life.town!.cast.filter((w) => w.gaze && w.vis > 0.5).length);
    const now = drawn(life), bearers = now.filter((d) => d.key === 'folk:carregador' && d.k > 1e-3), barque = now.find((d) => d.key === 'parade:barca')!;
    if (bearers.length === 8 && barque.k > 0.99) {
      const mx = bearers.reduce((a, d) => a + d.x / 8, 0), mz = bearers.reduce((a, d) => a + d.z / 8, 0);
      assert(Math.hypot(mx - barque.x, mz - barque.z) < 1e-3, 'a barca saiu de cima dos carregadores');
    }
    for (const d of now) {
      const id = d.key + d.i, l = last.get(id);
      if (l && l.k > 0.01 && d.k > 0.01) assert(Math.hypot(l.x - d.x, l.z - d.z) < 0.02, `semente ${seed}: ${id} saltou ${Math.hypot(l.x - d.x, l.z - d.z).toFixed(3)}`);
      last.set(id, d);
      if (d.k < 0.9) continue;
      samples++;
      const what = under(d.x, d.z);
      if (what) bad.set(`${d.key.slice(5)} em ${what}`, (bad.get(`${d.key.slice(5)} em ${what}`) ?? 0) + 1);
    }
  }
  console.log(`semente ${seed}: ${rest.toFixed(0)} s sem cortejo de 420`);
}
const hits = [...bad.values()].reduce((a, b) => a + b, 0);
console.log(`cortejo: ${walks} saídas, ${arrived} chegadas ao rio, ${back} voltas ao templo, até ${watched} pessoas olhando; ${((100 * hits) / samples).toFixed(2)}% das ${samples} figuras sobre algo: ${[...bad].sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e.join(' ')).join(', ')}`);
assert(walks >= seeds.length && arrived >= seeds.length && back > 0, 'o cortejo quase não saiu');
assert(watched >= 3, 'ninguém para para ver o cortejo');
assert(hits / samples < 0.01, 'gente do cortejo dentro das coisas');
const off = [...bad].filter(([k]) => k.endsWith('fora do mapa')).map((e) => e.join(' '));
assert(!off.length, `gente do cortejo fora do mapa: ${off.join(', ')}`);

// Com a câmera longe a fila cresce junto e o varal abre a curva: desenhada pelo `Life`, em nenhum ponto de nenhum caminho alguém passa da beira.
{
  let ways = 0, off = 0, small = 0, top = 0;
  for (const seed of [42, 12]) {
    const { board, life } = setup(seed), pr = life.parade!, raw = pr as unknown as { launch(f: Life['focus']): void };
    for (let n = 0; n < 20; n++) {
      pr.now = null;
      for (let t = 0; t < 60 && !pr.now; t++) raw.launch(life.focus), life.town!.update(0.001, life.focus.x, life.focus.z, 12, true);
      if (!pr.now) continue;
      const o: Parade = pr.now, total = o.cum[o.cum.length - 1];
      ways++;
      let far = 0;
      for (const dist of [14, 34]) for (o.s = 0; o.s <= total; o.s += 0.015) {
        life.update(0, dist);
        assert.equal(pr.now, o, 'o cortejo sumiu com o relógio parado');
        for (const d of drawn(life)) if (d.k > 0.01) (far = Math.max(far, d.k)), (off += +!board.tiles.has(hkey(...worldToHex(d.x, d.z))));
      }
      top = Math.max(top, far);
      small += +(far < 1.5);
    }
  }
  console.log(`de longe: ${ways} caminhos, ${off} figuras fora do mapa, a maior ${top.toFixed(2)} vezes a de perto, ${small} em que a fila quase não cresce`);
  assert(ways > 25 && !off, 'gente do cortejo fora do mapa com a câmera longe');
  assert(top > 3 && small < ways / 3, 'de longe a fila quase não cresce');
}

// Noite e chuva: quem está no caminho volta, e nenhum outro sai enquanto durar.
for (const why of ['noite', 'chuva']) {
  const { life } = setup(seeds[0]);
  for (let t = 0; t < 60 || !life.parade!.now || life.parade!.now.s < 1; t += 0.1) {
    assert(t < 400, 'nenhum cortejo para recolher');
    life.update(0.1, 6);
  }
  if (why === 'noite') life.night = 1;
  else life.wet = () => 1;
  for (let t = 0; t < 1; t += 0.1) life.update(0.1, 6);
  assert.equal(life.parade!.now?.phase, 'volta', `${why}: o cortejo não se recolheu`);
  for (let t = 0; t < 200 && life.parade!.now; t += 0.1) life.update(0.1, 6);
  assert.equal(life.parade!.now, null, `${why}: o cortejo não chegou ao templo`);
  if (why === 'noite') for (let t = 0; t < 120; t += 0.1) life.update(0.1, 6), assert.equal(life.parade!.now, null, 'saiu cortejo de noite');
}
// O mapa muda com o cortejo na rua. O desfazer traz as peças em folha: ele segue pelo mesmo caminho, e só some se uma peça do caminho saiu.
{
  Math.random = mulberry32(42);
  const { life, grounds, local } = setup(42), go = (s: number) => {
    for (let t = 0; t < s; t += 0.1) life.update(0.1, 6);
  };
  while (!life.parade!.now || life.parade!.now.s < 1.4) go(0.5);
  const o = life.parade!.now!, { board } = setup(42);
  life.sync(board);
  assert(!o.leaving && o.path.every(({ p }) => board.tiles.get(p.key) === p), 'desfazer uma jogada longe apagou o cortejo');
  // Algo novo ao lado do caminho: a fila afina ali, aos poucos. No meio dele (virada de era, que só avisa que tudo mudou): o cortejo some.
  // Num trecho largo: onde a fila já vai apertada entre outras coisas, a pedra quase não muda a medida.
  const wide = (i: number) => o.path.slice(Math.max(0, i - 4), i + 5).every((m) => m.fit > 0.95);
  const ahead = o.path.find((m, i) => o.cum[i] > 2 && wide(i) && Math.hypot(...m.at) < 0.6)!, g = grounds.get(ahead.p.key)!, k = o.path.indexOf(ahead);
  const next = o.path[k + 1], l = Math.hypot(next.at[0] - ahead.at[0], next.at[1] - ahead.at[1]), put = (side: number) => {
    const x = ahead.at[0] - ((next.at[1] - ahead.at[1]) / l) * side, z = ahead.at[1] + ((next.at[0] - ahead.at[0]) / l) * side;
    return { key: 'rock', x, z, ry: 0, sx: 1, sz: 1 };
  };
  assert(local(ahead.x, ahead.z)!.p.key === ahead.p.key);
  const things = [...g.things];
  // Ao lado de verdade: a 0,1 a pedra encostava no meio da via em alguns mapas, e aí o certo é o cortejo sair.
  g.things.push(put(0.13));
  life.setGround(ahead.p.key, g);
  go(0.3);
  assert(ahead.fit < 0.85 && ahead.room > ahead.fit + 0.05 && !o.leaving, `a pedra ao lado não afinou a fila (${ahead.fit.toFixed(2)}, ${ahead.room.toFixed(2)})`);
  go(4);
  assert(Math.abs(ahead.room - ahead.fit) < 0.01, 'a fila não chegou à medida nova');
  g.things.splice(0, Infinity, ...things, put(0));
  life.refit();
  go(0.8);
  assert(o.leaving, 'o cortejo atravessa o que nasceu no caminho');
}
{
  const { life, board } = setup(42);
  while (!life.parade!.now) life.update(0.1, 6);
  board.tiles.delete(life.parade!.now.path.at(-1)!.p.key);
  life.sync(board);
  assert(life.parade!.now.leaving, 'o cortejo ficou numa peça que saiu');
}
assert.equal(FILE.filter((o) => o.kind === 'carregador').length, 8);
// Tema sem o campo: nenhum kit e nenhum cortejo.
for (const other of THEMES.filter((t) => !t.parade)) {
  lib.applyTheme(other);
  const life = new Life(lib, new THREE.Group());
  life.reset(other);
  assert(!life.parade!.on && !lib.geo('parade:barca'), `${other.id}: cortejo sem pedir`);
}
