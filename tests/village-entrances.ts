import assert from 'node:assert/strict';
import { softHill } from '../src/core/hills';
import { T, type TileDef } from '../src/core/tiles';
import { setJardins } from '../src/render/kits/jardins';
import { BODY, Lib } from '../src/render/lib';
import { setMagra } from '../src/render/magra';
import { FOOT_HALF, buildTile } from '../src/render/tileBuilder';
import { housesAtEra } from '../src/themes/progress';
import { THEMES } from '../src/themes/themes';

const V = T.Village, G = T.Grass, W = T.Water, R = T.Rail;
const layouts = [[V, V, G, G, G, G], [V, V, V, V, V, V], [V, V, W, G, G, W], [V, V, R, G, G, R]];
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;
function covers(pos: Float32Array, p: number, x: number, z: number) {
  if (x < Math.min(pos[p], pos[p + 3], pos[p + 6]) - 1e-6 || x > Math.max(pos[p], pos[p + 3], pos[p + 6]) + 1e-6 ||
      z < Math.min(pos[p + 2], pos[p + 5], pos[p + 8]) - 1e-6 || z > Math.max(pos[p + 2], pos[p + 5], pos[p + 8]) + 1e-6) return false;
  const edge = (a: number, b: number) =>
    (pos[p + b] - pos[p + a]) * (z - pos[p + a + 2]) - (pos[p + b + 2] - pos[p + a + 2]) * (x - pos[p + a]);
  const a = edge(0, 3), b = edge(3, 6), c = edge(6, 0);
  return Math.min(a, b, c) >= -1e-7 || Math.max(a, b, c) <= 1e-7;
}
const lib = new Lib();
setJardins(false); // Os jardins têm entrada própria e são cobertos em jardins.ts.
for (const theme of THEMES) {
  if (theme.rows) continue; // A fileira tem fachada e calçamento próprios.
  lib.applyTheme(theme);
  const early = housesAtEra(theme, 0);
  for (const raised of [false, true]) {
    setMagra(raised, 'regional');
    let homes = 0, joined = 0, reachedEarly = 0;
    // Os patamares regionais são próprios das peças secas e livres de ferrovia.
    const cases = raised ? layouts.slice(0, 2) : layouts;
    for (const edges of cases) for (let i = 1; i <= 6; i++) {
      const seed = Math.imul(i, 2654435761) >>> 0;
      const hill = raised ? softHill(null, { edges, seed } as TileDef) : undefined;
      const tile = buildTile(edges, seed, theme, {
        detail: 1, houses: lib.houseMeta, coreMark: lib.coreMark, hill, continuous: raised,
      });
      // Encontra a faixa desenhada no chão pelo peso 0,99 de vila. O primeiro
      // vértice central do ramal deve coincidir com a soleira, em +Z do kit.
      const laneTriangles: number[] = [];
      for (let p = tile.groundEnd; p < tile.pos.length; p += 9) {
        if (close(tile.splat[p / 3 * 4 + 3], 0.99)) laneTriangles.push(p);
      }
      for (const d of tile.decos) if (d.key.startsWith('wall:')) {
        // Galpões têm as três escalas iguais, de 0,75 a 0,90. Os moinhos da margem
        // usam as escalas fixas de 1,10 e 1,15 e se ligam à água.
        if (d.sx === d.sy && d.sx === d.sz && (d.sx <= 0.90 || d.sx === 1.10 || d.sx === 1.15)) continue;
        if (d.sx === 1.20 && d.sy === 1.42 && d.sz === 1.20) continue;
        const id = Number(d.key.slice(5));
        const kind = theme.houses[id];
        const depth = BODY[kind.body].d * d.sz * FOOT_HALF;
        const ux = Math.sin(d.ry), uz = Math.cos(d.ry);
        const x = d.x + depth * ux, z = d.z + depth * uz;
        homes++;
        const entersLane = laneTriangles.some(p => [0, 3, 6].some(j =>
          close(tile.pos[p + j], x) && close(tile.pos[p + j + 2], z) &&
          [0, 3, 6].some(k => (tile.pos[p + k] - x) * ux + (tile.pos[p + k + 2] - z) * uz > 0.0001),
        ));
        if (!entersLane) continue;
        joined++;
        const earlyDepth = BODY[early[id].body].d * d.sz * (early[id].scale ?? 1) * 0.5;
        if (laneTriangles.some(p => covers(tile.pos, p, d.x + earlyDepth * ux, d.z + earlyDepth * uz))) reachedEarly++;
      }
    }
    assert.ok(homes > 0 && joined >= homes * 0.95, `${theme.id}, ${raised ? 'encosta' : 'plano'}: ${joined}/${homes} soleiras com ramal de frente`);
    assert.ok(reachedEarly >= joined * 0.98, `${theme.id}, ${raised ? 'encosta' : 'plano'}: ${reachedEarly}/${joined} portas da primeira era alcançadas`);
  }
}
console.log('Ramais das casas soltas conferidos na malha do chão em terreno plano e em encosta.');
