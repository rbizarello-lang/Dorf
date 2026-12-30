// Obras (`works.ts`): a obra só atrasa a imagem. No fim cada instância está na forma exata que a peça gravou, nenhuma
// obra passa do prazo, e quem joga depressa não acumula canteiros. A partida e o save não entram aqui: a obra não os lê nem escreve.
import assert from 'node:assert/strict';
import type * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { T } from '../src/core/tiles';
import { Game } from '../src/core/game';
import { Lib } from '../src/render/lib';
import type { Pool } from '../src/render/pool';
import { buildTile, decoMatrix } from '../src/render/tileBuilder';
import { handHill } from '../src/core/hills';
import { Works, type Slot } from '../src/render/works';
import { THEMES } from '../src/themes/themes';

/** O lote do jogo sem a malha: só as matrizes. */
class Lot {
  a: Float32Array[] = [];
  constructor(readonly tag: string) {}
  set(i: number, m: THREE.Matrix4) { this.a[i].set(m.elements); }
  add(m: THREE.Matrix4) { return this.a.push(Float32Array.from(m.elements)) - 1; }
  remove() {}
}
const LIMIT = 30, lib = new Lib();
for (const theme of THEMES) {
  lib.applyTheme(theme);
  for (const gap of [1, 6]) {
    const game = new Game(5, DEFAULT_RULES), lots = new Map<string, Lot>(), want: [Lot, number, Float32Array][] = [];
    let time = 0, a = 5, worst = 0, open = 0, started = 0, hands = 0, beats = 0;
    const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    const lot = (key: string) => { let l = lots.get(key); if (!l) lots.set(key, (l = new Lot(key))); return l as unknown as Pool; };
    const works = new Works({
      get time() { return time; }, matrix: (p, i) => (p as unknown as Lot).a[i], put: (p, i, m, c) => p.set(i, m, c), pool: lot, shape: (k) => lib.geo(k) ?? undefined,
      ground: () => 0, wet: () => false, dust: () => {}, redrawShadow: () => {}, standing: () => [], eye: { x: 0, z: 0 }, finished: () => {}, opened: () => {}, noise: () => beats++,
    });
    const run = (s: number) => { for (let f = 0; f < s * 20; f++) { time += 0.05; works.tick(); hands = Math.max(hands, works.hands.length); } };
    for (let n = 0; n < 30; n++) {
      const m = game.bestMove(rnd);
      if (!m) break;
      game.rot = m.rot;
      const res = game.place(m.q, m.r);
      if (!res) break;
      const b = buildTile(res.placed.edges, res.placed.def.seed, theme, { detail: 1, houses: lib.houseMeta });
      const slots: (Slot | null)[] = b.decos.map((d) => {
        if (d.transient || d.anim || !lib.geo(d.key)) return null;
        const pool = lot(d.key), at = decoMatrix(d).clone(), i = pool.add(at, d.color);
        want.push([pool as unknown as Lot, i, Float32Array.from(at.elements)]);
        return { pool, i };
      });
      if (works.begin(res.placed.key, b.decos, slots, time)) worst = Math.max(worst, works.sites.get(res.placed.key)!.end), started++;
      run(gap);
      open = Math.max(open, works.sites.size);
    }
    run(LIMIT);
    assert.ok(started > 20 && hands > 0 && beats > 0, `${theme.id}: quase nenhuma peça abriu obra`);
    assert.ok(worst <= LIMIT, `${theme.id}: obra de ${worst.toFixed(1)} s`);
    assert.ok(open <= (gap < 2 ? 12 : 5), `${theme.id}: ${open} obras abertas com uma jogada a cada ${gap} s`);
    assert.equal(works.sites.size, 0, `${theme.id}: obra que não termina`);
    const off = want.filter(([l, i, e]) => l.a[i].some((x, k) => Math.abs(x - e[k]) > 1e-6)).length;
    assert.equal(off, 0, `${theme.id}: ${off} de ${want.length} instâncias fora da forma final`);
    if (gap > 2) console.log(`${theme.id}: ${started} obras, a maior de ${worst.toFixed(1)} s, até ${open} abertas e ${hands} trabalhadores`);
  }
}
// Pás de moinho e de marco, rotor e roda d'água não giram no ar à espera do prédio, e voltam com ele pronto.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  const kinds = new Map<string, number>();
  for (let seed = 1; seed <= 6; seed++) {
    const game = new Game(seed, DEFAULT_RULES);
    let a = seed;
    const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 60; n++) {
      const m = game.bestMove(rnd);
      if (!m) break;
      game.rot = m.rot;
      const res = game.place(m.q, m.r);
      if (!res) break;
      const b = buildTile(res.placed.edges, res.placed.def.seed, theme, { detail: 1, houses: lib.houseMeta });
      const spins = b.decos.filter((d) => d.anim === 'spin-x' || d.anim === 'spin-z');
      if (!spins.length) continue;
      const lot = new Lot('');
      const works = new Works({
        time: 0, matrix: (p, i) => (p as unknown as Lot).a[i], put: () => {}, pool: () => null, shape: (k) => lib.geo(k) ?? undefined,
        ground: () => 0, wet: () => false, dust: () => {}, redrawShadow: () => {}, standing: () => [], eye: { x: 0, z: 0 }, finished: () => {}, opened: () => {}, noise: () => {},
      });
      works.begin(1, b.decos, b.decos.map((d) => (d.transient || d.anim || !lib.geo(d.key) ? null : { pool: lot as unknown as Pool, i: lot.add(decoMatrix(d)) })), 0);
      for (const d of spins) {
        kinds.set(d.key, (kinds.get(d.key) ?? 0) + 1);
        assert.ok(works.holds(1, d.x, d.z), `${theme.id}: ${d.key} gira antes de o prédio existir`);
      }
      works.finish();
      assert.ok(!works.holds(1, spins[0].x, spins[0].z), `${theme.id}: ${spins[0].key} não volta com a obra pronta`);
    }
  }
  console.log(`${theme.id}: à espera do prédio: ${[...kinds].map(([k, n]) => `${n} ${k}`).join(', ') || 'nada'}`);
}
// As pás e a roda esperam o PRÓPRIO prédio, não a casa ao lado: um moinho de interação em cada um dos seis lados da peça.
for (const theme of THEMES) {
  lib.applyTheme(theme);
  let n = 0, late = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const game = new Game(seed, DEFAULT_RULES);
    let a = seed, time = 0;
    const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 40; k++) {
      const m = game.bestMove(rnd);
      if (!m) break;
      game.rot = m.rot;
      const res = game.place(m.q, m.r);
      if (!res) break;
      // Com a encosta do jogo: é ela que grava o pé do moinho e do engenho (`support`), o ponto que a `Life` consulta.
      const hill = handHill(res.placed.def);
      for (let sector = 0; sector < 6; sector++) {
        const b = buildTile(res.placed.edges, res.placed.def.seed, theme, { detail: 1, houses: lib.houseMeta, hill, hand: hill, synergies: [{ sector, kind: 'mill' }] });
        const lot = new Lot('');
        const works = new Works({
          get time() { return time; }, matrix: (p, i) => (p as unknown as Lot).a[i], put: () => {}, pool: () => null, shape: (key) => lib.geo(key) ?? undefined,
          ground: () => 0, wet: () => false, dust: () => {}, redrawShadow: () => {}, standing: () => [], eye: { x: 0, z: 0 }, finished: () => {}, opened: () => {}, noise: () => {},
        });
        time = 0;
        works.begin(1, b.decos, b.decos.map((d) => (d.transient || d.anim || !lib.geo(d.key) ? null : { pool: lot as unknown as Pool, i: lot.add(decoMatrix(d)) })), 0);
        b.decos.forEach((d, i) => {
          if (d.anim !== 'spin-x' && d.anim !== 'spin-z') return;
          // O dono: as pás vêm logo depois do moinho ou do marco; a roda, logo antes da casa dela.
          const tall = works.sites.get(1)!.jobs.filter((j) => j.tall);
          const own = d.key === 'wheel' ? tall.filter((j) => j.k > i).sort((x, y) => x.k - y.k)[0]
            : tall.filter((j) => j.k < i && /^(mill|landmark|special:)/.test(b.decos[j.k].key)).sort((x, y) => y.k - x.k)[0];
          if (!own) return;
          const [x, z] = d.support ?? [d.x, d.z], end = own.t0 + own.dur;
          n++;
          time = end - 0.5;
          assert.ok(works.holds(1, x, z), `${theme.id}: ${d.key} se solta antes do próprio prédio`);
          time = end + 1;
          if (works.holds(1, x, z)) late++;
        });
      }
    }
  }
  assert.ok(late <= n * 0.05, `${theme.id}: ${late} de ${n} pás e rodas esperam a casa vizinha`);
  if (n) console.log(`${theme.id}: ${n} pás e rodas com o próprio prédio, ${late} à espera do vizinho`);
}
// No meio da obra: a vila muda de era, uma vizinha refaz a peça, a peça sai e o desfazer termina tudo. Nada disso deixa sobra.
{
  const theme = THEMES[0], lots = new Map<string, Lot>();
  lib.applyTheme(theme);
  lib.setEra(0);
  let time = 0, done = 0, posts = 0;
  const lot = (key: string) => {
    let l = lots.get(key);
    if (!l) {
      lots.set(key, (l = new Lot(key)));
      if (key === 'andaime') (l.add = function (m) { posts++; return Lot.prototype.add.call(this, m); }), (l.remove = () => { posts--; });
    }
    return l as unknown as Pool;
  };
  const works = new Works({
    get time() { return time; }, matrix: (p, i) => (p as unknown as Lot).a[i], put: (p, i, m, c) => p.set(i, m, c), pool: lot, shape: (k) => lib.geo(k) ?? undefined,
    ground: () => 0, wet: () => false, dust: () => {}, redrawShadow: () => {}, standing: () => [], eye: { x: 0, z: 0 }, finished: () => done++, opened: () => {}, noise: () => {},
  });
  const V = T.Village, b = buildTile([V, V, V, V, V, V], 11, theme, { detail: 1, houses: lib.houseMeta });
  const lay = () => b.decos.map((d) => (d.transient || d.anim || !lib.geo(d.key) ? null : { pool: lot(d.key), i: lot(d.key).add(decoMatrix(d).clone(), d.color) }));
  const run = (s: number) => { for (let f = 0; f < s * 20; f++) (time += 0.05), works.tick(); };
  const off = (slots: (Slot | null)[]) => b.decos.filter((d, k) => slots[k] && decoMatrix(d).elements.some((x, e) => Math.abs(x - (slots[k]!.pool as unknown as Lot).a[slots[k]!.i][e]) > 1e-5)).length;
  const walls = b.decos.map((d, k) => (d.key.startsWith('wall:') ? k : -1)).filter((k) => k >= 0);
  assert.ok(walls.length > 2, 'a peça do teste precisa de casas');
  let slots = lay();
  works.begin(1, b.decos, slots, time);
  run(6);
  const cut = (k: number) => (slots[k]!.pool as unknown as Lot).a[slots[k]!.i][11] / lib.geo(b.decos[k].key)!.boundingBox!.max.y, before = walls.map(cut);
  assert.ok(before.some((x) => x > 0 && x < 1) && posts > 0, 'aos 6 s há parede pela metade dentro do andaime');
  lib.setEra(3);
  works.reshape();
  for (const [n, k] of walls.entries()) if (before[n] > 0.05) assert.ok(Math.abs(cut(k) - before[n]) < 0.02, 'na era nova a parede segue na mesma fração');
  // A vizinha refez a peça: as instâncias são outras, o ponto da obra é o mesmo.
  slots = lay();
  works.rebind(1, b.decos, slots);
  assert.ok(Math.abs(time - works.sites.get(1)!.t0 - 6) < 0.1, 'a obra refeita volta ao começo');
  run(LIMIT);
  assert.equal(off(slots), 0, 'peça refeita no meio da obra termina fora da forma');
  assert.equal(posts, 0, 'sobrou andaime');
  slots = lay();
  works.begin(2, b.decos, slots, time);
  run(4);
  works.drop(2);
  assert.ok(posts === 0 && works.sites.size === 0, 'a peça que sai leva o andaime');
  slots = lay();
  works.begin(3, b.decos, slots, time);
  run(4);
  done = 0;
  assert.ok(works.hands.length > 0, 'aos 4 s há gente trabalhando');
  works.finish();
  assert.equal(works.hands.length, 0, 'o desfazer deixou trabalhadores parados no lugar da obra');
  assert.ok(off(slots) === 0 && posts === 0 && done === 1, 'o desfazer termina a obra na hora');
}
console.log('obras: ok');
