// Moinho d'água na interação vila + plantação (`Theme.millByWater`) e a roda do engenho que gira (`wheel:engenho`). Confere, montando
// peças de verdade:
//   1. com rio de caminho na peça, nos temas com o campo, o moinho da interação vira `mill:water` com a roda `wheel:mill` em `'spin-x'`
//      (uma roda só: a construção interna não põe outra) e a casa fica na margem, perto da água e dentro da peça;
//   2. sem rio, ou em lago, sai o `mill` de sempre, sem roda;
//   3. nos temas sem o campo a peça sai idêntica, com ou sem rio, e os kits novos pesam o que o orçamento diz;
//   4. no Brasil a roda do engenho é uma decoração `wheel:engenho` em `'spin-x'` na escala da casa, e a casa não leva mais a roda.
import assert from 'node:assert/strict';
import type * as THREE from 'three/webgpu';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile } from '../src/render/tileBuilder';
import { handHill } from '../src/core/hills';
import { THEMES, themeById } from '../src/themes/themes';

const lib = new Lib();
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// Vila + plantação juntas (a interação no setor 0) e o rio cruzando a peça; sem rio, prado e mata no lugar.
const RIVER = [T.Field, T.Village, T.Water, T.Grass, T.Water, T.Forest];
const DRY = [T.Field, T.Village, T.Grass, T.Grass, T.Forest, T.Forest];
const syn = { synergies: [{ sector: 0, kind: 'mill' as const }] };
const build = (id: string, edges: T[], seed: number) => {
  const theme = themeById(id);
  lib.applyTheme(theme);
  lib.setEra(1);
  return { theme, b: buildTile(edges, seed, theme, { detail: 1, houses: lib.houseMeta, ...syn }) };
};

let wet = 0, piers = 0;
for (const id of ['novainglaterra', 'chamonix']) {
  assert.ok(themeById(id).millByWater, `${id} liga o moinho d'água`);
  for (let seed = 1; seed <= 24; seed++) {
    const { b } = build(id, RIVER, seed * 7919);
    const house = b.decos.filter((d) => d.key === 'mill:water');
    const wheels = b.decos.filter((d) => d.key === 'wheel:mill' || d.key === 'wheel');
    if (!house.length) {
      // Só vale ficar sem o moinho d'água se a casa não coube na peça: aí é o `mill` de sempre e nenhuma roda de moinho.
      assert.ok(b.decos.some((d) => d.key === 'mill') && !b.decos.some((d) => d.key === 'wheel:mill'), `${id} ${seed}: sem moinho d'água, o mill de sempre`);
      continue;
    }
    wet++;
    assert.equal(house.length, 1);
    assert.ok(!b.decos.some((d) => d.key === 'mill'), `${id} ${seed}: o moinho d'água toma o lugar do mill`);
    assert.equal(wheels.length, 1, `${id} ${seed}: uma roda só na peça`);
    const w = wheels[0];
    assert.equal(w.key, 'wheel:mill');
    assert.equal(w.anim, 'spin-x');
    assert.equal(house[0].anim, undefined);
    assert.ok(Math.hypot(house[0].x, house[0].z) < 0.9 && Math.hypot(w.x, w.z) < 0.9, 'dentro da peça');
    const gap = Math.hypot(house[0].x - w.x, house[0].z - w.z);
    assert.ok(gap > 0.05 && gap < 0.2, `a roda fica colada à parede da casa (${gap})`);
    // O eixo da roda tem a mesma direção da parede da casa (mesmo giro).
    assert.equal(w.ry, house[0].ry);
    // O cais do pescador continua possível na peça do moinho d'água, mas nunca em cima da casa ou da roda dele.
    for (const pier of b.decos.filter((d) => d.key === 'pier')) {
      piers++;
      assert.ok(Math.hypot(pier.x - w.x, pier.z - w.z) >= 0.3, `${id} ${seed}: cais longe da roda`);
    }
  }
  // Sem rio: o moinho de sempre, sem roda.
  const dry = build(id, DRY, 7919).b;
  assert.ok(dry.decos.some((d) => d.key === 'mill') && !dry.decos.some((d) => d.key === 'mill:water' || d.key === 'wheel:mill'), `${id} sem rio`);
}
assert.ok(piers >= 1, `o cais do pescador ainda aparece ao lado de algum moinho d'água (${piers})`);
assert.ok(wet >= 20, `o moinho d'água aparece na maioria das peças com rio (${wet}/48)`);

// Peça especial (o moinho d'água grande) com a interação do moinho: ela já tem a sua roda, então nem casa nem roda do moinho d'água
// (a revisão do #282 achou duas casas cruzadas e duas rodas no mesmo rio).
for (const id of ['novainglaterra', 'chamonix']) {
  const theme = themeById(id);
  lib.applyTheme(theme);
  lib.setEra(1);
  for (let seed = 1; seed <= 24; seed++) {
    const b = buildTile(RIVER, seed * 104729, theme, { detail: 1, houses: lib.houseMeta, special: 'watermill', ...syn });
    assert.ok(!b.decos.some((d) => d.key === 'mill:water' || d.key === 'wheel:mill'), `${id} ${seed}: a peça especial não ganha um segundo moinho d'água`);
  }
}

// Temas sem o campo: nada de moinho d'água, com ou sem rio.
for (const theme of THEMES.filter((t) => !t.millByWater)) {
  for (const edges of [RIVER, DRY]) {
    const { b } = build(theme.id, edges, 4242);
    assert.ok(!b.decos.some((d) => d.key === 'mill:water' || d.key === 'wheel:mill'), `${theme.id}: sem o campo não há moinho d'água`);
    const again = build(theme.id, edges, 4242).b;
    assert.deepEqual(again.decos.map((d) => [d.key, d.x, d.z, d.ry]), b.decos.map((d) => [d.key, d.x, d.z, d.ry]), `${theme.id}: a peça é determinística`);
  }
}

// Brasil: a roda do engenho é decoração própria e gira, na escala da casa.
for (const edges of [DRY, RIVER]) {
  const { b } = build('brasil', edges, 4242);
  const mill = b.decos.find((d) => d.key === 'mill')!;
  const wheel = b.decos.filter((d) => d.key === 'wheel:engenho');
  assert.ok(mill && wheel.length === 1, 'engenho com a roda');
  assert.equal(wheel[0].anim, 'spin-x');
  assert.equal(wheel[0].sx, mill.sx);
  assert.equal(wheel[0].ry, mill.ry);
  // No flanco +x da casa: 0,083 de escala 1,55 × 1,25 do centro.
  assert.ok(Math.abs(Math.hypot(wheel[0].x - mill.x, wheel[0].z - mill.z) - 0.083 * mill.sx) < 1e-6, 'roda no flanco da casa');
}

// Na encosta, a roda do engenho gira apoiada na base da casa (como as pás no moinho de vento): a `Life` soma a cota do chão ali.
{
  const theme = themeById('brasil');
  lib.applyTheme(theme);
  lib.setEra(1);
  let n = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const def = { edges: DRY, seed: seed * 6007 };
    const hill = handHill(def as never);
    const b = buildTile(DRY, def.seed, theme, { detail: 1, houses: lib.houseMeta, hill, hand: hill, ...syn });
    const mill = b.decos.find((d) => d.key === 'mill');
    const wheel = b.decos.find((d) => d.key === 'wheel:engenho');
    if (!mill || !wheel) continue;
    n++;
    assert.deepEqual(wheel.support, [mill.x, mill.z], `semente ${def.seed}: a roda do engenho se apoia na casa`);
  }
  assert.ok(n >= 6, `engenhos na encosta conferidos (${n})`);
}

// Os kits novos existem onde devem e pesam o que o orçamento diz.
lib.applyTheme(themeById('novainglaterra'));
for (const key of ['mill:water', 'wheel:mill']) {
  const g = lib.geo(key);
  assert.ok(g && tris(g) <= 400, `${key} até 400 triângulos (${g && tris(g)})`);
}
lib.applyTheme(themeById('holanda'));
assert.ok(!lib.geo('mill:water') && !lib.geo('wheel:mill'), 'sem o campo o tema não leva os kits novos');
lib.applyTheme(themeById('brasil'));
assert.ok(lib.geo('wheel:engenho') && tris(lib.geo('wheel:engenho')!) <= 400, 'roda do engenho');
assert.ok(tris(lib.geo('mill')!) <= 400, 'engenho');
console.log(`moinho-dagua: ok (${wet}/48 peças com moinho d'água; casa ${tris((lib.applyTheme(themeById('chamonix')), lib.geo('mill:water')!))} e roda ${tris(lib.geo('wheel:mill')!)} triângulos)`);
