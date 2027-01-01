import assert from 'node:assert/strict';
import type { HillProfile } from '../src/core/hills';
import { T } from '../src/core/tiles';
import { JARDIM_KEY } from '../src/render/kits/jardins';
import { Lib } from '../src/render/lib';
import { buildTile, type TileBuild } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const { Village: V, Grass: G, Water: W, Rail: R, Field: C, Forest: F } = T;
const hill: HillProfile = { stage: 2, landform: 'Encosta', shoulders: [0.49, 0.46, 0.3, 0.17, 0.22, 0.24], rims: [0.31, 0, 0, 0, 0, 0] };
const cases = [
  { edges: [V, V, G, G, G, G] },
  { edges: [V, G, G, V, G, G] },
  { edges: [V, V, V, G, G, G], hill },
  { edges: [V, G, V, G, V, G] },
  { edges: [V, V, W, G, G, W] },
  { edges: [V, V, R, G, G, R] },
  { edges: [V, V, C, G, F, G] },
  { edges: [V, W, C, V, W, F], hill, continuous: true, cropSeed: 94 },
  { edges: [V, V, F, V, V, F], continuous: true },
  { edges: [V, V, V, V, V, V], villageCore: 5 },
];
const byType = /^(wall:|roof:|well|landmark|mureta|logs|station|terminus|depot|farm:|barn|silo|mill|scaffold)/;
function buildings(tile: TileBuild) {
  return tile.decos.filter((d) => byType.test(d.key) || d.key === JARDIM_KEY || d.core);
}

const lib = new Lib();
let checked = 0;
for (const theme of THEMES) {
  lib.applyTheme(theme);
  let gardens = 0, landmarks = 0, differentVegetation = 0;
  for (const { edges, ...extra } of cases) {
    for (let i = 1; i <= 8; i++) {
      const seed = Math.imul(i, 2654435761) >>> 0;
      const opts = { ...extra, houses: lib.houseMeta, coreMark: lib.coreMark };
      const high = buildTile(edges, seed, theme, { ...opts, detail: 1 });
      const expected = buildings(high);
      gardens += Number(expected.some((d) => d.key === JARDIM_KEY));
      landmarks += Number(expected.some((d) => d.core));
      for (const detail of [0.4, 1.35]) {
        const tile = buildTile(edges, seed, theme, { ...opts, detail });
        const where = `${theme.id}, bordas ${edges}, semente ${seed}, detalhe ${detail}`;
        assert.deepEqual(buildings(tile), expected, `construções: ${where}`);
        assert.deepEqual(tile.streets, high.streets, `eixos de rua: ${where}`);
        assert.deepEqual(tile.chimneys, high.chimneys, `chaminés: ${where}`);
        differentVegetation += Number(tile.decos.length !== high.decos.length);
        checked++;
      }
    }
  }
  assert.ok(gardens > 0 && landmarks > 0, `${theme.id}: a amostra inclui jardins e marcos`);
  assert.ok(differentVegetation > 0, `${theme.id}: a troca de qualidade ainda regula a densidade`);
}
console.log(`${checked} comparações com a Alta em ${THEMES.length} temas`);
