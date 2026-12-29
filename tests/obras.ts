// Obras (`works.ts`): a obra só atrasa a imagem. No fim cada instância está na forma exata que a peça gravou, nenhuma
// obra passa do prazo, e quem joga depressa não acumula canteiros. A partida e o save não entram aqui: a obra não os lê nem escreve.
import assert from 'node:assert/strict';
import type * as THREE from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { Lib } from '../src/render/lib';
import type { Pool } from '../src/render/pool';
import { buildTile, decoMatrix } from '../src/render/tileBuilder';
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
      ground: () => 0, dust: () => {}, holdBlades: () => {}, redrawShadow: () => {}, finished: () => {}, noise: () => beats++,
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
console.log('obras: ok');
