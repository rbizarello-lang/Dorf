// Obras, leva 2 (`laying.ts`): a estrada, o trilho e a água da peça também levam tempo. A obra reescreve vértices que o bloco do mapa já
// gravou, e no fim tem de devolver a malha bit a bit, sem encostar no que não é da via; a parte por fazer não pode aparecer pronta.
import assert from 'node:assert/strict';
import { Group, Matrix4 } from 'three/webgpu';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { edgeMid } from '../src/core/hex';
import { swellAt } from '../src/core/relief';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { softHill } from '../src/core/hills';
import { Chunk } from '../src/render/chunk';
import { Laying } from '../src/render/laying';
import { Lib } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const LIMIT = 27, lib = new Lib();
for (const theme of THEMES) for (const track of theme.railway ? [false, true] : [false]) {
  lib.applyTheme(theme);
  const parent = new Group(), chunk = new Chunk(lib, parent), game = new Game(5, DEFAULT_RULES, []), rnd = mulberry32(36);
  let vias = 0, waters = 0, longest = 0, buried = 0, panes = 0;
  for (let n = 0; n < 34; n++) {
    const m = game.bestMove(rnd);
    if (!m) break;
    game.rot = m.rot;
    const p = game.place(m.q, m.r)?.placed;
    if (!p) break;
    const hill = softHill(game.board, p.def, p, undefined, 0, (q, r) => 0.45 * swellAt(5, q, r));
    const b = buildTile(p.def.edges, p.def.seed, theme, { detail: 0.2, hill, houses: [], railway: track, spring: p.def.edges.includes(T.Water) });
    const at = new Matrix4().makeRotationY(-p.rot * Math.PI / 3).setPosition(p.q * 1.5, 0, (p.r + p.q / 2) * 1.732);
    const slot = chunk.append(b, at), ground = chunk.groundSkin(slot), water = b.water.length ? chunk.waterSkin(slot) : null;
    if (!b.via && !water) continue;
    const mids = (t: T) => p.def.edges.flatMap((e, i) => (e === t ? [edgeMid(i) as [number, number]] : []));
    for (const linked of [1, 0]) {
      const lay = new Laying(b, { roads: mids(T.Rail).slice(0, linked), waters: mids(T.Water).slice(0, linked) }, ground, water, at, () => 0);
      const where = `${theme.id}${track ? ' (trilho)' : ''}, peça ${n}, ${linked} ligada`;
      longest = Math.max(longest, lay.end);
      assert.ok(lay.end <= LIMIT, `${where}: a via leva ${lay.end.toFixed(1)} s`);
      const g = ground.arrays(), w = water?.arrays();
      const all = () => [g.pos, g.col!, g.spl!, ...(w ? [w.pos, w.bed!] : [])].map((a) => a.slice());
      const want = all(), same = (when: string) => all().forEach((a, i) => assert.deepEqual(a, want[i], `${where}: ${when}, a malha ${i} não voltou à forma final`));
      lay.apply(0.05);
      // Só a via e o leito mudam: vértice longe do eixo e fora da água fica como estava.
      const near = (x: number, z: number) => (b.via?.axis ?? []).some((a) => { for (let k = 0; k < a.length; k += 2) if (Math.hypot(a[k] - x, a[k + 1] - z) < 0.34) return true; return false; });
      const moved = (v: number) => [0, 1, 2].some((j) => g.pos[v * 3 + j] !== want[0][v * 3 + j]);
      let hidden = 0, rims = 0;
      for (let c = 0; c < b.pos.length / 3; c++) {
        const v = ground.at(c), x = b.pos[c * 3], z = b.pos[c * 3 + 2];
        // As bolhas da nascente boiam: sem água, ficam sob o leito.
        if (b.bubbles && c * 3 >= b.bubbles[0] && c * 3 < b.bubbles[1]) {
          assert.ok(g.pos[v * 3 + 1] < want[0][v * 3 + 1] - 0.02, `${where}: bolhas da nascente no leito seco`);
          continue;
        }
        // O corte da água na lateral da peça sobe com ela: no começo está rente ao leito, sem parede escura em pé diante do canal seco.
        const pane = b.glass?.find((o) => c * 3 >= o && c * 3 < o + 18);
        if (pane !== undefined) {
          const foot = Math.min(...[0, 3, 6, 9, 12, 15].filter((o) => b.pos[pane + o] === x && b.pos[pane + o + 2] === z).map((o) => b.pos[pane + o + 1]));
          panes++;
          assert.ok(Math.abs(g.pos[v * 3 + 1] - want[0][v * 3 + 1] + b.pos[c * 3 + 1] - foot) < 2e-3, `${where}: o corte da água já em pé no começo`);
          continue;
        }
        if (!near(x, z)) assert.ok(!moved(v), `${where}: a obra mexeu no chão fora da via`);
      }
      // A estrada de terra e a de areia esperam estreitas, de ponta a ponta: a beira do lado de lá não pode aparecer pronta.
      if (b.via?.soft && !track) for (const [kind, a, z] of b.via.spans) {
        if (kind !== 'bed') continue;
        const { start, to } = b.via.moved!;
        for (let i = to[(a - start) / 9]; i < to[(z - start) / 9]; i += 3) {
          const x = b.pos[i], y = b.pos[i + 2], off = Math.min(...b.via.axis.flatMap((l) => Array.from({ length: l.length / 2 }, (_, k) => Math.hypot(l[k * 2] - x, l[k * 2 + 1] - y))));
          if (off < b.via.half * 0.95) continue;
          rims++;
          if (moved(ground.at(i / 3))) hidden++;
        }
        assert.equal(hidden, rims, `${where}: ${rims - hidden} de ${rims} pontos da beira já prontos no começo`);
        buried += rims;
      }
      for (const t of [1, 3.3, 7, 12.5]) lay.apply(t);
      lay.finish();
      same('interrompida');
      lay.resume(4);
      for (let t = 4; t < lay.end + 0.2; t += 0.7) lay.apply(t);
      lay.apply(lay.end);
      same('no prazo');
    }
    if (b.via) vias++;
    if (water) waters++;
  }
  assert.ok(panes > 0, `${theme.id}: nenhum corte de água na partida`);
  assert.ok(vias > 3 && waters > 3, `${theme.id}: a partida quase não teve via (${vias}) ou água (${waters})`);
  console.log(`${theme.id}${track ? ' com trilho' : ''}: ${vias} vias e ${waters} águas, a maior de ${longest.toFixed(1)} s, ${buried} pontos de beira e ${panes} do corte da água escondidos no começo`);
}
